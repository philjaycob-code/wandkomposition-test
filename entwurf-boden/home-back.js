// ============================================================
// NOKKOU – the back of a picture: its hangers, and how deep it is (job 25; Zuhause, Gratis)
// ============================================================
// The place "Rückseite" of the picture card turns the picture round, large, over the wall. There its hangers are set
// with a finger and measured with two figures. A tap or a pull is never a measure: yellow until each figure was typed
// (or "Mitte" pressed). Figures already measured are changed as figures, not by pulling.
//
// "Von links" is what one sees on the back. Saved is, as ever, the distance from the left edge seen from the FRONT
// (f.mounts[].x): the two are turned into each other in `seen` below and nowhere else. "Hängen" asks from the back, too.
//
// Which figures are known: WandNail.knows (home-nail.js). A poster, a picture on a ledge and a wall with a gallery rail
// have no hanger to measure: their words stay in home-nail.js.
// ============================================================

window.WandBack = window.WandBack || {};

WandBack.MAX = 24;             // technical limit
WandBack.want = false;         // the picture is to show its back (or its side)
WandBack.sel = null;           // which hanger the two figures are of

/** Distance from the left edge seen from behind ↔ from the front (cm): the same step both ways. */
WandBack.seen = (f, x) => f.width - x;

const _wbL = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const _WB_SIGN = {
  one: '<path d="M4 3h16v18H4zM9 8h6l-1 2.5h-1L12 8.7l-1 1.8h-1z"/>', two: '<path d="M4 3h16v18H4z"/><circle cx="8" cy="9" r="1.7"/><circle cx="16" cy="9" r="1.7"/>',
  wire: '<path d="M4 3h16v18H4zM7 12l5-4 5 4"/>', none: '<path d="M4 3h16v18H4zM9 9l6 6M15 9l-6 6"/>', middle: '<path d="M12 3v18M4 8v8h16V8"/>',
  mirror: '<path d="M12 3v18M8.5 7L3 17h5.5zM15.5 7L21 17h-5.5z"/>', add: '<path d="M12 5v14M5 12h14"/>', share: '<path d="M4 4h10v10H4zM17 9h3v11H9v-3"/>', down: '<path d="M7 10l5 5 5-5"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};

/** Has this picture a back with hangers to set? */
WandBack.has = f => !!f && WandKind.of(f) !== 'poster' && !['rail', 'standing'].includes(WandNail.kind(f));
/** What was chosen for it: 'none' | 'wire' | 'points' | null (nothing yet). */
WandBack.chosen = function (f) {
  const t = f.hardware && f.hardware.type;
  if (t === 'edge-only') return 'none';
  if (t === 'wire') return 'wire';
  return t || (f.mounts && f.mounts.length) ? 'points' : null;
};
const _wbMid = (f, pts) => pts.length === 1 && Math.abs(pts[0].x - f.width / 2) < 0.05;
/** Its hangers as they are saved (from the front), and which figures somebody measured. */
WandBack.read = function (f) {
  const how = WandBack.chosen(f), pts = !how || how === 'none' ? [] : getFrameMounts(f).map(m => ({ x: m.x, y: m.y })), wire = how === 'wire';
  const known = pts.map((m, i) => (wire ? { x: true, y: WandHardware.isMeasured(f) && f.hardware.measuredUnderLoad } : { x: _wbMid(f, pts) || WandNail.knows(f, i, 'x'), y: WandNail.knows(f, i, 'y') }));
  return { how, pts, known, wire };
};
const _wbOpen = known => known.findIndex(k => !(k.x && k.y));
/** Is something of it still missing? */
WandBack.missing = f => WandBack.has(f) && !WandExport.hangs(f, state) && WandNail.kind(f) !== 'none' && WandNail.kind(f) !== 'measured';
/** The next picture of this wall that misses something, after this one. */
WandBack.next = function (f) {
  const all = state.frames, i = all.indexOf(f);
  return [...all.slice(i + 1), ...all.slice(0, i)].find(WandBack.missing) || null;
};

/** Hangers as they shall be. No undo step yet. */
function _wbSet(f, pts, known, wire) {
  const mid = _wbMid(f, pts), all = known.every(k => k.x && k.y);
  f.mountOffset = pts[0].y;
  f.mounts = wire || mid ? null : pts.map(p => ({ x: p.x, y: p.y }));      // in the middle it stays in the middle when the width changes
  f.hardware = { type: wire ? 'wire' : mid ? 'sawtooth' : 'custom-points', dropCm: wire || mid ? pts[0].y : null, insetCm: null, measured: all, measuredUnderLoad: wire && all };
  const typed = {};
  known.forEach((k, i) => { for (const a of ['x', 'y']) if (k[a]) typed[`${i}.${a}`] = pts[i][a]; });
  WandNail._typed[f.id] = { ...WandNail._typed[f.id], [`${f.width} × ${f.height}`]: typed };
}
function _wbWrite(f, pts, known, wire) { _wbSet(f, pts, known, wire); saveToHistory(); refreshUI(); }

/** One of the four kinds. Where they sit is only a suggestion. */
function _wbKind(f, kind, quiet) {
  const y = Math.round(Math.min(kind === 'wire' ? 10 : 8, f.height / 4) * 10) / 10, side = Math.round(Math.max(WandCard.look(f).bar + 3, f.width * 0.16) * 10) / 10, w = f.width;
  delete WandNail._typed[f.id];
  if (kind === 'none') { f.mounts = null; f.hardware = { type: 'edge-only', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false }; }
  else if (kind === 'two' && side < w / 2 - 1) _wbSet(f, [{ x: w - side, y }, { x: side, y }], [{}, {}]);      // the first is the left one seen from behind
  else _wbSet(f, [{ x: w / 2, y }], [{ x: true }], kind === 'wire');
  if (!quiet) { WandBack.sel = kind === 'none' ? null : 0; saveToHistory(); refreshUI(); }
}
/** Nothing chosen any more: the four kinds again. */
function _wbReset(f) {
  f.mounts = null; f.hardware = null; f.mountOffset = Math.min(10, Math.round(f.height / 4)); delete WandNail._typed[f.id];
  WandBack.sel = null; saveToHistory(); refreshUI();
}
WandBack.free = _wbReset;
/** "Für andere übernehmen": the kind of its hangers, or how deep it is. */
WandBack.others = (f, deep) => _wbOthers(f, deep);
/** "Nein, neu messen": number and kind stay, no figure holds. */
WandBack.again = function (f) {
  const { pts, wire } = WandBack.read(f), mid = _wbMid(f, pts);
  WandBack.sel = 0;
  _wbWrite(f, pts, pts.map(() => ({ x: wire || mid })), wire);
};

// ---- The page of the card ---------------------------------

/** Phone and tablet: the page is a tab of "Mehr" (home-bild.js), not one of the card. */
var _wbHandy = () => !!window.WandBild && !!WandBild.on && WandBild.on();

const _wbBtn = (act, text, sign, cls = '', more = '') => `<button type="button" class="hb-btn${cls}" data-back="${act}"${more}>${sign ? _wbL(_WB_SIGN[sign]) : ''}${text}</button>`;
const _wbNext = f => (WandBack.next(f) ? _wbBtn('next', 'Nächstes Bild', '', ' is-main') : '');
WandBack.nextButton = _wbNext;
const _wbField = (axis, label) => `<div class="hb-f" data-axis="${axis}"><button type="button" data-back="less" data-axis="${axis}" aria-label="${label}: weniger">−</button><label><span>${label}</span><input id="hb-${axis}" ${WandUnits.figureAttrs(NaN)} placeholder="messen" aria-label="${label}, in ${WandUnits.unitLabel()}"></label><button type="button" data-back="more" data-axis="${axis}" aria-label="${label}: mehr">+</button></div>`;

/** Its hangers are asked here (home-nail.js gives the page over): the four kinds, or the figures of one hanger. */
WandBack.asks = f => WandBack.has(f) && !WandNail.later(f) && (WandBack._at(f) != null || (!WandExport.hangs(f, state) && ['ask', 'wire', 'two', 'outside'].includes(WandNail.kind(f))));
/** The hanger whose figures are shown; null: none. Without a choice the first that misses something. */
WandBack._at = function (f) {
  const { pts, known } = WandBack.read(f);
  if (WandBack._of === f.id && WandBack.sel != null && WandBack.sel < pts.length) return WandBack.sel;
  const i = _wbOpen(known);
  return i >= 0 && !WandExport.hangs(f, state) && !['again', 'copy'].includes(WandNail.kind(f)) ? i : null;
};
WandBack.page = function (box, f) {
  const at = WandBack._at(f), { pts, known, wire } = WandBack.read(f), went = WandExport.hungElsewhere(f, state) ? `<p class="nail-went"><b>${WandExport.ELSEWHERE}.</b></p>` : WandNail.kind(f) === 'outside' ? '<p class="nail-went"><b>Der Aufhänger liegt jetzt ausserhalb des Bildes. Miss neu.</b></p>' : '';
  const mid = _wbMid(f, pts), one = pts.length === 1, done = at != null && _wbOpen(known) < 0;
  let html;
  if (_wbHandy()) html = _wbPhone(f, at, { pts, known, wire, one, mid, done, went });
  else if (at == null) html = `${went}<div class="hc-tiles is-4">${[['one', 'Einer'], ['two', 'Zwei'], ['wire', 'Draht'], ['none', 'Nichts']].map(([k, t]) => `<button type="button" class="hc-tile" data-nail="kind" data-back="${k}">${_wbL(_WB_SIGN[k])}<span>${t}</span></button>`).join('')}</div><p class="hb-note">Oder tipp auf die Rückseite, wo einer sitzt.</p>`;
  else if (wire) html = `${went}<div class="hb-two">${_wbField('y', 'Von oben')}<p class="hb-note">Zieh den Draht hoch, so wie er hängt. Miss bis dort.</p></div><div class="hb-acts">${_wbBtn('again', 'Andere Art')}${done ? _wbNext(f) : ''}</div>`;
  else html = `${went}<div class="hb-two">${_wbField('y', 'Von oben')}${_wbField('x', 'Von links')}</div><div class="hb-acts">${_wbBtn('middle', 'Mitte', 'middle')}${one && !mid ? _wbBtn('mirror', 'Spiegeln', 'mirror') : _wbBtn('add', 'Noch einer', 'add', '', pts.length >= WandBack.MAX ? ' disabled' : '')}<button type="button" class="hb-btn is-sign" data-back="delete" aria-label="Aufhänger löschen">${WandIcons.svg('trash', 20)}</button></div>`;
  html = `<div class="nail-box is-open hb">${html}</div>`;
  const key = f.id + at + html;
  if (box._key !== key) { box._key = key; box.innerHTML = html; }
  if (at == null) return;
  for (const a of ['y', 'x']) {                                // filled in place: the field somebody goes to next stays the same one
    const i = document.getElementById(`hb-${a}`); if (!i) continue;
    const is = known[at][a], word = a === 'x' && Math.abs(pts[at].x - f.width / 2) < 0.05, cm = a === 'x' ? WandBack.seen(f, pts[at].x) : pts[at].y, fig = i.closest('.hb-f');
    fig.toggleAttribute('data-known', !!is); fig.toggleAttribute('data-word', !!is && word);
    i.placeholder = is && word ? 'Mitte' : 'messen';
    for (const b of fig.querySelectorAll('button')) b.hidden = !is || word;
    if (i === document.activeElement && i.value !== i.defaultValue) continue;
    i.defaultValue = i.value = is && !word ? WandUnits.formatInputValue(cm) : '';
  }
  box.querySelector('[data-back="middle"]')?.setAttribute('aria-pressed', String(!!known[at].x && Math.abs(pts[at].x - f.width / 2) < 0.05));
};

/** Phone and tablet: the four kinds stay in sight, the one that is chosen is marked; below it each figure has its line, and each line is full. */
function _wbPhone(f, at, { pts, wire, one, mid, done, went }) {
  const how = WandBack.chosen(f), now = !how ? null : how === 'points' ? (one ? 'one' : pts.length === 2 ? 'two' : null) : how;
  const kinds = `<div class="bi-wahl" style="--n:4" role="group" aria-label="Aufhänger">${[['one', 'Einer'], ['two', 'Zwei'], ['wire', 'Draht'], ['none', 'Nichts']].map(([k, t]) => `<button type="button" class="bi-chip" data-nail="kind" data-back="${k}" aria-pressed="${k === now}">${_wbL(_WB_SIGN[k])}<span>${t}</span></button>`).join('')}</div>`;
  if (at == null) return `${went}${kinds}<p class="bi-note">Oder tipp auf die Rückseite, wo einer sitzt.</p>`;
  const last = done && _wbNext(f) ? `<div class="bi-wahl" style="--n:1">${_wbNext(f)}</div>` : '';
  if (wire) return `${went}${kinds}${_wbField('y', 'Ab Oberkante')}<p class="bi-note">Zieh den Draht hoch, so wie er hängt. Miss bis dort.</p>${last}`;
  const which = pts.length > 1 ? `<h3><span>Aufhänger ${at + 1} von ${pts.length}</span></h3>` : '';
  return `${went}${kinds}${which}${_wbField('y', 'Ab Oberkante')}${_wbField('x', 'Ab linker Kante')}<div class="bi-wahl" style="--n:2">${_wbBtn('middle', 'In die Mitte', 'middle')}${_wbBtn('mirror', 'Spiegeln', 'mirror', '', one && !mid ? '' : ' disabled')}${_wbBtn('add', 'Noch einer', 'add', '', pts.length >= WandBack.MAX ? ' disabled' : '')}${_wbBtn('delete', 'Löschen', '', ' is-bad')}</div>${last}`;
}

/** A figure of the hanger in work, as it is seen from behind. */
function _wbFigure(f, axis, cm) {
  const at = WandBack._at(f), { pts, known, wire } = WandBack.read(f), max = axis === 'x' ? f.width : f.height;
  if (at == null) return false;
  if (!(cm > 0 && cm < max)) { showRuleToast(`Das muss zwischen 0 und ${WandUnits.formatLength(max)} liegen.`); return false; }
  const was = _wbOpen(known) < 0;
  pts[at][axis] = axis === 'x' ? WandBack.seen(f, cm) : cm; known[at][axis] = true;
  WandBack._of = f.id; WandBack.sel = at;
  _wbWrite(f, pts, known, wire);
  if (!was) _wbOn(f, at);
  return true;
}
let _wbTimer = 0;
/** This hanger is measured: a moment later the next one, or the sum of it. Not while somebody is in a field. */
function _wbOn(f, at) {
  clearTimeout(_wbTimer);
  _wbTimer = setTimeout(() => {
    if (WandCard.frame() !== f || WandBack.sel !== at) return;
    const { known } = WandBack.read(f), k = known[at], in_ = document.activeElement && document.activeElement.closest('.hb-f');
    if (!k || !k.x || !k.y || in_) return;
    const n = _wbOpen(known);
    WandBack.sel = n < 0 ? null : n; WandCard.update();
  }, 700);
}

function _wbAct(act, el) {
  const f = WandCard.frame(); if (!f) return;
  const at = WandBack._at(f), { pts, known, wire } = WandBack.read(f), w = f.width;
  WandBack._of = f.id;
  if (['one', 'two', 'wire', 'none'].includes(act)) {
    if (el && el.getAttribute('aria-pressed') === 'true') return;
    const lost = known.some(k => k.y);
    _wbKind(f, act);
    if (lost) WandImagePool.showUndoToast('Eine andere Art, neu zu messen.', () => undo(), 7000);      // the figures that were there went with it
    return;
  }
  if (act === 'again') return _wbReset(f);
  if (act === 'next') { const n = WandBack.next(f); if (n) WandBack.go(n.id); return; }
  if (act === 'others') return _wbOthers(f);
  if (act === 'names') return _wbNames(f);
  if (act === 'depth') return WandBack.setDepth(f, Number(el.dataset.cm));
  if (at == null) return;
  WandBack.sel = at;
  if (act === 'less' || act === 'more') {
    const a = el.dataset.axis, now = a === 'x' ? WandBack.seen(f, pts[at].x) : pts[at].y, step = WandUnits.isImperial() ? 0.3175 : 0.5;      // an eighth of an inch
    const to = now + (act === 'more' ? step : -step);
    if (to > 0 && to < (a === 'x' ? w : f.height)) _wbFigure(f, a, Math.round(to * 1e4) / 1e4);
  } else if (act === 'middle') {
    const was = _wbOpen(known) < 0;
    pts[at].x = w / 2; known[at].x = true;
    _wbWrite(f, pts, known, wire); if (!was) _wbOn(f, at);
  } else if (act === 'mirror') {
    pts.push({ x: w - pts[at].x, y: pts[at].y }); known.push({});      // the first one keeps its figures
    if (known[0].x && known[0].y) WandBack.sel = 1;
    _wbWrite(f, pts, known);
  } else if (act === 'add') {
    if (pts.length >= WandBack.MAX) return;
    const q = pts[pts.length - 1], free = (x, y) => !pts.some(z => Math.hypot(z.x - x, z.y - y) < 4);
    let x = w - q.x, y = q.y;
    if (!free(x, y)) { x = _wbBeside(f, w / 2); if (!free(x, y)) { x = Math.max(1, w * 0.16); if (!free(x, y)) y = Math.min(f.height - 1, Math.max(...pts.map(z => z.y)) + 12); } }
    if (!known[0].x || pts.length > 1 || !_wbMid(f, pts)) { /* what is known stays known */ } else known[0].x = true;
    pts.push({ x, y }); known.push({}); WandBack.sel = pts.length - 1;
    _wbWrite(f, pts, known); showRuleToast('Schieb ihn an seinen Platz.');
  } else if (act === 'delete') {
    if (pts.length === 1) return _wbReset(f);
    pts.splice(at, 1); known.splice(at, 1);
    if (_wbMid(f, pts) && !known[0].x) pts[0].x = _wbBeside(f, pts[0].x);
    WandBack.sel = null; _wbWrite(f, pts, known);
  }
}
/** The only hanger exactly in the middle counts as known there (as in every project before). One that only was put there is saved a hair beside it: nobody has measured or said it. */
const _wbBeside = (f, x) => (Math.abs(x - f.width / 2) < 0.05 ? f.width / 2 + 0.1 : x);

/** To another picture of this wall, its back in front again. */
WandBack.go = function (id) {
  WandBack.sel = null; WandBack.want = true;
  selectFrame(id);
  if (_wbHandy()) { WandBild.toBack(); return; }
  WandCard.showTab('haengen');
};

// ---- How deep (f.depthCm) ---------------------------------

WandBack.DEPTHS = () => (WandUnits.isImperial() ? [0.5, 0.75, 1, 1.5].map(v => v * 2.54) : [1, 2, 3, 5]);
WandBack.MAX_DEPTH = 20;
WandBack.setDepth = function (f, cm) {
  if (!(cm > 0 && cm <= WandBack.MAX_DEPTH)) { showRuleToast(`Das muss zwischen 0 und ${WandUnits.formatLength(WandBack.MAX_DEPTH)} liegen.`); return false; }
  if (f.depthCm === cm) return true;
  f.depthCm = cm; saveToHistory(); refreshUI();
  return true;
};
WandBack.depthPage = function (box, f) {
  const now = WandKind.depth(f), list = WandBack.DEPTHS(), is = v => WandUnits.formatInputValue(v) === WandUnits.formatInputValue(now), own = !list.some(is);      // 2 cm and 3/4 inch read the same
  const html = `<div class="hc-tiles is-5">${list.map(v => `<button type="button" class="hc-tile is-number" data-back="depth" data-cm="${v}" aria-pressed="${is(v)}" aria-label="${WandUnits.screenLength(v)}">${escHtml(WandUnits.formatInputValue(v))}</button>`).join('')}<label class="hb-own"${own ? ' data-on' : ''}><input id="hb-depth" ${WandUnits.figureAttrs(own ? now : NaN)} placeholder="Eigene" aria-label="Eigene Tiefe, in ${WandUnits.unitLabel()}"></label></div><p class="hb-note">So weit steht das Bild von der Wand ab, in ${WandUnits.isImperial() ? 'Zoll' : 'Zentimetern'}.</p>`;
  if (box._html !== html) box.innerHTML = box._html = html;
};

// ---- Two lists: all pictures, and for others --------------

const _wbTiny = function (f) {
  const k = 46 / Math.max(f.width, f.height), { pts, known, wire } = WandBack.read(f), b = Math.max(2 / k, WandCard.look(f).bar), r = 3.4 / k;
  return `<svg width="${f.width * k}" height="${f.height * k}" viewBox="0 0 ${f.width} ${f.height}" aria-hidden="true"><rect width="${f.width}" height="${f.height}" fill="${_wbBar(f)}"/><rect x="${b}" y="${b}" width="${Math.max(0, f.width - 2 * b)}" height="${Math.max(0, f.height - 2 * b)}" fill="#c8ab80"/>${wire ? `<path d="M${b * 2} ${f.height * 0.35}L${f.width / 2} ${pts[0].y}L${f.width - b * 2} ${f.height * 0.35}" fill="none" stroke="#3b3a36" stroke-width="${1.6 / k}"/>` : pts.map((p, i) => `<circle cx="${WandBack.seen(f, p.x)}" cy="${p.y}" r="${r}" fill="${known[i].x && known[i].y ? '#12472f' : '#ffc93c'}"/>`).join('')}</svg>`;
};
function _wbState(f) {
  const kind = WandNail.kind(f), n = getFrameMounts(f).length;
  if (WandExport.hangs(f, state)) return ['Hängt schon'];
  if (kind === 'rail') return ['Hängt an der Galerieschiene'];
  if (kind === 'standing') return ['Steht auf der Leiste'];
  if (WandKind.of(f) === 'poster' && kind === 'none') return ['Wird geklebt'];
  if (kind === 'none') return ['Kein Aufhänger'];
  if (WandNail.later(f)) return ['Grösse noch bestätigen', true];
  if (kind === 'measured') return [n > 1 ? `${n} Aufhänger, gemessen` : 'Gemessen'];
  if (kind === 'again' || kind === 'copy') return ['Mass noch bestätigen', true];
  return [WandBack.chosen(f) ? 'Noch messen' : 'Noch nichts gewählt', true];
}
function _wbDialog(title, html, foot, click) {
  const from = document.activeElement, d = document.createElement('dialog');
  d.className = 'hb-dialog'; d.setAttribute('aria-labelledby', 'hb-title');
  d.innerHTML = `<header><h2 id="hb-title" tabindex="-1">${title}</h2><button type="button" class="home-link" data-shut>Schliessen</button></header>${html}${foot}`;
  document.body.append(d);
  d.addEventListener('close', () => { d.remove(); if (!d._went && from && from.isConnected) from.focus({ preventScroll: true }); });
  d.addEventListener('keydown', e => e.stopPropagation());
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (e.target === d || (b && 'shut' in b.dataset)) { d.close(); return; } if (b) click(b, d); });
  d.showModal(); d.querySelector('h2').focus({ preventScroll: true });
}
const _wbRow = (f, attrs, small, end = '') => `<li><button type="button" ${attrs}><span class="hb-tiny">${_wbTiny(f)}</span><span class="hb-t">${escHtml(WandChecks.title(f))}${small}</span>${end}</button></li>`;
function _wbNames(f) {
  _wbDialog('Alle Bilder', `<ul>${state.frames.map(q => { const [t, open] = _wbState(q); return _wbRow(q, `data-pic="${escHtml(q.id)}" aria-current="${q === f}"`, `<small${open ? ' class="is-open"' : ''}>${t}</small>`); }).join('')}</ul>`, '', (b, d) => { if (b.dataset.pic) { d._went = true; d.close(); WandBack.go(b.dataset.pic); } });
}
/** The kind or the depth for others, never a measured figure: those belong to one frame. Only "in the middle" is as good for the next one. */
function _wbOthers(f, deep = WandCard.sub.haengen === 'tiefe') {
  const { how, pts, known, wire } = WandBack.read(f), marks = WandMounting.get(state).marks || {};
  const list = state.frames.filter(q => q !== f && WandKind.of(q) !== 'poster' && (deep || (WandBack.has(q) && !WandExport.hangs(q, state) && !marks[q.id])));
  if (!list.length) { showRuleToast('Kein anderes Bild kann das übernehmen.'); return; }
  const on = new Set(list.filter(q => deep || !WandBack.chosen(q)).map(q => q.id)), say = deep ? `Sie werden auch ${WandUnits.screenLength(WandKind.depth(f))} tief.` : how === 'none' ? 'Auch ohne Aufhänger.' : 'Sie bekommen die gleiche Art. Messen musst du jedes Bild selbst.';
  _wbDialog('Für andere übernehmen', `<p>${say}</p><ul>${list.map(q => _wbRow(q, `data-tick="${escHtml(q.id)}" aria-pressed="${on.has(q.id)}"`, `<small>${deep ? `${WandUnits.screenLength(WandKind.depth(q))} tief` : _wbState(q)[0]}</small>`, `<span class="hb-tick">${_wbL(_WB_SIGN.ok)}</span>`)).join('')}</ul>`, '<footer><button type="button" class="hb-btn is-main" data-take>Übernehmen</button></footer>', (b, d) => {
    const id = b.dataset.tick;
    if (id) { if (!on.delete(id)) on.add(id); b.setAttribute('aria-pressed', String(on.has(id))); return; }
    if (!('take' in b.dataset)) return;
    const to = list.filter(q => on.has(q.id)); d.close();
    if (!to.length) return;
    for (const q of to) {
      if (deep) { q.depthCm = WandKind.depth(f); continue; }
      if (how === 'none' || wire) { _wbKind(q, how === 'none' ? 'none' : 'wire', true); continue; }
      const mid = _wbMid(f, pts), y = p => Math.min(p.y, q.height * 0.75), x = p => (p.x > f.width / 2 + 0.05 ? Math.max(q.width / 2 + 0.1, q.width - (f.width - p.x)) : Math.abs(p.x - f.width / 2) <= 0.05 ? q.width / 2 : Math.min(q.width / 2 - 0.1, p.x));
      _wbSet(q, pts.map(p => ({ x: x(p), y: y(p) })), pts.map((p, i) => ({ x: (mid || Math.abs(p.x - f.width / 2) <= 0.05) && known[i].x })), false);
    }
    saveToHistory(); refreshUI();
    showRuleToast(to.length === 1 ? 'Für ein Bild übernommen.' : `Für ${to.length} Bilder übernommen.`);
  });
}

