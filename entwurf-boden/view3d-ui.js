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
//   Zuhause and Gratis load first and show later (job 54, "Loading apart
//     from showing" below): the flat wall stays until the first picture of
//     the room is ready. `active` means shown, `loading()` on its way,
//     `wanted()` either of the two.
//
// Things the data model does not know get defaults here (DEFAULTS): frame
// depth and profile width, furniture depth, room depth, floor. The wall
// colour is the one setting, stored per wall as wall.color (schema 18).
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
Wand3D._load = null;         // Zuhause, Gratis: the 3D view that is on its way (_bring)
Wand3D.loading = () => !!Wand3D._load;
/** Shown, or on its way: whatever ends 3D ends its loading, too. */
Wand3D.wanted = () => Wand3D.active || Wand3D.loading();

/** The colour of a wall: of the open one, or of `d` (a wall's data, WandRoom.stateOf). */
Wand3D.wallColor = function (d) {
  const w = (d || state).wall, c = w && w.color;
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
      crop: WandCrop.clean(f.crop),                                          // the part of the photo that is seen (crop.js)
      sizeLabel: WandUnits.formatDimensions(f.width, f.height),
      // Standing on a ledge: how deep the board is (the picture leans against the wall).
      ledgeDepth: (l => l ? l.furniture.depthCm : null)(window.WandLedge ? WandLedge.under(f, d) : null),
      back: (n => (n ? n.niche.depthCm : 0))(window.WandShape ? WandShape.nicheOf(f, d.wall) : null),          // hangs at the back of a niche (W2)
      // From the frame type when it knows (catalogue types do), else defaults.
      ...(WandKind.bare(f) ? { bare: WandKind.of(f) } : {}),                  // no moulding (kind.js)
      depth: WandKind.depth(f),
      profile: f.look ? f.look.barCm : (ft && ft.profileCm) || D.frameProfileCm,          // F3: this picture's own moulding
      ...(f.look ? (p => ({ imageWidth: p.width, imageHeight: p.height }))({ width: f.width - 2 * (f.look.barCm + f.look.matCm), height: f.height - 2 * (f.look.barCm + f.look.matCm) }) : {}),
      profileColor: (window.WandCard && WandCard.moulding(f)) || (ft && ft.colorHex) || D.frameProfileColor,
      matColor: (window.WandCard && WandCard.mat(f)) || null,
    });
  }
  // A picture that lies over others hangs in front of them, as on the plan; in one plane the two would run into each other.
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
 * `meets`: the last wall ends where the first begins, closed or not.
 * Null for a wall on its own.
 */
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

/** The stair of a wall for 3D (x along it, y up from the floor), or null. */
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

/** A wall's outline for 3D (x along it, y up from the floor) when it is not a rectangle (wall-shape.js), else null. */
Wand3D._outlineOf = wall => (window.WandShape && wall && WandShape.slope(wall) ? WandShape.outline(wall).map(([x, y]) => [x, wall.height - y]) : null);

/** The niches of a wall as openings for 3D ([x, y up, width, height] cm), or null. */
Wand3D._holesOf = wall => { const n = window.WandShape ? WandShape.niches(wall) : []; return n.length ? n.map(z => [z.x, wall.height - z.y - z.height, z.width, z.height]) : null; };

/** Plain description of the scene, in cm and app coordinates (y down from the ceiling). */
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
  const load = Wand3D._load;
  if (load) {
    load.stale = true;                                                       // undo, another wall, another idea: the room is built once more before it shows
    if (_w3Away(load)) queueMicrotask(() => { if (Wand3D._load === load && _w3Away(load)) Wand3D._stopLoading(); });      // not in the middle of render()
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
  document.getElementById('canvas-area')?.classList.toggle('is-3d', on);
  if (window.WandFocus) WandFocus.sync();
  const host = document.getElementById('wall3d');
  if (host) { host.hidden = !on && !Wand3D._load; host.toggleAttribute('data-waiting', !!Wand3D._load); }      // on its way it has its size but is not seen (theme-home.css)
  const color = document.getElementById('wall3d-color');
  if (color) color.value = Wand3D.wallColor();
  if (window.WandFull) WandFull.update();                                  // Zuhause: the one button says where it leads now
};

/**
 * Switch between the 2D canvas and the 3D view.
 * @returns {Promise<boolean>} true when the requested mode is shown
 */
