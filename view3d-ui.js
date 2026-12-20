// ============================================================
// WANDKOMPOSITION — 3D view: toggle, lazy loading, state → scene
// ============================================================
// The 3D view (wall3d.js, an ES module on Three.js) is a way to LOOK at
// the wall. The 2D canvas stays the measuring tool and the only place
// frames are moved; nothing in here writes layout data.
//
//   toolbar "2D | 3D"  →  Wand3D.setViewMode('3d')
//     first time: import('./wall3d.js') pulls in Three.js (~700 KB, vendored)
//     — like pdf-lib it is not part of the normal page load
//   render() in app.js calls Wand3D.requestSync() → the scene follows every
//     change (drag in 2D is not possible while 3D is shown, but lists, the
//     inspector, undo, variants, arrow keys all are)
//
// Things the data model does not know get defaults here (DEFAULTS): frame
// depth and profile width, furniture depth, room depth, floor. The wall
// colour is the one setting, stored as projectSettings.wallColor.
// The view mode itself is not saved: a project always opens in 2D.
// ============================================================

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

Wand3D.wallColor = function () {
  const c = state.projectSettings && state.projectSettings.wallColor;
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : Wand3D.DEFAULTS.wallColor;
};

/** Pictures and things of one wall for the scene; `d`: that wall's state (room.js stateOf). */
Wand3D._wallContent = function (d) {
  const D = Wand3D.DEFAULTS, frames = [], zones = [];
  for (const f of d.frames) {
    const ft = f.frameTypeId && typeof getFrameType === 'function' ? getFrameType(f.frameTypeId) : null;
    // The type's picture opening, turned with the frame.
    let iw = ft && ft.imageWidthCm, ih = ft && ft.imageHeightCm;
    if (iw && ih && f.orientation === 'landscape') [iw, ih] = [ih, iw];
    frames.push({
      id: f.id, name: f.name, color: f.color, shape: f.shape || 'rectangle',
      x: f.x, y: f.y, width: f.width, height: f.height,
      imageWidth: iw || null, imageHeight: ih || null,
      imageUrl: (state.showImages !== false && typeof getFrameImageUrl === 'function') ? (getFrameImageUrl(f) || null) : null,
      sizeLabel: WandUnits.formatDimensions(f.width, f.height),
      // Standing on a ledge: how deep the board is (the picture leans against the wall).
      ledgeDepth: (l => l ? l.furniture.depthCm : null)(window.WandLedge ? WandLedge.under(f, d) : null),
      // From the frame type when it knows (catalogue types do), else defaults.
      depth: (ft && ft.depthCm) || D.frameDepthCm,
      profile: (ft && ft.profileCm) || D.frameProfileCm,
      profileColor: (window.WandCard && WandCard.moulding(f)) || (ft && ft.colorHex) || D.frameProfileColor,
    });
  }
  for (const z of (window.WandZones ? WandZones.list(d) : [])) {
    const fu = z.kind === 'furniture' ? z.furniture : null;
    zones.push({ kind: z.kind, x: z.x, y: z.y, width: z.width, height: z.height,
      depth: (fu && fu.depthCm) || D.furnitureDepthCm,
      // Furniture from the library carries a model, a colour and a few numbers.
      model: fu ? fu.model : null, color: fu ? fu.colorHex : null, params: fu ? { ...fu.params } : null,
      look: window.WandFurniture ? WandFurniture.openingOf(z) : null });
  }
  return { frames, zones };
};

/**
 * Walls joined to the open one at corners (room.js), in the open wall's own
 * frame: it runs along x from 0, the room is at positive z. Per wall: where
 * its left end is (x, z) and the direction to its right end (dx, dz).
 * Null for a wall on its own.
 */
