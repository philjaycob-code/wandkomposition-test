window.Wand3D = window.Wand3D || {};
Wand3D.DEFAULTS = {
frameDepthCm: 2,
frameProfileCm: 2,
frameProfileColor: '#2b2b2e',
furnitureDepthCm: 45,
roomDepthCm: 900,        // long enough that the camera always stands inside the room
floorColor: '#cdb392',   // shown until the oak picture is loaded
wallColor: '#f5f3ee',
};
Wand3D.active = false;
Wand3D.view = null;          // Wall3D instance once loaded
Wand3D._module = null;
Wand3D._loading = null;
Wand3D._syncQueued = false;
Wand3D._load = null;         // Zuhause, Gratis: the 3D view that is on its way (_bring)
Wand3D.loading = () => !!Wand3D._load;
Wand3D.wanted = () => Wand3D.active || Wand3D.loading();
Wand3D.wallColor = function (d) {
const w = (d || state).wall, c = w && w.color;
return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : Wand3D.DEFAULTS.wallColor;
};
Wand3D._wallContent = function (d) {
const D = Wand3D.DEFAULTS, frames = [], zones = [];
for (const f of d.frames) {
const ft = f.frameTypeId && typeof getFrameType === 'function' ? getFrameType(f.frameTypeId) : null;
let iw = ft && ft.imageWidthCm, ih = ft && ft.imageHeightCm;
if (iw && ih && f.orientation === 'landscape') [iw, ih] = [ih, iw];
frames.push({
id: f.id, name: f.name, color: f.color, shape: f.shape || 'rectangle',
x: f.x, y: f.y, width: f.width, height: f.height,
imageWidth: iw || null, imageHeight: ih || null,
imageUrl: (state.showImages !== false && typeof getFrameImageUrl === 'function') ? (getFrameImageUrl(f) || null) : null,
crop: WandCrop.clean(f.crop),                                          // the part of the photo that is seen (crop.js)
sizeLabel: WandUnits.formatDimensions(f.width, f.height),
ledgeDepth: (l => l ? l.furniture.depthCm : null)(window.WandLedge ? WandLedge.under(f, d) : null),
back: (n => (n ? n.niche.depthCm : 0))(window.WandShape ? WandShape.nicheOf(f, d.wall) : null),          // hangs at the back of a niche (W2)
...(WandKind.bare(f) ? { bare: WandKind.of(f) } : {}),                  // no moulding (kind.js)
depth: WandKind.depth(f),
profile: f.look ? f.look.barCm : (ft && ft.profileCm) || D.frameProfileCm,          // F3: this picture's own moulding
...(f.look ? (p => ({ imageWidth: p.width, imageHeight: p.height }))({ width: f.width - 2 * (f.look.barCm + f.look.matCm), height: f.height - 2 * (f.look.barCm + f.look.matCm) }) : {}),
profileColor: (window.WandCard && WandCard.moulding(f)) || (ft && ft.colorHex) || D.frameProfileColor,
matColor: (window.WandCard && WandCard.mat(f)) || null,
});
}
const below = [];
for (const f of drawOrder(d.frames)) {
const m = frames[d.frames.indexOf(f)];
m.lift = Math.max(0, ...below.filter(q => _overlapDepth(q, m) > 0.05).map(q => q.lift + q.depth + 0.2));
below.push(m);
}
for (const z of (window.WandZones ? WandZones.list(d) : [])) {
const fu = z.kind === 'furniture' ? z.furniture : null;
zones.push({ kind: z.kind, x: z.x, y: z.y, width: z.width, height: z.height,
depth: z.kind === 'niche' && z.niche ? z.niche.depthCm : (fu && fu.depthCm) || D.furnitureDepthCm,
model: fu ? fu.model : null, color: fu ? fu.colorHex : null, params: fu ? { ...fu.params } : null,
look: window.WandFurniture ? WandFurniture.openingOf(z) : null });
}
return { frames, zones };
};
Wand3D._row = function () {
if (!window.WandRoom || !WandRoom.row(state, state.activeWallId)) return null;
const plan = WandRoom.plan(state, state.activeWallId), a = plan.find(w => w.wallId === state.activeWallId);
const to = p => [(p[0] - a.at[0]) * a.along[0] + (p[1] - a.at[1]) * a.along[1], (p[0] - a.at[0]) * a.out[0] + (p[1] - a.at[1]) * a.out[1]];
const r = v => Math.round(v * 1000) / 1000 + 0;          // + 0: never −0
return { closed: WandRoom.row(state, state.activeWallId).closed, meets: WandRoom.meets(state, state.activeWallId), walls: plan.map(w => {
const at = to(w.at), end = to(w.end), open = w === a;
return { wallId: w.wallId, letter: w.letter, open, x: r(at[0]), z: r(at[1]), dx: r((end[0] - at[0]) / w.width), dz: r((end[1] - at[1]) / w.width), width: w.width, height: w.height,
color: open ? Wand3D.wallColor() : Wand3D.wallColor(WandRoom.stateOf(state, w.wallId)),
staircase: open ? null : Wand3D._stairOf(WandRoom.stateOf(state, w.wallId).wall),
outline: open ? null : Wand3D._outlineOf(WandRoom.stateOf(state, w.wallId).wall),
holes: open ? null : Wand3D._holesOf(WandRoom.stateOf(state, w.wallId).wall),
...(open ? {} : Wand3D._wallContent(WandRoom.stateOf(state, w.wallId))) };
}) };
};
Wand3D._stairOf = function (wall) {
const s = wall && wall.staircase, H = wall && wall.height;
if (!wall || wall.type !== 'staircase' || !s || !Number.isFinite(s.startXcm)) return null;
const seen = WandStairs.visible(wall);
if (!seen) return null;
return { x1: Math.min(s.startXcm, s.endXcm), x2: Math.max(s.startXcm, s.endXcm),
y1: H - (s.startXcm <= s.endXcm ? s.startYcm : s.endYcm),
y2: H - (s.startXcm <= s.endXcm ? s.endYcm : s.startYcm),
steps: s.steps || Math.max(2, Math.round(Math.abs(s.endYcm - s.startYcm) / 17.5)),          // stairs-ui.js
handrail: s.handrail ? (s.handrailCm || 90) : null,
blocks: seen.blocks.map(b => ({ x1: b.x1, x2: b.x2, top: H - b.y })), rail: (seen.rail || []).map(part => part.map(([x, y]) => [x, H - y])) };
};
Wand3D._outlineOf = wall => (window.WandShape && wall && WandShape.slope(wall) ? WandShape.outline(wall).map(([x, y]) => [x, wall.height - y]) : null);
Wand3D._holesOf = wall => { const n = window.WandShape ? WandShape.niches(wall) : []; return n.length ? n.map(z => [z.x, wall.height - z.y - z.height, z.width, z.height]) : null; };
Wand3D.buildSceneModel = function () {
const D = Wand3D.DEFAULTS;
const W = state.wall.width, H = state.wall.height;
const model = {
wall: { width: W, height: H, color: Wand3D.wallColor(), outline: Wand3D._outlineOf(state.wall), holes: Wand3D._holesOf(state.wall) },
room: { depth: D.roomDepthCm, floorColor: D.floorColor },
floor: window.WandFloor ? WandFloor.of(state) : null,      // of the room, for all its walls (floor.js); null: the oak
staircase: null,
frames: [], zones: [], datums: [],
rail: null,             // gallery rail (rail.js): { y, cords: [{ x, length }] }
};
model.staircase = Wand3D._stairOf(state.wall);
Object.assign(model, Wand3D._wallContent(state));
model.row = Wand3D._row();
for (const d of (window.WandDatums ? WandDatums.list(state) : [])) {
model.datums.push({ orientation: d.orientation, position: d.positionCm, color: WandDatums.kindOf(d).color });
}
if (window.WandRail && WandRail.isRail(state)) {
const r = WandRail.get(state);
model.rail = { y: r.railYCm, cords: WandRail.cords(state).map(c => ({ x: c.xCm, length: c.lengthCm })) };
}
return model;
};
Wand3D.ensureModule = function () {
if (Wand3D._module) return Promise.resolve(Wand3D._module);
if (!Wand3D._loading) {
Wand3D._loading = import('./wall3d.js')
.then(m => (Wand3D._module = m))
.catch(err => { Wand3D._loading = null; throw err; });
}
return Wand3D._loading;
};
Wand3D.syncNow = function () {
Wand3D._syncQueued = false;
if (Wand3D.active && Wand3D.view) Wand3D.view.sync(Wand3D.buildSceneModel());
};
Wand3D.requestSync = function () {
const load = Wand3D._load;
if (load) {
load.stale = true;                                                       // undo, another wall, another idea: the room is built once more before it shows
if (_w3Away(load)) queueMicrotask(() => { if (Wand3D._load === load && _w3Away(load)) Wand3D._stopLoading(); });      // not in the middle of render()
return;
}
const out = Wand3D._out;
if (out) {                                                                 // on its way back to the wall: it shows what was there; something else to do, and it is gone sooner
if (_w3Turned(out)) queueMicrotask(() => { if (Wand3D._out === out && _w3Turned(out)) _w3Fades(out); });
return;
}
if (!Wand3D.active || !Wand3D.view || Wand3D._syncQueued) return;
Wand3D._syncQueued = true;
requestAnimationFrame(Wand3D.syncNow);
};
Wand3D._syncUI = function () {
const on = Wand3D.active;
document.getElementById('btn-view-2d')?.setAttribute('aria-pressed', String(!on));
document.getElementById('btn-view-3d')?.setAttribute('aria-pressed', String(on));
document.getElementById('canvas-area')?.classList.toggle('is-3d', on || !!Wand3D._out);
if (window.WandFocus) WandFocus.sync();
if (window.WandFloorPage && WandFloorPage.lift) WandFloorPage.lift();                     // the room stands above an open sheet (home-floor.js)
const host = document.getElementById('wall3d');
if (host) { host.hidden = !on && !Wand3D._load && !Wand3D._out; host.inert = !!Wand3D._out; host.toggleAttribute('data-waiting', !!Wand3D._load); }      // on its way it has its size but is not seen (theme-home.css)
const color = document.getElementById('wall3d-color');
if (color) color.value = Wand3D.wallColor();
if (window.WandFull) WandFull.update();                                  // Zuhause: the one button says where it leads now
if (Wand3D.view && Wand3D.view._way) Wand3D.view.resize();                                 // an open page or the column gives the stage another size: drawn anew before anything is seen of it
};
Wand3D.setViewMode = async function (mode) {
if (mode !== '3d') {
Wand3D._stopLoading();
if (Wand3D.active) _w3Leaves(); else Wand3D.lookStop();
Wand3D.active = false;
if (Wand3D.view && !Wand3D._out) Wand3D.view.stop();
Wand3D._syncUI();
if (typeof render === 'function') render();
return true;
}
if (Wand3D.active) return true;
if (Wand3D._load) return Wand3D._load.done;
if (window.getEditMode && getEditMode() === 'zones') setEditMode('frames');
if (Wand3D._out && _w3Again()) return true;
if (window.WandHome && WandHome.on()) return Wand3D._bring();
const status = document.getElementById('wall3d-status');
Wand3D.active = true;
Wand3D._syncUI();
if (status) { status.hidden = false; status.textContent = '3D-Ansicht wird geladen …'; }
try {
_w3View(await Wand3D.ensureModule());
if (!Wand3D.active) return false;          // switched back while loading
if (status) status.hidden = true;
Wand3D.view.resize();
Wand3D.syncNow();
Wand3D.view.start();
return true;
} catch (err) {
console.warn('[3D] could not start:', err);
Wand3D.active = false;
Wand3D._syncUI();
if (status) status.hidden = true;
_w3Failed();
return false;
}
};
function _w3View(mod) {
if (Wand3D.view) return;
Wand3D.view = new mod.Wall3D(document.getElementById('wall3d-stage'));
Wand3D.view.onRender = () => { if (window.WandFull) WandFull.update(); };   // "Von vorn" appears once the camera moved
Wand3D.view.onWay = u => { const h = _w3Host(), v = Wand3D.view, dusk = v.evening.shown > 0 && v.evening.level > 0; h.style.backgroundColor = ''; if (dusk) h.style.backgroundColor = `#${v.scene.background.getHexString()}`; else if (u < 1) h.style.backgroundColor = `color-mix(in srgb, ${_w3Ground()}, ${getComputedStyle(h).backgroundColor} ${u * 100}%)`; };      // beside and under an open page there is no stage: the same colour as around the wall
Wand3D.view.onLight = () => Wand3D.view.onWay(Wand3D.view._way ? Wand3D.view._way.at : 1);                                     // and in the evening as dark as there
if (window.WandAbend) WandAbend.meet(Wand3D.view);                          // the light that was left (job 113)
if (window.WandTone) WandTone.apply();                                       // its ground in the tone of the page
}
function _w3Failed() {
if (typeof showRuleToast === 'function') showFailure(_wzSay('3D startet nicht. Lad die Seite neu oder nimm einen anderen Browser.', 'Die 3D-Ansicht konnte nicht gestartet werden. Bitte die Seite neu laden; hilft das nicht, unterstützt dein Browser oder deine Grafikkarte WebGL 2 womöglich nicht.'));
}
Wand3D.PICTURES_MS = 1500;       // so long the room waits for photos and floor; what comes later appears in it
Wand3D.SIGN_MS = 300;            // what is ready sooner shows no sign
const _w3Picked = () => [getEditMode(), (state.ui && state.ui.selectedZoneId) || '', state.selectedFrameId || '', ...(state.selectedFrameIds || [])].join('|');
const _w3Busy = () => [window.WandRoomPage && WandRoomPage.on, window.WandSelect && WandSelect.on, window.WandFocus && WandFocus.on, window.WandHangMode && WandHangMode.on()].map(Boolean);
function _w3Away(load) {
if (_w3Busy().some((on, i) => on && !load.busy[i])) return true;
return _w3Picked() !== load.picked && !!(state.selectedFrameId || (state.selectedFrameIds && state.selectedFrameIds.size) || (getEditMode() === 'zones' && state.ui && state.ui.selectedZoneId));
}
Wand3D._stopLoading = function () {
if (!Wand3D._load) return;
Wand3D._load = null;
_w3Sign(load3D, false);
Wand3D._syncUI();
};
Wand3D._bring = function () {
const load = Wand3D._load = { stale: false, busy: _w3Busy(), picked: _w3Picked(), done: null };
const here = () => Wand3D._load === load, wait = ms => new Promise(r => setTimeout(r, ms));      // between the steps a tap comes through
const finger = () => !!(state.drag || state.zoneDrag || (window.WandFull && WandFull._down));
Wand3D._syncUI();
_w3Sign(load3D, true, 'Die 3D-Ansicht wird geladen.');
load.done = (async () => {
try {
const mod = await Wand3D.ensureModule(); await wait(0);
if (!here()) return false;
_w3View(mod); await wait(0);
if (!here()) return false;
const v = Wand3D.view, until = performance.now() + Wand3D.PICTURES_MS;
v.resize();
do {
load.stale = false;
v.sync(Wand3D.buildSceneModel());
do await wait(40); while (here() && (finger() || (!v.dressed() && performance.now() < until)));
if (here() && _w3Away(load)) Wand3D._stopLoading();
if (!here()) return false;
} while (load.stale);
const turns = WandFeel.gliding() && Wand3D._fits();
v.goHome(null);
if (turns) v.wayFrom(0, Wand3D._flat, _w3Ground());                                 // the room seen as the drawing shows the wall (job 85)
v.renderOnce();                                                        // with the photos, right before it is seen
Wand3D._load = null; Wand3D.active = true;
Wand3D._syncUI();
const room = WandFeel.fade(document.getElementById('wall3d')), look = document.getElementById('btn-look');
if (room && look && !look.hidden) look.animate([{ opacity: 0 }, { opacity: 1 }], room.effect.getTiming());                         // it comes with the room, not before it (VX-4)
v.start();
if (turns) _w3Turns(room);
_w3Sign(load3D, false);
return true;
} catch (err) {
console.warn('[3D] could not start:', err);
if (!here()) return false;                                             // nobody waits for it any more
Wand3D._stopLoading();
_w3Failed();
return false;
}
})();
return load.done;
};
Wand3D._out = null;              // { place, picked, busy, fade }: the room on its way back
const _w3Host = () => document.getElementById('wall3d');
const _w3Place = () => [state.activeWallId || '', state.wall.width, state.wall.height].join();
const _w3There = () => { if (window.WandFull) WandFull.update(); };
Wand3D._flat = function () {
const r = document.getElementById('svg-wrapper').getBoundingClientRect(), o = WandFeel.seen(document.getElementById('wall-svg')), at = c => (o[c] ? o[c].p : 0), s = 1 + at('s'), v = state.view;
return { left: r.left + at('x') + s * v.panX, top: r.top + at('y') + s * v.panY, k: s * v.pxPerCm * v.zoom };
};
const _w3Ground = () => getComputedStyle(document.getElementById('canvas-area')).backgroundColor;
Wand3D._fits = () => !(window.WandRoomPage && WandRoomPage.fromAbove && WandRoomPage.fromAbove());
const _w3Turned = out => !out.fade && (out.place !== _w3Place() || out.picked !== _w3Picked() || _w3Busy().some((on, i) => on !== out.busy[i]) || !Wand3D._fits());
function _w3Turns(comes) {
const v = Wand3D.view, go = () => { if (Wand3D.active && v._way && v._way.to === 0) v.wayTo(1, _w3There); };
if (comes && v._way.at < 0.01) comes.addEventListener('finish', go); else go();
}
function _w3Leaves() {
const v = Wand3D.view, looks = Wand3D.look.on, went = v && window.WandHome && WandHome.on() && WandFeel.wanted() && _w3Host().animate;
if (!went) { Wand3D.lookStop(); if (v) v._wayEnd(); return; }
const out = Wand3D._out = { place: _w3Place(), picked: _w3Picked(), busy: _w3Busy(), fade: null };
if (looks) { v.stop(); Wand3D.lookStop(); }                                 // somewhere in the room, the head turned anywhere: from there it fades
const early = v._way && !v._way.run && v._way.to === 0;                     // it was still fading in
if (looks || early || !WandFeel.gliding() || !Wand3D._fits()) { _w3Fades(out); return; }
if (!v._way) v.wayFrom(1, Wand3D._flat, _w3Ground());
v.wayTo(0, () => { if (Wand3D._out === out) _w3Fades(out); });
}
function _w3Fades(out) {
if (out.fade) return;
const host = _w3Host(), o = +getComputedStyle(host).opacity, a = out.fade = host.animate([{ opacity: o }, { opacity: 0 }], { duration: Math.max(1, WandFeel.ms('normal') * o), easing: 'linear', fill: 'forwards' });
a.addEventListener('finish', () => { if (Wand3D._out === out) _w3Gone(); });
}
function _w3Gone() {
const out = Wand3D._out;
if (!out) return;
Wand3D._out = null;
Wand3D.view.stop(); Wand3D.view._wayEnd();
Wand3D._syncUI();
if (out.fade) out.fade.cancel();
}
function _w3Again() {
const out = Wand3D._out, v = Wand3D.view, host = _w3Host();
if (!v._way || !WandFeel.gliding() || out.place !== _w3Place() || !Wand3D._fits()) { _w3Gone(); return false; }
const o = +getComputedStyle(host).opacity;
let comes = null;
Wand3D._out = null; Wand3D.active = true;
if (out.fade) { out.fade.cancel(); comes = host.animate([{ opacity: o }, { opacity: 1 }], { duration: Math.max(1, WandFeel.ms('normal') * (1 - o)), easing: 'linear' }); }
Wand3D._syncUI();
Wand3D.requestSync();                                                      // a colour changed meanwhile
_w3Turns(comes);
if (typeof render === 'function') render();
return true;
}
Wand3D._settle = function () {
if (Wand3D._out) _w3Gone();
else if (Wand3D.active && Wand3D.view && Wand3D.view._way) { Wand3D.view._wayEnd(); Wand3D.view.renderOnce(); }
};
addEventListener('beforeprint', () => Wand3D._settle());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Wand3D._settle(); });
document.addEventListener('pointerdown', e => { if (Wand3D._out && e.target.closest && e.target.closest('#svg-wrapper')) _w3Fades(Wand3D._out); }, true);
const _W3_ROUND = 3000, _W3_REST = 0.09;      // once around, and the share of it every place is held (the draft "Umhängen", owner, 26.12.2026)
const load3D = {}, _w3Waits = new Map();                                       // who waits, and its words for a screen reader: the sign goes with the last of them
let _w3Moves = [], _w3SignTimer = 0, _w3SayTimer = 0;
function _w3SignMake() {
const el = document.createElement('div'), say = document.createElement('p'), sign = WandBrand.sign, part = 100 / 300;
el.id = 'load-sign'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
el.style.setProperty('--wait', `${Wand3D.SIGN_MS}ms`);
if (sign) {
const put = (e, [x, y, w, h, colour], r) => { Object.assign(e.style, { left: `${x * part}%`, top: `${y * part}%`, width: `${w * part}%`, height: `${h * part}%`, borderRadius: `${r / w * 100}% / ${r / h * 100}%`, background: colour }); el.append(e); };
put(document.createElement('b'), [0, 0, 300, 300, sign.ground], sign.round);
for (const p of sign.pictures) put(document.createElement('i'), p, sign.corner);
} else {
const img = document.createElement('img');
img.src = WandBrand.markSmall; img.alt = '';
el.append(img);
}
say.id = 'load-say'; say.className = 'visually-hidden'; say.setAttribute('role', 'status');
document.getElementById('svg-wrapper').append(el, say);
return el;
}
function _w3SignMove(el) {
const p = WandBrand.sign && WandBrand.sign.pictures, tiles = el.querySelectorAll('i'), round = [0, 1, 3, 2];      // clockwise
if (!p || !WandFeel.gliding()) return;
round.forEach((me, at) => {
const [x, y, w, h] = p[me], keys = [], easing = 'cubic-bezier(.4, 0, .2, 1)';
for (let n = 0; n <= 4; n++) {
const q = p[round[(at + n) % 4]], transform = `translate(${(q[0] - x) / w * 100}%, ${(q[1] - y) / h * 100}%) scale(${q[2] / w}, ${q[3] / h})`;
keys.push({ transform, offset: n / 4, easing });
if (n < 4) keys.push({ transform, offset: n / 4 + _W3_REST, easing });
}
_w3Moves.push(tiles[me].animate(keys, { duration: _W3_ROUND, delay: Wand3D.SIGN_MS, iterations: Infinity }));
});
}
function _w3Sign(who, begins, words) {
const was = _w3Waits.size;
if (begins) _w3Waits.set(who, words); else _w3Waits.delete(who);
const on = _w3Waits.size > 0;
if (on === was > 0) { if (on && begins === false && document.getElementById('load-say').textContent) document.getElementById('load-say').textContent = [..._w3Waits.values()].pop(); return; }      // it goes on for somebody else
const el = document.getElementById('load-sign') || (on && _w3SignMake()), say = document.getElementById('load-say');
if (!el) return;
clearTimeout(_w3SignTimer); clearTimeout(_w3SayTimer);
const still = () => { for (const a of _w3Moves) a.cancel(); _w3Moves = []; };
if (on) {
still();
el.hidden = false; Wand3D.signPlace();
void el.offsetWidth;                                                     // from nothing: the style must have been there once
el.classList.add('is-on');                                               // seen after SIGN_MS (theme-home.css), also while the page is busy
_w3SignMove(el);
_w3SayTimer = setTimeout(() => { say.textContent = [..._w3Waits.values()].pop() || ''; }, Wand3D.SIGN_MS);
} else {
el.classList.remove('is-on'); say.textContent = '';
_w3SignTimer = setTimeout(() => { el.hidden = true; still(); }, WandFeel.ms('normal') + 40);
}
}
Wand3D.waits = function (work, words) {
if (!work || !work.then || !(window.WandHome && WandHome.on()) || !document.getElementById('svg-wrapper')) return work;
const who = {}, done = () => _w3Sign(who, false);
_w3Sign(who, true, words);
work.then(done, done);
return work;
};
Wand3D.signPlace = function () {
const el = document.getElementById('load-sign'), i = el && !el.hidden && window.WandFull && WandFull.insets(true);
if (!i) return;
const w = document.getElementById('svg-wrapper'), size = el.offsetHeight, low = window.WandBoden && WandBoden.low ? WandBoden.low() : null, end = low == null ? w.clientHeight - i.bottom + (WandFull.task(true) ? 0 : WandFull.taskRoom()) + 8 : low - w.getBoundingClientRect().top - 4, floor = Math.max(i.top, toSvg(0, state.wall.height).y), room = end - floor;
el.style.left = `${Math.round(i.left + (w.clientWidth - i.left - i.right - size) / 2)}px`;
el.style.top = `${Math.round(Math.max(i.top, room >= size + 8 ? floor + (room - size) / 2 : end - size - 4))}px`;
};
Wand3D.snapshot = async function (width, height) {
let box = null, view = null;
try {
const mod = await Wand3D.ensureModule();
box = document.createElement('div');
box.setAttribute('aria-hidden', 'true');
box.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:${height}px;pointer-events:none`;
document.body.append(box);
view = new mod.Wall3D(box);
view.renderer.setPixelRatio(1);
view.resize();
view.sync(Wand3D.buildSceneModel());
const loaded = () => view._oakReady && view.floored() && [...view._textures.values()].every(t => t.image && t.image.complete);
for (let i = 0; i < 160 && !loaded(); i++) await new Promise(r => setTimeout(r, 50));     // at most 8 s, then as it is
view.turn(0.4);                                         // from the right: the window in the left wall shows
view.renderOnce();
return view.renderer.domElement.toDataURL('image/jpeg', 0.9);
} catch (err) {
console.warn('[3D] no picture of the room:', err && err.message);
return null;
} finally {
if (view) view.dispose();
if (box) box.remove();
}
};
Wand3D.setWallColor = function (hex, all) {
if (!/^#[0-9a-fA-F]{6}$/.test(hex || '') && !(all && hex === null)) return false;
const c = hex && hex.toLowerCase();
state.wall.color = c;
if (all && window.WandWalls) for (const w of WandWalls.list(state)) { const d = WandWalls.dataOf(state, w); if (d !== state && d.wall && (all === true || all.includes(w.id))) d.wall.color = c; }
if (typeof saveToHistory === 'function') saveToHistory();
if (window.WandProjects) WandProjects.markProjectDirty();
Wand3D.syncNow();
return true;
};
Wand3D.look = { on: false, last: 0, drag: null };
function _w3Say(text, ms) {
const t = document.getElementById('look-tip');
if (!t) return;
clearTimeout(_w3Say.timer);
t.textContent = text; t.hidden = !text;
if (ms) _w3Say.timer = setTimeout(() => { t.hidden = true; }, ms);
}
Wand3D.say = _w3Say;
function _w3Turn(e) {
if (!Wand3D.look.on || !Wand3D.view || (e.alpha == null && e.beta == null)) return;
if (!Wand3D.look.last) _w3Say('Dreh und neig das Gerät. Antippen: wieder geradeaus.', 4000);      // only once the sensor answers: a computer has none
Wand3D.look.last = Date.now();
Wand3D.view.lookTurn(e.alpha, e.beta, e.gamma, screen.orientation ? screen.orientation.angle : (window.orientation || 0));
}
Wand3D.lookStart = function (granted = true) {
const v = Wand3D.view;
if (!Wand3D.active || !v || Wand3D.look.on) return false;
Wand3D.look.on = true; Wand3D.look.last = 0;
v.lookAround(true);
document.body.dataset.look = 'on';
const b = document.getElementById('btn-look');
if (b) { b.lastChild.textContent = 'Fertig'; b.setAttribute('aria-pressed', 'true'); }
if (granted) {
addEventListener('deviceorientation', _w3Turn);
setTimeout(() => { if (Wand3D.look.on && !Wand3D.look.last) _w3Say('Zieh zum Umschauen.', 5000); }, 1200);
} else _w3Say('Zieh zum Umschauen.', 5000);
return true;
};
Wand3D.lookStop = function () {
if (!Wand3D.look.on) return;
Wand3D.look.on = false; Wand3D.look.drag = null;
removeEventListener('deviceorientation', _w3Turn);
if (Wand3D.view) Wand3D.view.lookAround(false);
delete document.body.dataset.look;
const b = document.getElementById('btn-look');
if (b) { b.lastChild.textContent = 'Umschauen'; b.setAttribute('aria-pressed', 'false'); }
_w3Say('');
};
Wand3D.lookToggle = function () {
if (Wand3D.look.on) { Wand3D.lookStop(); return; }
const D = window.DeviceOrientationEvent;
let asked;
try { asked = D && typeof D.requestPermission === 'function' ? D.requestPermission() : Promise.resolve(D ? 'granted' : 'denied'); }
catch (err) { asked = Promise.resolve('denied'); }
Promise.resolve(asked).then(a => Wand3D.lookStart(a === 'granted'), () => Wand3D.lookStart(false));
};
Wand3D.initLook = function () {
if (!window.WandHome || !WandHome.on() || document.getElementById('btn-look')) return;
const small = document.querySelector('#view-float .view-more');
if (!small) return;
const b = document.createElement('button');
b.type = 'button'; b.id = 'btn-look'; b.hidden = true; b.setAttribute('aria-pressed', 'false');
b.innerHTML = WandIcons.svg('room', 18) + '<span>Umschauen</span>';
b.addEventListener('click', Wand3D.lookToggle);
small.prepend(b);
const tip = document.createElement('p');
tip.id = 'look-tip'; tip.className = 'look-tip'; tip.hidden = true; tip.setAttribute('role', 'status');
small.parentElement.append(tip);                                          // over the view, like the buttons
const stage = document.getElementById('wall3d-stage');
stage?.addEventListener('pointerdown', e => { if (Wand3D.look.on) Wand3D.look.drag = { x: e.clientX, y: e.clientY, base: Wand3D.view.camera.quaternion.clone(), moved: false }; });
stage?.addEventListener('pointermove', e => {
const d = Wand3D.look.drag;
if (!Wand3D.look.on || !d) return;
const dx = e.clientX - d.x, dy = e.clientY - d.y;
if (Math.hypot(dx, dy) > 6) d.moved = true;
if (d.moved) Wand3D.view.lookDrag(dx, dy, d.base);
});
stage?.addEventListener('pointerup', () => { const d = Wand3D.look.drag; Wand3D.look.drag = null; if (Wand3D.look.on && d && !d.moved) Wand3D.view.lookAhead(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && Wand3D.look.on) { e.stopPropagation(); Wand3D.lookStop(); b.focus(); } }, true);
};
(function initView3DUI() {
document.getElementById('btn-view-2d')?.addEventListener('click', () => Wand3D.setViewMode('2d'));
document.getElementById('btn-view-3d')?.addEventListener('click', () => Wand3D.setViewMode('3d'));
document.getElementById('btn-wall3d-reset')?.addEventListener('click', () => {
if (Wand3D.view) { Wand3D.view.resetView(); Wand3D.view.renderOnce(); }
});
document.getElementById('wall3d-color')?.addEventListener('change', e => Wand3D.setWallColor(e.target.value));
Wand3D._syncUI();
})();
