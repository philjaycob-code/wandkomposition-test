// ============================================================
// WANDKOMPOSITION — 3D view of the wall (ES module)
// ============================================================
// A look at the planned wall as a room: WebGL 2 through Three.js (vendored
// in vendor/three, r170), PBR materials (MeshStandardMaterial), image-
// based lighting from RoomEnvironment + PMREMGenerator, OrbitControls for
// the camera. Everything is built from basic shapes in code — no model
// files are loaded.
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
import { RoomEnvironment } from './vendor/three/environments/RoomEnvironment.js';
import { EffectComposer } from './vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/postprocessing/RenderPass.js';
import { GTAOPass } from './vendor/three/postprocessing/GTAOPass.js';
import { OutputPass } from './vendor/three/postprocessing/OutputPass.js';
import { ShaderPass } from './vendor/three/postprocessing/ShaderPass.js';
import { FXAAShader } from './vendor/three/shaders/FXAAShader.js';

export const THREE_REVISION = THREE.REVISION;

const FRAME_Z_GAP = 0.15;          // frames stand a hair off the wall (bumpers)
export const START_AZIMUTH = 0.21;  // ≈ 12° to the right of straight-on

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
}

/** Crop a texture like CSS `object-fit: cover` for a w × h area. */
function coverTexture(tex, w, h) {
  const img = tex.image;
  if (!img || !img.width || !img.height) return;
  const ia = img.width / img.height, a = w / h;
  tex.repeat.set(1, 1); tex.offset.set(0, 0);
  if (ia > a) { tex.repeat.x = a / ia; tex.offset.x = (1 - tex.repeat.x) / 2; }
  else { tex.repeat.y = ia / a; tex.offset.y = (1 - tex.repeat.y) / 2; }
  tex.needsUpdate = true;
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
  g.font = `600 ${fs}px system-ui, -apple-system, sans-serif`;
  g.fillText(String(frame.name || ''), W / 2, H - fs * 1.5, W * 0.9);
  g.font = `${Math.round(fs * 0.72)}px system-ui, -apple-system, sans-serif`;
  g.fillStyle = '#8a8f96';
  g.fillText(frame.sizeLabel || '', W / 2, H - fs * 0.5, W * 0.9);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Wooden floorboards (colour map): planks of slightly different tone with grain and staggered ends. */
function floorTexture(baseColor) {
  const S = 1024, planks = 8;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = seeded('floor');
  const base = new THREE.Color(baseColor);
  const pw = S / planks;
  g.fillStyle = `#${base.getHexString()}`; g.fillRect(0, 0, S, S);
  for (let i = 0; i < planks; i++) {
    // Boards laid end to end down the column, starting above the tile so
    // the ends are staggered from plank to plank; no gaps.
    let y0 = -rnd() * S * 0.6;
    while (y0 < S) {
      const len = S * (0.55 + rnd() * 0.35);
      const col = base.clone().offsetHSL((rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.13);
      g.fillStyle = `#${col.getHexString()}`;
      g.fillRect(i * pw, y0, pw, len + 1);
      g.globalAlpha = 0.07;                                 // grain
      for (let n = 0; n < 26; n++) {
        g.fillStyle = rnd() > 0.5 ? '#3a2a18' : '#fff4de';
        g.fillRect(i * pw + rnd() * pw, y0, 1 + rnd() * 1.5, len);
      }
      g.globalAlpha = 0.45; g.fillStyle = '#4a3622';
      g.fillRect(i * pw, y0, pw, 2);                        // end joint
      g.globalAlpha = 1;
      y0 += len;
    }
    g.globalAlpha = 0.5; g.fillStyle = '#4a3622';
    g.fillRect(i * pw, 0, 2, S);                            // long joint
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Fine plaster structure for the wall (bump map; data, so it stays linear). */
function plasterTexture() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const rnd = seeded('plaster');
  for (let i = 0; i < S * S; i++) {
    const v = 124 + Math.floor(rnd() * 6 + rnd() * 6);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'wall3d-canvas';
    this.renderer.domElement.setAttribute('aria-label', '3D-Ansicht der Wand');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dcdad5');
    // Image-based lighting: a virtual room gives soft light and reflections.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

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

    // One soft key light for the shadows behind the frames.
    this.sun = new THREE.DirectionalLight('#fff1e0', 1.35);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.15;
    this.sun.shadow.radius = 4;
    this.scene.add(this.sun, this.sun.target);
    if ('intensity' in this.sun.shadow) this.sun.shadow.intensity = 0.62;   // open shadows, not black ones
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#cbb9a0', 0.22));
    // A weak fill from the other side keeps the shadow side of the frames readable.
    this.fill = new THREE.DirectionalLight('#e8f0ff', 0.3);
    this.scene.add(this.fill, this.fill.target);
    // A warm ceiling lamp: its inverse-square falloff brightens the middle of
    // the wall and lets the corners fall off, as light does in a real room.
    // (Scene units are centimetres, so candela values are large.)
    this.lamp = new THREE.PointLight('#ffdcb0', 1, 0, 2);
    this.scene.add(this.lamp);
    this._shadowTex = { rect: contactShadowTexture(false), round: contactShadowTexture(true) };
    this._plaster = plasterTexture();

    this.room = new THREE.Group();      // wall, floor — rebuilt when the wall changes
    this.content = new THREE.Group();   // frames, zones, datums — rebuilt on every sync
    this.scene.add(this.room, this.content);

    this._textures = new Map();         // image URL → texture
    this._loader = new THREE.TextureLoader();
    this._roomKey = '';
    this._fitted = false;
    this._running = false;
    this._frame = this._frame.bind(this);
    this.stats = { frames: [], zones: 0, datums: 0, renders: 0 };

    // Post-processing: ground-truth ambient occlusion darkens where surfaces
    // meet — wall and floor, frame and wall, sideboard and floor. It is what
    // makes separate objects sit in one room. Chain: scene → GTAO → output
    // (tone mapping and sRGB happen once, in OutputPass). The render target
    // is multisampled because the canvas' own antialiasing does not apply
    // to off-screen buffers.
    const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.ao = new GTAOPass(this.scene, this.camera, 2, 2,
      undefined,
      { radius: 18, distanceExponent: 1.3, thickness: 3, scale: 1.1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 10, radiusExponent: 2, rings: 2, samples: 16 });
    this.ao.blendIntensity = 0.85;
    this.composer.addPass(this.ao);
    this.composer.addPass(new OutputPass());
    // The occlusion is computed from an un-antialiased depth buffer, so it
    // puts stair-steps back on every edge it darkens. FXAA smooths the final
    // image; it needs sRGB input, hence after OutputPass.
    this.fxaa = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaa);

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(container);
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (w < 2 || h < 2) return;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    this.fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this._model && !this._userMoved) this.resetView();
    this.renderOnce();
  }

  start() {
    if (this._running) return;
    this._running = true;
    this.controls.addEventListener('start', this._onUser = () => { this._userMoved = true; });
    this._dirty = true;
    requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
    if (this._onUser) this.controls.removeEventListener('start', this._onUser);
  }

  // Render on demand: a frame is drawn only when the camera moved (the
  // controls report it, including the damping tail) or the scene changed.
  // A still view costs nothing — the effect chain is too expensive to run
  // sixty times a second for an unchanged picture.
  _frame() {
    if (!this._running) return;
    const moved = this.controls.update();
    if (moved || this._dirty) this.renderOnce();
    requestAnimationFrame(this._frame);
  }

  /** Ask for a redraw on the next frame (texture arrived, size changed …). */
  invalidate() { this._dirty = true; }

  renderOnce() {
    this._dirty = false;
    this.composer.render();
    this.stats.renders++;
  }

  /**
   * Start view: the whole wall, seen from eye height and slightly from the
   * side — a straight-on view of a wall looks like the 2D plan again.
   */
  resetView() {
    const m = this._model;
    if (!m) return;
    const W = m.wall.width, H = m.wall.height;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const dist = Math.max((H * 1.3) / (2 * Math.tan(vFov / 2)), (W * 1.24) / (2 * Math.tan(hFov / 2)));
    // Stop any inertia left from the last drag — with damping on, the
    // controls would otherwise keep turning the camera after the reset.
    this.controls._sphericalDelta.set(0, 0, 0);
    this.controls._panOffset.set(0, 0, 0);
    this.controls._scale = 1;
    const target = new THREE.Vector3(W / 2, H * 0.5, 0);
    const eye = Math.min(165, H * 0.7);
    const az = START_AZIMUTH;
    const dy = eye - target.y;
    const flat = Math.sqrt(Math.max(1, dist * dist - dy * dy));
    this.controls.target.copy(target);
    this.camera.position.set(target.x + Math.sin(az) * flat, eye, Math.cos(az) * flat);
    this.controls.minDistance = 40;
    this.controls.maxDistance = dist * 2.2;
    this.controls.update();
    this._userMoved = false;
  }

  _disposeGroup(group) {
    group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const mt of ms) {
          if (mt.map && mt.map.isCanvasTexture && !mt.map.userData.shared) mt.map.dispose();
          mt.dispose();
        }
      }
    });
    group.clear();
  }

  _buildRoom(m) {
    this._disposeGroup(this.room);
    const W = m.wall.width, H = m.wall.height, D = m.room.depth;
    this._plaster.repeat.set(W / 70, H / 70);
    const wallMat = mat(m.wall.color, { roughness: 0.94, bumpMap: this._plaster, bumpScale: 0.25 });

    const wall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 10), wallMat);
    wall.position.set(W / 2, H / 2, -5);
    wall.receiveShadow = true;
    wall.name = 'wall';
    this.room.add(wall);

    // The wall continues to both sides, a little darker, so the planned
    // wall reads as part of a room and not as a floating board.
    // Side walls and ceiling are single-sided planes facing INTO the room:
    // from outside they are see-through, so they never block the camera
    // when it swings to the side.
    // A little self-light: the key light grazes these surfaces, and a room
    // with a grey ceiling reads as gloomy rather than as a white room.
    const sideMat = mat(m.wall.color, { roughness: 0.95, emissive: m.wall.color, emissiveIntensity: 0.06 });
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
      side.rotation.y = -sx * Math.PI / 2;
      side.position.set(sx < 0 ? 0 : W, H / 2, D / 2);
      side.receiveShadow = true;
      side.name = 'side-wall';
      this.room.add(side);
    }
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat('#fbfbf9', { roughness: 0.97, emissive: '#ffffff', emissiveIntensity: 0.08 }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(W / 2, H, D / 2);
    ceiling.name = 'ceiling';
    this.room.add(ceiling);

    // Floorboards run into the room; one texture tile covers 8 planks (≈ 112 cm).
    const floorTex = floorTexture(m.room.floorColor);
    floorTex.repeat.set(W / 112, D / 240);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D),
      new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.48, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(W / 2, 0, D / 2);
    floor.receiveShadow = true;
    floor.name = 'floor';
    this.room.add(floor);

    const base = new THREE.Mesh(new THREE.BoxGeometry(W, 7, 1.4), mat('#f8f9fa', { roughness: 0.6 }));
    base.position.set(W / 2, 3.5, 0.7);
    base.castShadow = true; base.receiveShadow = true;
    this.room.add(base);

    // Staircase wall: a simple stair volume under the slope line.
    if (m.staircase) {
      const s = m.staircase;
      const shape = new THREE.Shape();
      shape.moveTo(s.x1, 0); shape.lineTo(s.x1, s.y1); shape.lineTo(s.x2, s.y2); shape.lineTo(s.x2, 0); shape.closePath();
      const stairs = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 95, bevelEnabled: false }),
        mat('#b9a58c', { roughness: 0.7 }));
      stairs.castShadow = true; stairs.receiveShadow = true;
      stairs.name = 'staircase';
      this.room.add(stairs);
    }

    // Light from the upper left of the room, shadow frustum around the wall.
    // Grazing angle (about 60° off the wall's normal): a 2 cm deep frame
    // throws a shadow of a few centimetres down and to the right, which is
    // what makes it read as an object on the wall.
    const r = Math.max(W, H) * 0.75;
    const reach = Math.max(W, H) * 1.6;
    this.sun.target.position.set(W / 2, H * 0.5, 0);
    this.sun.position.set(W / 2 - reach * 0.45, H * 0.5 + reach * 0.78, reach * 0.48);
    const lampZ = Math.min(190, D * 0.4);
    this.lamp.position.set(W * 0.5, H - 46, lampZ);
    // The fixture the light comes from: a flat opal disc on the ceiling.
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(19, 21, 7, 48),
      new THREE.MeshStandardMaterial({ color: '#fff6e8', emissive: '#ffe2b8', emissiveIntensity: 1.6, roughness: 0.6 }));
    shade.position.set(W * 0.5, H - 3.5, lampZ);
    shade.name = 'ceiling-lamp';
    this.room.add(shade);
    this.lamp.intensity = 6.2e4 * Math.max(1, (W * H) / (430 * 242)) ** 0.5;
    this.fill.target.position.set(W / 2, H * 0.5, 0);
    this.fill.position.set(W / 2 + reach * 0.7, H * 0.6, reach * 0.9);
    const cam = this.sun.shadow.camera;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
    cam.near = 10; cam.far = Math.max(W, H) * 4;
    cam.updateProjectionMatrix();
  }

  /** A picture behind glass: the print itself is matt, the clear coat on top reflects the room. */
  _glazed(map) {
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.7, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 });
  }

  /** Soft halo on the wall behind a frame (see contactShadowTexture). */
  _contactShadow(f, round) {
    const tex = this._shadowTex[round ? 'round' : 'rect'];
    tex.userData.shared = true;
    const k = 1 + 2 * CONTACT_PAD;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(f.width * k, f.height * k),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false }));
    // Light comes from the upper left: the halo sits a little down and right.
    m.position.set(0.9, -1.4, -FRAME_Z_GAP + 0.06);
    m.renderOrder = 1;
    m.name = 'contact-shadow';
    return m;
  }

  _imageMaterial(frame, w, h) {
    if (frame.imageUrl) {
      let tex = this._textures.get(frame.imageUrl);
      if (!tex) {
        tex = this._loader.load(frame.imageUrl, t => { coverTexture(t, t.userData.w, t.userData.h); this.invalidate(); });
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this._textures.set(frame.imageUrl, tex);
      }
      tex.userData.w = w; tex.userData.h = h;
      coverTexture(tex, w, h);
      return this._glazed(tex);
    }
    return this._glazed(placeholderTexture(frame, w, h));
  }

  _buildFrame(f, H) {
    const g = new THREE.Group();
    g.name = 'frame:' + f.id;
    const cx = f.x + f.width / 2, cy = H - (f.y + f.height / 2);
    g.position.set(cx, cy, FRAME_Z_GAP);
    const depth = f.depth, bar = Math.min(f.profile, f.width / 4, f.height / 4);
    const profileMat = mat(f.profileColor, { roughness: 0.36, metalness: 0.05 });
    const shadow = o => { o.castShadow = true; o.receiveShadow = true; return o; };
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
      const matBoard = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), mat('#f6f3ec', { roughness: 0.95 }));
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
      const fr = Math.min(5, z.width / 6, z.height / 6), white = mat('#fbfbfb', { roughness: 0.4 });
      box(z.width, fr, 6, white, 0, z.height / 2 - fr / 2);
      box(z.width, fr, 6, white, 0, -z.height / 2 + fr / 2);
      box(fr, z.height, 6, white, -z.width / 2 + fr / 2, 0);
      box(fr, z.height, 6, white, z.width / 2 - fr / 2, 0);
      box(fr * 0.7, z.height, 5, white, 0, 0);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(z.width - fr, z.height - fr),
        new THREE.MeshStandardMaterial({ color: '#cfe8f7', roughness: 0.08, metalness: 0.1, emissive: '#bcdcf0', emissiveIntensity: 0.55 }));
      glass.position.z = 1.2;
      g.add(glass);
    } else if (z.kind === 'door') {
      const fr = Math.min(6, z.width / 6), white = mat('#f4f4f2', { roughness: 0.45 });
      box(z.width, fr, 5, white, 0, z.height / 2 - fr / 2);
      box(fr, z.height, 5, white, -z.width / 2 + fr / 2, 0);
      box(fr, z.height, 5, white, z.width / 2 - fr / 2, 0);
      box(z.width - 2 * fr, z.height - fr, 3, mat('#e7e2d8', { roughness: 0.5 }), 0, -fr / 2);
      const handle = box(2.2, 2.2, 6, mat('#9a9a9a', { roughness: 0.3, metalness: 0.8 }), z.width / 2 - fr - 7, -z.height / 2 + Math.min(105, z.height * 0.5), 5);
      handle.name = 'handle';
    } else if (z.kind === 'outlet') {
      box(Math.min(z.width, 9), Math.min(z.height, 9), 1, mat('#fdfdfd', { roughness: 0.35 }));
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
      box(w, bh, d, body, 0, leg + bh / 2, d / 2);
      box(w + (opts.overhang ?? 1.6), top, d + (opts.overhang ?? 1.6) / 2, accent, 0, h - top / 2, (d + (opts.overhang ?? 1.6) / 2) / 2);
      if (leg > 0.5) legs4(leg, 5, 3.2, gap); else box(w - 2, 1.2, d - 3, gap, 0, 0.6, d / 2);
      const cols = Math.max(1, opts.cols), rows = Math.max(1, opts.rows);
      for (let i = 1; i < cols; i++) box(0.5, bh - 1.5, 0.5, gap, -w / 2 + (w / cols) * i, leg + bh / 2, d + 0.05);
      for (let r = 1; r < rows; r++) box(w - 1.5, 0.5, 0.5, gap, 0, leg + (bh / rows) * r, d + 0.05);
      if (opts.handles) {
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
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

    const model = z.model || 'plain';
    if (model === 'kommode') {
      const n = Math.max(1, P.drawers || 4);
      const cols = (n > 4 && w >= 120) ? 2 : 1;
      cabinet({ cols, rows: Math.max(1, Math.round(n / cols)), handles: 'bar', leg: 0 });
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
      const sh = Math.min(P.seatHeightCm || 43, h * 0.7), leg = Math.min(8, sh * 0.25);
      const arm = Math.min(model === 'sofa' ? 18 : 14, w * 0.18), back = Math.min(22, d * 0.3);
      const soft = mat(base, { roughness: 0.95 }), softDark = mat(base.clone().offsetHSL(0, 0, -0.05), { roughness: 0.95 });
      // Base between the armrests and a hair behind their front: two boxes
      // sharing a face would flicker (z-fighting).
      box(w - 2 * arm, sh - leg - 12, d - 0.6, softDark, 0, leg + (sh - leg - 12) / 2, (d - 0.6) / 2);
      box(w - 2 * arm, h - sh + 6, back, soft, 0, sh - 6 + (h - sh + 6) / 2, back / 2);   // backrest
      for (const sx of [-1, 1]) box(arm, Math.min(h, sh + 20) - leg, d, soft, sx * (w / 2 - arm / 2), leg + (Math.min(h, sh + 20) - leg) / 2, d / 2);
      const seats = Math.max(1, model === 'sofa' ? (P.seats || 3) : 1), sw = (w - 2 * arm) / seats;
      for (let i = 0; i < seats; i++) {
        box(sw - 1.2, 12, d - back - 1, soft, -w / 2 + arm + sw * (i + 0.5), sh - 6, back + (d - back) / 2);
      }
      legs4(leg, 6, 4, mat('#3a322b', { roughness: 0.6 }));
    } else if (model === 'regal') {
      const t = 2, cols = Math.max(1, P.cols || 1), rows = Math.max(1, P.rows || 5);
      box(w, h, 0.8, accent, 0, h / 2, 0.4);                                              // back panel
      for (let i = 0; i <= cols; i++) box(t, h, d, body, -w / 2 + t / 2 + ((w - t) / cols) * i, h / 2, d / 2);
      for (let r = 0; r <= rows; r++) box(w, t, d, body, 0, t / 2 + ((h - t) / rows) * r, d / 2);
    } else if (model === 'bett') {
      const hb = Math.min(P.headboardHeightCm || h, h), frameH = Math.min(30, hb * 0.35), mattress = 20;
      const linen = mat('#f4f2ee', { roughness: 0.97 });
      box(w, hb, 5, body, 0, hb / 2, 2.5);                                                // headboard at the wall
      box(w, frameH, d - 5, body, 0, frameH / 2 + 4, 5 + (d - 5) / 2);
      box(w - 6, mattress, d - 10, linen, 0, frameH + 4 + mattress / 2, 5 + (d - 5) / 2);
      for (const sx of [-1, 1]) box(w * 0.36, 10, 38, linen, sx * w * 0.23, frameH + 4 + mattress + 4, 30);
      legs4(4, 4, 5, gap, 5, d);
    } else if (model === 'sideboard') {
      cabinet({ cols: Math.max(1, P.doors || Math.round(w / 55)), rows: 1, handles: 'knob', leg: 10 });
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
    const H = model.wall.height;
    const roomKey = JSON.stringify([model.wall, model.room, model.staircase]);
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
    const used = new Set(model.frames.map(f => f.imageUrl).filter(Boolean));
    for (const [url, tex] of this._textures) if (!used.has(url)) { tex.dispose(); this._textures.delete(url); }

    if (!this._fitted) { this.resetView(); this._fitted = true; }
    this.renderOnce();
  }

  /** For tests: where a wall point (cm, app coordinates) lands on the canvas, in CSS px. */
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
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
