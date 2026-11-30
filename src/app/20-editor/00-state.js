const Editor = (() => {
  const el = $('#editor'), ta = CodeView.ta, nameIn = $('#ed-name'), nameErr = $('#ed-name-err'), pv = $('#ed-pv'), canvas = $('#ed-canvas'), pvState = $('#ed-pv-state'), hbox = $('#ed-box'), hov = $('#ed-hover'), refsEl = $('#ed-refs'),
    status = $('#ed-status'), saveBtn = $('#ed-save'), dsPanel = $('#ds-panel'), right = $('.ed-right'), codeEl = $('#ed-code');
  const STAGE_W = 1440, STAGE_H = 900, CANVAS_PAD = 18;
  const E = { open: false, path: '', isNew: false, after: null, orig: '', origName: '', saving: false, diskWarned: false,
    ver: 0, pver: -1, builds: 0, ranges: [], raws: [], inst: '', frame: null, mode: 'off', zoom: 1, selPos: null, refsPos: null,
    log: [], wantEdit: false, refocus: false };
  const ds = { sel: null, info: null, editing: false, applying: false, now: false, stage: null, pending: [], clip: '', insN: 0 };
  const api = {
    get isOpen() { return E.open; },
    get dirty() { return E.open && (ta.value !== E.orig || nameIn.value.trim() !== E.origName); },
    get mode() { return E.mode; }, get frame() { return E.frame; }, get selection() { return ds.info; }, get upToDate() { return E.open && E.pver === E.ver; }
  };
  const edPath = () => { const v = C.validateSlidePath(nameIn.value); return v.ok ? v.path : E.path; };

