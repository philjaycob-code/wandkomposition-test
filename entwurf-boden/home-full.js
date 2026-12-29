// ============================================================
// WANDKOMPOSITION — One wall over the whole screen, and what lies on it
// ============================================================
// Zuhause and Gratis, every size. The wall has the whole screen and stays;
// everything else lies on it (the look: design/entwurf-studio.html):
//
//   top       what now        Raum, Gestalten, Aufhängen: always there, also
//                             with a picture chosen (job 48, home-ui.js)
//                             undo and menu at the right, one row (job 51)
//             where am I      on its side and on a computer wall and idea
//                             stand there, too; upright they are cards in
//                             "Raum" and in "Ideen"
//   the one   how do I look   the right pill on the floor (home-boden.js): 3D, 2D
//   button                    or Ganz, whatever leads on from here
//                             (`lastPlace`). "Fokus"
//                             stands with what is chosen: picture, furniture,
//                             several, a thing in "Dein Raum"
//   bar       what can I do   nothing chosen: the tools; a picture: its tabs;
//                             furniture: Grösse, Lage
//   sheet     a chosen thing shows one line (name, size, copy, delete,
//             close); its settings open with a tap on the bar. Several
//             chosen pictures: the same line, a tap on it opens their tools.
//             Computer and iPad on its side: a column beside the bar,
//             always open, so the wall has its own place (WandFull.wide)
//
// A tap beside everything lets go of the choice and does nothing else: header
// and bar always stay (owner, 26.12.2026). The wall moves aside
// only when a sheet would cover it, never under a finger; it always leaves
// a strip free for the small bar of a chosen picture.
//
// Motion (job 27, G2, feel.js): the state is final at once, sheet and wall
// only glide after it. The plan can not be pushed off the screen (keepWall,
// holdWall). Nothing here is saved: the view is state.view as everywhere.
// ============================================================

window.WandFull = window.WandFull || {};

WandFull.SIDEWAYS = '(min-width: 1000px) and (orientation: landscape)';      // the column of a computer. Phone and tablet have one menu either way up (job 110, home-menue.js)

WandFull.on = () => !!window.WandHome && WandHome.on();
WandFull.sideways = () => matchMedia(WandFull.SIDEWAYS).matches;
/** Computer and iPad on its side: the settings have a column of their own beside the wall, always open. */
WandFull.WIDE = '(min-width: 1000px) and (orientation: landscape) and (min-height: 501px)';
WandFull.wide = () => WandFull.on() && matchMedia(WandFull.WIDE).matches;

/** The sheets that lie on the wall now; one that covers it all does not count. */
/** Where an element stands in the end, not where its glide shows it now. */
const _wfPlace = e => { const r = e.getBoundingClientRect(), g = WandFeel.seen(e); return new DOMRect(r.x - (g.x ? g.x.p : 0), r.y - (g.y ? g.y.p : 0), r.width, r.height); };
const _wfSheets = all => [...document.querySelectorAll('#home-sheet, #blatt, .app-body > .panel, #home-ask, #home-list, #home-select-bar, #home-ready, #room-page')]
  .filter(e => !('leaving' in e.dataset) && e.checkVisibility()).map(e => Object.assign(_wfPlace(e), { room: e.id === 'room-page' || (e.id === 'blatt' && 'room' in document.body.dataset) })).filter(r => r.height > 4 && r.left < document.getElementById('svg-wrapper').getBoundingClientRect().right - 1 && (all || r.room || WandFull.sideways() || r.top > innerHeight * 0.3));      // "Dein Raum" always counts: it never covers the wall
/** "Dein Raum" beside the wall while the bar stays below (a low window with a mouse). */
const _wfRoomBeside = () => !!window.WandRoomPage && WandRoomPage.on && !WandFull.sideways() && WandRoomPage.column();

/** Room the header, the switch and the bar take from the wall (px). Null: another page. A sheet counts only for "Fokus" (`sheet`). */
WandFull.insets = function (sheet) {
  if (!WandFull.on()) return null;
  const w = document.getElementById('svg-wrapper').getBoundingClientRect(), h = document.querySelector('.app-header').getBoundingClientRect(), dock = document.getElementById('home-dock');
  if (window.WandMenue && WandMenue.on()) return WandMenue.insets(w, h, dock, sheet);      // phone and tablet (home-menue.js)
  const px = (name, or) => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return v >= 0 ? v : or; };
  const b = dock.checkVisibility() ? dock.getBoundingClientRect() : { top: w.bottom - px('--bar-h', 62) - px('--edge-b', 0), left: WandFull.wide() ? w.right : w.right - 80 };
  const top = Math.max(0, Math.round(h.bottom - w.top)) + 8, side = WandFull.sideways(), over = _wfSheets();
  const task = WandFull.taskRoom(), floor = sheet && window.WandBoden && WandBoden.low ? { low: WandBoden.low(), left: WandBoden.column() } : {};      // the pictures on the floor count for messages, as an open sheet does
  // Beside the bar a sheet counts as a column, but not one that is only the line of the chosen thing: it lies in the strip below that is kept free already.
  if (side) return { top, bottom: 14 + task, left: 14, right: Math.round(Math.max(0, w.right - Math.min(b.left, floor.left ?? b.left, ...(sheet ? over.filter(r => r.top < w.bottom - 14 - task).map(r => r.left) : [])))) + 14 };
  if (sheet && _wfRoomBeside()) return { top, bottom: Math.round(w.bottom - b.top) + 14 + task, left: 14, right: Math.round(w.right - Math.min(w.right, ...over.map(r => r.left))) + 14 };
  const bottom = Math.round(w.bottom - Math.min(b.top, ...(sheet ? over.map(r => r.top) : []))) + 14 + task;
  return { top, bottom: floor.low == null ? bottom : Math.max(bottom, Math.round(w.bottom - floor.low) + 14), left: 14, right: 14 };
};

/**
 * The whole wall (box in cm) at its one place (owner, 28.12.: the board does not jump between Messen, Gestalten and Hängen): always as if the
 * sheet (upright, 224 px on every page) or the column (sideways) were open, whether it is or not, and with room for the small bar where there is some.
 */
WandFull.SHEET = 224;
WandFull.fit = function (box) {
  if (window.WandMenue && WandMenue.on()) return WandMenue.fit(box);      // phone and tablet: one place for the wall, whatever is open
  const el = document.getElementById('svg-wrapper'), w = el.getBoundingClientRect(), dock = document.getElementById('home-dock'), root = getComputedStyle(document.documentElement);
  const px = (name, or) => { const v = parseFloat(root.getPropertyValue(name)); return v >= 0 ? v : or; };
  const top = Math.max(0, Math.round(document.querySelector('.app-header').getBoundingClientRect().bottom - w.top)) + 8, left = 14, bar = px('--bar-h', 62) + px('--edge-b', 0), low = dock.checkVisibility() && !WandFull.sideways() ? w.bottom - dock.getBoundingClientRect().top : WandFull.sideways() ? 0 : bar;
  const side = WandFull.sideways() || (window.WandRoomPage && WandRoomPage.column());
  // The column: part of the canvas' own edge on a computer, over the canvas in a low window (theme-home.css, #room-page).
  const right = !side ? 14 : WandFull.wide() ? 14 : 14 + Math.min(320, innerWidth * 0.46) + (WandFull.sideways() ? px('--bar-w', 80) : 0) + px('--edge-r', 0);
  const end = side ? el.clientHeight - low - 14 : el.clientHeight - low - WandFull.SHEET - 10, W = el.clientWidth - left - right, H = Math.max(60, end - top);
  let s = Math.min(W / box.width, H / box.height);
  if (!(s > 0)) s = state.view.pxPerCm > 0 ? state.view.pxPerCm : 0.1;
  const free = H - box.height * s, y = top + (free > 64 ? (free - 64) / 2 : 0);
  return { pxPerCm: s, zoom: 1, panX: left + (W - box.width * s) / 2 - box.x * s, panY: y - box.y * s, userAdjusted: false };
};

