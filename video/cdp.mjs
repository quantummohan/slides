// Minimal Chrome DevTools Protocol client (Node's built-in WebSocket; no dependencies).
export async function connect(port = 9333) {
  const targets = await (await fetch(`http://localhost:${port}/json/list`)).json();
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const waits = new Map(); const handlers = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && waits.has(m.id)) { const { res, rej } = waits.get(m.id); waits.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    else if (m.method) for (const h of handlers.get(m.method) || []) h(m.params);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; waits.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const on = (ev, fn) => { (handlers.get(ev) || handlers.set(ev, []).get(ev)).push(fn); };
  const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '')); return r.result.value; };
  const KEYS = { ArrowRight: 39, ArrowLeft: 37, Tab: 9, Enter: 13, Escape: 27, Space: 32 };
  const key = async (k, mods = 0) => {
    const named = KEYS[k]; const text = k.length === 1 ? k : k === 'Space' ? ' ' : undefined;
    const base = { key: k === 'Space' ? ' ' : k, code: k.length === 1 ? (/[a-z]/i.test(k) ? 'Key' + k.toUpperCase() : k) : k, windowsVirtualKeyCode: named || k.toUpperCase().charCodeAt(0), modifiers: mods };
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };
  const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mousePressed' ? 1 : 0 }); };
  const move = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const close = () => ws.close();
  return { send, on, evalJS, key, click, move, close };
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