Wand3D._row = function () {
  if (!window.WandRoom || !WandRoom.row(state, state.activeWallId)) return null;
  const plan = WandRoom.plan(state, state.activeWallId), a = plan.find(w => w.wallId === state.activeWallId);
  const to = p => [(p[0] - a.at[0]) * a.along[0] + (p[1] - a.at[1]) * a.along[1], (p[0] - a.at[0]) * a.out[0] + (p[1] - a.at[1]) * a.out[1]];
  const r = v => Math.round(v * 1000) / 1000 + 0;          // + 0: never −0
  return { closed: WandRoom.row(state, state.activeWallId).closed, walls: plan.map(w => {
    const at = to(w.at), end = to(w.end), open = w === a;
    return { wallId: w.wallId, letter: w.letter, open, x: r(at[0]), z: r(at[1]), dx: r((end[0] - at[0]) / w.width), dz: r((end[1] - at[1]) / w.width), width: w.width, height: w.height,
      ...(open ? {} : Wand3D._wallContent(WandRoom.stateOf(state, w.wallId))) };
  }) };
};

/** Plain description of the scene, in cm and app coordinates (y down from the ceiling). */
Wand3D.buildSceneModel = function () {
  const D = Wand3D.DEFAULTS;
  const W = state.wall.width, H = state.wall.height;
  const model = {
    wall: { width: W, height: H, color: Wand3D.wallColor() },
    room: { depth: D.roomDepthCm, floorColor: D.floorColor },
    staircase: null,
    frames: [], zones: [], datums: [],
    rail: null,             // gallery rail (rail.js): { y, cords: [{ x, length }] }
  };
  if (typeof isStaircaseWall === 'function' && isStaircaseWall() && state.wall.staircase
      && Number.isFinite(state.wall.staircase.startXcm)) {
    const s = state.wall.staircase;
    const clampY = y => Math.max(0, Math.min(H, H - y));
    model.staircase = { x1: Math.min(s.startXcm, s.endXcm), x2: Math.max(s.startXcm, s.endXcm),
      y1: clampY(s.startXcm <= s.endXcm ? s.startYcm : s.endYcm),
      y2: clampY(s.startXcm <= s.endXcm ? s.endYcm : s.startYcm) };
  }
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

/** Load wall3d.js (and with it Three.js) once; concurrent callers share the promise. */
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

/** Called from render(): several renders per frame → one scene update. */
Wand3D.requestSync = function () {
  if (!Wand3D.active || !Wand3D.view || Wand3D._syncQueued) return;
  Wand3D._syncQueued = true;
  requestAnimationFrame(Wand3D.syncNow);
};

Wand3D._syncUI = function () {
  const on = Wand3D.active;
  document.getElementById('btn-view-2d')?.setAttribute('aria-pressed', String(!on));
  document.getElementById('btn-view-3d')?.setAttribute('aria-pressed', String(on));
  document.getElementById('canvas-area')?.classList.toggle('is-3d', on);
  const host = document.getElementById('wall3d');
  if (host) host.hidden = !on;
  const color = document.getElementById('wall3d-color');
  if (color) color.value = Wand3D.wallColor();
};

/**
 * Switch between the 2D canvas and the 3D view.
 * @returns {Promise<boolean>} true when the requested mode is shown
 */
Wand3D.setViewMode = async function (mode) {
  if (mode !== '3d') {
    Wand3D.active = false;
    if (Wand3D.view) Wand3D.view.stop();
    Wand3D._syncUI();
    if (typeof render === 'function') render();
    return true;
  }
  if (Wand3D.active) return true;
  // Zones are edited on the 2D canvas only.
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
      // A module that failed to load stays failed for this page (the browser
      // caches the failure), so the honest advice is to reload.
      showRuleToast('Die 3D-Ansicht konnte nicht gestartet werden. Bitte die Seite neu laden; hilft das nicht, unterstützt dein Browser oder deine Grafikkarte WebGL 2 womöglich nicht.');
    }
    return false;
  }
};

/**
 * A picture of the room as a JPEG data URL, for the Montageplan. Uses its own
 * view outside the screen. Null when WebGL or the library is not available.
 */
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

Wand3D.setWallColor = function (hex) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return false;
  WandUnits.ensureProjectSettings();
  state.projectSettings.wallColor = hex.toLowerCase();
  if (typeof saveToHistory === 'function') saveToHistory();
  if (window.WandProjects) WandProjects.markProjectDirty();
  Wand3D.syncNow();
  return true;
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