// ---- The picture, turned round over the wall --------------

let _wb = null;                // { el, pic, f, w, h, k }
const _wbBar = f => WandCard.moulding(f) || (WandKind.of(f) === 'canvas' ? '#c9ae85' : '#26262a');
const _wbShade = (hex, by) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('');
const _wbRound = f => f.shape === 'circle' || f.shape === 'oval';

/** Free space between header and sheet (or beside the column), px of the window. */
function _wbRoom() {
  const wrap = document.getElementById('svg-wrapper').getBoundingClientRect(), panel = document.querySelector('.app-body > .panel-right'), top = document.querySelector('.app-header').getBoundingClientRect().bottom;
  if (_wbHandy()) { const g = WandMenue.geo; return g.quer ? { left: 0, right: g.mx, top, bottom: g.H } : { left: 0, right: g.W, top, bottom: g.H - g.foot - g.mh }; }
  if (WandFull.sideways()) return { left: wrap.left, right: Math.min(wrap.right, panel.offsetLeft || innerWidth), top, bottom: Math.min(innerHeight, wrap.bottom) };
  return { left: 0, right: innerWidth, top, bottom: panel.offsetTop > top + 120 ? panel.offsetTop : innerHeight - 290 };
}
function _wbFront(f) {
  const w = f.width, h = f.height, l = WandCard.look(f), bare = WandKind.bare(f), b = bare ? 0 : l.bar, in_ = bare ? 0 : l.bar + l.mat, url = state.showImages !== false ? getFrameImageUrl(f) : null, iw = Math.max(0.1, w - 2 * in_), ih = Math.max(0.1, h - 2 * in_);
  const cut = _wbRound(f) ? `<clipPath id="hb-cut"><ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}"/></clipPath>` : '';
  return `<svg viewBox="0 0 ${w} ${h}">${cut}<g${cut ? ' clip-path="url(#hb-cut)"' : ''}><rect width="${w}" height="${h}" fill="${bare ? '#f4f0e7' : _wbBar(f)}"/>${bare ? '' : `<rect x="${b}" y="${b}" width="${Math.max(0, w - 2 * b)}" height="${Math.max(0, h - 2 * b)}" fill="${WandCard.mat(f)}"/>`}${url ? WandCrop.svg(f, escHtml(url), in_, in_, iw, ih, { id: 'hb-crop' }) : `<path d="M${in_} ${in_}h${iw}v${ih}h${-iw}zl${iw} ${ih}M${w - in_} ${in_}L${in_} ${h - in_}" fill="#fbf9f3" stroke="#0003" stroke-width="${w / 400}"/>`}</g></svg>`;
}
/** The back as it is seen: every x from the left edge there. */
function _wbBack(f, k, drag) {
  const w = f.width, h = f.height, u = 1 / k, b = Math.max(6 * u, WandKind.bare(f) ? Math.min(3, w / 8) : WandCard.look(f).bar), { pts, known, wire } = WandBack.read(f), at = WandBack._at(f), round = _wbRound(f), focus = document.activeElement && document.activeElement.id;
  const shape = (d, fill) => (round ? `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${Math.max(0, w / 2 - d)}" ry="${Math.max(0, h / 2 - d)}" fill="${fill}"/>` : `<rect x="${d}" y="${d}" width="${Math.max(0, w - 2 * d)}" height="${Math.max(0, h - 2 * d)}" fill="${fill}"/>`);
  const glow = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r * u}" fill="url(#hb-${c})"/>`;
  let o = `<svg viewBox="0 0 ${w} ${h}"><defs>${[['open', '#ffc93c'], ['done', '#3fb27c']].map(([id, c]) => `<radialGradient id="hb-${id}"><stop offset="0.35" stop-color="${c}" stop-opacity="0.85"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>${shape(0, _wbShade(_wbBar(f), 0.92))}${shape(b, WandKind.of(f) === 'canvas' ? '#ece7dc' : '#c8ab80')}`;
  if (!round) for (const [x, y, v] of [[w * 0.25, b, 0], [w * 0.75, b, 0], [w * 0.25, h - b, 0], [w * 0.75, h - b, 0], [b, h * 0.3, 1], [b, h * 0.7, 1], [w - b, h * 0.3, 1], [w - b, h * 0.7, 1]]) o += `<rect x="${x - (v ? 3 : 7) * u}" y="${y - (v ? 7 : 3) * u}" width="${(v ? 6 : 14) * u}" height="${(v ? 14 : 6) * u}" rx="${u}" fill="#8f8b82"/>`;
  if (h * k > 120) o += `<text x="${w / 2}" y="${h - b - 14 * u}" text-anchor="middle" font-size="${13 * u}" fill="#6b5230">Rückseite</text>`;
  const list = pts.map((p, i) => ({ x: WandBack.seen(f, p.x), y: p.y, ok: known[i].x && known[i].y, kx: known[i].x, ky: known[i].y }));
  if (drag) list[drag.i] = { ...list[drag.i], x: drag.x, y: drag.y, ok: false, kx: false, ky: false };
  const sel = drag ? drag.i : at;
  if (sel != null && list[sel]) {                                // from which edges is measured
    const q = list[sel], line = (d, ok) => `<path d="${d}" fill="none" stroke="${ok ? '#12472f' : '#7a4b00'}" stroke-width="${2 * u}"${ok ? '' : ` stroke-dasharray="${5 * u} ${4 * u}"`}/>`, edge = (d, id, ok) => `<path d="${d}" stroke="${focus === id ? '#ffc93c' : ok ? '#12472f' : '#7a4b00'}" stroke-width="${(focus === id ? 6 : 3) * u}"/>`;
    o += edge(`M0 0H${w}`, 'hb-y', q.ky) + line(`M${q.x} 0V${Math.max(0, q.y - 8 * u)}`, q.ky);
    if (!wire) o += edge(`M0 0V${h}`, 'hb-x', q.kx) + line(`M0 ${q.y}H${Math.max(0, q.x - 9 * u)}`, q.kx);
  }
  const name = (q, i) => `${wire ? 'Draht' : `Aufhänger ${i + 1}`}, ${q.ok ? 'gemessen' : 'noch messen'}`, hit = (q, i, inner) => `<g class="hb-hook" tabindex="0" role="button" data-hook="${i}" aria-label="${name(q, i)}" aria-pressed="${sel === i}">${inner}</g>`;
  if (wire && list[0]) {
    const q = list[0], y = Math.min(h * 0.6, Math.max(q.y + 6, h * 0.3)), l = b + 2;
    o += hit(q, 0, `${q.ok ? '' : glow(w / 2, q.y, 26, 'open')}<path d="M${l} ${y}L${w / 2} ${q.y}L${w - l} ${y}" fill="none" stroke="#3b3a36" stroke-width="${2 * u}"/>${[l, w - l].map(x => `<circle cx="${x}" cy="${y}" r="${6 * u}" fill="none" stroke="#5d5a53" stroke-width="${3 * u}"/>`).join('')}`);
  } else list.forEach((q, i) => {
    const saw = list.length === 1 && Math.abs(q.x - w / 2) < 0.05, x = q.x, y = q.y;
    o += hit(q, i, `<circle cx="${x}" cy="${y + 6 * u}" r="${24 * u}" fill="transparent"/>${!q.ok || sel === i ? glow(x, y, sel === i ? 32 : 26, q.ok ? 'done' : 'open') : ''}` + (saw
      ? `<path d="M${x - 15 * u} ${y}h${30 * u}v${7 * u}h${-30 * u}zM${x - 10 * u} ${y}${[1, -1, 1, -1, 1, -1, 1, -1].map(d => `l${2.5 * u} ${3.4 * u * d}`).join('')}" fill="#6a6760" stroke="#2f2e2a" stroke-width="${u}"/>`
      : `<rect x="${x - 5 * u}" y="${y + 5 * u}" width="${10 * u}" height="${17 * u}" rx="${2 * u}" fill="#6a6760"/><circle cx="${x}" cy="${y + 16 * u}" r="${1.8 * u}" fill="#c9c6bd"/><circle cx="${x}" cy="${y + 3 * u}" r="${7 * u}" fill="none" stroke="#3b3a36" stroke-width="${3 * u}"/>`));
  });
  return o + '</svg>';
}

const _wbPose = p => `translate3d(${p.x}px, ${p.y}px, 0) scale(${p.s}) rotateY(${p.r}deg)`;
/** Where the picture stands on the wall, seen from its place here. */
function _wbOnWall(f) {
  const wrap = document.getElementById('svg-wrapper').getBoundingClientRect(), m = toSvg(f.x + f.width / 2, f.y + f.height / 2);
  return { x: wrap.left + m.x - _wb.cx, y: wrap.top + m.y - _wb.cy, s: scale(f.width) / _wb.w, r: 0 };
}
/** Size and place of the large picture. */
function _wbPlace(f) {
  const r = _wbRoom(), top = r.top + 64, side = WandCard.sub.haengen === 'tiefe', W = r.right - r.left - 76, H = r.bottom - top - 26, k = Math.max(0.5, Math.min(W / f.width, H / f.height));
  Object.assign(_wb, { k, w: f.width * k, h: f.height * k, cx: (r.left + r.right) / 2, cy: top + H / 2, side });
  const s = _wb.pic.style, d = Math.max(1, WandKind.depth(f) * k);
  Object.assign(s, { left: `${_wb.cx - _wb.w / 2}px`, top: `${_wb.cy - _wb.h / 2}px`, width: `${_wb.w}px`, height: `${_wb.h}px` });
  s.setProperty('--d', `${d}px`);
  _wb.el.style.perspectiveOrigin = `${_wb.cx}px ${_wb.cy}px`;
  Object.assign(_wb.name.style, { left: `${_wb.cx}px`, top: `${r.top + 10}px`, maxWidth: `${r.right - r.left - 32}px` });
}
function _wbTurned() { return { x: 0, y: 0, s: _wb.side ? 0.78 : 1, r: _wb.side ? 52 : 180 }; }
function _wbPaint(drag) {
  const f = _wb.f, back = _wb.pic.querySelector('.hb-back'), front = _wb.pic.querySelector('.hb-front'), hook = document.activeElement && document.activeElement.dataset && back.contains(document.activeElement) ? document.activeElement.dataset.hook : null;
  const b = _wbBack(f, _wb.k, drag), a = _wbFront(f);
  if (back._html !== b) { back.innerHTML = back._html = b; if (hook != null) back.querySelector(`[data-hook="${hook}"]`)?.focus({ preventScroll: true }); }
  if (front._html !== a) front.innerHTML = front._html = a;
  const c = _wbBar(f), s = _wb.pic.style;
  for (const [n, by] of [['--l', 0.86], ['--r', 0.8], ['--t', 1.12], ['--b', 0.6]]) s.setProperty(n, _wbShade(WandKind.of(f) === 'canvas' ? '#ece7dc' : c, by));
  _wb.pic.toggleAttribute('data-round', _wbRound(f)); _wb.pic.toggleAttribute('data-side', _wb.side);
  const t = `${escHtml(WandChecks.title(f))}`;
  if (_wb.name._t !== t) { _wb.name._t = t; _wb.name.innerHTML = `<span>${t}</span>${_wbL(_WB_SIGN.down)}`; }
}
/** Should it be there now? Called whenever the card, the tab or the page changes. */
WandBack.sync = function () {
  const card = document.getElementById('home-card'); if (!card) return;
  const f = WandCard.frame(), b = document.body.dataset;
  if (!f || WandCard.tab !== 'haengen' || WandHome.view() !== 'picture' || (window.WandRoomPage && WandRoomPage.on) || (window.Wand3D && Wand3D.active) || (window.WandHangMode && WandHangMode.on()) || !(_wbHandy() ? WandBild.behind() : b.homeSettings === 'open')) WandBack.want = false;
  if (!f || WandBack._of !== f.id) { WandBack._of = f ? f.id : null; WandBack.sel = null; }
  if (!WandBack.want || WandKind.of(f) === 'poster' || !(WandBack.has(f) || WandCard.sub.haengen === 'tiefe')) return _wbClose();
  if (_wb && _wb.f.id !== f.id) { const old = _wb; _wb = null; old.el.dataset.gone = 'over'; setTimeout(() => old.el.remove(), 260); }
  if (!_wb) return _wbShow(f, !!document.querySelector('.hb-view[data-gone="over"]'));
  _wb.f = f;
  const was = [_wb.w, _wb.h, _wb.cx, _wb.cy, _wb.side].join();
  _wbPlace(f); _wbPaint();
  if (was !== [_wb.w, _wb.h, _wb.cx, _wb.cy, _wb.side].join()) _wb.pic.style.transform = _wbPose(_wbTurned());
};
function _wbShow(f, over) {
  const el = document.createElement('div');
  el.className = 'hb-view';
  el.innerHTML = '<div class="hb-board"></div><div class="hb-pic"><div class="hb-back"></div><i class="hb-l"><b></b></i><i class="hb-r"></i><i class="hb-t"></i><i class="hb-b"></i><div class="hb-front"></div></div><button type="button" class="hb-name" data-back="names" aria-haspopup="dialog" aria-label="Alle Bilder"></button>';
  document.querySelector('.app').append(el);
  _wb = { el, pic: el.querySelector('.hb-pic'), name: el.querySelector('.hb-name'), f };
  document.body.dataset.back = 'on';
  _wbPlace(f); _wbPaint();
  _wb.pic.style.transition = 'none'; el.dataset.on = over ? 'over' : '';
  _wb.pic.style.transform = _wbPose(over ? { ..._wbTurned(), s: _wbTurned().s * 0.94 } : _wbOnWall(f));
  _wb.pic.getBoundingClientRect();                             // the start is seen before it goes
  _wb.pic.style.transition = ''; el.dataset.on = 'on';
  _wb.pic.style.transform = _wbPose(_wbTurned());
  el.addEventListener('pointerdown', _wbDown);
}
function _wbClose() {
  if (!_wb) return;
  const { el, f, pic } = _wb, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  delete document.body.dataset.back; clearTimeout(_wbTimer);
  if (still || !state.frames.includes(f) || (window.Wand3D && Wand3D.active)) { el.remove(); _wb = null; return; }
  el.dataset.gone = 'back'; pic.style.transform = _wbPose(_wbOnWall(f)); _wb = null;
  setTimeout(() => el.remove(), 480);
}
/** Back to the wall. */
WandBack.close = function () { WandBack.want = false; WandBack.sel = null; if (_wbHandy()) { WandBlatt.close(); return; } WandFull.settings(false); WandBack.sync(); WandCard.update(); };

// ---- A finger on the back ---------------------------------

function _wbDown(e) {
  if (!_wb || e.button || e.target.closest('.hb-name') || _wb.held) return;      // one finger sets a hanger; a second one, or the heel of the hand, does nothing
  const f = _wb.f, r = _wb.pic.querySelector('.hb-back').getBoundingClientRect(), out = 24, side = _wb.side;
  if (e.clientX < r.left - out || e.clientX > r.right + out || e.clientY < r.top - out || e.clientY > r.bottom + out) { WandBack.close(); return; }
  if (document.activeElement && document.activeElement.matches('input')) document.activeElement.blur();
  if (side || WandNail.later(f) || Math.abs(r.width - _wb.w) > 2) return;      // still turning
  const cm = q => ({ x: (q.clientX - r.left) / _wb.k, y: (q.clientY - r.top) / _wb.k }), p = cm(e), { how, pts, known, wire } = WandBack.read(f), kind = WandNail.kind(f);
  if (how === 'none' || kind === 'again' || kind === 'copy' || WandExport.hangs(f, state)) return;
  if (wire) { WandBack._of = f.id; WandBack.sel = 0; WandCard.update(); return; }
  const list = pts.map(m => ({ x: WandBack.seen(f, m.x), y: m.y }));
  let i = -1, near = 30 / _wb.k;
  list.forEach((q, n) => { const d = Math.hypot(q.x - p.x, q.y + 8 / _wb.k - p.y); if (d < near) { near = d; i = n; } });
  if (i < 0 && !(p.x > 0.5 && p.x < f.width - 0.5 && p.y > 0.5 && p.y < f.height - 0.5)) return;
  e.preventDefault();
  if (i < 0) {
    if (pts.length >= WandBack.MAX) { showRuleToast(`Mehr als ${WandBack.MAX} gehen nicht.`); return; }
    pts.push({}); known.push({}); list.push({ ...p }); i = pts.length - 1;
  }
  const fresh = !pts[i].y, from = { ...list[i] }, fixed = !fresh && (known[i].y || (known[i].x && !_wbMid(f, pts)));
  let go = fresh, at = _wbSnap(f, list, i, from), refused = false;
  const here = _wb; here.held = true;
  if (fresh) { WandBack._of = f.id; _wbPaintNew(f, list, i, at); }
  const move = q => {
    if (q.pointerId !== e.pointerId) return;
    const n = cm(q); if (!go && Math.hypot(n.x - p.x, n.y - p.y) * _wb.k < 8) return;
    if (fixed) { refused = true; return; }
    go = true; at = _wbSnap(f, list, i, { x: from.x + n.x - p.x, y: from.y + n.y - p.y });
    if (fresh) _wbPaintNew(f, list, i, at); else _wbPaint({ i, ...at });
  };
  const up = q => {
    if (q.pointerId !== e.pointerId) return;
    here.held = false;
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!_wb || _wb.f !== f) return;
    WandBack._of = f.id; WandBack.sel = i;
    if (refused) showRuleToast('Gemessen. Ändere die Zahl, nicht den Platz.');
    if (!go || q.type === 'pointercancel') { WandBack.sel = fresh ? null : i;      // broken off: everything stays as it was
      WandCard.update(); _wbPaint(); return; }
    pts[i] = { x: WandBack.seen(f, at.x), y: at.y }; known[i] = {};
    if (pts.length === 1) pts[0].x = _wbBeside(f, pts[0].x);
    _wbWrite(f, pts, known);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
/** A new one, not saved yet: drawn on a copy of the picture. */
function _wbPaintNew(f, list, i, at) {
  const was = { mounts: f.mounts, hardware: f.hardware, mountOffset: f.mountOffset, typed: WandNail._typed[f.id] };
  const { known } = WandBack.read(f), pts = list.map(q => ({ x: WandBack.seen(f, q.x), y: q.y }));
  _wbSet(f, pts, [...known, {}], false); _wbPaint({ i, ...at });
  f.mounts = was.mounts; f.hardware = was.hardware; f.mountOffset = was.mountOffset; if (was.typed) WandNail._typed[f.id] = was.typed; else delete WandNail._typed[f.id];
}
/** To the middle, to the height of another one, or opposite of it: only a help for the eye, no figure. */
function _wbSnap(f, list, i, p) {
  const t = 11 / _wb.k, cut = (v, max) => Math.max(0.5, Math.min(max - 0.5, v));
  let { x, y } = p;
  if (Math.abs(x - f.width / 2) < t) x = f.width / 2;
  list.forEach((q, n) => { if (n === i) return; if (Math.abs(y - q.y) < t) y = q.y; if (Math.abs(x - (f.width - q.x)) < t) x = f.width - q.x; });
  return { x: Math.round(cut(x, f.width) * 100) / 100, y: Math.round(cut(y, f.height) * 100) / 100 };
}

(function initBack() {
  if (!window.WandHome || !WandHome.on() || !document.getElementById('home-card')) return;
  const pane = document.getElementById('hc-pane-haengen'), deep = document.getElementById('hc-depth');
  WandBack.update = f => WandBack.depthPage(deep, f);
  pane.addEventListener('click', e => { const b = e.target.closest('[data-back]'); if (b) _wbAct(b.dataset.back, b); });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.hb-view [data-back]'); if (b) _wbAct(b.dataset.back, b);
  });
  pane.addEventListener('focusin', e => { if (!e.target.closest('.hb-f, .hb-own')) return; if (e.target.matches('input')) { if (e.target.value) e.target.select(); if (_wb) _wbPaint(); } });
  pane.addEventListener('focusout', e => { if (e.target.matches('.hb-f input')) requestAnimationFrame(() => { const f = WandCard.frame(); if (_wb) _wbPaint(); if (f && WandBack.sel != null && WandBack._of === f.id) { const k = WandBack.read(f).known[WandBack.sel]; if (k && k.x && k.y && pane._fresh) { pane._fresh = false; _wbOn(f, WandBack.sel); } } }); });
  pane.addEventListener('change', e => {
    const i = e.target, f = WandCard.frame(); if (!f || !i.matches('#hb-x, #hb-y, #hb-depth')) return;
    const back = () => { i.value = i.defaultValue; };
    if (i.value.trim() === '' && !WandUnits.unread(i)) return back();
    const cm = WandUnits.getInputValueOr(i, NaN);
    if (i.id === 'hb-depth') { if (!WandBack.setDepth(f, cm)) back(); return; }
    pane._fresh = true;
    if (Number.isFinite(cm)) { if (!_wbFigure(f, i.id.slice(3), cm)) back(); } else { showRuleToast(WandUnits.unreadText()); back(); }
  });
  pane.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('.hb-f input, .hb-own input')) return;
    e.preventDefault();
    const y = e.target.id === 'hb-y'; e.target.blur();
    if (y) { const x = document.getElementById('hb-x'); if (x && !x.closest('.hb-f').hasAttribute('data-known')) x.focus({ preventScroll: true }); }
  });
  document.addEventListener('keydown', e => {
    if (!_wb || document.querySelector('dialog[open]')) return;
    const h = e.target.closest && e.target.closest('.hb-hook');
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (e.target.matches('input')) e.target.value = e.target.defaultValue; WandBack.close(); document.getElementById('hc-tab-haengen')?.focus({ preventScroll: true }); return; }
    if (h) {
      const f = _wb.f, i = Number(h.dataset.hook), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      e.stopPropagation();
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); WandBack._of = f.id; WandBack.sel = i; WandCard.update(); document.getElementById('hb-y')?.focus({ preventScroll: true }); }
      if (d) {
        e.preventDefault();
        const { pts, known, wire } = WandBack.read(f); if (wire || !pts[i]) return;
        if (known[i].y || (known[i].x && !_wbMid(f, pts))) { showRuleToast('Gemessen. Ändere die Zahl, nicht den Platz.'); return; }
        const cut = (v, max) => Math.max(0.5, Math.min(max - 0.5, v));
        pts[i] = { x: cut(pts[i].x - d[0], f.width), y: cut(pts[i].y + d[1], f.height) }; if (d[0]) known[i].x = false;
        if (pts.length === 1 && !known[i].x) pts[0].x = _wbBeside(f, pts[0].x);
        WandBack._of = f.id; WandBack.sel = i; _wbWrite(f, pts, known);
      }
    } else if (['Delete', 'Backspace', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && !e.target.closest('input, #home-card, #blatt')) e.stopPropagation();      // the wall behind it gets no keys
  }, true);
  const again = () => { if (_wb || WandBack.want) WandBack.sync(); };
  new MutationObserver(again).observe(document.body, { attributes: true, attributeFilter: ['data-home-settings', 'data-home-view', 'data-home-bar', 'data-room', 'data-3d'] });
  addEventListener('resize', again);
  if (window.visualViewport) visualViewport.addEventListener('resize', () => requestAnimationFrame(again));
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(again)).observe(document.querySelector('.app-body > .panel-right'));
  WandCard.update();
})();
