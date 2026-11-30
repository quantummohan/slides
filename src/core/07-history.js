/* ---------- undo / redo ---------- */
class History {
  constructor(limit) { this.limit = limit || LIMITS.history; this.past = []; this.future = []; this.queue = Promise.resolve(); }
  push(entry) { this.past.push(entry); if (this.past.length > this.limit) this.past.shift(); this.future = []; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  clear() { this.past = []; this.future = []; }
  /* A failed step stays where it was, so the stacks never describe a state that was not reached. */
  undo() { return this.serial(() => this.step(this.past, this.future, 'undo')); }
  redo() { return this.serial(() => this.step(this.future, this.past, 'redo')); }
  /* Steps run one at a time, so a quick Ctrl+Z, Ctrl+Shift+Z sees the stacks the first step left behind. */
  serial(fn) { const p = this.queue.then(fn); this.queue = p.catch(() => {}); return p; }
  async step(from, to, dir) { const h = from.pop(); if (!h) return null; try { await h[dir](); } catch (e) { from.push(h); throw e; } to.push(h); return h; }
}

