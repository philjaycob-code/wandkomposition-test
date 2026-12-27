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
sizeLabel: WandUnits.formatDimensions(f.width, f.height),
ledgeDepth: (l => l ? l.furniture.depthCm : null)(window.WandLedge ? WandLedge.under(f, d) : null),
back: (n => (n ? n.niche.depthCm : 0))(window.WandShape ? WandShape.nicheOf(f, d.wall) : null),          // hangs at the back of a niche (W2)
depth: (ft && ft.depthCm) || D.frameDepthCm,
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
const clampY = y => Math.max(0, Math.min(H, H - y));
return { x1: Math.min(s.startXcm, s.endXcm), x2: Math.max(s.startXcm, s.endXcm),
y1: clampY(s.startXcm <= s.endXcm ? s.startYcm : s.endYcm),
y2: clampY(s.startXcm <= s.endXcm ? s.endYcm : s.startYcm),
steps: s.steps || Math.max(2, Math.round(Math.abs(s.endYcm - s.startYcm) / 17.5)),          // stairs-ui.js
handrail: s.handrail ? (s.handrailCm || 90) : null };
};
Wand3D._outlineOf = wall => (window.WandShape && wall && WandShape.slope(wall) ? WandShape.outline(wall).map(([x, y]) => [x, wall.height - y]) : null);
Wand3D._holesOf = wall => { const n = window.WandShape ? WandShape.niches(wall) : []; return n.length ? n.map(z => [z.x, wall.height - z.y - z.height, z.width, z.height]) : null; };
Wand3D.buildSceneModel = function () {
const D = Wand3D.DEFAULTS;
const W = state.wall.width, H = state.wall.height;
const model = {
wall: { width: W, height: H, color: Wand3D.wallColor(), outline: Wand3D._outlineOf(state.wall), holes: Wand3D._holesOf(state.wall) },
room: { depth: D.roomDepthCm, floorColor: D.floorColor },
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
if (!Wand3D.active || !Wand3D.view || Wand3D._syncQueued) return;
Wand3D._syncQueued = true;
requestAnimationFrame(Wand3D.syncNow);
};
Wand3D._syncUI = function () {
const on = Wand3D.active;
document.getElementById('btn-view-2d')?.setAttribute('aria-pressed', String(!on));
document.getElementById('btn-view-3d')?.setAttribute('aria-pressed', String(on));
const one = document.getElementById('btn-wall-3d');                       // Zuhause: one button, it says where it leads
if (one && window.WandFull && WandFull.on()) { one.textContent = '3D'; one.title = 'Raum: die Wand in 3D ansehen'; }      // one of three in the switch
else if (one) { one.textContent = on ? '2D' : '3D'; one.title = on ? 'Plan: messen und bearbeiten' : 'Raum: die Wand in 3D ansehen'; }
document.getElementById('canvas-area')?.classList.toggle('is-3d', on);
if (window.WandFocus) WandFocus.sync();
const host = document.getElementById('wall3d');
if (host) host.hidden = !on;
const color = document.getElementById('wall3d-color');
if (color) color.value = Wand3D.wallColor();
};
Wand3D.setViewMode = async function (mode) {
if (mode !== '3d') {
Wand3D.lookStop();
Wand3D.active = false;
if (Wand3D.view) Wand3D.view.stop();
Wand3D._syncUI();
if (typeof render === 'function') render();
return true;
}
if (Wand3D.active) return true;
if (window.getEditMode && getEditMode() === 'zones') setEditMode('frames');
const status = document.getElementById('wall3d-status');
Wand3D.active = true;
Wand3D._syncUI();
if (status) { status.hidden = false; status.textContent = '3D-Ansicht wird geladen …'; }
try {
const mod = await Wand3D.ensureModule();
if (!Wand3D.view) {
Wand3D.view = new mod.Wall3D(document.getElementById('wall3d-stage'));
Wand3D.view.onRender = () => { if (window.WandFull) WandFull.update(); };   // "Von vorn" appears once the camera moved
if (window.WandTone) WandTone.apply();                                       // its ground in the tone of the page
}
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
if (typeof showRuleToast === 'function') {
showRuleToast('Die 3D-Ansicht konnte nicht gestartet werden. Bitte die Seite neu laden; hilft das nicht, unterstützt dein Browser oder deine Grafikkarte WebGL 2 womöglich nicht.');
}
return false;
}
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
const loaded = () => view._oakReady && [...view._textures.values()].every(t => t.image && t.image.complete);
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
if (all && window.WandWalls) for (const w of WandWalls.list(state)) { const d = WandWalls.dataOf(state, w); if (d !== state && d.wall) d.wall.color = c; }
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
function _w3Turn(e) {
if (!Wand3D.look.on || !Wand3D.view || (e.alpha == null && e.beta == null)) return;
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
_w3Say('Dreh und neig das Handy. Antippen: wieder geradeaus.', 4000);
setTimeout(() => { if (Wand3D.look.on && !Wand3D.look.last) _w3Say('Kein Bewegungssensor: mit dem Finger ziehen.', 5000); }, 1200);
} else _w3Say('Ohne Bewegungssensor: mit dem Finger ziehen.', 5000);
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
const small = document.querySelector('#view-switch .view-more');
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
