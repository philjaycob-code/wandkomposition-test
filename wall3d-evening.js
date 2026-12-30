import * as THREE from 'three';
const MOODS = {
lamp: { sun: 0.2, sunColor: '#97a0cc', hemi: 0.62, sky: '#b3a8c4', earth: '#b8a09a', around: 0.12, warm: '#ffd3a3' },
oben: { sun: 0.13, sunColor: '#8d9ad0', hemi: 0.62, sky: '#c4b2b6', earth: '#bda394', around: 0.12, warm: '#ffe3c6' },
fenster: { sun: 0.62, sunColor: '#93a4de', hemi: 0.5, sky: '#7d86b4', earth: '#8b7d8e', around: 0.12 },
};
const DUSK = '#333a58', GLASS = '#1b1e2b', GROUND = '#29262c', BESIDE = '#4a4346';
const SHADE = '#ffc98c';
const MOST = { lights: 4, shadows: 2 }, HANDY = { lights: 3, shadows: 1 };      // a phone draws fewer
const ease = t => (t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4);                // cubic-bezier(.77, 0, .175, 1) of the draft
export class Evening {
constructor(view) {
this.view = view;
this.on = false;
this.level = 0;                    // where the change is; what is seen: `shown`
this.shown = 0;
this.none = 'oben';
this._run = null;
this._rig = null;                  // the lights of the evening
this._things = [];                 // materials that shine by themselves: { m, day, night }
this._ground = new THREE.Color();
this._hemi = view.scene.children.find(o => o.isHemisphereLight);
this._day = { sun: view.sun.intensity, sunColor: view.sun.color.clone(), hemi: this._hemi.intensity, sky: this._hemi.color.clone(), earth: this._hemi.groundColor.clone(), around: view.scene.environmentIntensity };
}
set(on, ms, linear) {
this.on = !!on;
const to = on ? 1 : 0, go = () => {
if (this.on !== !!on) return;
this._run = { from: this.level, to, t0: null, T: Math.max(1, ms * Math.abs(to - this.level)), ease: linear ? t => t : ease };
this.view.invalidate();
};
this._run = null;
if (!ms || !this.view._running) { this.level = to; this._light(); this.view._dirty = true; return; }
if (!on || this._rig) { go(); return; }
this._light(true);
const { renderer, scene, camera } = this.view, rig = this._rig;
let ready;
try { ready = renderer.compileAsync(scene, camera); } catch (err) { ready = null; }
rig.visible = false;                                                       // until then the day is drawn as ever
Promise.race([ready, new Promise(r => setTimeout(r, 900))]).catch(() => {}).then(() => { if (this._rig === rig) rig.visible = true; go(); });
}
step() {
const r = this._run;
if (!r) return false;
const now = performance.now();
if (r.t0 == null) r.t0 = now;
const t = Math.min(1, (now - r.t0) / r.T);
this.level = r.from + (r.to - r.from) * r.ease(t);
if (t >= 1) { this._run = null; this.level = r.to; if (!r.to) this._light(); }
return true;
}
dress() {
this._things = [];
this.shown = -1;
this._drop();
this._light();
}
_light(soon) {
if (this.level > 0 || this.on || soon) {
if (!this._things.length) this._collect();
if (!this._rig) this._hang();
} else this._drop();
this.shown = -1;
}
_drop() {
if (!this._rig) return;
for (const l of this._rig.children) if (l.isLight) l.dispose();                            // its shadow map goes with it
this._rig.removeFromParent();
this._rig = null;
}
_collect() {
const seen = new Set(), { room, content } = this.view;
const add = (m, night) => { if (!seen.has(m)) { seen.add(m); this._things.push({ m, day: { color: m.color.clone(), emissive: m.emissive && m.emissive.clone(), k: m.emissiveIntensity }, night: { color: night.color && new THREE.Color(night.color), emissive: night.emissive && new THREE.Color(night.emissive), k: night.k } }); } };
const walk = (o, kind) => {
if (o.name && o.name.startsWith('zone:')) kind = o.name;
const m = o.material;
if (m && o.name !== 'datum' && !Array.isArray(m)) {                       // a laser line stays what it is
if (m.isMeshBasicMaterial) { if (o.parent && o.parent.name === 'side-window') add(m, { color: DUSK }); }
else if (m.emissive && m.emissive.getHex()) {
if (o.name === 'shade') add(m, { emissive: SHADE, k: 1.05 });
else if (kind === 'zone:window' || kind === 'zone:door') add(m, { color: GLASS, emissive: DUSK, k: 0.6 });
else add(m, { k: m.emissiveIntensity * 0.07 });                       // ceiling, roof, mirror: no light of their own
} else if (/^(wall|side-wall|neighbour-wall)$/.test(o.name)) {
const c = m.color, dark = Math.max(0, 1 - (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 0.2);
if (dark) add(m, { emissive: _c.copy(c).multiplyScalar(0.35 * dark).addScalar(0.009 * dark), k: 1 });      // a dark wall would be nothing but black: as much of its colour as says which one it is
}
}
for (const c of o.children) walk(c, kind);
};
walk(room, ''); walk(content, '');
}
_hang() {
const v = this.view, m = v._model, rig = this._rig = new THREE.Group();
rig.name = 'evening';
v.scene.add(rig);
if (!m) return;
const W = m.wall.width, H = m.wall.height, most = matchMedia('(pointer: coarse)').matches ? HANDY : MOST;
const lamps = [], middle = new THREE.Vector3(W / 2, H / 2, 0);
v.content.updateMatrixWorld(true);
v.content.traverse(o => {
if (o.name !== 'shade') return;
const at = o.getWorldPosition(new THREE.Vector3()), out = new THREE.Vector3(0, 0, 1).transformDirection(o.parent.matrixWorld);
lamps.push({ at: at.addScaledVector(out, 24), small: o.geometry.parameters.height < 20 });      // a little before its own middle: the wall behind it would be nothing but white
});
lamps.sort((a, b) => a.at.distanceTo(middle) - b.at.distanceTo(middle));
this.lamps = lamps.length;
this.mood = MOODS[lamps.length ? 'lamp' : this.none === 'fenster' ? 'fenster' : 'oben'];
const n = Math.min(lamps.length, most.lights), hang = (l, at, k, shadow) => {
l.position.copy(at); l.userData.k = k;
if (shadow) {
l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.radius = 4; l.shadow.bias = -0.002; l.shadow.normalBias = 0.6; l.shadow.intensity = 0.55;
l.shadow.camera.near = 6; l.shadow.camera.far = 1600;
}
rig.add(l);
};
lamps.slice(0, n).forEach((p, i) => hang(new THREE.PointLight(this.mood.warm, 0, 0, 1), p.at, (p.small ? 150 : 215) / Math.pow(n, 0.35), i < most.shadows ? 512 : 0));
if (!lamps.length && this.mood === MOODS.oben) {
const z = this._across() / 2, low = m.wall.outline ? v.constructor._topAt(m.wall.outline, W / 2) : H;
const from = new THREE.Vector3(W / 2, Math.max(60, Math.min(H, low) - 8), Math.min(170, z)), l = new THREE.SpotLight(this.mood.warm, 0, 0, 1.42, 1, 0.5);      // it shines down only: no bright spot on the ceiling, where one would look for the lamp
l.target.position.set(W / 2, 0, from.z * 0.4);
hang(l, from, 34, 1024); rig.add(l.target);
}
v.renderer.shadowMap.needsUpdate = true;
}
_across() {
const m = this.view._model, x = m.wall.width / 2;
return Math.min(m.room.depth, ...(m.row ? m.row.walls : []).filter(w => !w.open && Math.abs(w.dx) > 1e-6).map(w => ({ w, t: (x - w.x) / w.dx })).filter(({ w, t }) => t >= 0 && t <= w.width).map(({ w, t }) => w.z + w.dz * t).filter(z => z > 1));
}
before() {
const v = this.view, way = v._way, u = way ? way.at : 1, k = this.level * u * u * (3 - 2 * u), scene = v.scene;
if (k > 0) scene.background = this._ground.copy(way ? this._dayGround(way, u) : v._ground).lerp(_c.set(v._isRow ? BESIDE : GROUND), k);
else if (scene.background === this._ground) { scene.background = way ? this._dayGround(way, u) : v._ground; }
if (k === this.shown) return;
this.shown = k;
const d = this._day, n = this.mood || MOODS.oben, mix = (a, b) => a + (b - a) * k;
v.sun.intensity = mix(d.sun, n.sun); v.sun.color.copy(d.sunColor).lerp(_c.set(n.sunColor), k);
this._hemi.intensity = mix(d.hemi, n.hemi); this._hemi.color.copy(d.sky).lerp(_c.set(n.sky), k); this._hemi.groundColor.copy(d.earth).lerp(_c.set(n.earth), k);
scene.environmentIntensity = mix(d.around, n.around);
for (const t of this._things) {
if (t.night.color) t.m.color.copy(t.day.color).lerp(t.night.color, k);
if (t.night.emissive) t.m.emissive.copy(t.day.emissive).lerp(t.night.emissive, k);
if (t.night.k !== undefined) t.m.emissiveIntensity = mix(t.day.k, t.night.k);
}
if (this._rig) for (const l of this._rig.children) if (l.isLight) l.intensity = l.userData.k * k;
if (v.onLight) v.onLight(k);
}
_dayGround(way, u) { return (this._mixed = this._mixed || new THREE.Color()).lerpColors(way.ground, v0(this.view), u); }
dispose() { this._run = null; this.on = false; this._drop(); this._things = []; }
}
const _c = new THREE.Color(), v0 = v => v._ground;