const _wfSame = (a, b) => !!a && !!b && ['panX', 'panY'].every(k => Math.abs(a[k] - b[k]) < 0.5) && Math.abs(a.pxPerCm * a.zoom - b.pxPerCm * b.zoom) < 0.001;

/** 'whole' | 'focus' | 'free' — what the view shows now, in the plan or in 3D. */
WandFull.where = function () {
  if (window.Wand3D && Wand3D.active) return Wand3D.view && !Wand3D.view.isHome() ? 'free' : 'whole';
  if (window.WandFocus && WandFocus.on) return 'focus';
  return state.view.userAdjusted === false ? 'whole' : 'free';
};

// ---- The wall glides -----------------------------------------

const _wfLook = o => ({ transform: `translate(${o.x || 0}px, ${o.y || 0}px) scale(${1 + (o.s || 0)})` });
const _wfSeen = () => { const q = WandFeel.seen(document.getElementById('wall-svg')), v = k => (q[k] ? q[k].p : 0); return { x: v('x'), y: v('y'), s: v('s') }; };

/**
 * While the drawing is seen off its place (`way`: all its offsets on the way, as `_wfLook` takes them), what lies outside its own box is needed as well:
 * a wall that comes nearer begins small, and its box, as large as the screen, begins just as small. So the box cuts nothing off then
 * (`data-beyond`, theme-home.css); the wall's area still does, so nothing comes over the header, a sheet or the column. Only while it
 * glides: at rest the box is the limit again. `_out`: the part the eye passes on the way, in px of the drawing (the squares of
 * "Dein Raum" fill it, room-page.js grid). Null: it stands at its place.
 * `far` (a glide): what lies outside the screen at the end is only passed: a large photo there is drawn from a small file, or the browser
 * unpacks every original of the wall for it and the glide stands still (`WandWallPhoto.pass`, ZO-1). `_far`: the first offset of that way, null without one. `grows`: the wall is seen at
 * another size on the way: figures, glow and marks keep theirs at every size, so they would begin several times too large; they come when it stands (`data-grows`).
 */
WandFull._far = null;
WandFull._beyond = function (way, far = false, grows = false) {
  const svg = document.getElementById('wall-svg'), w = document.getElementById('svg-wrapper'), W = w.clientWidth, H = w.clientHeight;
  if (!way) {
    if (WandFull._out) { WandFull._out = null; WandFull._far = null; delete svg.dataset.beyond; delete svg.dataset.grows; svg.querySelector('.rp-far')?.remove(); if (window.WandWallPhoto) WandWallPhoto.pass(null); }
    return null;
  }
  const at = (edge, k) => way.map(o => (edge - o[k]) / (1 + o.s)), x = Math.min(0, ...at(0, 'x')), y = Math.min(0, ...at(0, 'y'));
  svg.dataset.beyond = ''; WandFull._far = far ? way[0] : null; svg.toggleAttribute('data-grows', grows);
  return WandFull._out = { x, y, w: Math.max(W, ...at(W, 'x')) - x, h: Math.max(H, ...at(H, 'y')) - y };
};
/** The end of the glide that began with `out`; one that another glide took over has nothing to end any more. */
const _wfThere = out => () => { if (WandFull._out === out) WandFull._beyond(null); };

/**
 * The view is `to` at once and drawn once; the drawing glides there from where it is seen. A glide that is running is taken over with
 * its speed, told in the new view: an offset counts in shares of the view it belongs to, so handed on as it is the wall would shrink
 * to a speck or turn over when somebody changes his mind on the way from "Fokus" to "Ganz".
 */
WandFull.glideTo = function (to, vel) {
  cancelCameraAnimation();
  const v = state.view, k0 = v.pxPerCm * v.zoom, k1 = to.pxPerCm * to.zoom, o = _wfSeen(), s = (1 + o.s) * k0 / k1, run = WandFeel.seen(document.getElementById('wall-svg'));
  const add = { x: (1 + o.s) * v.panX - s * to.panX, y: (1 + o.s) * v.panY - s * to.panY, s: s - 1 - o.s };
  if (!vel && run.s) {
    const vs = run.s.v * k0 / k1;
    vel = { x: run.x.v + run.s.v * v.panX - vs * to.panX, y: run.y.v + run.s.v * v.panY - vs * to.panY, s: vs };
  }
  Object.assign(v, to);
  if (window.WandGlow) WandGlow.viewRests(false);                  // drawn once, then only moved: the soft glow
  const from = WandFeel.gliding() ? WandFeel.way({ x: o.x + add.x, y: o.y + add.y, s: s - 1 }, vel) : null;
  const grows = Math.abs(Math.log(s)) > 0.2;
  let out = WandFull._beyond(from, true, grows);
  render();
  if (WandFull._out !== out) out = WandFull._beyond(from, true, grows);         // the drawing itself sent the view somewhere (WandFocus.sync)
  WandFeel.glide(document.getElementById('wall-svg'), add, { show: _wfLook, vel, end: _wfThere(out), drawn: !run.s });
};

/** A finger comes down: the wall stands still where it is seen, and that is the view. */
WandFull.freeze = function () {
  const el = document.getElementById('wall-svg'), o = _wfSeen(), v = state.view, held = _wfSame(WandFull._held, v), near = _wfSame(WandFull._near, v);
  if (!WandFeel.seen(el).x) return;
  WandFeel.stop(el); WandFull._beyond(null); WandFull._late = true;                        // it was on its way: it goes on when the finger is up
  v.zoom *= 1 + o.s; v.panX = o.x + (1 + o.s) * v.panX; v.panY = o.y + (1 + o.s) * v.panY;
  if (held) WandFull._held = { ...v };                             // still the finger's view: `settle` brings it home when nothing else happens
  if (near) Object.assign(WandFull._near, v);
  render();
};