Wand3D.setViewMode = async function (mode) {
  if (mode !== '3d') {
    Wand3D._stopLoading();
    Wand3D.lookStop();
    Wand3D.active = false;
    if (Wand3D.view) Wand3D.view.stop();
    Wand3D._syncUI();
    if (typeof render === 'function') render();
    return true;
  }
  if (Wand3D.active) return true;
  if (Wand3D._load) return Wand3D._load.done;
  // Zones are edited on the 2D canvas only.
  if (window.getEditMode && getEditMode() === 'zones') setEditMode('frames');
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

/** The one live view, made at its first use. */
function _w3View(mod) {
  if (Wand3D.view) return;
  Wand3D.view = new mod.Wall3D(document.getElementById('wall3d-stage'));
  Wand3D.view.onRender = () => { if (window.WandFull) WandFull.update(); };   // "Von vorn" appears once the camera moved
  if (window.WandTone) WandTone.apply();                                       // its ground in the tone of the page
}

function _w3Failed() {
  // A module that failed to load stays failed for this page (the browser
  // caches the failure), so the honest advice is to reload.
  if (typeof showRuleToast === 'function') showRuleToast('Die 3D-Ansicht konnte nicht gestartet werden. Bitte die Seite neu laden; hilft das nicht, unterstützt dein Browser oder deine Grafikkarte WebGL 2 womöglich nicht.');
}

/* ------------------------------------------------------------
   Loading apart from showing (job 54; Zuhause and Gratis)

   The flat wall stays as it is and answers everything until the first
   picture of the room is ready, then the room fades in over it. Until then
   nothing but the one button knows of it (WandFull.lastPlace: "2D", a tap
   ends the loading). Whoever turns to something else on the way stays with
   it: "Dein Raum", "Aufhängen", "Auswählen", "Fokus", or something chosen on
   the wall. Undo, another wall and another idea go on, the room is built
   from what is there in the end. What fails leaves the wall as it was.
   ------------------------------------------------------------ */
Wand3D.PICTURES_MS = 1500;       // so long the room waits for photos and floor; what comes later appears in it
Wand3D.SIGN_MS = 300;            // what is ready sooner shows no sign

const _w3Picked = () => [getEditMode(), (state.ui && state.ui.selectedZoneId) || '', state.selectedFrameId || '', ...(state.selectedFrameIds || [])].join('|');
/** What else one can be busy with: none of it goes with 3D. */
const _w3Busy = () => [window.WandRoomPage && WandRoomPage.on, window.WandSelect && WandSelect.on, window.WandFocus && WandFocus.on, window.WandHangMode && WandHangMode.on()].map(Boolean);
/** Did somebody turn to something else since the loading began? Letting go of a choice is no such thing. */
function _w3Away(load) {
  if (_w3Busy().some((on, i) => on && !load.busy[i])) return true;
  return _w3Picked() !== load.picked && !!(state.selectedFrameId || (state.selectedFrameIds && state.selectedFrameIds.size) || (getEditMode() === 'zones' && state.ui && state.ui.selectedZoneId));
}

/** End the loading: the wall was there all the time. The module goes on loading for the next time. */
Wand3D._stopLoading = function () {
  if (!Wand3D._load) return;
  Wand3D._load = null;
  _w3Sign(load3D, false);
  Wand3D._syncUI();
};

/** Load, build and draw behind the wall; then show. The promise of setViewMode('3d') here. */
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
      v.renderOnce();                                                        // with the photos, right before it is seen
      Wand3D._load = null; Wand3D.active = true;
      Wand3D._syncUI();
      const room = WandFeel.fade(document.getElementById('wall3d')), look = document.getElementById('btn-look');
      if (room && look && !look.hidden) look.animate([{ opacity: 0 }, { opacity: 1 }], room.effect.getTiming());                         // it comes with the room, not before it (VX-4)
      v.start();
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

/**
 * The small sign while something loads (3D, a project with its photos, photos that are read in): ours is built from its parts (WandBrand.sign), and its four pictures change places clockwise,
 * each taking the size of the place it comes to. It begins as the sign itself. Only transforms, so it goes on while the room is
 * being built. A partner's sign stands still, and so does ours with "Bewegung reduzieren" (WandFeel.gliding).
 */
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
/** The same sign for any other work: hands the promise back. What is done within SIGN_MS shows nothing. Zuhause and Gratis only. */
Wand3D.waits = function (work, words) {
  if (!work || !work.then || !(window.WandHome && WandHome.on()) || !document.getElementById('svg-wrapper')) return work;
  const who = {}, done = () => _w3Sign(who, false);
  _w3Sign(who, true, words);
  work.then(done, done);
  return work;
};
/** Under the wall, in the middle of the free floor (the strip of the small bar counts as free where that is not shown); where that is too low, on the lower edge of the wall. Asked again at every drawing (WandFull.update). */
Wand3D.signPlace = function () {
  const el = document.getElementById('load-sign'), i = el && !el.hidden && window.WandFull && WandFull.insets(true);
  if (!i) return;
  const w = document.getElementById('svg-wrapper'), size = el.offsetHeight, low = window.WandBoden && WandBoden.low ? WandBoden.low() : null, end = low == null ? w.clientHeight - i.bottom + (WandFull.task(true) ? 0 : WandFull.taskRoom()) + 8 : low - w.getBoundingClientRect().top - 4, floor = Math.max(i.top, toSvg(0, state.wall.height).y), room = end - floor;
  el.style.left = `${Math.round(i.left + (w.clientWidth - i.left - i.right - size) / 2)}px`;
  el.style.top = `${Math.round(Math.max(i.top, room >= size + 8 ? floor + (room - size) / 2 : end - size - 4))}px`;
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

/** The open wall's colour; with `all`, every wall of the project gets it, or those whose ids are in the list (null: all are without one again, as the open one is). One undo step. */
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

/* ------------------------------------------------------------
   "Umschauen" (Zuhause and Gratis, phone): stand in the room and look
   around by turning the phone (deviceorientation, wall3d.js lookTurn). An
   iPhone asks for the motion sensor once, from the tap itself. Without a
   sensor or without permission a finger turns the view instead; a tap
   looks straight ahead again. Nothing here is saved.
   ------------------------------------------------------------ */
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

/** Start looking around. `granted`: the sensor may be used (false: the finger only). */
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

/** The button. iOS shows its question only when asked from the tap itself, before anything else waits. */
Wand3D.lookToggle = function () {
  if (Wand3D.look.on) { Wand3D.lookStop(); return; }
  const D = window.DeviceOrientationEvent;
  let asked;
  try { asked = D && typeof D.requestPermission === 'function' ? D.requestPermission() : Promise.resolve(D ? 'granted' : 'denied'); }
  catch (err) { asked = Promise.resolve('denied'); }
  Promise.resolve(asked).then(a => Wand3D.lookStart(a === 'granted'), () => Wand3D.lookStart(false));
};

/** Called by home-full.js once its buttons exist (they come later in the script order). */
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
  // A finger turns the view; a tap without moving looks straight ahead again.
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
