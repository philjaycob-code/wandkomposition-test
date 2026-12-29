// ============================================================
// WANDKOMPOSITION — 3D view of the wall (ES module)
// ============================================================
// A look at the planned wall as a room: WebGL 2 through Three.js (vendored
// in vendor/three, r170), PBR materials (MeshStandardMaterial), OrbitControls
// for the camera. Everything is built from basic shapes in code; the only
// file loaded is the oak floor (textures/oak.jpg, tools/build_textures.js).
//
// LIGHT: daylight through one window on the left. A spot light stands for the
// sky and the sun behind that window, the same window lights the surroundings
// (image-based light, reflections in the glass). Corners and contact points
// are darkened by textures, not by a screen-space effect: that one (GTAO)
// put a dotted fringe around every frame and cost most of the render time.
//
// VIEW ONLY. The 2D wall stays the measuring tool; nothing here writes to
// the app state. This module gets a plain description of the scene
// (`buildSceneModel` in view3d-ui.js turns the state into it) and draws it.
//
// Units: 1 scene unit = 1 cm. The wall stands in the XY plane at z = 0,
// x from the left edge, y UP from the floor (the app's y runs down from the
// ceiling: y3d = wallHeight − y). The room extends towards +z.
//
// Loaded lazily with `import('./wall3d.js')` the first time the 3D view is
// opened, so the 700 KB library is not part of the normal page load.
// ============================================================

import * as THREE from 'three';
import { OrbitControls } from './vendor/three/controls/OrbitControls.js';

export const THREE_REVISION = THREE.REVISION;

const FRAME_Z_GAP = 0.15;          // frames stand a hair off the wall (bumpers)
export const START_AZIMUTH = 0.21;  // ≈ 12° to the right of straight-on

/**
 * How a phone is held, as a camera turn: the usual formula for
 * deviceorientation (alpha, beta, gamma in degrees; screen angle 0, 90, 180,
 * 270). Held upright and facing ahead, the camera looks ahead; turning the
 * phone turns the camera the same way.
 */
const _LOOK_Z = new THREE.Vector3(0, 0, 1), _LOOK_X = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
export function deviceQuaternion(alpha, beta, gamma, screenAngle = 0) {
  const r = THREE.MathUtils.degToRad;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r(beta || 0), r(alpha || 0), -r(gamma || 0), 'YXZ'));
  return q.multiply(_LOOK_X).multiply(new THREE.Quaternion().setFromAxisAngle(_LOOK_Z, -r(screenAngle || 0)));
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
}

/** The same photo with a part of its own is a texture of its own: one texture holds one part. */
const photoKey = f => (f.crop ? `${f.imageUrl}|${f.width}x${f.height}|${f.crop.x}|${f.crop.y}|${f.crop.zoom}` : f.imageUrl);

/** Crop a texture like CSS `object-fit: cover` for a w × h area, or to its own part (crop.js). Only where it is read: `needsUpdate` would send the whole photo to the graphics card again. */
function coverTexture(tex, w, h) {
  const img = tex.image, c = tex.userData.crop;
  if (!img || !img.width || !img.height) return;
  if (c) { const s = window.WandCrop.seen(c, w, h); tex.repeat.set(s.width, s.height); tex.offset.set(s.x, 1 - s.y - s.height); return; }
  const ia = img.width / img.height, a = w / h;
  tex.repeat.set(1, 1); tex.offset.set(0, 0);
  if (ia > a) { tex.repeat.x = a / ia; tex.offset.x = (1 - tex.repeat.x) / 2; }
  else { tex.repeat.y = ia / a; tex.offset.y = (1 - tex.repeat.y) / 2; }
}

/** Small deterministic random generator (same frame → same placeholder). */
function seeded(str) {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Placeholder for a frame without a picture: a quiet abstract print in the
 * frame's plan colour with its name as a caption — reads as a picture on
 * the wall, and still says which frame it is.
 */
function placeholderTexture(frame, w, h) {
  const k = 640 / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.max(96, Math.round(w * k)); c.height = Math.max(96, Math.round(h * k));
  const g = c.getContext('2d');
  const rnd = seeded(frame.id + frame.name);
  const W = c.width, H = c.height, m = Math.min(W, H);
  g.fillStyle = '#f2eee5'; g.fillRect(0, 0, W, H);
  const col = frame.color || '#4361ee';
  // Two or three soft shapes: an arch or disc, a block, a line.
  g.globalAlpha = 0.82; g.fillStyle = col;
  const cx = W * (0.35 + rnd() * 0.3), cy = H * (0.36 + rnd() * 0.2), r = m * (0.2 + rnd() * 0.1);
  g.beginPath();
  if (rnd() > 0.5) g.arc(cx, cy, r, 0, Math.PI * 2);
  else { g.arc(cx, cy, r, Math.PI, 0); g.lineTo(cx + r, cy + r * 1.1); g.lineTo(cx - r, cy + r * 1.1); }
  g.fill();
  g.globalAlpha = 0.5; g.fillStyle = '#2f3437';
  const bw = W * (0.28 + rnd() * 0.2), bh = H * (0.1 + rnd() * 0.12);
  g.fillRect(W * (0.12 + rnd() * 0.4), H * (0.58 + rnd() * 0.12), bw, bh);
  g.globalAlpha = 0.9; g.strokeStyle = '#c9a66b'; g.lineWidth = Math.max(2, m * 0.012);
  g.beginPath(); g.moveTo(W * 0.14, H * (0.2 + rnd() * 0.5)); g.lineTo(W * 0.86, H * (0.25 + rnd() * 0.5)); g.stroke();
  g.globalAlpha = 1;
  // Caption
  const fs = Math.max(13, Math.round(m * 0.055));
  g.fillStyle = '#5c6066'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // Zuhause and Gratis: the interface font (loaded long before 3D opens), as on the wall; elsewhere the system's.
  const fam = window.WandBrand && WandBrand.studio() ? getComputedStyle(document.body).fontFamily : 'system-ui, -apple-system, sans-serif';
  g.font = `600 ${fs}px ${fam}`;
  if (window.WandBrand && WandBrand.studio()) g.wordSpacing = `${fs * 0.05}px`;      // --word-gap of theme-home.css, for both lines
  g.fillText(String(frame.name || ''), W / 2, H - fs * 1.5, W * 0.9);
  g.font = `${Math.round(fs * 0.72)}px ${fam}`;
  g.fillStyle = '#8a8f96';
  g.fillText(frame.sizeLabel || '', W / 2, H - fs * 0.5, W * 0.9);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Relief of a wall painted with a roller (bump map, heights in cm): fine
 * grains, and the slow waves of hand-applied plaster that only show where
 * light grazes the wall. Half floats, because 8 bits would make steps of them.
 */
function plasterTexture() {
  const S = 512, rnd = seeded('plaster'), out = new Float32Array(S * S);
  for (const [cells, amount] of [[3, 0.11], [7, 0.035], [90, 0.034], [190, 0.03]]) {
    const grid = Float32Array.from({ length: cells * cells }, () => rnd() - 0.5);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / S * cells, fy = y / S * cells, i = Math.floor(fx), j = Math.floor(fy);
      const u = (fx - i) ** 2 * (3 - 2 * (fx - i)), v = (fy - j) ** 2 * (3 - 2 * (fy - j));
      const i1 = (i + 1) % cells, j1 = (j + 1) % cells;             // wraps: no seam
      out[y * S + x] += amount * ((grid[j * cells + i] * (1 - u) + grid[j * cells + i1] * u) * (1 - v)
        + (grid[j1 * cells + i] * (1 - u) + grid[j1 * cells + i1] * u) * v);
    }
  }
  const tex = new THREE.DataTexture(Uint16Array.from(out, v => THREE.DataUtils.toHalfFloat(v)), S, S, THREE.RedFormat, THREE.HalfFloatType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

/**
 * Less light where a w × h surface meets its neighbours (ambient occlusion
 * map). `edges`: how much is lost at [left, right, top, bottom], 0 … 1.
 */
function cornerTexture(w, h, edges, reach = 34) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = (x + 0.5) / S * w, py = (y + 0.5) / S * h;
    const v = [px, w - px, py, h - py].reduce((a, d, i) => a * (1 - edges[i] * Math.exp(-d / reach)), 1);
    img.data.set([v * 255, v * 255, v * 255, 255], (y * S + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

/**
 * What the light shines through (texture of the spot light): soft sky light
 * everywhere, and a paler, blurred patch of sun with the bars of the window.
 */
function windowLightTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#cccdcf'; g.fillRect(0, 0, S, S);
  g.filter = 'blur(4px)'; g.fillStyle = '#fffdfa';
  for (const x of [0.33, 0.435]) for (const y of [0.27, 0.405]) g.fillRect(S * x, S * y, S * 0.092, S * 0.122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The surroundings for soft light and reflections: a white room, a window on the left. */
function daylightRoom() {
  const scene = new THREE.Scene();
  const plain = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.BackSide });
  // Order of BoxGeometry: +x, −x, +y, −y, +z, −z.
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 12),
    [plain('#d9d6d0'), plain('#f3f3f1'), plain('#ffffff', 1.15), plain('#c9b8a4', 0.85), plain('#bdbab4', 0.8), plain('#f0efec')]));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#eef5ff').multiplyScalar(5) }));
  pane.rotation.y = Math.PI / 2; pane.position.set(-4.95, 0.6, 1.5);
  scene.add(pane);
  return scene;
}

/**
 * A box with round edges, for everything upholstered. Every face of a finely
 * divided box is pulled in by the radius and pushed out again along a sphere.
 */
function softBoxGeometry(w, h, d, radius) {
  const r = Math.min(radius, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01), seg = 9, half = 0.5 / seg;
  const geo = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), face = new THREE.Vector3(), box = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); face.fromBufferAttribute(nor, i);
    const sign = [Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)];
    n.set(v.x - sign[0] * half, v.y - sign[1] * half, v.z - sign[2] * half).normalize();
    v.set(box.x * sign[0], box.y * sign[1], box.z * sign[2]).addScaledVector(n, r);
    pos.setXYZ(i, v.x, v.y, v.z); nor.setXYZ(i, n.x, n.y, n.z);
    const [a, b] = Math.abs(face.x) > 0.5 ? [v.z, v.y] : Math.abs(face.y) > 0.5 ? [v.x, v.z] : [v.x, v.y];
    uv.setXY(i, a / 12, b / 12);                                    // fabric: one repeat every 12 cm
  }
  return geo;
}