/** A finger pushes the wall: `from` = the view it began with, dx, dy = its way. At the edge the wall gives a little. */
WandFull.push = function (from, dx, dy) {
  const v = state.view;
  Object.assign(v, from, { panX: from.panX + dx, panY: from.panY + dy, userAdjusted: true });
  const want = { x: v.panX, y: v.panY };
  WandFull.afterFinger();
  const soft = d => Math.sign(d) * 70 * (1 - 1 / (1 + Math.abs(d) * 0.45 / 70));
  WandFull._over = { x: soft(want.x - v.panX), y: soft(want.y - v.panY) };
  if (window.WandGlow) WandGlow.viewMoves();
  WandFull._beyond(WandFull._over.x || WandFull._over.y ? [{ ...WandFull._over, s: 0 }] : null);
  render();
  WandFeel.hold(document.getElementById('wall-svg'), { ...WandFull._over, s: 0 }, _wfLook);
};

/** It lets go with `speed` (px per second): the wall runs out, or comes back from the edge. `goesOn`: a second finger came. */
WandFull.letGo = function (speed, goesOn) {
  const v = state.view, was = { ...v }, over = WandFull._over || { x: 0, y: 0 };
  WandFull._over = null;
  if (!goesOn && WandFull.comeHome(over.x || over.y ? null : speed)) return;
  if (WandFeel.gliding() && !over.x && !over.y && Math.hypot(speed.x, speed.y) > 60) {
    const to = { ...v, panX: v.panX + speed.x * 0.2, panY: v.panY + speed.y * 0.2 };
    Object.assign(v, to); WandFull.afterFinger();
    const end = { ...v };
    Object.assign(v, was);
    WandFull.glideTo(end, speed);
  } else WandFeel.glide(document.getElementById('wall-svg'), {}, { show: _wfLook, end: _wfThere(WandFull._out) });
};

/** How much larger, or how much of the wall pushed away, before the view counts as another one than "Ganz". */
WandFull.FAR = 0.15;
/** Is the wall no longer whole on the screen: enlarged, pushed aside or made small by more than that? */
WandFull.far = function () {
  const v = state.view, w = document.getElementById('svg-wrapper');
  if (v.userAdjusted === false || !w.clientWidth) return false;
  const fit = computeFitView(), k = v.pxPerCm * v.zoom, k0 = fit.pxPerCm * fit.zoom;
  if (_wfSame(fit, v)) return false;
  if (k > k0 * (1 + WandFull.FAR) || k < k0 / (1 + WandFull.FAR)) return true;
  const b = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height }, r = WandFull.room(b.height * k);
  const out = (from, size, lo, hi) => Math.max(0, lo - from) + Math.max(0, from + size - hi) > size * WandFull.FAR;
  return out(v.panX + b.x * k, b.width * k, r.left, r.right) || out(v.panY + b.y * k, b.height * k, r.top, r.bottom);
};
/**
 * The fingers let go of a wall that is hardly larger than whole: it goes back to whole. Never while they are down, and never
 * for a mouse wheel: one notch is 10 %. `speed`: it would still run on. True: it goes home.
 */
WandFull.comeHome = function (speed) {
  if (!WandFull.on() || (window.WandFocus && WandFocus.on) || state.view.userAdjusted === false || WandFull.nearOn() || WandFull.far()) return false;
  WandFull.glideTo(computeFitView(), speed || undefined);
  return true;
};

/**
 * A sheet opened, closed, grew or shrank: "Ganz" and "Fokus" find their place again, but never while a finger is down.
 * A wall the user enlarged goes back inside its limits (`holdWall`), which a lower sheet makes narrower; otherwise it
 * stood over an empty area and jumped at the next finger (audit of d7cd28b, ZO-1). Only a view the finger left there
 * (`_held`): what a mouse or a key showed is not touched. "Fokus" for several (`_near`) finds its place again like "Fokus"
 * for one: their tools open after it and would cover them.
 */
WandFull.settle = function () {
  if (!WandFull.on() || !document.getElementById('svg-wrapper').clientWidth) return;
  if (WandFull._down) { WandFull._late = true; return; }
  if (window.WandFocus && WandFocus.on) { WandFocus.sync(); return; }
  let to;
  if (state.view.userAdjusted !== false) {
    const many = getEditMode() === 'zones' ? [] : getSelectedFrames();
    if (_wfSame(WandFull._near, state.view) && many.map(f => f.id).join() === WandFull._near.ids) { WandFull.near(many); return; }
    if (!_wfSame(WandFull._held, state.view)) return;
    const was = { ...state.view };
    WandFull.holdWall(); to = { ...state.view }; Object.assign(state.view, was);
  } else to = computeFitView();
  if (!_wfSame(to, state.view)) WandFull.glideTo(to);
};

/**
 * Another wall is open (`WandRoomUI.open`, `moveAcross`, undo and redo): the wall the header names comes into view, at the
 * same zoom. The view is told from its corner already (`_ruShift`). A view a finger left goes inside its limits as in
 * `settle`; the opened wall also comes when less than half of what could be seen of it is there, whatever left the view
 * (audit of 025658c, OZ-2). Otherwise the walls stay where they are.
 */
WandFull.arrive = function () {
  const w = document.getElementById('svg-wrapper'), v = state.view;
  if (!WandFull.on() || !w.clientWidth) return;
  cancelCameraAnimation();
  if (WandFull._down || v.userAdjusted === false || (window.WandFocus && WandFocus.on)) { WandFull.settle(); return; }
  const was = { ...v }, i = WandFull.insets(), k = v.pxPerCm * v.zoom, half = (pan, size, from, to) => Math.min(to, pan + size) - Math.max(from, pan) >= Math.min(size, to - from) / 2;
  const far = !half(v.panX, state.wall.width * k, i.left, w.clientWidth - i.right) || !half(v.panY, state.wall.height * k, i.top, w.clientHeight - i.bottom);
  if (!far && !_wfSame(WandFull._held, v)) return;
  if (far) WandFull.holdWall({ x: 0, y: 0, width: state.wall.width, height: state.wall.height });      // "Ganzer Raum": first the wall itself, then the row
  WandFull.holdWall();
  const to = { ...v };
  Object.assign(v, was);
  if (!_wfSame(to, v)) WandFull.glideTo(to);
};

/** After a finger moved the plan: the middle of the screen stays on the wall, and the wall never becomes a speck. */
WandFull.keepWall = function () {
  const w = document.getElementById('svg-wrapper'), v = state.view, W = w.clientWidth / 2, H = w.clientHeight / 2;
  const fit = computeFitView().pxPerCm, s = v.pxPerCm * v.zoom;
  if (s < fit * 0.7) zoomAtPoint(W, H, fit * 0.7 / s);
  const k = v.pxPerCm * v.zoom;
  v.panX = Math.min(W, Math.max(W - state.wall.width * k, v.panX));
  v.panY = Math.min(H, Math.max(H - state.wall.height * k, v.panY));
};

/** Settings or a sheet are open and cover a part of the wall. */
WandFull._open = () => document.body.dataset.homeSettings === 'open' || !!document.getElementById('home-sheet')?.checkVisibility() || !!document.getElementById('blatt')?.checkVisibility() || !!document.getElementById('room-page')?.checkVisibility();
/**
 * The free room an enlarged wall keeps to, in px of the wall's area; `high`: how high the wall is now. `bringIntoView` (app.js)
 * asks for the same room, so the next finger finds nothing to correct.
 */
WandFull.room = function (high) {
  // Open settings (also the tools of several pictures) or an open sheet count: a picture under them could not be pulled out again (audit, GEGEN-2). The one line
  // of a chosen picture does not: a wall that has room would go under the header.
  const open = WandFull._open();
  const w = document.getElementById('svg-wrapper'), i = WandFull.insets(open), low = w.clientHeight - i.bottom, free = low + WandFull.taskRoom() + 4;
  // Above an open sheet the strip of the small bar counts only for a wall that is too high without it as well (the bar floats
  // there, as in `fit`): a wall that has room stays under the header (audit of d7cd28b, ZO-2).
  return { left: i.left, right: w.clientWidth - i.right, top: i.top, bottom: open && !WandFull.sideways() && high > low - i.top && high <= free - i.top ? free : low };
};

/**
 * "Ganz" does not float: at its normal size the wall stays put and gets no
 * smaller; zoomed in, a finger moves it only as far as the edge of the wall.
 * With nothing open two fingers (`how` 'pinch') may leave it further out, as long as it still covers the place it has at its normal size: that wall stands
 * high (job 101) and would else slide down from under them. From there one finger ('finger') moves it only back (`_loose`), and
 * whatever else asks (a sheet that closes) puts it inside its limits.
 * `_held` is the view as it was left here (see `settle`). `only`: a box in cm instead of all that "Ganz" shows (`arrive`).
 */
WandFull.holdWall = function (only, how) {
  const w = document.getElementById('svg-wrapper'), v = state.view, fit = computeFitView();
  if (v.pxPerCm * v.zoom <= fit.pxPerCm * 1.001) { Object.assign(v, fit); WandFull._held = WandFull._loose = null; return; }
  const k = v.pxPerCm * v.zoom, box = only || (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
  const loose = how === 'finger' && WandFull._loose && Math.abs(WandFull._loose.k - k) < 1e-6 ? WandFull._loose : null;
  const keep = (pan, at, size, from, to, rest, was, left) => {                      // the edge of the wall in px → allowed range
    const edge = pan + at;
    let a = Math.min(from, to - size), b = Math.max(from, to - size);
    if (how === 'pinch' && !WandFull._open()) { a = Math.min(a, rest + was - size); b = Math.max(b, rest); } else if (loose) { a = Math.min(a, left + at); b = Math.max(b, left + at); }
    return Math.min(b, Math.max(a, edge)) - at;
  };
  const r = WandFull.room(box.height * k), n = fit.pxPerCm * fit.zoom;
  v.panX = keep(v.panX, box.x * k, box.width * k, r.left, r.right, fit.panX + box.x * n, box.width * n, loose && loose.x);
  v.panY = keep(v.panY, box.y * k, box.height * k, r.top, r.bottom, fit.panY + box.y * n, box.height * n, loose && loose.y);
  WandFull._loose = how ? { k, x: v.panX, y: v.panY } : null;
  v.userAdjusted = true;
  WandFull._held = { ...v };
};

/** What touch.js calls after a finger moved the plan. */
WandFull.afterFinger = function (two) {
  if (!(window.WandFocus && WandFocus.on) && WandFull.on()) WandFull.holdWall(null, two ? 'pinch' : 'finger'); else WandFull.keepWall();
};

// ---- Ganz, Fokus, 3D -----------------------------------------

/**
 * What the one button offers now (while 3D loads already '2d'): '2d' | 'ganz' | '3d', or null (nothing: "Umschauen" has its own "Fertig",
 * and in "Dein Raum" and while choosing several there is no 3D; over the room from above there is no wall from the front to be whole).
 */
WandFull.lastPlace = function () {
  if (document.body.hasAttribute('data-look') || (window.WandHangMode && WandHangMode.on())) return null;
  if (window.Wand3D && Wand3D.wanted()) return '2d';                          // also while it loads: a tap ends that
  if (window.WandRoomPage && WandRoomPage.fromAbove()) return null;
  if ((window.WandFocus && WandFocus.on) || WandFull.nearOn() || WandFull.far()) return 'ganz';
  if ((window.WandRoomPage && WandRoomPage.on) || (window.WandSelect && WandSelect.on)) return null;
  return '3d';
};
/** The button's own place: the right end of the floor (home-boden.js). Where that is not there (a sheet, something chosen, "Dein Raum", choosing several) it floats over the wall, and only where it leads back: "Ganz" for an enlarged wall, "2D". */
WandFull._seat = function (sw, now) {
  const to = (window.WandBoden && WandBoden.at && document.getElementById('blatt-boden')) || document.querySelector('.view-more');
  // In "Fokus" outside the room the pressed "Fokus" of the chosen thing leads back itself; the button would lie on the figures.
  const spare = to.matches('.view-more') && !(window.WandRoomPage && WandRoomPage.on) && (now === '3d' || (now === 'ganz' && ((window.WandFocus && WandFocus.on) || WandFull.nearOn())));
  if (sw.hasAttribute('data-spare') !== spare) sw.toggleAttribute('data-spare', spare);
  if (sw.parentElement === to) return;
  const had = sw.contains(document.activeElement) ? document.activeElement : null;
  if (to.matches('.view-more')) to.prepend(sw); else to.append(sw);
  if (had) had.focus({ preventScroll: true });                               // moving it takes the focus away
};
/** Another meaning came under the finger: so long a press does not count (a double tap on "Ganz" opens no 3D). */
WandFull.TURN_MS = 350;      // WandTouch.DOUBLE_MS and a little more; touch.js comes later

/** Several chosen pictures, else null. */
const _wfMany = () => { const l = getEditMode() === 'zones' || (window.WandRoomPage && WandRoomPage.on) ? [] : getSelectedFrames(); return l.length > 1 ? l : null; };
/** Does the view show them large now (`near`)? */
WandFull.nearOn = function () { const l = _wfMany(); return !!l && !!WandFull._near && _wfSame(WandFull._near, state.view) && l.map(f => f.id).join() === WandFull._near.ids; };

/** The line over several chosen pictures, beside "Fokus" and "Fertig": the words of "Auswählen", on a very small phone on its side (the 660 px of theme-home.css) there is room for the short word only. */
WandFull.manyTitle = n => WandFull.sideways() && innerWidth <= 660 ? `${n} Bilder` : `${n} ausgewählt`;

/** Several chosen pictures as large as they fit beside or above the settings. */
WandFull.near = function (frames) {
  const w = document.getElementById('svg-wrapper'), i = WandFull.insets(true), x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y));
  const bw = Math.max(...frames.map(f => f.x + f.width)) - x, bh = Math.max(...frames.map(f => f.y + f.height)) - y, W = w.clientWidth - i.left - i.right, H = w.clientHeight - i.top - i.bottom;
  const s = Math.max(computeFitView().pxPerCm, Math.min(W / (bw * 1.15), H / (bh * 1.15)));
  const to = { pxPerCm: s, zoom: 1, panX: i.left + W / 2 - (x + bw / 2) * s, panY: i.top + H / 2 - (y + bh / 2) * s, userAdjusted: true };
  WandFull._near = { ...to, ids: frames.map(f => f.id).join() };      // which view, of which pictures (see `settle`)
  if (!state.view.userAdjusted || !_wfSame(to, state.view)) WandFull.glideTo(to);
};