/**
 * Soft contact shadow: a blurred dark shape drawn once and laid on the wall
 * behind each frame. A shadow map alone gives a hard-edged offset shadow;
 * the soft halo where an object meets the wall is what grounds it. Cheap
 * (one textured quad per frame) and independent of the light setup.
 */
function contactShadowTexture(round) {
  const S = 256, pad = 56;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.filter = 'blur(18px)';
  g.fillStyle = 'rgba(0,0,0,1)';
  if (round) { g.beginPath(); g.arc(S / 2, S / 2, S / 2 - pad, 0, Math.PI * 2); g.fill(); }
  else g.fillRect(pad, pad, S - 2 * pad, S - 2 * pad);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const CONTACT_PAD = 56 / (256 - 2 * 56);   // blur margin as a fraction of the solid part

export class Wall3D {
  /** @param {HTMLElement} container — the view fills it */
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral tone mapping keeps white walls white and colours true; ACES
    // greys them down, which suits film more than a room you want to judge.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;      // the one that honours shadow.radius
    this.renderer.shadowMap.autoUpdate = false;             // nothing moves but the camera: redrawn in sync()
    this.renderer.domElement.className = 'wall3d-canvas';
    this.renderer.domElement.setAttribute('aria-label', '3D-Ansicht der Wand');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dcdad5');
    const pmrem = new THREE.PMREMGenerator(this.renderer), around = daylightRoom();
    this.scene.environment = pmrem.fromScene(around, 0.03).texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();
    around.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => m?.dispose()); });

    this.camera = new THREE.PerspectiveCamera(35, 1, 5, 6000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;
    // Stay inside the room: never behind the wall, never under the floor.
    this.controls.minAzimuthAngle = -Math.PI * 0.32;
    this.controls.maxAzimuthAngle = Math.PI * 0.32;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.53;

    // The window: one light with the pattern of its panes. No falloff with
    // distance, the wall must not get darker to the right than it would be.
    this.sun = new THREE.SpotLight('#fffdf9', 2.55, 0, 0.5, 0.2, 0);
    this.sun.map = windowLightTexture();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.4;
    this.sun.shadow.radius = 2.5;
    this.sun.shadow.intensity = 0.7;                 // the room itself throws light back into the shadows
    this.scene.add(this.sun, this.sun.target);
    // White walls and a wooden floor return light: cool from above, warm from below.
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#f1ebe3', 1.22));
    this._shadowTex = { rect: contactShadowTexture(false), round: contactShadowTexture(true) };
    this._plaster = plasterTexture();
    this._fabric = plasterTexture();
    // Floor: plain colour until the picture is there, and if it never comes.
    this._oak = new THREE.TextureLoader().load('textures/oak.jpg', t => { this._oakReady = true; this._dressFloor(); this.invalidate(); }, undefined, () => { this._oakGone = true; });
    this._oak.colorSpace = THREE.SRGBColorSpace;
    this._oak.wrapS = this._oak.wrapT = THREE.RepeatWrapping;
    this._oak.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.room = new THREE.Group();      // wall, floor — rebuilt when the wall changes
    this.content = new THREE.Group();   // frames, zones, datums — rebuilt on every sync
    this.scene.add(this.room, this.content);

    this._textures = new Map();         // photoKey → texture
    this._loader = new THREE.TextureLoader();
    this._roomKey = '';
    this._fitted = false;
    this._running = false;
    this._frame = this._frame.bind(this);
    this.stats = { frames: [], zones: 0, datums: 0, renders: 0 };

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(container);
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (w < 2 || h < 2) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this._model && !this._userMoved) this.resetView();
    this.renderOnce();
  }

  start() {
    if (this._running) return;
    this._running = true;
    this.controls.addEventListener('start', this._onUser = () => { this._userMoved = true; if (this._glide) { this.camera.fov = this._glide.fov; this.camera.updateProjectionMatrix(); this._glide = null; } });
    this._dirty = true;
    requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
    if (this._onUser) this.controls.removeEventListener('start', this._onUser);
  }

  // Render on demand: a frame is drawn only when the camera moved (the
  // controls report it, including the damping tail) or the scene changed.
  // A still view costs nothing.
  _frame() {
    if (!this._running) return;
    // Looking around: the phone (or a finger) turns the camera; the controls would turn it back.
    const moved = this._look ? false : this._glide ? this._glideStep() : this.controls.update();
    if (moved && !this._glide) this._keepInRoom();
    if (moved || this._dirty) this.renderOnce();
    requestAnimationFrame(this._frame);
  }

  /** Has the room its floor and its photos, or are they known not to come? Then a first picture of it is worth showing. */
  dressed() { return !!(this._oakReady || this._oakGone) && [...this._textures.values()].every(t => t.userData.there); }

  /** Ask for a redraw on the next frame (texture arrived, size changed …). */
  invalidate() { this._dirty = true; }

  renderOnce() {
    this._dirty = false;
    // The walls are see-through from outside, so the window must be too: seen from behind the plane of its own wall, which goes through the corner at (0, 0).
    const win = this.room.getObjectByName('side-window'), at = this.camera.position;
    if (win) win.visible = !win.userData.hidden && at.x * win.userData.inward[0] + at.z * win.userData.inward[1] > 1;
    // The same for a wall of the row: seen from behind it is see-through, and what hangs or stands at it would be a grey slab before the open wall (DW-1).
    for (const g of [...this.room.children, ...this.content.children]) {
      if (g.name !== 'neighbour' && g.name !== 'neighbour-content') continue;
      const show = (at.x - g.position.x) * Math.sin(g.rotation.y) + (at.z - g.position.z) * Math.cos(g.rotation.y) > 1;
      if (show !== g.visible) { g.visible = show; this.renderer.shadowMap.needsUpdate = true; }
    }
    this.renderer.render(this.scene, this.camera);
    this.stats.renders++;
    if (this.onRender) this.onRender();
  }

  /**
   * Start view: the whole wall, seen from eye height and slightly from the
   * side — a straight-on view of a wall looks like the 2D plan again.
   */
  resetView() {
    const m = this._model;
    if (!m) return;
    const W = m.wall.width, H = m.wall.height;
    // A phone held upright would need to stand behind the back wall to see all
    // of the wall: one saw the room from outside, like an open box. There the
    // lens gets wider instead, and the camera stays inside.
    const near = this._nearBox, depth = m.room.depth, inside = depth * 0.9;
    if (!this._fov) this._fov = this.camera.fov;
    const wide = THREE.MathUtils.radToDeg(2 * Math.atan(W * 1.24 / (2 * inside * this.camera.aspect)));
    this.camera.fov = near ? this._fov : Math.min(88, Math.max(this._fov, wide));
    this.camera.updateProjectionMatrix();
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const away = (w, h) => Math.max((h * 1.3) / (2 * Math.tan(vFov / 2)), (w * 1.24) / (2 * Math.tan(hFov / 2)));
    const whole = away(W, H), dist = near ? Math.min(whole, Math.max(90, away(near.width, near.height))) : whole;
    // Stop any inertia left from the last drag — with damping on, the
    // controls would otherwise keep turning the camera after the reset.
    this.controls._sphericalDelta.set(0, 0, 0);
    this.controls._panOffset.set(0, 0, 0);
    this.controls._scale = 1;
    const target = near ? new THREE.Vector3(near.x + near.width / 2, H - near.y - near.height / 2, 0) : new THREE.Vector3(W / 2, H * 0.5, 0);
    const eye = near ? Math.max(target.y - dist * 0.5, Math.min(165, H * 0.7)) : Math.min(165, H * 0.7);
    const az = START_AZIMUTH;
    const dy = eye - target.y;
    const flat = Math.sqrt(Math.max(1, dist * dist - dy * dy));
    this.controls.target.copy(target);
    this.camera.position.set(target.x + Math.sin(az) * flat, eye, Math.cos(az) * flat);
    this.controls.minDistance = 40;
    this.controls.maxDistance = near ? inside : Math.max(whole * 1.05, Math.min(whole * 1.5, inside));
    this.controls.update();
    this._userMoved = false;
    this._home = { position: this.camera.position.clone(), target: this.controls.target.clone() };
  }

  /** Steps and handrail of a stair: x along the wall (cm), y up from the floor, z into the room. */
  _buildStairs(s, wallH = Infinity) {
    const g = new THREE.Group(); g.name = 'staircase';
    const low = s.y1 <= s.y2 ? { x: s.x1, y: s.y1 } : { x: s.x2, y: s.y2 }, high = low.x === s.x1 ? { x: s.x2, y: s.y2 } : { x: s.x1, y: s.y1 };
    const n = Math.max(2, s.steps || 10), sx = Math.sign(high.x - low.x) || 1, run = Math.abs(high.x - low.x) / n, rise = (high.y - low.y) / n, depth = 95;
    const wood = mat('#b9a58c', { roughness: 0.7 }), edge = mat('#a3906f', { roughness: 0.65 });
    for (let i = 0; i < n; i++) {
      const top = low.y + (i + 1) * rise, x = low.x + sx * (i + 0.5) * run;
      const step = new THREE.Mesh(new THREE.BoxGeometry(run, top, depth), wood);
      step.position.set(x, top / 2, depth / 2); step.castShadow = true; step.receiveShadow = true; step.name = 'step'; g.add(step);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(run, 1.2, depth), edge);          // the tread's edge reads as a step
      nose.position.set(x, top - 0.6, depth / 2 + 0.2); nose.name = 'tread'; g.add(nose);
    }
    if (s.handrail) {
      // Within the wall: where the rail would reach the ceiling it ends there, as in the plan.
      const ya = low.y + s.handrail, yb0 = high.y + s.handrail, t = yb0 > wallH - 2 ? (wallH - 2 - ya) / (yb0 - ya) : 1;
      const a = new THREE.Vector3(low.x, ya, 5), b = new THREE.Vector3(low.x + (high.x - low.x) * t, ya + (yb0 - ya) * t, 5), len = a.distanceTo(b);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, len, 16), mat('#5f5446', { roughness: 0.4 }));
      rail.position.copy(a).add(b).multiplyScalar(0.5);
      rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      rail.castShadow = true; rail.name = 'handrail'; g.add(rail);
      for (const t of [0.1, 0.5, 0.9]) {                                                   // brackets to the wall
        const p = a.clone().lerp(b, t), br = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 5), mat('#8d9096', { roughness: 0.35, metalness: 0.7 }));
        br.position.set(p.x, p.y - 2, 2.5); br.name = 'bracket'; g.add(br);
      }
    }
    return g;
  }

  /** Is the camera where resetView() put it? (cm; damping leaves a tiny rest) */
  isHome() {
    const h = this._home;
    return !h || (h.position.distanceTo(this.camera.position) < 3 && h.target.distanceTo(this.controls.target) < 3);
  }

  /**
   * Back to the start view, or with a box ({x, y, width, height}, cm) as near
   * as these pictures allow. Gliding there shows where one was.
   */
  goHome(box, glide) {
    const from = { position: this.camera.position.clone(), target: this.controls.target.clone(), fov: this.camera.fov };
    this._nearBox = box || null;
    this.resetView();
    this._glide = glide && this._running ? { from, fov: this.camera.fov, t0: performance.now() } : null;
    if (this._glide) { this.camera.position.copy(from.position); this.controls.target.copy(from.target); }
    this.invalidate();
  }

  _glideStep() {
    const g = this._glide, t = Math.min(1, (performance.now() - g.t0) / 320), k = 1 - Math.pow(1 - t, 3);
    this.camera.position.lerpVectors(g.from.position, this._home.position, k);
    this.controls.target.lerpVectors(g.from.target, this._home.target, k);
    this.camera.fov = g.from.fov + (g.fov - g.from.fov) * k;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.controls.target);
    if (t >= 1) { this._glide = null; this.controls.update(); }
    return true;
  }

  /** The point one turns around stays on the wall: whatever the fingers do, the pictures are ahead. */
  _keepInRoom() {
    const m = this._model, t = this.controls.target;
    if (!m) return;
    const x = Math.min(m.wall.width, Math.max(0, t.x)) - t.x, y = Math.min(m.wall.height, Math.max(0, t.y)) - t.y, z = Math.min(60, Math.max(0, t.z)) - t.z;
    if (!x && !y && !z) return;
    t.set(t.x + x, t.y + y, t.z + z);
    this.camera.position.set(this.camera.position.x + x, this.camera.position.y + y, this.camera.position.z + z);
  }

  /**
   * "Umschauen": stand in the room at eye height, a few steps from the wall,
   * and look around with the phone's motion (lookTurn) or a finger (lookDrag).
   * Off: the controls and the lens come back, and the start view.
   */
  lookAround(on) {
    if (!on === !this._look) return;
    if (on) {
      if (this._glide) this._glide = null;
      this._look = { enabled: this.controls.enabled, fov: this.camera.fov, base: null, ahead: null, from: null };
      this.controls.enabled = false;
      this.lookAhead();
    } else {
      const l = this._look;
      this._look = null;
      this.controls.enabled = l.enabled;
      this.camera.fov = l.fov; this.camera.updateProjectionMatrix();
      this.resetView();
    }
    this.invalidate();
  }

  get looking() { return !!this._look; }

  /** Straight ahead at the middle of the wall; the way the phone is held now counts as "ahead". */
  lookAhead() {
    const l = this._look, m = this._model;
    if (!l || !m) return;
    const W = m.wall.width, H = m.wall.height;
    // In a narrow room the wall across is nearer than the scenery's: one stands before it, not behind (NA-4).
    const across = (m.row ? m.row.walls : []).filter(w => !w.open && Math.abs(w.dx) > 1e-6).map(w => ({ w, t: (W / 2 - w.x) / w.dx })).filter(({ w, t }) => t >= 0 && t <= w.width).map(({ w, t }) => w.z + w.dz * t).filter(z => z > 1);
    const depth = Math.min((m.room && m.room.depth) || 400, ...across);
    const eye = Math.min(165, H * 0.7), away = Math.min(depth * 0.8, Math.max(220, W * 0.55));
    this.camera.position.set(W / 2, eye, away);
    this.camera.fov = 62; this.camera.updateProjectionMatrix();
    this.camera.lookAt(W / 2, eye - 10, 0);
    l.ahead = this.camera.quaternion.clone();
    l.from = null;
    this.invalidate();
  }

  /** The phone turned (deviceorientation, degrees). The first call is "ahead". */
  lookTurn(alpha, beta, gamma, screenAngle) {
    const l = this._look;
    if (!l || alpha == null && beta == null) return;
    const q = deviceQuaternion(alpha, beta, gamma, screenAngle);
    if (!l.from) l.from = q.clone().invert();
    this.camera.quaternion.copy(l.ahead).multiply(l.from.clone().multiply(q));
    this.invalidate();
  }

  /** A finger moved by dx, dy pixels since it went down (base: the camera's turn then). */
  lookDrag(dx, dy, base) {
    const l = this._look;
    if (!l) return;
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.005);
    const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * 0.005);
    this.camera.quaternion.copy(yaw).multiply(base).multiply(pitch);
    l.ahead = this.camera.quaternion.clone(); l.from = null;          // the phone goes on from here
    this.invalidate();
  }

  /** Look at the wall from another side (radians; negative = from the left). */
  turn(azimuth) {
    const t = this.controls.target, p = this.camera.position, flat = Math.hypot(p.x - t.x, p.z - t.z);
    p.set(t.x + Math.sin(azimuth) * flat, p.y, t.z + Math.cos(azimuth) * flat);
    this.controls.update();
  }

  _disposeGroup(group) {
    group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const mt of ms) {
          if (mt.map && mt.map.isCanvasTexture && !mt.map.userData.shared) mt.map.dispose();
          if (mt.aoMap) mt.aoMap.dispose();
          mt.dispose();
        }
      }
    });
    group.clear();
  }

  boden(art, ton) { window.Boden3D.wahl = { art, ton }; this._dressFloor(); this.invalidate(); }
  /** Give the floor its boards once the picture is loaded. */
  _dressFloor() {
    const floor = this.room.getObjectByName('floor');
    if (!floor || !this._oakReady) return;
    const b = window.Boden3D, key = b.wahl.art + b.wahl.ton;
    if (this._bodenKey !== key) {
      const t = new THREE.CanvasTexture(b.bild(b.wahl.art, b.wahl.ton, this._oak.image));
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this._oak.anisotropy; t.userData.shared = true;
      this._boden?.dispose(); this._boden = t; this._bodenKey = key;
    }
    const wie = b.ART[b.wahl.art];
    floor.material.map = floor.material.bumpMap = this._boden;
    floor.material.bumpScale = wie.bump; floor.material.roughness = wie.rauh; floor.material.envMapIntensity = wie.env;
    floor.material.color.set('#ffffff');
    floor.material.needsUpdate = true;
  }

  _buildRoom(m) {
    this._disposeGroup(this.room);
    const W = m.wall.width, H = m.wall.height, D = m.room.depth;
    this._plaster.repeat.set(W / 75, H / 75);
    this._fabric.repeat.set(1, 1);
    const add = (geo, material, name, x, y, z) => {
      const o = new THREE.Mesh(geo, material);
      o.position.set(x, y, z); o.name = name; o.receiveShadow = true;
      this.room.add(o);
      return o;
    };

    const outline = m.wall.outline, hAt = x => (outline ? Wall3D._topAt(outline, x) : H);           // a sloped ceiling (wall-shape.js)
    if (outline || m.wall.holes) add(Wall3D._shapeGeo(outline, W, H, 10, m.wall.holes), mat(m.wall.color, { roughness: 0.92, bumpMap: this._plaster, bumpScale: 2.4,
      aoMap: cornerTexture(W, H, [0.42, 0.42, 0.34, 0.3]) }), 'wall', 0, 0, -10);
    else add(new THREE.BoxGeometry(W, H, 10), mat(m.wall.color, { roughness: 0.92, bumpMap: this._plaster, bumpScale: 2.4,
      aoMap: cornerTexture(W, H, [0.42, 0.42, 0.34, 0.3]) }), 'wall', W / 2, H / 2, -5);

    // Side walls and ceiling are single-sided planes facing INTO the room:
    // from outside they are see-through, so they never block the camera
    // when it swings to the side.
    // Walls joined at corners (model.row): on such a side the real wall stands instead of the scenery.
    const row = m.row ? m.row.walls : null, me = row ? row.findIndex(w => w.open) : -1;
    const free = row ? Wall3D.scenery(m.row, D) : null;                      // which ends of the row get an invented wall
    const joined = sx => !!row && !(sx < 0 ? me === 0 && free.left : me === row.length - 1 && free.right);
    for (const sx of [-1, 1]) {
      if (joined(sx)) continue;
      // Seen from inside, the planned wall is on the right of the left wall.
      const ao = cornerTexture(D, H, sx < 0 ? [0, 0.42, 0.34, 0.3] : [0.42, 0, 0.34, 0.3]);
      const h = hAt(sx < 0 ? 0 : W);                                          // under a slope the side wall is as high as its end
      add(new THREE.PlaneGeometry(D, h), mat(m.wall.color, { roughness: 0.95, aoMap: ao }), 'side-wall', sx < 0 ? 0 : W, h / 2, D / 2)
        .rotation.y = -sx * Math.PI / 2;
    }
    // The flat ceiling over the part of the wall that is full height; the slope runs into the room as a roof.
    const flat = outline ? outline.filter(([, y]) => y >= H - 0.01).map(([x]) => x) : [0, W], fx0 = Math.min(...flat), fx1 = Math.max(...flat);
    add(new THREE.PlaneGeometry(Math.max(0.1, fx1 - fx0), D), mat('#ffffff', { roughness: 0.97, emissive: '#ffffff', emissiveIntensity: 0.22,
      aoMap: cornerTexture(W, D, [0.4, 0.4, 0, 0.4]) }), 'ceiling', (fx0 + fx1) / 2, H, D / 2).rotation.x = Math.PI / 2;
    if (outline) for (let i = 0; i + 1 < outline.length; i++) {
      const [xa, ya] = outline[i], [xb, yb] = outline[i + 1];
      if (Math.abs(ya - yb) < 0.01 || ya < 0.5 || yb < 0.5 || xa === xb) continue;          // only the sloped edges along the top
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([xa, ya, 0, xb, yb, 0, xb, yb, D, xa, ya, 0, xb, yb, D, xa, ya, D], 3));
      geo.computeVertexNormals();
      const roof = add(geo, mat('#ffffff', { roughness: 0.97, emissive: '#ffffff', emissiveIntensity: 0.18, side: THREE.DoubleSide }), 'roof', 0, 0, 0);
      roof.receiveShadow = true;
    }

    // The boards run along the planned wall; one tile is 320 cm long, 160 cm wide.
    const floorGeo = new THREE.PlaneGeometry(W, D), uv = floorGeo.attributes.uv, at = floorGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (at.getY(i) + D / 2) / 160, (at.getX(i) + W / 2) / 320);
    add(floorGeo, mat(m.room.floorColor, { roughness: 0.55, envMapIntensity: 0.8 }), 'floor', W / 2, 0, D / 2).rotation.x = -Math.PI / 2;
    this._dressFloor();

    const base = add(new THREE.BoxGeometry(W, 7, 1.4), mat('#f8f9fa', { roughness: 0.5 }), 'skirting', W / 2, 3.5, 0.7);
    base.castShadow = true;
    for (const sx of [-1, 1]) if (!joined(sx)) add(new THREE.BoxGeometry(1.4, 7, D), base.material, 'skirting', sx < 0 ? 0.7 : W - 0.7, 3.5, D / 2);

    // The window the light comes from, in the left wall.
    const pane = { w: 130, h: Math.min(140, H * 0.56), z: 215, y: H * 0.56 };
    const white = mat('#fbfbfa', { roughness: 0.45 }), win = new THREE.Group();
    win.name = 'side-window'; win.userData.inward = [1, 0];                     // [x, z] into the room, for renderOnce
    this.room.add(win);
    // A real wall stands there now, or none. The one invented wall between both ends keeps the window when it begins at the open wall and is long enough.
    const own = me === 0 && free && free.between;
    if (own && own.width >= pane.z + pane.w / 2 + 11) { win.rotation.y = Math.atan2(-own.dx, -own.dz); win.userData.inward = [-own.dz, own.dx]; }
    else if (joined(-1)) win.userData.hidden = true;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(pane.w, pane.h), new THREE.MeshBasicMaterial({ color: '#f4f8ff', toneMapped: false }));
    sky.rotation.y = Math.PI / 2; sky.position.set(0.3, pane.y, pane.z); win.add(sky);
    const strip = (w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), white); o.position.set(x, y, z); win.add(o); };
    for (const dz of [-1, 0, 1]) strip(5, pane.h + 7, dz ? 7 : 5, 2, pane.y, pane.z + dz * pane.w / 2);
    for (const dy of [-1, 0.12, 1]) strip(5, Math.abs(dy) === 1 ? 7 : 4, pane.w, 2, pane.y + dy * pane.h / 2, pane.z);
    strip(14, 3, pane.w + 16, 7, pane.y - pane.h / 2 - 5, pane.z);

    // A stair in front of the wall (stairs-ui.js): one block per step under the line of the step edges, as in the plan,
    // and the handrail along that line when there is one on this wall.
    if (m.staircase) { const st = this._buildStairs(m.staircase, m.wall.height); this.room.add(st); }

    if (row) this._buildRow(m, add, base.material, free);

    // Light from the upper left, about 55° off the wall's normal: a 2 cm deep
    // frame throws a shadow of a few centimetres down and to the right, which
    // is what makes it read as an object on the wall. The cone covers the wall
    // and the floor in front of it.
    const size = Math.hypot(W, H), far = size * 2.4;
    this.sun.target.position.set(W / 2, H * 0.45, 0);
    this.sun.position.set(W / 2 - far * 0.66, H * 0.45 + far * 0.48, far * 0.58);
    this.sun.angle = Math.atan(size * 0.85 / far);
    this.sun.shadow.camera.near = far * 0.4;
    this.sun.shadow.camera.far = far * 1.8;
    this.sun.shadow.needsUpdate = true;
  }

  /** A group whose x runs along a joined wall and whose z points into the room. */
  /** A wall of any outline ([x, y up] cm): flat, or as deep as `depth` behind its face; its texture spread over W × H as on a rectangle. */
  static _shapeGeo(outline, W, H, depth = 0, holes = null) {
    const shape = new THREE.Shape((outline || [[0, 0], [W, 0], [W, H], [0, H]]).map(([x, y]) => new THREE.Vector2(x, y)));
    for (const [x, y, w, h] of holes || []) shape.holes.push(new THREE.Path([new THREE.Vector2(x, y), new THREE.Vector2(x, y + h), new THREE.Vector2(x + w, y + h), new THREE.Vector2(x + w, y)]));      // a niche (W2)
    const geo = depth ? new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
    const at = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / W, at.getY(i) / H);
    return geo;
  }

  /** The height of an outline's top edge at x (cm, y up). */
  static _topAt(outline, x) {
    let best = 0;
    for (let i = 0; i + 1 < outline.length; i++) {
      const [xa, ya] = outline[i], [xb, yb] = outline[i + 1];
      if (ya < 0.5 && yb < 0.5) continue;                                     // the floor edge
      if (x >= Math.min(xa, xb) - 0.01 && x <= Math.max(xa, xb) + 0.01) best = Math.max(best, xa === xb ? Math.max(ya, yb) : ya + (yb - ya) * (x - xa) / (xb - xa));
    }
    return best;
  }

  _wallGroup(w) {
    const g = new THREE.Group();
    g.position.set(w.x, 0, w.z);
    g.rotation.y = Math.atan2(-w.dz, w.dx);
    return g;
  }

  /** Does the wall from (x, z) along (dx, dz), `long` cm, run through a wall of the row or lie in its plane? Touching at an end does not count (2 cm). */
  static _runsInto(p, long, w) {
    const px = w.x - p.x, pz = w.z - p.z, cross = p.dx * w.dz - p.dz * w.dx, E = 2;
    if (Math.abs(cross) < 0.02) {                                            // the same direction: in one plane, and over each other
      const from = px * p.dx + pz * p.dz, to = from + w.width * (p.dx * w.dx + p.dz * w.dz);
      return Math.abs(px * p.dz - pz * p.dx) < E && Math.min(long, Math.max(from, to)) - Math.max(0, Math.min(from, to)) > E;
    }
    const t = (px * w.dz - pz * w.dx) / cross, s = (px * p.dz - pz * p.dx) / cross;
    return t > E && t < long - E && s > E && s < w.width - E;
  }

  /**
   * The invented walls of an open row: { left, right, between }. As beside a single wall one stands at each free end, square to it. They must
   * never lie in a real wall or cut through one (NR-6: four walls that meet, two colours in one plane, stripes). So none where the ends meet
   * (`row.meets`), and where one of them would run into the row, or both into one plane (three walls of a rectangle), a single one from the
   * last wall's end to the first wall's start; none when that one does not fit either: the real walls are the room then.
   */
  static scenery(row, D) {
    const none = { left: false, right: false, between: null }, ws = row.walls, a = ws[0], b = ws[ws.length - 1];
    if (row.closed || row.meets) return none;
    const ex = b.x + b.dx * b.width, ez = b.z + b.dz * b.width;               // where the row ends; into the room from a wall is (−dz, dx)
    const left = { x: a.x, z: a.z, dx: -a.dz, dz: a.dx }, right = { x: ex, z: ez, dx: -b.dz, dz: b.dx };
    const hits = (p, long) => ws.some(w => Wall3D._runsInto(p, long, w));
    const facing = left.dx * right.dx + left.dz * right.dz < -0.98 && Wall3D._runsInto(left, D, { ...right, width: D });      // towards each other in one plane, or nearly
    if (!facing && !hits(left, D) && !hits(right, D)) return { left: true, right: true, between: null };
    const wx = a.x - ex, wz = a.z - ez, width = Math.hypot(wx, wz), between = { x: ex, z: ez, dx: wx / width, dz: wz / width, width };
    const inside = -(wx * left.dx + wz * left.dz) > -0.02 * width && wx * right.dx + wz * right.dz > -0.02 * width;      // on the room's side of both walls
    return inside && !hits(between, width) ? { ...none, between } : none;
  }

  /**
   * The other walls of the row, the scenery walls at its two free ends (`free`, see `scenery`), and a
   * floor and ceiling under all of it (the single wall's are W wide only).
   */
  _buildRow(m, add, skirt, free) {
    const row = m.row.walls, D = m.room.depth, H = m.wall.height;
    for (const w of row) {
      if (w.open) continue;
      const g = this._wallGroup(w);
      g.name = 'neighbour'; g.userData.wallId = w.wallId;
      // A plane facing into the room, like the scenery walls: from behind it is see-through and never blocks the camera.
      const shaped = w.outline || w.holes;
      const wall = new THREE.Mesh(shaped ? Wall3D._shapeGeo(w.outline, w.width, w.height, 0, w.holes) : new THREE.PlaneGeometry(w.width, w.height), mat(w.color || m.wall.color, { roughness: 0.92, bumpMap: this._plaster, bumpScale: 2.4 }));
      if (shaped) wall.position.set(0, 0, 0); else wall.position.set(w.width / 2, w.height / 2, 0);
      wall.receiveShadow = true; wall.name = 'neighbour-wall';
      const base = new THREE.Mesh(new THREE.BoxGeometry(w.width, 7, 1.4), skirt);
      base.position.set(w.width / 2, 3.5, 0.7); base.castShadow = true; base.name = 'skirting';
      g.add(wall, base);
      if (w.staircase) g.add(this._buildStairs(w.staircase, w.height));                    // a stair at a neighbour wall (stairs-ui.js)
      this.room.add(g);
    }
    // One ceiling, as high as the highest wall (DW-4); above a lower wall and above the slope of a neighbour it comes down to the wall's edge (DW-5).
    const over = Math.max(H, ...row.map(w => w.height));
    const above = (g, edge, width) => {
      const pts = [...edge, [width, over], [0, over]], shape = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; });
      if (shape.length < 3) return null;
      const fill = new THREE.Mesh(Wall3D._shapeGeo(shape, width, over), mat('#ffffff', { roughness: 0.97, emissive: '#ffffff', emissiveIntensity: 0.18 }));
      fill.name = 'above-wall';
      g.add(fill);
      return fill;
    };
    for (const w of row) {
      const line = w.open ? null : w.outline, tops = line ? line.filter(([, y]) => y >= 0.5).sort((a, b) => a[0] - b[0]) : null;
      if (w.height >= over - 0.01 && !line) continue;
      const g = this._wallGroup(w);
      above(g, tops || [[0, w.height], [w.width, w.height]], w.width);
      this.room.add(g);
    }
    // Where the row ends the room goes on, as beside a single wall.
    const endH = (w, sx) => { const line = w.open ? m.wall.outline : w.outline; return line ? Wall3D._topAt(line, sx < 0 ? 0 : w.width) : w.height; };      // under a slope as high as the wall's end
    for (const [w, sx] of [[row[0], -1], [row[row.length - 1], 1]]) {
      if (!(sx < 0 ? free.left : free.right)) continue;
      const h = w.open ? H : endH(w, sx), g = this._wallGroup(w);              // the open wall's own side stands already, and its slope has a roof
      if (h < over - 0.01) { const f = above(g, [[0, h], [D, h]], D); f.rotation.y = -sx * Math.PI / 2; f.position.set(sx < 0 ? 0 : w.width, 0, sx < 0 ? D : 0); this.room.add(g); }
      if (w.open) continue;
      const side = new THREE.Mesh(new THREE.PlaneGeometry(D, h), mat(w.color || m.wall.color, { roughness: 0.95 }));
      side.position.set(sx < 0 ? 0 : w.width, h / 2, D / 2); side.rotation.y = -sx * Math.PI / 2; side.receiveShadow = true; side.name = 'side-wall';
      g.add(side);
      this.room.add(g);
    }
    if (free.between) {                                                       // from the end of the row back to its start, in the colour of the first wall from wherever one looks
      const n = free.between, first = row[0], h0 = endH(row[row.length - 1], 1), h1 = endH(first, -1), top = Math.max(h0, h1), g = this._wallGroup(n);
      const side = new THREE.Mesh(Wall3D._shapeGeo([[0, 0], [n.width, 0], [n.width, h1], [0, h0]], n.width, top), mat(first.color || m.wall.color, { roughness: 0.95, aoMap: cornerTexture(n.width, top, [0.42, 0.42, 0.34, 0.3]) }));
      side.receiveShadow = true; side.name = 'side-wall';
      const base = new THREE.Mesh(new THREE.BoxGeometry(n.width, 7, 1.4), skirt);
      base.position.set(n.width / 2, 3.5, 0.7); base.castShadow = true; base.name = 'skirting';
      g.add(side, base);
      if (Math.min(h0, h1) < over - 0.01) above(g, [[0, h0], [n.width, h1]], n.width);
      this.room.add(g);
    }
    // One floor and one ceiling under everything; the boards keep running the same way.
    const pts = row.flatMap(w => [[w.x, w.z], [w.x + w.dx * w.width, w.z + w.dz * w.width]]);
    const x0 = Math.min(...pts.map(p => p[0])) - D, x1 = Math.max(...pts.map(p => p[0])) + D, z0 = Math.min(...pts.map(p => p[1])) - D, z1 = Math.max(...pts.map(p => p[1])) + D;
    const old = this.room.getObjectByName('floor'), geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = geo.attributes.uv, at = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (at.getY(i) - (z0 + z1) / 2 + D / 2) / 160, (at.getX(i) + (x0 + x1) / 2) / 320);
    old.geometry.dispose(); old.geometry = geo; old.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const top = this.room.getObjectByName('ceiling');
    top.geometry.dispose(); top.geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0); top.position.set((x0 + x1) / 2, over, (z0 + z1) / 2);
    top.material.aoMap = null; top.material.needsUpdate = true;
  }

  /** A picture behind glass: the print itself is matt, the clear coat on top reflects the room. */
  _glazed(map) {
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.7, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 });
  }

  /** Soft halo on the wall behind a frame (see contactShadowTexture). */
  _contactShadow(f, round) {
    const tex = this._shadowTex[round ? 'round' : 'rect'];
    tex.userData.shared = true;
    const k = 1 + 2 * CONTACT_PAD;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(f.width * k, f.height * k),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false }));
    // Light comes from the upper left: the halo sits a little down and right.
    m.position.set(0.9, -1.4, -FRAME_Z_GAP + 0.06);
    m.renderOrder = 1;
    m.name = 'contact-shadow';
    return m;
  }

  /** The same halo under a piece of furniture that stands on the floor, and on the wall behind it. */
  _groundFurniture(g, w, h, d) {
    const tex = this._shadowTex.rect, k = 1 + 2 * CONTACT_PAD;
    tex.userData.shared = true;
    const quad = (qw, qh, opacity) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(qw * k, qh * k),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false }));
      o.renderOrder = 1; o.name = 'contact-shadow';
      g.add(o);
      return o;
    };
    const onFloor = quad(w, d, 0.5);
    onFloor.rotation.x = -Math.PI / 2; onFloor.position.set(2, 0.12, d / 2 + 1);
    quad(w, h, 0.3).position.set(3, h / 2 - 2, 0.1);
  }

  _imageMaterial(frame, w, h) {
    if (frame.imageUrl) {
      const key = photoKey(frame);
      let tex = this._textures.get(key);
      if (!tex) {
        tex = this._loader.load(frame.imageUrl, t => { coverTexture(t, t.userData.w, t.userData.h); t.userData.there = true; this.invalidate(); }, undefined, () => { tex.userData.there = true; });
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this._textures.set(key, tex);
      }
      tex.userData.w = w; tex.userData.h = h; tex.userData.crop = frame.crop || null;
      coverTexture(tex, w, h);
      return this._glazed(tex);
    }
    return this._glazed(placeholderTexture(frame, w, h));
  }

  _buildFrame(f, H) {
    const g = new THREE.Group();
    g.name = 'frame:' + f.id;
    const cx = f.x + f.width / 2, cy = H - (f.y + f.height / 2);
    g.position.set(cx, cy, FRAME_Z_GAP - (f.back || 0) + (f.lift || 0));        // in a niche: on its back wall; over another picture: in front of it
    const depth = f.depth, bar = Math.min(f.profile, f.width / 4, f.height / 4);
    const profileMat = mat(f.profileColor, { roughness: 0.36, metalness: 0.05 });
    const shadow = o => { o.castShadow = true; o.receiveShadow = true; return o; };
    if (f.ledgeDepth) {
      // Stands on a picture ledge: foot forward on the board, top against the wall.
      const foot = Math.max(0, Math.min(f.ledgeDepth - depth - 2, f.height * 0.12)), a = Math.asin(foot / f.height);
      g.rotation.x = -a;
      g.position.y -= f.height / 2 * (1 - Math.cos(a));
      g.position.z += foot / 2;
    }
    g.add(this._contactShadow(f, f.shape === 'circle' || f.shape === 'oval'));

    if (f.shape === 'circle' || f.shape === 'oval') {
      // Disc body, a slightly smaller picture disc on its face.
      const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, depth, 64), profileMat));
      body.rotation.x = Math.PI / 2;
      body.scale.set(f.width, 1, f.height);
      body.position.z = depth / 2;
      const iw = f.width - 2 * bar, ih = f.height - 2 * bar;
      const pic = new THREE.Mesh(new THREE.CircleGeometry(0.5, 64), this._imageMaterial(f, iw, ih));
      pic.scale.set(iw, ih, 1);
      pic.position.z = depth + 0.05;
      g.add(body, pic);
      return g;
    }

    // A poster is paper on the wall, a canvas goes around its stretcher: the picture up to the edge.
    if (f.bare) {
      const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(f.width, f.height, depth), mat(f.bare === 'canvas' ? '#ece7dc' : '#ffffff', { roughness: 0.95 })));
      body.position.z = depth / 2;
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(f.width, f.height), this._imageMaterial(f, f.width, f.height));
      pic.position.z = depth + 0.05; pic.receiveShadow = true; pic.name = 'picture';
      g.add(body, pic);
      return g;
    }

    // Four mitred-looking bars (top / bottom full width, sides between).
    const bars = [
      [f.width, bar, 0, f.height / 2 - bar / 2],
      [f.width, bar, 0, -f.height / 2 + bar / 2],
      [bar, f.height - 2 * bar, -f.width / 2 + bar / 2, 0],
      [bar, f.height - 2 * bar, f.width / 2 - bar / 2, 0],
    ];
    for (const [bw, bh, bx, by] of bars) {
      const b = shadow(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, depth), profileMat));
      b.position.set(bx, by, depth / 2);
      g.add(b);
    }
    const innerW = f.width - 2 * bar, innerH = f.height - 2 * bar;
    const back = shadow(new THREE.Mesh(new THREE.BoxGeometry(innerW, innerH, depth * 0.35), mat('#d9d4c8')));
    back.position.z = depth * 0.175;
    g.add(back);

    // Passepartout when the frame type's picture opening is smaller than the frame.
    let picW = innerW, picH = innerH;
    const face = depth * 0.45;
    if (f.imageWidth && f.imageHeight && f.imageWidth < innerW - 0.2 && f.imageHeight < innerH - 0.2) {
      picW = f.imageWidth; picH = f.imageHeight;
      const matBoard = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), mat(f.matColor || '#f6f3ec', { roughness: 0.95 }));
      matBoard.position.z = face;
      matBoard.receiveShadow = true;
      matBoard.name = 'passepartout';
      g.add(matBoard);
    }
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(picW, picH), this._imageMaterial(f, picW, picH));
    pic.position.z = face + 0.03;
    pic.receiveShadow = true;
    pic.name = 'picture';
    g.add(pic);
    return g;
  }

  _buildZone(z, H) {
    const cx = z.x + z.width / 2, cy = H - (z.y + z.height / 2);
    const g = new THREE.Group();
    g.name = 'zone:' + z.kind;
    g.position.set(cx, cy, 0);
    const box = (w, h, d, material, x = 0, y = 0, zz = d / 2) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      m.position.set(x, y, zz); m.castShadow = true; m.receiveShadow = true;
      g.add(m); return m;
    };
    if (z.kind === 'furniture') {
      return this._buildFurniture(z, H);
    } else if (z.kind === 'window') {
      const look = z.look || { design: 'glatt', sashes: 2, colorHex: '#ffffff' }, n = look.sashes;
      const pane = new THREE.MeshStandardMaterial(look.glass === 'matt' ? { color: '#f0f3f2', roughness: 0.75, emissive: '#e6ecea', emissiveIntensity: 0.5 }
        : { color: '#cfe8f7', roughness: 0.08, metalness: 0.1, emissive: '#bcdcf0', emissiveIntensity: 0.55 });
      const fr = Math.min(5, z.width / 6, z.height / 6), white = mat(look.colorHex === '#ffffff' ? '#fbfbfb' : look.colorHex, { roughness: 0.4 });
      if (look.design === 'bogen') {
        // One frame with a round top: outline minus opening.
        const r = WandFurniture.archOf(z.width, z.height), path = (P, i) => { const w2 = z.width / 2 - i, b = -z.height / 2 + i, y = z.height / 2 - r, p = new P();
          p.moveTo(w2, b); p.lineTo(w2, y); p.absellipse(0, y, w2, r - i, 0, Math.PI, false); p.lineTo(-w2, b); p.closePath(); return p; };
        const outline = path(THREE.Shape, 0); outline.holes.push(path(THREE.Path, fr));
        const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 6, bevelEnabled: false, curveSegments: 32 }), white);
        frame.position.z = -3; frame.castShadow = frame.receiveShadow = true; frame.name = 'arch'; g.add(frame);
        const g2 = new THREE.Mesh(new THREE.ShapeGeometry(path(THREE.Shape, fr / 2), 32), pane); g2.position.z = 1.2; g.add(g2);
        const inner = z.width - 2 * fr, y = z.height / 2 - r;
        for (let i = 1; i < n; i++) { const x = -inner / 2 + inner / n * i, top = y + (r - fr / 2) * Math.sqrt(Math.max(0, 1 - (x / (z.width / 2 - fr / 2)) ** 2)); box(fr * 0.7, top + z.height / 2, 5, white, x, (top - z.height / 2) / 2).name = 'mullion'; }
        box(inner, fr * 0.6, 5, white, 0, y).name = 'bar';
        return g;
      }
      box(z.width, fr, 6, white, 0, z.height / 2 - fr / 2);
      box(z.width, fr, 6, white, 0, -z.height / 2 + fr / 2);
      box(fr, z.height, 6, white, -z.width / 2 + fr / 2, 0);
      box(fr, z.height, 6, white, z.width / 2 - fr / 2, 0);
      const inner = z.width - 2 * fr, pw = inner / n, ih = z.height - 2 * fr;
      const low = look.design === 'oberlicht' ? z.height - fr - ih * 0.27 : z.height;                  // the sashes end below the top light
      for (let i = 1; i < n; i++) box(fr * 0.7, low, 5, white, -inner / 2 + pw * i, (low - z.height) / 2).name = 'mullion';
      if (low < z.height) box(inner, fr * 0.7, 5, white, 0, low - z.height / 2).name = 'transom';
      if (look.design === 'sprossen') {
        const q = WandFurniture.barsOf(pw, ih);
        for (let i = 0; i < n; i++) for (let k = 1; k <= q.v; k++) box(1.8, ih, 3.4, white, -inner / 2 + pw * (i + k / (q.v + 1)), 0).name = 'bar';
        for (let k = 1; k <= q.h; k++) box(inner, 1.8, 3.4, white, 0, -ih / 2 + ih * k / (q.h + 1)).name = 'bar';
      }
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(z.width - fr, z.height - fr), pane);
      glass.position.z = 1.2;
      g.add(glass);
    } else if (z.kind === 'door') {
      const look = z.look || { design: 'kassette', sashes: 1, hinge: 'left', colorHex: '#efe9de' }, n = look.sashes, plain = look.colorHex === '#efe9de';
      const fr = Math.min(6, z.width / 6), white = mat(plain ? '#f4f4f2' : look.colorHex, { roughness: 0.45 });
      box(z.width, fr, 5, white, 0, z.height / 2 - fr / 2);
      box(fr, z.height, 5, white, -z.width / 2 + fr / 2, 0);
      box(fr, z.height, 5, white, z.width / 2 - fr / 2, 0);
      const leaf = mat(plain ? '#e7e2d8' : look.colorHex, { roughness: 0.5 }), pw = (z.width - 2 * fr) / n, lh = z.height - fr;
      const steel = mat('#9a9a9a', { roughness: 0.3, metalness: 0.8 });
      const glass = look.glass === 'matt' ? mat('#f0f3f2', { roughness: 0.75, emissive: '#e6ecea', emissiveIntensity: 0.35 }) : mat('#cfe8f7', { roughness: 0.08, metalness: 0.1, emissive: '#bcdcf0', emissiveIntensity: 0.35 });
      const panel = mat(new THREE.Color(plain ? '#e7e2d8' : look.colorHex).offsetHSL(0, 0, new THREE.Color(look.colorHex).getHSL({}).l > 0.35 ? -0.05 : 0.04), { roughness: 0.5 });
      for (let i = 0; i < n; i++) {
        const cx = -z.width / 2 + fr + pw * (i + 0.5), inset = pw * 0.15, right = n === 2 ? i === 1 : look.hinge === 'right';
        if (look.design === 'schiebe') {
          const e = Math.min(7.5, pw * 0.14), zz = i % 2 ? 0 : 1.6;
          box(pw - 0.4, lh, 3, leaf, cx, -fr / 2, zz); box(pw - 2 * e, lh - 2 * e, 3.4, glass, cx, -fr / 2, zz).name = 'pane';
          if (!i) box(1.8, Math.min(40, lh * 0.2), 5, steel, cx - pw / 2 + e / 2, -z.height / 2 + Math.min(105, z.height * 0.5), 4).name = 'handle';
          continue;
        }
        box(pw - (n > 1 ? 0.4 : 0), lh, 3, leaf, cx, -fr / 2);
        if (look.design === 'balkon') {
          const k = inset * 0.7;
          box(pw - 2 * k, lh * 0.7, 3.4, glass, cx, lh / 2 - fr / 2 - k - lh * 0.35).name = 'pane';
          box(pw - 2 * k, lh * 0.3 - 3 * k, 3.8, panel, cx, -lh / 2 - fr / 2 + k + (lh * 0.3 - 3 * k) / 2).name = 'panel';
        }
        if (look.design === 'kassette') for (const [y, ph] of [[lh / 2 - fr / 2 - inset - lh * 0.21, lh * 0.42], [-lh / 2 - fr / 2 + inset + (lh * 0.58 - inset * 2.8) / 2, lh * 0.58 - inset * 2.8]])
          box(pw - 2 * inset, ph, 3.8, panel, cx, y).name = 'panel';
        if (look.design === 'glas') box(pw - 2 * inset, lh - inset * 2.6, 3.4, glass, cx, -fr / 2 + inset * 0.3).name = 'pane';
        box(2.2, 2.2, 6, steel, cx + (right ? -1 : 1) * (pw / 2 - 7), -z.height / 2 + Math.min(105, z.height * 0.5), 5).name = 'handle';
      }
    } else if (z.kind === 'niche') {
      // The recess (W2): its back and four sides, behind the opening the wall leaves (_shapeGeo holes).
      const w = z.width, h = z.height, d = z.depth, inner = mat('#e7e2d7', { roughness: 0.95, side: THREE.DoubleSide });
      const face = (gw, gh, x, y, zz, rx, ry, name) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), inner); o.position.set(x, y, zz); o.rotation.set(rx, ry, 0); o.receiveShadow = true; o.name = name; g.add(o); };
      face(w, h, 0, 0, -d, 0, 0, 'niche-back');
      face(w, d, 0, h / 2, -d / 2, Math.PI / 2, 0, 'niche-side');
      face(w, d, 0, -h / 2, -d / 2, -Math.PI / 2, 0, 'niche-side');
      face(d, h, -w / 2, 0, -d / 2, 0, Math.PI / 2, 'niche-side');
      face(d, h, w / 2, 0, -d / 2, 0, -Math.PI / 2, 'niche-side');
    } else if (z.kind === 'outlet' || z.kind === 'switch') {
      const w = z.width, h = z.height, r = Math.min(w, h), across = Math.max(1, Math.round(w / r)), part = w / across;
      box(w, h, 0.9, mat('#fdfdfd', { roughness: 0.35 }));
      for (let i = 0; i < across; i++) {
        const x = -w / 2 + part * (i + 0.5);
        if (z.kind === 'switch') { box(part - r * 0.26, h - r * 0.26, 0.7, mat('#f4f2ec', { roughness: 0.3 }), x, 0, 1.1).rotation.x = 0.06; continue; }
        const well = new THREE.Mesh(new THREE.CircleGeometry(r * 0.33, 32), mat('#d9d5cc', { roughness: 0.6 }));
        well.position.set(x, 0, 0.95); g.add(well);
        for (const s of [-1, 1]) { const pin = new THREE.Mesh(new THREE.CircleGeometry(r * 0.05, 16), mat('#4a463f')); pin.position.set(x + s * r * 0.13, 0, 1); g.add(pin); }
      }
    } else {
      return null;   // "Nicht bohren" and free areas are planning aids, not objects
    }
    return g;
  }

  /**
   * A piece of furniture as a parametric stand-in built from boxes and
   * cylinders. It follows the zone's width and height and the furniture's
   * depth exactly — change a number and the model follows. Local frame of
   * the group: x across (0 = middle), y up from the furniture's underside,
   * z into the room from the wall.
   */
  _buildFurniture(z, H) {
    const g = new THREE.Group();
    g.name = 'zone:furniture';
    g.userData.model = z.model || 'plain';
    const w = z.width, h = z.height, d = z.depth;
    g.position.set(z.x + w / 2, H - (z.y + h), 0);
    const P = z.params || {};
    const base = new THREE.Color(z.color || '#b08a63');
    const body = mat(base, { roughness: 0.55 });
    const light = base.getHSL({}).l > 0.5;
    const accent = mat(base.clone().offsetHSL(0, 0, light ? -0.07 : 0.06), { roughness: 0.5 });
    const gap = mat(base.clone().offsetHSL(0, -0.05, light ? -0.42 : -0.12), { roughness: 0.8 });
    const metal = mat('#8d9096', { roughness: 0.35, metalness: 0.7 });
    const box = (bw, bh, bd, material, x, y, zz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.1, bw), Math.max(0.1, bh), Math.max(0.1, bd)), material);
      m.position.set(x, y, zz); m.castShadow = true; m.receiveShadow = true;
      g.add(m); return m;
    };
    const cyl = (r, ch, material, x, y, zz) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ch, 40), material);
      m.position.set(x, y, zz); m.castShadow = true; m.receiveShadow = true;
      g.add(m); return m;
    };
    const legs4 = (lh, inset, size, material, depthFrom = 0, depthTo = d) => {
      for (const sx of [-1, 1]) for (const zz of [depthFrom + inset, depthTo - inset]) {
        box(size, lh, size, material, sx * (w / 2 - inset), lh / 2, zz);
      }
    };
    // Cabinet: carcass on optional legs, a top, fronts divided by shadow gaps.
    const cabinet = (opts) => {
      const leg = Math.min(P.legHeightCm ?? opts.leg ?? 0, h * 0.5);
      const top = 2.2, bh = h - leg - top;
      const open = WandFurniture.openColumn(P, opts.cols), ow = w / Math.max(1, opts.cols);
      if (open < 0) box(w, bh, d, body, 0, leg + bh / 2, d / 2);
      else {
        // Closed blocks left and right of an open compartment with one board.
        const x0 = -w / 2 + ow * open, x1 = x0 + ow, y = leg + bh / 2;
        const left = Math.max(1.8, ow * open), right = Math.max(1.8, w / 2 - x1);
        box(left, bh, d, body, -w / 2 + left / 2, y, d / 2); box(right, bh, d, body, w / 2 - right / 2, y, d / 2);
        box(w, 1.8, d - 0.2, body, 0, leg + 0.9, (d - 0.2) / 2); box(w, bh, 1, accent, 0, y, 0.5);
        box(ow, 1.6, d - 2, body, (x0 + x1) / 2, y, (d - 2) / 2).name = 'compartment';
      }
      box(w + (opts.overhang ?? 1.6), top, d + (opts.overhang ?? 1.6) / 2, accent, 0, h - top / 2, (d + (opts.overhang ?? 1.6) / 2) / 2);
      if (leg > 0.5) legs4(leg, 5, 3.2, gap); else box(w - 2, 1.2, d - 3, gap, 0, 0.6, d / 2);
      const cols = Math.max(1, opts.cols), rows = Math.max(1, opts.rows);
      if (P.design === 'lamellen') {
        const n = Math.min(90, Math.round(w / 4));
        for (let i = 0; i < n; i++) box(w / n * 0.62, bh - 1.2, 0.8, body, -w / 2 + w / n * (i + 0.5), leg + bh / 2, d + 0.4).name = 'slat';
        opts.handles = null;
      }
      for (let i = 1; i < cols; i++) if (P.design !== 'lamellen') box(0.5, bh - 1.5, 0.5, gap, -w / 2 + (w / cols) * i, leg + bh / 2, d + 0.05);
      for (let r = 1; r < rows; r++) box(w - 1.5, 0.5, 0.5, gap, 0, leg + (bh / rows) * r, d + 0.05);
      if (opts.handles) {
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
          if (c === open) continue;
          const hx = -w / 2 + (w / cols) * (c + 0.5), hy = leg + (bh / rows) * (r + 0.5);
          if (opts.handles === 'bar') box(Math.min(14, w / cols * 0.3), 0.9, 1.4, metal, hx, hy + (bh / rows) * 0.28, d + 0.8);
          else cyl(1.1, 1.6, metal, hx + (cols > 1 ? (c < cols / 2 ? 1 : -1) * (w / cols) * 0.36 : 0), hy, d + 0.8).rotation.x = Math.PI / 2;
        }
      }
    };
    const table = () => {
      const top = Math.min(4, h * 0.08);
      if (P.round) {
        const r = Math.min(w, d) / 2;
        cyl(r, top, accent, 0, h - top / 2, d / 2).scale.set(w / (2 * r), 1, d / (2 * r));
        cyl(Math.max(3, r * 0.09), h - top, body, 0, (h - top) / 2, d / 2);
        cyl(r * 0.45, 2.5, body, 0, 1.25, d / 2);
      } else {
        box(w, top, d, accent, 0, h - top / 2, d / 2);
        box(w - 12, 6, d - 12, body, 0, h - top - 3, d / 2);            // apron
        legs4(h - top, 5, 4.5, body);
      }
    };

    const soft = (bw, bh, bd, radius, material, x, y, zz) => {
      const m = new THREE.Mesh(softBoxGeometry(bw, bh, bd, radius), material);
      m.position.set(x, y, zz); m.castShadow = true; m.receiveShadow = true;
      g.add(m); return m;
    };
    if (z.y + h >= H - 1) this._groundFurniture(g, w, h, d);

    const model = z.model || 'plain';
    if (model === 'kommode') {
      const n = Math.max(1, P.drawers || 4);
      const cols = (n > 4 && w >= 120) ? 2 : 1;
      cabinet({ cols, rows: Math.max(1, Math.round(n / cols)), handles: { knopf: 'knob', grifflos: null }[P.design] === undefined ? 'bar' : P.design === 'knopf' ? 'knob' : null, leg: 0 });
    } else if (model === 'tv-bank') {
      cabinet({ cols: Math.max(1, P.doors || Math.round(w / 60)), rows: 1, handles: null, leg: 0, overhang: 0 });
    } else if (model === 'esstisch' || model === 'schreibtisch' || model === 'beistelltisch') {
      table();
    } else if (model === 'stuhl') {
      const sh = Math.min(P.seatHeightCm || 45, h * 0.7), seatT = 3.5;
      box(w, seatT, d, accent, 0, sh - seatT / 2, d / 2);
      legs4(sh - seatT, 3, 3, body);
      box(w, h - sh, 2.6, body, 0, sh + (h - sh) / 2, 2.2);              // backrest, towards the wall
    } else if (model === 'sessel' || model === 'sofa') {
      const { sh, leg, arm, armUp, r, legW } = WandFurniture.sofaShape(model, P, w, h), back = Math.min(22, d * 0.3);
      const cloth = c => mat(c, { roughness: 1, bumpMap: this._fabric, bumpScale: 1.2 });
      const fabric = cloth(base), dark = cloth(base.clone().offsetHSL(0, 0, -0.04));
      const armH = Math.min(h, sh + armUp) - leg, inner = w - 2 * arm;
      // Base between the armrests and a hair behind their front: two boxes
      // sharing a face would flicker (z-fighting).
      soft(inner + 2, sh - leg - 11, d - 2.5, 2, dark, 0, leg + (sh - leg - 11) / 2, (d - 2.5) / 2);
      soft(inner + 2, h - leg, back * 0.62, 5, fabric, 0, leg + (h - leg) / 2, back * 0.31);      // exactly as tall as the zone
      for (const sx of [-1, 1]) soft(arm, armH, d, Math.min(r, arm * 0.4), fabric, sx * (w / 2 - arm / 2), leg + armH / 2, d / 2);
      const seats = Math.max(1, model === 'sofa' ? (P.seats || 3) : 1), sw = inner / seats;
      for (let i = 0; i < seats; i++) {
        const x = -w / 2 + arm + sw * (i + 0.5), from = back * 0.55;
        soft(sw - 0.6, 13, d - from - 0.5, 4.5, fabric, x, sh - 6.5, from + (d - from - 0.5) / 2);
        // Loose back cushion, leaning a little and staying below the backrest.
        const ch = h - sh;
        soft(sw - 1.4, ch, back * 0.62, 6, fabric, x, sh - 1 + ch / 2, back * 0.86).rotation.x = -0.1;
      }
      if (leg > 0.5) legs4(leg, 6, legW, mat('#3a322b', { roughness: 0.6 }));
    } else if (model === 'tv') {
      // A bracket at the wall, the thin set in front of it, the dark glass.
      const thick = Math.min(4, d * 0.6), e = Math.min(1, w / 20, h / 20);
      box(Math.min(40, w * 0.5), Math.min(30, h * 0.5), d - thick, metal, 0, h / 2, (d - thick) / 2).name = 'bracket';
      box(w, h, thick - 0.1, body, 0, h / 2, d - 0.1 - (thick - 0.1) / 2);
      box(w - 2 * e, h - 2.2 * e, 0.1, mat(base.clone().offsetHSL(0, 0, 0.02), { roughness: 0.18, metalness: 0.1 }), 0, h / 2 + 0.1 * e, d - 0.05).name = 'screen';
    } else if (model === 'wandregal') {
      const b = WandFurniture.boardsOf(P, h);
      for (let i = 0; i < b.n; i++) {
        const s = WandFurniture.boardSpan(P, i, w);
        box(s.w, b.t, d, body, s.x + s.w / 2 - w / 2, b.t / 2 + b.step * i, d / 2).name = 'board';
      }
    } else if (model === 'bilderleiste') {
      const t = Math.min(1.6, h * 0.4);
      box(w, t, d, body, 0, h - t / 2, d / 2).name = 'board';
      box(w, h - t, 1.4, body, 0, (h - t) / 2, d - 0.7);                 // front edge
      box(w, h - t, 1.4, body, 0, (h - t) / 2, 0.7);                     // against the wall
    } else if (model === 'regal') {
      const t = 2, cols = Math.max(1, P.cols || 1), rows = Math.max(1, P.rows || 5);
      if (P.design !== 'offen') box(w, h, 0.8, accent, 0, h / 2, 0.4);                    // back panel
      for (let i = 0; i <= cols; i++) box(t, h, d, body, -w / 2 + t / 2 + ((w - t) / cols) * i, h / 2, d / 2);
      for (let r = 0; r <= rows; r++) box(w, t, d, body, 0, t / 2 + ((h - t) / rows) * r, d / 2);
    } else if (model === 'bett') {
      const hb = Math.min(P.headboardHeightCm || h, h), frameH = Math.min(30, hb * 0.35), mattress = 20;
      const linen = mat('#f4f2ee', { roughness: 0.97 });
      box(w, hb, 5, body, 0, hb / 2, 2.5);                                                // headboard at the wall
      box(w, frameH, d - 5, body, 0, frameH / 2 + 4, 5 + (d - 5) / 2);
      soft(w - 6, mattress, d - 10, 5, linen, 0, frameH + 4 + mattress / 2, 5 + (d - 5) / 2);
      for (const sx of [-1, 1]) soft(w * 0.36, 11, 38, 5, linen, sx * w * 0.23, frameH + 4 + mattress + 4, 30);
      legs4(4, 4, 5, gap, 5, d);
    } else if (model === 'sideboard') {
      cabinet({ cols: Math.max(1, P.doors || Math.round(w / 55)), rows: 1, handles: 'knob', leg: 10 });
    } else if (model === 'spiegel') {
      const glass = mat('#d6e2e7', { roughness: 0.12, metalness: 0.25, emissive: '#cfdde3', emissiveIntensity: 0.35 }), f = Math.min(3, w / 10, h / 10);      // a mirror with nothing to reflect: light glass
      if (P.round) {
        const r = Math.min(w, h) / 2, frame = cyl(r, d, body, 0, h / 2, d / 2); frame.rotation.x = Math.PI / 2; frame.scale.set(w / (2 * r), 1, h / (2 * r));
        const pane = cyl(r - f, 0.4, glass, 0, h / 2, d + 0.2); pane.rotation.x = Math.PI / 2; pane.scale.set((w / 2 - f) / (r - f), 1, (h / 2 - f) / (r - f)); pane.name = 'glass';
      } else { box(w, h, d, body, 0, h / 2, d / 2); box(w - 2 * f, h - 2 * f, 0.4, glass, 0, h / 2, d + 0.2).name = 'glass'; }
      box(Math.min(20, w * 0.4), 0.6, 0.6, metal, 0, h * 0.8, 0.3).name = 'hanger';                     // behind it, on the wall
    } else if (model === 'lavabo') {
      const basin = mat('#f6f6f4', { roughness: 0.25 }), b = h * 0.6;                                 // the basin below, the tap above it
      box(w, b, d, basin, 0, b / 2, d / 2);
      box(w - 8, 1, d - 10, mat('#e4e6e8', { roughness: 0.3 }), 0, b - 0.4, d / 2 + 1).name = 'bowl';
      cyl(1.2, h - b - 1.6, metal, 0, b + (h - b - 1.6) / 2, 6);
      box(1.6, 1.6, 9, metal, 0, h - 0.8, 10).name = 'tap';
    } else if (model === 'heizkoerper') {
      const fins = Math.max(4, Math.round(w / 6));
      for (let i = 0; i < fins; i++) box(w / fins - 1, h, d - 3, body, -w / 2 + w / fins * (i + 0.5), h / 2, (d - 3) / 2 + 3).name = 'fin';
      box(w, 3, d - 3, body, 0, h - 1.5, (d - 3) / 2 + 3); box(w, 3, d - 3, body, 0, 1.5, (d - 3) / 2 + 3);
      box(4, 4, 4, metal, w / 2 - 4, 4, d - 2).name = 'valve';
      for (const sx of [-1, 1]) box(4, 4, 3, metal, sx * (w / 2 - 10), h - 8, 1.5).name = 'bracket';          // it hangs on two brackets                                         // inside the zone, like everything
    } else if (model === 'cheminee') {
      const t = Math.min(12, h * 0.12), side = Math.min(18, w * 0.18), dark = mat('#2a2522', { roughness: 0.9 });
      box(w + 2, t, d + 2, accent, 0, h - t / 2, (d + 2) / 2);
      box(side, h - t, d, body, -w / 2 + side / 2, (h - t) / 2, d / 2); box(side, h - t, d, body, w / 2 - side / 2, (h - t) / 2, d / 2);
      box(w - 2 * side, h - t - (h - t) * 0.78, d, body, 0, h - t - ((h - t) * 0.22) / 2, d / 2);
      box(w - 2 * side, (h - t) * 0.78, d - 6, dark, 0, ((h - t) * 0.78) / 2, (d - 6) / 2).name = 'opening';
    } else if (model === 'pflanze') {
      const pot = Math.min(30, h * 0.3), pr = Math.min(w, d) * 0.3, leaves = mat(base, { roughness: 0.8 });
      const p = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr * 0.8, pot, 32), mat('#b5764f', { roughness: 0.7 })); p.position.set(0, pot / 2, d / 2); p.castShadow = true; g.add(p);
      // The foliage fills the space above the pot exactly (the zone is the measure): one ellipsoid and smaller clusters inside it.
      const fh = h - pot, crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 18), leaves), light = mat(base.clone().offsetHSL(0, 0, 0.06), { roughness: 0.8 });
      crown.scale.set(w * 0.78, fh * 0.8, d); crown.position.set(0, pot + fh * 0.42, d / 2); crown.castShadow = true; crown.name = 'leaves'; g.add(crown);
      // Three clusters reach the edges of the zone: left, right and the top.
      for (const [cx, cy, sx, sy] of [[-(w / 2 - w * 0.2), fh * 0.45, w * 0.4, fh * 0.42], [w / 2 - w * 0.2, fh * 0.5, w * 0.4, fh * 0.42], [0, fh - fh * 0.2, w * 0.46, fh * 0.4]]) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), light);
        s.scale.set(sx, sy, d * 0.7); s.position.set(cx, pot + cy, d / 2); s.castShadow = true; g.add(s);
      }
    } else if (model === 'stehlampe') {
      const shadeH = Math.min(34, h * 0.22), cloth = mat('#efe6d6', { roughness: 0.9, emissive: '#fff1d6', emissiveIntensity: 0.25 });
      cyl(Math.min(w, d) * 0.3, 2.5, body, 0, 1.25, d / 2); cyl(1, h - shadeH, body, 0, (h - shadeH) / 2, d / 2);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.34, w * 0.5, shadeH, 32, 1, true), cloth); s.position.set(0, h - shadeH / 2, d / 2); s.scale.z = d / w; s.name = 'shade'; g.add(s);
    } else if (model === 'wandlampe') {
      const cloth = mat('#efe6d6', { roughness: 0.9, emissive: '#fff1d6', emissiveIntensity: 0.25 });
      box(6, h * 0.5, 2, body, 0, h * 0.25, 1); box(2, 2, d - 6, body, 0, h * 0.45, (d - 6) / 2 + 2);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.5, h * 0.55, 28, 1, true), cloth); s.scale.z = (d - 4) / w; s.position.set(0, h - h * 0.275, d - (d - 4) / 2); s.name = 'shade'; g.add(s);      // between the plate and the front
    } else if (model === 'garderobe') {
      const hooks = Math.max(2, Math.round(w / 16));
      box(w, h * 0.6, 2.4, body, 0, h * 0.7, 1.2);
      for (let i = 0; i < hooks; i++) { const x = -w / 2 + w / hooks * (i + 0.5); box(1.6, 1.6, d - 2.4, metal, x, h * 0.5, 2.4 + (d - 2.4) / 2).name = 'hook'; box(1.6, h * 0.5, 1.6, metal, x, h * 0.25, d - 0.8).name = 'hook-tip'; }
    } else {
      // A plain furniture zone (no library entry): a simple sideboard.
      const onFloor = z.y + h >= H - 1;
      cabinet({ cols: Math.max(2, Math.round(w / 55)), rows: 1, handles: null, leg: onFloor ? Math.min(12, h * 0.18) : 0 });
    }
    return g;
  }

  /**
   * Draw the given scene model (see buildSceneModel in view3d-ui.js).
   * The room is rebuilt only when wall or room settings changed.
   */
  sync(model) {
    this._model = model;
    const H = model.wall.height, wasRow = this._isRow;
    this._isRow = !!model.row;
    const roomKey = JSON.stringify([model.wall, model.room, model.staircase, model.row && [model.row.closed, model.row.meets], model.row && model.row.walls.map(w => [w.wallId, w.x, w.z, w.dx, w.dz, w.width, w.height, w.open, w.color, w.staircase, w.outline, w.holes])]);
    if (roomKey !== this._roomKey) {
      this._roomKey = roomKey;
      this._buildRoom(model);
      this._fitted = false;
    }
    this._disposeGroup(this.content);
    this.stats.frames = [];
    for (const f of model.frames) {
      const g = this._buildFrame(f, H);
      this.content.add(g);
      this.stats.frames.push({ id: f.id, x: g.position.x, y: g.position.y, z: g.position.z,
        width: f.width, height: f.height, hasImage: !!f.imageUrl });
    }
    this.stats.zones = 0;
    for (const z of model.zones) {
      const g = this._buildZone(z, H);
      if (g) { this.content.add(g); this.stats.zones++; }
    }
    // Pictures and furniture of the walls joined at corners, each in its own wall's frame.
    this.stats.neighbours = [];
    for (const w of (model.row ? model.row.walls : [])) {
      if (w.open) continue;
      const g = this._wallGroup(w), seen = [];
      g.name = 'neighbour-content';
      for (const f of w.frames) { const o = this._buildFrame(f, w.height); g.add(o); seen.push([f.id, o]); }
      for (const z of w.zones) { const o = this._buildZone(z, w.height); if (o) g.add(o); }
      this.content.add(g);
      g.updateMatrixWorld(true);
      this.stats.neighbours.push({ wallId: w.wallId, at: [w.x, w.z], dir: [w.dx, w.dz],
        frames: seen.map(([id, o]) => { const p = o.getWorldPosition(new THREE.Vector3()); return { id, x: p.x, y: p.y, z: p.z }; }) });
    }
    this.stats.datums = 0;
    for (const d of model.datums) {
      // A laser line on the wall: thin, self-lit.
      const vert = d.orientation === 'vertical';
      const line = new THREE.Mesh(new THREE.BoxGeometry(vert ? 0.35 : model.wall.width, vert ? H : 0.35, 0.1),
        new THREE.MeshStandardMaterial({ color: d.color, emissive: d.color, emissiveIntensity: 1.4, roughness: 0.5 }));
      line.position.set(vert ? d.position : model.wall.width / 2, vert ? H / 2 : H - d.position, 0.08);
      line.name = 'datum';
      this.content.add(line);
      this.stats.datums++;
    }
    // Gallery rail under the ceiling and one thin cord per slider, running
    // down behind the frames to the hooks.
    this.stats.cords = 0;
    if (model.rail) {
      const metal = new THREE.MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.35, metalness: 0.8 });
      const ry = H - model.rail.y;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(model.wall.width, 2, 2.2), metal);
      rail.position.set(model.wall.width / 2, ry + 1, 1.1);
      rail.name = 'rail'; rail.castShadow = true;
      this.content.add(rail);
      const cordMat = new THREE.MeshStandardMaterial({ color: '#d7d9dc', roughness: 0.4, metalness: 0.6 });
      for (const c of model.rail.cords) {
        if (!(c.length > 0)) continue;
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, c.length, 6), cordMat);
        cord.position.set(c.x, ry - c.length / 2, 0.7);
        cord.name = 'cord';
        this.content.add(cord);
        this.stats.cords++;
      }
    }
    // Textures of pictures that are no longer on the wall.
    const used = new Set([...model.frames, ...(model.row ? model.row.walls.flatMap(w => w.frames || []) : [])].filter(f => f.imageUrl).map(photoKey));
    for (const [url, tex] of this._textures) if (!used.has(url)) { tex.dispose(); this._textures.delete(url); }

    this.renderer.shadowMap.needsUpdate = true;
    if (!this._fitted) { this.resetView(); this._fitted = true; }
    if (wasRow !== this._isRow && window.WandTone) window.WandTone.apply();      // beside a row the ground is light in both tones (DW-3)
    this.renderOnce();
  }

  /** For tests: where a wall point (cm, app coordinates) lands on the canvas, in CSS px. */
  /** For tests: any point of the room (cm; x along the open wall, y above the floor, z into the room) on the canvas. */
  projectPoint(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera), r = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, front: v.z < 1 };
  }

  projectWallPoint(x, y) {
    const v = new THREE.Vector3(x, this._model.wall.height - y, 0).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height };
  }

  dispose() {
    this.stop();
    this._resizeObserver.disconnect();
    this._disposeGroup(this.content);
    this._disposeGroup(this.room);
    for (const tex of this._textures.values()) tex.dispose();
    this._textures.clear();
    if (this.scene.environment) this.scene.environment.dispose();
    this.controls.dispose();
    this._oak.dispose(); this._plaster.dispose(); this._fabric.dispose(); this.sun.map.dispose(); this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