WandFull.look = async function (to) {
  const in3d = window.Wand3D && Wand3D.wanted(), room = window.WandRoomPage && WandRoomPage.on;      // shown or on its way
  if (to === 'fokus' && !WandFocus.thing() && !_wfMany()) return;             // only what is chosen comes near (owner, 26.12.2026); in 3D nothing is
  if (room && to === '3d' && !WandRoomPage.leave()) return;
  if (to === '3d') {
    if (WandHome._sheet) WandHome.tool(null, document.getElementById('view-switch').contains(document.activeElement));      // Enter on "3D": the focus stays on the one button, or the second Enter would not end the loading (VX-1)
    if (WandHome.view() === 'picture') { setEditMode('frames'); selectFrame(null); }
    if (window.Wand3D && Wand3D.active) { if (Wand3D.view) Wand3D.view.goHome(null, _cameraAnimationEnabled()); } else await Wand3D.setViewMode('3d');
  } else {
    if (in3d) await Wand3D.setViewMode('2d');
    if (to === 'fokus') {
      const many = _wfMany();
      if (many) { WandFull.near(many); WandFull.update(); return; }      // several: the wall comes up to them, no figures
      if (!WandFocus.on) WandFocus.start();
    } else if (WandFocus.on) WandFocus.stop();
    else WandFull.glideTo(computeFitView());
  }
  WandFull.update();
};

/** One tap on − or +: to the next whole centimetre (or half inch). */
WandFull.step = function (id, dir) {
  const f = WandCard.frame();
  if (!f) return;
  WandCard.setFigure(id, WandFull.stepTo(id, dir, f));
};
/** The next whole centimetre (in an inch project the next half inch) above or below `cm`; `by`: in steps of so many. */
WandFull.nextUnit = function (cm, dir, by = 1) {
  const u = (/in|"|″/.test(WandUnits.unitLabel()) ? 1.27 : 1) * by, v = cm / u;
  return (dir > 0 ? Math.floor(v + 1.001) : Math.ceil(v - 1.001)) * u;
};
/** Where one tap on − or + leads: the next whole centimetre (in an inch project the next half inch). */
WandFull.stepTo = function (id, dir, f) {
  const to = WandFull.nextUnit(WandCard.FIELDS[id].get(f), dir);
  if (!WandCard.PLACES.includes(id)) return to;      // the size ends at 1 and 500 (WandCard.figures)
  const [lo, hi] = WandCard.range(id, f);                      // the last step ends at the edge of the wall
  return Math.max(lo, Math.min(hi, to));
};

// ---- Sheets follow the finger ---------------------------------

/** A sheet comes: it is open, only its picture rises. */
WandFull.enter = function (el, from) { if (window.WandMenue && WandMenue.on()) { WandMenue.rise(el); return; } if (!WandFull._still && WandFull.on() && !WandFull.wide() && el && el.checkVisibility()) WandFeel.glide(el, { y: from == null ? el.offsetHeight + 24 : from }, { vel: { y: 0 } }); };

/** A sheet is about to close: a copy of it goes down behind the bar, the sheet itself is free at once. Call before closing. */
WandFull.leave = function (el, vel) {
  if ((window.WandMenue && WandMenue.on()) || WandFull._still || !WandFull.on() || WandFull.wide() || !WandFeel.gliding() || !el || !el.checkVisibility()) return;
  const copy = el.cloneNode(true), at = WandFeel.seen(el).y, was = el.querySelectorAll('input, select, textarea'), r = el.getBoundingClientRect();
  copy.querySelectorAll('input, select, textarea').forEach((f, i) => { f.value = was[i].value; f.removeAttribute('name'); });
  // Its own box at the end of the page: whoever looks for an id finds the real sheet first.
  const box = document.createElement('div');
  box.className = 'app-body sheet-leaving'; box.setAttribute('aria-hidden', 'true'); box.inert = true;
  copy.dataset.leaving = '';
  Object.assign(copy.style, { left: `${r.left}px`, top: `${r.top - (at ? at.p : 0)}px`, right: 'auto', bottom: 'auto', width: `${r.width}px`, height: `${r.height}px`, maxHeight: 'none' });
  copy.style.setProperty('display', getComputedStyle(el).display, 'important');
  box.append(copy);
  document.body.append(box);
  const inner = el.querySelector('.home-sheet-body') || el, to = copy.querySelector('.home-sheet-body') || copy;
  to.scrollTop = inner.scrollTop;
  WandFeel.stop(el);
  if (at) WandFeel.hold(copy, { y: at.p });
  WandFeel.go(copy, { y: el.offsetHeight + 24 }, () => box.remove(), vel && { vel });
};

/** Pull a sheet by `grip`: it follows the finger, `close(speed)` when it was far or fast enough, else it comes back. `more`: pulled up as clearly. */
WandFull.pull = function (el, grip, close, more) {
  let p = null;
  el.addEventListener('pointerdown', e => {
    if (!WandFull.on() || WandFull.sideways() || !e.target.closest(grip) || e.target.closest('input:not(#blatt #hc-name:not(:focus)), .home-sheet-done, .hc-title .btn, .hc-done, .home-back, .bl-more, .bl-back, .bl-sign')) return;
    const now = WandFeel.seen(el).y;
    p = { y: e.clientY, id: e.pointerId, from: now ? now.p : 0, dy: 0, moved: false, way: WandFeel.track() };
    if (now) WandFeel.hold(el);
    p.way.add(0, e.clientY);
  });
  addEventListener('pointermove', e => {
    if (!p || e.pointerId !== p.id) return;
    p.way.add(0, e.clientY);
    const raw = e.clientY - p.y + p.from;
    if (Math.abs(e.clientY - p.y) > 6) p.moved = true;
    if (!p.moved) return;
    if (document.activeElement?.id === 'hc-name') document.activeElement.blur();      // the finger pulls, it does not write a name
    p.dy = raw > 0 ? raw : Math.max(-14, raw * 0.2);             // up: a rubber band, at most 14 px
    WandFeel.hold(el, { y: p.dy });
  });
  const letGo = e => {
    if (!p || e.pointerId !== p.id) return;
    const q = p, v = q.way.speed(); p = null;
    if (!q.moved) { if (q.from) WandFeel.glide(el); return; }
    el._swiped = true; setTimeout(() => { el._swiped = false; }, 0);    // the click after it is not a tap on the grabber
    // Where it would come to rest decides: a third of the sheet, or a flick.
    if (e.type === 'pointerup' && v.y > -100 && q.dy + v.y * 0.12 > Math.min(120, el.offsetHeight * 0.34)) close({ y: Math.max(0, v.y) });
    else { if (more && e.type === 'pointerup' && e.clientY - q.y + v.y * 0.12 < -40) more(); WandFeel.glide(el, {}, { vel: { y: v.y } }); }
  };
  addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
  el.addEventListener('click', e => { if (el._swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
};

/** The settings of the chosen thing, or the tools of several chosen pictures: open, or its tiles in their place (home-blatt.js). */
WandFull.settings = function (open, vel) {
  const el = document.querySelector('.app-body > .panel-right'), was = document.body.dataset.homeSettings === 'open';
  open = !!open;
  if (open === was) return;
  if (open) document.body.dataset.homeSettings = 'open'; else { delete document.body.dataset.homeSettings; WandHome.putAway(); }
  el.scrollTop = 0;
  if (window.WandBlatt && WandBlatt.sync) WandBlatt.sync();
  WandFull.task();
};

/** Furniture: the page "Grösse" or "Lage". */
WandFull.zoneTab = function (id) {
  if (window.WandDinge && WandDinge.on()) { zoneFigureNow(); document.body.dataset.homeZoneTab = id; renderZoneInspector(); }      // there only the page that is open is written
  document.body.dataset.homeZoneTab = id;
  WandFull.settings(true);
  WandFull.bar();
};

/** Upright the figures of furniture lie in a low sheet: another tab or another thing starts at its top, and `data-more` says that something follows below. */
WandFull._zoneAt = '';
WandFull._zoneTop = function (open) {
  const box = document.getElementById('inspector-empty-zone'), at = open ? `${state.ui && state.ui.selectedZoneId} ${document.body.dataset.homeZoneTab || 'size'}` : '';
  if (!box) return;
  if (at && at !== WandFull._zoneAt) box.scrollTop = 0;
  WandFull._zoneAt = at;
  WandFull._zoneMore();
};
WandFull._zoneMore = () => { const e = document.getElementById('inspector-empty-zone'); e.toggleAttribute('data-more', e.scrollHeight - e.scrollTop - e.clientHeight > 8); };      // 8: the air at its end

/** What is chosen: 'tools' (nothing, or several pictures) | 'picture' | 'zone' | 'room' ("Messen", room-page.js). The bar itself is always the same. */
WandFull.bar = function () {
  const dock = document.getElementById('home-dock');
  if (!dock) return;
  if (window.WandRoomPage && WandRoomPage.on) { document.body.dataset.homeBar = dock.dataset.kind = 'room'; return; }      // what is chosen in there stands in its own sheet; the rest is as it was left
  const t = WandHome.view() === 'picture' && (getEditMode() === 'zones' ? (state.ui && state.ui.selectedZoneId ? 'zone' : null) : WandCard.frame() ? 'picture' : null), kind = t || 'tools';
  document.body.dataset.homeBar = kind;
  // From one picture to several and back: the tiles first, whatever page was open before.
  const many = !t && WandHome.view() === 'picture' && getEditMode() !== 'zones' && state.selectedFrameIds.size > 1, wasMany = 'homeMany' in document.body.dataset;
  if (many !== wasMany) {
    if (many) document.body.dataset.homeMany = 'on'; else delete document.body.dataset.homeMany;
    delete document.body.dataset.homeSettings;
    document.querySelector('.app-body > .panel-right').scrollTop = 0;
  }
  if (!t && !many && document.body.dataset.homeSettings) WandFull.settings(false);
  dock.dataset.kind = kind;
  const open = document.body.dataset.homeSettings === 'open';
  WandFull._zoneTop(kind === 'zone' && open);
};

/**
 * "Ganze Gruppe" (owner, 25.12.): a tap on a picture of a group chooses that picture; with this sign of the small bar
 * pressed it chooses the whole group, until the sign is pressed again. Never saved. It ends when nothing is chosen
 * (so also with another wall, idea or project and after a step back, which all let go of the choice), and when
 * something else than a whole group is chosen; one picture without a group in between does not end it.
 */
WandFull.wholeGroup = false;
/** The group chosen as a whole by that sign, else null. */
WandFull.chosenGroup = () => (WandFull.wholeGroup && getSelectedFrames().length > 1 && getGroupMatchingSelection()) || null;
WandFull.chooseGroup = function (frameId) {
  const g = getGroupForFrame(frameId);
  if (!g) return;
  WandFull.wholeGroup = true;
  state.selectedGroupId = g.id; state.selectedFrameIds = new Set(g.frameIds); state.selectedFrameId = frameId;      // the picture the sign leads back to
  state.selectedGuideId = null;
  updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); renderSelectionAlignPanel(); render();
};
/** The sign itself. */
WandFull.groupPress = function () {
  const g = WandFull.chosenGroup(), f = WandCard.frame();
  if (g) { WandFull.wholeGroup = false; selectFrameInsideGroup(g.frameIds.includes(state.selectedFrameId) ? state.selectedFrameId : g.frameIds[0]); }
  else if (f) WandFull.chooseGroup(f.id);
};
WandFull._groupEnds = function () {
  if (!WandFull.wholeGroup) return;
  const f = WandCard.frame();
  if (f ? getGroupForFrame(f.id) : !WandFull.chosenGroup()) WandFull.wholeGroup = false;      // the choice itself: copies and the choosing rectangle leave selectedGroupId as it was
};

/** So long the place of a button that is gone swallows presses: the second half of a double press must not meet what lies there now (audit of 84e0af2, BH1 BH2 BH4). */
WandFull.TASK_HOLD_MS = 600;
/** Where the free wall begins (px): under the header, on a phone under "Nicht gespeichert" (autosave.js) while that is there. */
WandFull.headEnd = function () {
  const b = document.getElementById('save-state');
  return Math.max(document.querySelector('.app-header').getBoundingClientRect().bottom, b && b.checkVisibility() ? b.getBoundingClientRect().bottom : 0);
};
WandFull._guard = function (r, ms = WandFull.TASK_HOLD_MS) {          // a rectangle: lie there; true: stay a moment longer; null: away
  const g = document.getElementById('home-task-guard');
  if (!g) return;
  clearTimeout(g._t);
  if (!r) { g.hidden = true; return; }
  if (r !== true) Object.assign(g.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  g.hidden = false;
  g._t = setTimeout(() => WandFull._guard(null), ms);
};
/**
 * After whatever opened or closed: "Ganze Gruppe" ends with its choice, and the button with the open points finds its place. The small bar at
 * the picture is gone (job 107: its signs are tiles), so whoever asks where it stands (`ask`) hears that it stands nowhere, and it needs no room.
 */
WandFull.task = function (ask) {
  if (ask !== true) {
    WandFull._groupEnds();
    if (window.WandWarn) requestAnimationFrame(WandWarn.place);
  }
  return null;
};
WandFull.taskRoom = () => 0;

/** The switch, the ceiling and the floor follow whatever is on screen. Called from render(). */
WandFull.update = function () {
  if (window.WandBoden && WandBoden.place) WandBoden.place();
  if (window.WandSchnell && WandSchnell.place) WandSchnell.place();
  WandFull.task();
  const sw = document.getElementById('view-switch'), d3 = document.getElementById('btn-wall-3d');
  if (!sw || !WandFull.on() || !sw.contains(d3)) return;
  const in3d = !!(window.Wand3D && Wand3D.active), where = WandFull.where(), now = WandFull.lastPlace() || '', was = sw.dataset.now;
  WandFull._seat(sw, now);
  if (window.Wand3D && Wand3D.loading()) Wand3D.signPlace();
  if (was !== now) {
    const had = sw.contains(document.activeElement), whole = document.getElementById('btn-view-whole');
    sw.dataset.now = now;
    if (was && now) sw._turned = performance.now();
    whole.hidden = now !== 'ganz'; d3.hidden = now === 'ganz';                // exactly one; with nothing to offer it is out of sight and keeps its place in the header (theme-home.css)
    const flat = now === '2d', word = flat ? '2D' : '3D';
    if (now !== 'ganz' && d3.textContent !== word) {
      d3.innerHTML = `${WandIcons.svg(flat ? 'flat' : 'cube', 20)}<span>${word}</span>`;
      d3.title = flat ? 'Zurück zur flachen Wand' : 'In 3D ansehen'; d3.setAttribute('aria-label', d3.title);
    }
    if (had) sw._had = true;
  }
  const many = document.getElementById('many-focus'), none = !_wfMany() || (!!window.WandBlatt && WandBlatt.level() !== 'tiles'), near = String(WandFull.nearOn());
  if (many && many.hidden !== none) many.hidden = none;
  if (many && many.getAttribute('aria-pressed') !== near) many.setAttribute('aria-pressed', near);
  const back = document.getElementById('btn-view-back'), look = document.getElementById('btn-look');
  if (back.hidden !== !(in3d && where === 'free')) back.hidden = !(in3d && where === 'free');
  if (look && look.hidden === in3d) look.hidden = !in3d;
  WandFull._float();
  if (sw._had) {                                                             // pressed with a key: the focus goes on to what stands there now
    sw._had = false;
    const to = now === 'ganz' ? document.getElementById('btn-view-whole') : now ? d3 : document.querySelector('#rp-focus:not([hidden])');
    (to && to.checkVisibility() ? to : document.querySelector('#home-steps [aria-current="step"]') || document.getElementById('btn-step-design')).focus({ preventScroll: true });
  }
  const a = toSvg(0, 0).y, b = toSvg(0, state.wall.height).y, room = `${Math.round(a)}px ${Math.round(b)}px`, svg = document.getElementById('wall-svg');
  if (window.WandRoomPage) WandRoomPage.grid();
  if (WandFull._far && window.WandWallPhoto) WandWallPhoto.pass(WandFull._far);
  if (svg._room !== room) { svg._room = room; svg.style.setProperty('--room-top', `${Math.round(a)}px`); svg.style.setProperty('--room-floor', `${Math.round(b)}px`); }
};

/**
 * What floats over the wall: in 3D "Von vorn" and "Umschauen", under the header (theme-home.css). In "Dein Raum" the "Fokus" of
 * the chosen thing, upright "Ganz" too: in the middle of the free wall under the header, or right above the sheet where it would
 * lie on that thing or a message needs the place (`stepAside`). In "Fokus" "Ganz" stands between "Voriges" and "Nächstes", on a low wall in the lower left corner.
 */
WandFull._float = function () {
  const more = document.querySelector('.view-more'), f = document.getElementById('rp-focus'), room = !!window.WandRoomPage && WandRoomPage.on;
  const show = room && !(window.WandBlatt && WandBlatt.level()) && !!window.WandFocus && !WandFocus.on && !!WandFocus.thing() && !(state.zoneDrag && state.zoneDrag.moved);      // not while the thing is pulled: figures stand there then
  if (f.hidden === show) {
    const had = document.activeElement === f;
    f.hidden = !show; more._at = '';
    if (had && !show) (document.querySelector('#rp-walk:not([hidden]) button:not([data-off])') || document.getElementById('btn-view-whole')).focus({ preventScroll: true });      // pressed with a key: on to what stands there now
  }
  const sw = document.getElementById('view-switch'), whole = more.contains(sw) && !!sw.dataset.now && !sw.hasAttribute('data-spare'), over = room || (whole && !(window.Wand3D && Wand3D.active));      // over a wall that lies flat it stands in the middle of what is free of it
  if (!show && !whole) more._at = '';
  if (!over || (!show && !whole)) { if (!room && more.style.left) more.style.left = more.style.top = ''; return; }
  const i = WandFull.insets(true), r = document.getElementById('svg-wrapper').getBoundingClientRect(), w = more.offsetWidth, h = 44;
  const x = r.left + i.left + (r.width - i.left - i.right) / 2, up = Math.max(r.top + i.top, WandFull.headEnd() + 8), low = r.bottom - i.bottom + 14 - 8 - h, box = room ? WandRoomPage.chosenBox() : null;
  const on = y => !!box && box.left < x + w / 2 + 4 && box.right > x - w / 2 - 4 && box.top < y + h + 2 && box.bottom > y - 2;
  const corner = room && WandFocus.on && !WandRoomPage.walkRoom();
  const down = !WandFocus.on && low > up && (on(up) || (WandFull._aside && !on(low)));
  const at = corner ? `${Math.round(r.left + i.left + w / 2)}px ${Math.round(low)}px` : `${Math.round(x)}px ${Math.round(down ? low : up)}px`;
  if (more._at === at) return;
  more._at = at; [more.style.left, more.style.top] = at.split(' ');
  if (!state.zoneDrag && document.querySelector('.wand-pool-toast.show')) WandImagePool._toastPlace();      // a message makes room for it
};
/**
 * A long message on a low wall (a phone of 568 × 320) finds no place beside "Fokus" and the chosen thing: `true` puts "Fokus" at the
 * lower edge as long as the message shows. True: it moved, and with it the message was placed again (image-strip-toast.js).
 * A press closes the message (home-ui.js). As long as a finger or the mouse is down the button stays where it is, so the press
 * meets what was seen; it goes back after the click (`_pressEnds`; `_down` ends before the click, with the finger).
 */
WandFull.stepAside = function (down) {
  const f = document.getElementById('rp-focus'), more = document.querySelector('.view-more');
  if (!!WandFull._aside === down || !f || !more) return false;
  if (!down && WandFull._pressed) { WandFull._backLater = true; return false; }
  if (down && (f.hidden || state.zoneDrag || !document.querySelector('.wand-pool-toast.show'))) return false;
  const was = more._at;
  WandFull._aside = down;
  WandFull._float();
  return down && more._at !== was;
};
/** The press and its click are over: "Fokus" goes back, unless another message has come meanwhile. */
WandFull._pressEnds = function () {
  clearTimeout(WandFull._pressTimer);
  WandFull._pressed = false;
  if (!WandFull._backLater) return;
  WandFull._backLater = false;
  if (!document.querySelector('.wand-pool-toast.show')) WandFull.stepAside(false);
};

(function initFull() {
  if (!window.WandHome || !WandHome.on()) return;
  const ic = (n, s = 20) => WandIcons.svg(n, s), wall = document.getElementById('svg-wrapper');
  const ui = document.createElement('div');
  ui.id = 'view-switch'; ui.className = 'view-switch';
  ui.innerHTML = `<div class="view-seg"><button type="button" id="btn-view-whole" aria-label="Ganze Wand zeigen" title="Ganze Wand zeigen" hidden>${ic('fit', 20)}<span>Ganz</span></button></div>`;
  document.querySelector('.app-body').after(ui);             // its places: WandFull._seat
  const tooSoon = e => { if (e.detail && performance.now() - (ui._turned || -1e9) < WandFull.TURN_MS) { e.stopPropagation(); e.preventDefault(); } };      // `detail`: a finger or a mouse, not a key
  ui.addEventListener('click', tooSoon, true);
  const float = document.createElement('div');
  float.id = 'view-float';
  float.innerHTML = `<div class="view-more"><button type="button" id="btn-view-back" hidden>${ic('fit', 18)}<span>Von vorn</span></button><button type="button" id="rp-focus" title="Das Gewählte gross zeigen" hidden>${ic('focus', 18)}<span>Zoom</span></button></div>`;
  document.querySelector('.app-body').after(float);
  // "Fokus" and "Ganz" over the wall take each other's place, or leave it empty: the second tap of a double tap must neither lead
  // back nor meet the wall.
  let floatAt = null;
  // On `window`: before the listener on `document` that closes a message. A click follows its press at once; a pull has none.
  const lift = ms => { clearTimeout(WandFull._pressTimer); if (WandFull._pressed) WandFull._pressTimer = setTimeout(WandFull._pressEnds, ms); };
  window.addEventListener('pointerdown', () => { clearTimeout(WandFull._pressTimer); WandFull._pressed = true; }, true);
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => lift(350), true);
  window.addEventListener('click', () => lift(0), true);
  float.addEventListener('click', e => {
    const b = e.target.closest('#rp-focus, .view-seg button');
    floatAt = b && e.detail ? b.getBoundingClientRect() : null;
    if (b) tooSoon(e);
  }, true);
  float.addEventListener('click', () => {
    if (!floatAt) return;
    ui._turned = performance.now();
    const now = document.elementFromPoint(floatAt.left + floatAt.width / 2, floatAt.top + floatAt.height / 2);
    if (!now || !now.closest('.view-more button')) WandFull._guard(floatAt, WandFull.TURN_MS);
    floatAt = null;
  });
  const guard = document.createElement('div');
  guard.id = 'home-task-guard'; guard.hidden = true; guard.setAttribute('aria-hidden', 'true');
  document.querySelector('.app-body').after(guard);
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend']) guard.addEventListener(t, e => {
    const ends = /^(pointerup|pointercancel|lostpointercapture|mouseup|touchend)$/.test(e.type);
    if (ends && !guard._own) return;                    // the end of a press that began elsewhere (a drag let go here) belongs to that press
    if (e.type === 'pointerdown') { guard._own = true; clearTimeout(guard._t); guard._t = setTimeout(() => WandFull._guard(null), 3000); try { guard.setPointerCapture(e.pointerId); } catch (_) {} }      // not away while a finger is on it, and never for good
    else if (e.type !== 'click' && /^(pointer|lost)/.test(e.type)) {
      if (!guard.hidden) WandFull._guard(true);         // every swallowed press holds the place again; a guard already away stays away
      clearTimeout(guard._o); guard._o = setTimeout(() => { guard._own = false; }, 80);      // the mouse and touch events of the same press still follow
    }
    e.stopPropagation(); if (e.cancelable) e.preventDefault();
  });
  // "3D" and "2D" come to "Ganz".
  const place = () => {
    const seg = ui.querySelector('.view-seg'), d3 = document.getElementById('btn-wall-3d');
    if (!d3) return;
    d3.className = ''; d3.textContent = ''; seg.append(d3);
    delete ui.dataset.now;
    if (window.Wand3D) Wand3D._syncUI();
    if (window.WandCard && document.getElementById('home-card')) { WandCard.showTab(WandCard.tab); WandCard.update(); }
    WandFull.update();
  };
  for (const q of [WandFull.SIDEWAYS, WandFull.WIDE]) matchMedia(q).addEventListener('change', () => { if (!WandFull.wide() && WandHome._atRest) WandHome.tool(null, true); WandHome.update(); if (_wfMany()) updateFrameEditor(); requestAnimationFrame(() => fitView()); });      // the screen was turned, the window reshaped
  place();
  if (window.Wand3D && Wand3D.initLook) Wand3D.initLook();                 // "Umschauen" sits with these buttons
  document.getElementById('btn-view-whole').addEventListener('click', () => WandFull.look('ganz'));
  document.getElementById('btn-view-back').addEventListener('click', () => WandFull.look('3d'));
  document.getElementById('rp-focus').addEventListener('click', () => WandFull.look('fokus'));

  // A finger on the screen: nothing moves by itself until it is up; a second tap must still meet what the first one met.
  let wait = 0;
  addEventListener('pointerdown', () => { WandFull._down = true; clearTimeout(wait); }, true);
  const up = e => {
    WandFull._down = false;
    if (WandFull._late) { WandFull._late = false; wait = setTimeout(WandFull.settle, wall.contains(e.target) ? WandTouch.DOUBLE_MS + 20 : 0); }
  };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  if (window.ResizeObserver) addEventListener('load', () => {
    const ask = document.getElementById('home-ask');
    let high = 0;
    const room = () => { const h = ask.offsetHeight; if (h !== high) { high = h; document.body.style.setProperty('--ask-h', `${h}px`); } };
    const ro = new ResizeObserver(() => { requestAnimationFrame(room); WandFull.settle(); WandFull.task(); if (window.WandFocus && !WandFull._down && WandFocus.stale()) render(); });      // the small bar keeps its place above whatever opened, also when the wall is not drawn again      // in the column the questions stand under the pictures
    for (const e of document.querySelectorAll('#home-sheet, #blatt, .app-body > .panel, #home-ask, #home-list, #home-select-bar, #home-dock, #room-page')) ro.observe(e);
    addEventListener('resize', WandFull.task);
  });
  document.getElementById('inspector-empty-zone').addEventListener('scroll', WandFull._zoneMore, { passive: true }); addEventListener('resize', WandFull._zoneMore);
  // "Fokus" for all of them, also in the column of a wide screen, where there is no line to open.
  const near = document.createElement('button');
  near.type = 'button'; near.id = 'many-focus'; near.hidden = true; near.title = 'Zoom'; near.setAttribute('aria-label', 'Zoom'); near.setAttribute('aria-pressed', 'false');
  near.innerHTML = ic('focus', 22);
  near.addEventListener('click', () => WandFull.look(WandFull.nearOn() ? 'ganz' : 'fokus'));      // pressed: a second tap leads back
  document.getElementById('home-dock').after(near);                         // home-blatt.js takes it into the head of the tiles
  WandFull.pull(document.querySelector('.app-body > .panel-right'), '.hc-head, .hc-subs, .iez-title, #frame-editor > .inspector-header', () => WandBlatt.back());
  const sheet = document.getElementById('home-sheet');
  WandFull.pull(sheet, '.home-sheet-grab, .home-sheet-head', v => { WandFull._vel = v; WandHome.tool(null); WandFull._vel = null; });
  WandHome.update();
  WandFull.update();
})();
