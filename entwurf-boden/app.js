// ============================================================
// WANDKOMPOSITION – Constraint-basiertes Bildhänger-Tool
// ============================================================

// ---------------------------------------------------------------------------
// SHARED UTILITIES
// ---------------------------------------------------------------------------

/** Escape a string for safe insertion into HTML/SVG innerHTML — text and
 *  quoted attribute values alike (quotes too: a `"` in a name must not end
 *  a value="…" attribute). Numbers are stringified (ids may be numeric). */
function escHtml(s) {
  if (typeof s === 'number') s = String(s);
  if (typeof s !== 'string') return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/** A value inside onclick="fn(…)": as a JS text, then as an attribute. Quotes of its own: write fn(${jsArg(id)}). */
function jsArg(v) { return escHtml(JSON.stringify(String(v))); }
/** The address of a picture inside href="…". Only a quote could end the attribute; no address we make has one. */
function attrUrl(u) { return typeof u === 'string' && !u.includes('"') ? u : ''; }

// ---------------------------------------------------------------------------
// GLOBAL ERROR HANDLER
// ---------------------------------------------------------------------------

(function() {
  const MAX_VISIBLE_ERRORS = 3;
  let errorCount = 0;
  let errorBanner = null;
  let errorList = null;

  function ensureBanner() {
    if (errorBanner) return;
    errorBanner = document.createElement('div');
    errorBanner.id = 'error-banner';
    errorBanner.className = 'error-banner';

    const header = document.createElement('div');
    header.className = 'error-banner-header';
    header.innerHTML = '<span class="error-banner-icon">' + WandIcons.svg('warning', 16) + '</span><span class="error-banner-title">Laufzeitfehler</span>';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'error-banner-close';
    closeBtn.textContent = '×';
    closeBtn.title = 'Fehlermeldungen ausblenden';
    closeBtn.onclick = () => { errorBanner.style.display = 'none'; };
    header.appendChild(closeBtn);

    errorList = document.createElement('div');
    errorList.className = 'error-banner-list';

    errorBanner.appendChild(header);
    errorBanner.appendChild(errorList);
    document.body.appendChild(errorBanner);
  }

  function addError(message, source, line) {
    errorCount++;
    ensureBanner();
    errorBanner.style.display = '';

    if (errorList.children.length >= MAX_VISIBLE_ERRORS) {
      // Update overflow counter
      let overflow = errorBanner.querySelector('.error-banner-overflow');
      if (!overflow) {
        overflow = document.createElement('div');
        overflow.className = 'error-banner-overflow';
        errorList.appendChild(overflow);
      }
      const hidden = errorCount - MAX_VISIBLE_ERRORS;
      overflow.textContent = `+ ${hidden} weitere Fehler (siehe Konsole)`;
      return;
    }

    const entry = document.createElement('div');
    entry.className = 'error-banner-entry';
    const loc = source ? ` (${source.split('/').pop()}${line ? ':' + line : ''})` : '';
    entry.textContent = message + loc;
    errorList.appendChild(entry);
  }

  window.onerror = function(message, source, lineno) {
    addError(String(message), source, lineno);
    // Don't suppress — let it also appear in console
    return false;
  };

  window.addEventListener('unhandledrejection', function(e) {
    const msg = e.reason instanceof Error ? e.reason.message : String(e.reason);
    addError('Promise: ' + msg);
  });
})();

// ---------------------------------------------------------------------------
// CONSTRAINT TYPE DEFINITIONS
// ---------------------------------------------------------------------------

const CT = {
  ALIGN_TOP:      { label: 'Obere Kanten ausrichten (Parallel)', axis: 'y', defaultPriority: 1, needsB: true,  needsVal: false },
  ALIGN_BOTTOM:   { label: 'Untere Kanten ausrichten (Parallel)', axis: 'y', defaultPriority: 1, needsB: true,  needsVal: false },
  ALIGN_LEFT:     { label: 'Linke Kanten ausrichten (Parallel)',  axis: 'x', defaultPriority: 1, needsB: true,  needsVal: false },
  ALIGN_RIGHT:    { label: 'Rechte Kanten ausrichten (Parallel)', axis: 'x', defaultPriority: 1, needsB: true,  needsVal: false },
  ALIGN_CENTER_V: { label: 'Vertikale Mitten ausrichten',         axis: 'y', defaultPriority: 1, needsB: true,  needsVal: false },
  ALIGN_CENTER_H: { label: 'Horizontale Mitten ausrichten',       axis: 'x', defaultPriority: 2, needsB: true,  needsVal: false },
  WALL_CENTER_H:        { label: 'Auf Wand horizontal zentriert',          axis: 'x', defaultPriority: 2, needsB: false, needsVal: false },
  FIXED_BOTTOM_FLOOR:   { label: 'Unterkante Abstand vom Boden',           axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
  FIXED_TOP_CEILING:    { label: 'Oberkante Abstand von Decke',            axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
  OFFSET_LEFT_EDGE:     { label: 'Linke Kante B = Linke Kante A + Versatz', axis: 'x', defaultPriority: 2, needsB: true, needsVal: true, valLabelKey: 'offset' },
  CENTER_ON_FRAME_H:    { label: 'B horizontal zentriert über A',           axis: 'x', defaultPriority: 2, needsB: true, needsVal: false },
  GAP_H: { label: 'Horizontaler Abstand fixiert', axis: 'x', defaultPriority: 2, needsB: true, needsVal: true, valLabelKey: 'distance' },
  GAP_V: { label: 'Vertikaler Abstand fixiert',   axis: 'y', defaultPriority: 2, needsB: true, needsVal: true, valLabelKey: 'distance' },
  // Phase 4 (Cassowary): rules that couple more than one unknown.
  EQUAL_GAPS_H:    { label: 'Gleiche Abstände horizontal (A→B = C→D)', axis: 'x', defaultPriority: 2, needsB: true, needsCD: true, needsVal: false },
  EQUAL_GAPS_V:    { label: 'Gleiche Abstände vertikal (A→B = C→D)',   axis: 'y', defaultPriority: 2, needsB: true, needsCD: true, needsVal: false },
  SYMMETRIC_H:     { label: 'Symmetrisch gespiegelt',                   axis: 'x', defaultPriority: 2, needsB: true, needsVal: false },
  CENTER_AT_FLOOR: { label: 'Mitte auf Höhe über Boden',                axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
  MIN_DIST_EDGE:   { label: 'Mindestabstand zum Wandrand',              axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
};

/** Get dynamic valLabel for a constraint type, incorporating current unit */
function getCtValLabel(ctDef) {
  if (!ctDef || !ctDef.valLabelKey) return '';
  const unit = WandUnits.unitLabelParen();
  if (ctDef.valLabelKey === 'distance') return `Abstand ${unit}`;
  if (ctDef.valLabelKey === 'offset') return `Versatz ${unit}`;
  return unit;
}

const FRAME_COLORS = [
  '#4361ee','#e63946','#2a9d8f','#e9c46a','#f4a261',
  '#9b5de5','#00b4d8','#e76f51','#57cc99','#c77dff',
];

// ---------------------------------------------------------------------------
// APP STATE
// ---------------------------------------------------------------------------

const state = window.state = {
  wall: { width: 430, height: 242, type: 'flat', staircase: { inputMode: 'points', startXcm: 0, startYcm: 201.5, endXcm: 430, endYcm: 72.5, runCm: 430, riseCm: 129, diagonalLengthCm: 449, risePercent: 30, direction: 'ascending', safetyDistanceCm: 20, showSafetyLine: true, showSafetyBand: true, snapToSafetyLine: true }, zones: [], hanging: { method: 'drill', railYCm: 3, cordMaxKg: null, railMaxKgPerM: null } },
  frameTypes: [],   // Array<FrameType>
  frames: [],       // Array<Frame>
  constraints: [],
  decisions: [],          // conflict-resolution log (conflicts.js), persisted
  variants: [],          // named layout variants (variants.js), persisted
  activeVariantId: null,
  rooms: [],             // rooms and walls of the project (walls.js), persisted;
  walls: [],             // the open wall is this state itself (its data: null)
  activeWallId: null,
  guides: [],
  guideLocks: [],
  selectedFrameId: null,
  selectedFrameIds: new Set(),
  marquee: null,
  selectedTypeId: null,
  selectedGuideId: null,
  nextFrameId: 1,
  nextConstraintId: 1,
  nextTypeId: 1,
  nextGuideId: 1,
  nextGuideLockId: 1,

  view: { pxPerCm: 1.5, panX: 40, panY: 40, zoom: 1.0 },
  drag: null,
  isPanning: false,
  panStart: null,

  showConstraintLines: true,
  showDrillPoints: true,
  showDimensions: true,
  showImages: true,
  snapGuides: { x: null, y: null },
  violations: [],
  history: [],
  historyIndex: -1,

  // Groups
  groups: [],
  nextGroupId: 1,
  selectedGroupId: null,

  // Project settings
  projectSettings: {
    unitSystem: 'metric', // 'metric' | 'imperial'
  },

  // Image pool / Bildpool — project-level image library used by the bottom strip.
  // Each asset references an IndexedDB blob via imageId; the strip stores only
  // metadata + a small JPEG thumbnailDataUrl.
  imageAssets: [],

  // Transient UI state (NOT serialised in undo history or project JSON)
  ui: {
    imageStripExpanded: false,
    imageStripFilter:   'all',   // 'all' | 'unused' | 'used'
    selectedAssetId:    null,
  },
};

// ---------------------------------------------------------------------------
// FRAME TYPE HELPERS
// ---------------------------------------------------------------------------

function createFrameType(overrides = {}) {
  const base = {
    id: 'ft' + state.nextTypeId++,
    source: 'project',
    name: 'Neuer Typ',
    shape: 'rectangle',
    shortSide: 50,
    longSide: 70,
    outerWidthCm: 50,
    outerHeightCm: 70,
    imageWidthCm: null,
    imageHeightCm: null,
    brand: '',
    model: '',
    notes: '',
    mountPreset: 'single-center',
    // Mounts defined in portrait orientation: [{fromTop: cm, fromLeft: cm}]
    // In landscape the hardware is re-attached at the top (see getTypeMounts).
    mounts: null,  // null = legacy single centered mount
    // Legacy fields (kept for backward compat)
    mountOffsetPortrait: 10,
    mountOffsetLandscape: 10,
    ...overrides,
  };
  // Legacy callers pass only shortSide/longSide. Without this the default
  // outerWidthCm/outerHeightCm above (50 × 70) would win in normalize().
  if (overrides.outerWidthCm  == null && overrides.shortSide != null) base.outerWidthCm  = overrides.shortSide;
  if (overrides.outerHeightCm == null && overrides.longSide  != null) base.outerHeightCm = overrides.longSide;
  // With explicit hardware the legacy default landscape offset (10) must not
  // be read as a landscape drop — only an explicit value counts.
  if (overrides.hardware && overrides.mountOffsetLandscape === undefined) delete base.mountOffsetLandscape;
  // Run the new normaliser so legacy or partial input still produces a
  // fully-shaped frame type (preserves both legacy and new fields).
  if (window.WandFrameTypes) {
    return WandFrameTypes.normalize(base, { source: base.source });
  }
  return base;
}

/**
 * Get resolved mount points for a frame type as [{x, y}] in cm.
 * Mounts are defined in portrait (shortSide × longSide).
 *
 * Landscape: hanging hardware is re-attached at the (new) top edge — it is
 * NOT rotated with the frame. A centred mount stays centred, side mounts
 * (D-rings) keep their inset from the nearest side edge, and the drop from
 * the top edge is the type's landscapeDropCm (default: the portrait drop).
 */
function getTypeMounts(ft, orientation, width, height) {
  const portrait = orientation !== 'landscape';
  if (ft.hardware && ft.hardware.type === 'edge-only') return [];

  if (ft.mounts && ft.mounts.length > 0) {
    if (portrait) {
      return ft.mounts.map(m => ({ x: m.fromLeft, y: m.fromTop }));
    }
    const wP = ft.shortSide, wL = ft.longSide, hL = ft.shortSide;
    const top0 = ft.mounts[0].fromTop;
    const drop = ft.landscapeDropCm != null ? ft.landscapeDropCm : top0;
    return ft.mounts.map(m => {
      let x;
      if (Math.abs(m.fromLeft - wP / 2) < 0.01) x = wL / 2;
      else if (m.fromLeft < wP / 2)             x = m.fromLeft;
      else                                      x = wL - (wP - m.fromLeft);
      const y = Math.min(hL, Math.max(0, drop + (m.fromTop - top0)));
      return { x, y };
    });
  }

  // Legacy fallback: single centered mount
  const yOff = portrait
    ? ft.mountOffsetPortrait
    : (ft.landscapeDropCm != null ? ft.landscapeDropCm : ft.mountOffsetLandscape);
  return [{ x: width / 2, y: yOff }];
}

/** Look up a frame type by ID across all sources (project, user library, system). */
function getFrameType(id) {
  if (!id) return null;
  // Check project first (wins on ID collision per spec)
  const local = state.frameTypes.find(t => t.id === id);
  if (local) return local;
  if (window.WandFrameTypes) {
    return WandFrameTypes.findFrameType(id, state);
  }
  return null;
}

// Apply a frame type + orientation to a frame instance (overwrites dimensions).
// V1 semantics per spec: copy dimensions / shape / mounts INTO the frame so
// later changes to the frame type do not silently mutate existing frames.
function applyTypeToFrame(frame, typeId, orientation) {
  if (typeId) delete frame.kind;                             // a frame type makes it a framed picture (kind.js)
  const same = !!typeId && frame.frameTypeId === typeId;
  frame.frameTypeId = typeId || null;
  if (orientation) frame.orientation = orientation;

  const ft = typeId ? getFrameType(typeId) : null;
  if (!ft) return;
  if (!same) delete frame.depthCm;                           // another frame has its own depth; the same one, only turned, keeps what was set for this picture

  const portrait = frame.orientation !== 'landscape';
  frame.width       = portrait ? ft.shortSide  : ft.longSide;
  frame.height      = portrait ? ft.longSide   : ft.shortSide;
  // Copy shape onto the instance so it renders/exports correctly even if
  // the source frame type later disappears (e.g. user library was deleted).
  frame.shape = ft.shape || 'rectangle';

  // Apply multi-mount points from type
  const typeMounts = getTypeMounts(ft, frame.orientation, frame.width, frame.height);
  frame.mounts = typeMounts;
  frame.mountOffset = typeMounts[0] ? typeMounts[0].y : ft.mountOffsetPortrait;
  // Copy the hanging hardware too (hardware.js) — status and plan kind are
  // read from the frame, like the mounts.
  frame.hardware = ft.hardware ? { ...ft.hardware } : null;
  // Re-enforce staircase lock after dimension change
  if (frame.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(frame);
}

// ---------------------------------------------------------------------------
// FRAME HELPERS
// ---------------------------------------------------------------------------

function createFrame(overrides = {}) {
  const id = 'f' + state.nextFrameId++;
  const f = {
    id,
    name: 'Rahmen ' + (state.frames.length + 1),
    frameTypeId: null,
    orientation: 'portrait',
    width: 50,
    height: 70,
    shape: 'rectangle',  // 'rectangle' | 'square' | 'circle' | 'oval' — copied from type on apply
    mountOffset: 10,   // legacy single mount y-offset (kept for compat)
    mounts: null,      // [{x: cm from left, y: cm from top}] or null = use mountOffset
    x: 20 + Math.random() * 80,
    y: 20 + Math.random() * 60,
    color: FRAME_COLORS[state.frames.length % FRAME_COLORS.length],
    locked: false,
    staircaseLineLocked: false,
    weightKg: null,    // own weight for the rail load check; null = use the type's / unknown
    work: null,        // work data (artist, title, …) — works.js
    imageDataUrl: null,
    imageId: null,
    imageAssetId: null,        // Reference into state.imageAssets (Bildpool)
    thumbnailDataUrl: null,
    ...overrides,
  };
  if (!f.shape) f.shape = 'rectangle';
  delete f._top;               // a copy is a new picture: it lies on top (drawOrder)
  return f;
}

/**
 * Get the renderable image URL for a frame, supporting both:
 *   - New path: frame.imageId → Object URL via WandLocalImages cache
 *   - Legacy path: frame.imageDataUrl (base64 data URL)
 *
 * Returns the URL string synchronously, or null if the image is not
 * yet loaded from IndexedDB. When null is returned for a frame with
 * an imageId, an async load is triggered and render() is called
 * once the URL is ready.
 */
function getFrameImageUrl(f) {
  // 1) Pool path: frame.imageAssetId resolves through state.imageAssets to an imageId.
  if (f.imageAssetId && window.WandImagePool) {
    const asset = WandImagePool.getAsset(f.imageAssetId);
    if (asset && asset.imageId && window.WandLocalImages) {
      const cached = WandLocalImages.getCachedObjectUrl(asset.imageId);
      if (cached) return cached;
      _imageComes(asset.imageId);
      return null;
    }
  }
  // 2) Legacy IndexedDB-backed image
  if (f.imageId && window.WandLocalImages) {
    const cached = WandLocalImages.getCachedObjectUrl(f.imageId);
    if (cached) return cached;
    _imageComes(f.imageId);
    return null;
  }
  // 3) Legacy base64 path
  return f.imageDataUrl || null;
}

/**
 * A picture whose file is not read yet: drawn once when it is there. However often the wall is drawn meanwhile, one waits for it: with a
 * drawing for each of them every photo that came would ask for all others again, and a saved wall of twelve never finished opening. Those that come together are one drawing.
 */
var _imagesAsked = new Set(), _imagesDue = 0;      // var: render() may run before this line
function _imageComes(id) {
  if (_imagesAsked.has(id)) return;
  _imagesAsked.add(id);
  WandLocalImages.getImageObjectUrl(id).then(url => {
    _imagesAsked.delete(id);
    if (url && !_imagesDue) _imagesDue = setTimeout(() => { _imagesDue = 0; render(); }, 16);
  }, e => { _imagesAsked.delete(id); console.warn('[WandLocalImages]', e); });
}

/** Returns true if this frame has an image (pool, IndexedDB, or legacy data URL). */
function frameHasImage(f) {
  return !!(f.imageAssetId || f.imageId || f.imageDataUrl);
}

// ---------------------------------------------------------------------------
// STAIRCASE (geometry, safety, alignment) → staircase.js
// STAIRCASE UI (wall type controls) → staircase-ui.js
// ---------------------------------------------------------------------------



/** Get resolved mount points for a frame as [{x, y}] in cm (relative to frame top-left) */
function getFrameMounts(f) {
  if (f.mounts && f.mounts.length > 0) return f.mounts;
  return [{ x: f.width / 2, y: f.mountOffset }];
}

/** Mounts that become drill points: none for frames without hanging
 *  hardware ('edge-only', hardware.js). getFrameMounts keeps a nominal
 *  point for code that needs a reference (snapping, frameEdges). */
function getFrameDrillMounts(f, s) {
  if (window.WandHardware && !WandHardware.hasDrillPoints(f, s)) return [];
  return getFrameMounts(f);
}

/** The same points where the HOLE is: with a picture hook the nail sits one hook length above the hanger (mounting.js hookCm), as WandHoles.of
 *  and every sheet have it. For everything that draws a cross or names a height; the hanger itself stays with getFrameDrillMounts. */
function getFrameHoles(f, s = state) {
  if (window.WandRail && WandRail.isRail(s)) return [];               // on cords nothing is drilled for a picture (HK-4); the screws of a ledge are its own
  if (window.WandExport && WandExport.hangs && WandExport.hangs(f, s)) return [];      // its nail is in the wall, and nobody noted with which hook (HK-7)
  const hook = window.WandMounting ? WandMounting.hookCm(s) : 0, mounts = getFrameDrillMounts(f, s);
  return hook ? mounts.map(m => ({ ...m, y: m.y - hook })) : mounts;
}

/** Inspector edits of single drill points turn the frame's hardware into
 *  user-measured free points. */
function _markFrameMountsMeasured(f) {
  f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false };
}

const MAX_MOUNTS = 6;

// ===========================================================================
// AUFHÄNGUNG — per-frame Bohrpunkt override editor (Inspector)
// ---------------------------------------------------------------------------
// Mount points live on the frame instance as `f.mounts: [{x, y}]` (cm,
// relative to the frame's top-left). Edits affect ONLY the selected frame —
// the Rahmentyp definition is never touched. The export model + canvas
// already read through getFrameMounts(f), so changes here flow into Print
// Shop Blueprint, Smart Drill Cards, No Print Guide, and the canvas drill
// markers without any other plumbing.
// ===========================================================================

/** Returns the mounts the current Rahmentyp would derive for this frame's
 *  orientation/size. Returns null if the frame has no usable type. */
function _resolveTypeMountsForFrame(f) {
  if (!f || !f.frameTypeId) return null;
  const ft = getFrameType(f.frameTypeId);
  if (!ft) return null;
  return getTypeMounts(ft, f.orientation, f.width, f.height);
}

/** True if the frame's current mounts deviate from its Rahmentyp baseline.
 *  Frames without a frame type are always considered "custom" because there
 *  is no baseline to compare against. */
function _frameMountsAreCustom(f) {
  const baseline = _resolveTypeMountsForFrame(f);
  if (!baseline) return true;
  const cur = getFrameMounts(f);
  if (baseline.length !== cur.length) return true;
  const TOL = 0.01; // cm — absorbs floating-point noise
  for (let i = 0; i < cur.length; i++) {
    if (Math.abs(cur[i].x - baseline[i].x) > TOL) return true;
    if (Math.abs(cur[i].y - baseline[i].y) > TOL) return true;
  }
  return false;
}

/** Clamp [x, y] inside the frame so a mount can never live outside.
 *  Returns a pair { x, y, clamped } where `clamped` flags whether any axis
 *  was adjusted. */
function _clampMountToFrame(f, x, y) {
  const cx = Math.max(0, Math.min(x, f.width));
  const cy = Math.max(0, Math.min(y, f.height));
  return { x: cx, y: cy, clamped: (cx !== x || cy !== y) };
}

/** Render the Aufhängung editor for the selected frame. Replaces the old
 *  read-only `renderFrameMountsReadonly` flow. Inputs go through WandUnits
 *  so cm/imperial display is consistent with the rest of the inspector. */
function renderMountEditor(f) {
  const list      = document.getElementById('fe-mounts-list');
  const sourceEl  = document.getElementById('fe-mounts-source');
  const addBtn    = document.getElementById('fe-mounts-add');
  const resetBtn  = document.getElementById('fe-mounts-reset');
  const labelEl   = document.getElementById('fe-mounts-label');
  if (!list) return;

  const mounts = getFrameDrillMounts(f);

  if (labelEl) labelEl.textContent = 'Aufhängung';

  // Source pill
  if (sourceEl) {
    if (!f.frameTypeId) {
      sourceEl.textContent = 'Frei (kein Rahmentyp)';
      sourceEl.classList.add('is-custom');
      sourceEl.style.display = '';
    } else if (_frameMountsAreCustom(f)) {
      sourceEl.textContent = 'Benutzerdefiniert';
      sourceEl.classList.add('is-custom');
      sourceEl.style.display = '';
    } else {
      sourceEl.textContent = 'Vom Rahmentyp';
      sourceEl.classList.remove('is-custom');
      sourceEl.style.display = '';
    }
    if (window.WandHardware) {
      const hw = f.hardware;
      const st = WandHardware.frameStatus(f);
      const kind = hw ? WandHardware.SHORT_LABELS[hw.type] : 'Standardwert';
      sourceEl.textContent += ` · ${kind} · ${WandHardware.STATUS_LABELS[st]}`;
      sourceEl.dataset.hwStatus = st;
    }
  }
  if (!mounts.length) {
    list.innerHTML = '<div class="mount-editor-empty">Keine Bohrpunkte — dieses Bild wird nur über seine Rahmenkanten geplant.</div>';
    if (addBtn) addBtn.disabled = false;
    if (resetBtn) resetBtn.disabled = !f.frameTypeId;
    return;
  }

  // Mount rows
  const canRemove = mounts.length > 1;
  list.innerHTML = mounts.map((m, i) => {
    const id = 'D' + String(i + 1).padStart(2, '0');
    return `
      <div class="mount-editor-block" data-mount-idx="${i}">
        <div class="mount-editor-header">
          <span class="mount-editor-id">${id}</span>
          <button type="button" class="mount-editor-remove" data-mount-action="remove" data-mount-idx="${i}"
                  title="Bohrpunkt entfernen" aria-label="Bohrpunkt entfernen"
                  ${canRemove ? '' : 'disabled'}>×</button>
        </div>
        <div class="mount-editor-fields">
          <label for="fe-mount-${i}-x">Von links</label>
          <input id="fe-mount-${i}-x" type="number" step="0.1" min="0"
                 data-mount-idx="${i}" data-mount-field="x"
                 inputmode="decimal" autocomplete="off">
          <label for="fe-mount-${i}-y">Von oben</label>
          <input id="fe-mount-${i}-y" type="number" step="0.1" min="0"
                 data-mount-idx="${i}" data-mount-field="y"
                 inputmode="decimal" autocomplete="off">
        </div>
      </div>`;
  }).join('');

  // Set values via WandUnits so display unit (cm/imperial) is honored.
  // Zuhause: a figure nobody measured is not shown as one (home-nail.js).
  const asks = _asksForNail();
  mounts.forEach((m, i) => {
    for (const a of ['x', 'y']) {
      const el = document.getElementById(`fe-mount-${i}-${a}`);
      if (asks && !WandNail.knows(f, i, a) && (a === 'y' || mounts.length > 1 || WandNail.side(f) != null)) { WandUnits.setInputValue(el, null); el.placeholder = 'messen'; }
      else WandUnits.setInputValue(el, asks && a === 'x' && mounts.length === 1 && WandNail.side(f) == null ? f.width / 2 : m[a]);
    }
  });

  // Actions
  if (addBtn)   addBtn.disabled   = mounts.length >= MAX_MOUNTS;
  if (resetBtn) resetBtn.disabled = !f.frameTypeId;
}

const _asksForNail = () => !!(window.WandHome && WandHome.on() && window.WandNail);

/** Apply a mount-editor change: clamp, write to f.mounts, save history,
 *  refresh canvas + inspector. Returns true if the value was clamped so the
 *  caller can show a subtle toast. */
function _applyMountEdit(f, idx, field, rawCm) {
  if (!f) return false;
  const mountsCopy = getFrameMounts(f).map(m => ({ x: m.x, y: m.y }));
  if (!mountsCopy[idx]) return false;
  let val = parseFloat(rawCm);
  if (!isFinite(val)) val = mountsCopy[idx][field];
  const before = { x: mountsCopy[idx].x, y: mountsCopy[idx].y };
  if (field === 'x') {
    const c = _clampMountToFrame(f, val, before.y);
    mountsCopy[idx].x = c.x; mountsCopy[idx].y = c.y;
    f.mounts = mountsCopy;
    return c.clamped || (Math.abs(c.x - val) > 1e-6);
  } else if (field === 'y') {
    const c = _clampMountToFrame(f, before.x, val);
    mountsCopy[idx].x = c.x; mountsCopy[idx].y = c.y;
    f.mounts = mountsCopy;
    return c.clamped || (Math.abs(c.y - val) > 1e-6);
  }
  return false;
}

/** Append a new Bohrpunkt to the selected frame, default-positioned at the
 *  horizontal center and the existing first mount's Y (or 10 cm fallback). */
function _addMountToFrame(f) {
  if (!f) return false;
  const cur = getFrameDrillMounts(f);
  if (cur.length >= MAX_MOUNTS) return false;
  const next = {
    x: f.width / 2,
    y: (cur[0] && isFinite(cur[0].y)) ? cur[0].y : Math.min(10, f.height),
  };
  // Clamp defensively (frame might be smaller than 10 cm)
  const c = _clampMountToFrame(f, next.x, next.y);
  next.x = c.x; next.y = c.y;
  const copy = cur.map(m => ({ x: m.x, y: m.y })), known = _asksForNail() && cur.map((m, i) => ({ x: WandNail.knows(f, i, 'x'), y: WandNail.knows(f, i, 'y') }));
  copy.push(next);
  f.mounts = copy;
  if (known) WandNail.keep(f, known, k => (k < cur.length ? k : null)); else _markFrameMountsMeasured(f);
  return true;
}

/** Remove the indexed Bohrpunkt; refuses to remove the last remaining one. */
function _removeMountFromFrame(f, idx) {
  if (!f) return false;
  const cur = getFrameMounts(f);
  if (cur.length <= 1) return false;
  if (idx < 0 || idx >= cur.length) return false;
  const copy = cur.map(m => ({ x: m.x, y: m.y })), known = _asksForNail() && cur.map((m, i) => ({ x: WandNail.knows(f, i, 'x'), y: WandNail.knows(f, i, 'y') }));
  copy.splice(idx, 1);
  f.mounts = copy;
  if (known) WandNail.keep(f, known, k => (k < idx ? k : k + 1)); else _markFrameMountsMeasured(f);
  return true;
}

/** Reset frame mounts to the Rahmentyp baseline. No-op if frame has no type. */
function _resetMountsFromType(f) {
  if (!f) return false;
  const baseline = _resolveTypeMountsForFrame(f);
  if (!baseline) return false;
  f.mounts = baseline.map(m => ({ x: m.x, y: m.y }));
  const ft = getFrameType(f.frameTypeId);
  f.hardware = ft && ft.hardware ? { ...ft.hardware } : null;
  return true;
}

// ─── Bind mount editor (delegated, idempotent) ─────────────────────────────
(function bindMountEditor() {
  const root = document.getElementById('fe-mounts-section');
  if (!root || root._wandMountBound) return;
  root._wandMountBound = true;

  const subtleToast = (msg) => {
    if (typeof showSelectionBlockedToast === 'function') {
      showSelectionBlockedToast({ message: msg });
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg);
    }
  };

  // change → commit value (clamped) and refresh
  root.addEventListener('change', (e) => {
    const inp = e.target.closest('input.mount-editor-input, [data-mount-field]');
    if (!inp || !inp.dataset || inp.dataset.mountField == null) return;
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f) return;
    const idx   = parseInt(inp.dataset.mountIdx, 10);
    const field = inp.dataset.mountField;
    const cm    = WandUnits.getInputValue(inp.id);
    if (!Number.isFinite(cm)) { WandUnits.sayUnread(inp); refreshUI(); return; }      // no figure, or emptied: nothing was measured (MZ-1)
    const clamped = _applyMountEdit(f, idx, field, cm);
    if (_asksForNail() && !WandHardware.isMeasured(f)) WandNail.typed(f, idx, field); else _markFrameMountsMeasured(f);
    applyAndCommit();
    saveToHistory();
    refreshUI();
    if (clamped) subtleToast('Bohrpunkt wurde innerhalb des Rahmens gehalten.');
  });

  // click → add / remove / reset
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mount-action], #fe-mounts-add, #fe-mounts-reset');
    if (!btn) return;
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f) return;

    if (btn.id === 'fe-mounts-add') {
      if (!_addMountToFrame(f)) return;
    } else if (btn.id === 'fe-mounts-reset') {
      if (!_resetMountsFromType(f)) return;
    } else if (btn.dataset.mountAction === 'remove') {
      const idx = parseInt(btn.dataset.mountIdx, 10);
      if (!_removeMountFromFrame(f, idx)) return;
    } else {
      return;
    }
    applyAndCommit();
    saveToHistory();
    refreshUI();
  });
})();

function getFrame(id) { return state.frames.find(f => f.id === id); }

function frameEdges(f) {
  const mounts = getFrameMounts(f);
  const m0 = mounts[0]; // primary mount (used for legacy single-drill references)
  return {
    left:    f.x,
    right:   f.x + f.width,
    top:     f.y,
    bottom:  f.y + f.height,
    centerX: f.x + f.width  / 2,
    centerY: f.y + f.height / 2,
    drillX:  f.x + m0.x,
    drillY:  f.y + m0.y,
    mounts:  mounts, // all mount points [{x, y}] relative to frame
  };
}

function drillFromFloor(f) { return state.wall.height - frameEdges(f).drillY; }
function drillFromRight(f)  { return state.wall.width  - frameEdges(f).drillX; }

// ---------------------------------------------------------------------------
// CONSTRAINT SOLVER
// ---------------------------------------------------------------------------

// Dispatch to the project's solver: Cassowary/kiwi (default,
// solver-kiwi.js) or legacy propagation (projectSettings.solver = 'legacy').
// No picture gets out of the way of another: who may move in a step is decided in solver-kiwi.js
// (`WandSolver.movers`), legacy never pushes. passThrough: a drag by hand, over windows as well.
function solve(movedFrameIds = null, passThrough = false) {
  const moved = Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : []), last = state.ui && state.ui._lastSolvedPos, r = _solveShaped(moved, passThrough, last);
  return _together(moved, passThrough, isStaircaseWall() ? _onItsLine(moved, passThrough, r, last) : r, last);
}
/**
 * Several in the hand, and one of them or one that a fixed distance brings along reaches the edge of the wall or the slope of the ceiling: these belong to the block in the hand,
 * so all of it stops there, as at a window and as with the mouse at the edge. Before, the arrow keys (and the mouse at a slope) pushed the others on into those that stood.
 * What another rule or the line of the stairs holds stays behind alone (owner: "Die anderen gehen weiter").
 */
function _together(moved, passThrough, r, last) {
  const own = _own(moved), was = _then.at;
  // A window stops all of them by itself, but not the one that goes along the line of the stairs (RB-3).
  const halt = isStaircaseWall() && (r.stop || []).length > 0 && own.some(id => getFrame(id).staircaseLineLocked);
  if (own.length < 2 || !(halt || (r.edge || r.high || []).length)) return r;
  const F = moved.map(getFrame), hand = F.filter(f => own.includes(f.id) && !f.locked), fixed = f => f.staircaseLineLocked && isStaircaseWall();
  if (!F.every(f => was.has(f.id) && was.get(f.id).width === f.width && was.get(f.id).height === f.height)) return r;
  const by = k => hand.filter(f => k === 'x' || !fixed(f)).map(f => f[k] - was.get(f.id)[k]), way = { x: by('x'), y: by('y') };
  if (['x', 'y'].some(k => way[k].some(v => Math.abs(v - way[k][0]) > 0.02))) return r;      // each to a place of its own
  const there = (q, f) => (q.solved ? q.pos[f.id] : f);
  // `_onItsLine` names only the one on the line of the stairs: that one, and whoever came to a stop with it, counts where it really stands at the edge.
  const line = r.line || [], stops = [...(r.edge || []), ...(r.high || [])], beyond = f => ['x', 'y'].some(k => way[k].length && (f[k] - there(r, f)[k]) * Math.sign(way[k][0]) > 0.005 && ((halt && k === 'x') || _atEdge({ ...f, ...there(r, f) }, k)));
  const at = F.filter(f => (stops.includes(f.id) && !line.includes(f.id)) || ((line.length || halt) && beyond(f))).map(f => f.id);
  if (!at.length) return r;
  const { rules } = _rulesNow(moved), block = getDistanceClusterForFrames(at, getBindingDistanceRules(moved)), short = {}, stood = {}, least = (f, k) => (way[k].length ? (f[k] - there(r, f)[k]) * Math.sign(way[k][0]) : 0);
  // Who is held at the edge: the one it hangs on, and those tied to them along this axis. A chosen one tied to those only the other way went on as well as any other.
  const on = _ksHangsOn(getBindingDistanceRules(moved), own, new Set(moved.filter(id => !own.includes(id)))), party = at.flatMap(id => { const up = []; for (let q = id; q; q = on.get(q)) up.push(q); return up; });
  for (const k of ['x', 'y']) { const by = WandSolver.tied({ constraints: rules.filter(c => WandRules.axis(c, CT) === k) }, party), held = hand.filter(f => block.includes(f.id) && (by.has(f.id) || (r.high || []).length)); short[k] = Math.max(0, ...held.map(f => least(f, k))); stood[k] = held.filter(f => least(f, k) > short[k] - 0.005); }
  const rest = F.filter(f => !f.locked);
  if (!['x', 'y'].some(k => short[k] >= 0.005 && hand.some(f => (k === 'x' || !fixed(f)) && least(f, k) < short[k] - 0.005))) return r;
  const asked = rest.map(f => [f, f.x, f.y]), ui = state.ui = state.ui || {}, after = ui._lastSolvedPos;
  for (const f of rest) { for (const k of ['x', 'y']) if (way[k].length) f[k] -= Math.sign(way[k][0]) * Math.min(Math.max(0, (f[k] - was.get(f.id)[k]) * Math.sign(way[k][0])), short[k]); if (fixed(f)) enforceStaircaseLineLock(f); }
  try {
    ui._lastSolvedPos = last;
    const n = _solveShaped(moved, passThrough, last), q = isStaircaseWall() ? _onItsLine(moved, passThrough, n, last) : n;
    if (!['x', 'y'].every(k => short[k] < 0.005 || stood[k].every(f => Math.abs(there(q, f)[k] - there(r, f)[k]) < 0.05))) { ui._lastSolvedPos = after; return r; }
    return { ...q, pos: { ...q.pos, ...Object.fromEntries(F.map(f => { const p = there(q, f); return [f.id, { x: p.x, y: p.y }]; })) }, solved: true, edge: line.length ? at : r.edge, high: r.high, stop: r.stop, line: r.line };
  } finally { for (const [f, x, y] of asked) { f.x = x; f.y = y; } }
}
function _solveShaped(moved, passThrough, last) {
  const r = _solveOnWall(moved, passThrough);
  return moved.length && window.WandShape && WandShape.slope(state.wall) ? _underSlope(moved, passThrough, r, last) : r;
}

/** How far (cm) a picture sticks out above the slope; below 0: how far it still may go up. */
const _aboveSlope = f => (WandShape.reach(f) || { cm: -Infinity }).cm;

/**
 * The solvers know the wall as a rectangle. Here the slope counts as its edge does (FR-1): the picture in the hand goes over it when it is sent
 * there, and its card says so; one that a rule brings along does not, so the hand goes only as far as that one has room, sideways and in
 * height each for itself. Only those a rule ties to it are held. `high` (also in `edge`): who reached the slope. Another size is answered by _refusedSize.
 */
function _underSlope(moved, passThrough, r, last) {
  const was = _then.at, own = _own(moved), F = moved.map(getFrame);
  if (state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c))) return r;      // a new figure for a rule: refused as a whole (commitInlineGapEdit)
  if (!F.every(f => f && was.has(f.id) && was.get(f.id).width === f.width && was.get(f.id).height === f.height)) return r;
  const there = (q, f) => (q.pos[f.id] && (q.solved || !moved.includes(f.id)) ? { ...f, x: q.pos[f.id].x, y: q.pos[f.id].y } : f);
  const along = state.frames.filter(f => !own.includes(f.id) && was.has(f.id)), up = (q, f) => _aboveSlope(there(q, f)) - Math.max(0, _aboveSlope({ ...f, ...was.get(f.id) }));
  const high = along.filter(f => up(r, f) > 0.05).map(f => f.id), tied = high.length && WandSolver.tied(state, high), go = high.length ? F.filter(f => tied.has(f.id)) : [];
  if (!go.length) return r;
  const asked = go.map(f => ({ x: f.x, y: f.y })), ui = state.ui = state.ui || {}, from = f => was.get(f.id), far = k => go.some((f, i) => Math.abs(asked[i][k] - from(f)[k]) > 0.005);
  const put = part => go.forEach((f, i) => { for (const k of ['x', 'y']) f[k] = from(f)[k] + (asked[i][k] - from(f)[k]) * part[k]; });
  const go_ = part => {
    put(part); ui._lastSolvedPos = last;
    const q = _solveOnWall(moved, passThrough), at = moved.map(id => [id, there(q, getFrame(id))]);
    return { q: { ...q, pos: { ...q.pos, ...Object.fromEntries(at.map(([id, p]) => [id, { x: p.x, y: p.y }])) }, solved: true }, up: Math.max(...along.map(f => up(q, f))), last: ui._lastSolvedPos };
  };
  const ways = [far('x') && (t => ({ x: t, y: 1 })), far('y') && (t => ({ x: 1, y: t }))].filter(Boolean), both = t => ({ x: t, y: t });
  const least = way => {                                   // the farthest it can go this way
    let lo = 0, hi = 1, a = go_(way(0)), top = Math.max(...high.map(id => up(r, getFrame(id))));
    if (a.up > 0.05) return null;
    const start = a, short = t => Math.max(...go.map((f, i) => Math.hypot(...['x', 'y'].map(k => (asked[i][k] - from(f)[k]) * (1 - way(t)[k])))));
    for (let i = 0; i < 16 && a.up < -0.01 && short(lo) - short(hi) > 0.005; i++) {      // the slope is straight: mostly there with the second try
      const t = lo + (hi - lo) * Math.min(0.95, Math.max(0.05, -a.up / (top - a.up))), m = go_(way(t));
      if (m.up > 0) { hi = t; top = m.up; } else { lo = t; a = m; }
    }
    return short(0) - short(lo) < 0.06 ? { ...start, short: short(0) } : { ...a, short: short(lo) };      // it stands there already: no hair farther, no undo step
  };
  const best = ways.map(least).filter(Boolean).sort((p, q) => p.short - q.short)[0] || (ways.length > 1 && least(both)) || null;
  go.forEach((f, i) => Object.assign(f, asked[i]));
  if (!best) { ui._lastSolvedPos = r.solved ? r.pos : last; return r; }
  ui._lastSolvedPos = best.last;
  return { ...best.q, edge: [...new Set([...(best.q.edge || []), ...high])], high };
}

/** Fixed to the line of the staircase, does this picture hang beside it? Not before the first step or behind the last one: there is no line. `tol` in cm. */
function _offLine(f, tol = _DROP_TOL) {
  if (!f.staircaseLineLocked || f.locked || !isStaircaseWall()) return false;
  const line = { ...f, y: NaN };
  enforceStaircaseLineLock(line);
  return Math.abs(line.y - f.y) > tol;
}
/** Those fixed to the line that hung on it before this step. */
const _lineFrames = () => (!isStaircaseWall() ? [] : state.frames.filter(f => { const w = f.staircaseLineLocked && !f.locked && _then.at.get(f.id); return !!w && _onStairLine({ ...f, ...w }); }));
/** What this step moved or gave another size goes back onto the line it is fixed to, at its new x. A locked one never moves. */
function _toItsLine(frames) {
  if (isStaircaseWall()) for (const f of frames) { const t = f.staircaseLineLocked && !f.locked && _then.at.get(f.id); if (t && ['x', 'y', 'width', 'height'].some(k => Math.abs(f[k] - t[k]) > 0.005)) { enforceStaircaseLineLock(f); if (Math.abs(f.y - t.y) < 1e-6) f.y = t.y; } }      // where it was: exactly there, so it is no undo step
}

/** Of these those that go up or down only as the line of the staircase does: fixed to it, or hanging at a fixed distance on one that is. `before` as below. */
function _byTheLine(ids, own, before) {
  const is = id => { const f = getFrame(id); return !!f && !!f.staircaseLineLocked && !f.locked && _onStairLine({ ...f, ...before(id) }); };
  if (!isStaircaseWall() || !ids.some(is)) return new Set();
  const on = _ksHangsOn(getBindingDistanceRules(own), [...own].sort((a, b) => is(b) - is(a)), new Set(ids.filter(id => !own.includes(id))));
  return new Set(ids.filter(id => { let by = id; while (by && !is(by)) by = on.get(by); return !!by; }));
}

/**
 * One that is fixed to the line goes up or down only as the line does. What hangs on it at a fixed distance goes no other way (RG-2: it wandered off by itself).
 * `before`: where a picture hung before the step. Also during a drag, where the pictures are put to their places by hand.
 */
function _withTheFixed(moved, own, before) {
  const along = isStaircaseWall() ? moved.filter(id => !own.includes(id)) : [], is = id => { const f = getFrame(id); return !!f && !!f.staircaseLineLocked && !f.locked && !!before(id) && _onStairLine({ ...f, ...before(id) }); };
  if (!along.length || !moved.some(is)) return;
  // Where two in the hand are equally near, the fixed one counts.
  const on = _ksHangsOn(getBindingDistanceRules(own), [...own].sort((a, b) => is(b) - is(a)), new Set(along));
  for (const id of along) {
    let by = on.get(id);
    while (by && !is(by)) by = on.get(by);
    const f = getFrame(id);
    if (by && before(id) && !is(id) && Math.abs(f.y - before(id).y) > 0.005) f.y = before(id).y + getFrame(by).y - before(by).y;
  }
}

/**
 * The solvers do not know the line of a staircase either. A picture fixed to it stays on it whatever the hand does (owner: "Regeln bleiben intakt, man muss sie
 * vorher lösen"): one that a rule brings along sideways slides along the line, and where a rule or a window would keep one beside it, the hand goes only as far
 * as all of them stay on it. Sent sideways the picture in the hand takes the height its rule gives it there, as when the fixed one is dragged itself. Several in
 * the hand: only those tied to it are held. Where a rule that is on but not met would tear one off in any case (the older reckoning lets it rest until somebody
 * moves), all it ties together stay. `line`: who only came along and would have left it. A step without a hand (a new rule) and another size only slide; what is
 * off the line then the caller refuses (applyAndCommit.line).
 */
function _onItsLine(moved, passThrough, r, last) {
  const fixed = _lineFrames(), was = _then.at, own = _own(moved), ui = state.ui = state.ui || {};
  if (!fixed.length || _then.wall !== _wallSize()) return r;
  const there = (q, f, ids = moved) => (q.pos[f.id] && (q.solved || !ids.includes(f.id)) ? { ...f, x: q.pos[f.id].x, y: q.pos[f.id].y } : f), off = q => fixed.filter(f => _offLine(there(q, f), 0.005));
  if (!off(r).length) return r;
  /** Those that came along sideways go to the height of the line there, and the rules are asked again. */
  const slide = q => {
    const ids = [...moved], put = [], meant = _meant;
    let on = q;
    _meant = own.length ? own : _meant;
    try {
      for (let i = 0; i < 3; i++) {
        const more = off(on).filter(f => !moved.includes(f.id));
        if (!more.length) break;
        for (const f of more) { if (!ids.includes(f.id)) { ids.push(f.id); put.push([f, f.x, f.y]); } f.x = there(on, f, moved).x; enforceStaircaseLineLock(f); }
        ui._lastSolvedPos = last;
        const n = _solveShaped(ids, passThrough, last), pos = { ...n.pos };
        if (!n.solved) for (const [f] of put) pos[f.id] = { x: f.x, y: f.y };
        on = { ...n, pos };
      }
    } finally { _meant = meant; for (const [f, x, y] of put) { f.x = x; f.y = y; } }
    return on;
  };
  const free = slide(r);
  if (!off(free).length) return free;
  const F = moved.map(getFrame), bad = off(free), tied = window.WandSolver ? WandSolver.tied(state, bad.map(f => f.id)) : new Set(bad.map(f => f.id)), go = F.filter(f => tied.has(f.id));
  const same = f => was.has(f.id) && was.get(f.id).width === f.width && was.get(f.id).height === f.height;
  if (!moved.length || !F.every(f => same(f) || !tied.has(f.id)) || state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c))) { ui._lastSolvedPos = r.solved ? r.pos : last; return r; }
  const asked = go.map(f => ({ x: f.x, y: f.y })), from = f => was.get(f.id), far = k => go.some((f, i) => !(k === 'y' && fixed.includes(f)) && Math.abs(asked[i][k] - from(f)[k]) > 0.005);      // the height of a fixed one is asked by the line, not by the hand
  const go_ = part => {
    go.forEach((f, i) => { for (const k of ['x', 'y']) f[k] = from(f)[k] + (asked[i][k] - from(f)[k]) * part[k]; if (fixed.includes(f)) enforceStaircaseLineLock(f); });
    ui._lastSolvedPos = last;
    const q = slide(_solveShaped(moved, passThrough, last)), at = moved.map(id => [id, there(q, getFrame(id))]);
    return { q: { ...q, pos: { ...q.pos, ...Object.fromEntries(at.map(([id, p]) => [id, { x: p.x, y: p.y }])) }, solved: true }, ok: !off(q).length, last: ui._lastSolvedPos };
  };
  const ways = [far('x') && (t => ({ x: t, y: 1 })), far('y') && (t => ({ x: 1, y: t }))].filter(Boolean), both = t => ({ x: t, y: t });
  const least = way => {
    const start = go_(way(0)), short = t => Math.max(...go.map((f, i) => Math.hypot(...['x', 'y'].map(k => (asked[i][k] - from(f)[k]) * (1 - way(t)[k])))));
    if (!start.ok) return null;
    let lo = 0, hi = 1, a = start;
    for (let i = 0; i < 16 && short(lo) - short(hi) > 0.005; i++) { const t = (lo + hi) / 2, m = go_(way(t)); if (m.ok) { lo = t; a = m; } else hi = t; }
    if (r.stop && r.stop.length && lo) {                   // the solver lets it touch a window by a hair: right beside it, where it was first stopped if that is as far
      const i = go.findIndex((f, i) => Math.abs(asked[i].x - from(f).x) > 0.005), x = i < 0 ? 0 : (there(r, go[i]).x - from(go[i]).x) / (asked[i].x - from(go[i]).x);
      for (const t of [x, lo - lo * 0.05 / (short(0) - short(lo))]) if (t > 0 && t < 1 && short(t) - short(lo) < 0.06) { const m = go_(way(t)); if (m.ok) { lo = t; a = m; break; } }
    }
    return short(0) - short(lo) < 0.06 ? { ...start, short: short(0) } : { ...a, short: short(lo) };
  };
  /** So far sideways (0 to 1), the fixed ones first: along their line, and the hand at the height its rules give it there. */
  const leads = fixed.filter(f => tied.has(f.id)), along = t => {
    go.forEach((f, i) => { f.x = from(f).x + (asked[i].x - from(f).x) * t; f.y = from(f).y; if (fixed.includes(f)) enforceStaircaseLineLock(f); });
    const put = go.map(f => f.x), rest = leads.map(f => [f, f.x, f.y]), ids = [...leads.map(f => f.id), ...moved.filter(id => !leads.some(f => f.id === id))], meant = _meant;
    ui._lastSolvedPos = last;
    const first = _solveShaped(moved, passThrough, last);
    let q;
    _meant = leads.map(f => f.id);
    try { for (const f of leads) { f.x = there(first, f).x; enforceStaircaseLineLock(f); } ui._lastSolvedPos = last; q = _solveShaped(ids, passThrough, last); q = { ...q, pos: { ...q.pos, ...Object.fromEntries(ids.map(id => { const p = there(q, getFrame(id), ids); return [id, { x: p.x, y: p.y }]; })) }, solved: true }; }
    finally { _meant = meant; for (const [f, x, y] of rest) { f.x = x; f.y = y; } }
    const at = go.map(f => q.pos[f.id]);
    return { q, ok: !off(q).length && at.every((p, i) => Math.abs(p.x - put[i]) < 0.01), last: ui._lastSolvedPos, short: Math.max(...at.map((p, i) => Math.hypot(asked[i].x - p.x, asked[i].y - p.y))) };
  };
  const sideways = () => {
    if (!go.length || !far('x')) return null;
    let a = along(1), no = a;
    if (a.ok) return { ...a, there: true };
    a = along(0);
    if (!a.ok || go.some(f => Math.abs(a.q.pos[f.id].y - from(f).y) > 0.06)) return null;      // its rules are not met here: it would jump
    const start = a, most = Math.max(...go.map((f, i) => Math.abs(asked[i].x - from(f).x)));
    let lo = 0, hi = 1;
    for (let i = 0; i < 16 && (hi - lo) * most > 0.005; i++) { const t = (lo + hi) / 2, m = along(t); if (m.ok) { lo = t; a = m; } else { hi = t; no = m; } }
    return { ...(lo * most < 0.06 ? start : a), no };
  };
  const side = sideways(), all = side && side.there && (side.short < 0.06 || !far('y')) ? [] : ways.map(least).filter(Boolean);
  const best = [...all, side].filter(Boolean).sort((p, q) => p.short - q.short)[0] || (ways.length > 1 && go.length && least(both)) || null;
  go.forEach((f, i) => Object.assign(f, asked[i]));
  const line = bad.map(f => f.id).filter(id => !own.includes(id));
  if (!best) {                                             // a rule that is not met tears it off wherever they go: nobody of them moves
    const pos = { ...r.pos };
    for (const f of moved.map(getFrame)) { const p = there(r, f); pos[f.id] = { x: p.x, y: p.y }; }
    for (const f of state.frames) if (tied.has(f.id) && was.has(f.id)) pos[f.id] = { x: was.get(f.id).x, y: was.get(f.id).y };
    ui._lastSolvedPos = last;
    return { ...r, pos, solved: true, edge: line, stop: [], out: [], line };
  }
  ui._lastSolvedPos = best.last;
  if (best === side) {
    if (side.there && !far('y')) return best.q;            // it got where it was sent, its height comes from the rule
    const no = (side.no && side.no.q) || best.q, edge = no.edge || [], stop = no.stop || [];
    if (edge.length || stop.length) return { ...best.q, edge, stop, high: no.high };
    return { ...best.q, edge: line, line };
  }
  return { ...best.q, edge: [...new Set([...(best.q.edge || []), ...line])], stop: best.q.stop && best.q.stop.length ? best.q.stop : r.stop, line };
}

function _solveOnWall(moved, passThrough) {
  const now = _rulesNow(moved);
  if (window.WandSolver && WandSolver.getSolverId(state) === 'kiwi') return solveWithKiwi(moved, passThrough, now);
  return _legacyWithRules(moved, now);
}

// ---- Rules that are met stay met --------------------------------------------
// Owner, 26.12.2026: "regeln vermeiden das beim ziehen und bei pfeiltasten, regeln bleiben intakt man muss sie vorher lösen".
// A rule that was met before a step is met after it, soft or fixed, under both solvers: the picture goes only as far as its
// rules let it. Of several moved together only the one a rule holds stays behind (owner: "Die anderen gehen weiter").
// A soft rule that was NOT met before (an older plan, a wall of another size, something in the way) holds nobody in the step
// itself. After it the app brings a picture back to it, in the same undo step (owner: "Bild zurückholen", _fetchBack).

let _then = { wall: '', zones: '', at: new Map(), rules: new Map() };
const _wallSize = () => `${state.wall.width}x${state.wall.height}`;
const _zonesNow = () => JSON.stringify((state.wall.zones || []).map(z => [z.id, z.kind, z.x, z.y, z.width, z.height, z.clearanceCm]));
const _met = (c, at, tol = 0.05) => _evaluateRule(c, at, state.wall, tol).pass;

/** Notes where the pictures hang now and which rules are met: "before" for the next step. Not while a picture is dragged. */
function rememberRules() {
  if (!window.WandChecks || !window.WandConflicts || (state.drag && state.drag.active)) return;
  const at = new Map(state.frames.map(f => [f.id, { id: f.id, x: f.x, y: f.y, width: f.width, height: f.height }]));
  _then = { wall: _wallSize(), zones: _zonesNow(), at, rules: new Map(state.constraints.map(c => [c.id, { key: _wcRuleKey(c), met: _met(c, at) }])) };
}

/** Is anything else than it was: a picture, a rule, the wall or what stands at it? The plan drawn or opened again is no step, nor is a key that moved nothing. Asked before and after the reckoning: what only the solver puts right by a hair is no step either. */
function _stepped() {
  if (_then.wall !== _wallSize() || _then.at.size !== state.frames.length || _then.rules.size !== state.constraints.length) return true;
  if (state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c))) return true;
  return state.frames.some(f => { const t = _then.at.get(f.id); return !t || ['x', 'y', 'width', 'height'].some(k => Math.abs(f[k] - t[k]) > 0.005); }) || _then.zones !== _zonesNow();
}

/** `rules`: the rules that count in this step (the fixed ones, and the soft ones that are met); `hold`: ids of those met before it. */
function _rulesNow(moved = []) {
  const rules = [], hold = new Set();
  for (const c of state.constraints) {
    if (c.enabled === false) continue;
    const t = _then.rules.get(c.id), known = !!t && t.key === _wcRuleKey(c);
    if (known ? t.met : moved.length && WandRules.frameIds(c).every(id => _then.at.has(id)) && _met(c, _then.at)) hold.add(c.id);
    else if (c.priority > 2) continue;                     // after the step, _fetchBack
    rules.push(c);
  }
  return { rules, hold };
}

/** Whom the hand moves (one picture, a group, several), and who only comes along at a fixed distance. `_meant`: a step that is not about the chosen pictures says whom it means. */
let _meant = null;
const _own = moved => { const own = moved.filter(id => (_meant ? _meant.includes(id) : state.selectedFrameIds.has(id))); return own.length ? own : moved; };
const _chosen = moved => { const block = _own(moved); return { block, along: moved.filter(id => !block.includes(id)) }; };

/** Where these pictures would hang if they were moved `dx` cm sideways together (id → x): a rule may hold some of them. Moves nobody. */
function wouldGo(ids, dx) {
  const F = ids.map(getFrame), x = F.map(f => f.x), last = state.ui && state.ui._lastSolvedPos;
  _meant = ids;
  try { F.forEach(f => { f.x += dx; }); const { pos, solved } = solve(ids); return new Map(ids.map((id, i) => [id, solved ? pos[id].x : x[i] + dx])); }
  finally { _meant = null; F.forEach((f, i) => { f.x = x[i]; }); if (state.ui) state.ui._lastSolvedPos = last; }
}

/**
 * Where every picture and every thing on the wall would be if the wall were `width` cm wide (id → { x, y }), as setWallSize does it: what is measured from the right keeps
 * that figure, pictures go with their ledge, a rule may tie one to the right end or the middle or bring it back. Moves nobody, the wall stays.
 */
function wouldHangAt(width) {
  const wall = state.wall, ui = state.ui = state.ui || {}, was = wall.width, { _lastSolvedPos: last, _ledgeMoved: onto } = ui;
  const things = WandZones.list(state), all = [...state.frames, ...things], at = all.map(q => [q, q.x, q.y]), from = things.map(z => [z, z.from]), kept = things.map(z => [z, WandZones.kept(z, wall, WandMounting.fromLeft(z) ? ['top'] : undefined)]).filter(q => q[1]);
  try {
    wall.width = width;
    for (const [z, figures] of kept) WandZones.keep(z, figures, wall);
    if (window.WandLedge) WandLedge.follow(state);
    for (const pos of [() => solve().pos, () => (_comeBack([]) || { pos: {} }).pos]) for (const [id, p] of Object.entries(pos())) Object.assign(getFrame(id), { x: p.x, y: p.y });
    return new Map(all.map(q => [q.id, { x: q.x, y: q.y }]));
  } finally {
    wall.width = was; ui._lastSolvedPos = last; ui._ledgeMoved = onto;
    for (const [q, x, y] of at) Object.assign(q, { x, y });
    for (const [z, f] of from) if (f) z.from = f; else delete z.from;
  }
}

/** What the legacy solver keeps of them: the fixed ones it knows, and every rule that was met. */
const _legacyKeeps = now => now.rules.filter(c => now.hold.has(c.id) || (c.priority <= 2 && !_isKiwiOnlyRule(c)));

/**
 * Legacy lets what was moved win and does not follow soft rules. When a rule would be broken by that, or bring a picture out of
 * the wall, or with another size onto a window or a door (there may be room on the other side, RC-5), the pictures it ties together are reckoned with kiwi's equations instead (as conflicts.js does), also when it would move a
 * locked one; the others go where legacy brings them.
 */
function _legacyWithRules(moved, now) {
  const r = solveLegacy(moved), from = [..._then.at.values()], keeps = _legacyKeeps(now), room = window.WandSolver && WandSolver.room(state, from, _chosen(moved).along);
  if (!room || !WandSolver.isKiwiAvailable()) return r;
  const at = new Map(state.frames.map(f => [f.id, moved.includes(f.id) ? f : { ...f, ...r.pos[f.id] }])), out = WandSolver.leaves(room, Object.fromEntries(at));
  // By a hair as well (0.005, below the smallest step), else the finest arrow key creeps away from the rule.
  const broken = keeps.filter(c => (moved.length ? !_met(c, at, now.hold.has(c.id) ? 0.005 : 0.05) : now.hold.has(c.id) && !_met(c, at)));
  const locked = moved.length && state.frames.some(f => f.locked && !moved.includes(f.id) && Math.hypot(at.get(f.id).x - f.x, at.get(f.id).y - f.y) > 0.005);
  // Another size: of what is in the hand, or of anybody when nobody is held at the place (a frame type).
  const grown = state.frames.filter(f => { const t = _then.at.get(f.id); return (!moved.length || moved.includes(f.id)) && !!t && (t.width !== f.width || t.height !== f.height); }).map(f => f.id), sized = grown.length > 0;
  const tied = WandSolver.tied({ constraints: keeps }, moved.length ? moved : [...broken.flatMap(WandRules.frameIds), ...grown]);
  const rules = keeps.filter(c => WandRules.referencesAny(c, tied));
  const onto = sized && WandSolver.shovedOn(state, from, Object.fromEntries(at)).some(q => tied.has(q.id));
  if (!locked && !onto && !rules.some(c => broken.includes(c)) && !((moved.length || sized) && out.some(id => !_own(moved).includes(id)))) return { ...r, out: moved.length ? [] : out };
  const k = WandSolver.solveInWall({ ...state, constraints: rules }, { movedFrameIds: moved, passThrough: !sized, hold: now.hold, from, ..._chosen(moved) });
  const pos = { ...r.pos };
  for (const id of new Set([...tied, ...moved])) pos[id] = k.pos[id];
  return { ...r, pos, violations: _legacyDeviations(pos), edge: k.edge, out: k.out, solved: true };
}

let _placed = false;      // every picture stands where it was reckoned with the windows (_asideUnderSlope): it may have grown over one, and which side of one it hung on before does not count
function solveWithKiwi(moved, passThrough, now) {
  // On which side of a window a picture is comes from the last solved layout: the
  // moved picture already sits where it is asked to go (possibly on the window).
  state.ui = state.ui || {};
  // Only while frames are being moved; otherwise the current positions are
  // authoritative. Cleared on undo/redo/project restore (stale ids).
  const orderFrom = _placed ? Object.fromEntries(state.frames.map(f => [f.id, { x: f.x, y: f.y }])) : moved.length ? (state.ui._lastSolvedPos || Object.fromEntries(_then.at)) : null;
  const r = WandSolver.solveInWall({ ...state, constraints: now.rules }, { movedFrameIds: moved, orderFrom, passThrough, hold: now.hold, from: [..._then.at.values()], overOwn: _placed, ..._chosen(moved) });
  state.ui._lastSolvedPos = r.pos;
  const violations = r.rejected.map(id => {
    const c = state.constraints.find(x => x.id === id);
    const label = c ? (escHtml(c.userLabel) || describeConstraint(c)) : escHtml(id);      // goes into the page as it is
    return `${label}: widerspricht anderen harten Regeln`;
  });
  return { pos: r.pos, violations, rejected: r.rejected, edge: r.edge, out: r.out, stop: r.stop, solved: true };
}

function solveLegacy(movedFrameIds = null) {
  const movedSet = new Set(
    Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : [])
  );
  const wall = state.wall;
  const constraints = state.constraints.filter(c => c.enabled);
  const pos = {};
  for (const f of state.frames) pos[f.id] = { x: f.x, y: f.y };

  const anchored = {};
  for (const f of state.frames) anchored[f.id] = { x: false, y: false };
  for (const id of movedSet) { if (anchored[id]) { anchored[id].x = true; anchored[id].y = true; } }

  const sorted = [...constraints].sort((a, b) => a.priority - b.priority);

  // Phase 1: wall-relative hard constraints
  for (const c of sorted) {
    if (c.priority > 2) continue;
    const fa = getFrame(c.frameA);
    if (!fa) continue;
    if (c.type === 'WALL_CENTER_H') {
      pos[c.frameA].x = wall.width / 2 - fa.width / 2;
      anchored[c.frameA].x = true;
    } else if (c.type === 'FIXED_BOTTOM_FLOOR') {
      pos[c.frameA].y = wall.height - c.value - fa.height;
      anchored[c.frameA].y = true;
    } else if (c.type === 'FIXED_TOP_CEILING') {
      pos[c.frameA].y = c.value;
      anchored[c.frameA].y = true;
    } else if (c.type === 'CENTER_AT_FLOOR' && !c.frameB) {
      pos[c.frameA].y = wall.height - c.value - fa.height / 2;
      anchored[c.frameA].y = true;
    }
  }

  // Phase 2: frame-to-frame hard constraint propagation
  const hardC = sorted.filter(c =>
    c.priority <= 2 && c.frameB &&
    !['WALL_CENTER_H','FIXED_BOTTOM_FLOOR','FIXED_TOP_CEILING','CENTER_AT_FLOOR'].includes(c.type)
  );

  for (let iter = 0; iter < 50; iter++) {
    let changed = false;
    for (const c of hardC) {
      const fa = getFrame(c.frameA), fb = getFrame(c.frameB);
      if (!fa || !fb) continue;
      const axis = CT[c.type].axis;
      const aX = anchored[c.frameA].x, aY = anchored[c.frameA].y;
      const bX = anchored[c.frameB].x, bY = anchored[c.frameB].y;

      if ((axis === 'x' && aX && !bX) || (axis === 'y' && aY && !bY)) {
        const r = applyConstraintAtoB(c, pos[c.frameA], fa, pos[c.frameB], fb);
        if (r !== null) {
          if (axis === 'x') { pos[c.frameB].x = r; anchored[c.frameB].x = true; }
          else               { pos[c.frameB].y = r; anchored[c.frameB].y = true; }
          changed = true;
        }
      }
      if ((axis === 'x' && bX && !aX) || (axis === 'y' && bY && !aY)) {
        const r = applyConstraintBtoA(c, pos[c.frameB], fb, pos[c.frameA], fa);
        if (r !== null) {
          if (axis === 'x') { pos[c.frameA].x = r; anchored[c.frameA].x = true; }
          else               { pos[c.frameA].y = r; anchored[c.frameA].y = true; }
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  return { pos, violations: _legacyDeviations(pos) };
}

/** Legacy, phase 3: distances that are not as their rule says. */
function _legacyDeviations(pos) {
  const sorted = state.constraints.filter(c => c.enabled).sort((a, b) => a.priority - b.priority), violations = [];
  for (const c of sorted.filter(c => (c.priority >= 2 && (c.type === 'GAP_H' || c.type === 'GAP_V')) || c.priority === 3)) {
    const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
    if (!fa) continue;
    let actual = null, expected = null;
    if (c.type === 'GAP_H' && fb) {
      actual   = (pos[c.frameB].x) - (pos[c.frameA].x + fa.width);
      expected = c.value;
    } else if (c.type === 'GAP_V' && fb) {
      actual   = (pos[c.frameB].y) - (pos[c.frameA].y + fa.height);
      expected = c.value;
    }
    if (expected !== null && actual !== null) {
      const dev = actual - expected;
      if (Math.abs(dev) > 0.05) {
        const label = escHtml(c.userLabel) || describeConstraint(c);
        violations.push(`${label}: ${dev > 0 ? '+' : ''}${WandUnits.formatLength(dev)}`);
      }
    }
  }
  return violations;
}

function applyConstraintAtoB(c, posA, fa, posB, fb) {
  switch (c.type) {
    case 'ALIGN_TOP':         return posA.y;
    case 'ALIGN_BOTTOM':      return posA.y + fa.height - fb.height;
    case 'ALIGN_LEFT':        return posA.x;
    case 'ALIGN_RIGHT':       return posA.x + fa.width - fb.width;
    case 'ALIGN_CENTER_V':    return posA.y + fa.height / 2 - fb.height / 2;
    case 'ALIGN_CENTER_H':    return posA.x + fa.width  / 2 - fb.width  / 2;
    case 'CENTER_ON_FRAME_H': return posA.x + fa.width  / 2 - fb.width  / 2;
    case 'OFFSET_LEFT_EDGE':  return posA.x + c.value;
    case 'GAP_H': return posA.x + fa.width  + c.value;
    case 'GAP_V': return posA.y + fa.height + c.value;
    default: return null;
  }
}

function applyConstraintBtoA(c, posB, fb, posA, fa) {
  switch (c.type) {
    case 'ALIGN_TOP':         return posB.y;
    case 'ALIGN_BOTTOM':      return posB.y + fb.height - fa.height;
    case 'ALIGN_LEFT':        return posB.x;
    case 'ALIGN_RIGHT':       return posB.x + fb.width - fa.width;
    case 'ALIGN_CENTER_V':    return posB.y + fb.height / 2 - fa.height / 2;
    case 'ALIGN_CENTER_H':    return posB.x + fb.width  / 2 - fa.width  / 2;
    case 'CENTER_ON_FRAME_H': return posB.x + fb.width  / 2 - fa.width  / 2;
    case 'OFFSET_LEFT_EDGE':  return posB.x - c.value;
    case 'GAP_H': return posB.x - fa.width  - c.value;
    case 'GAP_V': return posB.y - fa.height - c.value;
    default: return null;
  }
}

// ---- What a rule held back, and the way out ("Regel lösen") ------------------

/** The rule in words, for a sentence that goes on after a colon. */
function _ruleInWords(c) {
  const n = id => { const f = getFrame(id); return f ? WandChecks.called(f) : 'das Bild'; }, L = v => WandUnits.formatLength(v), a = n(c.frameA), b = c.frameB && n(c.frameB), C = c.frameC && n(c.frameC);
  switch (c.type) {
    case 'ALIGN_TOP':          return `${a} und ${b} bleiben oben auf gleicher Höhe`;
    case 'ALIGN_BOTTOM':       return `${a} und ${b} bleiben unten auf gleicher Höhe`;
    case 'ALIGN_LEFT':         return `${a} und ${b} bleiben links bündig`;
    case 'ALIGN_RIGHT':        return `${a} und ${b} bleiben rechts bündig`;
    case 'ALIGN_CENTER_V':     return `${a} und ${b} bleiben mit der Mitte auf gleicher Höhe`;
    case 'ALIGN_CENTER_H':
    case 'CENTER_ON_FRAME_H':  return `${a} und ${b} bleiben mittig untereinander`;
    case 'WALL_CENTER_H':      return `${a} bleibt in der Mitte der Wand`;
    case 'FIXED_BOTTOM_FLOOR': return `${a} bleibt unten ${L(c.value)} über dem Boden`;
    case 'FIXED_TOP_CEILING':  return `${a} bleibt oben ${L(c.value)} unter der Decke`;
    case 'OFFSET_LEFT_EDGE':   return `${a} und ${b} bleiben links um ${L(Math.abs(c.value))} versetzt`;
    case 'GAP_H':
    case 'GAP_V':              return c.value < 0 ? `${a} und ${b} behalten ihren Abstand` : `Zwischen ${a} und ${b} bleiben ${L(c.value)}`;
    case 'EQUAL_GAPS_H':
    case 'EQUAL_GAPS_V':       return `Die Abstände bei ${b} bleiben gleich`;
    case 'SYMMETRIC_H':        return `${a} und ${b} bleiben gleich weit von ${C || 'der Mitte der Wand'} entfernt`;
    case 'CENTER_AT_FLOOR':    return b && c.frameB !== c.frameA ? `${a} und ${b} bleiben zusammen mit der Mitte auf ${L(c.value)}` : `${a} bleibt mit der Mitte auf ${L(c.value)}`;
    case 'MIN_DIST_EDGE':      return `${a} bleibt mindestens ${L(c.value)} ${{ bottom: 'vom Boden', left: 'vom linken Rand', right: 'vom rechten Rand' }[c.edge] || 'von der Decke'} entfernt`;
    default:                   return _ruleLabel(c, getFrame(c.frameA), c.frameB && getFrame(c.frameB));
  }
}
/** One rule, or two; of more the first one as an example. */
const _rulesInWords = rules => (rules.length > 2 ? `zum Beispiel: ${_ruleInWords(rules[0])}` : rules.map(_ruleInWords).join('. '));

/**
 * The rules that keep these pictures from where they were asked to go: as few as have to be released, those of the pictures
 * themselves first. [] when it is no rule (another picture, a window, the edge of the wall). The rule stays in the reckoning as
 * long as the pictures get there with it: so a partner that would come along holds nobody.
 * @param {Map<string,{x,y}>} asked  where each of them was to go, and where those moved with them were
 * @param {string[]} axes  where that was not reached
 * @param {boolean} [beside]  a window stopped them: the rules without which they would come nearer to their place
 */
function _holdingRules(ids, asked, axes, beside = false) {
  if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return [];
  const all = [...asked.keys()], now = _rulesNow(all), rules = WandSolver.getSolverId(state) === 'kiwi' ? now.rules : _legacyKeeps(now), from = [..._then.at.values()];
  const frames = state.frames.map(f => (asked.has(f.id) ? { ...f, ...Object.fromEntries(axes.map(k => [k, asked.get(f.id)[k]])) } : f));
  const miss = off => {
    const { pos } = WandSolver.solveInWall({ ...state, frames, constraints: rules.filter(c => !off.includes(c)) }, { movedFrameIds: all, passThrough: !beside, hold: now.hold, from });
    return Math.max(...ids.flatMap(id => axes.map(k => Math.abs(pos[id][k] - asked.get(id)[k]))));
  };
  const least = beside ? Math.max(0, miss(rules)) + 0.05 : 0.005, reach = off => miss(off) < least;
  if (reach([])) return [];
  const tied = WandSolver.tied({ constraints: rules }, ids), here = rules.filter(c => WandRules.referencesAny(c, tied) && axes.includes(WandRules.axis(c, CT)));
  let off = here.filter(c => WandRules.referencesAny(c, ids));
  if (!reach(off)) off = here;
  if (!off.length || !reach(off)) return [];
  if (off.length > 12) return off;                         // a big plan at once: not one by one
  for (const c of [...off].sort((p, q) => (p.frameB ? 0 : 1) - (q.frameB ? 0 : 1))) { const rest = off.filter(q => q !== c); if (reach(rest)) off = rest; }
  return off;
}

/** The rules of these pictures through which one that reached the slope (`high`), or is fixed to the line of a staircase, comes along: the solvers know neither, so _holdingRules cannot tell. */
function _slopeRules(ids, high, axes) {
  if (!high.length || !window.WandSolver) return [];
  const all = _rulesNow(ids).rules, by = rules => {
    const own = rules.filter(c => WandRules.referencesAny(c, ids));
    return own.filter(c => { const tied = WandSolver.tied({ constraints: rules.filter(q => q === c || !own.includes(q)) }, ids); return high.some(id => tied.has(id)); });
  }, straight = by(all.filter(c => axes.includes(WandRules.axis(c, CT))));
  return straight.length ? straight : by(all);             // a distance side by side brings its partner along in height, too
}

/** The fixed distances that bring these along: whoever is tied by one comes along both ways, also where the distance itself does not matter. */
function _bringingRules(ids, edge) {
  const binding = getBindingDistanceRules(ids), block = edge.length ? getDistanceClusterForFrames(ids, binding) : [];
  return binding.filter(c => WandRules.referencesAny(c, edge) && WandRules.frameIds(c).every(id => block.includes(id)));
}

/**
 * What to say when moved pictures did not get where they were asked to go, null when nothing: { text, rules }.
 * @param {object} [at]  `edge`, `high`, `out`, `stop` as from the solver; `sized`: another size, nobody asked them to go anywhere;
 *   `axes`: only these count (a drag: a hand that shakes a little sideways is not held back)
 * What only came along at a fixed distance is not meant: the sentence is about the pictures the hand moved.
 */
function _heldText(ids, asked, { edge = [], out = [], stop = [], high = [], line = [], sized = false, axes } = {}) {
  ids = _own(ids); asked = new Map(ids.map(id => [id, asked.get(id)]));
  const was = id => _then.at.get(id) || { x: Infinity, y: Infinity };            // only where they were asked to go: put right by a hair beside it nobody is held
  const off = axes || ['x', 'y'].filter(k => ids.some(id => Math.abs(getFrame(id)[k] - asked.get(id)[k]) > 0.005 && Math.abs(asked.get(id)[k] - was(id)[k]) > 0.005));
  // Of several only those that did not get there: the others went on.
  const back = ids.filter(id => off.some(k => Math.abs(getFrame(id)[k] - asked.get(id)[k]) > 0.005));
  if (!sized && back.length) ids = back;
  let rules = sized || !off.length ? [] : [...new Set([..._holdingRules(ids, asked, off), ..._bringingRules(ids, edge), ..._slopeRules(ids, [...high, ...line], off)])], n = rules.length;
  // No rule keeps them from there, but a window does, and it would less without the rule: both are named.
  // Also when a rule would keep them from there anyway, at the edge of the wall: they stand at the window, so it is named.
  let inWay = stop.length && !edge.length && off.length ? WandZones.list(state).filter(z => stop.includes(z.id)) : [];
  const party = inWay.length ? [...WandSolver.tied(state, ids)].filter(getFrame) : [];
  // `stop` is what lies at the place they were sent to. Where they stand already before that, at a sofa on the way, that is what stops them (RG-4).
  if (inWay.length && !inWay.some(z => party.some(id => _atZone(getFrame(id), z)))) {
    const to = k => Math.sign(Math.round((asked.get(ids[0])[k] - getFrame(ids[0])[k]) * 10)), on = off.length > 1 ? ['x', 'y'] : off;
    const met = WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame' && party.some(id => { const f = getFrame(id), r = WandZones.expanded(z); return _overlapDepth(f, r) <= _DROP_TOL && on.some(k => _overlapDepth({ ...f, [k]: f[k] + to(k) }, r) > _DROP_TOL); }));
    if (met.length) inWay = met;
  }
  const zone = inWay.find(z => party.some(id => _atZone(getFrame(id), z))) || (!n && inWay[0]);
  // One of the chosen stands at a window itself and was sent onto one: then a rule is only named when they would come nearer to their
  // place without it, with the window there. Else the window alone is in the way, also when a partner would reach the edge of the wall farther on.
  const way = off.length > 1 ? '' : off[0] === 'x' ? 'h' : 'v', onto = f => inWay.some(z => _overlapDepth({ ...f, ...asked.get(f.id) }, WandZones.expanded(z)) > _DROP_TOL);
  const self = !!zone && ids.some(id => onto(getFrame(id)) && inWay.some(z => _atZone(getFrame(id), z, way)));
  if (zone && (!n || self)) {
    rules = _holdingRules(ids, asked, off, true);
    // A distance one above the other holds nobody sideways, but it brings the partner along, and that one stands at the window.
    const bring = rules.length ? [] : _bringingRules(ids, party.filter(id => !ids.includes(id) && _atZone(getFrame(id), zone))), spared = self && n + bring.length > 0;      // a rule plays a part, but not here
    if (!rules.length && !self) rules = bring;
    n = rules.length;
    if (!n && (spared || !ids.some(id => inWay.some(z => _atZone(getFrame(id), z))))) return { text: `${WandChecks.called(zone.label)} ist im Weg.`, rules };
  }
  // Nothing here keeps them by itself: then it is one that a fixed distance brings along, and that one is held by its own rules. Without the distance they would go.
  if (!sized && !n && !zone && !edge.length && !line.length && off.length && back.length) { rules = getBindingDistanceRules([...asked.keys()]).filter(c => WandRules.referencesAny(c, ids) && !WandRules.frameIds(c).every(id => asked.has(id))); n = rules.length; }
  // Those a window stopped at the same time are not meant.
  const tied = n && WandSolver.tied(state, rules.flatMap(WandRules.frameIds)), axis = new Set(rules.map(c => WandRules.axis(c, CT)));
  const by = n && !edge.length ? ids.filter(id => tied.has(id) && off.some(k => axis.has(k) && Math.abs(getFrame(id)[k] - asked.get(id)[k]) > 0.005)) : [];
  if (by.length) ids = by;
  const at = _edgeText(ids, edge, out, sized, ids.length === asked.size, high, line);
  if (at && !n) return { text: at, rules };
  if (!n) return null;
  if (at && !edge.length) return { text: at, rules };
  if (at) return { text: `${at} ${n === 1 ? 'Eine Regel hält sie zusammen' : `${n} Regeln halten sie zusammen`}${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.`, rules };
  const who = ids.length > 1 && ids.length === asked.size ? 'die Bilder' : _named(ids);
  const fast = n > 2 ? [] : [...new Set(rules.flatMap(WandRules.frameIds))].filter(id => !ids.includes(id) && getFrame(id) && getFrame(id).locked).map(id => WandChecks.called(getFrame(id)));
  return { text: `${zone ? `${WandChecks.called(zone.label)} ist im Weg. ` : ''}${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} ${who} hier${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.${fast.length ? ` ${fast.join(' und ')} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.` : ''}`, rules };
}

/**
 * The edge of the wall. `edge`: the pictures that would leave it and so hold back what was moved; `out`: those a rule brought
 * out all the same (nothing else could give way). `sized`: what was moved got another size. `all`: `moved` are all that were moved.
 * `high`: those of `edge` that reached the slope of the ceiling instead; `line`: those that are fixed to the line of the staircase.
 */
function _edgeText(moved, edge = [], out = [], sized = false, all = true, high = [], line = []) {
  const tied = out.filter(id => state.constraints.some(c => c.enabled !== false && WandRules.referencesAny(c, [id]))), one = moved.length === 1, lead = (one || !all) && _named(moved);
  const who = ids => { const n = ids.length - 1; return `${WandChecks.called(getFrame(ids[0]))}${n ? ` und ${n} ${n === 1 ? 'weiteres Bild' : 'weitere Bilder'}` : ''}`; };
  if (edge.length && sized) return `${lead ? `${lead} ${one ? 'ist' : 'sind'}` : 'Die Bilder sind'} etwas verschoben, damit ${who(edge)} an der Wand ${edge.length === 1 ? 'bleibt' : 'bleiben'}.`;
  if (line.length && edge.every(id => line.includes(id))) return `${lead ? `${lead} ${one ? 'geht' : 'gehen'}` : 'Die Bilder gehen'} nicht weiter, weil ${who(line)} an der Sicherheitslinie fixiert ${line.length === 1 ? 'ist' : 'sind'}.`;
  if (high.length && edge.every(id => high.includes(id))) return `${lead ? `${lead} ${one ? 'geht' : 'gehen'}` : 'Die Bilder gehen'} nicht weiter, weil ${who(high)} die Schräge ${high.length === 1 ? 'erreicht' : 'erreichen'}.`;
  if (edge.length) return `${lead ? `${lead} ${one ? 'geht' : 'gehen'}` : 'Die Bilder gehen'} nicht weiter, weil ${who(edge)} den Rand der Wand ${edge.length === 1 ? 'erreicht' : 'erreichen'}.`;
  return tied.length ? `${who(tied)} ${tied.length === 1 ? 'ragt' : 'ragen'} jetzt über den Rand der Wand hinaus. Eine Regel hält ${tied.length === 1 ? 'das Bild' : 'die Bilder'} dort.` : '';
}

/** One or two pictures by name, of more how many. */
const _named = ids => (ids.length > 2 ? `${ids.length} Bilder` : ids.map(id => WandChecks.called(getFrame(id))).join(' und '));

/** Does the picture stand right at this window, door or sofa (with its clearance)? `dir`: only sideways ('h') or only above / below ('v'). */
function _atZone(f, z, dir = '') {
  const q = WandZones.expanded(z), dx = Math.max(q.x - f.x - f.width, f.x - q.x - q.width), dy = Math.max(q.y - f.y - f.height, f.y - q.y - q.height);
  return (dir !== 'v' && dy < -0.05 && Math.abs(dx) < 0.05) || (dir !== 'h' && dx < -0.05 && Math.abs(dy) < 0.05);
}

/** Is the picture tied to the line of a staircase, and does it hang on it? Then the line gives its height, whatever is typed or pressed (RC-6). */
function _onStairLine(f) {
  const line = { ...f, y: NaN };
  if (f.staircaseLineLocked) enforceStaircaseLineLock(line);      // does nothing beside the stairs
  return Math.abs(line.y - f.y) < 0.05;
}

const _staysOnLine = ids => `${_named(ids)} ${ids.length === 1 ? 'ist' : 'sind'} an der Sicherheitslinie fixiert und ${ids.length === 1 ? 'bleibt' : 'bleiben'} dort.`;

/** Why a picture does not hang at the height it was given: the line of the staircase, else as _inTheWay. */
const _notThatHigh = f => (_onStairLine(f) ? _staysOnLine([f.id]) : _inTheWay(f, 'v'));
/** The same sideways. One that goes along the line of a staircase may touch the window from above or below. */
const _notThatFar = f => _inTheWay(f, f.staircaseLineLocked && isStaircaseWall() ? '' : 'h');

/** Why a picture did not reach its place when it is no rule that holds it: the window or door it touches there (another picture is never in the way). `dir`: 'h' or 'v', else both. */
function _inTheWay(f, dir = '') {
  const zone = WandZones.list(state).find(z => WandZones.kindOf(z).blocks === 'frame' && _atZone(f, z, dir));
  if (zone) return `${WandChecks.called(zone.label)} ist im Weg.`;
  return state.constraints.some(c => c.enabled !== false && WandRules.referencesAny(c, [f.id])) ? 'Eine Regel hält das Bild an dieser Stelle.' : 'Das Bild hat dort keinen Platz.';
}

/**
 * A button that puts several pictures somewhere: '' when all of them got there, else who did not and what is in the way.
 * @param {Map<string,{x,y}>} asked  where each was to go, noted before applyAndCommit
 */
function _notThere(asked) {
  const miss = (f, k) => Math.abs(f[k] - asked.get(f.id)[k]) > 0.05, F = [...asked.keys()].map(getFrame), off = F.filter(f => miss(f, 'x') || miss(f, 'y'));
  if (!off.length) return '';
  const why = off.map(f => _inTheWay(f, !miss(f, 'y') ? 'h' : !miss(f, 'x') ? 'v' : '')), text = why.find(t => t.endsWith(' ist im Weg.')) || why[0];      // of several that stopped together only one touches it
  return `${off.length === asked.size && off.length > 1 ? 'Die Bilder kommen' : off.length > 1 ? `${_named(off.map(f => f.id))} kommen` : `${_named([off[0].id])} kommt`} nicht ganz an den neuen Platz: ${text}`;
}
const _askedNow = ids => new Map(ids.map(id => { const f = getFrame(id); return [id, { x: f.x, y: f.y }]; }));

/** Switches these rules off, in one undo step; the pictures stay where they are. The way back stands beside it until the next step. */
function releaseRules(ids) {
  const off = state.constraints.filter(c => ids.includes(c.id) && c.enabled !== false);
  if (!off.length) return;
  for (const c of off) c.enabled = false;
  saveToHistory();
  refreshUI();
  const step = state.history[state.historyIndex];
  Promise.resolve().then(() => {                           // after the button has closed its message
    if (state.history[state.historyIndex] !== step) return;
    WandImagePool.showUndoToast(off.length === 1 ? 'Die Regel ist gelöst.' : `${off.length} Regeln sind gelöst.`, () => { if (state.history[state.historyIndex] === step) undo(); }, 7000);
    _nextStep = () => WandImagePool._toastDismiss();       // "Rückgängig" would take back that one instead
    WandImagePool._toastGone = () => { _nextStep = null; };
  });
}
let _nextStep = null;

let _heldShown = '';
/** Says it, with "Regel lösen" when it is a rule. The same sentence is not said again while it is still to be read (arrow keys). */
function sayHeld({ text, rules = [] }) {
  if (!rules.length || !window.WandImagePool || !WandImagePool.showUndoToast) { showRuleToast(text); return; }
  if (_heldShown === text) return;
  const was = rules.map(c => [c.id, _wcRuleKey(c)]);
  const still = () => was.filter(([id, key]) => state.constraints.some(c => c.id === id && _wcRuleKey(c) === key)).map(([id]) => id);      // another wall or another plan may be open meanwhile
  WandImagePool.showUndoToast(text, () => releaseRules(still()), 12000, rules.length === 1 ? 'Regel lösen' : 'Regeln lösen');
  _heldShown = text;
  WandImagePool._toastGone = () => { _heldShown = ''; };
}
/** The message of a button, and what lies on each other since this step (once, also when the message says it already). */
const _andOver = msg => [msg, !msg.includes(applyAndCommit.over) && applyAndCommit.over].filter(Boolean).join(' ');
/** The message of a button: what held the picture comes first (applyAndCommit has said it). `own`: this sentence says it already, only the way out is added. */
function sayAfter(msg, own = false) {
  const said = applyAndCommit.said;
  if (!said) showRuleToast(_andOver(msg));
  else if (own && said.rules.length) { _heldShown = ''; sayHeld({ ...said, text: _andOver(msg) }); }
}

// ---- Letting go of a dragged picture --------------------------------------
// While it is dragged it passes over everything and the others stay (owner, 24.12.: "wenn man ein bild über
// ein anderes zieht sollten die anderen sich nicht mitbewegen"). Where it is let go: on another picture it
// stays lying over it; on a window or a door it slides to the nearest free place; furniture is free.

/** Where no picture stays: windows, doors, niches without pictures, areas kept free. Not furniture. */
const _dropOpenings = () => WandZones.list(state).filter(z => z.kind !== 'furniture' && WandZones.kindOf(z).blocks === 'frame');
const _DROP_TOL = 0.05;
/** A place without pictures may cost this much more way than the short one off the window; beyond that the picture lies over them. */
const _DROP_DETOUR_CM = 30;

/**
 * The shortest way {dx, dy} for the given pictures, as one block, to a free place inside the wall, or null.
 * With the usual gap to the other pictures, unless a place closer to them is clearly nearer (a row that hangs with 4 cm
 * between must not send a picture across the wall). A place clear of the pictures counts only up to _DROP_DETOUR_CM more
 * way than the shortest one off the openings, and for a picture that lies only in a margin up to that margin; else it
 * stays lying over them ("Übereinander lassen"), still clear of furniture and switches when that costs no more.
 * Under a slope and above a staircase only where the pictures may hang.
 * One pass over the obstacles per place along the wall: 20 pictures among 60 take a few ms (trying every pair of
 * places against every obstacle took 21 s).
 * @param {{id, x, y, width, height}[]} moved  the pictures, or boxes with their ids where they would hang
 * @param {string} [only]  'x' or 'y': along this axis (a rule holds the other one)
 * @param {boolean} [far]  without the limit: when no nearer place holds, because of what a rule brings along
 * @param {number} [within]  null at once when not even the openings can be left within so many cm (magnet.js)
 * @param {number|null} [air]  with another gap under the slope than that of the wall: the last try of one picture (WandShape.tuck), so no place is missed
 */
function _nearestFree(moved, only, far = false, within = Infinity, air = null) {
  const W = state.wall.width, H = state.wall.height, gap = WandHang.GAP_CM, zones = WandZones.list(state), E = 0.002;
  const ids = new Set(moved.map(f => f.id)), rest = state.frames.filter(f => !ids.has(f.id)), stairs = isStaircaseWall(), slope = !!(window.WandShape && WandShape.slope(state.wall));
  const blocked = zones.filter(z => WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).reach).map(WandZones.expanded);
  const apart = rest.map(f => ({ x: f.x - gap, y: f.y - gap, width: f.width + 2 * gap, height: f.height + 2 * gap }));
  // How far the block may go; what sticks out already may stay there.
  const xLo = -Math.min(...moved.map(f => Math.max(0, f.x))), xHi = Math.min(...moved.map(f => Math.max(0, W - f.width - f.x)));
  const yLo = -Math.min(...moved.map(f => Math.max(0, f.y))), yHi = Math.min(...moved.map(f => Math.max(0, H - f.height - f.y)));
  const heights = (dx, most) => {
    let lo = Math.max(yLo, -most), hi = Math.min(yHi, most);
    for (const f of slope || stairs ? moved : []) {
      const x = f.x + dx;
      if (slope) lo = Math.max(lo, WandShape.needY({ ...f, x }, state.wall, air) - f.y);
      if (stairs) for (const p of [x, x + f.width / 2, x + f.width]) if (isXWithinStaircaseSegment(p)) hi = Math.min(hi, getYOnStaircaseSafetyLine(p) - f.height - f.y);
    }
    return [lo, hi];
  };
  /** The nearest place clear of all these, not farther than `most`. */
  const place = (taken, most) => {
    const xFrom = Math.max(xLo, -most), xTo = Math.min(xHi, most);
    // What the way itself must not lie in: [dx from, dx to, dy from, dy to], one per picture and obstacle, each once.
    const no = new Map();
    for (const f of moved) for (const t of taken) {
      const r = [t.x - f.width - f.x, t.x + t.width - f.x, t.y - f.height - f.y, t.y + t.height - f.y];
      if (r[0] < xTo && r[1] > xFrom && r[2] < Math.min(yHi, most) && r[3] > Math.max(yLo, -most)) no.set(r.map(v => Math.round(v * 1000)).join(), r);
    }
    const down = [...no.values()].sort((a, b) => a[2] - b[2]), up = [...no.values()].sort((a, b) => b[3] - a[3]);
    // The nearest free place touches something, so these are all the places that can be it; along a slant every cm counts too.
    const xs = new Map([[0, 0]]);
    if (only !== 'y') {
      for (const r of down) for (const x of [r[0], r[1]]) if (x >= xFrom - 1e-6 && x <= xTo + 1e-6) xs.set(Math.round(x * 1000), x);
      if (slope || stairs) for (let x = Math.ceil(xFrom); x <= xTo; x++) xs.set(x * 1000, x);
      // Room narrower than a cm has a corner where the slope meets the upper or lower edge of something, or the floor.
      if (slope && air !== null) for (const y of new Set([yHi, ...down.flatMap(r => [r[2], r[3]])])) for (const x of WandShape.between(moved[0].y + y, moved[0], air)) { const d = x - moved[0].x; if (d >= xFrom - 1e-6 && d <= xTo + 1e-6) xs.set('s' + d, d); }
    }
    let best = null;
    for (const dx of [...xs.values()].sort((a, b) => Math.abs(a) - Math.abs(b))) {
      if (best && Math.abs(dx) >= best.d) break;
      const [lo, hi] = heights(dx, most);
      let y0 = lo > 1e-6 ? lo : 0, y1 = hi < -1e-6 ? hi : 0;
      for (const r of down) { if (r[2] + E >= y0) break; if (y0 < r[3] - E && r[0] + E < dx && dx < r[1] - E) y0 = r[3]; }
      for (const r of up)   { if (r[3] - E <= y1) break; if (y1 > r[2] + E && r[0] + E < dx && dx < r[1] - E) y1 = r[2]; }
      for (const dy of [y0, y1]) {
        const d = Math.hypot(dx, dy);
        if (dy < lo - 1e-6 || dy > hi + 1e-6 || (only === 'x' && dy) || d > most + 1e-6 || (best && d >= best.d)) continue;
        best = { dx, dy, d };
      }
    }
    return best;
  };
  const open = _dropOpenings(), short = place(open.map(WandZones.expanded), Infinity);
  if (within < (short ? short.d : Infinity)) return null;
  let most = short && !far ? short.d + _DROP_DETOUR_CM : Infinity;
  if (short && !far && !moved.some(f => open.some(z => _overlapDepth(f, z) > _DROP_TOL))) {          // only in a margin
    most = Math.min(most, Math.max(short.d, ...open.filter(z => moved.some(f => _overlapDepth(f, WandZones.expanded(z)) > _DROP_TOL)).map(z => z.clearanceCm || 0)));
  }
  const wide = place([...blocked, ...apart], most);                                         // with the usual gap
  if (wide && wide.d <= 2 * gap) return wide;
  const near = place([...blocked, ...rest], most);
  if (wide && (!near || wide.d <= near.d + 2 * gap)) return wide;
  return near || place(blocked, most) || (air !== null && place(zones.filter(z => WandZones.kindOf(z).blocks === 'frame').map(WandZones.expanded), most)) || short;
}

/**
 * The pictures in the order they are drawn, the last one on top. The order of state.frames stays as it is: the lists,
 * the drilling tables, the pages on paper, the solver and the saved file go by it. What was let go on another picture
 * is noted at the pictures themselves (`_top`), so every wall, every idea and every undo step has its own order; it is
 * left out when saving (project-storage.js). Pictures without a note, the new ones, come after the others.
 * Opened again, the order is that of the list; in Zuhause, where nothing else leads to a picture behind, a small one is
 * then never left hidden behind a bigger one (the Galerie has its list).
 */
function drawOrder(F = state.frames) {
  const home = !!(window.WandHome && WandHome.on());
  const hidden = (f, i) => F.some((q, j) => j > i && q.x <= f.x && q.y <= f.y && q.x + q.width >= f.x + f.width && q.y + q.height >= f.y + f.height && q.width * q.height > f.width * f.height + 0.01);
  const rank = new Map(F.map((f, i) => [f, Number.isFinite(f._top) ? f._top : home && hidden(f, i) ? 2e6 - f.width * f.height / 1e6 : 1e6]));
  return [...F].sort((a, b) => rank.get(a) - rank.get(b));
}

/** Copies lie among each other as their originals do. `copies`: the lowest first. Only where the plain order would turn them round. */
function _stackCopies(copies) {
  const now = drawOrder(), own = now.filter(f => copies.includes(f));
  if (own.every((f, i) => f === copies[i])) return;
  [...now.filter(f => !copies.includes(f)), ...copies].forEach((f, i) => { f._top = i; });
}

/** How far (cm) a picture hangs outside the wall, over the slope or on an opening with its margin; 0 or less: it hangs well. */
function _misplaced(f) {
  return Math.max(-f.x, -f.y, f.x + f.width - state.wall.width, f.y + f.height - state.wall.height,
    window.WandShape && WandShape.slope(state.wall) ? WandShape.needY(f) - f.y : 0, ..._dropOpenings().map(z => _overlapDepth(f, WandZones.expanded(z))));
}

/** May a picture nobody touched be brought there? Not farther out of the wall, over the slope or onto a window or door; on a staircase only along its line. */
function _mayComeBack(f, now) {
  if (_misplaced(f) > Math.max(0, _misplaced(now)) + _DROP_TOL) return false;
  const line = { ...f };
  enforceStaircaseLineLock(line);
  return Math.abs(line.y - f.y) < _DROP_TOL && !(_inHand.length && _worseThere(f, now));
}
/** With a typed distance each thing counts for itself (AB-1): who lies deep in a window is not brought above the slope or onto another window for that, and nobody deeper onto a sofa. Else the step would be refused because of one it is not about. */
function _worseThere(f, now) {
  const over = q => (window.WandShape ? WandShape.over(q).cm : 0);
  return over(f) > over(now) + _DROP_TOL || _deeperIn(f, now).length > 0 || _dropOpenings().some(z => { const r = WandZones.expanded(z); return _overlapDepth(f, r) > _overlapDepth(now, r) + _DROP_TOL; });
}

/** Whom soft rules would bring back now, and where to. Moves nobody. */
function _comeBack(hand) {
  if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return null;
  const { hung } = WandMounting.get(state);
  return WandSolver.fetchBack(state, { stays: id => hand.includes(id) || !!hung[id], fits: _mayComeBack });
}

let _inHand = [];      // a step about two pictures of which only one was moved (a typed distance): the other one stays as well, else the figure would not come
/**
 * "Bild zurückholen" (owner, 26.12.2026): a soft rule that is switched on but not met does not rest. After every step the app brings
 * a picture back to it, in the same undo step, both solvers. Who moves and when it cannot be: WandSolver.fetchBack. What is in the
 * hand stays this time (the other one of a pair comes to it), and so does a picture whose nails are in the wall already.
 * @param {string[]} hand  the pictures this step moved
 * @returns {{ ids: string[], text: string, rules: object[] }|null}  who moved; the sentence about it, '' for a rule that was switched on or made in this very step
 */
function _fetchBack(hand) {
  const { pos, moves } = _comeBack(hand) || { moves: [] };
  if (!moves.length) return null;
  for (const [id, p] of Object.entries(pos)) Object.assign(getFrame(id), p);
  (state.ui = state.ui || {})._lastSolvedPos = Object.fromEntries(state.frames.map(f => [f.id, { x: f.x, y: f.y }]));
  const told = moves.filter(({ rule }) => (_then.rules.get(rule.id) || {}).key === _wcRuleKey(rule)), rules = told.map(m => m.rule), n = rules.length, ids = [...new Set(told.flatMap(m => m.ids))];
  const text = n && `${n === 1 ? 'Eine Regel holt' : `${n} Regeln holen`} ${_named(ids)} zurück${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.`;
  if (n) _saySoon(text, rules);
  return { ids: Object.keys(pos), text: text || '', rules };
}
let _moment = null;
/** For a message that comes in the same moment (it covers what the step itself said), not for the next one. */
function _saySoon(text, rules = [], over = false) {
  (_moment = _moment || []).push({ text, rules, over });
  Promise.resolve().then(() => { _moment = null; });
}
/** What this moment's steps did that nobody asked for, and `msg` does not say yet. */
function _unsaid(msg) {
  const open = (_moment || []).filter(b => !String(msg).includes(b.text) && !(b.over && /übereinander|liegt jetzt über/.test(msg)));      // what lies on what: once, in whichever words
  return open.length ? { text: open.map(b => b.text).join(' '), rules: open.flatMap(b => b.rules).filter(c => state.constraints.includes(c)) } : null;
}
/** Zuhause: what lies on the chosen picture stands on its card, too. Where the card is open and the sentence can be read there, the message leaves it out. */
function _notTwice(msg) {
  const f = window.WandHome && WandHome.on() && WandCard.frame(), box = f && document.getElementById('fe-warnings');
  if (!box || !msg.includes('liegen übereinander.') || msg.includes(WandChecks.MORE.over)) return msg;
  _renderSingleWarnings(f);                                  // the message comes before the card is drawn anew
  for (const chip of box.children) {
    const r = chip.getBoundingClientRect(), on = r.height && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (on && chip.contains(on) && chip.textContent.endsWith('liegen übereinander.')) msg = msg.replace(chip.textContent, '').replace(/  +/g, ' ').trim();
  }
  return msg;
}
if (window.WandImagePool) {
  // A button says what it did, and with that covers what its step had to say: a picture nobody touched never moves without a word (image-strip-toast.js).
  WandImagePool._toastAlso = msg => { const b = _unsaid(msg); return b ? `${msg} ${b.text}` : msg; };
  WandImagePool._toastLess = _notTwice;
}

/** Notes every picture as it is now. The answer puts all of them back (no undo step) and forgets what was to be said about it. Call it before anything is changed. */
function _noteFrames() {
  const nail = window.WandNail && WandNail._typed, typed = nail && structuredClone(nail);      // figures of nail points not complete yet: a turned picture drops them (hardware.js)
  const copy = f => ({ ...f, ...(f.look && { look: { ...f.look } }), ...(f.hardware && { hardware: structuredClone(f.hardware) }), ...(f.assumedSize && { assumedSize: { ...f.assumedSize } }) });
  const was = state.frames.map(f => [f, copy(f)]), quiet = () => { for (const [f, old] of was) { for (const k of Object.keys(f)) delete f[k]; Object.assign(f, copy(old)); } if (typed) WandNail._typed = structuredClone(typed); };      // the fields in their old order, too: two steps that show the same are the same text
  const back = () => {
    quiet();
    if (state.ui) state.ui._lastSolvedPos = null;
    _moment = applyAndCommit.said = null; applyAndCommit.over = ''; applyAndCommit.out = []; applyAndCommit.line = [];
    if (window.WandLedge) WandLedge.remember(state);
    rememberRules(); refreshUI();
  };
  back.at = new Map(was.map(([f, old]) => [f.id, old]));
  back.quiet = quiet;                                      // the pictures alone, nothing drawn: for a try (_putSizes)
  return back;
}

/**
 * A step that may put a picture on a window, a door or a sofa: asked for before it, the answer after applyAndCommit says who lies there now and did not before
 * („„P“ liegt jetzt auf „Fenster“.“), or ''. The older reckoning passes over them when a place is typed, and the line of a staircase may run across one.
 */
function _ontoNow() {
  const from = [..._then.at.values()];
  return () => _liesOn(from);
}
/**
 * Whom a rule brought onto a window or a door in this step, as a sentence or '': the older reckoning does not stop there, and nobody sent them (RG-3). On the thing
 * itself, not in its margin. Those in the hand (`own`) see it; they are only named when they came to lie there in the same step. It is said at every step
 * on it: the message goes with the next key, and the last one is where it stays.
 */
function _broughtOn(own) {
  const on = _dropOpenings().flatMap(z => state.frames.filter(f => { const p = _then.at.get(f.id); return p && _overlapDepth(f, z) > _DROP_TOL && Math.hypot(f.x - p.x, f.y - p.y) > _DROP_TOL; }).map(f => ({ id: f.id, zone: z })));
  return on.some(q => !own.includes(q.id)) ? _onText(on) : '';
}
/** Who lies on what now and did not where they hung before (`from`), as a sentence or ''. */
function _liesOn(from) {
  return _onText(window.WandSolver ? WandSolver.shovedOn(state, from, undefined, true) : []);
}
function _onText(onto) {
  const ids = [...new Set(onto.map(q => q.id))], on = [...new Set(onto.map(q => WandChecks.called(q.zone.label)))];
  return ids.length ? `${_named(ids)} ${ids.length === 1 ? 'liegt' : 'liegen'} jetzt auf ${on.length > 1 ? `${on.slice(0, -1).join(', ')} und ${on.at(-1)}` : on[0]}.` : '';
}

/** The same for those that are only in the free space around it: "„P“ hängt jetzt zu nah an „Fenster“." */
function _nearText(close) {
  const ids = [...new Set(close.map(q => q.id))], at = [...new Set(close.map(q => WandChecks.called(q.zone.label)))];
  return ids.length ? `${_named(ids)} ${ids.length === 1 ? 'hängt' : 'hängen'} jetzt zu nah an ${at.length > 1 ? `${at.slice(0, -1).join(', ')} und ${at.at(-1)}` : at[0]}.` : '';
}

/** Why a size, a distance or a rule is refused: it would take these off the line of the staircase. */
const _fixedText = ids => `${_named(ids)} ${ids.length === 1 ? 'ist an der Sicherheitslinie fixiert und müsste' : 'sind an der Sicherheitslinie fixiert und müssten'} sie verlassen.`;
/**
 * Before a rule is made or switched on. The answer is asked after applyAndCommit: true when it would take a picture off the line of a staircase it is fixed to.
 * Then all is as it was, and it is said: that has to be released first (owner).
 */
function _ruleTried() {
  const back = _noteFrames(), list = state.constraints, was = list.map(c => ({ ...c })), next = state.nextConstraintId;
  return () => {
    const ids = applyAndCommit.line;
    if (!ids.length) return false;
    list.length = 0; list.push(...was); state.constraints = list; state.nextConstraintId = next;
    back(); refreshAll();
    showRuleToast(`Das geht hier nicht: ${_fixedText(ids)} Löse zuerst die Fixierung.`);
    return true;
  };
}

/** "„A“ und „C“ kämen auf „Fenster“ zu liegen." from WandSolver.shovedOn: every picture and every window once. */
function _ontoText(onto) {
  const ids = [...new Set(onto.map(q => q.id))], on = [...new Set(onto.map(q => WandChecks.called(q.zone.label)))];
  return `${_named(ids)} ${ids.length === 1 ? 'käme' : 'kämen'} auf ${on.length > 1 ? `${on.slice(0, -1).join(', ')} und ${on.at(-1)}` : on[0]} zu liegen.`;
}

/**
 * Another size of this picture that a rule answers by pushing somebody out of the wall or onto a window, or a locked one from its place,
 * is refused: nobody leaves the wall, none that was free ends on a window, a locked one never moves. All is put back (`back` from _noteFrames) and it is said, with the way out. Before it is refused because of the slope, a place aside is looked for (_asideUnderSlope).
 * @returns {boolean} refused
 */
function _refusedSize(f, back, again = false) {
  if (!again) _refusedSize.aside = null;
  const { out } = applyAndCommit, far = k => q => Math.abs(q[k] - back.at.get(q.id)[k]) > 0.05, shoved = state.frames.filter(q => q.locked && q !== f && back.at.has(q.id) && (far('x')(q) || far('y')(q)));
  const onto = out.length || shoved.length || !window.WandSolver ? [] : WandSolver.shovedOn(state, [...back.at.values()]).filter(q => q.id !== f.id), onF = onto.map(q => getFrame(q.id));
  const none = !out.length && !shoved.length && !onto.length, up = q => { const p = back.at.get(q.id); return !!p && WandShape.over(q).cm > WandShape.over({ ...q, ...p }).cm + 0.05; };
  const above = !none || !window.WandShape ? [] : state.frames.filter(q => up(q) && (q !== f || (_underCeiling(back.at.get(f.id)) && _placeOn(f, true, true))));      // a rule brought it over the slope; the picture itself only where it had room under it
  const line = !none || above.length ? [] : applyAndCommit.line, onL = line.map(getFrame);      // a rule took it off the line of the staircase it is fixed to
  const off = none && !above.length && !line.length && _onWall(back.at.get(f.id)) && !_onWall(f) && f.width <= state.wall.width + 0.005 && f.height <= state.wall.height + 0.005;      // no rule sent it there, and it is not too large: the ledge it stands on holds it
  if (above.length && !again && _asideFor(f, back)) return _refusedSize(f, back, true);
  // Measured otherwise than planned (S2-3): under the ceiling of the plan, but a rule brought somebody above the other one. Where there is no place under both, it stays as it is, and the card says so.
  if (none && !again && window.WandShape && state.frames.some(q => { const p = back.at.get(q.id), W = p && WandShape.wallFor(p); return !!p && W !== state.wall && WandShape.over(q, W).cm > 0.05; }) && _asideUnderSlope(f, back, false, true)) return _refusedSize(f, back, true);
  if (none && !above.length && !line.length && !off) return _heldAtEdge(f, back, again);
  const under = off || above.includes(f), stand = under && !_placeOn(f, !off) ? _standsOn(f) : null;      // without the ledge there would be room
  const free = under ? _placeOn(f, !off) || _placeOn(f, !off, true) || f : f;      // where it would have to go; a rule kept it from that
  const W = state.wall, side = onL.length > 0 || Math.abs(free.x - f.x) > 0.05 || [...shoved, ...above].some(far('x')) || onF.some(far('x')) || out.some(id => { const q = getFrame(id); return q.x < -0.005 || q.x + q.width > W.width + 0.005; }), high = onL.length > 0 || Math.abs(free.y - f.y) > 0.05 || [...shoved, ...above].some(far('y')) || onF.some(far('y')) || out.some(id => { const q = getFrame(id); return q.y < -0.005 || q.y + q.height > W.height + 0.005; });
  const on = c => c.enabled !== false && (WandRules.axis(c, CT) === 'x' ? side : high), tied = WandSolver.tied({ constraints: state.constraints.filter(on) }, [f.id]);
  const all = stand ? [] : state.constraints.filter(c => on(c) && (c.priority <= 2 || (_then.rules.get(c.id) || {}).met || _met(c, new Map(state.frames.map(q => [q.id, q])))) && WandRules.referencesAny(c, tied)), rules = all.filter(c => WandRules.referencesAny(c, [f.id])), n = rules.length;
  const way = n && out.includes(f.id) ? _windowInWay(f, back.at) : '';
  back();
  const fast = !out.length && !above.length ? [] : [...new Set(all.flatMap(WandRules.frameIds))].filter(id => id !== f.id && getFrame(id) && getFrame(id).locked);
  sayHeld({ rules, text: `Das geht hier nicht: ${out.length || off ? `${_named(off ? [f.id] : out)} ${off || out.length === 1 ? 'käme' : 'kämen'} über den Rand der Wand.` : above.length ? `${_named(above.map(q => q.id))} ${above.length === 1 ? 'käme' : 'kämen'} über die Schräge.` : onto.length ? _ontoText(onto) : line.length ? _fixedText(line) : `${_named(shoved.map(q => q.id))} ${shoved.length === 1 ? 'ist gesperrt und müsste' : 'sind gesperrt und müssten'} sich verschieben.`}${stand ? ` Das Bild steht auf ${WandChecks.called(stand.label)}.` : ''}${n ? ` ${n === 1 ? 'Eine Regel verlangt' : `${n} Regeln verlangen`} das${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.` : ''}${fast.length ? ` ${_named(fast)} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.` : ''}${way}` });
  return true;
}

_refusedSize.aside = null;

/**
 * Another size, and a rule would bring somebody above the slope: is there a place aside, or lower, where every rule holds and all are under it? The heights
 * are those the rules give; who hangs together sideways goes aside by the least that is enough, or who hangs together in height goes down, or both. Nobody comes onto
 * a window or a door by that, a locked one, one on the line of a staircase and one on a ledge keep what holds them. The size is then given once more, there.
 * Beside a window it is tried once more growing over that, as where it has no other room (GR-3).
 * `_refusedSize.aside`: who went aside or down for it, to be said (_sizeText). `both`: under the ceiling of the plan and of the measured wall. @returns {boolean} it hangs there now
 */
function _asideUnderSlope(f, back, overOwn = false, both = false) {
  const W = state.wall, was = back.at, C = q => (both ? WandShape.wallFor(was.get(q.id)) : W);
  if (f.locked || !window.WandSolver || !WandSolver.isKiwiAvailable() || !state.frames.every(q => was.has(q.id))) return false;
  const rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && (c.priority <= 2 || _met(c, was))), from = [...was.values()];
  const { pos, out, degraded } = WandSolver.solveInWall({ ...state, frames: state.frames.map(q => (q === f ? { ...q, ...applyAndCommit.asked.get(q.id) } : { ...q, x: was.get(q.id).x, y: was.get(q.id).y })), constraints: rules }, { movedFrameIds: [f.id], hold: new Set(rules.map(c => c.id)), from, orderFrom: Object.fromEntries(was), overOwn }), no = () => !overOwn && _dropOpenings().length > 0 && _asideUnderSlope(f, back, true, both);
  if (degraded || (out && out.length)) return no();
  const base = new Map(state.frames.map(q => [q.id, { ...q, ...pos[q.id] }])), zones = _dropOpenings(), counts = q => _underCeiling(was.get(q.id));
  const holds = at => rules.every(c => _met(c, at)), high = at => [...at.values()].filter(q => counts(q) && WandShape.over(q, C(q)).cm > 0.05);
  if (!holds(base)) return no();
  const tied = (k, id) => [...WandSolver.tied({ constraints: rules.filter(c => WandRules.axis(c, CT) === k) }, [id])];
  const fixed = (q, k) => q.locked || (q.staircaseLineLocked && isStaircaseWall()) || (k === 'y' && !!_standsOn(q));
  /** May it hang there: on the wall, on its ledge, on no window it was free of? */
  const may = q => {
    const w = { ...q, x: was.get(q.id).x, y: was.get(q.id).y, width: was.get(q.id).width, height: was.get(q.id).height }, b = base.get(q.id), ledge = _standsOn(q);
    return (_onWall(q) || !_onWall(b)) && (!ledge || (q.x + q.width / 2 >= ledge.x && q.x + q.width / 2 <= ledge.x + ledge.width)) && zones.every(z => { const r = WandZones.expanded(z); return _overlapDepth(q, r) <= Math.max(0, _overlapDepth(w, r), _overlapDepth(b, r)) + _DROP_TOL; });
  };
  /** Would it pass a window on the way? Nobody is carried across one (as with a new distance, _ksBeside). */
  const across = (q, p) => { const way = { x: Math.min(q.x, p.x), y: Math.min(q.y, p.y), width: q.width + Math.abs(q.x - p.x), height: q.height + Math.abs(q.y - p.y) }; return zones.some(z => _overlapDepth(way, z) > _DROP_TOL && !(_overlapDepth(q, z) > _DROP_TOL)); };
  /** All that are too high go along k, each with those tied to it by the least that is enough; null when somebody cannot. */
  const go = (at, k) => {
    const to = new Map(at), done = new Set();
    for (const q0 of high(at)) {
      if (done.has(q0.id)) continue;
      const group = tied(k, q0.id).map(id => at.get(id)), size = k === 'x' ? 'width' : 'height';
      for (const q of group) done.add(q.id);
      if (group.some(q => fixed(q, k))) return null;
      // The least way touches something: the slope, the edge of the wall, a window.
      const tries = group.flatMap(q => [...(k === 'x' ? WandShape.between(q.y, q, 0, C(q)).map((v, i) => (i ? Math.floor(v * 100 + 1e-6) : Math.ceil(v * 100 - 1e-6)) / 100) : [Math.ceil(WandShape.needY(q, C(q), 0) * 100 - 1e-6) / 100, W.height - q.height]), ...zones.map(WandZones.expanded).flatMap(z => [z[k] - q[size], z[k] + z[size]])].map(v => v - q[k])).sort((a, b) => Math.abs(a) - Math.abs(b));
      const by = tries.find(d => group.every(q => { const p = { ...q, [k]: q[k] + d }; return may(p) && !across(q, p) && (!counts(p) || !WandShape.over(p, C(p)).cm); }));
      if (by === undefined) return null;
      for (const q of group) to.set(q.id, { ...q, [k]: q[k] + by });
    }
    return to;
  };
  const far = at => [...at.values()].reduce((sum, q) => sum + Math.hypot(q.x - base.get(q.id).x, q.y - base.get(q.id).y), 0);
  const good = at => !!at && !high(at).length && holds(at);
  // Aside, or down; else down as far as it goes in steps, and aside from there.
  let best = [go(base, 'x'), go(base, 'y')].filter(good).sort((p, q) => far(p) - far(q))[0] || null;
  if (!best) for (const id of new Set(high(base).map(q => q.id))) {
    const group = tied('y', id);
    if (group.some(i => fixed(base.get(i), 'y'))) continue;
    const room = Math.min(...group.map(i => W.height - base.get(i).height - base.get(i).y));
    for (let i = 1; i <= 40 && room > 0.05; i++) {
      const at = new Map(base); for (const j of group) at.set(j, { ...base.get(j), y: base.get(j).y + room * i / 40 });
      const to = high(at).length ? go(at, 'x') : at;
      if (good(to) && [...to.values()].every(q => may(q) && !across(base.get(q.id), { ...q, x: base.get(q.id).x })) && (!best || far(to) < far(best))) best = to;
    }
  }
  if (!best) return no();
  const now = { ...f }, typed = window.WandNail && WandNail._typed ? structuredClone(WandNail._typed) : null;
  back();                                                  // from the plan as it was, in one step
  Object.assign(f, now); if (typed) WandNail._typed = typed;
  for (const q of state.frames) { const p = best.get(q.id); q.x = p.x; q.y = p.y; }
  _placed = true;
  try { applyAndCommit([f.id]); } finally { _placed = false; }
  _refusedSize.aside = state.frames.filter(q => { const b = base.get(q.id); return Math.hypot(q.x - b.x, q.y - b.y) > 0.05; });
  return true;
}
/** The same, where the wall was measured otherwise than planned first under both ceilings (S2-3). */
const _asideFor = (f, back) => (state.frames.some(q => back.at.has(q.id) && WandShape.wallFor(back.at.get(q.id)) !== state.wall) && _asideUnderSlope(f, back, false, true)) || _asideUnderSlope(f, back);

/** A picture that is kept from its place on the wall by a rule, because its partner would come onto a window or a door by that: this is said, too (a sentence of its own, or ''). */
function _windowInWay(f, was) {
  const to = window.WandSolver && WandSolver.isKiwiAvailable() ? _placeOn(f, _underCeiling(was.get(f.id))) : null;
  if (!to) return '';
  const rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && _met(c, was)), from = [...was.values()];
  const { pos } = WandSolver.solveKiwi({ ...state, frames: state.frames.map(q => ({ ...q, ...(q === f ? to : was.get(q.id)) })), constraints: rules }, { movedFrameIds: [f.id], passThrough: true, hold: new Set(rules.map(c => c.id)), from });
  const on = Math.hypot(pos[f.id].x - to.x, pos[f.id].y - to.y) > 0.05 ? [] : WandSolver.shovedOn(state, from, pos).filter(q => q.id !== f.id);
  return on.length ? ` ${WandChecks.called(on[0].zone.label)} ist im Weg.` : '';
}

/** The same for several, as they stand now with their new size: the windows and doors a partner is held beside because it hung in their margin already (RC-4b). */
function _windowsInWay(sized, was) {
  if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return [];
  const rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && _met(c, was)), from = [...was.values()];
  const { pos } = WandSolver.solveKiwi({ ...state, constraints: rules }, { movedFrameIds: sized.map(f => f.id), passThrough: true, hold: new Set(rules.map(c => c.id)), from });
  return [...new Set(WandSolver.shovedOn(state, from, pos).filter(q => _overlapDepth(was.get(q.id), WandZones.expanded(q.zone)) > _DROP_TOL).map(q => q.zone))];
}

/** The end of _refusedSize: a soft rule would have to give way because the picture is at the edge of the wall. @returns {boolean} refused */
function _heldAtEdge(f, back, again = false) {
  const gave = _gaveAtEdge([f], back.at, new Map(state.frames.map(q => [q.id, { ...q }])));
  if (!gave.length) return false;
  const atSlope = W => !gave.out.length && !!window.WandShape && !!WandShape.slope(state.wall) && WandShape.askOn(W, () => _aboveSlope(f) > -0.06), measured = !atSlope(state.wall) && atSlope(WandShape.wallFor(back.at.get(f.id)));
  const who = gave.out.length ? gave.out : [f.id], where = measured || atSlope(state.wall) ? 'über die Schräge' : 'über den Rand der Wand', wide = measured ? WandShape.widthWhy({ measured: WandMounting.asMeasured(state).wall.width }) : '';
  if (where === 'über die Schräge' && !again && _asideFor(f, back)) return _refusedSize(f, back, true);
  // As with fixed rules: those of the picture itself are named, the others hang on them.
  const axes = gave.map(c => WandRules.axis(c, CT)), all = state.constraints.filter(c => c.enabled !== false && axes.includes(WandRules.axis(c, CT)) && WandRules.frameIds(c).every(id => back.at.has(id)) && _met(c, back.at)), tied = WandSolver.tied({ constraints: all }, [f.id]);
  const own = gave.filter(c => WandRules.referencesAny(c, [f.id])), rules = own.length ? own : all.filter(c => WandRules.referencesAny(c, [f.id])), n = rules.length;
  const fast = [...new Set((own.length ? own : all.filter(c => WandRules.referencesAny(c, tied))).flatMap(WandRules.frameIds))].filter(id => id !== f.id && getFrame(id).locked), way = _windowInWay(f, back.at);
  back();
  sayHeld({ rules, text: `Das geht hier nicht: ${_named(who)} ${who.length === 1 ? 'käme' : 'kämen'} ${where}.${wide} ${n === 1 ? 'Eine Regel verlangt' : `${n} Regeln verlangen`} das${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.${fast.length ? ` ${_named(fast)} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.` : ''}${way}` });
  return true;
}

/**
 * Another size for several pictures at once ("Für alle", "Gleich gross", a frame type). As for one picture (_refusedSize) no locked one
 * leaves its place, and no rule brings anybody over the edge of the wall or onto a window or a door (GX-1): a picture whose new size
 * would do that is left out, all others get theirs. Where a picture only grows over the frame of a window itself, that is as before.
 * A row that makes room ("Für alle") counts like a rule: nobody is sent deeper onto a window or a door than its own new size takes it (FR-3, RC-4b).
 * Nor does anybody come over the slope of the ceiling: as at the edge it goes back under it, or is left out. Only the pictures are changed here; the caller commits, with the same `ids`.
 * @param {object[]} frames  who shall get another size
 * @param {(some: object[]) => void} put  gives it to these. It is called again for every try, always from the plan as it was.
 *   `put.keeps`: what of a picture stays where it is by its size alone: its middle, 'corner' (top left), or 'place' (where `put` brings it: they grow as one group)
 * @param {(some: object[]) => string[]} [ids]  whom the step is about when these get it
 * @returns {object[]} who was left out; `why` on it: what would have happened, for _whyLeft
 */
function _putSizes(frames, put0, ids = some => some.map(f => f.id)) {
  const put = Object.assign(some => { put0(some); _toItsLine(state.frames); }, { keeps: put0.keeps }), onLine = _lineFrames();
  const back = _noteFrames(), ui = state.ui = state.ui || {}, last = ui._lastSolvedPos;
  const from = state.frames.map(f => ({ id: f.id, ...back.at.get(f.id) })), was = new Map(from.map(p => [p.id, p])), whole = new Set(from.filter(_onWall).map(p => p.id));
  const zones = !window.WandZones ? [] : WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame' && z.kind !== 'furniture').map(z => [z, WandZones.expanded(z)]);
  /** What the rules make of it: [what kind, who, which window]. */
  const harm = (some, moved = ids(some)) => {
    back.quiet(); put(some);
    const { pos, solved } = solve(moved), all = [];
    ui._lastSolvedPos = last;
    const at = Object.fromEntries(state.frames.map(f => [f.id, pos[f.id] && (solved || !moved.includes(f.id)) ? pos[f.id] : { x: f.x, y: f.y }]));
    const far = f => Math.max(Math.abs(at[f.id].x - f.x), Math.abs(at[f.id].y - f.y)) > 0.05;
    for (const f of state.frames) if (f.locked && far(f)) all.push(['locked', f.id]);
    for (const f of onLine) if (_offLine({ ...f, ...at[f.id] })) all.push(['line', f.id]);
    if (window.WandSolver) for (const id of new Set([...WandSolver.leaves(WandSolver.room(state, from), at), ...state.frames.filter(f => whole.has(f.id) && !_onWall({ ...f, ...at[f.id] })).map(f => f.id)])) all.push(['edge', id]);      // also by its own size alone
    for (const f of state.frames) {
      const w = was.get(f.id), alone = _byItself(f, w, put.keeps), there = { ...f, ...at[f.id] };
      if (window.WandShape && WandShape.over(there).cm && !WandShape.over({ ...f, ...w }).cm) all.push(['slope', f.id]);      // as the edge: also by its own size alone
      // Not on it before, and not brought there by its own size alone: a rule counts its margin, too, the row that makes room only the thing itself.
      const pushed = Math.max(Math.abs(there.x - alone.x), Math.abs(there.y - alone.y)) > 0.05;
      for (const [z, r] of zones) if (_overlapDepth(w, z) <= 0.05 && ((far(f) && _overlapDepth(there, r) > Math.max(0, _overlapDepth(w, r), _overlapDepth(f, r)) + 0.05)
        || (pushed && _overlapDepth(there, z) > Math.max(0, _overlapDepth(alone, z)) + 0.05))) all.push(['zone', f.id, z]);
    }
    for (const c of _gaveAtEdge(some.filter(f => !f.locked), was, new Map(state.frames.map(f => [f.id, { ...f, ...at[f.id] }])))) for (const f of some) if (WandSolver.tied(state, WandRules.frameIds(c)).has(f.id)) all.push(['edge', f.id]);
    if (all.some(q => q[0] === 'edge')) { const on = _windowsInWay(moved.map(getFrame), was); for (const q of all) if (q[0] === 'edge') q.also = on; }      // it is sent there because of a window: named as well
    return all;
  };
  const now = harm(frames);
  if (!now.length) return [];
  const same = q => q[0] + '|' + q[1] + '|' + (q[2] ? q[2].id : ''), anyway = new Set(harm([], ids(frames)).map(same)), bad = some => harm(some).filter(q => !anyway.has(same(q)));      // a fixed rule that is not met moves it whatever the sizes are
  const tied = window.WandSolver ? WandSolver.tied(state, now.map(q => q[1])) : new Set(frames.map(f => f.id)), why = [];
  let kept = frames.filter(f => !tied.has(f.id));
  if (bad(kept).length) kept = [];
  for (const f of frames) {                                // one after the other: two may be too much where each alone has room
    if (kept.includes(f)) continue;
    const more = frames.filter(q => q === f || kept.includes(q)), no = bad(more);
    if (no.length) why.push(...no.map(q => Object.assign(q, { of: f }))); else kept = more;
  }
  back.quiet(); put(kept);
  return Object.assign(frames.filter(f => !kept.includes(f)), { why });
}
/** Where this picture would hang with its new size if nobody else grew. `was`: as it was. */
function _byItself(f, was, keeps = 'middle') {
  if (keeps === 'place') return f;
  const q = { ...f, x: keeps === 'corner' ? was.x : was.x + (was.width - f.width) / 2, y: keeps === 'corner' ? was.y : was.y + (was.height - f.height) / 2 };
  _backOnWall(q, was);
  return q;
}
/** Why somebody was left out: every reason once. `main`: as a main clause after "Mit 80 cm". */
function _whyLeft(left, main) {
  const has = k => (left.why || []).filter(q => q[0] === k), on = [...new Set([...has('zone').map(q => q[2]), ...has('edge').flatMap(q => q.also || [])].map(z => WandChecks.called(z.label)))], where = on.length > 1 ? `${on.slice(0, -1).join(', ')} oder ${on.at(-1)}` : on[0];
  const edge = has('edge').length > 0, high = has('slope').length > 0, line = has('line').length > 0, locked = has('locked').length > 0 || !(edge || high || line || on.length), parts = [];
  if (main) return locked ? 'müsste sich ein gesperrtes Bild verschieben' : edge ? 'käme ein Bild über den Rand der Wand' : high ? 'käme ein Bild über die Schräge' : line ? 'müsste ein fixiertes Bild die Sicherheitslinie verlassen' : `käme ein Bild auf ${where} zu liegen`;
  if (locked) parts.push('sich sonst ein gesperrtes Bild verschieben müsste');
  if (line) parts.push(`${parts.length ? '' : 'sonst '}ein fixiertes Bild die Sicherheitslinie verlassen müsste`);
  const at = [edge && 'über den Rand der Wand', high && 'über die Schräge', on.length && `auf ${where}`].filter(Boolean).join(' oder ');
  if (at) parts.push(`${parts.length ? '' : 'sonst '}ein Bild ${at} käme`);
  return `weil ${parts.join(' oder ')}`;
}
const _allNamed = left => { const n = left.map(f => WandChecks.called(f)); return n.length > 3 ? `${n.slice(0, 2).join(', ')} und ${n.length - 2} weitere Bilder` : [n.slice(0, -1).join(', '), n.at(-1)].filter(Boolean).join(' und '); };
/** Who was left out, as the end of a sentence about the others; '' when nobody was. */
const _butNot = left => (left.length ? `, nur ${_allNamed(left)} nicht, ${_whyLeft(left)}` : '');
/** The same as a sentence of its own. */
const _stayAsTheyAre = left => `${_allNamed(left)} ${left.length === 1 ? 'bleibt, wie es ist' : 'bleiben, wie sie sind'}, ${_whyLeft(left)}.`;
const _onWall = f => f.x >= -0.005 && f.y >= -0.005 && f.x + f.width <= state.wall.width + 0.005 && f.y + f.height <= state.wall.height + 0.005;
/** Whole on the wall, and with `cut` whole under the slope of its ceiling as well. */
const _whole = (f, cut) => _onWall(f) && !(cut && WandShape.over(f).cm);
/** Does the slope count for a picture that hung there before? Not for one that stuck out above it already. */
const _underCeiling = was => !!window.WandShape && !!WandShape.slope(state.wall) && !WandShape.over(was).cm;
/** The ledge this picture stands on: its height comes from there (WandLedge.follow), so it only goes along it. */
const _standsOn = f => (window.WandLedge ? WandLedge.holds(f, state) : null);
/**
 * The nearest place where this picture is whole on the wall: from the edges only as far as it must, from the slope down or to the side, whichever is shorter;
 * where neither is enough, both together. On a ledge only where it still stands on it, with `off` also away from it. `ok`: what else a place has to be. Null: it has no room.
 */
function _placeOn(f, cut, off = false, ok = () => true) {
  const W = state.wall, ledge = off ? null : _standsOn(f), low = W.height - f.height, x = Math.max(0, Math.min(f.x, W.width - f.width)), y = ledge ? ledge.y - f.height : Math.max(0, Math.min(f.y, low));
  const stairs = !!f.staircaseLineLocked && isStaircaseWall(), can = p => {
    const q = { ...f, ...p };
    if (stairs) enforceStaircaseLineLock(q);
    return _whole(q, cut) && ok(q) && (!ledge || (q.x + q.width / 2 >= ledge.x && q.x + q.width / 2 <= ledge.x + ledge.width)) ? { x: q.x, y: q.y } : null;
  };
  if (can({ x, y })) return can({ x, y });
  if (!cut) return null;
  if (stairs) {                                            // its height comes from the line of the stairs: along that
    const s = WandShape.nearest(f, 0, { at: y, ok: can });
    if (s) return can(s);
    for (let d = 0.5; d < W.width; d += 0.5) for (const to of [x - d, x + d]) if (to >= 0 && to <= W.width - f.width && can({ x: to, y })) return can({ x: to, y });
    return null;
  }
  return WandShape.nearest(f, 0, { at: ledge ? y : null, ok: can });
}
/**
 * Another size keeps the top left corner (Galerie) or the middle (Zuhause): one that would grow over the edge of the wall or the slope of the ceiling by
 * that goes back onto it. Not a locked one, and not one that has no room there, or none on the ledge it stands on: it stays where it is. @returns {boolean} it moved
 */
function _backOnWall(f, was) {
  if (f.locked || !_onWall(was)) return false;
  const ledge = _standsOn(f);
  if (ledge) f.y = ledge.y - f.height;                      // it stays on it, as after every commit
  // Measured otherwise than planned: under both ceilings where it hung so and there is room, else as the plan has it (S2-3).
  const cut = _underCeiling(was), W = window.WandShape ? WandShape.wallFor(was) : state.wall, both = W !== state.wall && WandShape.askOn(W, () => (_whole(f, true) ? f : _placeOn(f, true)));
  const to = both || (_whole(f, cut) ? null : _placeOn(f, cut) || (cut && _placeOn(f, false))), far = !!to && (Math.abs(f.x - to.x) > 0.05 || Math.abs(f.y - to.y) > 0.05);
  if (to) Object.assign(f, { x: to.x, y: to.y });
  return far;
}
/** The same in the card of Zuhause. One that hung beyond the edge before comes onto the wall by another size, as it always did. */
function _fitOnWall(f, was) {
  if (_onWall(was)) return _backOnWall(f, was);
  f.x = Math.max(0, Math.min(state.wall.width - f.width, f.x)); f.y = Math.max(0, Math.min(state.wall.height - f.height, f.y));
  return false;
}
/** A locked one does not go back, so a size that would take it over the edge or the slope is refused, as for several it is left out. @returns {boolean} refused, all is put back and it is said */
function _lockedOut(f, back) {
  const was = back.at.get(f.id);
  if (!f.locked || !_onWall(was) || _whole(f, _underCeiling(was))) return false;
  const where = _onWall(f) ? 'über die Schräge' : 'über den Rand der Wand';
  back();
  showRuleToast(`Das geht hier nicht: ${WandChecks.called(f)} käme ${where}. Das Bild ist gesperrt.`);
  return true;
}
/**
 * Zuhause: the soft rules of these pictures, also through others (GR-2), that were met before and are not now, because one of them stands at the edge of the wall or at the slope and
 * cannot give way. Owner, 27.12.2026: the rule stays intact and the size is refused. (A soft rule still gives way before a locked partner or a window.)
 * `out` on it: who would be sent over the edge, when it is not the picture itself that stands there.
 */
function _gaveAtEdge(sized, was, at) {
  if (!window.WandHome || !WandHome.on()) return Object.assign([], { out: [] });
  const W = state.wall, near = (f, k) => { const q = at.get(f.id); if (q[k === 'x' ? 'width' : 'height'] > W[k === 'x' ? 'width' : 'height'] + 0.005) return false;      // larger than the wall: it keeps its place, no rule is to blame
    const low = k === 'x' ? q.x : q.y, high = k === 'x' ? W.width - q.x - q.width : W.height - q.y - q.height;
    return Math.min(low, high) < 0.06 || (_underCeiling(was.get(f.id)) && WandShape.askOn(WandShape.wallFor(was.get(f.id)), () => _aboveSlope(q) > -0.06 && !!_placeOn(q, true, true))); };
  const lost = state.constraints.filter(c => c.enabled !== false && c.priority > 2 && WandRules.frameIds(c).every(id => was.has(id) && at.has(id)) && _met(c, was) && !_met(c, at));
  const own = lost.filter(c => sized.some(f => _onWall(was.get(f.id)) && WandRules.referencesAny(c, [f.id]) && near(f, WandRules.axis(c, CT))));
  if (!lost.length || own.length) return Object.assign(own, { out: [] });
  // Would they all be met if the wall had no edges? Then it is the edge that breaks them, wherever in the row it does.
  const free = _withoutEdges(sized, was, at), out = free ? WandSolver.leaves(WandSolver.room({ ...state, frames: free.map(f => ({ ...f, ...at.get(f.id) })) }, [...was.values()]), Object.fromEntries(free.map(f => [f.id, f]))) : [];
  if (!out.length) return Object.assign([], { out });
  const there = new Map(free.map(f => [f.id, f])), big = (f, k) => at.get(f.id)[k === 'x' ? 'width' : 'height'] > W[k === 'x' ? 'width' : 'height'] + 0.005;
  return Object.assign(lost.filter(c => { const k = WandRules.axis(c, CT), tied = WandSolver.tied(state, WandRules.frameIds(c)), F = sized.filter(f => tied.has(f.id)); return _met(c, there) && F.length > 0 && F.every(f => _onWall(was.get(f.id)) && !big(f, k)) && out.some(id => tied.has(id)); }), { out });
}
/** The pictures (copies) where the rules that were met before would bring them with their new size if the wall had no edges. Null when a window or a door is in the way as well: then the rule gives way to that. */
function _withoutEdges(sized, was, at) {
  if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return null;
  const frames = state.frames.filter(f => was.has(f.id)).map(f => ({ ...f, ...at.get(f.id) })), from = [...was.values()], rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && _met(c, was)), s = { ...state, frames, constraints: rules };
  const { pos, degraded } = WandSolver.solveKiwi(s, { movedFrameIds: sized.filter(f => !f.locked).map(f => f.id), hold: new Set(rules.map(c => c.id)), from, orderFrom: Object.fromEntries(was) });
  return degraded || WandSolver.shovedOn(s, from, pos).length ? null : frames.map(f => ({ ...f, x: pos[f.id].x, y: pos[f.id].y }));
}
/** Does it stick out over the slope, on the wall as it was measured? */
const _highNow = q => !!window.WandShape && !!WandShape.slope(state.wall) && WandShape.over(q, WandMounting.asMeasured(state).wall).cm > 0;
/** Who went back onto the wall, as a sentence; '' for nobody. Of one who sticks out over the slope all the same only that it moved (SB-1). */
function _backText(moved) {
  const still = moved.filter(_highNow), back = moved.filter(f => !still.includes(f));
  return [_onWallText(back), !still.length ? '' : `${_named(still.map(q => q.id))} ${still.length === 1 ? 'ist' : 'sind'} etwas verschoben.`].filter(Boolean).join(' ');
}
const _onWallText = moved => (!moved.length ? '' : moved.length === 1 ? `${WandChecks.called(moved[0])} ist etwas verschoben, damit das Bild an der Wand bleibt.` : `${_named(moved.map(f => f.id))} sind etwas verschoben, damit sie an der Wand bleiben.`);
/** What a new size brought about for this picture itself: it has no room on the wall, or it went back onto it (`moved`). '' when neither. */
function _sizeText(f, moved) {
  const wide = f.width > state.wall.width + 0.005, tall = f.height > state.wall.height + 0.005, who = WandChecks.called(f);
  // Under the ceiling of the plan, above that of the measured width (S2-3): nobody is said to stay on the wall who sticks out there, only that it moved.
  const real = window.WandShape && WandShape.slope(state.wall) ? WandMounting.asMeasured(state).wall : state.wall, high = q => real !== state.wall && WandShape.over(q, real).cm > 0, room = () => !!WandShape.askOn(WandShape.both(), () => _placeOn(f, true, true));
  if (high(f) && !wide && !tall && !WandShape.over(f).cm && !room()) return `${who} hat unter der Schräge keinen Platz.${WandShape.widthWhy(WandShape.over(f, real))}`;
  const went = [...new Set([...(moved ? [f] : []), ...(_refusedSize.aside || [])])];
  return wide || tall ? `${who} ist ${wide && tall ? 'grösser' : wide ? 'breiter' : 'höher'} als die Wand.`
    : window.WandShape && WandShape.over(f).cm && !_placeOn(f, true, true) ? `${who} hat ${_placeOn({ ...f, staircaseLineLocked: false }, true, true) ? 'an der Sicherheitslinie ' : ''}unter der Schräge keinen Platz.` : _backText(went);
}
/**
 * After another size for one picture, in one message: that it was put back onto the wall (`moved`) or is larger than the wall, `more` (the
 * hanger has to be measured anew), then what the step itself has to say. Nothing of the first three: applyAndCommit has said the rest.
 */
function _saySized(f, moved, more) {
  const own = [_sizeText(f, moved), more].filter(Boolean);
  if (own.length) _sayWith(own.join(' '));
}
/** This first, then what the step has to say, in one message. */
function _sayWith(msg) {
  const said = applyAndCommit.said;
  sayHeld({ rules: [], ...said, text: _andOver([msg, said && said.text].filter(Boolean).join(' ')) });
}

/**
 * A frame type for several pictures: `done` is only said when somebody was left out. A type keeps the top left corner; one that would
 * grow over the edge of the wall or the slope by that goes back onto it, as with "Gleich gross". A locked one does not, so it is left out.
 */
function _putType(frames, put, done) {
  const back = _noteFrames(), onWall = some => {
    put(some);
    for (const f of some) _backOnWall(f, back.at.get(f.id));
  };
  onWall.keeps = 'corner';
  const left = _putSizes(frames, onWall, () => []);            // nobody is held at the place: the rules spread them to both sides
  applyAndCommit();
  const said = applyAndCommit.said;
  if (left.length) sayHeld({ rules: [], ...said, text: _andOver([left.length < frames.length && done, _stayAsTheyAre(left), said && said.text].filter(Boolean).join(' ')) });
}

/**
 * What was moved lies on top and stays in reach: the moved pictures over all others, what came along by a rule over those
 * that stayed. @returns {[object, object[]][]} who lies over whom: [[picture, [pictures under it]], …]
 */
function _liftMoved(moved, came) {
  const rest = state.frames.filter(f => !moved.includes(f)), stayed = rest.filter(f => !came.includes(f));
  const over = [...moved.map(f => [f, rest]), ...came.map(f => [f, stayed])].map(([f, all]) => [f, all.filter(q => _overlapDepth(f, q) > _DROP_TOL)]).filter(([, under]) => under.length);
  if (over.length) {
    const lift = f => (moved.includes(f) ? 2 : over.some(([q]) => q === f) ? 1 : 0);         // drawn last
    const order = drawOrder();
    [0, 1, 2].flatMap(k => order.filter(f => lift(f) === k)).forEach((f, i) => { f._top = i; });
  }
  return over;
}
/** The same in words. `several`: more than one picture was moved, so none is named (Galerie). */
function _overText(over, several) {
  if (WandChecks.onlyWarns()) return WandChecks.few(WandChecks.overlapTexts(over.flatMap(([p, all]) => all.map(q => [p, q]))), WandChecks.MORE.over).join(' ');
  const [f, under] = over[0];
  return several || over.length > 1 ? 'Bilder liegen jetzt übereinander.' : under.length === 1 ? `${WandChecks.called(f)} liegt jetzt über ${WandChecks.called(under[0])}.` : `${WandChecks.called(f)} liegt jetzt über ${under.length} Bildern.`;
}

/**
 * After a step that is no drag: what lies on each other since this step, because the others stay where they are. On top as
 * after a drag; '' when nothing is new (the next arrow key does not say it again). With another size also who hangs behind furniture
 * now: it stops nobody then (_ksInWall in solver-kiwi.js).
 */
function _overSince(moved) {
  const was = _then.at, lay = (a, b) => was.has(a.id) && was.has(b.id) && _overlapDepth(was.get(a.id), was.get(b.id)) > _DROP_TOL;
  const own = moved.map(getFrame), came = state.frames.filter(f => { const p = was.get(f.id); return !own.includes(f) && p && Math.hypot(f.x - p.x, f.y - p.y) > _DROP_TOL; });
  const grown = WandChecks.onlyWarns() && own.some(f => { const p = was.get(f.id); return p && (p.width !== f.width || p.height !== f.height); });
  const hits = !grown ? [] : WandChecks.nearFurniture([...own, ...came], WandZones.list(state)).filter(h => h.behind && was.has(h.f.id) && !(_overlapDepth(was.get(h.f.id), h.z) > _DROP_TOL));
  const near = WandChecks.few(WandChecks.nearTexts(hits), WandChecks.MORE.near).join(' ');
  const pairs = WandChecks.overlapPairs(state.frames, [...own, ...came].map(f => f.id));
  if (!pairs.some(([a, b]) => !lay(a, b))) return near;
  const over = _liftMoved(own, came);                                        // the whole pile, as after a drag; and those moved together, which may now lie on each other
  return [WandChecks.onlyWarns() || !over.length ? _overText(pairs.map(([a, b]) => [a, [b]]), true) : _overText(over, own.length > 1), near].filter(Boolean).join(' ');
}

/**
 * The pictures were let go: off a window or a door, and on top of the pictures they lie over.
 * Part of the same undo step, as is what a rule brings back now (`settleDrop.back`).
 * @param {{id, x, y}[]} [start]  where every picture hung before the drag: tells who came along by a rule. Without it (it came from another wall) it is a step in any case
 * @returns {string} what to tell the user, '' when there is nothing to say
 */
function settleDrop(ids, start = []) {
  const moved = ids.map(getFrame).filter(Boolean), one = moved.length === 1 && moved[0].name, said = [];
  let open = '', free = true;
  // Those a rule brought along are looked after as well: nobody put them on the door (RG-3).
  const was = new Map(start.map(p => [p.id, p])), at0 = id => ({ ...getFrame(id), ...was.get(id) }), worse = (f, z) => _overlapDepth(f, WandZones.expanded(z)) > Math.max(0, _overlapDepth(at0(f.id), WandZones.expanded(z))) + _DROP_TOL;      // each window by itself: off one and onto another counts
  const brought = state.frames.filter(f => was.has(f.id) && !moved.includes(f) && !f.locked && Math.hypot(f.x - was.get(f.id).x, f.y - was.get(f.id).y) > _DROP_TOL && _dropOpenings().some(z => worse(f, z))), block = [...moved, ...brought];
  const held = () => _dropOpenings().filter(z => block.some(f => _overlapDepth(f, WandZones.expanded(z)) > _DROP_TOL && !(brought.includes(f) && !worse(f, z)))), near = held()[0];
  if (near) {
    const on = held().find(z => block.some(f => _overlapDepth(f, z) > _DROP_TOL));       // only in its margin: a few cm, no words
    // How far a picture is outside the wall or on an opening. What a rule pulls along on the way must not end there: nobody put it there.
    const before = state.frames.map(f => [f, f.x, f.y, moved.includes(f) ? Infinity : Math.max(0, _misplaced(brought.includes(f) ? at0(f.id) : f)) + _DROP_TOL]);
    free = false;
    // Several in the hand stay as they lie to each other, if there is such a place: a rule that holds one of them let the others slide off alone (RB-2).
    const lie = moved.map(f => [f, f.x, f.y]), apart = () => { const [[a, ax, ay]] = lie; return lie.some(([f, x, y]) => Math.abs(f.x - a.x - x + ax) > 0.05 || Math.abs(f.y - a.y - y + ay) > 0.05); };
    // A rule may hold the height, or the side. Only when no near place holds, because of what a rule brings along, a far one counts.
    for (const [only, far, any] of [...(moved.length > 1 ? [false, true] : [true]).flatMap(any => [['', false, any], ['x', false, any], ['y', false, any], ['', true, any], ['x', true, any], ['y', true, any]])]) {
      const way = _nearestFree(block, only, far);
      if (!way) continue;
      for (const f of moved) {
        f.x += way.dx; f.y += way.dy;
        if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
      }
      applyAndCommit(ids, true);
      free = !held().length && before.every(([f, , , most]) => _misplaced(f) <= most) && (any || !apart());
      if (free) break;
      for (const [f, x, y] of before) { f.x = x; f.y = y; }
      applyAndCommit(ids, true);
    }
    const far = before.some(([f, x, y]) => Math.hypot(f.x - x, f.y - y) > WandHang.GAP_CM), z = on || near;
    const lies = free ? [] : block.filter(f => _overlapDepth(f, z) > _DROP_TOL).map(f => f.id), alone = one && !brought.length;
    // On another window or door than the one named: said as well.
    const more = free || !brought.length ? '' : _onText(held().filter(q => q !== z).flatMap(q => block.filter(f => _overlapDepth(f, q) > _DROP_TOL).map(f => ({ id: f.id, zone: q }))));
    if (on || far) open = !free ? (brought.length ? `${_named(lies.length ? lies : brought.map(f => f.id))} ${(lies.length || brought.length) === 1 ? 'liegt' : 'liegen'} jetzt über „${z.label}“. Ein freier Platz war nicht zu finden.` : one ? `„${one}“ liegt jetzt über „${z.label}“. Ein freier Platz war nicht zu finden.` : `Bilder liegen jetzt über „${z.label}“. Ein freier Platz war nicht zu finden.`)
      : alone ? `„${z.label}“ bleibt frei: „${one}“ hängt jetzt am nächsten freien Platz.` : `„${z.label}“ bleibt frei: Die Bilder hängen jetzt am nächsten freien Platz.`;
    if (open && more) open += ` ${more}`;
  }
  const went = !start.length || state.frames.some(f => { const p = was.get(f.id); return !p || Math.hypot(f.x - p.x, f.y - p.y) > 0.005; });
  const back = settleDrop.back = went ? _fetchBack(_own(ids)) : null;
  // Who lies over whom now.
  const came = state.frames.filter(f => !moved.includes(f) && was.has(f.id) && Math.hypot(f.x - was.get(f.id).x, f.y - was.get(f.id).y) > _DROP_TOL);
  const over = _liftMoved(moved, came);
  // One that a rule held may now lie under one that went on with the hand.
  if (start.length) for (const [i, f] of moved.entries()) {
    const under = moved.slice(i + 1).filter(q => _overlapDepth(f, q) > _DROP_TOL && !(_overlapDepth(at0(f.id), at0(q.id)) > _DROP_TOL));
    if (under.length) over.push([f, under]);
  }
  if (open && !(free && over.some(([f]) => moved.includes(f)))) said.push(open);              // on a picture it is no free place: then only what it lies over
  if (over.length) said.push(_overText(over, moved.length > 1));
  if (WandChecks.onlyWarns()) said.push(...WandChecks.few(WandChecks.nearTexts(WandChecks.nearFurniture([...moved, ...came], WandZones.list(state))), WandChecks.MORE.near));
  if (back && back.text) said.push(back.text);
  return said.join(' ');
}

settleDrop.back = null;

/** After a drag, before settleDrop: what held the pictures back, null when nothing did (or only what a shaking hand asked for). `after()`: what of it is still true once they hang where they stay. */
function _dragHeld(d, edge = [], high = [], line = []) {
  if (!d.wish || !d.allStart) return null;
  const start = new Map(d.allStart.map(p => [p.id, p])), dx = d.wish[0] - d.startFrameX, dy = d.wish[1] - d.startFrameY, way = Math.hypot(dx, dy);
  const ids = [d.frameId, ...d.others.filter(o => !o.distanceCoMove).map(o => o.id)].filter(getFrame), asked = new Map(ids.map(id => { const q = { ...getFrame(id), x: start.get(id).x + dx, y: start.get(id).y + dy }; if (!q.locked) enforceStaircaseLineLock(q); return [id, { x: q.x, y: q.y }]; }));      // one fixed to the line of a staircase was sent along it
  // A hand that drifts a little is not held back: when the picture went where it was meant to, the other direction must have been clearly meant as well.
  const went = Math.hypot(getFrame(d.frameId).x - d.startFrameX, getFrame(d.frameId).y - d.startFrameY) > 1, drift = k => went && Math.abs(k === 'x' ? dx : dy) <= Math.min(15, way / 4);
  const axes = ['x', 'y'].filter(k => !drift(k) && ids.some(id => { const miss = Math.abs(getFrame(id)[k] - asked.get(id)[k]); return miss > Math.max(1, Math.min(10, way / 15)) && (miss > 3 || miss > way / 3); }));
  // Who comes along at a fixed distance and would be over the edge there; and who hangs farther out than before the drag all the same.
  const far = d.others.filter(o => { const f = o.distanceCoMove && getFrame(o.id), W = state.wall; return f && (o.startX + dx < Math.min(0, o.startX) - 0.05 || o.startX + dx > Math.max(W.width - f.width, o.startX) + 0.05 || (!(d.byLine && d.byLine.has(o.id)) && (o.startY + dy < Math.min(0, o.startY) - 0.05 || o.startY + dy > Math.max(W.height - f.height, o.startY) + 0.05))); }).map(o => o.id);
  const out = window.WandSolver ? WandSolver.leaves(WandSolver.room({ ...state, frames: state.frames.map(f => ({ ...f, ...start.get(f.id) })) }), Object.fromEntries(state.frames.map(f => [f.id, f]))).filter(id => !ids.includes(id)) : [];
  if (!axes.length && !out.length) return null;
  // Only who really stands at the edge there: a rule at another picture may have held them long before it (DR-4).
  const all = axes.length ? [...new Set([...edge, ...far.filter(id => axes.some(k => _atEdge(getFrame(id), k)))])] : [], held = _heldText(ids, asked, { edge: all, high, line, out, axes });
  // Off a window settleDrop may hang them far from the edge of the wall that stopped the hand (RC-3): then only what is still true is said.
  const at = all.flatMap(id => axes.filter(k => _atEdge(getFrame(id), k)).map(k => [id, k]));
  return held && { ...held, after: () => (!at.length || at.some(([id, k]) => _atEdge(getFrame(id), k)) ? held
    : _heldText(ids, asked, { out: out.filter(id => !_onWall(getFrame(id))), axes: axes.filter(k => !at.some(q => q[1] === k)) })) };
}
/**
 * After a drag: whom the slope of the ceiling kept lower than the hand went (ES-6). Lower than before the drag, or, dragged up, only not as far up as the
 * hand. A sentence for each or ''.
 */
function _lowerThere(d) {
  const lead = getFrame(d.frameId);
  if (!lead || !window.WandShape || !WandShape.slope(state.wall)) return '';
  const by = lead.y - d.startFrameY, held = d.others.map(o => ({ f: getFrame(o.id), was: o.startY })).filter(({ f, was }) => f && f.y - was - by > 1 && f.y - WandShape.needY(f) < 0.1 && WandZones.sides(f, state.wall).slope);
  const low = held.filter(({ f, was }) => f.y - was > 1).map(({ f }) => f.id), less = by < -1 ? held.map(({ f }) => f.id).filter(id => !low.includes(id)) : [];
  return [low.length && `${_named(low)} ${low.length === 1 ? 'hängt' : 'hängen'} jetzt tiefer, weil dort die Schräge ist.`,
    less.length && `${_named(less)} ${less.length === 1 ? 'geht' : 'gehen'} nicht so weit hinauf, weil dort die Schräge ist.`].filter(Boolean).join(' ');
}
/** Does the picture stand at the edge of the wall along this axis ('x', 'y'), or over it? */
const _atEdge = (f, k) => f[k] < _DROP_TOL || f[k] + (k === 'x' ? f.width - state.wall.width : f.height - state.wall.height) > -_DROP_TOL;

/** Resistance for the drag ghost: follows the pointer less the further it goes. */
function _rubberband(offset, dim = 80, k = 0.55) {
  const a = Math.abs(offset);
  return Math.sign(offset) * (1 - 1 / (a * k / dim + 1)) * dim;
}

/**
 * While a rule-pinned frame is dragged (kiwi: hard rules win), the frame
 * itself stays exactly where the solver puts it — its position and its cm
 * labels are always true. A dashed outline shows where the pointer asks it
 * to go (with resistance), and once it is clearly held back a short note
 * names the reason. Nothing here is a real frame; it is never hit-tested.
 */
function renderDragGhost() {
  const d = state.drag;
  if (!d || !d.active || d.requestedX == null) return '';
  const f = getFrame(d.frameId);
  if (!f) return '';
  const dx = d.requestedX - f.x, dy = d.requestedY - f.y;
  if (Math.hypot(dx, dy) < 0.5) return '';
  const gx = f.x + _rubberband(dx), gy = f.y + _rubberband(dy);
  const p = toSvg(gx, gy), w = scale(f.width), h = scale(f.height);
  let out = `<g class="drag-ghost" pointer-events="none">` +
    `<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="2" fill="none" stroke="#6c757d" stroke-width="1.2" stroke-dasharray="5 4"/>`;
  if (Math.hypot(dx, dy) > 3) {
    const axis = Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5 ? '' : (Math.abs(dx) > 0.5 ? ' horizontal' : ' vertikal');
    const text = `durch Regeln${axis} fixiert`;
    const tw = text.length * 6.1 + 12;
    const tx = p.x + w / 2, ty = p.y - 10;
    out += `<rect x="${tx - tw / 2}" y="${ty - 12}" width="${tw}" height="17" rx="4" fill="rgba(20,22,28,0.9)"/>` +
      `<text class="drag-ghost-note" x="${tx}" y="${ty}" text-anchor="middle" font-size="11" font-family="system-ui" fill="#fff">${text}</text>`;
  }
  return out + '</g>';
}

/**
 * `applyAndCommit.said`: what the last call had to say about the pictures that were moved or brought back ({ text, rules, held, by, rest }; `by`: what held them, `rest`: without that), or null. A drag
 * says it when it ends (mouseup); every other step at once (`say`). `applyAndCommit.over`: what lies on each other since it, or ''.
 * `applyAndCommit.out`: whom a rule brought out of the wall all the same; `applyAndCommit.line`: whom one took off the line of the staircase it is fixed to.
 * `applyAndCommit.asked`: where the moved ones were sent, before the rules and the windows.
 * `meant`: the pictures this step is about when it is not about the chosen ones; the others in `movedFrameIds` only come along.
 */
function applyAndCommit(movedFrameIds = null, passThrough = !!(state.drag && state.drag.active), say = !passThrough, meant = null) {
  _meant = meant;
  try { _applyAndCommit(movedFrameIds, passThrough, say); } finally { _meant = null; }
}
applyAndCommit.said = null;
applyAndCommit.over = '';
applyAndCommit.line = [];
applyAndCommit.asked = new Map();

function _applyAndCommit(movedFrameIds, passThrough, say) {
  const moved = [...new Set(Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : []))].filter(getFrame), movedSet = new Set(moved), step = _stepped();
  if (window.WandLedge) WandLedge.follow(state);          // pictures on a ledge that moved come along
  // Sent up or down, or somewhere else, away from the line of the staircase it is fixed to: it stays on it, and that is said.
  const onLine = _lineFrames(), sent = moved.length ? _own(moved).map(getFrame).filter(f => { const w = onLine.includes(f) && _then.at.get(f.id); return w && w.width === f.width && w.height === f.height && Math.abs(f.y - w.y) > 0.005 && _offLine(f, 0.005); }).map(f => f.id) : [];
  const beside = moved.map(getFrame).filter(f => { const w = _then.at.get(f.id); return w && !onLine.includes(f) && Math.abs(f.y - w.y) < 0.005; }).map(f => f.id);      // it hung beside its line and was only sent sideways: nobody asked for another height
  _toItsLine(moved.map(getFrame));
  if (!moved.some(id => _ksGrown(getFrame(id), _then.at.get(id)))) _withTheFixed(moved, _own(moved), id => _then.at.get(id));
  const asked = new Map(moved.map(id => { const f = getFrame(id); return [id, { x: f.x, y: beside.includes(id) ? _then.at.get(id).y : f.y }]; }));
  applyAndCommit.asked = asked;
  // Whom the hand moved: told by the caller, else those that hang elsewhere than before (not when the wall got another size: then all of them do).
  const hand = moved.length ? _own(moved) : _then.wall !== _wallSize() ? [] : state.frames.filter(f => { const t = _then.at.get(f.id); return t && Math.hypot(f.x - t.x, f.y - t.y) > 0.005; }).map(f => f.id);
  const { pos, violations, rejected, edge, out, stop, high, line, solved } = solve(moved, passThrough);
  // Legacy, no rule touched: dragged frames keep the drag position. Else the
  // drag is only a suggestion — rules win, so every frame, dragged or not,
  // takes the solved position.
  for (const f of state.frames) {
    const p = pos[f.id], was = _then.at.get(f.id);
    if (!p || (!solved && movedSet.has(f.id))) continue;
    for (const k of ['x', 'y']) f[k] = was && Math.abs(p[k] - was[k]) < 1e-6 ? was[k] : p[k];      // held at its place: exactly there, so it is no undo step
  }
  _stayedAll(_own(moved), asked);
  applyAndCommit.said = null; applyAndCommit.over = ''; applyAndCommit.out = out || []; applyAndCommit.line = onLine.filter(f => _offLine(f)).map(f => f.id);
  if (state.drag && state.drag.active) { state.drag.edge = edge; state.drag.high = high; state.drag.line = line; }
  else {
    if (say) _sayStep(moved, asked, { edge, out, stop, high, line }, hand, step, sent);
    rememberRules();
  }
  if (window.WandLedge) WandLedge.remember(state);
  state.violations = violations;
  state.solverRejected = rejected || [];

  // Conflict analysis (only re-runs when rules / sizes change). A user
  // change that turns a consistent rule set into a conflict opens the
  // decision dialog right away — before the user continues working.
  if (window.WandConflicts) {
    const cr = WandConflicts.afterCommit(state);
    if (cr.autoOpen) setTimeout(() => openConflictDialog(), 0);
  }

  // Guide locks disabled (audit: guide locks removed from simplified product model).
  // They are kept in data for backward compatibility but no longer move frames.
  // if (window.applyAllGuideLocks) applyAllGuideLocks();
}

/**
 * Those in the hand were sent somewhere and none of them moved: then nobody else does (RG-2). Only where nothing but the place was asked for (no size, no rule,
 * no window, no wall) and no fixed rule was mended on the way: else the others have their own reason to move.
 */
function _stayedAll(own, asked) {
  const at = id => _then.at.get(id), same = (f, p) => !!p && Math.hypot(f.x - p.x, f.y - p.y) < 0.005;
  if (!own.length || !own.every(id => same(getFrame(id), at(id))) || !own.some(id => !same(asked.get(id), at(id)))) return;
  if (_then.wall !== _wallSize() || _then.zones !== _zonesNow() || _then.at.size !== state.frames.length || _then.rules.size !== state.constraints.length) return;
  if (state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c)) || state.frames.some(f => { const p = at(f.id); return !p || p.width !== f.width || p.height !== f.height; })) return;
  const F = new Map(state.frames.map(f => [f.id, f]));
  if (state.constraints.some(c => c.enabled !== false && c.priority <= 2 && _met(c, F) && !_met(c, _then.at))) return;
  for (const f of state.frames) { f.x = at(f.id).x; f.y = at(f.id).y; }
}

/** After a step that is no drag: brings back what a soft rule is waiting for; says what held the pictures back, which soft rule could not be kept, and who came back. */
function _sayStep(moved, asked, at, hand, began, sent = []) {
  const resized = id => { const t = _then.at.get(id), f = getFrame(id); return !!t && (t.width !== f.width || t.height !== f.height); };
  const sized = moved.some(resized), { hold } = _rulesNow(moved), held = _heldText(moved, asked, { ...at, sized });
  const step = began && _stepped(), back = step ? _fetchBack([...hand, ..._inHand]) : null, F = new Map(state.frames.map(f => [f.id, f]));
  const lost = state.constraints.filter(c => c.enabled !== false && c.priority > 2 && hold.has(c.id) && !_met(c, F) && !(held && held.rules.includes(c))), n = lost.length;
  // The next key that goes no farther takes the message away: then it is said again, as long as all hang where it was said.
  const now = state.frames.map(f => `${f.id}:${f.x.toFixed(2)}/${f.y.toFixed(2)}`).join(), again = !step && moved.length && _sayStep.put && _sayStep.put.at === now ? _sayStep.put.text : '';
  const put = step && !sized && window.WandSolver ? _broughtOn(moved.length ? _own(moved) : hand) : again;
  if (step || put) _sayStep.put = put ? { text: put, at: now } : null;
  const parts = [sent.length && { text: _staysOnLine(sent), rules: [] }, held, put && { text: put, rules: [] }, n && { text: `${n === 1 ? 'Eine Regel lässt' : `${n} Regeln lassen`} sich hier nicht ganz einhalten${n > 2 ? ', ' : ': '}${_rulesInWords(lost)}.`, rules: lost }, back && back.text && back].filter(Boolean);
  const said = applyAndCommit.said = parts.length ? { text: parts.map(p => p.text).join(' '), rules: [...new Set(parts.flatMap(p => p.rules))], held: !!held && held.rules.length > 0, by: held, rest: parts.filter(p => p !== held) } : null;
  const over = applyAndCommit.over = moved.length || step ? _overSince(moved) : '';
  if (over) _saySoon(over, [], true);                                // a button that has its own message says it, too
  if (said) sayHeld({ ...said, text: _andOver(said.text) }); else if (over) showRuleToast(over);
}

// ---------------------------------------------------------------------------
// UNDO / REDO
// ---------------------------------------------------------------------------

const MAX_HISTORY = 40;

function getSnapshot() {
  // Strip heavy base64 imageDataUrl from snapshots when the frame has an
  // imageId (IndexedDB-backed). This prevents undo/redo history from
  // ballooning with multi-MB base64 strings per frame per snapshot.
  // The small thumbnailDataUrl (~2-5 KB) is kept for preview continuity.
  // Without an imageId the base64 IS the picture: it stays in the step until
  // it has a file (migrateAllFrameImages rewrites the steps then).
  // With an imageId the key is left out even when it is null (as a loaded frame
  // has it): two steps that show the same must be the same text, or an idea that
  // comes back has a step that changes nothing (variants-ui.js _vuResume).
  const snapshotFrames = state.frames.map(f => {
    if (f.imageId && 'imageDataUrl' in f) {
      const { imageDataUrl, ...rest } = f;
      return rest; // thumbnailDataUrl (~2-5 KB) survives; heavy base64 stripped
    }
    return f;
  });

  return JSON.stringify({
    ...(window.WandRoomUI ? WandRoomUI.snapshotExtra() : {}),     // walls joined at corners: which wall this is, and its row
    frames:      snapshotFrames,
    constraints: state.constraints,
    frameTypes:  state.frameTypes,
    wall:        JSON.parse(JSON.stringify(WandMounting.without(state.wall))),      // what is done on the real wall is no part of undo (mounting.js)
    nextConstraintId: state.nextConstraintId,
    nextTypeId:       state.nextTypeId,
    guides:           state.guides || [],
    guideLocks:       state.guideLocks || [],
    decisions:        state.decisions || [],
    nextGuideId:      state.nextGuideId || 1,
    nextGuideLockId:  state.nextGuideLockId || 1,
    groups:           JSON.parse(JSON.stringify(state.groups || [])),
    nextGroupId:      state.nextGroupId || 1,
    projectSettings:  JSON.parse(JSON.stringify(state.projectSettings || { unitSystem: 'metric' })),
    imageAssets:      JSON.parse(JSON.stringify(state.imageAssets || [])),
  });
}

// Call AFTER applying a change — saves the resulting state.
// history[historyIndex] always equals the current state.
function saveToHistory() {
  if (window.WandHardware) WandHardware.stamp(state.frames);        // the size every hanger was measured at
  if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();      // photos on their way in are not part of this change
  const snap = getSnapshot();
  if (state.history[state.historyIndex] === snap) return; // nothing actually changed
  _pushStep(snap);
}

function _pushStep(snap) {
  if (_nextStep) _nextStep();
  if (state.history.splice(state.historyIndex + 1).length && window.WandRoomUI && WandRoomUI.forget) WandRoomUI.forget();      // drop redo future, and with it the walls only that way could bring back (room-ui.js)
  state.history.push(snap);
  if (state.history.length > MAX_HISTORY) state.history.shift();
  else state.historyIndex++;
  updateUndoRedoButtons();
  if (window.WandInsight) WandInsight.saved();
  // Mark project dirty whenever actual state changes
  if (window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
}

/**
 * Photos that are being read in (image-strip-upload.js) go into undo without whatever else changed meanwhile.
 * @param {string[]} photos  the assets as they came in (JSON)
 * @param {?string} step     the step this choice of files has already, or null
 * @returns {?string} its step now. If it can still be undone the photos join it, and every step after it; else they get a new one. Null: there is no step at all yet.
 */
function photosToHistory(photos, step) {
  const h = state.history, now = state.historyIndex;
  if (!h[now]) return null;
  const add = s => {
    const d = JSON.parse(s), has = new Set((d.imageAssets || []).map(a => a.id));
    d.imageAssets = [...(d.imageAssets || []), ...photos.map(p => JSON.parse(p)).filter(a => !has.has(a.id))];
    return JSON.stringify(d);
  };
  const at = step ? h.lastIndexOf(step, now) : -1;
  if (at < 0) { const snap = add(h[now]); if (snap !== h[now]) _pushStep(snap); return snap; }
  if (_nextStep) _nextStep();
  for (let i = at; i < h.length; i++) h[i] = add(h[i]);
  return h[at];
}

function restoreSnapshot(snap) {
  const d = JSON.parse(snap), wall = state.activeWallId, back = window.WandBack && WandBack.want && WandCard.frame() ? WandCard.frame().id : (WandCrop.openFor && WandCrop.openFor()) || null, kept = window.WandSchnell && WandSchnell.keep ? { ids: WandSchnell.keep(wall), one: state.selectedFrameId } : null;      // the menu of the chosen pictures, and an open page about them, stays
  if (window.WandRoomUI) WandRoomUI.beforeRestore(d);            // opens the wall the snapshot belongs to
  state.frames      = d.frames;
  state.constraints = d.constraints;
  state.frameTypes  = d.frameTypes;
  parkedIdeasToHeight(state.wall.height, d.wall.height);
  state.wall        = { ...d.wall, mounting: state.wall.mounting || null };        // undoing a plan takes no picture off the wall
  // Ensure wall type fields in case snapshot predates staircase feature
  if (!state.wall.type) state.wall.type = 'flat';
  if (!state.wall.staircase) state.wall.staircase = { direction: 'ascending', slopePercent: 30 };
  migrateOldStaircaseData(state.wall);
  if (!Array.isArray(state.wall.zones)) state.wall.zones = [];
  const sc = state.wall.staircase;
  if (sc.safetyDistanceCm === undefined) sc.safetyDistanceCm = 20;
  if (sc.showSafetyLine === undefined) sc.showSafetyLine = true;
  if (sc.showSafetyBand === undefined) sc.showSafetyBand = true;
  if (sc.snapToSafetyLine === undefined && sc.snapBottomCenterToSafetyLine !== undefined) sc.snapToSafetyLine = sc.snapBottomCenterToSafetyLine;
  if (sc.snapToSafetyLine === undefined) sc.snapToSafetyLine = true;
  // Ensure staircaseLineLocked field exists on all frames (migration for older snapshots)
  for (const f of state.frames) {
    if (f.staircaseLineLocked === undefined) f.staircaseLineLocked = false;
  }
  // Picture numbers never come back: a new picture must not inherit the tick of one that was undone. Only never below what is there.
  state.nextFrameId      = Math.max(state.nextFrameId || 1, ...d.frames.map(f => (/^f\d+$/.test(f.id) ? Number(f.id.slice(1)) + 1 : 1)));
  state.nextConstraintId = d.nextConstraintId;
  state.nextTypeId       = d.nextTypeId;
  state.guides           = d.guides || [];
  state.guideLocks       = d.guideLocks || [];
  state.decisions        = Array.isArray(d.decisions) ? d.decisions : [];
  if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
  state.nextGuideId      = d.nextGuideId || 1;
  state.nextGuideLockId  = d.nextGuideLockId || 1;
  state.groups           = d.groups || [];
  state.nextGroupId      = d.nextGroupId || 1;
  state.projectSettings  = d.projectSettings || { unitSystem: 'metric' };
  state.imageAssets      = Array.isArray(d.imageAssets) ? d.imageAssets : [];
  // Clear transient UI state
  state.selectedFrameId  = back && state.frames.some(f => f.id === back) ? back : null;      // its back (home-back.js) or "Ausschnitt" (home-crop.js) is open: a step back or forth stays with it
  state.selectedFrameIds = new Set(state.selectedFrameId ? [state.selectedFrameId] : []);
  if (!state.selectedFrameId && kept && kept.ids.length && state.activeWallId === wall) {
    state.selectedFrameIds = new Set(kept.ids.filter(id => state.frames.some(f => f.id === id)));
    state.selectedFrameId = state.selectedFrameIds.has(kept.one) ? kept.one : [...state.selectedFrameIds][0] || null;
  }
  state.selectedGuideId  = null;
  state.selectedGroupId  = null;
  state.drag    = null;
  state.marquee = null;
  if (window.WandRoomUI) WandRoomUI.afterRestore(d);
  if (window.clearSmartSpacingFull) clearSmartSpacingFull();
  if (window.WandImagePool) WandImagePool.renderStrip();
  const zone = state.ui && state.ui.selectedZoneId;
  if (window.letGoOfZone && (state.activeWallId !== wall || (zone && !state.wall.zones.some(z => z.id === zone)))) letGoOfZone();      // of another wall, or gone with the step
}

function undo() {
  if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();
  if (state.historyIndex <= 0) return;
  if (_nextStep) _nextStep();
  if (window.WandInsight) WandInsight.note('undo');
  const was = _framePlaces(), wall = state.activeWallId, hung = _hungWhere();
  state.historyIndex--;
  restoreSnapshot(state.history[state.historyIndex]);
  if (window.WandProjects) WandProjects.markProjectDirty();      // what is stored is the state before this step
  // Use refreshUI (not refreshAll) so the solver doesn't override
  // the snapshot's saved positions (e.g. after one-time alignment moves).
  refreshUI();
  if (window.renderZoneInspector) renderZoneInspector();        // the figures of the chosen piece of furniture: refreshUI leaves them, somebody may be typing there
  if (state.activeWallId !== wall) _arriveWith(hung, wall);
  _flyBack(was);
}

function redo() {
  if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();
  if (state.historyIndex >= state.history.length - 1) return;
  if (_nextStep) _nextStep();
  const was = _framePlaces(), wall = state.activeWallId, hung = _hungWhere();
  state.historyIndex++;
  restoreSnapshot(state.history[state.historyIndex]);
  if (window.WandProjects) WandProjects.markProjectDirty();
  refreshUI();
  if (window.renderZoneInspector) renderZoneInspector();
  if (state.activeWallId !== wall) _arriveWith(hung, wall);
  _flyBack(was);
}

/** Zuhause: which pictures hang on which wall (wall → Set of ids). */
const _hungWhere = () => (window.WandFull && WandFull.on() ? new Map(WandWalls.list(state).map(w => [w.id, new Set(WandRoom.stateOf(state, w.id).frames.map(f => f.id))])) : null);
/**
 * Zuhause: the step belongs to another wall. That one comes into view, and with it, whole, the picture the step brought over
 * from `wall`. It is told by its place, not by its number: brought over, it may have got a new one (`moveAcross`).
 */
function _arriveWith(hung, wall) {
  if (!hung) return;
  WandFull.arrive();
  const here = hung.get(state.activeWallId), left = hung.get(wall), there = WandRoom.stateOf(state, wall);
  if (!here || !left || !there || there.frames.filter(f => left.has(f.id)).length === left.size) return;       // nobody left the other wall
  bringIntoView(state.frames.filter(f => !here.has(f.id)), true);
}

/** Where the pictures of the open wall hang now and how big they are, before something puts them elsewhere. */
function _framePlaces() {
  return new Map(state.frames.map(f => [f.id, { x: f.x, y: f.y, width: f.width, height: f.height, wall: state.activeWallId }]));
}
/**
 * Zuhause (H5; job 27, G3): what the app puts elsewhere or makes bigger is seen to go there: a step back, a template, another size,
 * "Auf Wandmitte", lining up. One that moved glides from where it was, one that comes back grows in. Only on the same wall, only so many
 * at once, nothing with "Bewegung reduzieren" beyond a fade (feel.js decides), never under a finger.
 * @param {Map<string, {x, y, width?, height?, wall?}>} was  _framePlaces() or `at` of _noteFrames()
 */
function _flyBack(was) {
  if (!(window.WandHome && WandHome.on() && window.WandFeel) || !was) return;
  const back = state.frames.filter(f => !was.has(f.id));
  if (back.length <= _FLY_FEW && !(back.length > 1 && !was.size)) for (const f of back) { const g = _frameEl(f.id); if (g) WandFeel.pop(g); }
  _glideFrom(was);
}
const _FLY_FEW = 8, _GLIDE_MOST = 30, _GLIDE_LEAST_PX = 12;      // a step of one centimetre is not worth hiding the figures for
const _frameEl = id => svg.querySelector(`[data-frame-id="${CSS.escape(id)}"]`);

// The pictures on their way: id → { way, t0 }, offsets in cm from the picture's own middle and what is missing of its size. Kept here and not
// at the element: every drawing makes new ones, and the glide goes on in them from where it is seen, as fast as it was.
const _air = new Map();
let _airEnd = 0;
function _airNow(id) {
  const g = _air.get(id), T = WandFeel.ms('glide'), n = g ? g.way.length - 1 : 0, at = g ? (performance.now() - g.t0) / T * n : 0;
  if (!g || at >= n) return null;
  const i = Math.max(0, Math.floor(at)), p = {}, v = {};
  for (const k of ['x', 'y', 'w', 'h']) { const d = g.way[i + 1][k] - g.way[i][k]; p[k] = g.way[i][k] + d * (at - i); v[k] = d * n / (T / 1000); }
  return { p, v };
}
/** Every picture that is not where `was` says glides from there. */
function _glideFrom(was) {
  if (!(window.WandFeel && WandFeel.gliding()) || (state.drag && state.drag.active) || (window.Wand3D && Wand3D.active)) return;
  const k = state.view.pxPerCm * state.view.zoom, go = [];
  let most = 0;
  for (const f of state.frames) {
    const p = was.get(f.id);
    if (!p || ('wall' in p && p.wall !== state.activeWallId)) continue;
    const w = p.width || f.width, h = p.height || f.height, air = _airNow(f.id);
    const o = { x: p.x + w / 2 - f.x - f.width / 2, y: p.y + h / 2 - f.y - f.height / 2, w: w / f.width - 1, h: h / f.height - 1 };
    if (Math.abs(p.x - f.x) < 0.05 && Math.abs(p.y - f.y) < 0.05 && Math.abs(w - f.width) < 0.05 && Math.abs(h - f.height) < 0.05) continue;
    if (air) for (const c of ['x', 'y', 'w', 'h']) o[c] += air.p[c];                                  // turned round on its way
    most = Math.max(most, Math.hypot(o.x, o.y) * k, Math.abs(o.w * f.width) * k / 2, Math.abs(o.h * f.height) * k / 2);
    go.push([f.id, o, air && air.v]);
  }
  if (!go.length || go.length > _GLIDE_MOST || (most < _GLIDE_LEAST_PX && !_air.size)) return;
  for (const [id, o, v] of go) _air.set(id, { way: WandFeel.way(o, v || undefined), t0: performance.now() });
  _glideOn();
}
/** After every drawing: who is on the way goes on. The figures, the glow and the signs wait until all have arrived. */
function _glideOn() {
  if (!_air.size) return;
  const stop = !WandFeel.gliding() || (state.drag && state.drag.active) || state.zoneDrag || (window.Wand3D && Wand3D.active), k = state.view.pxPerCm * state.view.zoom;
  for (const id of [..._air.keys()]) {
    const now = !stop && _airNow(id), f = now && getFrame(id), g = f && _frameEl(id);
    if (!g) { _air.delete(id); continue; }
    // It grows from the middle of its drawing, which its name may push aside from the picture's own middle.
    const box = g.getBBox(), mid = toSvg(f.x + f.width / 2, f.y + f.height / 2), ox = mid.x - box.x - box.width / 2, oy = mid.y - box.y - box.height / 2;
    WandFeel.stop(g);
    g.style.transformBox = 'fill-box'; g.style.transformOrigin = 'center';
    WandFeel.glide(g, now.p, { vel: now.v, show: o => ({ transform: `translate(${o.x * k - o.w * ox}px, ${o.y * k - o.h * oy}px) scale(${1 + o.w}, ${1 + o.h})` }) });
  }
  svg.toggleAttribute('data-moves', _air.size > 0);
  clearTimeout(_airEnd);
  if (_air.size) _airEnd = setTimeout(_glideEnd, Math.max(...[..._air.values()].map(g => g.t0)) + WandFeel.ms('glide') - performance.now());
}
function _glideEnd() {
  _air.clear(); svg.removeAttribute('data-moves');
  for (const e of svg.querySelectorAll('.focus-figures, .wall-glow, .warn-sign, .size-corner')) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WandFeel.ms('fast'), easing: 'ease-out' });
}

function refreshAll() {
  applyAndCommit();
  refreshUI();
}

// Refresh all UI panels without re-running the constraint solver.
// Use after applyAndCommit(movedIds) to avoid the solver resetting
// intentionally moved frames back to their constrained positions.
function refreshUI() {
  WandUnits.ensureProjectSettings();
  // Keep the conflict analysis current after undo/redo/restore (which skip
  // the solver). Cached by signature; never auto-opens the dialog here.
  if (window.WandConflicts) WandConflicts.afterCommit(state);
  if (window.WandLedge) WandLedge.remember(state);
  rememberRules();
  WandUnits.updateAllLabels();
  render(); updateFrameTypeList(); updateFrameList(); updateFrameEditor();
  updateConstraintList(); updateDrillTable(); updateViolations();
  updateUndoRedoButtons(); renderSelectionActionBar(); renderSelectionAlignPanel();
  if (window.renderGuidesPanel) renderGuidesPanel();
  if (window.renderGuideLocksPanel) renderGuideLocksPanel();
  renderGroupsPanel();
  if (window.renderZonesPanel) renderZonesPanel();
  if (window.renderDatumsPanel) renderDatumsPanel();
  if (window.renderVariantsPanel) renderVariantsPanel();
  if (window.renderWallsPanel) renderWallsPanel();
  updateWallTypeUI();
  updateSettingsUI();
  updateUnitSystemUI();
}

/**
 * Hanging method, centre line and profile in the settings. Also called on
 * start and after "Beispiel laden", which refresh piece by piece and not
 * through refreshUI — without it these fields stayed empty until the first
 * action (docs/BUGS.md).
 */
function updateSettingsUI() {
  if (window.updateRailUI) updateRailUI();
  if (window.updateCentreLineUI) updateCentreLineUI();
  if (window.updateProfileUI) updateProfileUI();
}

function updateUndoRedoButtons() {
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  if (btnUndo) btnUndo.disabled = state.historyIndex <= 0;
  if (btnRedo) btnRedo.disabled = state.historyIndex >= state.history.length - 1;
}

// ---------------------------------------------------------------------------
// SVG RENDERER
// ---------------------------------------------------------------------------

const svg = document.getElementById('wall-svg');

function toSvg(wallX, wallY) {
  const s = state.view.pxPerCm * state.view.zoom;
  return { x: state.view.panX + wallX * s, y: state.view.panY + wallY * s };
}
function toWall(svgX, svgY) {
  const s = state.view.pxPerCm * state.view.zoom;
  return { x: (svgX - state.view.panX) / s, y: (svgY - state.view.panY) / s };
}
function scale(cm) { return cm * state.view.pxPerCm * state.view.zoom; }

/** A name no wider than its picture (Zuhause): cut with "…"; the card and the keyboard say all of it. */
const _nameCtx = document.createElement('canvas').getContext('2d');
/** The interface font as the page wears it (a canvas cannot read a CSS variable); asked once. */
let _nameFam = '';
const _uiFont = () => _nameFam || (_nameFam = getComputedStyle(document.body).fontFamily);
/** How wide the page draws a text. A canvas cannot be told what theme-home.css adds: figures all equally wide (0.6 em) and the wider space (--word-gap). */
const _uiWidth = (text, size) => (WandBrand.studio() ? _nameCtx.measureText(text.replace(/\d/g, '')).width + size * (0.6 * (text.match(/\d/g) || []).length + 0.07 * (text.match(/ /g) || []).length) : _nameCtx.measureText(text).width);
function _fitName(name, width, size) {
  _nameCtx.font = `700 ${size}px ${_uiFont()}`;
  const fits = t => _uiWidth(t, size) <= width - 6;
  if (fits(name)) return name;
  let n = name.length;
  while (n > 1 && !fits(name.slice(0, n).trimEnd() + '…')) n--;
  // "Ra…" says nothing: a shortened name keeps at least four letters, or there is none.
  return n >= 4 ? name.slice(0, n).trimEnd() + '…' : '';
}
/** Does a line of text fit into a frame `width` px wide? */
function _fitsText(text, width, size, weight = 400) {
  _nameCtx.font = `${weight} ${size}px ${_uiFont()}`;
  return _uiWidth(text, size) <= width - 6;
}

function _onPictureKey(e) {
  const g = e.target.closest && e.target.closest('.frame-key');
  if (!g || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault(); e.stopPropagation();
  selectFrame(g.dataset.keyFor);
}
svg.addEventListener('keydown', _onPictureKey);

function render() {
  // The wall is drawn anew: the picture that had the focus keeps it.
  const had = svg.contains(document.activeElement) ? document.activeElement.dataset.keyFor : null;
  _holeScan();
  _renderWall();
  _declutterLabels();
  if (_air.size) _glideOn();
  if (had) svg.querySelector(`:is(.frame-key, .zone-key)[data-key-for="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}

/**
 * Measures are read, so they win (owner's screenshots, 21.12.2026): a frame's name or size that a measure
 * covers steps back while it is covered; a frame's own width or height that would lie on another picture
 * or on a gap measure is left out (the card says it too). Runs on the drawn plan.
 */
function _declutterLabels() {
  const box = el => el.getBoundingClientRect(), hits = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const gapEls = [...svg.querySelectorAll('.gap-label-click:not(.focus-figure)')], own = [...svg.querySelectorAll('.focus-figures line, .focus-figure')], dims = [...svg.querySelectorAll('.dim-label')];
  if (!gapEls.length && !dims.length && !own.length) return;
  const frames = [...svg.querySelectorAll('[data-frame-id]')].map(g => ({ id: g.dataset.frameId, r: (g.querySelector('rect, ellipse') || g).getBoundingClientRect() }));
  // A gap too narrow for its chip (a phone): the chip moves out from between the frames, below them (side by side)
  // or beside them (one above the other), so it covers no frame edge and no measure. Still in the way: hidden.
  const k = (svg.getScreenCTM && svg.getScreenCTM()) ? svg.getScreenCTM().a || 1 : 1, placed = [];
  for (const g of gapEls) {
    let r = box(g);
    if (frames.some(f => hits(r, f.r))) {
      const pair = [g.dataset.gapA, g.dataset.gapB].map(id => svg.querySelector(`[data-frame-id="${CSS.escape(id)}"]`)).filter(Boolean).map(box);      // with the selection ring
      const dx = g.dataset.gapDir === 'v' ? Math.max(...pair.map(q => q.right)) + 6 - r.left : 0, dy = g.dataset.gapDir === 'v' ? 0 : Math.max(...pair.map(q => q.bottom)) + 6 - r.top;
      g.setAttribute('transform', `translate(${dx / k} ${dy / k})`);
      g.classList.add('gap-label-moved');
      r = box(g);
    }
    if (frames.some(f => hits(r, f.r)) || placed.some(q => hits(r, q))) { g.setAttribute('visibility', 'hidden'); continue; }
    placed.push(r);
  }
  const gaps = placed, lines = [...svg.querySelectorAll('.frame-gaps line')].map(box);
  for (const d of dims) {
    const own = d.closest('[data-frame-id]')?.dataset.frameId;
    // In the way of a chip, a gap line or another frame: the other side of the frame; taken there too: hidden.
    const blocked = () => { const r = box(d); return gaps.some(g => hits(r, g)) || lines.some(l => hits(r, l)) || frames.some(f => f.id !== own && hits(r, f.r)); };
    if (!blocked()) continue;
    // Height: this side higher up (clear of a gap line at the middle), the other side, the other side higher up.
    const at = (x, y) => { d.setAttribute('x', x); d.setAttribute('y', y); if (d.dataset.altX) d.setAttribute('transform', `rotate(90,${x},${y})`); return !blocked(); };
    const x0 = d.getAttribute('x'), y0 = d.getAttribute('y');
    const tries = d.dataset.altX ? [[x0, d.dataset.upY], [d.dataset.altX, y0], [d.dataset.altX, d.dataset.upY]] : d.dataset.altY ? [[x0, d.dataset.altY]] : [];
    if (tries.some(([x, y]) => at(x, y))) continue;
    at(x0, y0);
    d.setAttribute('visibility', 'hidden');
  }
  const shown = [...gaps, ...own.map(box), ...dims.filter(d => d.getAttribute('visibility') !== 'hidden').map(box)];
  for (const t of svg.querySelectorAll('.frame-name, .frame-size')) if (shown.some(m => hits(box(t), m))) t.setAttribute('visibility', 'hidden');
}

/**
 * The new drawing takes the place of the old one. A photo that hangs in both stays the element it is, with its group: Chrome draws a new or
 * moved <image> only one frame later, so every photo of the wall flickered at each step of a pinch (EZ-2). Only what changed on it is set;
 * everything else is new, as it always was.
 */
function _redraw(html) {
  const box = document.createElement('template');
  box.innerHTML = `<svg>${html}</svg>`;                                       // not in the page yet: nothing is loaded for it
  const photo = g => [...g.children].find(e => e.localName === 'image'), put = (e, to) => {
    for (const a of [...e.attributes]) if (!to.hasAttribute(a.name)) e.removeAttribute(a.name);
    for (const a of to.attributes) if (e.getAttribute(a.name) !== a.value) e.setAttribute(a.name, a.value);
  };
  /** `list` becomes the content of `into`; those of `kept` are in there. As few of them as possible change places (the picture in the hand comes on top): the longest row that is in order stays. */
  const fill = (into, list, kept) => {
    const nth = new Map([...into.childNodes].map((e, i) => [e, i])), ends = [];
    for (const e of list) if (kept.has(e)) {
      const n = nth.get(e); let k = ends.length;
      while (k && ends[k - 1].n > n) k--;
      ends[k] = { e, n, before: ends[k - 1] };
    }
    const stay = new Set();
    for (let q = ends[ends.length - 1]; q; q = q.before) stay.add(q.e);
    for (const e of [...into.childNodes]) if (!stay.has(e)) e.remove();
    let at = into.firstChild;
    for (const e of list) if (e === at) at = at.nextSibling; else into.insertBefore(e, at);
  };
  const were = new Map(), here = new Set(), now = [...box.content.firstChild.childNodes], hangs = g => (g.nodeType === 1 && g.dataset.frameId !== undefined ? photo(g) : null);
  for (const g of svg.children) if (hangs(g)) were.set(g.dataset.frameId, g);
  const names = new Set(now.map(g => hangs(g) && g.dataset.frameId)), free = new Map();      // another idea has the same photos in other pictures
  for (const [id, g] of were) if (!names.has(id)) free.set(photo(g).getAttribute('href'), g);
  now.forEach((g, i) => {
    const is = hangs(g), at = is && is.getAttribute('href'), old = is && (were.get(g.dataset.frameId) || free.get(at)), e = old && photo(old);
    if (!e || here.has(old)) return;
    if (!were.has(g.dataset.frameId)) free.delete(at);
    if (old.style.transformBox) for (const m of old.getAnimations()) m.cancel();      // on its way (WandFeel.fly): with a new drawing it is at its place, as ever
    put(old, g); put(e, is);
    fill(old, [...g.childNodes].map(q => (q === is ? e : q)), new Set([e]));
    now[i] = old; here.add(old);
  });
  fill(svg, now, here);
}

function _renderWall() {
  const w = state.wall;
  const s = state.view.pxPerCm * state.view.zoom;
  const wPx = w.width * s, hPx = w.height * s;
  const origin = toSvg(0, 0);
  let html = '';

  // Defs (clip paths, filters, markers)
  html += `<defs>
    <filter id="sel-glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    ${state.frames.filter(f => frameHasImage(f)).map(f => {
      const fx = toSvg(f.x, f.y), fw = scale(f.width), fh = scale(f.height);
      const shape = f.shape || 'rectangle';
      let clipShape;
      if (shape === 'circle' || shape === 'oval') {
        // Ellipse uses the bounding box, so circle frames with equal w/h render as a circle.
        clipShape = `<ellipse cx="${fx.x + fw/2}" cy="${fx.y + fh/2}" rx="${fw/2}" ry="${fh/2}"/>`;
      } else {
        clipShape = `<rect x="${fx.x}" y="${fx.y}" width="${fw}" height="${fh}"/>`;
      }
      return `<clipPath id="clip-${escHtml(f.id)}">${clipShape}</clipPath>`;
    }).join('')}
    ${[1,2,3].map(p => {
      const col = p===1?'#2196F3':p===2?'#FF9800':'#4CAF50';
      return `<marker id="arr-${p}" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
        <path d="M0,0 L6,3 L0,6 Z" fill="${col}" opacity="0.8"/>
      </marker>`;
    }).join('')}
  </defs>`;

  // Walls joined to this one at corners (room-ui.js), behind it
  if (window.WandRoomUI) html += WandRoomUI.behind();

  // Wall shadow + background
  html += `<rect x="${origin.x+4}" y="${origin.y+4}" width="${wPx}" height="${hPx}" fill="rgba(0,0,0,0.12)" rx="2" class="wall-shade"/>`;
  html += `<rect x="${origin.x}" y="${origin.y}" width="${wPx}" height="${hPx}" fill="${window.WandHome ? WandHome.wallFill() : '#fdfbf5'}" stroke="#444" stroke-width="2" rx="2" class="wall-board"/>`;

  // Canvas grid (toggleable via helper button)
  html += renderCanvasGrid();

  // A sloped ceiling (wall-shape.js): the part it cuts off
  if (window.WandShape) html += WandShape.svg();

  // Staircase slope line (behind everything except grid)
  html += renderStaircaseLine();

  // (The scale is drawn once, by the rulers along the canvas edge — guides.js.)

  // Keep-clear zones (zones-ui.js), behind guides and frames
  if (window.renderZonesSvg) html += renderZonesSvg();

  // Studs behind a drywall (studs.js): strips in their real width
  if (window.WandStuds) html += WandStuds.svg();

  // Datum lines (datums-ui.js): extra references to measure from
  if (window.renderDatumsSvg) html += renderDatumsSvg();

  // Gallery rail and cords (rail-ui.js), behind the frames like real cords
  if (window.renderRailSvg) html += renderRailSvg();
  if (window.WandRoomPage) html += WandRoomPage.stairsSvg();        // "Dein Raum": the stairs can be chosen (they are drawn above)

  // Guide lines (behind frames)
  if (window.renderGuideSvg) html += renderGuideSvg();

  // Constraint lines
  // Zuhause: the wall as it will look, figures only for the selection.
  const calm = !!window.WandHome && WandHome.calm();
  if (state.showConstraintLines && !calm) html += renderConstraintLines();

  // Frames — the ones being dragged are drawn last (on top)
  const dragIds = (state.drag && state.drag.active)
    ? new Set([state.drag.frameId, ...state.drag.others.map(o => o.id)]) : null;
  const order = drawOrder(), drawn = dragIds ? [...order.filter(f => !dragIds.has(f.id)), ...order.filter(f => dragIds.has(f.id))] : order;
  if (window.WandWarn) html += WandWarn.glow();            // Zuhause: what something speaks against, softly in orange (home-warn.js)
  if (window.WandGlow) html += WandGlow.chosen();          // Zuhause: the soft glow around what is chosen, on the wall and under every picture
  const blue = !!window.WandRoomPage && WandRoomPage.plan();         // "Dein Raum": pictures are pale outlines
  for (const f of drawn) html += blue ? WandRoomPage.frameSvg(f, toSvg(f.x, f.y).x, toSvg(f.x, f.y).y, scale(f.width), scale(f.height)) : renderFrame(f);
  if (!blue) html += noDrillFramesSvg(_drawnHoles());                // not on the blueprint: no picture is there to be drilled for
  if (window.WandWarn && !blue) html += WandWarn.signs(drawn);
  if (window.WandCorners && !blue) html += WandCorners.svg();        // the chosen picture's four corners, to pull (home-corners.js)
  if (window.WandSelect) html += WandSelect.ticks(drawn);  // several chosen: a tick on each, over all pictures (home-select.js)
  if (window.WandStuds) html += WandStuds.nailSvg();       // what each nail goes into

  // Where the pointer asks a rule-pinned frame to go (dashed helper only)
  html += renderDragGhost();

  // Gap indicators (always shown, drawn on top of frames)
  const focus = calm && window.WandFocus ? WandFocus.svg() : '';              // home-focus.js: the figures of the one chosen thing
  if (!focus) html += renderGaps(calm ? state.selectedFrameIds : null);

  // Snap guide lines (only during drag)
  html += renderSnapGuides();

  // Smart spacing hints (only during drag)
  if (window.renderSmartSpacingSuggestions) html += renderSmartSpacingSuggestions();

  // Marquee selection rectangle
  html += renderMarquee();

  // Group outlines
  html += renderGroupOverlays();

  // Abstands-Verbund of the selection (distance-cluster.js)
  if (window.renderDistanceClusterOverlay) html += renderDistanceClusterOverlay();

  // Selected zone's live measurements (Sperrzonen mode), on top of frames
  if (window.renderZoneDimsSvg) html += renderZoneDimsSvg();

  // Wall label
  const wallTypeLabel = isStaircaseWall() ? ` · Treppe ${w.staircase?.risePercent?.toFixed(0) || w.staircase?.slopePercent || 30}%` : '';
  // Zuhause and Gratis write nothing under the wall (job 51); asked of the page itself, home-ui.js may not be there yet.
  if (document.documentElement.dataset.app !== 'home') html += `<text x="${origin.x + wPx/2}" y="${origin.y + hPx + 20}" text-anchor="middle" font-size="12" fill="#666">${WandUnits.formatLength(w.width)} × ${WandUnits.formatLength(w.height)}${wallTypeLabel}</text>`;

  if (window.WandRoomPage) html += WandRoomPage.tint();            // "Dein Raum": the wall's own colour, over all of it
  if (window.WandRoomPage) html += WandRoomPage.seekSvg();         // "Dein Raum": the line that looks for a stud
  if (window.WandRoomUI) html += WandRoomUI.front();
  if (window.WandList && WandList.on()) html += WandList.marks();
  html += focus;

  _redraw(html);
  svg.toggleAttribute('data-hand', !!(state.drag && state.drag.active));      // while a picture is pulled only that one keeps its shadow (theme-home.css)
  svg.onmousedown = onSvgMouseDown;
  // 8a: a finger's touch goes to the nearest thing that answers a tap by itself (Chrome's touch adjustment).
  // The wall-edge strip does (a button); a picture answered only through the wall. Each picture now answers
  // itself, so a finger on a picture near the wall's edge takes the picture, not the strip beside it.
  for (const g of svg.querySelectorAll('[data-frame-id]')) g.onmousedown = _frameAnswers;

  // Update rulers after SVG render (reflects pan/zoom changes)
  if (window.renderRulers) renderRulers();

  // The 3D view (view3d-ui.js) follows every change while it is shown or on its way.
  if (window.Wand3D) Wand3D.requestSync();
  if (window.WandMeasure) WandMeasure.draw();
  if (state.drag && window.WandCard) WandCard.figures();
  if (window.WandFull) WandFull.update();
  if (window.WandRoomUI) WandRoomUI.update();
  if (window.WandFocus) WandFocus.sync();
}

/** The frames around crosses where somebody said "Hier nicht bohren" (WandExport.noDrill), as in the printed plan; light outside, for dark walls. items: every cross drawn (noDrillBoxes). */
function noDrillFramesSvg(items) {
  return WandExport.noDrillBoxes(items).map(b => [['#ffffff', 4], ['#0c0c0f', 2]].map(([c, w]) => `<rect class="no-drill-ring" x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="none" stroke="${c}" stroke-width="${w}" pointer-events="none"/>`).join('')).join('');
}
/** Is there no wall where the holes of this picture or ledge would be, or does it not fit there (wall-shape.js)? Then no cross is drawn. */
/* a poster rail not measured: nobody knows how far above */
const _noHoles = q => (WandHardware.above(q) && WandHardware.frameStatus(q) !== 'measured') || !!(window.WandShape && window.WandExport && WandExport.hangs && window.WandMounting && WandShape.noHoles(q));
/** Every cross the wall shows: of the pictures (renderFrame) and the screws of the ledges (zones-ui.js, not loaded yet at the first drawing). Together, because no frame may hold the hole of a neighbour. */
function _drawnHoles() {
  if (!state.showDrillPoints || (window.WandList && WandList.on())) return [];      // the list draws its own (WandList.marks)
  const arm = Math.max(3, scale(0.8)) * 1.5, at = (x, y) => { const p = toSvg(x, y); return [p.x, p.y]; };
  return [...state.frames.filter(f => !(window.WandHome && WandHome.calm(f))).map(f => ({ off: WandExport.noDrill(f, state), holes: _noHoles(f) ? [] : getFrameHoles(f).map(m => at(f.x + m.x, f.y + m.y)), half: arm + 3, arm })),
    ...(window.WandLedge && window.screwsShown ? WandLedge.list(state).filter(screwsShown) : []).map(z => ({ off: WandExport.noDrill(z, state), holes: _noHoles(z) ? [] : WandLedge.screws(z).map(q => at(q.x, q.y)), half: 7, arm: 4 }))];
}

/**
 * H4: where each picture's holes were (cm, per picture and mount) and when one became new or moved.
 * `_holeScan` runs once per drawing, before the pictures: a hole that moved, a new mount, or a picture added on
 * its own starts a pop. Nothing pops while dragging (the landing place counts once), on the first drawing, when
 * another wall or idea opens, or when more than a few holes change at once (a project opened, a template).
 */
var _holeSeen = new Map(), _holeAt = new Map(), _holeCtx = null, _HOLE_POP_MS = 320, _HOLE_MANY = 8;      // var: render() may run before this line
function _holeScan() {
  if (!(window.WandHome && WandHome.on()) || (state.drag && state.drag.active)) return;
  const ctx = `${state.activeWallId}|${state.activeVariantId}`, first = _holeCtx === null || ctx !== _holeCtx;
  const now = new Map(), changed = [];
  const known = new Set([..._holeSeen.keys()].map(k => k.slice(0, k.lastIndexOf(':'))));
  let added = 0;
  for (const f of state.frames) {
    if (!known.has(f.id)) added++;
    getFrameHoles(f).forEach((m, i) => {
      const key = `${f.id}:${i}`, at = `${Math.round((f.x + m.x) * 10)},${Math.round((f.y + m.y) * 10)}`, was = _holeSeen.get(key);
      now.set(key, at);
      if (was !== at && (was !== undefined || known.has(f.id))) changed.push(key);
    });
  }
  if (added === 1) for (const f of state.frames) if (!known.has(f.id)) getFrameDrillMounts(f).forEach((m, i) => changed.push(`${f.id}:${i}`));
  if (first) _holeAt.clear();                              // another wall or idea: nothing of the last one runs on
  else if (added <= 1 && changed.length <= _HOLE_MANY) { const t = performance.now(); for (const k of changed) _holeAt.set(k, t); }
  _holeSeen = now; _holeCtx = ctx;
}
/** This picture's running pops: mount index → ms since it began. */
function _holePops(f) {
  if (!(window.WandHome && WandHome.on()) || (state.drag && state.drag.active)) return {};
  const t0 = performance.now(), out = {};
  getFrameDrillMounts(f).forEach((m, i) => { const t = _holeAt.get(`${f.id}:${i}`); if (t !== undefined && t0 - t < _HOLE_POP_MS) out[i] = t0 - t; });
  return out;
}

function renderFrame(f) {
  const { x, y } = toSvg(f.x, f.y);
  const w = scale(f.width), h = scale(f.height);
  const isSel = state.selectedFrameIds.has(f.id);
  // Zuhause: the moulding in its colour, also while selected (the glow marks it, home-glow.js).
  const marked = isSel && !(window.WandGlow && WandGlow.on());
  const asSeen = !!window.WandHome && WandHome.calm() && frameHasImage(f);
  const bare = WandKind.bare(f);                              // a poster, a canvas: it ends where the picture ends
  const stroke = bare && !marked ? (asSeen ? '#b9b4aa' : '#8d887e') : asSeen ? ((window.WandCard && WandCard.moulding(f)) || '#26262a') : marked ? '#4361ee' : escHtml(f.color);
  const sw = !asSeen && marked ? 2.5 : bare ? (WandKind.of(f) === 'canvas' ? 1.5 : 1) : asSeen ? Math.max(1.5, scale(1.4)) : 1.5;
  const fontSize = Math.min(14, Math.max(8, scale(3)));
  // H2 (Zuhause): a picture held by the pointer lifts off the wall, a little bigger with a soft shadow, drawn on
  // top; only the look changes, its place and figures stay exact (they are drawn from the data, not from this).
  const lifted = !!(window.WandHome && WandHome.on() && state.drag && state.drag.active && (state.drag.frameId === f.id || state.drag.others.some(o => o.id === f.id)));
  const over = lifted && state.drag._over && state.drag.frameId === f.id ? state.drag._over : null;      // H9: the give at the edge
  // H10: a big picture lifts less and casts a deeper shadow: it has weight (two steps by its area).
  const dropOn = window.WandPoolDrag && WandPoolDrag.over === f.id;          // job 9: a picture held over it by finger
  let html = `<g data-frame-id="${escHtml(f.id)}"${lifted ? ` class="is-lifted${_isHeavy(f) ? ' is-heavy' : ''}"` : dropOn ? ' class="frame-drop-hover"' : isSel && !marked ? ' class="is-chosen"' : ''} style="cursor:${f.locked ? 'default' : lifted ? 'grabbing' : 'grab'}${over ? `;--over-x:${over.x}px;--over-y:${over.y}px` : ''}">`;

  const shape = f.shape || 'rectangle';
  const isCirc = (shape === 'circle' || shape === 'oval');
  const cx = x + w/2, cy = y + h/2, rx = w/2, ry = h/2;
  // F3 (home-card.js): this picture's own moulding and passepartout; round corners
  const look = f.look && window.WandCard ? WandCard.look(f) : null, corner = look && look.round ? Math.min(w, h) * 0.08 : 0;
  const inset = look ? scale(look.bar + look.mat) : 0;
  const open = window.WandHome && WandHome.on() ? Math.max(0, corner - inset) : 0;      // very narrow all around: a square opening would stick out of the round corner
  const imageUrl = getFrameImageUrl(f);
  // Zuhause: an empty frame with a chosen moulding shows its colour, as wide as around a picture; without one it stays dark (theme-home.css).
  const bar = !(imageUrl && state.showImages) && window.WandHome && WandHome.on() && window.WandCard && !bare ? WandCard.moulding(f) : null, barW = Math.max(2, scale(1.4));
  if (bar) html = html.replace('style="', `style="--moulding:${bar};--moulding-w:${barW};`);
  else if (bare) html = html.replace('style="', `style="--moulding:#8d887e;--moulding-w:${sw};`);      // an empty poster or canvas: its thin edge
  // Outline element shared by image-overlay and empty paths. Bounding-box-based
  // selection still works because all snapping/groups use frame.x/y/width/height.
  const outlineSvg = (fillAttr, opts = {}) => {
    const filter = opts.filter || '';
    if (isCirc) {
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${fillAttr} stroke="${stroke}" stroke-width="${sw}" ${filter}/>`;
    }
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}"${corner ? ` rx="${corner}"` : ''} ${fillAttr} stroke="${stroke}" stroke-width="${sw}"${bare && WandKind.of(f) === 'poster' && !(imageUrl && state.showImages) ? ' stroke-dasharray="5 4"' : ''} ${filter}/>`;
  };
  // Selection: a crisp ring just outside the edge. (A blur glow used to sit
  // exactly on the true edge — wrong for a measuring tool.) Zuhause and Gratis have
  // the soft glow on the wall instead, which leaves the picture and its edge free (home-glow.js).
  const selRing = () => {
    if (!marked) return '';
    const o = 4, tag = isCirc ? 'ellipse' : 'rect';
    const at = isCirc ? `cx="${cx}" cy="${cy}" rx="${rx + o}" ry="${ry + o}"` : `x="${x - o}" y="${y - o}" width="${w + 2 * o}" height="${h + 2 * o}"`;
    return `<${tag} class="sel-ring" ${at} fill="none" stroke="#4361ee" stroke-width="1" opacity="0.55" pointer-events="none"/>`;
  };

  if (imageUrl && state.showImages) {
    // Show uploaded image (from Object URL or legacy base64).
    // Image stays a rectangle; clip-path masks it to the frame's actual shape.
    const inner = look && !isCirc, cut = WandCrop.clean(f.crop), whole = (iw, ih) => (cut ? WandCrop.box(cut, 0, 0, iw, ih) : { width: iw, height: ih }), need = inner ? whole(w - 2 * inset, h - 2 * inset) : whole(w, h), seenUrl = window.WandWallPhoto ? WandWallPhoto.url(imageUrl, need.width, need.height, f) : imageUrl;      // Zuhause: a copy no larger than the screen needs (wall-photo.js); everything else asks for the original
    if (look && !isCirc) {                                                   // the picture inside moulding and passepartout
      html += outlineSvg(`fill="${look.mat ? WandCard.mat(f) : '#26262a'}"`);
      html += WandCrop.svg(f, attrUrl(seenUrl), x + inset, y + inset, Math.max(1, w - 2 * inset), Math.max(1, h - 2 * inset), { id: `crop-${f.id}` });
    } else html += WandCrop.svg(f, attrUrl(seenUrl), x, y, w, h, { clip: `clip-${f.id}` });
    html += outlineSvg('fill="none"') + selRing();
  } else {
    // Empty frame: light fill with diagonal cross
    html += outlineSvg(`fill="${hexToRgba(f.color, 0.15)}"`) + selRing();
    // Its passepartout in the chosen colour (job 37); without a chosen one the dashed opening alone, as before.
    if (f.matHex && look && look.mat && !isCirc && w - 2 * inset > 6 && h - 2 * inset > 6 && window.WandHome && WandHome.on()) {
      const e = Math.min(inset, (bar ? barW : sw) / 2), r = Math.max(0, corner - e), arc = (dx, dy) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : '');      // round corners stay inside the round edge
      const o = inset + open, cut = (dx, dy) => (open ? `a${open} ${open} 0 0 0 ${dx} ${dy}` : '');
      html += `<path class="frame-mat" d="M${x + e + r} ${y + e}h${w - 2 * (e + r)}${arc(r, r)}v${h - 2 * (e + r)}${arc(-r, r)}h${2 * (e + r) - w}${arc(-r, -r)}v${2 * (e + r) - h}${arc(r, -r)}zM${x + inset} ${y + o}v${h - 2 * o}${cut(open, open)}h${w - 2 * o}${cut(open, -open)}v${2 * o - h}${cut(-open, -open)}h${2 * o - w}${cut(-open, open)}z" fill="${WandCard.mat(f)}" pointer-events="none"/>`;
    }
    // A light moulding on a light wall with white paper inside: a quiet line on both its sides, as around white furniture.
    if (bar && [1, 3, 5].reduce((s, i) => s + parseInt(bar.slice(i, i + 2), 16), 0) >= 640) for (const d of [barW / 2, -barW / 2]) {
      if (w + 2 * d <= 0 || h + 2 * d <= 0) continue;
      const line = 'class="frame-edge" fill="none" stroke="#b9b4aa" stroke-width="1" pointer-events="none"';
      html += isCirc ? `<ellipse cx="${cx}" cy="${cy}" rx="${rx + d}" ry="${ry + d}" ${line}/>` : `<rect x="${x - d}" y="${y - d}" width="${w + 2 * d}" height="${h + 2 * d}"${corner ? ` rx="${Math.max(0, corner + d)}"` : ''} ${line}/>`;
    }
    if (look && look.mat && !isCirc && w - 2 * inset > 6) html += `<rect class="frame-opening" x="${x + inset}" y="${y + inset}" width="${w - 2 * inset}" height="${h - 2 * inset}"${open ? ` rx="${open}"` : ''} fill="none" stroke="${stroke}" stroke-width="0.6" stroke-dasharray="3 2" opacity="0.6" pointer-events="none"/>`;
    if (w > 20 && h > 20 && !isCirc) {
      html += `<line x1="${x}" y1="${y}" x2="${x+w}" y2="${y+h}" stroke="${stroke}" stroke-width="0.5" opacity="0.35"/>`;
      html += `<line x1="${x+w}" y1="${y}" x2="${x}" y2="${y+h}" stroke="${stroke}" stroke-width="0.5" opacity="0.35"/>`;
    }
  }

  // Label (semi-transparent overlay if image; not on a calm Zuhause wall with a picture)
  const calm = !!window.WandHome && WandHome.calm(f);
  if (w > 25 && !(asSeen && imageUrl)) {
    const hasVisibleImage = imageUrl && state.showImages;
    const labelBg = hasVisibleImage ? 'rgba(0,0,0,0.45)' : 'none';
    // Dark neutral text: the frame colour on its own tint was down to
    // 1.5 : 1 (yellow). The colour stays on the outline.
    const labelFg = hasVisibleImage ? 'white' : '#212529';
    const subFg = hasVisibleImage ? 'white' : '#495057';
    if (hasVisibleImage) {
      html += `<rect x="${x}" y="${y + h/2 - fontSize - 3}" width="${w}" height="${fontSize * 2 + 6}" fill="${labelBg}"/>`;
    }
    const home = !!(window.WandHome && WandHome.on()), subSize = Math.max(7, fontSize - 3), dims = home ? WandChecks.size(f) : WandUnits.formatDimensions(f.width, f.height);
    // Zuhause: nothing is written outside its frame: the name if it fits, the size if it fits, else nothing.
    const name = home ? (WandChecks.autoName(f.name) ? '' : _fitName(f.name, w, fontSize)) : f.name, size = !home || (h > fontSize * 2 + 8 && _fitsText(dims, w, subSize)) ? dims : '';
    if (name) html += `<text class="frame-name" x="${x+w/2}" y="${y+h/2 - (size ? 1 : -fontSize * 0.1)}" text-anchor="middle" dominant-baseline="middle"
      font-size="${fontSize}" font-weight="700" fill="${labelFg}" pointer-events="none" style="user-select:none">${escHtml(name)}</text>`;
    if (h > 25 && size) {
      html += `<text class="frame-size" x="${x+w/2}" y="${y+h/2 + (name ? fontSize + 1 : subSize * 0.35)}" text-anchor="middle"
        font-size="${subSize}" fill="${subFg}"${hasVisibleImage ? ' opacity="0.85"' : ''} pointer-events="none" style="user-select:none">${dims}</text>`;
    }
  }

  // H4 (Zuhause): a hole that is new or moved shows a red ring that pops once (_holePops); not while dragging.
  const pops = _holePops(f);
  // Drill points (all mounts)
  if (state.showDrillPoints && !calm) {
    const mounts = _noHoles(f) ? [] : getFrameHoles(f);
    // Not measured / estimated hardware: dashed amber marker (hardware.js).
    const st = window.WandHardware ? WandHardware.frameStatus(f) : 'measured';
    const col = st === 'measured' ? '#e63946' : '#d97706';
    const dash = st === 'measured' ? '' : ' stroke-dasharray="2 1.5"';
    for (const m of mounts) {
      const drill = toSvg(f.x + m.x, f.y + m.y);
      const r = Math.max(3, scale(0.8));
      html += `<circle class="drill-marker" data-hw-status="${st}" cx="${drill.x}" cy="${drill.y}" r="${r}" fill="none" stroke="${col}" stroke-width="1.5"${dash}/>`;
      html += `<line class="drill-arm" x1="${drill.x-r*1.5}" y1="${drill.y}" x2="${drill.x+r*1.5}" y2="${drill.y}" stroke="${col}" stroke-width="1.5"/>`;
      html += `<line class="drill-arm" x1="${drill.x}" y1="${drill.y-r*1.5}" x2="${drill.x}" y2="${drill.y+r*1.5}" stroke="${col}" stroke-width="1.5"/>`;
      const age = pops[mounts.indexOf(m)];
      if (age !== undefined) html += `<circle class="hole-pop" cx="${drill.x}" cy="${drill.y}" r="${r * 3}" fill="none" stroke="#e63946" stroke-width="2" style="animation-delay:-${Math.round(age)}ms" pointer-events="none"/>`;
    }
  }

  // Dimension labels
  const own = !!(window.WandFocus && WandHome.calm() && WandFocus.thing());      // Zuhause: the card says its size, the wall says where it is
  if (state.showDimensions && !calm && !own && w > 40) {
    const ls = Math.max(7, scale(2.2)), gap = 8;                        // clear of the border and of the selection ring (4 px)
    // data-alt: the other side of the frame, for when this side is taken (_declutterLabels)
    html += `<text class="dim-label" x="${x+w/2}" y="${y-gap}" data-alt-y="${y+h+gap+ls}" text-anchor="middle" font-size="${ls}" fill="#555" pointer-events="none">${WandUnits.screenLength(f.width)}</text>`;
    if (h > 25) {
      const hx = x + w + gap + ls * 0.75, ax = x - gap - ls * 0.75;          // turned: the letters stand left of the line, outside the frame
      html += `<text class="dim-label" x="${hx}" y="${y+h/2}" data-alt-x="${ax}" data-up-y="${y + Math.max(h * 0.22, ls * 2)}" text-anchor="middle" dominant-baseline="middle"
        font-size="${ls}" fill="#555" pointer-events="none" transform="rotate(90,${hx},${y+h/2})">${WandUnits.screenLength(f.height)}</text>`;
    }
  }

  if (f.locked) html += WandIcons.at('lock', x + w - 15, y + 3, 12, '#5d606b');

  // Staircase line lock indicator
  if (f.staircaseLineLocked && isStaircaseWall()) {
    const lockIconX = f.locked ? x + w - 18 : x + w - 4;
    html += WandIcons.at('fixed', lockIconX - 11, y + 3, 12, '#b45f06');
  }

  // Staircase safety violation marker
  if (isStaircaseWall()) {
    const violation = getFrameStaircaseViolation(f);
    if (violation) {
      const vColor = violation.severity === 'error' ? 'rgba(239,68,68,0.6)' : 'rgba(245,158,11,0.5)';
      const vStroke = violation.severity === 'error' ? '#ef4444' : '#f59e0b';
      // Subtle warning border at bottom of frame
      html += `<line x1="${x}" y1="${y+h}" x2="${x+w}" y2="${y+h}" stroke="${vStroke}" stroke-width="3" opacity="0.7"/>`;
      // Small warning icon at bottom-center
      const iconX = x + w/2, iconY = y + h + 10;
      html += `<circle cx="${iconX}" cy="${iconY}" r="6" fill="${vColor}" stroke="${vStroke}" stroke-width="1"/>`;
      html += `<text x="${iconX}" y="${iconY + 0.5}" text-anchor="middle" dominant-baseline="middle" font-size="8" fill="white" font-weight="bold" pointer-events="none">!</text>`;
    }
  }

  // Zuhause: each picture can be reached with Tab and chosen with Enter (_onPictureKey); then the arrows move it.
  // An element of its own without text: the drawn label would count as its name and contradict the full one.
  if (window.WandHome && WandHome.on()) {
    html += `<rect class="frame-key" data-key-for="${escHtml(f.id)}" tabindex="0" role="button" aria-pressed="${isSel}" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" pointer-events="none"
      aria-label="${escHtml(`${WandChecks.title(f) === f.name ? `${f.name}, ${WandUnits.formatDimensions(f.width, f.height)}` : WandChecks.title(f)}, Mitte ${WandUnits.formatLength(state.wall.height - f.y - f.height / 2)} ab Boden`)}"/>`;
  }
  html += `</g>`;
  return html;
}

// Markers for Phase 4 rule types; returns null for every other type.
function _renderSpecialRule(c, fa, fb, eA, eB, color, dash) {
  const line = (p, q) => `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${color}" stroke-width="1.5" stroke-dasharray="${dash}"/>`;
  const label = (p, text) => `<text x="${p.x}" y="${p.y}" font-size="11" font-weight="700" fill="${color}" text-anchor="middle" dominant-baseline="middle">${text}</text>`;
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  if (c.type === 'EQUAL_GAPS_H' || c.type === 'EQUAL_GAPS_V') {
    const fc = getFrame(c.frameC), fd = getFrame(c.frameD);
    if (!fb || !fc || !fd) return '';
    const eC = frameEdges(fc), eD = frameEdges(fd);
    const h = c.type === 'EQUAL_GAPS_H';
    const seg = (e1, e2) => h ? [toSvg(e1.right, (e1.centerY + e2.centerY) / 2), toSvg(e2.left, (e1.centerY + e2.centerY) / 2)]
                              : [toSvg((e1.centerX + e2.centerX) / 2, e1.bottom), toSvg((e1.centerX + e2.centerX) / 2, e2.top)];
    const [p1, q1] = seg(eA, eB), [p2, q2] = seg(eC, eD);
    return line(p1, q1) + line(p2, q2) + label(mid(p1, q1), '=') + label(mid(p2, q2), '=');
  }
  if (c.type === 'SYMMETRIC_H') {
    if (!fb) return '';
    const fc = c.frameC ? getFrame(c.frameC) : null;
    const axisX = fc ? frameEdges(fc).centerX : state.wall.width / 2;
    const y = (eA.centerY + eB.centerY) / 2;
    return line(toSvg(eA.centerX, eA.centerY), toSvg(eB.centerX, eB.centerY)) +
           line(toSvg(axisX, y - 6), toSvg(axisX, y + 6)) + label(toSvg(axisX, y - 9), 'symmetrisch');
  }
  if (c.type === 'CENTER_AT_FLOOR') {
    const cx = fb ? (eA.centerX + eB.centerX) / 2 : eA.centerX;
    const cy = fb ? (eA.top + eB.bottom) / 2 : eA.centerY;
    const p = toSvg(cx, cy);
    return line(p, toSvg(cx, state.wall.height)) + label({ x: p.x + 24, y: p.y }, 'Mitte');
  }
  if (c.type === 'MIN_DIST_EDGE') {
    const e = c.edge || 'top';
    const [p, q] = e === 'top'    ? [toSvg(eA.centerX, eA.top), toSvg(eA.centerX, 0)]
                 : e === 'bottom' ? [toSvg(eA.centerX, eA.bottom), toSvg(eA.centerX, state.wall.height)]
                 : e === 'left'   ? [toSvg(eA.left, eA.centerY), toSvg(0, eA.centerY)]
                 :                  [toSvg(eA.right, eA.centerY), toSvg(state.wall.width, eA.centerY)];
    return line(p, q) + label(mid(p, q), '≥');
  }
  return null;
}

function renderConstraintLines() {
  const COLORS = { 1: '#2196F3', 2: '#FF9800', 3: '#4CAF50' };
  const DASHES  = { 1: 'none', 2: '4,3', 3: '6,3' };
  let html = '<g class="constraint-lines" opacity="0.65">';

  for (const c of state.constraints) {
    if (!c.enabled) continue;
    const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
    if (!fa || (c.frameB && !fb)) continue;

    const color = COLORS[c.priority] || '#999';
    const dash  = DASHES[c.priority] || '4,3';
    const def   = CT[c.type];
    const eA    = frameEdges(fa);
    const eB    = fb ? frameEdges(fb) : null;
    let x1, y1, x2, y2;

    // Phase 4 types: own markers (lines + a small symbol).
    const special = _renderSpecialRule(c, fa, fb, eA, eB, color, dash);
    if (special !== null) { html += special; continue; }

    if (!fb) {
      const p = toSvg(eA.centerX, eA.centerY);
      if (c.type === 'WALL_CENTER_H') {
        const wc = toSvg(state.wall.width / 2, eA.centerY);
        x1=p.x; y1=p.y; x2=wc.x; y2=wc.y;
      } else if (c.type === 'FIXED_BOTTOM_FLOOR') {
        const fl = toSvg(eA.centerX, state.wall.height);
        x1=p.x; y1=toSvg(0, eA.bottom).y; x2=fl.x; y2=fl.y;
      } else if (c.type === 'FIXED_TOP_CEILING') {
        const cl = toSvg(eA.centerX, 0);
        x1=p.x; y1=toSvg(0, eA.top).y; x2=cl.x; y2=cl.y;
      } else continue;
    } else {
      let pA, pB;
      if (['ALIGN_TOP','ALIGN_BOTTOM','ALIGN_CENTER_V'].includes(c.type)) {
        const yA = c.type==='ALIGN_TOP' ? eA.top : c.type==='ALIGN_BOTTOM' ? eA.bottom : eA.centerY;
        const yB = c.type==='ALIGN_TOP' ? eB.top : c.type==='ALIGN_BOTTOM' ? eB.bottom : eB.centerY;
        pA = toSvg(eA.centerX, yA); pB = toSvg(eB.centerX, yB);
      } else if (['ALIGN_LEFT','ALIGN_RIGHT','ALIGN_CENTER_H','CENTER_ON_FRAME_H'].includes(c.type)) {
        const xA = c.type==='ALIGN_LEFT'?eA.left:c.type==='ALIGN_RIGHT'?eA.right:eA.centerX;
        const xB = c.type==='ALIGN_LEFT'?eB.left:c.type==='ALIGN_RIGHT'?eB.right:eB.centerX;
        pA = toSvg(xA, eA.centerY); pB = toSvg(xB, eB.centerY);
      } else if (def.axis === 'x') {
        pA = toSvg(eA.right, eA.centerY); pB = toSvg(eB.left, eB.centerY);
      } else {
        pA = toSvg(eA.centerX, eA.bottom); pB = toSvg(eB.centerX, eB.top);
      }
      x1=pA.x; y1=pA.y; x2=pB.x; y2=pB.y;
    }

    if (x1 !== undefined) {
      html += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
        stroke="${color}" stroke-width="1.5" stroke-dasharray="${dash}"
        marker-end="url(#arr-${c.priority})"/>`;
    }
  }

  html += '</g>';
  return html;
}

/** @param {Set} [only] show just the gaps of these frames (Zuhause); null = all */
function renderGaps(only) {
  const frames = state.frames;
  if (frames.length < 2 || (only && !only.size)) return '';

  const color = '#777';
  const tickLen = 4;
  const minGap = -0.01; // also show overlaps as 0
  const maxGap = 120;   // don't show if frames are very far apart

  // Collect candidate gaps, then keep only nearest-neighbor per (frame, side) pair
  // to avoid cluttered crossings
  const hGaps = []; // { a, b, gap, midY }
  const vGaps = []; // { a, b, gap, midX }

  for (let i = 0; i < frames.length; i++) {
    for (let j = i + 1; j < frames.length; j++) {
      const a = frames[i], b = frames[j];
      const eA = frameEdges(a), eB = frameEdges(b);

      // Horizontal gap (A left of B)
      const [left, right] = eA.right <= eB.left ? [eA, eB] : eB.right <= eA.left ? [eB, eA] : [null, null];
      if (left && right) {
        const gap = right.left - left.right;
        if (gap <= maxGap) {
          const overlapTop = Math.max(left.top, right.top);
          const overlapBot = Math.min(left.bottom, right.bottom);
          if (overlapBot > overlapTop) {
            hGaps.push({ leftId: left === eA ? a.id : b.id, rightId: left === eA ? b.id : a.id,
              gap, left, right, midY: (overlapTop + overlapBot) / 2 });
          }
        }
      }

      // Vertical gap (A above B)
      const [top, bot] = eA.bottom <= eB.top ? [eA, eB] : eB.bottom <= eA.top ? [eB, eA] : [null, null];
      if (top && bot) {
        const gap = bot.top - top.bottom;
        if (gap <= maxGap) {
          const overlapLeft  = Math.max(top.left,  bot.left);
          const overlapRight = Math.min(top.right, bot.right);
          if (overlapRight > overlapLeft) {
            vGaps.push({ topId: top === eA ? a.id : b.id, botId: top === eA ? b.id : a.id,
              gap, top, bot, midX: (overlapLeft + overlapRight) / 2 });
          }
        }
      }
    }
  }

  // For each frame's right edge, keep only the nearest B to its right
  const bestH = new Map();
  for (const g of hGaps) {
    const key = g.leftId;
    if (!bestH.has(key) || g.gap < bestH.get(key).gap) bestH.set(key, g);
  }
  // For each frame's bottom edge, keep only the nearest B below
  const bestV = new Map();
  for (const g of vGaps) {
    const key = g.topId;
    if (!bestV.has(key) || g.gap < bestV.get(key).gap) bestV.set(key, g);
  }

  if (only) {
    for (const [k, g] of bestH) if (!only.has(g.leftId) && !only.has(g.rightId)) bestH.delete(k);
    for (const [k, g] of bestV) if (!only.has(g.topId) && !only.has(g.botId)) bestV.delete(k);
  }

  let lines = '';
  let labels = '';
  const fs = Math.max(8, scale(2.0));

  for (const g of bestH.values()) {
    const p1 = toSvg(g.left.right, g.midY), p2 = toSvg(g.right.left, g.midY);
    const my = (p1.y + p2.y) / 2;
    const label = g.gap < 0.05 ? '0' : WandUnits.screen(g.gap);
    lines += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>`;
    lines += `<line x1="${p1.x}" y1="${p1.y - tickLen}" x2="${p1.x}" y2="${p1.y + tickLen}" stroke="${color}" stroke-width="1"/>`;
    lines += `<line x1="${p2.x}" y1="${p2.y - tickLen}" x2="${p2.x}" y2="${p2.y + tickLen}" stroke="${color}" stroke-width="1"/>`;
    const mx = (p1.x + p2.x) / 2;
    const rw = Math.max(fs*3.6, 38), rh = fs + 6;
    labels += `<g class="gap-label-click" data-gap-dir="h" data-gap-a="${escHtml(g.leftId)}" data-gap-b="${escHtml(g.rightId)}" data-gap-val="${g.gap.toFixed(1)}" style="cursor:pointer">`;
    labels += `<rect x="${mx - rw/2}" y="${my - fs - 3}" width="${rw}" height="${rh}" fill="rgba(255,255,255,0.85)" rx="3" stroke="transparent" stroke-width="1"/>`;
    labels += `<text x="${mx}" y="${my - 2}" text-anchor="middle" dominant-baseline="auto" font-size="${fs}" fill="${color}" font-weight="600" pointer-events="none">${g.gap < 0.05 ? '0' : WandUnits.screenLength(g.gap)}</text>`;
    labels += `</g>`;
  }

  for (const g of bestV.values()) {
    const p1 = toSvg(g.midX, g.top.bottom), p2 = toSvg(g.midX, g.bot.top);
    const mx = (p1.x + p2.x) / 2;
    const label = g.gap < 0.05 ? '0' : WandUnits.screen(g.gap);
    lines += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>`;
    lines += `<line x1="${p1.x - tickLen}" y1="${p1.y}" x2="${p1.x + tickLen}" y2="${p1.y}" stroke="${color}" stroke-width="1"/>`;
    lines += `<line x1="${p2.x - tickLen}" y1="${p2.y}" x2="${p2.x + tickLen}" y2="${p2.y}" stroke="${color}" stroke-width="1"/>`;
    const my = (p1.y + p2.y) / 2;
    const rw = Math.max(fs*3.6, 38), rh = fs + 6;
    labels += `<g class="gap-label-click" data-gap-dir="v" data-gap-a="${escHtml(g.topId)}" data-gap-b="${escHtml(g.botId)}" data-gap-val="${g.gap.toFixed(1)}" style="cursor:pointer">`;
    labels += `<rect x="${mx + 3}" y="${my - rh/2}" width="${rw}" height="${rh}" fill="rgba(255,255,255,0.85)" rx="3" stroke="transparent" stroke-width="1"/>`;
    labels += `<text x="${mx + 3 + rw/2}" y="${my}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" fill="${color}" font-weight="600" pointer-events="none">${g.gap < 0.05 ? '0' : WandUnits.screenLength(g.gap)}</text>`;
    labels += `</g>`;
  }

  return `<g class="frame-gaps" font-family="system-ui" style="user-select:none"><g pointer-events="none">${lines}</g>${labels}</g>`;
}

/** 8a: does nothing; it only makes a picture answer a tap itself (see _renderWall). The wall's handler acts. */
function _frameAnswers() {}

/** H10: two steps of weight by area; from 50 × 60 cm a picture counts as heavy. */
const _HEAVY_CM2 = 3000;
function _isHeavy(f) { return !!f && f.width * f.height >= _HEAVY_CM2; }

/**
 * H9 (Zuhause): pulled past the wall's edge, the picture gives a little (the look only: its place stays on the
 * wall) and springs back when let go. The give grows ever slower, at most 24 px; none with reduced motion.
 * (ox, oy): how far past the edge the hand asks, in cm.
 */
function _rubberBand(ox, oy) {
  const d = state.drag;
  if (!d) return;
  const k = state.view.pxPerCm * state.view.zoom, give = v => { const p = v * k; return Math.abs(p) < 0.5 ? 0 : Math.sign(p) * 24 * (1 - 1 / (1 + Math.abs(p) / 60)); };
  const on = window.WandHome && WandHome.on() && !(window.WandFeel && WandFeel.reduced()) && !d.others.length;
  const x = on ? give(ox) : 0, y = on ? give(oy) : 0;
  d._over = x || y ? { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : null;
}

/**
 * H3 (Zuhause): a picture that clicks into line gives one signal: the line flashes (thicker, full colour, for a
 * moment) and, where the device can, a short tick (feel.js; never on an iPhone). Only when a line is newly taken,
 * never while it stays the same one.
 */
function _snapSignal() {
  const d = state.drag || state.zoneDrag;
  if (!d || !(window.WandHome && WandHome.on())) return;
  const was = d._snap || { x: null, y: null }, now = state.snapGuides;
  const fresh = (now.x !== null && now.x !== was.x) || (now.y !== null && now.y !== was.y);
  d._snap = { x: now.x, y: now.y };
  if (!fresh) return;
  d._snapAt = performance.now();
  if (window.WandFeel) WandFeel.tick();
  clearTimeout(_snapSignal._t);
  _snapSignal._t = setTimeout(() => { if (state.drag || state.zoneDrag) render(); }, _SNAP_FLASH_MS + 20);      // the flash ends even when the hand rests
}
const _SNAP_FLASH_MS = 200;

/**
 * Zuhause: a soft light edge under a mark that crosses the wall (snap line, choosing rectangle; what is chosen glows, home-glow.js).
 * The accent alone is lost on a dark wall colour (audit of d9c4485, A7-1: 1.03 to 1.09:1). Two strokes, a wide faint
 * one and a narrow one, so it reads as a glow and not as a white line. Elements of their own, drawn before the mark
 * and outside its class, like the white line under the distance lines (home-focus.js): paint-order cannot give a
 * stroke a second stroke, and a CSS filter on a straight SVG line is not safe in every browser. Galerie gets none.
 * Only where it raises the contrast (G-1): under a luminance of 0.22 for the fir green of the light tone, under 0.4 for
 * the lighter green of the dark tone. A wall between the two (Greige) gets it drawn as `is-mid`, which the light tone
 * hides (theme-home.css), so a change of tone needs no new drawing.
 */
function markHalo(tag, attrs, wall) {
  if (!(window.WandHome && WandHome.on())) return '';
  const lum = WandHome.wallLum(wall);
  if (lum >= 0.4) return '';
  const one = (w, o) => `<${tag} class="mark-halo${lum < 0.22 ? '' : ' is-mid'}" ${attrs} fill="none" stroke="#fff" stroke-width="${w}" opacity="${o}" pointer-events="none"/>`;
  return one(10, 0.14) + one(4, 0.5);      // owner, 25.12.: "Weicher" (before: 8 at 0.22 and 4 at 0.7)
}

function renderSnapGuides() {
  const { x, y } = state.snapGuides;
  if (x === null && y === null) return '';
  const o = toSvg(0, 0), end = toSvg(state.wall.width, state.wall.height);
  const drag = state.drag || state.zoneDrag;
  const flash = !!(drag && drag._snapAt && performance.now() - drag._snapAt < _SNAP_FLASH_MS);
  let halo = '';                                                            // the light edge, before the group: its rules for `line` must not reach it
  let html = `<g pointer-events="none" class="snap-guides${flash ? ' snap-flash' : ''}">`;                // the class: Zuhause gives the lines its own accent
  if (x !== null) {
    const px = toSvg(x, 0).x;
    halo += markHalo('line', `x1="${px}" y1="${o.y}" x2="${px}" y2="${end.y}"`);
    html += `<line x1="${px}" y1="${o.y}" x2="${px}" y2="${end.y}" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.8"/>`;
  }
  if (y !== null) {
    const py = toSvg(0, y).y;
    const span = window.WandRoomUI ? WandRoomUI.spanPx() : null;      // across all joined walls
    // Each joined wall has its own colour: the edge is decided for each piece of the line.
    if (span) for (const u of WandRoomUI.flat()) halo += markHalo('line', `x1="${toSvg(u.x, 0).x}" y1="${py}" x2="${toSvg(u.x + u.width, 0).x}" y2="${py}"`, WandRoom.stateOf(state, u.wallId));
    else halo += markHalo('line', `x1="${o.x}" y1="${py}" x2="${end.x}" y2="${py}"`);
    html += `<line x1="${span ? span[0] : o.x}" y1="${py}" x2="${span ? span[1] : end.x}" y2="${py}" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.8"/>`;
  }
  html += '</g>';
  return halo + html;
}

function renderMarquee() {
  if (!state.marquee) return '';
  const { x1, y1, x2, y2 } = state.marquee;
  const p1 = toSvg(Math.min(x1, x2), Math.min(y1, y2));
  const p2 = toSvg(Math.max(x1, x2), Math.max(y1, y2));
  return markHalo('rect', `x="${p1.x}" y="${p1.y}" width="${p2.x - p1.x}" height="${p2.y - p1.y}"`) + `<rect class="marquee" x="${p1.x}" y="${p1.y}" width="${p2.x - p1.x}" height="${p2.y - p1.y}"
    fill="rgba(67,97,238,0.07)" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" pointer-events="none"/>`;
}

// ---------------------------------------------------------------------------
// MOUSE / DRAG / ZOOM
// ---------------------------------------------------------------------------

function computeSnap(rawX, rawY, draggingFrame) {
  const THRESH = WandMagnet.tol();    // screen pixels → cm at the current zoom
  const w = draggingFrame.width, h = draggingFrame.height;

  const xTargets = [], yTargets = [];
  for (const f of state.frames) {
    if (f.id === draggingFrame.id) continue;
    const e = frameEdges(f);
    xTargets.push(e.left, e.centerX, e.right);
    yTargets.push(e.top, e.centerY, e.bottom);
  }
  // Also snap to wall edges and horizontal/vertical center
  xTargets.push(0, state.wall.width / 2, state.wall.width);
  yTargets.push(0, state.wall.height / 2, state.wall.height);
  // Zuhause: furniture, windows, doors and outlets count like pictures (magnet.js)
  for (const z of WandMagnet.things()) {
    xTargets.push(z.x, z.x + z.width / 2, z.x + z.width);
    yTargets.push(z.y, z.y + z.height / 2, z.y + z.height);
  }
  // Heights of the pictures on the walls joined at corners: a composition goes on round the corner.
  if (window.WandRoomUI) yTargets.push(...WandRoomUI.snapHeights());

  const framePtsX = [
    { val: rawX,       offset: 0    },   // left edge
    { val: rawX + w/2, offset: -w/2 },   // center
    { val: rawX + w,   offset: -w   },   // right edge
  ];
  const framePtsY = [
    { val: rawY,       offset: 0    },
    { val: rawY + h/2, offset: -h/2 },
    { val: rawY + h,   offset: -h   },
  ];

  let bestX = null, bestXDist = THRESH;
  for (const target of xTargets) {
    for (const { val, offset } of framePtsX) {
      const dist = Math.abs(val - target);
      if (dist < bestXDist) { bestXDist = dist; bestX = { pos: target + offset, guide: target }; }
    }
  }

  let bestY = null, bestYDist = THRESH;
  for (const target of yTargets) {
    for (const { val, offset } of framePtsY) {
      const dist = Math.abs(val - target);
      if (dist < bestYDist) { bestYDist = dist; bestY = { pos: target + offset, guide: target }; }
    }
  }

  return {
    x: bestX ? bestX.pos : rawX,
    y: bestY ? bestY.pos : rawY,
    guideX: bestX ? bestX.guide : null,
    guideY: bestY ? bestY.guide : null,
  };
}

function getSvgPoint(e) {
  const r = svg.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function startCanvasPan(e) {
  state.isPanning = true;
  state.panStart = { x: e.clientX, y: e.clientY, panX: state.view.panX, panY: state.view.panY };
  const wrapper = document.getElementById('svg-wrapper');
  if (wrapper) wrapper.classList.add('is-panning');
}

function onSvgMouseDown(e) {
  _groupTapId = _blockedDrag = _seamPress = null;           // every press starts clean: a release that never arrived must not count for this one
  const seam = !!window.WandHome && WandHome.on() && e.target.closest('[data-room-seam]');      // a line on the wall: a tap opens the corner, a pull is one on the bare wall
  if (e.target.closest('[data-room-add], [data-room-seam], [data-room-strip]') && !(seam && (e.button === 1 || isEffectivePanMode()))) {      // room-ui.js: a tap, never a drag
    if (seam && e.button === 0) _seamPress = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, altKey: e.altKey };
    return;
  }
  // Gap labels: a click edits the gap (click event), but the label must not
  // block grabbing the frame underneath — remember the press and turn it
  // into a frame drag once the pointer has moved (see mousemove).
  if (e.target.closest('.gap-label-click')) {
    if (e.button === 0 && !isEffectivePanMode() && !(window.getEditMode && getEditMode() === 'zones')) {
      const under = document.elementsFromPoint(e.clientX, e.clientY)
        .map(el => el.closest && el.closest('[data-frame-id]')).find(Boolean);
      state.pendingLabelDrag = under
        ? { frameId: under.dataset.frameId, clientX: e.clientX, clientY: e.clientY } : null;
    }
    return;
  }

  const pt = getSvgPoint(e);

  // Middle mouse button: pan. Right button: handled by contextmenu event
  if (e.button === 1) {
    e.preventDefault();
    startCanvasPan(e);
    return;
  }
  if (e.button === 2) return;

  // Space pan active OR Pan Mode: pan canvas
  if (isEffectivePanMode()) {
    startCanvasPan(e);
    return;
  }

  if (window.WandRoomPage && WandRoomPage.on) { onZoneSvgMouseDown(e); return; }       // "Dein Raum": what is built in, no picture and no furniture

  // Sperrzonen mode: zones take the mouse, frames are locked (zones-ui.js)
  if (window.onZoneSvgMouseDown && onZoneSvgMouseDown(e)) return;

  // Handle guide clicks/drags (Select Mode only)
  if (window.onGuideSvgMouseDown && onGuideSvgMouseDown(e)) return;

  // Select Mode
  const el = e.target.closest('[data-frame-id]');
  if (el) {
    // Clicked on a frame
    const fid = el.dataset.frameId;
    const f = getFrame(fid);
    if (!f) return;

    // ── Deep-select: Cmd/Ctrl + click or double-click on a frame inside a
    // group selects the child directly, bypassing the group auto-promotion.
    // No drag is started for these gestures — the user is targeting one
    // frame for editing, not initiating a group move. Ungrouped frames
    // fall through to existing behavior in both cases.
    const _grpForFid = (typeof getGroupForFrame === 'function') ? getGroupForFrame(fid) : null;
    if (_grpForFid && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
      e.preventDefault();
      selectFrameInsideGroup(fid);
      return;
    }
    const whole = !!_grpForFid && !!window.WandFull && WandFull.wholeGroup;      // Zuhause, "Ganze Gruppe" is pressed: every press means the group, also a quick second one
    if (_grpForFid && !whole && e.detail === 2 && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      selectFrameInsideGroup(fid);
      return;
    }

    if (e.shiftKey) {
      // If a group is active, add/remove the frame to/from the group
      if (state.selectedGroupId) {
        const group = getGroupById(state.selectedGroupId), kept = !!window.WandFull && WandFull.wholeGroup;
        if (group) {
          if (group.frameIds.includes(fid)) {
            // Shift+click on a frame already in the group → remove from group
            removeFramesFromGroup([fid], group.id);
          } else {
            // Shift+click on a frame outside the group → add to group
            const existingGroup = getGroupForFrame(fid);
            if (existingGroup) {
              showRuleToast(`"${getFrame(fid)?.name || fid}" ist bereits in Gruppe "${existingGroup.name}".`);
            } else {
              addFramesToGroup([fid], group.id);
            }
          }
          // Re-sync selection with updated group
          const updatedGroup = getGroupById(state.selectedGroupId);
          if (updatedGroup) {
            state.selectedFrameIds = new Set(updatedGroup.frameIds);
            state.selectedFrameId = updatedGroup.frameIds[0] || null;
            if (kept) WandFull.wholeGroup = true;      // the drawing in between saw the changed group with the old choice and ended "Ganze Gruppe"
          }
          updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); render();
        }
      } else {
        toggleFrameSelection(fid);
      }
    } else if (whole) WandFull.chooseGroup(fid);
    else {
      if (!state.selectedFrameIds.has(fid)) selectFrame(fid);
      else { state.selectedFrameId = fid; updateFrameEditor(); }
    }
    if (!f.locked) {
      // Auto-select group if clicking a grouped frame
      const clickedGroup = getGroupForFrame(fid);
      if (clickedGroup && !e.shiftKey) {
        state.selectedGroupId = clickedGroup.id;
        state.selectedFrameIds = new Set(clickedGroup.frameIds);
        state.selectedFrameId = fid;
        _groupTapId = !whole && window.WandHome && WandHome.on() && !(window.WandSelect && WandSelect.on) ? fid : null;
      }

      // Group movement safety check
      if (state.selectedGroupId) {
        const groupMoveStatus = canMoveGroup(state.selectedGroupId);
        if (!groupMoveStatus.ok) {
          _blockedDrag = { x: e.clientX, y: e.clientY, say: () => showRuleToast(groupMoveStatus.message) };
        } else {
          const selectedOthers = [...state.selectedFrameIds]
            .filter(id => id !== fid)
            .map(id => { const ff = getFrame(id); return { id, startX: ff.x, startY: ff.y, distanceCoMove: false }; });
          // Group drag: no cluster expansion needed — canMoveGroup already blocks
          // when distance rules cross the group boundary.
          state.drag = { frameId: fid, startSvgX: pt.x, startSvgY: pt.y, startFrameX: f.x, startFrameY: f.y, others: selectedOthers };
        }
      } else {
        // Distance-lock cluster safety: check before starting drag
        const dragFrames = getSelectedFrames();
        const moveStatus = canMoveSelection(dragFrames);
        if (!moveStatus.ok) {
          _blockedDrag = { x: e.clientX, y: e.clientY, say: () => showSelectionBlockedToast(moveStatus) };
        } else {
          // Collect directly selected frames as "others"
          const selectedOthers = [...state.selectedFrameIds]
            .filter(id => id !== fid && !getFrame(id)?.locked)
            .map(id => { const ff = getFrame(id); return { id, startX: ff.x, startY: ff.y, distanceCoMove: false }; });
          // Also include distance-cluster frames not yet in selection
          const allDraggedIds = [fid, ...selectedOthers.map(o => o.id)];
          const clusterExtra = computeDistanceClusterCoMovement(allDraggedIds, 0, 0);
          const clusterOthers = Object.keys(clusterExtra)
            .filter(cid => cid !== fid && !allDraggedIds.includes(cid))
            .map(cid => { const ff = getFrame(cid); return ff ? { id: cid, startX: ff.x, startY: ff.y, distanceCoMove: true } : null; })
            .filter(Boolean);
          const others = [...selectedOthers, ...clusterOthers];
          state.drag = { frameId: fid, startSvgX: pt.x, startSvgY: pt.y, startFrameX: f.x, startFrameY: f.y, others };
        }
      }
    }
  } else {
    // Clicked empty canvas in Select Mode: start marquee
    // Store modifier for selection behavior on mouseup
    const wallPt = toWall(pt.x, pt.y);
    state.marquee = {
      x1: wallPt.x, y1: wallPt.y, x2: wallPt.x, y2: wallPt.y,
      additive: e.shiftKey,
      subtractive: e.altKey,
      didDrag: false,
    };
    const wrapper = document.getElementById('svg-wrapper');
    if (wrapper) wrapper.classList.add('is-marquee');
    // If no modifier, clear selection at start (will be replaced on mouseup)
    if (!e.shiftKey && !e.altKey) {
      // Don't clear yet — wait for mouseup in case of click-without-drag
    }
  }
}

const DRAG_THRESHOLD_PX = 3;

// Zuhause: the picture of a group on which the press began. Let go without a drag, that one picture is
// chosen and its card works on it (usability audit 25.12., defect 3). A drag moves the whole group, as before.
// With "Ganze Gruppe" pressed (WandFull.wholeGroup) it stays null: the tap chooses the whole group.
let _groupTapId = null;

// A press on something that may not move (a locked picture in the group or the Abstands-Verbund). A tap only
// chooses it and says nothing; the reason comes once it is really dragged (VIER-3).
let _blockedDrag = null;

// Zuhause: a press on the line at a corner. Once it moves farther than a tap may (room-ui.js), it is a press on the bare wall.
let _seamPress = null;

/**
 * Esc during a frame drag: every frame goes back to where it was when the
 * drag started and no undo step is written (the history still holds that
 * state).
 */
function cancelFrameDrag() {
  const d = state.drag;
  if (!d) return;
  if (window.WandRoomUI) WandRoomUI._drop = null;
  _groupTapId = null;                                       // Esc or a second finger: that was no tap
  state.drag = null;
  document.getElementById('svg-wrapper')?.classList.remove('is-dragging');
  if (d.active) {
    for (const p of d.allStart || []) {
      const f = getFrame(p.id);
      if (f) { f.x = p.x; f.y = p.y; }
    }
    if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
    applyAndCommit();
  }
  state.snapGuides = { x: null, y: null };
  state._activeGuideSnap = null;
  if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
  if (window.clearSmartSpacingSuggestions) clearSmartSpacingSuggestions();
  render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
  updateDrillTable(); updateViolations(); renderSelectionActionBar();
}

// The window lost in the middle of a pull: nobody knows when the hand lets go, so the wall looks as at rest until it moves on.
addEventListener('blur', e => { if (e.target === window) svg.removeAttribute('data-hand'); });

document.addEventListener('mousemove', (e) => {
  // Zone drag (Sperrzonen mode)
  if (window.onZoneMouseMove && onZoneMouseMove(e)) return;
  // Guide drag
  if (window.onGuideMouseMove && onGuideMouseMove(e)) return;

  if (state.isPanning && state.panStart) {
    state.view.panX = state.panStart.panX + (e.clientX - state.panStart.x);
    state.view.panY = state.panStart.panY + (e.clientY - state.panStart.y);
    state.view.userAdjusted = true;
    if (window.WandGlow) WandGlow.viewMoves();          // no blur while the view moves (home-glow.js)
    render(); return;
  }
  const sp = _seamPress;
  if (sp && Math.hypot(e.clientX - sp.clientX, e.clientY - sp.clientY) > 6) {
    _seamPress = null;
    onSvgMouseDown({ ...sp, target: svg, button: 0, detail: 1, metaKey: false, ctrlKey: false, preventDefault() {} });
  }
  if (state.marquee) {
    const pt = getSvgPoint(e);
    const wp = toWall(pt.x, pt.y);
    state.marquee.x2 = wp.x; state.marquee.y2 = wp.y;
    state.marquee.didDrag = true;
    render(); return;
  }
  // A press on a gap label that turns into a drag grabs the frame below it.
  const pl = state.pendingLabelDrag;
  if (pl && !state.drag && Math.hypot(e.clientX - pl.clientX, e.clientY - pl.clientY) >= DRAG_THRESHOLD_PX) {
    state.pendingLabelDrag = null;
    const el = svg.querySelector(`[data-frame-id="${CSS.escape(pl.frameId)}"]`);
    if (el) onSvgMouseDown({ target: el, button: 0, detail: 1, clientX: pl.clientX, clientY: pl.clientY,
      shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, preventDefault() {} });
  }
  const bd = _blockedDrag;
  if (bd && Math.hypot(e.clientX - bd.x, e.clientY - bd.y) >= DRAG_THRESHOLD_PX) { _blockedDrag = null; bd.say(); }
  if (!state.drag) return;
  if (state.drag.active && e.isTrusted && !e.buttons) {      // let go where the page did not hear it (another window, a system message): it hangs where it was last
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: e.clientX, clientY: e.clientY }));
    return;
  }
  const pt = getSvgPoint(e);
  // A press only becomes a drag after a few pixels: a click with a slight
  // wobble must not move the frame, run the solver or add an undo step.
  if (!state.drag.active) {
    if (Math.hypot(pt.x - state.drag.startSvgX, pt.y - state.drag.startSvgY) < DRAG_THRESHOLD_PX) return;
    rememberRules();                                       // which rules are met: they hold during the whole drag
    state.drag.active = true;
    // Where everything was — the solver may also move frames that are not
    // dragged (Esc puts all of them back, see cancelFrameDrag).
    state.drag.allStart = state.frames.map(fr => ({ id: fr.id, x: fr.x, y: fr.y }));
    document.getElementById('svg-wrapper')?.classList.add('is-dragging');
  }
  const s  = state.view.pxPerCm * state.view.zoom;
  const f  = getFrame(state.drag.frameId);
  if (!f) return;
  const rawX = state.drag.startFrameX + (pt.x - state.drag.startSvgX) / s;
  const rawY = state.drag.startFrameY + (pt.y - state.drag.startSvgY) / s;
  if (window.WandRoomUI) WandRoomUI.dragAt(pt, f);                  // over a neighbour wall: letting go hangs it there

  // Snap guard: skip all snapping when globally disabled or while Alt is
  // held (one modifier suspends every snap: frames, guides, staircase, spacing)
  const snapOn = isSnapEnabled() && !e.altKey;
  let finalX, finalY;
  if (snapOn) {
    const snapped = computeSnap(rawX, rawY, f);
    state.snapGuides = { x: snapped.guideX, y: snapped.guideY };
    finalX = snapped.x;
    finalY = snapped.y;
  } else {
    state.snapGuides = { x: null, y: null };
    state._activeGuideSnap = null;
    if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
    finalX = rawX;
    finalY = rawY;
  }

  // Guide snapping (on top of existing frame-to-frame snapping)
  if (snapOn && window.findNearestGuideSnap) {
    const guideSnap = findNearestGuideSnap(f, finalX, finalY);
    if (guideSnap.snapX) {
      finalX = guideSnap.snapX.newX;
      state.snapGuides.x = guideSnap.snapX.guide.position;
    }
    if (guideSnap.snapY) {
      finalY = guideSnap.snapY.newY;
      state.snapGuides.y = guideSnap.snapY.guide.position;
    }
    // Store active guide snap for rendering highlight
    state._activeGuideSnap = (guideSnap.snapX || guideSnap.snapY)
      ? { snapX: guideSnap.snapX, snapY: guideSnap.snapY } : null;
    // Show/hide snap tooltip
    if (guideSnap.snapX || guideSnap.snapY) {
      showGuideSnapTooltip(guideSnap, e.clientX, e.clientY);
    } else {
      hideGuideSnapTooltip();
    }
  }

  // Staircase slope snap (frame center → staircase line)
  if (snapOn && isStaircaseWall()) {
    const centerX = finalX + f.width / 2;
    if (isXWithinStaircaseSegment(centerX)) {
      const lineY = getStaircaseYAtX(centerX);
      const currentCenterY = finalY + f.height / 2;
      const thresh = snapToleranceCm();
      if (Math.abs(currentCenterY - lineY) < thresh) {
        finalY = lineY - f.height / 2;
        state.snapGuides.y = lineY;
      }
    }
  }

  // Staircase SAFETY LINE snap (frame critical corner → safety line)
  if (snapOn && isStaircaseWall()) {
    const safetySnap = findNearestStaircaseSafetySnap(f, finalX, finalY);
    if (safetySnap && safetySnap.snapped) {
      finalY = safetySnap.newY;
      state.snapGuides.y = safetySnap.safetyY;
    }
  }

  // Smart spacing snap (after guide snap, before committing position)
  let smartSnapX = finalX, smartSnapY = finalY;
  if (isSmartSpacingEnabled() && window.findSmartSpacingSuggestionsForBox && !e.altKey) {
    ensureSmartSpacingState();
    if (state.smartSpacing.active) {
      const excludeIds = new Set([state.drag.frameId, ...state.drag.others.map(o => o.id)]);
      // Build moving bounding box (single frame or group)
      let movingBox;
      if (state.drag.others.length > 0) {
        // Multi-select: compute group bounds at proposed position
        const dx = finalX - state.drag.startFrameX, dy = finalY - state.drag.startFrameY;
        const allDragged = [f, ...state.drag.others.map(o => getFrame(o.id)).filter(Boolean)];
        const proposedFrames = allDragged.map(df => ({
          x: df.id === f.id ? finalX : (state.drag.others.find(o => o.id === df.id)?.startX ?? df.x) + dx,
          y: df.id === f.id ? finalY : (state.drag.others.find(o => o.id === df.id)?.startY ?? df.y) + dy,
          width: df.width, height: df.height, id: df.id,
        }));
        movingBox = getSelectionBounds(proposedFrames);
      } else {
        movingBox = {
          id: f.id, left: finalX, top: finalY,
          right: finalX + f.width, bottom: finalY + f.height,
          width: f.width, height: f.height,
          centerX: finalX + f.width / 2, centerY: finalY + f.height / 2,
        };
      }

      const result = findSmartSpacingSuggestionsForBox(movingBox, excludeIds);
      if (WandMagnet.on()) {
        // An edge that pulls and a distance that pulls elsewhere: the one nearer to the finger (magnet.js)
        const g = state.snapGuides;
        if (result.bestH && g.x !== null) {
          const c = WandMagnet.choose(rawX, finalX, finalX + result.bestH.snapX - movingBox.left);
          if (c === 'line') result.bestH = null; else if (c === 'gap') g.x = null;
        }
        if (result.bestV && g.y !== null) {
          const c = WandMagnet.choose(rawY, finalY, finalY + result.bestV.snapY - movingBox.top);
          if (c === 'line') result.bestV = null; else if (c === 'gap') g.y = null;
        }
      }
      const snap = applySmartSpacingSnap(finalX, finalY, result.bestH, result.bestV, f.width, f.height);

      // For multi-select, adjust the primary frame; delta applies to all
      if (result.bestH || result.bestV) {
        // Compute the delta from the bounding box snap to primary frame offset
        if (state.drag.others.length > 0) {
          const groupOffsetX = finalX - movingBox.left;
          const groupOffsetY = finalY - movingBox.top;
          smartSnapX = (snap.snappedH ? snap.x - movingBox.left + finalX : finalX);
          // Recalc: snap.x is the left of the bounding box, offset to primary frame
          if (snap.snappedH) smartSnapX = snap.x + groupOffsetX;
          if (snap.snappedV) smartSnapY = snap.y + groupOffsetY;
        } else {
          smartSnapX = snap.x;
          smartSnapY = snap.y;
        }
        state.smartSpacing.currentSuggestions = [];
        if (snap.snappedH) state.smartSpacing.currentSuggestions.push(snap.snappedH);
        if (snap.snappedV) state.smartSpacing.currentSuggestions.push(snap.snappedV);
        state.smartSpacing.activeSnap = { snappedH: snap.snappedH, snappedV: snap.snappedV };
      } else {
        state.smartSpacing.currentSuggestions = [];
        state.smartSpacing.activeSnap = null;
      }
    }
  }

  // A picture ledge has the last word on the height: standing means standing (ledge.js).
  if (snapOn && window.WandLedge) {
    const ledgeY = WandLedge.snapY(f, smartSnapX, rawY, snapToleranceCm());
    if (ledgeY != null) {
      smartSnapY = ledgeY;
      state.snapGuides.y = ledgeY + f.height;
      const sp = state.smartSpacing;
      if (sp && sp.activeSnap && sp.activeSnap.snappedV) {
        sp.currentSuggestions = sp.activeSnap.snappedH ? [sp.activeSnap.snappedH] : [];
        sp.activeSnap = sp.activeSnap.snappedH ? { snappedH: sp.activeSnap.snappedH, snappedV: null } : null;
      }
    }
  }

  const wantX = smartSnapX, wantY = smartSnapY;
  // Several pictures are one block: it stops as a whole when its first picture reaches the wall's edge.
  // Up and down only by those that go up and down with it: one fixed to the line of a staircase stays, however near it is to the ceiling.
  const byLine = state.drag.byLine || (state.drag.byLine = (d => { const at = new Map([[d.frameId, { x: d.startFrameX, y: d.startFrameY }], ...d.others.map(o => [o.id, { x: o.startX, y: o.startY }])]); return _byTheLine([...at.keys()], [d.frameId, ...d.others.filter(o => !o.distanceCoMove).map(o => o.id)], id => at.get(id)); })(state.drag));
  const block = (x, y, all = state.drag.others) => {
    for (const o of all) {
      const q = getFrame(o.id), d = state.drag;
      if (!q) continue;
      x = Math.max(d.startFrameX + Math.min(0, -o.startX), Math.min(d.startFrameX + Math.max(0, state.wall.width  - q.width  - o.startX), x));
      if (!byLine.has(o.id)) y = Math.max(d.startFrameY + Math.min(0, -o.startY), Math.min(d.startFrameY + Math.max(0, state.wall.height - q.height - o.startY), y));
    }
    return [x, y];
  };
  const onWall = (x, y) => [Math.max(0, Math.min(state.wall.width - f.width, x)), Math.max(0, Math.min(state.wall.height - f.height, y))];
  state.drag.wish = onWall(...block(smartSnapX, smartSnapY, state.drag.others.filter(o => !o.distanceCoMove)));      // without those a fixed distance brings along (_dragHeld)
  [smartSnapX, smartSnapY] = block(smartSnapX, smartSnapY);
  [f.x, f.y] = onWall(smartSnapX, smartSnapY);
  if (state.drag.others.length) WandMagnet.settle(f.x - wantX, f.y - wantY, true);      // stopped at the edge before the line it clicked onto: no line, no distance, in the Galerie too
  _rubberBand(smartSnapX - f.x, smartSnapY - f.y);
  // Beside a window or a door it clicks onto the edge of the margin, from as far as any line catches; deeper in it follows
  // the finger, without a line: no place is offered that is taken back when it is let go.
  const [freeX, freeY] = onWall(...block(rawX, rawY));
  const aside = snapOn && WandMagnet.offMargin([f, ...state.drag.others.map(o => { const q = getFrame(o.id); return q && { id: q.id, x: o.startX + f.x - state.drag.startFrameX, y: o.startY + f.y - state.drag.startFrameY, width: q.width, height: q.height }; }).filter(Boolean)], f.x - freeX, f.y - freeY);
  if (aside) {
    f.x += aside.dx; f.y += aside.dy;
    WandMagnet.settle(aside.offX, aside.offY);
    if (aside.guideX !== null) state.snapGuides.x = aside.guideX;
    if (aside.guideY !== null) state.snapGuides.y = aside.guideY;
  }

  // Staircase line lock: if the primary frame is locked, force Y to safety line
  if (f.staircaseLineLocked && isStaircaseWall()) {
    enforceStaircaseLineLock(f);
  }
  // Under a sloped ceiling (wall-shape.js) it snaps to the gap and slides along the slope
  // On the wall with both ceilings: where it was measured otherwise, the picture would click on above the real one (SW-2).
  const lowest = window.WandShape && WandShape.slope(state.wall) ? WandShape.both() : state.wall;
  if (window.WandShape) WandShape.askOn(lowest, () => WandShape.snap(f));

  // Move all other selected/cluster frames
  const primaryDragIds = [state.drag.frameId, ...state.drag.others.filter(o => !o.distanceCoMove).map(o => o.id)];
  // Several chosen slide along the slope together, as low as the one that needs it most: each for itself they were torn apart.
  if (primaryDragIds.length > 1 && window.WandShape && WandShape.slope(state.wall) && !isStaircaseWall()) {
    const to = state.drag.others.filter(o => !o.distanceCoMove).map(o => ({ o, q: getFrame(o.id) })).filter(({ q }) => q && !q.locked).map(({ o, q }) => ({ o, q: { ...q, x: Math.max(0, Math.min(state.wall.width - q.width, o.startX + f.x - state.drag.startFrameX)), y: o.startY + f.y - state.drag.startFrameY } }));
    const down = Math.max(0, ...to.map(({ q }) => WandShape.needY(q, lowest) - q.y)), room = Math.min(...[f, ...to.map(({ q }) => q)].map(q => state.wall.height - q.height - q.y));
    f.y += Math.max(0, Math.min(down, room));
  }
  const dx = f.x - state.drag.startFrameX, dy = f.y - state.drag.startFrameY;
  // Compute axis-aware co-movement for distance cluster frames
  const coMoveMap = computeDistanceClusterCoMovement(primaryDragIds, dx, dy);
  for (const other of state.drag.others) {
    const of2 = getFrame(other.id);
    if (!of2) continue;
    if (other.distanceCoMove) {
      // Abstands-Verbund frame: moves with the block (full delta)
      const cm = coMoveMap[other.id];
      of2.x = Math.max(0, Math.min(state.wall.width  - of2.width,  other.startX + (cm ? cm.dx : 0)));
      of2.y = Math.max(0, Math.min(state.wall.height - of2.height, other.startY + (cm ? cm.dy : 0)));
    } else {
      // Directly selected frame: full delta
      of2.x = Math.max(0, Math.min(state.wall.width  - of2.width,  other.startX + dx));
      of2.y = Math.max(0, Math.min(state.wall.height - of2.height, other.startY + dy));
    }
    // Also enforce staircase lock on co-moved frames
    if (of2.staircaseLineLocked && isStaircaseWall()) {
      enforceStaircaseLineLock(of2);
    }
    if (window.WandShape && (other.distanceCoMove || of2.y < WandShape.needY(of2, lowest) - 0.01)) WandShape.askOn(lowest, () => WandShape.snap(of2));      // a chosen one keeps its place beside the others
  }
  const allMoved = [state.drag.frameId, ...state.drag.others.map(o => o.id)], hung = new Map([[state.drag.frameId, { x: state.drag.startFrameX, y: state.drag.startFrameY }], ...state.drag.others.map(o => [o.id, { x: o.startX, y: o.startY }])]);
  _withTheFixed(allMoved, primaryDragIds, id => hung.get(id));
  state.drag.requestedX = f.x; state.drag.requestedY = f.y;   // before the solver may pull it back
  applyAndCommit(allMoved);
  WandMagnet.settle(f.x - state.drag.requestedX, f.y - state.drag.requestedY);
  if (snapOn) { WandMagnet.keepTrue(allMoved.map(getFrame).filter(Boolean)); _snapSignal(); }
  render(); updateFrameEditor(); updateDrillTable(); updateViolations();
  updateConstraintList(); renderSelectionActionBar();
});

document.addEventListener('mouseup', () => {
  const groupTap = _groupTapId; _groupTapId = null;         // read once: the early returns below must not leave it for a later press
  state.pendingLabelDrag = _blockedDrag = _seamPress = null;
  // Zone drag end
  if (window.onZoneMouseUp && onZoneMouseUp()) return;
  // Guide drag end
  if (window.onGuideMouseUp && onGuideMouseUp()) return;

  const wrapper = document.getElementById('svg-wrapper');
  if (state.drag && window.WandRoomUI && WandRoomUI.dropAcross()) return;       // the picture went to the neighbour wall

  if (state.marquee) {
    const { x1, y1, x2, y2, additive, subtractive, didDrag } = state.marquee;

    if (!didDrag) {
      // Click on empty canvas without dragging: clear selection
      if (!additive && !subtractive) selectFrame(null);
    } else {
      // Marquee selection with area
      const minX = Math.min(x1,x2), maxX = Math.max(x1,x2);
      const minY = Math.min(y1,y2), maxY = Math.max(y1,y2);
      const hitFrames = [];
      for (const f of state.frames) {
        const fe = frameEdges(f);
        if (fe.right > minX && fe.left < maxX && fe.bottom > minY && fe.top < maxY) {
          hitFrames.push(f);
        }
      }

      if (subtractive) {
        // Alt/Option: remove from selection
        for (const f of hitFrames) state.selectedFrameIds.delete(f.id);
        if (state.selectedFrameId && !state.selectedFrameIds.has(state.selectedFrameId)) {
          state.selectedFrameId = state.selectedFrameIds.size > 0
            ? [...state.selectedFrameIds][state.selectedFrameIds.size - 1] : null;
        }
      } else if (additive) {
        // Shift: add to selection
        for (const f of hitFrames) state.selectedFrameIds.add(f.id);
        if (state.selectedFrameIds.size > 0)
          state.selectedFrameId = [...state.selectedFrameIds][state.selectedFrameIds.size - 1];
      } else {
        // No modifier: replace selection
        state.selectedFrameIds.clear();
        for (const f of hitFrames) state.selectedFrameIds.add(f.id);
        if (state.selectedFrameIds.size > 0)
          state.selectedFrameId = [...state.selectedFrameIds][state.selectedFrameIds.size - 1];
        else state.selectedFrameId = null;
      }
    }

    state.marquee = null;
    if (wrapper) wrapper.classList.remove('is-marquee');
    updateFrameList(); updateFrameEditor(); renderSelectionActionBar();
    renderSelectionAlignPanel(); render();
    return;
  }
  if (state.drag && !state.drag.active) {
    // A click (press without reaching the drag threshold): nothing moved.
    state.drag = null;
  }
  // Zuhause: a tap on a picture of a group chooses that picture, so the card shows what its buttons change.
  // The group stays as the soft outline around it; a drag (above: state.drag still set) moved the whole group.
  if (groupTap && !state.drag && getFrame(groupTap) && getGroupForFrame(groupTap)) selectFrameInsideGroup(groupTap);
  if (wrapper) wrapper.classList.remove('is-dragging');
  if (state.drag) {
    const allMoved = [state.drag.frameId, ...state.drag.others.map(o => o.id)];
    const over = state.drag._over, overId = state.drag.frameId;           // H9: the give at the wall's edge springs back after the drawing
    if (window.WandInsight && state.drag.active) WandInsight.note('moved', state.drag.frameId);
    const { edge, high, line } = state.drag;                                          // where the hand was last: at the place it was held at nobody is held any more
    applyAndCommit(allMoved);
    const lead = getFrame(state.drag.frameId), from = lead && [lead.x, lead.y];
    const stopped = _dragHeld(state.drag, edge, high, line);
    const told = settleDrop(allMoved, state.drag.allStart), held = stopped && stopped.after(), slid = !!lead && Math.hypot(lead.x - from[0], lead.y - from[1]) > 0.05, lower = _lowerThere(state.drag);
    state.drag = null;
    rememberRules();
    state.snapGuides = { x: null, y: null };
    state._activeGuideSnap = null;
    if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
    // Smart spacing: clear visual hints, show fix action if snapped
    const hadSmartSnap = !slid && (state.smartSpacing?.activeSnap?.snappedH || state.smartSpacing?.activeSnap?.snappedV);      // slid off a window: that distance is gone
    if (window.clearSmartSpacingSuggestions) clearSmartSpacingSuggestions();
    saveToHistory();
    render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
    updateDrillTable(); updateViolations(); renderSelectionActionBar();
    if (over && window.WandFeel) { const g = svg.querySelector(`[data-frame-id="${CSS.escape(overId)}"]`); if (g) WandFeel.fly(g, over.x, over.y, _isHeavy(getFrame(overId))); if (window.WandGlow) WandGlow.fly(overId, over.x, over.y, _isHeavy(getFrame(overId))); }
    if (slid) bringIntoView(allMoved.map(getFrame).filter(Boolean));
    // Where it lies now comes first, then the rule that held it, with the way out.
    const rules = [...(held ? held.rules : []), ...(settleDrop.back ? settleDrop.back.rules : [])];
    if (held || told || lower) sayHeld({ rules: [...new Set(rules)], text: [told, held && held.text, lower].filter(Boolean).join(' ') });
    // Show "Abstand fixieren" after render if we had a smart snap
    if (hadSmartSnap && window.showSmartSpacingFixAction) {
      const snap = state.smartSpacing?.activeSnap;
      if (snap) showSmartSpacingFixAction(snap.snappedH || snap.snappedV);
    }
  }
  if (state.isPanning) {
    state.isPanning = false;
    state.panStart = null;
    if (wrapper) wrapper.classList.remove('is-panning');
    if (window.WandGlow) WandGlow.viewRests();
  }
});

// ---------------------------------------------------------------------------
// CAMERA — zoom and pan
// ---------------------------------------------------------------------------
// Only the camera ever animates (zoom buttons, Fit). Frames, zones and
// their numbers are never eased: what is drawn is always where it is.

const ZOOM_MIN = 0.2, ZOOM_MAX = 10;
let _cameraAnim = null;

function cancelCameraAnimation() {
  if (!_cameraAnim) return;
  cancelAnimationFrame(_cameraAnim.raf);
  const end = _cameraAnim.end;
  _cameraAnim = null;
  if (window.WandGlow) WandGlow.viewMoves(WandGlow.REST_MS);      // stopped on its way: soft again when nothing takes over
  return end;
}

function _cameraAnimationEnabled() {
  if (state.ui && state.ui.cameraAnimation === false) return false;   // tests, see test-hooks.js
  return !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/** Zoom by `factor`, keeping the wall point under (svgX, svgY) in place. */
function zoomAtPoint(svgX, svgY, factor) {
  const wp = toWall(svgX, svgY);
  state.view.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, state.view.zoom * factor));
  const np = toSvg(wp.x, wp.y);
  state.view.panX += svgX - np.x;
  state.view.panY += svgY - np.y;
  state.view.userAdjusted = true;
}

let _viewRenderQueued = false;
/** Several wheel events per frame → one render. The view state is already current. */
function requestViewRender() {
  if (window.WandGlow) WandGlow.viewMoves(WandGlow.REST_MS);
  if (_viewRenderQueued) return;
  _viewRenderQueued = true;
  requestAnimationFrame(() => { _viewRenderQueued = false; render(); renderFloatingControls(); });
}

/**
 * Glide the camera to a target view { pxPerCm, zoom, panX, panY } (~0.22 s,
 * ease-out, no overshoot). The scale is interpolated geometrically and the
 * wall point at the viewport centre linearly, so a zoom around the centre
 * stays anchored during the glide. Any input cancels it (see below).
 */
function animateViewTo(target) {
  cancelCameraAnimation();
  const done = () => { Object.assign(state.view, target); if (window.WandGlow) WandGlow.viewRests(false); render(); renderFloatingControls(); };
  if (!_cameraAnimationEnabled()) { done(); return; }
  const wrapper = document.getElementById('svg-wrapper');
  const W = wrapper.clientWidth, H = wrapper.clientHeight;
  const from = { ...state.view };
  const s0 = from.pxPerCm * from.zoom, s1 = target.pxPerCm * target.zoom;
  const c0 = { x: (W / 2 - from.panX) / s0, y: (H / 2 - from.panY) / s0 };
  const c1 = { x: (W / 2 - target.panX) / s1, y: (H / 2 - target.panY) / s1 };
  const t0 = performance.now(), DUR = 220;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / DUR);
    if (t >= 1) { _cameraAnim = null; done(); return; }
    const k = 1 - Math.pow(1 - t, 3);
    const sc = s0 * Math.pow(s1 / s0, k);
    state.view.zoom = sc / state.view.pxPerCm;
    state.view.panX = W / 2 - (c0.x + (c1.x - c0.x) * k) * sc;
    state.view.panY = H / 2 - (c0.y + (c1.y - c0.y) * k) * sc;
    if (window.WandGlow) WandGlow.viewMoves();
    render();
    _cameraAnim.raf = requestAnimationFrame(step);
  };
  _cameraAnim = { end: target, raf: requestAnimationFrame(step) };
}

/**
 * Pictures that are out of sight in an enlarged view (slid off a window, hung on another wall by a button): the view comes after
 * them, at the same zoom, no farther than needed. A half of them in sight is enough; `whole`: all of them, clear of header and sheet.
 */
function bringIntoView(frames, whole = false) {
  const v = state.view, full = window.WandFull && WandFull.on(), wrapper = document.getElementById('svg-wrapper'), W = wrapper.clientWidth, H = wrapper.clientHeight;
  if (!frames.length || !W || v.userAdjusted === false || (window.WandFocus && WandFocus.on)) return;      // "Ganz" shows all, "Fokus" follows by itself
  const k = v.pxPerCm * v.zoom, box = (window.WandRoomUI && WandRoomUI.fitBox()) || state.wall, r = full ? WandFull.room(box.height * k) : { left: 16, top: 16, right: W - 16, bottom: H - 16 };
  const x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y));
  const w = (Math.max(...frames.map(f => f.x + f.width)) - x) * k, h = (Math.max(...frames.map(f => f.y + f.height)) - y) * k, at = toSvg(x, y);
  const seen = (p, size, from, to) => Math.min(to, p + size) - Math.max(from, p) >= Math.min(size, to - from) * (whole ? 1 : 0.5) - (whole ? 0.5 : 0);
  if (seen(at.x, w, r.left, r.right) && seen(at.y, h, r.top, r.bottom)) return;
  const inside = (p, size, from, to) => (size <= to - from ? Math.max(from, Math.min(to - size, p)) : (from + to - size) / 2) - p;
  const to = { ...v, panX: v.panX + inside(at.x, w, r.left, r.right), panY: v.panY + inside(at.y, h, r.top, r.bottom), userAdjusted: true };
  if (!full) { animateViewTo(to); return; }
  const held = _wfSame(WandFull._held, v);
  WandFull.glideTo(to);
  if (held) WandFull._held = { ...to };                              // still the finger's view (WandFull.settle)
}

/** Zoom step from a button / shortcut: around the centre of the view. */
function zoomByAtCenter(factor) {
  const pending = cancelCameraAnimation();
  if (pending) Object.assign(state.view, pending);   // a second click continues from the target
  const wrapper = document.getElementById('svg-wrapper');
  const cx = wrapper.clientWidth / 2, cy = wrapper.clientHeight / 2;
  const before = { ...state.view };
  zoomAtPoint(cx, cy, factor);
  const target = { pxPerCm: state.view.pxPerCm, zoom: state.view.zoom, panX: state.view.panX, panY: state.view.panY,
                   userAdjusted: true };
  Object.assign(state.view, before);
  animateViewTo(target);
}

/** View that fits the wall into the canvas (what fitView applies). */
function computeFitView() {
  // Zuhause and Gratis on a phone: the wall has the whole screen (home-full.js).
  const all = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
  if (window.WandFull && WandFull.on()) return WandFull.fit(all);
  const wrapper = document.getElementById('svg-wrapper');
  const W = wrapper.clientWidth, H = wrapper.clientHeight;
  // On a phone the wall needs the width; below it stays room for its size label.
  const small = W < 480, padX = small ? 14 : 60, padY = small ? 32 : 60;
  // Zuhause and Gratis on a wide screen (P1): the toolbar under the wall (44 px on touch) never covers the wall.
  const pad = !small && window.WandHome && WandHome.on() ? (window.matchMedia && matchMedia('(pointer: coarse)').matches ? 72 : 56) : 0;
  const edge = { left: padX, right: padX, top: padY, bottom: padY + pad };
  const roomW = W - edge.left - edge.right, roomH = H - edge.top - edge.bottom;
  // With walls joined at corners and "Ganzer Raum": all of them (room-ui.js); cm relative to the open wall.
  const box = all;
  let s = Math.min(roomW / box.width, roomH / box.height);
  // Wrapper narrower/shorter than the padding (hidden or tiny pane) would
  // give a negative scale → negative <rect> sizes. Keep a positive scale.
  if (!(s > 0)) s = state.view.pxPerCm > 0 ? state.view.pxPerCm : 0.1;
  // userAdjusted: false → the view still "is the fit" and follows the canvas
  // when it changes size (see the ResizeObserver in ui-panels.js).
  return { pxPerCm: s, zoom: 1, panX: edge.left + (roomW - box.width * s) / 2 - box.x * s, panY: edge.top + (roomH - box.height * s) / 2 - box.y * s,
           userAdjusted: false };
}

// Mouse wheel vs trackpad. A wheel notch arrives as a line delta or as a
// multiple of 120 in wheelDeltaY with no sideways part; everything else is a
// trackpad (small, fractional, two-axis deltas). One gesture keeps its kind:
// a trackpad swipe that happens to hit a multiple of 120 must not zoom.
let _wheelKind = null, _wheelAt = 0;
function _classifyWheel(e) {
  const now = performance.now();
  const sameGesture = now - _wheelAt < 200;
  _wheelAt = now;
  if (sameGesture && _wheelKind) return _wheelKind;
  const wd = e.wheelDeltaY;
  const mouse = e.deltaMode === 1
    || (e.deltaX === 0 && wd !== undefined && wd !== 0 && Math.abs(wd) % 120 === 0);
  _wheelKind = mouse ? 'mouse' : 'trackpad';
  return _wheelKind;
}

document.getElementById('svg-wrapper').addEventListener('wheel', (e) => {
  e.preventDefault();
  cancelCameraAnimation();
  const pt = getSvgPoint(e);
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? svg.clientHeight : 1;
  const dx = e.deltaX * unit, dy = e.deltaY * unit;
  if (e.ctrlKey || e.metaKey) {
    // Pinch on a trackpad (the browser reports it as ctrl + wheel) or
    // Ctrl/Cmd + wheel: continuous zoom around the pointer.
    zoomAtPoint(pt.x, pt.y, Math.exp(-Math.max(-50, Math.min(50, dy)) * 0.01));
  } else if (_classifyWheel(e) === 'mouse') {
    // Mouse wheel: one step per notch, as before.
    if (dy !== 0) {
      const base = (state.ui && state.ui.fastZoom) ? 1.25 : 1.1;
      zoomAtPoint(pt.x, pt.y, dy < 0 ? base : 1 / base);
    }
  } else {
    // Two-finger scroll on a trackpad pans (the OS adds the momentum).
    state.view.panX -= dx;
    state.view.panY -= dy;
    state.view.userAdjusted = true;
  }
  requestViewRender();
}, { passive: false });

// Any direct input takes the camera over from a running glide.
document.getElementById('svg-wrapper').addEventListener('mousedown', () => { cancelCameraAnimation(); }, true);

// Zoom +/−/Fit live in the floating bar only (renderFloatingControls).

function fitView() {
  cancelCameraAnimation();
  Object.assign(state.view, computeFitView());
  render(); renderFloatingControls();
}

/** Fit from a button: glide there instead of jumping. */
function fitViewAnimated() { animateViewTo(computeFitView()); }

// ---------------------------------------------------------------------------
// FRAME TYPE UI
// ---------------------------------------------------------------------------

let editingTypeId = null; // null = creating new

function updateFrameTypeList() {
  const list = document.getElementById('frame-type-list');
  if (!list) return;
  if (!window.WandFrameTypes) {
    // Fallback: legacy flat list before frame-types.js is loaded
    if (state.frameTypes.length === 0) {
      list.innerHTML = '<span class="text-muted">Keine Typen definiert</span>';
      return;
    }
    list.innerHTML = state.frameTypes.map(t => `
      <div class="type-item ${t.id === editingTypeId ? 'selected' : ''}" onclick="openTypeEditor(${jsArg(t.id)})">
        <div class="type-item-name">${escHtml(t.name)}</div>
        <div class="type-item-dims">${WandUnits.formatDimensions(t.shortSide, t.longSide)}</div>
      </div>
    `).join('');
    return;
  }

  const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
  const renderItem = (t) => {
    const dims = WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide);
    const icon = WandFrameTypes.shapeIconSvg(t.shape || 'rectangle', 12);
    const editable = t.source !== 'system';
    const onClick = editable
      ? `openTypeEditor(${jsArg(t.id)})`
      : `openSystemTypePreview(${jsArg(t.id)})`;
    return `
      <div class="type-item ${t.id === editingTypeId ? 'selected' : ''}" data-ft-id="${escHtml(t.id)}" data-ft-source="${t.source}" onclick="${onClick}">
        <div class="type-item-icon">${icon}</div>
        <div class="type-item-name">${escHtml(t.name)}</div>
        <div class="type-item-dims">${dims}</div>
        <div class="type-item-actions">
          <button class="btn btn-tiny" title="In Projekt kopieren" onclick="event.stopPropagation();copyFrameTypeToProject(${jsArg(t.id)})">⊕</button>
          ${t.source === 'project' ? `<button class="btn btn-tiny" title="In Meine Library speichern" onclick="event.stopPropagation();saveFrameTypeToUserLibrary(${jsArg(t.id)})">${WandIcons.svg('star', 14)}</button>` : ''}
        </div>
      </div>`;
  };

  const renderGroup = (heading, arr, badgeColor) => {
    if (!arr || arr.length === 0) return '';
    return `
      <div class="type-group">
        <div class="type-group-header" style="display:flex;align-items:center;gap:6px;padding:6px 0;font-size:11px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:0.04em">
          <span class="type-source-badge" style="background:${badgeColor};color:white;padding:2px 6px;border-radius:3px;font-size:11px;letter-spacing:0.02em">${heading}</span>
          <span style="color:#999">(${arr.length})</span>
        </div>
        ${arr.map(renderItem).join('')}
      </div>`;
  };

  let html = '';
  html += renderGroup('Projekt',       grouped.project, '#4361ee');
  html += renderGroup('Meine Library', grouped.user,    '#9b5de5');
  if (!(window.WandHome && WandHome.on())) html += renderGroup('System',        grouped.system,  '#6c757d');      // there "50 × 70" is the picture and stands as a tile (job 33), here it is the outside
  if (!html) html = '<span class="text-muted">Keine Rahmentypen verfügbar</span>';
  list.innerHTML = html;
}

/** Open the type editor for a system preset in read-only preview mode. */
function openSystemTypePreview(typeId) {
  if (!window.WandFrameTypes) return;
  const ft = WandFrameTypes.findFrameType(typeId, state);
  if (!ft) return;
  alert(`System-Rahmentyp „${ft.name}"\n\n` +
    `Aussenmass: ${WandUnits.formatDimensions(ft.outerWidthCm, ft.outerHeightCm)}\n` +
    `Form: ${WandFrameTypes.formatShape(ft.shape)}\n\n` +
    `${ft.notes || ''}\n\n` +
    `Tipp: „In Projekt kopieren", um Änderungen vorzunehmen.`);
}
window.openSystemTypePreview = openSystemTypePreview;

/** Copy a frame type (any source) into the current project's frameTypes. */
function copyFrameTypeToProject(typeId) {
  if (!window.WandFrameTypes) return;
  const ft = WandFrameTypes.findFrameType(typeId, state);
  if (!ft) return;
  const copy = WandFrameTypes.duplicateFrameTypeToProject(ft, state);
  if (copy) {
    saveToHistory();
    populateTypeSelects();
    updateFrameTypeList();
  }
}
window.copyFrameTypeToProject = copyFrameTypeToProject;

/** Save a project frame type to the global user library (cross-project). */
function saveFrameTypeToUserLibrary(typeId) {
  if (!window.WandFrameTypes) return;
  const ft = state.frameTypes.find(t => t.id === typeId);
  if (!ft) return;
  WandFrameTypes.duplicateFrameTypeToUserLibrary(ft);
  // User library is global preferences — no project history mutation
  updateFrameTypeList();
  alert(`„${ft.name}" wurde in deine Library gespeichert.\nVerfügbar in allen Projekten.`);
}
window.saveFrameTypeToUserLibrary = saveFrameTypeToUserLibrary;

function renderTypeMountInputs(mounts, shortSide, longSide) {
  const container = document.getElementById('fte-mounts');
  const list = (mounts && mounts.length > 0)
    ? mounts
    : [{ fromTop: 10, fromLeft: (shortSide || 50) / 2 }];
  // In the unit of the project, like every other figure of this form: they were cm in a project in inches, without a word (MZ-1).
  const unit = WandUnits.isImperial() ? ` ${WandUnits.unitLabelParen()}` : '';
  let html = '';
  for (let i = 0; i < list.length; i++) {
    html += `<div class="mount-row">
      <label>${i+1}.</label>
      <div class="mount-field">
        <span class="mount-field-label">Oben${unit}</span>
        <input type="number" data-tmount-idx="${i}" data-tmount-field="fromTop" step="0.1" min="0" max="500">
      </div>
      <div class="mount-field">
        <span class="mount-field-label">Links${unit}</span>
        <input type="number" data-tmount-idx="${i}" data-tmount-field="fromLeft" step="0.1" min="0" max="500">
      </div>
      ${list.length > 1 ? `<button class="mount-remove" onclick="removeTypeMount(${i})" title="Entfernen">×</button>` : '<span></span>'}
    </div>`;
  }
  if (list.length < MAX_MOUNTS) {
    html += `<button class="mount-add-btn" onclick="addTypeMount()">+ Halterung hinzufügen</button>`;
  }
  container.innerHTML = html;
  for (const el of container.querySelectorAll('input[data-tmount-idx]')) {
    const v = list[el.dataset.tmountIdx][el.dataset.tmountField];
    if (!Number.isFinite(v)) WandUnits.setInputValue(el, null); else if (WandUnits.isImperial()) WandUnits.setInputValue(el, v); else el.value = v;
  }
}

/** A figure of the type editor in cm: untouched it is the exact value behind the rounded one. NaN when it is empty or no figure. */
const _typeCm = el => (el._wandShown && el.value === el._wandShown.text ? el._wandShown.cm : WandUnits.getInputValue(el));
/** The free drill points as they stand there; NaN for one that is empty or no figure: never 0. */
function readTypeMounts() {
  const inputs = document.getElementById('fte-mounts').querySelectorAll('input[data-tmount-idx]');
  const mounts = [];
  inputs.forEach(inp => {
    const idx = parseInt(inp.dataset.tmountIdx);
    const field = inp.dataset.tmountField;
    if (!mounts[idx]) mounts[idx] = { fromTop: 10, fromLeft: 25 };
    mounts[idx][field] = _typeCm(inp);
  });
  return mounts;
}

/** A half typed drill point is not thrown away by a button beside it. */
function _typeMountUnread(but) {
  const bad = [...document.querySelectorAll('#fte-mounts input[data-tmount-idx]')].some(i => i.dataset.tmountIdx !== String(but) && WandUnits.unread(i));
  if (bad) alert(WandUnits.unreadText());
  return bad;
}

function addTypeMount() {
  if (_typeMountUnread()) return;
  const mounts = readTypeMounts();
  if (mounts.length >= MAX_MOUNTS) return;
  const short = _typeCm(document.getElementById('fte-short')) || 50;
  const long  = _typeCm(document.getElementById('fte-long')) || 70;
  mounts.push({ fromTop: mounts[0]?.fromTop || 10, fromLeft: short / 2 });
  renderTypeMountInputs(mounts, short, long);
}

function removeTypeMount(idx) {
  if (_typeMountUnread(idx)) return;
  const mounts = readTypeMounts();
  if (mounts.length <= 1) return;
  mounts.splice(idx, 1);
  const short = _typeCm(document.getElementById('fte-short')) || 50;
  const long  = _typeCm(document.getElementById('fte-long')) || 70;
  renderTypeMountInputs(mounts, short, long);
}

window.addTypeMount = addTypeMount;
window.removeTypeMount = removeTypeMount;

function _setEditorField(id, val) { const el = document.getElementById(id); if (el) el.value = val == null ? '' : val; }

const _TYPE_FIGURES = ['fte-short', 'fte-long', 'fte-img-w', 'fte-img-h', 'fte-hw-drop', 'fte-hw-inset', 'fte-hw-ldrop'];
/** The project's unit changed while the type editor is open (also by undo): what stands there stays the same length. */
function _typeEditorUnit() {
  const box = document.getElementById('frame-type-editor'), was = box.dataset.unit, now = WandUnits.getSystem();
  if (box.style.display !== 'block' || !was || was === now) return;
  const cm = el => (el._wandShown && el.value === el._wandShown.text ? el._wandShown.cm : WandUnits.parseInput(el.value, was));
  const mounts = [];
  for (const el of document.querySelectorAll('#fte-mounts input[data-tmount-idx]')) (mounts[el.dataset.tmountIdx] ||= {})[el.dataset.tmountField] = cm(el);
  for (const id of _TYPE_FIGURES) { const el = document.getElementById(id), v = cm(el); WandUnits.setInputValue(el, Number.isFinite(v) ? v : null); }
  renderTypeMountInputs(mounts);
  box.dataset.unit = now;
}
function _showTypeEditor() {
  const box = document.getElementById('frame-type-editor');
  box.style.display = 'block'; box.dataset.unit = WandUnits.getSystem();
  if (window.WandOrt && WandOrt.typeOpen) WandOrt.typeOpen();      // Zuhause: a page of the sheet
}

// ─── Aufhängung (hanging hardware, hardware.js) in the type editor ─────────
function _syncHardwareEditorRows() {
  const type = document.getElementById('fte-hw-type').value;
  const show = (cls, on) => document.querySelectorAll('.' + cls).forEach(el => { el.style.display = on ? '' : 'none'; });
  show('fte-hw-row-drop',   type === 'sawtooth' || type === 'wire' || type === 'd-ring-pair');
  show('fte-hw-row-inset',  type === 'd-ring-pair');
  show('fte-hw-row-ldrop',  type !== 'edge-only');
  show('fte-hw-row-custom', type === 'custom-points');
  show('fte-hw-row-wire',   type === 'wire');
  show('fte-hw-row-measured', type !== 'edge-only');
  const note = document.getElementById('fte-hw-note');
  const measured = document.getElementById('fte-hw-measured').checked;
  note.textContent = type === 'edge-only'
    ? 'Keine Bohrpunkte: der Plan zeigt nur Rahmenkanten (Rahmenkanten-Plan).'
    : measured ? '' : 'Nicht gemessen: Bohrpunkte werden mit ~ markiert, der Export heisst „Rahmenkanten-Plan“.';
}

function _fillHardwareEditor(ft) {
  const hw = (ft && ft.hardware) || { type: 'sawtooth', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
  _setEditorField('fte-hw-type', hw.type);
  WandUnits.setInputValue('fte-hw-drop', hw.dropCm);
  WandUnits.setInputValue('fte-hw-inset', hw.insetCm);
  WandUnits.setInputValue('fte-hw-ldrop', ft ? ft.landscapeDropCm : null);
  document.getElementById('fte-hw-measured').checked = !!hw.measured;
  document.getElementById('fte-hw-load').checked = !!hw.measuredUnderLoad;
  _syncHardwareEditorRows();
}

/** Read + validate the hardware fields. Returns {hardware, landscapeDropCm} or {error}. */
function _readHardwareEditor(outerW, outerH, mounts) {
  const num = id => { const el = document.getElementById(id); return el.value.trim() === '' ? null : _typeCm(el); };
  const hardware = WandHardware.normalize({
    type: document.getElementById('fte-hw-type').value,
    dropCm: num('fte-hw-drop'),
    insetCm: num('fte-hw-inset'),
    measured: document.getElementById('fte-hw-measured').checked,
    measuredUnderLoad: document.getElementById('fte-hw-load').checked,
  });
  if (hardware.type === 'custom-points') { hardware.dropCm = null; hardware.insetCm = null; }
  if (hardware.type !== 'd-ring-pair') hardware.insetCm = null;
  if (hardware.type !== 'wire') hardware.measuredUnderLoad = false;
  if (hardware.type === 'edge-only') { hardware.dropCm = null; hardware.measured = true; }
  const errors = WandHardware.validate(hardware, outerW, outerH);
  let landscapeDropCm = hardware.type === 'edge-only' ? null : num('fte-hw-ldrop');
  // Landscape height = the short side (portrait width).
  if (landscapeDropCm != null && !(landscapeDropCm > 0 && landscapeDropCm < outerW)) {
    errors.push(`Querformat-Abstand muss zwischen 0 und ${outerW.toFixed(1)} cm liegen.`);
  }
  if (hardware.type === 'custom-points' && mounts.some(m => !Number.isFinite(m.fromTop) || !Number.isFinite(m.fromLeft))) errors.push('Bei jeder Halterung braucht es beide Masse.');
  if (hardware.type === 'custom-points' && !mounts.length) errors.push('Mindestens einen Bohrpunkt angeben.');
  if (errors.length) return { error: errors.join('\n') };
  return { hardware, landscapeDropCm };
}

document.getElementById('fte-hw-type').addEventListener('change', _syncHardwareEditorRows);
document.getElementById('fte-hw-measured').addEventListener('change', _syncHardwareEditorRows);

function openTypeEditor(typeId) {
  editingTypeId = typeId;
  // Look across project + user library; system presets are read-only and use a separate preview path.
  const ft = (window.WandFrameTypes && WandFrameTypes.findFrameType(typeId, state)) || getFrameType(typeId);
  if (!ft) return;

  // System presets are not editable here; redirect to preview.
  if (ft.source === 'system') { editingTypeId = null; openSystemTypePreview(typeId); return; }

  _setEditorField('fte-name', ft.name);
  _setEditorField('fte-shape', ft.shape || 'rectangle');
  WandUnits.setInputValue('fte-short', ft.outerWidthCm  != null ? ft.outerWidthCm  : ft.shortSide);
  WandUnits.setInputValue('fte-long',  ft.outerHeightCm != null ? ft.outerHeightCm : ft.longSide);
  WandUnits.setInputValue('fte-img-w', ft.imageWidthCm);
  WandUnits.setInputValue('fte-img-h', ft.imageHeightCm);
  _setEditorField('fte-notes',  ft.notes || '');
  _setEditorField('fte-weight', ft.weightKg != null ? String(ft.weightKg).replace('.', ',') : '');
  _setEditorField('fte-source', ft.source === 'user' ? 'user' : 'project');

  // Convert legacy or new mount format
  const mounts = ft.mounts || [{ fromTop: ft.mountOffsetPortrait, fromLeft: (ft.outerWidthCm || ft.shortSide) / 2 }];
  renderTypeMountInputs(mounts, ft.outerWidthCm || ft.shortSide, ft.outerHeightCm || ft.longSide);
  _fillHardwareEditor(ft);

  // Only show delete for editable sources.
  document.getElementById('btn-type-delete').style.display = (ft.source === 'system') ? 'none' : '';
  _showTypeEditor();
  updateFrameTypeList();
}

function openNewTypeEditor() {
  editingTypeId = null;
  _setEditorField('fte-name', '');
  _setEditorField('fte-shape', 'rectangle');
  // An empty field takes 3 1/2 as well: a number field drops the space and the / while typing.
  for (const id of ['fte-short', 'fte-long', 'fte-img-w', 'fte-img-h']) WandUnits.setInputValue(id, null);
  _setEditorField('fte-notes', '');
  _setEditorField('fte-weight', '');
  _setEditorField('fte-source', 'project');
  renderTypeMountInputs([{ fromTop: 10, fromLeft: 25 }], 50, 70);
  _fillHardwareEditor(null);
  document.getElementById('btn-type-delete').style.display = 'none';
  _showTypeEditor();
}

function closeTypeEditor() {
  editingTypeId = null;
  document.getElementById('frame-type-editor').style.display = 'none';
  updateFrameTypeList();
  if (window.WandOrt && WandOrt.typeDone) WandOrt.typeDone();
}

document.getElementById('btn-add-type').onclick = openNewTypeEditor;

document.getElementById('btn-type-cancel').onclick = closeTypeEditor;

document.getElementById('btn-type-save').onclick = () => {
  // A figure that is none used to count as "not given", at a hanger as 0. Not in a row this kind of hanger does not show.
  if ([...document.querySelectorAll('#frame-type-editor input')].some(i => i.offsetParent && WandUnits.unread(i))) { alert(WandUnits.unreadText()); return; }
  const name      = document.getElementById('fte-name').value.trim() || 'Typ';
  const shape     = (document.getElementById('fte-shape')?.value) || 'rectangle';
  const [outerW, outerH, imgW, imgH] = _TYPE_FIGURES.slice(0, 4).map(id => _typeCm(document.getElementById(id)));
  const notes     = document.getElementById('fte-notes')?.value || '';
  const target    = document.getElementById('fte-source')?.value || 'project';

  let mounts = readTypeMounts();

  if (isNaN(outerW) || isNaN(outerH) || outerW <= 0 || outerH <= 0) {
    alert('Bitte gültige Aussenmasse eingeben.'); return;
  }

  // For square / circle: enforce equal outer w/h
  if ((shape === 'square' || shape === 'circle') && Math.abs(outerW - outerH) > 0.01) {
    WandDialogs.confirm('Quadrat und Kreis brauchen gleiche Breite und Höhe.\n\nDie Höhe wird auf die Breite gesetzt.', { ok: 'Höhe angleichen' },
      () => { WandUnits.setInputValue('fte-long', outerW); document.getElementById('btn-type-save').onclick(); });
    return;
  }

  const hw = _readHardwareEditor(outerW, outerH, mounts);
  if (hw.error) { alert(hw.error); return; }
  if (hw.hardware.type !== 'custom-points') mounts = mounts.map(m => ({ fromTop: m.fromTop || 0, fromLeft: m.fromLeft || 0 }));      // the free points are not in use: worked out from the hanger (frame-types.js)

  const newFields = {
    hardware: hw.hardware,
    landscapeDropCm: hw.landscapeDropCm,
    name, shape,
    shortSide: outerW, longSide: outerH,
    outerWidthCm: outerW, outerHeightCm: outerH,
    imageWidthCm:  !isNaN(imgW) ? imgW : null,
    imageHeightCm: !isNaN(imgH) ? imgH : null,
    notes,
    weightKg: window.WandRail ? WandRail.kg(parseKgInput(document.getElementById('fte-weight')?.value)) : null,
    mounts,
    mountOffsetPortrait:  mounts[0]?.fromTop  || 0,
  };

  // Editing path
  let typed = [];                                          // the frames that have this type
  if (editingTypeId) {
    // Where is the existing type currently stored?
    const projIdx = state.frameTypes.findIndex(t => t.id === editingTypeId);
    const userMatch = window.WandFrameTypes
      ? WandFrameTypes.getUserFrameTypes().find(t => t.id === editingTypeId)
      : null;

    if (projIdx >= 0) {
      // Project type
      const merged = WandFrameTypes
        ? WandFrameTypes.normalize({ ...state.frameTypes[projIdx], ...newFields }, { source: 'project' })
        : { ...state.frameTypes[projIdx], ...newFields };
      merged.source = 'project';
      if (window.WandFrameTypes) WandFrameTypes.enforceShapeConstraints(merged);
      state.frameTypes[projIdx] = merged;
      // If user asked to MOVE this type to user library, copy + delete
      if (target === 'user' && window.WandFrameTypes) {
        const moved = WandFrameTypes.duplicateFrameTypeToUserLibrary(merged);
        // Re-point existing frames (all variants) to the new user library id.
        for (const f of WandWalls.allFrames(state)) {
          if (f.frameTypeId === editingTypeId) f.frameTypeId = moved.id;
        }
        state.frameTypes.splice(projIdx, 1);
      }
      // Update all frames using this type — in every layout variant
      typed = WandWalls.allFrames(state).filter(f => f.frameTypeId === editingTypeId || (target === 'user' && f.frameTypeId === merged.id));
    } else if (userMatch && window.WandFrameTypes) {
      WandFrameTypes.updateUserFrameType(editingTypeId, newFields);
      // Sync any frame instances (all variants) that reference this user-library type
      typed = WandWalls.allFrames(state).filter(f => f.frameTypeId === editingTypeId);
    }
  } else {
    // New frame type
    if (target === 'user' && window.WandFrameTypes) {
      WandFrameTypes.createUserFrameType(newFields);
    } else {
      const ft = createFrameType({ ...newFields, source: 'project' });
      state.frameTypes.push(ft);
    }
  }

  // Those on the wall go through the solver; a closed wall and a parked idea only get the figures, as before.
  const size = some => { for (const f of some) applyTypeToFrame(f, f.frameTypeId, f.orientation); };
  size(typed.filter(f => !state.frames.includes(f)));
  _putType(typed.filter(f => state.frames.includes(f)), size, 'Der Rahmentyp ist geändert.');
  saveToHistory();
  render();
  closeTypeEditor();
  populateTypeSelects();
  updateDrillTable();
};

document.getElementById('btn-type-delete').onclick = () => {
  if (!editingTypeId) return;
  WandDialogs.confirm('Rahmentyp löschen?\n\nZugeordnete Rahmen behalten ihre aktuellen Masse.', { ok: 'Rahmentyp löschen', danger: true }, _deleteEditingType);
};
function _deleteEditingType() {

  // Determine which library the type lives in.
  const inProject = state.frameTypes.some(t => t.id === editingTypeId);
  if (inProject) {
    for (const f of WandWalls.allFrames(state)) {
      if (f.frameTypeId === editingTypeId) f.frameTypeId = null;
    }
    state.frameTypes = state.frameTypes.filter(t => t.id !== editingTypeId);
    saveToHistory();
  } else if (window.WandFrameTypes) {
    // User library deletion — frame instances keep their copied dimensions / shape / mounts.
    WandFrameTypes.deleteUserFrameType(editingTypeId);
  }
  closeTypeEditor();
  populateTypeSelects();
  updateFrameTypeList();
}

function populateTypeSelects() {
  // Frame instance "Type" select: include project + user library + system, grouped.
  const sel = document.getElementById('fe-type');
  if (!sel) return;
  let opts = '<option value="">– Kein Typ –</option>';
  if (window.WandFrameTypes) {
    const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
    const optFor = (t) => `<option value="${escHtml(t.id)}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)})</option>`;
    if (grouped.project.length) opts += `<optgroup label="Projekt">${grouped.project.map(optFor).join('')}</optgroup>`;
    if (grouped.user.length)    opts += `<optgroup label="Meine Library">${grouped.user.map(optFor).join('')}</optgroup>`;
    if (grouped.system.length)  opts += `<optgroup label="System">${grouped.system.map(optFor).join('')}</optgroup>`;
  } else {
    opts += state.frameTypes.map(t => `<option value="${escHtml(t.id)}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.shortSide, t.longSide)})</option>`).join('');
  }
  sel.innerHTML = opts;
  const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
  if (f) sel.value = f.frameTypeId || '';
}

// ---------------------------------------------------------------------------
// FRAME UI
// ---------------------------------------------------------------------------

function selectFrame(id) {
  // Picking a frame (canvas, list, inspector) ends Sperrzonen mode.
  if (id && window.getEditMode && getEditMode() === 'zones') setEditMode('frames');
  state.selectedGroupId = null;
  state.selectedFrameId = id;
  state.selectedFrameIds = id ? new Set([id]) : new Set();
  updateFrameList();
  updateFrameEditor();
  renderSelectionActionBar();
  render();
}

/**
 * Deep-select a single frame that belongs to a group, bypassing the normal
 * group auto-promotion in onSvgMouseDown. End state mirrors selectFrame()
 * but also clears any selected guide. Triggered by:
 *   - Cmd/Ctrl + click on a grouped frame (canvas)
 *   - Double-click on a grouped frame (canvas)
 *   - Future: Inspector "Bearbeiten" affordance, etc.
 *
 * Selection changes never push to undo history (consistent with the rest of
 * the app — only data edits do).
 */
function selectFrameInsideGroup(frameId) {
  state.selectedGroupId = null;
  state.selectedFrameId = frameId || null;
  state.selectedFrameIds = frameId ? new Set([frameId]) : new Set();
  state.selectedGuideId = null;
  updateFrameList();
  updateFrameEditor();
  renderSelectionActionBar();
  if (typeof renderSelectionAlignPanel === 'function') renderSelectionAlignPanel();
  render();
}
window.selectFrameInsideGroup = selectFrameInsideGroup;

/**
 * True iff the current selection is a single frame that belongs to a group
 * but the group itself is NOT selected — i.e. the deep-select state.
 * Used to gate UX flows that need group-aware safety (delete confirm copy,
 * blocking Cmd/Ctrl+D duplicate, Escape-to-parent-group, context outline).
 */
function isDeepSelectedGroupChild() {
  if (state.selectedFrameIds.size !== 1) return false;
  if (state.selectedGroupId) return false;
  if (!state.selectedFrameId) return false;
  if (typeof getGroupForFrame !== 'function') return false;
  return !!getGroupForFrame(state.selectedFrameId);
}
window.isDeepSelectedGroupChild = isDeepSelectedGroupChild;

/** Returns { frame, group } when in deep-select state, else null. */
function getDeepSelectedGroupChildContext() {
  if (!isDeepSelectedGroupChild()) return null;
  const f = getFrame(state.selectedFrameId);
  const g = getGroupForFrame(state.selectedFrameId);
  return (f && g) ? { frame: f, group: g } : null;
}
window.getDeepSelectedGroupChildContext = getDeepSelectedGroupChildContext;

/**
 * Picks the right confirm copy for a delete operation. Returns the
 * group-aware message when the only-selected frame is a deep-selected
 * child, otherwise returns the provided default. Used by every
 * deleteSelectedFrames() entry point so keyboard, inspector button, and
 * context-menu paths all surface the same wording.
 */
function getDeleteConfirmMessageForSelection(defaultMessage) {
  const ctx = getDeepSelectedGroupChildContext();
  if (!ctx) return defaultMessage;
  const groupName = ctx.group.name || 'Gruppe';
  return `Dieser Rahmen ist Teil von "${groupName}". Rahmen trotzdem löschen? Die Gruppe bleibt bestehen.`;
}
window.getDeleteConfirmMessageForSelection = getDeleteConfirmMessageForSelection;

function toggleFrameSelection(id) {
  state.selectedGroupId = null;
  if (state.selectedFrameIds.has(id)) {
    state.selectedFrameIds.delete(id);
    const remaining = [...state.selectedFrameIds];
    state.selectedFrameId = remaining.length > 0 ? remaining[remaining.length - 1] : null;
  } else {
    state.selectedFrameIds.add(id);
    state.selectedFrameId = id;
  }
  updateFrameList();
  updateFrameEditor();
  renderSelectionActionBar();
  render();
}

function updateFrameList() {
  const list = document.getElementById('frame-list');
  list.innerHTML = state.frames.map(f => {
    const ft = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
    const orientSymbol = WandIcons.svg(f.orientation === 'landscape' ? 'landscape' : 'portrait', 12);
    return `
      <div class="frame-item ${state.selectedFrameIds.has(f.id) ? 'selected' : ''}" onclick="selectFrame(${jsArg(f.id)})">
        <div class="frame-color-dot" style="background:${escHtml(f.color)}"></div>
        <span class="frame-item-name">${escHtml(f.name)}</span>
        <div class="frame-item-meta">
          <span>${WandUnits.formatDimensions(f.width, f.height)}</span>
          <span class="orient-badge">${orientSymbol} ${ft ? escHtml(ft.name) : ''}</span>
        </div>
      </div>`;
  }).join('');

  // Show/hide empty hint
  const emptyHint = document.getElementById('frame-list-empty');
  if (emptyHint) emptyHint.style.display = state.frames.length === 0 ? '' : 'none';

  // Show/hide edit hint based on selection
  const editHint = document.getElementById('frame-edit-hint');
  if (editHint) editHint.style.display = (state.selectedFrameId || state.selectedFrameIds.size > 1) ? 'none' : '';
}

function updateFrameEditor() {
  if (window.WandHome) WandHome.update();   // which card the left column shows
  const editor = document.getElementById('frame-editor');
  const multiInfo = document.getElementById('fe-multi-info');
  const editHint = document.getElementById('frame-edit-hint');
  const multiContent = document.getElementById('fe-multi-content');
  const singleContent = document.getElementById('fe-single-content');

  // ───── Multi-selection inspector branch ─────
  if (state.selectedFrameIds.size > 1) {
    editor.style.display = 'block';
    if (multiInfo)    multiInfo.style.display    = 'none';   // legacy hint, replaced
    if (singleContent) singleContent.style.display = 'none';
    if (multiContent)  multiContent.style.display  = '';
    if (editHint) editHint.style.display = 'none';
    if (typeof renderMultiInspector === 'function') renderMultiInspector();
    return;
  }

  // ───── Single-selection / no-selection branches ─────
  if (multiInfo)    multiInfo.style.display    = 'none';
  if (multiContent) multiContent.style.display = 'none';
  if (singleContent) singleContent.style.display = '';
  const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
  if (!f) {
    editor.style.display = 'none';
    if (editHint) editHint.style.display = '';
    return;
  }
  editor.style.display = 'block';
  if (editHint) editHint.style.display = 'none';

  document.getElementById('fe-name').value   = f.name;
  _showFigure('fe-width', f);
  _showFigure('fe-height', f);
  // Aufhängung — collapsible per-frame Bohrpunkt editor (replaces the old
  // read-only display; #fe-mounts-section is now visible by default but
  // collapsed via data-default-collapsed).
  if (typeof renderMountEditor === 'function') renderMountEditor(f);

  // Inspector header: title is the selected frame's name (falls back to
  // generic "Rahmen" if the frame has no name set). Summary subline carries
  // "{w} × {h} · {orient} · {type|Kein Typ}". Together this replaces the
  // duplicated "Rahmen / Rahmen" pair from the previous layout and gives the
  // inspector a design-tool-style identifier at the top.
  const titleEl = document.getElementById('fe-title');
  if (titleEl) {
    const cleanName = (f.name || '').trim();
    titleEl.textContent = cleanName || 'Rahmen';
  }
  const summaryEl = document.getElementById('fe-summary');
  if (summaryEl) {
    const orient   = f.orientation === 'landscape' ? 'Quer' : 'Hoch';
    const ftSum    = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
    const typeName = ftSum ? ftSum.name : 'Kein Typ';
    summaryEl.textContent =
      `${WandUnits.formatLength(f.width)} × ${WandUnits.formatLength(f.height)} · ${orient} · ${typeName}`;
  }

  // Phase 2 — pills · warnings · relationship chips. All read-only displays
  // over existing helpers; no new logic.
  if (typeof _renderInspectorPillsSingle === 'function') _renderInspectorPillsSingle(f);
  if (typeof _renderSingleWarnings        === 'function') _renderSingleWarnings(f);
  if (typeof _renderRelationshipChips     === 'function') _renderRelationshipChips(f);
  if (typeof _renderDistanceRulesSingle   === 'function') _renderDistanceRulesSingle(f);

  // ── Child-in-group safety: hide "Duplizieren" because the semantics
  // (inside vs outside the group) are ambiguous in V1. Tooltip is set once
  // by applyInspectorTooltips and is irrelevant while the button is hidden.
  const _dupBtn = document.getElementById('btn-duplicate-frame');
  if (_dupBtn) {
    const _grp = (typeof getGroupForFrame === 'function') ? getGroupForFrame(f.id) : null;
    _dupBtn.style.display = _grp ? 'none' : '';
  }

  _showFigure('fe-x', f);
  _showFigure('fe-y', f);
  document.getElementById('fe-locked').checked = f.locked;
  if (typeof updateFrameWeightField === 'function') updateFrameWeightField(f);
  if (typeof updateWorkFields === 'function') updateWorkFields(f);

  populateTypeSelects();
  document.getElementById('fe-type').value = f.frameTypeId || '';

  // Orientation buttons
  document.getElementById('fe-orient-portrait').classList.toggle('active', f.orientation !== 'landscape');
  document.getElementById('fe-orient-landscape').classList.toggle('active', f.orientation === 'landscape');

  // Image area: three modes — "has image (preview + actions)" /
  // "image not yet decoded" / "no image (upload + drag-from-pool hint)".
  const wrap        = document.getElementById('fe-image-preview-wrap');
  const label       = document.getElementById('fe-image-upload-label');
  const actions     = document.getElementById('fe-image-actions');
  const emptyHint   = document.getElementById('fe-image-empty-hint');
  const previewUrl  = getFrameImageUrl(f) || f.thumbnailDataUrl;
  const setVis      = (el, on) => { if (el) el.style.display = on ? '' : 'none'; };
  if (previewUrl) {
    document.getElementById('fe-image-preview').src = previewUrl;
    setVis(wrap, true);
    setVis(actions, true);
    setVis(emptyHint, false);
    setVis(label, false);
  } else if (frameHasImage(f)) {
    // Image is bound to the frame but the Object URL isn't decoded yet.
    setVis(wrap, false);
    setVis(actions, true);     // Replace/Remove still apply — the binding is real.
    setVis(emptyHint, false);
    setVis(label, false);
  } else {
    setVis(wrap, false);
    setVis(actions, false);
    setVis(emptyHint, true);
    setVis(label, true);
  }

  // Drill info (all mount points)
  const nails = getFrameHoles(f), mounts = nails.length ? nails : getFrameMounts(f), hook = nails.length ? WandMounting.hookCm(state) : 0;
  // The card above gives the edge of the picture; this is the nail, which sits elsewhere. Say so.
  const unknown = window.WandNail ? WandNail.unknown(f) : null, high = WandShape.noHoles(f);
  // Only assumed: in the Galerie marked with "~" and said, as in its table and on its sheets; Zuhause and Gratis give no figure at all (ES-2). On a rail there is no nail to assume.
  const guess = !!unknown && !_asksForNail() && WandNail.kind(f) !== 'rail' && ['unmeasured', 'invalid'].includes(WandHardware.frameStatus(f));
  const L = cm => (guess ? '~' : '') + WandUnits.formatLength(cm), n = mounts.length, real = WandMounting.asMeasured(state).wall;
  const drillHtml = mounts.map((m, i) => {
    const x = f.x + m.x, y = f.y + m.y, cut = window.WandShape ? WandShape.ceilingY(real, x) : 0, name = n > 1 ? `Nagel ${i + 1}` : 'Nagel';
    return `<p class="nail-line"><b>${name}:</b> ${L(x)} von links, ${L(state.wall.height - y)} ab Boden</p>
      <p class="nail-more">${L(real.width - x)} von rechts${WandShape.ceilingUnsure(real, x) ? '' : cut > 0.05 ? `, ${L(y - cut)} von der Schräge` : `, ${L(y)} von der Decke`}</p>`;
  }).join('') + (hook ? `<p class="nail-more">Bilderhaken ${WandUnits.formatLength(hook)} eingerechnet.</p>` : '') + (WandMounting.widthSaid() ? `<p class="nail-more">${escHtml(WandMounting.widthSaid())}</p>` : '');
  // No hole of its own, or no wall there: a sentence instead of figures. What the size or the hanger still needs comes first in Zuhause.
  document.getElementById('fe-drill-info').innerHTML = (WandExport.hangs(f, state) ? '<p class="nail-line">Hängt schon, kein Loch nötig.</p>' : high && !(unknown && _asksForNail()) ? `<p class="nail-line">${escHtml(high)}</p>` : guess ? `<p class="nail-line">Aufhänger noch nicht gemessen, nur angenommen (~):</p>${drillHtml}` : unknown ? `<p class="nail-line">${unknown}</p>` : drillHtml)
    + (WandExport.noDrill(f, state) ? `<p class="nail-line"><b>${WandExport.noDrillText({ noDrill: true })}</b></p>` : '') + (WandExport.hungElsewhere(f, state) ? `<p class="nail-line"><b>${WandExport.ELSEWHERE}.</b></p>` : '');
}

// Size and place of the picture. A figure counts when it is complete (Enter, Tab, a click elsewhere, an
// arrow step), not letter by letter: "54" is never a picture of 5 cm, which would bring others along by their rules.
const _FIGURES = { 'fe-width': 'width', 'fe-height': 'height', 'fe-x': 'x', 'fe-y': 'y' };

/** Show a figure, unless someone is typing in its field for this very picture. */
function _showFigure(id, f) {
  const el = document.getElementById(id), typing = el === document.activeElement && el._wandFor === f.id && el._wandShown && el.value !== el._wandShown.text;
  if (typing) return;
  WandUnits.setInputValue(el, f[_FIGURES[id]]);
  el._wandFor = f.id;
}

function _onFigure(e) {
  const el = e.target, key = _FIGURES[el.id], f = getFrame(el._wandFor);
  if (!f) return;
  WandUnits.sayUnread(el);
  const v = WandUnits.getInputValueOr(el, f[key]), ok = Number.isFinite(v) && (v > 0 || key === 'x' || key === 'y');
  el._wandShown = null;                                  // written back below, also after Enter with the field still open
  if (!ok || v === f[key]) { updateFrameEditor(); return; }
  const back = key === 'width' || key === 'height' ? _noteFrames() : null;
  f[key] = v;
  if (back && _lockedOut(f, back)) return;
  const moved = !!back && _backOnWall(f, back.at.get(f.id));
  const onto = _ontoNow();
  _afterFrameEdit(f, !!back);
  if (back && _refusedSize(f, back)) return;
  if (back) _saySized(f, moved);
  saveToHistory();
  const why = back ? '' : Math.abs(f[key] - v) > 0.05 ? (key === 'x' ? _notThatFar(f) : _notThatHigh(f)) : onto();
  if (why) sayAfter(why);
}

function bindFrameEditorInputs() {
  for (const id of Object.keys(_FIGURES)) document.getElementById(id).addEventListener('change', _onFigure);
  ['fe-name','fe-locked'].forEach(id => {
    document.getElementById(id).addEventListener('input', onFrameEditorChange);
    document.getElementById(id).addEventListener('change', saveToHistory); // fires on blur/enter
  });

  // Type selector
  document.getElementById('fe-type').addEventListener('change', () => {
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f) return;
    const back = _noteFrames();
    applyTypeToFrame(f, document.getElementById('fe-type').value || null, f.orientation);
    if (_lockedOut(f, back)) return;
    const moved = _backOnWall(f, back.at.get(f.id));       // as for several (_putType, FR-4)
    applyAndCommit();                                      // nobody is held at the place: the picture itself may give way, too
    if (_refusedSize(f, back)) return;                     // as a turned picture (setOrientation)
    _saySized(f, moved);
    saveToHistory();
    refreshAll();
  });

  // Orientation buttons
  document.getElementById('fe-orient-portrait').addEventListener('click', () => setOrientation('portrait'));
  document.getElementById('fe-orient-landscape').addEventListener('click', () => setOrientation('landscape'));

  // Image upload — saves to IndexedDB (local-first), falls back to base64 if unavailable
  const fileInput = document.getElementById('fe-image-file');
  document.getElementById('fe-image-upload-label').addEventListener('click', () => { if (WandPlan.allow('images')) fileInput.click(); });
  const readIn = async (e) => {
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f || !e.target.files[0] || !WandPlan.allow('images')) return;
    const file = e.target.files[0], plan = WandProjects._opened;
    /** Another project was opened meanwhile. Its frames have the same ids: nothing may be hung there. */
    const moved = () => { if (WandProjects._opened === plan) return false; showRuleToast('Das Bild wurde nicht eingesetzt, weil inzwischen ein anderes Projekt geöffnet wurde.'); return true; };
    e.target.value = ''; // reset so same file can be re-uploaded

    // Preferred path: create a Bildpool asset AND apply it to this frame.
    // This unifies the per-frame upload flow with the new image pool so
    // every uploaded image appears in the bottom strip.
    // Without IndexedDB at all the picture goes into the project (below); with a full one the frame keeps what it has.
    const store = !!window.WandLocalImages && await WandLocalImages.initImageStore().then(() => true, () => false);
    if (moved()) return;
    if (window.WandImagePool && store) {
      try {
        const asset = await WandImagePool.addImageFromFile(file, {
          onError: (m) => showRuleToast(m),
          onWarn:  (m) => console.warn('[Upload]', m),
        });
        if (moved()) return;
        if (asset) {
          // applyAssetToFrame writes both imageAssetId and imageId, sets
          // thumbnailDataUrl, and saves history.
          WandImagePool.applyAssetToFrame(asset.id, f.id, { commitHistory: false });
          saveToHistory();
          render(); updateFrameEditor();
          if (window.WandImagePool) WandImagePool.renderStrip();
        }
        return;
      } catch (err) {
        console.warn('[Upload] image pool path failed, falling back:', err);
      }
    }

    // Fallback A: legacy IndexedDB-only path (no pool)
    if (window.WandLocalImages) {
      try {
        const projectId = (state.project && state.project.currentProjectId) || '_unsaved';
        const meta = await WandLocalImages.saveImageFile(projectId, file);
        await WandLocalImages.getImageObjectUrl(meta.id);
        const blob = await WandLocalImages.getImageBlob(meta.id);
        const thumb = blob ? await WandLocalImages.generateThumbnailFromBlob(blob) : null;

        f.imageAssetId     = null;
        f.imageId          = meta.id;
        f.thumbnailDataUrl = thumb;
        f.imageDataUrl     = null;
        delete f.crop;                             // another photo: seen as it comes
        saveToHistory();
        render(); updateFrameEditor();
        return;
      } catch (err) {
        console.warn('[Upload] IndexedDB save failed, falling back to base64:', err);
      }
    }

    // Legacy fallback: read as base64 data URL
    const reader = new FileReader();
    reader.onload = (ev) => {
      f.imageDataUrl     = ev.target.result;
      f.imageAssetId     = null;                 // the picture before: it would be asked for first (getFrameImageUrl)
      f.imageId          = null;
      f.thumbnailDataUrl = null;
      delete f.crop;
      saveToHistory();
      render(); updateFrameEditor();
    };
    reader.readAsDataURL(file);
  };
  // The saving waits a little while it is read in: else the picture would be stored in the pool, but not yet in its frame.
  fileInput.addEventListener('change', e => { WandAutosave.hold(1); readIn(e).finally(() => WandAutosave.hold(-1)); });

  // ---- Remove image from frame (does NOT delete from Bildpool / IndexedDB) ----
  // Shared by both the small "×" overlay and the new "Bild entfernen" action.
  function _removeImageFromCurrentFrame() {
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f) return;
    const removedImageId = f.imageId, inPool = !!(window.WandImagePool && (WandImagePool.getAsset(f.imageAssetId) || WandImagePool.getAssetByImageId(f.imageId)));

    f.imageDataUrl     = null;
    f.imageId          = null;
    f.imageAssetId     = null;
    f.thumbnailDataUrl = null;
    delete f.crop;

    // Only revoke the cached Object URL if NO other frame still references
    // the same blob — otherwise we'd needlessly invalidate the cache for
    // siblings that share the image. The IndexedDB blob itself is preserved.
    if (removedImageId && window.WandLocalImages) {
      const stillUsed = state.frames.some(fr =>
        fr.imageId === removedImageId ||
        (fr.imageAssetId && window.WandImagePool &&
         WandImagePool.getAsset(fr.imageAssetId)?.imageId === removedImageId));
      if (!stillUsed) WandLocalImages.revokeImageObjectUrl(removedImageId);
    }

    saveToHistory();
    render(); updateFrameEditor();
    if (window.WandImagePool) {
      WandImagePool.renderStrip();
      if (window.WandHome && WandHome.on()) WandImagePool.showUndoToast(inPool ? 'Herausgenommen. Das Bild bleibt in deinen Bildern.' : 'Das Bild ist herausgenommen.', () => undo(), 7000);
      else WandImagePool._toast && WandImagePool._toast('Bild aus Rahmen entfernt.');
    }
  }

  // "×" overlay on the preview
  document.getElementById('fe-image-clear').addEventListener('click', _removeImageFromCurrentFrame);
  // New "Bild entfernen" button in the action row (same behaviour)
  const removeBtn = document.getElementById('fe-image-remove');
  if (removeBtn) removeBtn.addEventListener('click', _removeImageFromCurrentFrame);
  // "Bild ersetzen" — re-trigger the existing upload-into-this-frame shortcut
  const replaceBtn = document.getElementById('fe-image-replace');
  if (replaceBtn) replaceBtn.addEventListener('click', () => {
    document.getElementById('fe-image-upload-label')?.click();
  });
}

function setOrientation(orient) {
  const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
  if (!f || f.orientation === orient) return;
  const back = _noteFrames();
  let again = false;
  if (f.frameTypeId) {
    // A hanger measured or set at this very picture is not the type's: it is asked again like without a type.
    const own = _frameMountsAreCustom(f) && { mounts: f.mounts, mountOffset: f.mountOffset, hardware: f.hardware }, w0 = f.width;
    applyTypeToFrame(f, f.frameTypeId, orient);
    if (own) { Object.assign(f, own); again = WandHardware.turned(f, w0); }
  } else {
    // Swap width/height manually
    f.orientation = orient;
    [f.width, f.height] = [f.height, f.width];
    again = WandHardware.turned(f, f.height);      // job 21: the hanger was measured from another edge
  }
  if (_lockedOut(f, back)) return;
  const moved = _backOnWall(f, back.at.get(f.id));
  // Re-enforce staircase lock after dimension change
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit([f.id]);
  if (_refusedSize(f, back)) return;
  _saySized(f, moved, again && WandHardware.TURNED);
  saveToHistory();
  refreshAll();
  _flyBack(back.at);
}

function onFrameEditorChange() {
  const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
  if (!f) return;
  f.name        = document.getElementById('fe-name').value;
  f.locked      = document.getElementById('fe-locked').checked;
  _afterFrameEdit(f);
}

/** `over`: also onto a window, a door or a sofa (another name, the lock, another size). A typed place stops there, as in the picture card (GR-1). */
function _afterFrameEdit(f, over = true) {
  if (f.staircaseLineLocked && !f.locked) enforceStaircaseLineLock(f);
  applyAndCommit([f.id], over, true); render(); updateFrameList(); updateFrameEditor();      // its rules hold it, and that is said
  updateConstraintList(); updateDrillTable(); updateViolations(); renderSelectionActionBar();
}

document.getElementById('btn-add-frame').onclick = () => {
  if (!WandPlan.allowFrames(1)) return;
  const f = createFrame({ x: 20, y: 20 });
  state.frames.push(f);
  selectFrame(f.id);
  saveToHistory();
  refreshAll();
};

function deleteSelectedFrames(confirmMessage) {
  const ids = new Set(state.selectedFrameIds);
  if (ids.size === 0 && state.selectedFrameId) ids.add(state.selectedFrameId);
  if (ids.size === 0) return;

  // Auto-pick a group-aware confirm copy when the only-selected frame is a
  // deep-selected child of a group. Explicit `confirmMessage` always wins
  // (not used in V1 but kept as an escape hatch for future call sites).
  const defaultLabel = ids.size === 1 ? 'Bild löschen?' : `${ids.size} Bilder löschen?`;
  const label = (typeof confirmMessage === 'string' && confirmMessage)        // the button passes its click event
    || (typeof getDeleteConfirmMessageForSelection === 'function'
          ? getDeleteConfirmMessageForSelection(defaultLabel)
          : defaultLabel);
  // Zuhause: no question, the message at the wall takes it back with one tap.
  const home = !!(window.WandHome && WandHome.on()), gone = ids.size === 1 ? (getFrame([...ids][0]) || {}).name : null;
  if (home) _deleteFrames(ids, home, gone);
  else WandDialogs.confirm(label, { ok: ids.size === 1 ? 'Bild löschen' : `${ids.size} Bilder löschen`, danger: true }, () => _deleteFrames(ids, home, gone));
}

function _deleteFrames(ids, home, gone) {
  // Check for distance rules that will be removed
  const affectedRules = state.constraints.filter(c =>
    isDistanceRule(c) && (ids.has(c.frameA) || ids.has(c.frameB))
  );

  state.frames = state.frames.filter(f => !ids.has(f.id));
  state.constraints = state.constraints.filter(c => !WandRules.referencesAny(c, ids));
  if (state.guideLocks) state.guideLocks = state.guideLocks.filter(l => !ids.has(l.frameId));
  // Clean up groups referencing deleted frames
  cleanupInvalidGroups();
  if (state.selectedGroupId && !getGroupById(state.selectedGroupId)) state.selectedGroupId = null;
  state.selectedFrameId = null; state.selectedFrameIds = new Set();
  applyAndCommit();
  saveToHistory();
  render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
  updateDrillTable(); updateViolations(); renderSelectionActionBar();
  if (home) {
    WandImagePool.showUndoToast(gone ? `„${gone}“ ist weg.` : `${ids.size} Bilder sind weg.`, () => undo(), 7000);
  } else if (affectedRules.length > 0) {
    showRuleToast('Betroffene Abstand-Regeln wurden entfernt.');
  }
}

// Delete from the inspector — `deleteSelectedFrames` itself now auto-picks
// the group-aware confirm copy via getDeleteConfirmMessageForSelection,
// so every entry point (button / keyboard / context menu) shares the same
// wording. cleanupInvalidGroups still drops empty / single-frame groups.
document.getElementById('btn-delete-frame').onclick = deleteSelectedFrames;

// New "Rahmen duplizieren" action in the inspector. Forwards to the existing
// duplicateSelectedFrames() implementation — no new core logic, no analytics.
const _btnDup = document.getElementById('btn-duplicate-frame');
if (_btnDup) _btnDup.onclick = () => {
  if (typeof duplicateSelectedFrames === 'function') duplicateSelectedFrames();
};

// ===========================================================================
// MULTI-SELECTION INSPECTOR
// ===========================================================================
//
// Pure UI layer — every action delegates to existing helpers:
//   - canAlignSelection / canDistributeSelection / canMoveSelection
//   - showSelectionBlockedToast
//   - alignSelectedFramesOnce(type)
//   - distributeSelectedFramesOnce(direction)
//   - applyTypeToFrame(frame, typeId, orientation)
//   - createGroupFromSelection / duplicateSelectedFrames / deleteSelectedFrames
//   - selectEntireDistanceCluster (for the cluster warning button)
// No new core logic.
// ---------------------------------------------------------------------------

function _selectedFramesArray() {
  const ids = state.selectedFrameIds || new Set();
  const out = [];
  for (const id of ids) {
    const f = getFrame(id);
    if (f) out.push(f);
  }
  return out;
}

function _selectionBoundsCm(frames) {
  if (!frames.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const f of frames) {
    if (f.x < minX) minX = f.x;
    if (f.y < minY) minY = f.y;
    if (f.x + f.width  > maxX) maxX = f.x + f.width;
    if (f.y + f.height > maxY) maxY = f.y + f.height;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Return the shared value of `key` across all frames, or null if mixed.
 *  Strict equality — for non-numeric fields like frameTypeId. */
function _multiSharedValue(frames, key) {
  if (!frames.length) return null;
  const v = frames[0][key];
  for (let i = 1; i < frames.length; i++) {
    if (frames[i][key] !== v) return null;
  }
  return v;
}

/** Like _multiSharedValue but for numeric fields, with a tolerance to absorb
 *  floating-point noise (e.g. 50 vs 50.0000001 vs 49.998 should be considered
 *  the same displayed value). Returns the first frame's value when all values
 *  are within tolerance, or null when truly mixed. */
function _multiSharedNumber(frames, key, tol) {
  if (!frames.length) return null;
  const epsilon = (typeof tol === 'number' && tol > 0) ? tol : 0.01;
  const v0 = frames[0][key];
  if (typeof v0 !== 'number' || !isFinite(v0)) return null;
  for (let i = 1; i < frames.length; i++) {
    const v = frames[i][key];
    if (typeof v !== 'number' || !isFinite(v)) return null;
    if (Math.abs(v - v0) > epsilon) return null;
  }
  return v0;
}

// ===========================================================================
// PHASE 2 — Inspector intelligence (pills · chips · warnings · focus hint)
// ===========================================================================
//
// Pure UI layer over existing helpers:
//   - getGroupForFrame, getGroupById, selectGroup       (groups.js)
//   - getDistanceRulesForFrame, deleteConstraint        (distance-cluster.js + app.js)
//   - getFrameStaircaseViolation, isStaircaseWall       (staircase.js)
//   - frameHasImage                                     (app.js)
// Nothing new in safety/logic. Containers already in the DOM
// (#fe-pills, #fe-warnings, #fe-relationships, #fe-m-group-status,
// #fe-m-mixed-hint).
// ---------------------------------------------------------------------------

function _wandPill(text, variant) {
  const cls = 'inspector-pill' + (variant ? ' ' + variant : '');
  return `<span class="${cls}">${escHtml(text)}</span>`;
}

function _renderInspectorPillsSingle(f) {
  const pillsEl = document.getElementById('fe-pills');
  if (!pillsEl) return;
  const pills = [];
  pills.push(frameHasImage(f) ? _wandPill('Bild vorhanden', 'pill-info')
                              : _wandPill('Kein Bild'));
  if (f.locked) pills.push(_wandPill('Gesperrt', 'pill-locked'));
  if (typeof getGroupForFrame === 'function') {
    const g = getGroupForFrame(f.id);
    if (g) pills.push(_wandPill('In Gruppe', 'pill-info'));
  }
  if (typeof getDistanceRulesForFrame === 'function') {
    const rules = getDistanceRulesForFrame(f.id);
    if (rules && rules.length > 0) pills.push(_wandPill('Abstand fixiert', 'pill-info'));
  }
  // "Warnung" pill — only via existing warning helpers, no new logic.
  let hasWarn = false;
  if (f.x < 0 || f.y < 0 ||
      f.x + f.width  > state.wall.width ||
      f.y + f.height > state.wall.height) hasWarn = true;
  if (typeof isStaircaseWall === 'function' && isStaircaseWall() &&
      typeof getFrameStaircaseViolation === 'function' &&
      getFrameStaircaseViolation(f)) hasWarn = true;
  if (hasWarn) pills.push(_wandPill('Warnung', 'pill-warn'));

  pillsEl.innerHTML = pills.join('');
  pillsEl.style.display = pills.length ? '' : 'none';
}

function _renderInspectorPillsMulti(frames) {
  const pillsEl = document.getElementById('fe-pills');
  if (!pillsEl) return;
  const n = frames.length;
  const withImg  = frames.filter(f => frameHasImage(f)).length;
  const lockedN  = frames.filter(f => f.locked).length;
  const lockText = lockedN === 0 ? 'Keine'
                  : lockedN === n ? 'Alle'
                  : `${lockedN} von ${n}`;
  const sharedType = _multiSharedValue(frames, 'frameTypeId');

  // Group state across selection
  let groupText = null;
  if (typeof getGroupForFrame === 'function') {
    const groupIds = frames.map(f => (getGroupForFrame(f.id) || {}).id || null);
    const allSame = groupIds[0] != null && groupIds.every(id => id === groupIds[0]);
    const someGroup = groupIds.some(id => id != null);
    if (allSame && groupIds[0]) {
      const g = (typeof getGroupById === 'function') ? getGroupById(groupIds[0]) : null;
      groupText = g ? g.name : 'Gruppe';
    } else if (someGroup) {
      groupText = 'Gemischt';
    }
  }

  const pills = [
    _wandPill(`${n} Rahmen`, 'pill-info'),
    _wandPill(`${withImg} mit Bild · ${n - withImg} leer`),
    _wandPill(`Gesperrt: ${lockText}`, lockedN > 0 ? 'pill-locked' : ''),
  ];
  if (sharedType === null) pills.push(_wandPill('Typ: Gemischt'));
  if (groupText)           pills.push(_wandPill('Gruppe: ' + groupText, 'pill-info'));

  pillsEl.innerHTML = pills.join('');
  pillsEl.style.display = '';
}

function _renderRelationshipChips(f) {
  const el = document.getElementById('fe-relationships');
  if (!el) return;
  const chips = [];

  // In Gruppe — with optional "Gruppe auswählen" action. When a child frame
  // is deep-selected (via Cmd/Ctrl-click or double-click), this chip is the
  // primary group-context cue; the helper line below clarifies that edits
  // here will not silently affect the rest of the group.
  if (typeof getGroupForFrame === 'function') {
    const g = getGroupForFrame(f.id);
    if (g) {
      const safeName = escHtml(g.name || 'Gruppe');
      const action = (typeof selectGroup === 'function')
        ? `<button type="button" class="inspector-chip-action" data-relation="select-group" data-group-id="${escHtml(g.id)}" title="Alle Rahmen dieser Gruppe auswählen">Gruppe auswählen</button>`
        : '';
      chips.push(`<div class="inspector-chip inspector-chip-info"><span>Teil von ${safeName}</span>${action}</div>`);
      chips.push(`<div class="inspector-chip-hint">Änderungen betreffen nur diesen Rahmen.</div>`);
    }
  }

  // Abstands-Verbund: frames joined by fixed distances move as one block.
  if (typeof getDistanceClusterForFrame === 'function' && frameHasDistanceRule(f.id)) {
    const cluster = getDistanceClusterForFrame(f.id);
    if (cluster.length >= 2) {
      const canGroup = typeof getGroupForFrame === 'function' && cluster.every(id => !getGroupForFrame(id));
      chips.push(`<div class="inspector-chip inspector-chip-cluster"><span>Abstands-Verbund · ${cluster.length} Bilder</span>` +
        `<button type="button" class="inspector-chip-action" data-relation="select-cluster" title="Alle verbundenen Bilder auswählen">Alle auswählen</button>` +
        (canGroup ? `<button type="button" class="inspector-chip-action" data-relation="cluster-to-group" title="Den Verbund als benannte Gruppe speichern">Als Gruppe speichern</button>` : '') +
        `</div>`);
      chips.push(`<div class="inspector-chip-hint">Bewegt sich als ein Block mit den verbundenen Bildern.</div>`);
    }
  }

  // Distance-rule chip removed: the dedicated "Fixierte Abstände" inspector
  // section below now lists every related rule with its own "Abstand lösen"
  // action (see _renderDistanceRulesSingle). Keeping the chip here would
  // duplicate the same affordance.

  // Bild aus Bildpool
  if (f.imageAssetId) {
    chips.push(`<div class="inspector-chip"><span>${WandWords.say('Bild aus Bildpool')}</span></div>`);
  }

  // Gesperrt
  if (f.locked) {
    chips.push(`<div class="inspector-chip inspector-chip-locked"><span>Gesperrt</span></div>`);
  }

  el.innerHTML = chips.join('');
  el.style.display = chips.length ? '' : 'none';
}

/** What is in the way of this picture only on the wall as it was measured, where the plan was left as it is: the plan looks fine there, the sheets and "Aufhängen" are locked (RS-1). { warnings, zones: ids of what blocks }. */
function _onlyMeasured(f, own) {
  const real = WandMounting.asMeasured(state), out = { warnings: [], zones: [] };
  if (real.wall === state.wall) return out;
  const zones = WandZones.list(real), tol = WandChecks.getToleranceCm(state), soft = WandChecks.onlyWarns(), of = h => zones.find(z => z.id === h.zoneId), only = h => h.measured && !h.also, say = (severity, text) => out.warnings.push({ severity, text, width: true });
  const { frameHits, drillHits } = WandZones.findIssues({ zones, frames: [own], wall: real.wall }, tol), hangs = q => !!(window.WandExport && WandExport.hangs && WandExport.hangs(q, state)), up = WandChecks.hungOver([f], zones, hangs, tol), past = WandChecks.outside([f], real.wall, ['slope'], tol).filter(only);      // above the slope: the card has that with its button
  if (past.length) say(hangs(f) ? 'warning' : 'error', hangs(f) ? WandChecks.hungOutsideText(past.map(h => ({ ...h, unknown: WandMounting.placeUnknown(f) }))) : WandChecks.outsideText(past));
  for (const text of WandChecks.hungOverTexts(up.filter(u => u.measured), () => 'Das Bild')) say('warning', text);
  if (soft) for (const n of WandChecks.nearFurniture([f], zones, tol)) if (n.measured && !WandChecks.nearFurniture([f], [WandZones.inPlan(n.z)], tol).length) say('warning', `${n.maybe ? 'Vielleicht zu' : 'Zu'} nah an „${n.z.label}“.${WandShape.widthWhy(n)}`);
  for (const h of frameHits.filter(only)) if (!up.some(u => u.z.id === h.zoneId) && (!soft || of(h).kind !== 'furniture')) say('error', `${WandZones.kindOf(of(h)).reach ? `Das Bild verdeckt ${h.maybe ? 'vielleicht ' : ''}„${of(h).label}“.` : `${h.maybe ? 'Vielleicht zu' : 'Zu'} nah an „${of(h).label}“.`}${WandShape.widthWhy(h)}`);
  for (const h of WandChecks.nearRim([f], zones, hangs, () => 'Das Bild', tol)) if (!WandZones.across(f, WandZones.inPlan(h.z), tol)) out.warnings.push({ severity: 'warning', text: h.text });      // across it in the plan: said below. No way to the width: the height is to be measured
  for (const h of drillHits.filter(only)) say('error', `Das Bohrloch liegt ${WandZones.holeAt(h.at, of(h).label)}.${WandShape.widthWhy(h)}`);
  out.zones = [...drillHits, ...frameHits].filter(only).map(h => h.zoneId);
  return out;
}

function _renderSingleWarnings(f) {
  const el = document.getElementById('fe-warnings');
  if (!el) return;
  const warnings = [];

  // Frame outside wall bounds (existing wall is rectangular).
  const w = state.wall;
  if (f.x < 0 || f.y < 0 || f.x + f.width > w.width || f.y + f.height > w.height) {
    warnings.push({
      severity: 'error',
      text: 'Rahmen liegt teilweise ausserhalb der Wand.',
    });
  }

  // Zuhause: lies on another picture. Said here too, because buttons and arrow keys bring it there without a drag.
  if (WandChecks.onlyWarns()) for (const text of WandChecks.overlapTexts(WandChecks.overlapPairs(state.frames, [f.id]))) warnings.push({ severity: 'warning', text });

  // Staircase safety — uses existing helper, no new geometry.
  if (typeof isStaircaseWall === 'function' && isStaircaseWall() &&
      typeof getFrameStaircaseViolation === 'function' && !(window.WandHome && WandHome.on())) {      // Zuhause: the card says it with its reason (home-card.js)
    const v = getFrameStaircaseViolation(f);
    if (v) warnings.push({
      severity: v.severity === 'error' ? 'error' : 'warning',
      // Use a calmer per-frame phrasing; avoid leaking the frame name into the
      // inspector copy (the inspector already knows which frame is selected).
      text: v.severity === 'error'
        ? 'Rahmen ragt in die Treppenzone.'
        : 'Rahmen liegt zu nah an der Treppenlinie.',
    });
  }

  // Above a sloped ceiling (wall-shape.js). Zuhause: the card says it with its button (home-card.js).
  if (window.WandShape && !(window.WandHome && WandHome.on()) && WandShape.over(f).cm) warnings.push({ severity: 'error', text: 'Rahmen ragt über die Schräge.' });

  // Furniture, windows, outlets and the cables behind them (zones.js). With a gallery rail there are no holes.
  const blockedAt = new Set(), cableAt = new Set(), [own] = window.WandZones ? WandZones.framesForCheck([{ ...f, name: 'diesem Bild' }]) : [];
  // The end of the wall as it was measured is there without a window or a sofa, too.
  if (own) { const byWidth = _onlyMeasured(f, own); warnings.push(...byWidth.warnings); for (const id of byWidth.zones) blockedAt.add(id); }
  if (own && WandZones.list(state).length) {
    const { frameHits, drillHits, cableHits } = WandZones.findIssues({ zones: WandZones.list(state), frames: [own], wall: state.wall }, WandChecks.getToleranceCm(state));
    const label = h => WandZones.list(state).find(z => z.id === h.zoneId).label;
    const covers = h => WandZones.kindOf(WandZones.list(state).find(z => z.id === h.zoneId)).reach;
    // Zuhause: near to furniture is a warning like the others, by the same measure as every sentence there (layout-checks.js).
    const soft = WandChecks.onlyWarns(), near = soft ? WandChecks.nearFurniture([f], WandZones.list(state), WandChecks.getToleranceCm(state)) : [];
    const up = WandChecks.hungOver([f], WandZones.list(state), q => !!(window.WandExport && WandExport.hangs && WandExport.hangs(q, state)), WandChecks.getToleranceCm(state));
    for (const text of WandChecks.hungOverTexts(up, () => 'Das Bild')) warnings.push({ severity: 'warning', text });
    for (const n of near) warnings.push({ severity: 'warning', text: `Zu nah an „${n.z.label}“.` });
    for (const h of frameHits) if (!up.some(u => u.z.id === h.zoneId) && (!soft || WandZones.list(state).find(z => z.id === h.zoneId).kind !== 'furniture')) warnings.push({ severity: 'error', text: covers(h) ? `Das Bild verdeckt „${label(h)}“.` : `Zu nah an „${label(h)}“.` });
    for (const h of drillHits) warnings.push({ severity: 'error', text: `Das Bohrloch liegt ${WandZones.holeAt(h.at, label(h))}.` });
    for (const h of cableHits) warnings.push({ severity: 'warning', text: `Am Bohrloch könnte die Leitung zu „${label(h)}“ liegen. Vor dem Bohren mit einem Ortungsgerät prüfen.` });
    for (const h of [...drillHits, ...frameHits]) blockedAt.add(h.zoneId);
    for (const h of cableHits) cableAt.add(h.zoneId);
  }
  // Usual cable zones of the country, beside doors, corners … (drill-safety.js); not again what is said above.
  // A hole too near to an outlet does not silence the lane of that outlet at ANOTHER hole of the picture (level, by the country).
  if (window.WandSafety) {
    for (const s of WandSafety.check(state, [f], false).findings) {
      if (s.slope) continue;                               // the picture itself is said to stick out
      if (s.flue) { warnings.push({ severity: 'warning', width: !!s.measured && !s.also, text: WandSafety.said([s])[0] }); continue; }      // the flue above a fireplace: its own words, no detector
      if (s.zoneId && !s.wallId && (cableAt.has(s.zoneId) || (s.level === 'danger' && blockedAt.has(s.zoneId)))) continue;
      warnings.push({ severity: 'warning', width: !!s.measured && !s.also, text: `${WandSafety.said([s])[0]} Vor dem Bohren mit einem Ortungsgerät prüfen.` });
    }
  }

  const toWidth = window.WandHome && WandHome.on() && WandMounting.otherWidth(state) != null && warnings.some(q => q.width);      // the way to the width (home-card.js)
  const html = warnings.filter((w, i) => warnings.findIndex(q => q.text === w.text) === i).map(w => {      // two things of one name: one sentence
    const cls = 'inspector-warning-chip' + (w.severity === 'error' ? ' warn-error' : '');
    return `<div class="${cls}">${escHtml(w.text)}</div>`;
  }).join('') + (toWidth ? '<button type="button" class="btn btn-secondary fe-to-width" data-ask-width>Breite wählen</button>' : '');
  if (el._html !== html) el.innerHTML = el._html = html;                      // read aloud in Zuhause: only when it says something else
  el.style.display = warnings.length ? '' : 'none';
}

function _renderMultiGroupStatus(frames) {
  const el = document.getElementById('fe-m-group-status');
  if (!el) return;
  if (typeof getGroupForFrame !== 'function') { el.style.display = 'none'; return; }
  const groupIds = frames.map(f => (getGroupForFrame(f.id) || {}).id || null);
  const allSame = groupIds.length >= 2 && groupIds[0] != null
                  && groupIds.every(id => id === groupIds[0]);
  const someGroup = groupIds.some(id => id != null);

  if (allSame) {
    const g = (typeof getGroupById === 'function') ? getGroupById(groupIds[0]) : null;
    el.innerHTML = `<span>Auswahl ist bereits ${escHtml(g ? g.name : 'Gruppe')}</span>`;
    el.style.display = '';
    return;
  }
  if (someGroup) {
    el.innerHTML = `<span>Mehrere Gruppen</span>`;
    el.style.display = '';
    return;
  }
  el.style.display = 'none';
}

// ─── Mixed-value focus hint (multi) — bind once ───
(function bindMixedValueHint() {
  const root = document.getElementById('fe-multi-content');
  if (!root || root._wandMixedHintBound) return;
  root._wandMixedHintBound = true;

  const hint = document.getElementById('fe-m-mixed-hint');
  const showHint = (yes) => { if (hint) hint.style.display = yes ? '' : 'none'; };
  const handler = (e) => {
    const t = e.target;
    if (!t || (t.id !== 'fe-m-width' && t.id !== 'fe-m-height')) return;
    if (e.type === 'focus') {
      // Show only when the field is in "Gemischt" placeholder state — i.e.
      // value is empty and placeholder marks the field as mixed.
      const isMixed = (t.value === '' && t.placeholder === 'Gemischt');
      showHint(isMixed);
    } else if (e.type === 'blur') {
      showHint(false);
    }
  };
  root.addEventListener('focus', handler, true);
  root.addEventListener('blur',  handler, true);
})();

// ─── Relationship chip click delegation (single) — bind once ───
(function bindRelationshipChips() {
  const root = document.getElementById('fe-relationships');
  if (!root || root._wandBound) return;
  root._wandBound = true;
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.inspector-chip-action');
    if (!btn) return;
    const action = btn.dataset.relation;
    if (action === 'select-group') {
      const gid = btn.dataset.groupId;
      if (gid && typeof selectGroup === 'function') selectGroup(gid);
    } else if (action === 'select-cluster') {
      if (typeof selectEntireDistanceCluster === 'function') selectEntireDistanceCluster();
    } else if (action === 'cluster-to-group') {
      if (typeof saveDistanceClusterAsGroup === 'function') saveDistanceClusterAsGroup();
    } else if (action === 'release-distance') {
      const cid = btn.dataset.constraintId;
      if (cid && typeof deleteConstraint === 'function') deleteConstraint(cid);
    }
  });
})();

// ===========================================================================
// FIXIERTE ABSTÄNDE — contextual distance-rule list inside the Inspector.
// ---------------------------------------------------------------------------
// Reads only existing helpers (getDistanceRulesForFrame / getDistanceRules /
// isDistanceRule / deleteConstraint / selectEntireDistanceCluster). Nothing
// new in the rule model. Hidden when the current selection has no rules.
// The legacy global #section-layout-rules / #constraint-list remain hidden;
// updateConstraintList() still runs untouched.
// ---------------------------------------------------------------------------

function _wandDistanceDirectionLabel(rule) {
  if (!rule) return '';
  if (rule.type === 'GAP_H') return 'Horizontal';
  if (rule.type === 'GAP_V') return 'Vertikal';
  return '';
}

function _wandDistanceValueLabel(rule) {
  if (!rule || rule.value == null) return '';
  if (window.WandUnits && typeof WandUnits.formatLength === 'function') {
    return WandUnits.formatLength(rule.value);
  }
  return `${rule.value} cm`;
}

/** Single-frame rendering. Hides the section when no rules involve `f`. */
function _renderDistanceRulesSingle(f) {
  const sec  = document.getElementById('fe-distance-rules-section');
  const list = document.getElementById('fe-distance-rules-list');
  if (!sec || !list) return;
  if (!f || typeof getDistanceRulesForFrame !== 'function') {
    sec.style.display = 'none'; list.innerHTML = ''; return;
  }
  const rules = getDistanceRulesForFrame(f.id) || [];
  if (rules.length === 0) {
    sec.style.display = 'none'; list.innerHTML = ''; return;
  }
  sec.style.display = '';
  list.innerHTML = rules.map(rule => {
    const otherId = (rule.frameA === f.id) ? rule.frameB : rule.frameA;
    const other   = otherId ? getFrame(otherId) : null;
    const otherName = other ? escHtml(other.name || 'Rahmen') : 'Anderer Rahmen';
    const dir = _wandDistanceDirectionLabel(rule);
    const val = _wandDistanceValueLabel(rule);
    return `
      <div class="distance-rule-row">
        <div class="distance-rule-row-body">
          <div class="distance-rule-row-title">Zu ${otherName}</div>
          <div class="distance-rule-row-meta">${dir}${val ? ' · ' + val : ''}</div>
        </div>
        <button type="button" class="btn btn-tiny btn-secondary inspector-tiny-btn distance-rule-row-action"
                data-distance-action="release"
                data-constraint-id="${escHtml(rule.id)}"
                title="Diese Abstand-Fixierung entfernen — Rahmen bleiben an Ort und Stelle.">Abstand lösen</button>
      </div>`;
  }).join('');
}

/** Multi-selection rendering. Classifies into internal vs boundary rules. */
function _renderDistanceRulesMulti(frames) {
  const sec     = document.getElementById('fe-m-distance-rules-section');
  const list    = document.getElementById('fe-m-distance-rules-list');
  const warnEl  = document.getElementById('fe-m-distance-rules-warning');
  const clusBtn = document.getElementById('fe-m-distance-rules-cluster-btn');
  if (!sec || !list) return;

  if (!frames || frames.length < 2 || typeof getDistanceRules !== 'function') {
    sec.style.display = 'none'; list.innerHTML = '';
    if (warnEl)  { warnEl.style.display  = 'none'; warnEl.textContent = ''; }
    if (clusBtn) clusBtn.style.display = 'none';
    return;
  }

  const selIds = new Set(frames.map(f => f.id));
  const all = getDistanceRules() || [];
  const involved = all.filter(c => selIds.has(c.frameA) || selIds.has(c.frameB));
  if (involved.length === 0) {
    sec.style.display = 'none'; list.innerHTML = '';
    if (warnEl)  { warnEl.style.display  = 'none'; warnEl.textContent = ''; }
    if (clusBtn) clusBtn.style.display = 'none';
    return;
  }

  const internal = [];
  const boundary = [];
  for (const c of involved) {
    if (selIds.has(c.frameA) && selIds.has(c.frameB)) internal.push(c);
    else boundary.push(c);
  }

  sec.style.display = '';

  const rowFor = (rule, opts = {}) => {
    const a = getFrame(rule.frameA);
    const b = rule.frameB ? getFrame(rule.frameB) : null;
    const aName = a ? escHtml(a.name || 'Rahmen') : '?';
    const bName = b ? escHtml(b.name || 'Rahmen') : '?';
    const dir = _wandDistanceDirectionLabel(rule);
    const val = _wandDistanceValueLabel(rule);
    const tag = opts.boundary ? '<span class="distance-rule-row-tag" title="Abstand zu einem Bild ausserhalb der Auswahl">nach aussen</span>' : '';
    return `
      <div class="distance-rule-row${opts.boundary ? ' distance-rule-row-boundary' : ''}">
        <div class="distance-rule-row-body">
          <div class="distance-rule-row-title">${aName} ${WandIcons.svg('fixed', 13)} ${bName}${tag}</div>
          <div class="distance-rule-row-meta">${dir}${val ? ' · ' + val : ''}</div>
        </div>
        <button type="button" class="btn btn-tiny btn-secondary inspector-tiny-btn distance-rule-row-action"
                data-distance-action="release"
                data-constraint-id="${escHtml(rule.id)}"
                title="Diese Abstand-Fixierung entfernen — Rahmen bleiben an Ort und Stelle.">Abstand lösen</button>
      </div>`;
  };

  let html = '';
  if (internal.length) html += internal.map(r => rowFor(r)).join('');
  if (boundary.length) html += boundary.map(r => rowFor(r, { boundary: true })).join('');
  list.innerHTML = html;

  if (warnEl) {
    if (boundary.length) {
      warnEl.textContent = 'Die Auswahl ist mit Rahmen ausserhalb der Auswahl verbunden.';
      warnEl.style.display = '';
    } else {
      warnEl.textContent = ''; warnEl.style.display = 'none';
    }
  }
  if (clusBtn) {
    const helperExists = (typeof selectEntireDistanceCluster === 'function');
    clusBtn.style.display = (boundary.length && helperExists) ? '' : 'none';
  }
}

// ─── Click delegation for "Abstand lösen" + cluster-select in both sections ───
(function bindDistanceRulesSections() {
  const handle = (root) => {
    if (!root || root._wandDistanceBound) return;
    root._wandDistanceBound = true;
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-distance-action="release"]');
      if (!btn) return;
      const cid = btn.dataset.constraintId;
      if (cid && typeof deleteConstraint === 'function') deleteConstraint(cid);
    });
  };
  handle(document.getElementById('fe-distance-rules-section'));
  handle(document.getElementById('fe-m-distance-rules-section'));
  const clusBtn = document.getElementById('fe-m-distance-rules-cluster-btn');
  if (clusBtn && !clusBtn._wandDistanceBound) {
    clusBtn._wandDistanceBound = true;
    clusBtn.addEventListener('click', () => {
      if (typeof selectEntireDistanceCluster === 'function') selectEntireDistanceCluster();
    });
  }
})();

// ===========================================================================
// PHASE 3 — Collapsible sections, persistence, tooltips with shortcuts,
//           empty-state forwarders, accessibility helpers.
// ===========================================================================

// localStorage helpers (use the registry constant; defensive fallback).
const _LSK_INSPECTOR_COLLAPSED =
  (window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.UI_INSPECTOR_COLLAPSED) ||
  'wandkomposition.ui.inspectorCollapsed';

function _loadInspectorCollapsedSet() {
  try {
    const raw = localStorage.getItem(_LSK_INSPECTOR_COLLAPSED);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (e) { return new Set(); }
}
function _saveInspectorCollapsedSet(set) {
  try {
    localStorage.setItem(_LSK_INSPECTOR_COLLAPSED, JSON.stringify([...set]));
  } catch (e) { /* storage full / disabled — drop silently */ }
}

/** Apply persisted collapse state to every .inspector-section[data-section-key]
 *  inside #frame-editor. Idempotent; safe to call multiple times.
 *
 *  Sections may opt-in to "default collapsed" via data-default-collapsed="true".
 *  That hint only fires when the user has never interacted with the toggle
 *  system (i.e. the LS key does not exist yet). Once the user toggles
 *  anything, the persisted set wins and the default-hint is ignored. */
function _applyInspectorCollapsedState() {
  const lsRaw = localStorage.getItem(_LSK_INSPECTOR_COLLAPSED);
  const firstLoad = (lsRaw === null);
  const collapsed = _loadInspectorCollapsedSet();
  document.querySelectorAll('#frame-editor .inspector-section[data-section-key]').forEach(sec => {
    const key = sec.dataset.sectionKey;
    let isCollapsed = collapsed.has(key);
    if (!isCollapsed && firstLoad && sec.dataset.defaultCollapsed === 'true') {
      isCollapsed = true;
    }
    sec.classList.toggle('collapsed', isCollapsed);
    const btn = sec.querySelector(':scope > .inspector-section-heading > .inspector-section-toggle');
    if (btn) btn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
  });
}

// Bind click delegation ONCE on the inspector for collapse toggles.
(function bindInspectorSectionToggles() {
  const root = document.getElementById('frame-editor');
  if (!root || root._wandToggleBound) return;
  root._wandToggleBound = true;
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.inspector-section-toggle');
    if (!btn) return;
    const sec = btn.closest('.inspector-section[data-section-key]');
    if (!sec) return;
    const key = sec.dataset.sectionKey;
    const collapsed = _loadInspectorCollapsedSet();
    const willCollapse = !sec.classList.contains('collapsed');
    sec.classList.toggle('collapsed', willCollapse);
    btn.setAttribute('aria-expanded', willCollapse ? 'false' : 'true');
    if (willCollapse) collapsed.add(key); else collapsed.delete(key);
    _saveInspectorCollapsedSet(collapsed);
  });
  // Apply initial state from localStorage at bind time.
  _applyInspectorCollapsedState();
})();

// ─── Tooltip-with-shortcut helpers (only chords that exist in keydown) ───
const _IS_MAC_LIKE = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
const _MOD_LABEL   = _IS_MAC_LIKE ? '⌘' : 'Ctrl';

function _setTitleWithShortcut(elId, baseTitle, chord) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.title = chord ? `${baseTitle} (${chord})` : baseTitle;
}

(function applyInspectorTooltips() {
  // Only wire chords for actions that actually have a keydown binding in
  // app.js. See audit (Phase 3): D = duplicate, Delete/Backspace = delete,
  // ⌘G = group create, ⌘⇧G = ungroup, ⌘L = lock toggle.
  _setTitleWithShortcut('btn-duplicate-frame', 'Rahmen duplizieren', _MOD_LABEL + 'D');
  _setTitleWithShortcut('btn-delete-frame',    WandWords.say('Rahmen löschen — Bilder im Bildpool bleiben erhalten.'),
                        _IS_MAC_LIKE ? '⌫' : 'Entf');
  _setTitleWithShortcut('fe-m-group',          'Gruppe aus Auswahl erstellen', _MOD_LABEL + 'G');
  _setTitleWithShortcut('fe-m-duplicate',      'Rahmen duplizieren', _MOD_LABEL + 'D');
  _setTitleWithShortcut('fe-m-delete',         WandWords.say('Rahmen löschen — Bilder im Bildpool bleiben erhalten.'),
                        _IS_MAC_LIKE ? '⌫' : 'Entf');
  // Image actions — no keyboard shortcut wired; tooltips stay descriptive.
  _setTitleWithShortcut('fe-image-replace',
                        WandWords.say('Anderes Bild aus dem Bildpool wählen oder neues hochladen'), null);
  _setTitleWithShortcut('fe-image-remove',
                        WandWords.say('Bild aus diesem Rahmen entfernen — bleibt im Bildpool erhalten'), null);
})();

// ─── Empty-state forwarders ───
(function bindInspectorEmptyState() {
  const addBtn = document.getElementById('fe-empty-add-frame');
  if (addBtn) addBtn.addEventListener('click', () => {
    const real = document.getElementById('btn-add-frame');
    if (real) real.click();
  });
  const poolBtn = document.getElementById('fe-empty-open-image-pool');
  if (poolBtn) poolBtn.addEventListener('click', () => {
    if (window.WandImagePool && typeof WandImagePool.toggleStrip === 'function') {
      WandImagePool.toggleStrip(true);
    }
  });
})();

function renderMultiInspector() {
  const frames = _selectedFramesArray();
  if (frames.length < 2) return;

  // ── Header
  const titleEl = document.getElementById('fe-title');
  if (titleEl) titleEl.textContent = window.WandFull && WandFull.on() ? WandFull.manyTitle(frames.length) : `${frames.length} Rahmen ausgewählt`;
  const summaryEl = document.getElementById('fe-summary');
  const bbox = _selectionBoundsCm(frames);
  if (summaryEl && bbox) {
    summaryEl.textContent =
      `Auswahl: ${WandUnits.formatLength(bbox.width)} × ${WandUnits.formatLength(bbox.height)}`;
  }
  // Phase 2 — multi pills row (counts, lock state, type/group mix).
  if (typeof _renderInspectorPillsMulti === 'function') _renderInspectorPillsMulti(frames);

  // ── Lock + cluster status (via existing safety layer)
  const anyLocked = frames.some(f => f.locked);
  const alignStatus = (typeof canAlignSelection === 'function')
    ? canAlignSelection(frames) : { ok: true };
  const distStatus  = (typeof canDistributeSelection === 'function')
    ? canDistributeSelection(frames) : { ok: true };
  const moveStatus  = (typeof canMoveSelection === 'function')
    ? canMoveSelection(frames) : { ok: true };

  const showLocked   = anyLocked;
  const showCluster  = !anyLocked && (
    (alignStatus.reason === 'distanceRulesBlockAlignment') ||
    (distStatus.reason  === 'distanceRulesBlockAlignment') ||
    (moveStatus.reason  === 'lockedClusterFrames')
  );
  const lockedEl  = document.getElementById('fe-m-warn-locked');
  const clusterEl = document.getElementById('fe-m-warn-cluster');
  if (lockedEl)  lockedEl.style.display  = showLocked  ? 'block' : 'none';
  if (clusterEl) clusterEl.style.display = showCluster ? 'block' : 'none';

  // ── Align / Distribute button state
  const alignBlocked = !alignStatus.ok || anyLocked;
  document.querySelectorAll('#fe-multi-content [data-align]').forEach(btn => {
    btn.disabled = alignBlocked;
    btn.title    = alignBlocked
      ? (anyLocked ? 'Gesperrte Rahmen blockieren Ausrichtung'
                   : 'Fixierte Abstände blockieren Ausrichtung')
      : btn.dataset.alignTooltip || btn.title;
    if (!btn.dataset.alignTooltip) btn.dataset.alignTooltip = btn.title;
  });
  const distEnabled = frames.length >= 3 && distStatus.ok && !anyLocked;
  document.querySelectorAll('#fe-multi-content [data-distribute]').forEach(btn => {
    btn.disabled = !distEnabled;
    btn.title    = (frames.length < 3)
      ? 'Verteilen benötigt 3 oder mehr Rahmen'
      : (anyLocked ? 'Gesperrte Rahmen blockieren Verteilung'
                   : (!distStatus.ok ? 'Fixierte Abstände blockieren Verteilung'
                                      : btn.dataset.distTooltip || btn.title));
    if (!btn.dataset.distTooltip) btn.dataset.distTooltip = btn.title;
  });

  // Distribute hint visible only when fewer than 3 frames are selected —
  // otherwise the hint is misleading (the requirement is already met).
  const distHint = document.getElementById('fe-m-distribute-hint');
  if (distHint) distHint.style.display = (frames.length < 3) ? '' : 'none';

  // ── Size: Breite / Höhe — shared value (within 0.01 cm tolerance) or "Gemischt".
  // Tolerance absorbs floating-point noise (50 vs 50.0000001 vs 49.998) so the
  // field shows a shared 50.0 instead of falsely flipping to "Gemischt".
  const SIZE_TOLERANCE_CM = 0.01;
  const sharedW = _multiSharedNumber(frames, 'width',  SIZE_TOLERANCE_CM);
  const sharedH = _multiSharedNumber(frames, 'height', SIZE_TOLERANCE_CM);
  const inpW = document.getElementById('fe-m-width');
  const inpH = document.getElementById('fe-m-height');
  const sizeDisabled = anyLocked;
  if (inpW) {
    inpW.disabled = sizeDisabled;
    if (sharedW != null) WandUnits.setInputValue('fe-m-width', sharedW);
    else { WandUnits.setInputValue(inpW, null); inpW.placeholder = 'Gemischt'; }
  }
  if (inpH) {
    inpH.disabled = sizeDisabled;
    if (sharedH != null) WandUnits.setInputValue('fe-m-height', sharedH);
    else { WandUnits.setInputValue(inpH, null); inpH.placeholder = 'Gemischt'; }
  }

  // ── Position: bounding box top-left
  const inpX = document.getElementById('fe-m-x');
  const inpY = document.getElementById('fe-m-y');
  const posDisabled = anyLocked || !moveStatus.ok;
  if (inpX) { inpX.disabled = posDisabled; if (bbox) WandUnits.setInputValue('fe-m-x', bbox.x); }
  if (inpY) { inpY.disabled = posDisabled; if (bbox) WandUnits.setInputValue('fe-m-y', bbox.y); }

  // ── Frame type: shared value or "Gemischt"
  const sel = document.getElementById('fe-m-type');
  if (sel) {
    sel.disabled = anyLocked;
    // Rebuild options using the same source as the single-frame select
    let opts = '<option value="">– Kein Typ –</option>';
    if (window.WandFrameTypes) {
      const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
      const optFor = (t) => `<option value="${escHtml(t.id)}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)})</option>`;
      if (grouped.project.length) opts += `<optgroup label="Projekt">${grouped.project.map(optFor).join('')}</optgroup>`;
      if (grouped.user.length)    opts += `<optgroup label="Meine Library">${grouped.user.map(optFor).join('')}</optgroup>`;
      if (grouped.system.length)  opts += `<optgroup label="System">${grouped.system.map(optFor).join('')}</optgroup>`;
    }
    const sharedType = _multiSharedValue(frames, 'frameTypeId');
    if (sharedType === null) opts = '<option value="" disabled selected>Gemischt</option>' + opts;
    sel.innerHTML = opts;
    if (sharedType !== null) sel.value = sharedType || '';
  }

  // ── Status line
  const withImage  = frames.filter(f => frameHasImage(f)).length;
  const withoutImg = frames.length - withImage;
  const lockedN    = frames.filter(f => f.locked).length;
  const lockState  = lockedN === 0 ? 'Keine'
                    : lockedN === frames.length ? 'Alle'
                    : `${lockedN} von ${frames.length}`;
  const statusEl = document.getElementById('fe-m-status');
  if (statusEl) {
    statusEl.innerHTML =
      `<span class="fe-multi-status-row">Bilder: ${withImage} mit Bild · ${withoutImg} leer</span>` +
      `<span class="fe-multi-status-row">Gesperrt: ${lockState}</span>`;
  }

  // ── "Gruppe erstellen" guard: disable when all selected frames already
  // belong to the same group. Tiny check, no group-logic change.
  const groupBtn = document.getElementById('fe-m-group');
  if (groupBtn) {
    const groupOf = (fid) => {
      const groups = state.groups || [];
      for (const g of groups) {
        if (Array.isArray(g.frameIds) && g.frameIds.indexOf(fid) >= 0) return g.id;
      }
      return null;
    };
    const groupIds = frames.map(f => groupOf(f.id));
    const sameGroup = groupIds.length >= 2
      && groupIds[0] != null
      && groupIds.every(id => id === groupIds[0]);
    groupBtn.disabled = sameGroup;
    groupBtn.title    = sameGroup
      ? 'Diese Rahmen sind bereits in derselben Gruppe.'
      : 'Gruppe aus Auswahl erstellen';
  }

  // Phase 2 — group conflict awareness chip (above Aktionen).
  if (typeof _renderMultiGroupStatus === 'function') _renderMultiGroupStatus(frames);

  // Contextual "Fixierte Abstände" — internal + boundary rules for this selection.
  if (typeof _renderDistanceRulesMulti === 'function') _renderDistanceRulesMulti(frames);
}

// ─── Bind multi-inspector controls ONCE (idempotent via _wandBound markers) ───
(function bindMultiInspector() {
  const root = document.getElementById('fe-multi-content');
  if (!root || root._wandBound) return;
  root._wandBound = true;

  // Align / Distribute — go through existing functions which already use the safety layer.
  root.addEventListener('click', (e) => {
    const alignBtn = e.target.closest('[data-align]');
    if (alignBtn && !alignBtn.disabled) {
      if (typeof alignSelectedFramesOnce === 'function') alignSelectedFramesOnce(alignBtn.dataset.align);
      return;
    }
    const distBtn = e.target.closest('[data-distribute]');
    if (distBtn && !distBtn.disabled) {
      if (typeof distributeSelectedFramesOnce === 'function') distributeSelectedFramesOnce(distBtn.dataset.distribute);
      return;
    }
  });

  // Width / Height — apply to all selected frames if any is unlocked
  const onSize = (key, inputId) => {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    inp.addEventListener('change', () => {
      const frames = _selectedFramesArray();
      if (frames.length < 2) return;
      const cm = WandUnits.getInputValue(inputId);
      if (!isFinite(cm) || cm <= 0) { WandUnits.sayUnread(inp); renderMultiInspector(); return; }
      if (frames.some(f => f.locked)) {
        if (typeof showSelectionBlockedToast === 'function') {
          showSelectionBlockedToast({ message: 'Gesperrte Rahmen blockieren Grössenänderung.' });
        }
        renderMultiInspector(); return;
      }
      for (const f of frames) f[key] = cm;
      applyAndCommit();
      saveToHistory();
      refreshUI();
    });
  };
  onSize('width',  'fe-m-width');
  onSize('height', 'fe-m-height');

  // Position — bounding-box delta translation
  const onPos = (axis, inputId) => {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    inp.addEventListener('change', () => {
      const frames = _selectedFramesArray();
      if (frames.length < 2) return;
      const newVal = WandUnits.getInputValue(inputId);
      if (!isFinite(newVal)) { WandUnits.sayUnread(inp); renderMultiInspector(); return; }
      const status = (typeof canMoveSelection === 'function') ? canMoveSelection(frames) : { ok: true };
      if (!status.ok) {
        if (typeof showSelectionBlockedToast === 'function') showSelectionBlockedToast(status);
        renderMultiInspector(); return;
      }
      const bbox = _selectionBoundsCm(frames);
      if (!bbox) return;
      const delta = newVal - bbox[axis];
      if (Math.abs(delta) < 1e-6) return;
      for (const f of frames) f[axis] += delta;
      const asked = _askedNow(frames.map(f => f.id)), onto = _ontoNow();
      applyAndCommit([...asked.keys()], false, true);        // they stop at a window, a door or a sofa, as a single one does (GR-1, DR-3); its rules hold it, and that is said
      saveToHistory();
      refreshUI();
      const why = _notThere(asked) || onto();
      if (why) sayAfter(why);
    });
  };
  onPos('x', 'fe-m-x');
  onPos('y', 'fe-m-y');

  // Frame type — apply to all selected frames after a confirmation
  const sel = document.getElementById('fe-m-type');
  if (sel) sel.addEventListener('change', () => {
    const frames = _selectedFramesArray();
    if (frames.length < 2) return;
    const typeId = sel.value;
    if (!typeId) return;
    if (frames.some(f => f.locked)) {
      if (typeof showSelectionBlockedToast === 'function') {
        showSelectionBlockedToast({ message: 'Gesperrte Rahmen blockieren Rahmentyp-Wechsel.' });
      }
      renderMultiInspector(); return;
    }
    WandDialogs.confirm(`Rahmentyp auf ${frames.length} Rahmen anwenden?\n\nMasse und Aufhängung werden übernommen.`, { ok: 'Rahmentyp anwenden' }, () => {
      _putType(frames, some => { for (const f of some) applyTypeToFrame(f, typeId, f.orientation); }, 'Der Rahmentyp ist übernommen.');
      saveToHistory();
      refreshUI();
    }, () => renderMultiInspector());
  });

  // Cluster warning button
  const clusterBtn = document.getElementById('fe-m-warn-cluster-btn');
  if (clusterBtn) clusterBtn.addEventListener('click', () => {
    if (typeof selectEntireDistanceCluster === 'function') selectEntireDistanceCluster();
  });

  // Aktionen
  const groupBtn = document.getElementById('fe-m-group');
  if (groupBtn) groupBtn.addEventListener('click', () => {
    if (typeof createGroupFromSelection === 'function') createGroupFromSelection();
  });
  const dupBtn = document.getElementById('fe-m-duplicate');
  if (dupBtn) dupBtn.addEventListener('click', () => {
    if (typeof duplicateSelectedFrames === 'function') duplicateSelectedFrames();
  });
  const delBtn = document.getElementById('fe-m-delete');
  if (delBtn) delBtn.addEventListener('click', () => {
    if (typeof deleteSelectedFrames === 'function') deleteSelectedFrames();
  });
})();

const WALL_SIZE_CM = { width: [50, 2000], height: [50, 1000] };

/** What is wrong with a size: { field: 'width' | 'height', text }, or null. */
function wallSizeProblem(width, height) {
  const bad = [['width', width, 'Breite'], ['height', height, 'Höhe']].find(([k, v]) => !(v >= WALL_SIZE_CM[k][0] && v <= WALL_SIZE_CM[k][1]) && v !== state.wall[k]);
  if (!bad) return null;
  const [lo, hi] = WALL_SIZE_CM[bad[0]].map(v => WandUnits.formatLength(v, 0));
  return { field: bad[0], text: `Die ${bad[2]} der Wand muss zwischen ${lo} und ${hi} liegen.` };
}

// ---- The floor stays (job 23) ------------------------------
// Everything is saved from the top of the wall, but a room is measured from its floor: a sofa stands there, a hole
// is so many cm above it. So when the height changes, all of it moves along with the floor. What belongs to the
// ceiling stays there: the gallery rail, and rules that say "from the ceiling" (the solver sees to them).

/** A layout (the live state, a parked idea, an old undo step) from a wall `from` cm high to one `to` cm high. */
function layoutToHeight(o, from, to) {
  const dy = to - from;
  if (!dy || !o) return;
  // The guide "Wandmitte" is the new middle, and pictures fixed to it go with it.
  const middle = new Set((o.guides || []).filter(g => g.type === 'wall-center' && g.orientation === 'horizontal').map(g => g.id));
  const onMiddle = new Set((o.guideLocks || []).filter(l => l.enabled && middle.has(l.guideId)).map(l => l.frameId));
  for (const f of o.frames || []) f.y += onMiddle.has(f.id) ? dy / 2 : dy;
  for (const g of o.guides || []) if (g.orientation === 'horizontal') g.position += middle.has(g.id) ? dy / 2 : dy;
}

/** The ideas that are not on the wall. Also after undo and redo of a height: the ideas are no part of a step (variants-ui.js). */
function parkedIdeasToHeight(from, to) {
  for (const v of state.variants || []) if (v.layout) layoutToHeight(v.layout, from, to);
}

/** Furniture, doors, outlets, the stairs and measured lines of the open wall. A line above the new ceiling is gone. */
function wallThingsToHeight(from, to) {
  const wall = state.wall, dy = to - from, sc = wall.staircase;
  for (const z of wall.zones || []) z.y += dy;
  if (sc) for (const k of ['startYcm', 'endYcm']) if (Number.isFinite(sc[k])) sc[k] += dy;
  wall.datums = (wall.datums || []).map(d => (d.orientation === 'horizontal' ? { ...d, positionCm: d.positionCm + dy } : d)).filter(d => d.positionCm >= 0);
}

/** Pictures that reach over the ceiling after a change of the height: they stay where they are, the app says which. */
function tooHighText() {
  const names = state.frames.filter(f => f.y < -0.05 || (window.WandShape && WandShape.over(f).cm)).map(f => WandChecks.called(f));
  if (!names.length) return '';
  if (names.length === 1) return `${names[0]} hängt zu hoch und ragt über die Decke. Häng es tiefer.`;
  const shown = names.slice(0, 3), rest = names.length - shown.length;
  return rest ? `${shown.join(', ')} und ${rest} weitere hängen zu hoch und ragen über die Decke. Häng sie tiefer.`
    : `${shown.slice(0, -1).join(', ')} und ${shown[shown.length - 1]} hängen zu hoch und ragen über die Decke. Häng sie tiefer.`;
}

/**
 * Size of the open wall, in one undo step. Refuses what cannot be a wall and says why; changes nothing then.
 * @param {boolean} [sure]  somebody says so about the width: it was typed or confirmed. A new width always is, the one
 *   that stands there already only when the caller knows. Kept as wall.widthConfirmed (home-ready.js asks for it).
 * @param {boolean} [step]  a tap on − or +: no measurement. It says nothing about another width somebody measured: that one stays and counts (WB-2).
 * @returns {boolean} the wall has this size now
 */
function setWallSize(width, height, sure = width !== state.wall.width, step = false) {
  const bad = wallSizeProblem(width, height);
  if (bad) { showRuleToast(bad.text); return false; }
  const same = width === state.wall.width && height === state.wall.height;
  if (!same && !WandPlan.allowWallSize(width, height)) return false;
  const newWidth = width !== state.wall.width, fromLeft = newWidth ? WandZones.list(state).filter(z => WandMounting.fromLeft(z)) : [];
  const told = sure && !step && WandMounting.widthTold(width);                   // the answer to another width that was measured in "Aufhängen"
  if (same && !told && (!sure || state.wall.widthConfirmed === width)) return true;      // `told`: a new answer is a step of its own, also when that width had been confirmed before
  for (const z of fromLeft) if (z.from && z.from.right !== undefined) { const { right, ...rest } = z.from; if (Object.keys(rest).length) z.from = rest; else delete z.from; }      // measured from the left at the wall: that figure from the right was of a wall that is not so wide (KW-4)
  const was = state.wall.height, before = state.wall.width, kept = same ? [] : WandZones.list(state).map(z => [z, WandZones.kept(z, state.wall)]).filter(q => q[1]).map(([z, k]) => [z, k, WandZones.unmet(z, k, state.wall), WandZones.sides(z, state.wall).top]), went = [], atEdge = [], inWay = [], inSlope = [];
  const places = new Map(WandZones.list(state).map(z => [z.id, { x: z.x, y: z.y, width: z.width, height: z.height }]));
  const apart = window.WandRoom ? WandRoom.closingGap(state, state.activeWallId) : 0;
  if (sure) state.wall.widthConfirmed = width;
  state.wall.width = width; state.wall.height = height;
  if (was !== height) {
    layoutToHeight(state, was, height); wallThingsToHeight(was, height); parkedIdeasToHeight(was, height);
    if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;        // both remember heights of the old wall
  }
  for (const [z, figures, stuck, up] of kept) {                                       // measured from the right or the ceiling: that figure stays (zones.js)
    const old = { x: z.x, y: z.y }, how = WandZones.keep(z, figures, state.wall, stuck);
    if (!how) continue;
    (how === 'edge' ? atEdge : went).push(z); inWay.push([z, old]);
    const now = WandZones.sides(z, state.wall);
    if (now.slope && now.top < -0.05 && now.top < up - 0.05) inSlope.push(z);
  }
  if (width < before && window.WandReady) WandReady.narrowed();
  if (!same) fitView();
  applyAndCommit();
  saveToHistory();
  refreshAll();
  const card = document.getElementById('home-ready'), seen = !!window.WandReady && WandReady.seen();      // in "Dein Raum" the card is there but not seen
  const high = was !== height && !(seen && card && card.dataset.ask === 'outside') && tooHighText();      // that card names the same pictures and leads there (MZ-2)
  // A narrower wall leaves pictures or furniture outside: the card says it (home-ready.js); where none is seen, a message does (always in "Dein Raum"). What it says about the ceiling is not said twice.
  const side = !same && width < before && WandChecks.onlyWarns() && window.WandReady && !WandReady.seen() ? WandReady.outsideText(high ? ['top', 'slope'] : []) : '';
  // What went along may lie on a hole now, over another built-in thing or in the slope: that comes first, no card names it. In Zuhause; the Galerie has its checks beside the wall.
  const home = !!window.WandHome && WandHome.on(), moved = inWay.map(q => q[0]);
  const first = [home ? WandRoomPage.allInTheWay(inWay) : '', home ? WandZones.meetingText(WandZones.meeting(moved, WandZones.list(state), places)) : '', inSlope.length ? `${WandZones.names(inSlope)} ${inSlope.length === 1 ? 'ragt' : 'ragen'} jetzt in die Schräge.` : ''].filter(Boolean).join(' ');
  const gap = window.WandRoomUI ? WandRoomUI.gapNews(apart) : '';      // a closed room whose walls do not meet any more (NR-5)
  const along = WandZones.keptText(went, atEdge, !!(first || high || side || gap)), text = [first, along, high, side, gap].filter(Boolean).join(' ');
  setWallSize.said = [first, along, gap].filter(Boolean).join(' ');      // all but the pictures: "Aufhängen" says it on its own screen and calls the pictures as it does there
  if (text) showRuleToast(text, went.length || atEdge.length ? Math.min(12000, 300 * text.split(' ').length) : 0);      // several things at once: time to read them
  return true;
}

// The small arrows of the field and the arrow keys are a step, not a measurement; typing has an `inputType`. A digit typed and deleted again
// brings no `change`: leaving the field forgets it, else the next step would count as typed.
['wall-width','wall-height'].forEach(id => {
  document.getElementById(id).addEventListener('input', e => { if (e.inputType) e.target.dataset.typed = '1'; else delete e.target.dataset.typed; });
  document.getElementById(id).addEventListener('blur', e => { delete e.target.dataset.typed; });      // after `change`
  document.getElementById(id).addEventListener('change', () => {
    const at = (el, now) => { const t = document.getElementById(el); return t.value.trim() === '' ? NaN : WandUnits.getInputValueOr(t, now); };
    const w = at('wall-width', state.wall.width), field = document.getElementById('wall-width'), typed = field.dataset.typed; delete field.dataset.typed;
    setWallSize(w, at('wall-height', state.wall.height), w !== state.wall.width, !typed);
    updateWallDimInputs();                               // what counts stands in the field, also after a refusal
  });
});


// ---------------------------------------------------------------------------
// SELECTION-BASED LAYOUT ACTIONS
// ---------------------------------------------------------------------------

function getSelectedFrames() {
  return state.frames.filter(f => state.selectedFrameIds.has(f.id));
}

function detectGapDirection(fA, fB) {
  const eA = frameEdges(fA), eB = frameEdges(fB);
  const hGap = Math.abs(eB.left - eA.right);
  const vGap = Math.abs(eB.top - eA.bottom);
  const hOverlap = !(eA.right <= eB.left || eB.right <= eA.left);
  const vOverlap = !(eA.bottom <= eB.top || eB.bottom <= eA.top);
  if (vOverlap && !hOverlap) return 'h';
  if (hOverlap && !vOverlap) return 'v';
  return hGap < vGap ? 'h' : 'v';
}

function getCurrentGapValue(fA, fB, direction) {
  const eA = frameEdges(fA), eB = frameEdges(fB);
  if (direction === 'h') {
    // left frame = A
    return fA.x < fB.x ? eB.left - eA.right : eA.left - eB.right;
  }
  return fA.y < fB.y ? eB.top - eA.bottom : eA.top - eB.bottom;
}

// One-time alignment: move frames to match anchor, no constraint created
function alignSelectedFramesOnce(type) {
  const frames = getSelectedFrames();
  if (frames.length < 2) return;

  // Distance-lock safety check
  const status = canAlignSelection(frames);
  if (!status.ok) { showSelectionBlockedToast(status); closeFloatingMenus(); return; }

  // Anchor = top-left-most frame
  const anchor = [...frames].sort((a, b) => (a.y + a.x) - (b.y + b.x))[0];
  const ae = frameEdges(anchor);
  const movedIds = [];                                      // the anchor among them: a rule must not carry it off, or the others line up with a place it has left (RG-5)
  let skippedLocked = 0;
  const was = _framePlaces();
  for (const f of frames) {
    if (f.id === anchor.id) continue;
    if (f.locked) { skippedLocked++; continue; }
    switch (type) {
      case 'ALIGN_TOP':      f.y = ae.top; break;
      case 'ALIGN_BOTTOM':   f.y = ae.bottom - f.height; break;
      case 'ALIGN_LEFT':     f.x = ae.left; break;
      case 'ALIGN_RIGHT':    f.x = ae.right - f.width; break;
      case 'ALIGN_CENTER_H': f.x = ae.centerX - f.width / 2; break;
      case 'ALIGN_CENTER_V': f.y = ae.centerY - f.height / 2; break;
    }
    movedIds.push(f.id);
  }
  if (movedIds.length === 0) {
    showRuleToast('Gesperrte Bilder übersprungen.');
    return;
  }
  movedIds.unshift(anchor.id);
  const asked = _askedNow(movedIds);
  applyAndCommit(movedIds);
  saveToHistory();
  refreshUI();
  _flyBack(was);
  closeFloatingMenus();
  const labels = {
    ALIGN_TOP: 'Oberkanten', ALIGN_BOTTOM: 'Unterkanten',
    ALIGN_LEFT: 'Linke Kanten', ALIGN_RIGHT: 'Rechte Kanten',
    ALIGN_CENTER_H: 'Horizontale Mitten', ALIGN_CENTER_V: 'Vertikale Mitten',
  };
  let msg = _notThere(asked) || `${labels[type] || type} ausgerichtet.`;
  if (skippedLocked) msg += ` (${skippedLocked} gesperrt)`;
  sayAfter(msg);
}

// Center single frame on wall (one-time, no constraint)
function centerFrameOnWallOnce(frameId) {
  const f = getFrame(frameId);
  if (!f) return;
  if (f.locked) { showRuleToast('Bild ist gesperrt.'); return; }
  const was = _framePlaces();
  f.x = (state.wall.width - f.width) / 2;
  applyAndCommit([f.id]);
  saveToHistory();
  refreshUI();
  _flyBack(was);
  sayAfter([Math.abs(f.x + f.width / 2 - state.wall.width / 2) < 0.05 ? `${WandChecks.title(f)} horizontal auf Wandmitte.` : _notThatFar(f), WandChecks.saidAt(state, [f.id])].filter(Boolean).join(' '));
}

function centerFrameOnWallVerticalOnce(frameId) {
  const f = getFrame(frameId);
  if (!f) return;
  if (f.locked) { showRuleToast('Bild ist gesperrt.'); return; }
  const was = _framePlaces();
  f.y = (state.wall.height - f.height) / 2;
  // Re-enforce staircase lock (overrides vertical centering)
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit([f.id]);
  saveToHistory();
  refreshUI();
  _flyBack(was);
  sayAfter([Math.abs(f.y + f.height / 2 - state.wall.height / 2) < 0.05 ? `${WandChecks.title(f)} vertikal auf Wandmitte.` : _notThatHigh(f), WandChecks.saidAt(state, [f.id])].filter(Boolean).join(' '));
}

// Legacy: create persistent alignment constraints (kept for manual rule form)
function createAlignmentRuleFromSelection(type, frames) {
  if (frames.length < 2) return;
  const tried = _ruleTried();
  for (let i = 1; i < frames.length; i++) {
    const fA = frames[i - 1], fB = frames[i];
    const label = describeLayoutRule(type, fA, fB);
    state.constraints.push({
      id: 'c' + state.nextConstraintId++,
      type, priority: 1,
      frameA: fA.id, frameB: fB.id,
      value: 0, userLabel: label, enabled: true,
    });
  }
  applyAndCommit();
  if (tried()) return;
  saveToHistory();
  refreshAll();
  showRuleToast(`${describeLayoutAction(type)} – ${frames.length} Bilder`);
}

function createGapRuleFromSelection(frames) {
  // Use central safety check
  const status = canCreateDistanceRule(frames);
  if (!status.ok) {
    showSelectionBlockedToast(status);
    return;
  }

  const fA = frames[0], fB = frames[1];
  const dir = detectGapDirection(fA, fB);
  const sorted = dir === 'h'
    ? (fA.x <= fB.x ? [fA, fB] : [fB, fA])
    : (fA.y <= fB.y ? [fA, fB] : [fB, fA]);
  const cType = dir === 'h' ? 'GAP_H' : 'GAP_V';
  const gap = getCurrentGapValue(sorted[0], sorted[1], dir);
  const dirLabel = dir === 'h' ? 'horizontal' : 'vertikal';
  const label = `${sorted[0].name} → ${sorted[1].name} · ${WandUnits.formatLength(gap)} ${dirLabel}`;

  const now = { type: cType, priority: 2, frameA: sorted[0].id, frameB: sorted[1].id, value: parseFloat(gap.toFixed(1)), userLabel: label, enabled: true };
  const off = findExistingDistanceRuleBetween(fA.id, fB.id, dir, false);          // released before ("Regel lösen"): the same one is on again, with the distance of now
  const tried = _ruleTried();
  if (off) Object.assign(off, now);
  else state.constraints.push({ id: 'c' + state.nextConstraintId++, ...now });

  applyAndCommit();
  if (tried()) return;
  saveToHistory();
  refreshAll();
  showRuleToast(WandWords.say('Abstand als Layout-Regel gespeichert.'));
}

// Legacy internal helper, not exposed in UI.
function createSingleFrameRule(type, frame, value) {
  let label = '';
  let priority = 2;
  if (type === 'WALL_CENTER_H') {
    label = `${frame.name} auf Wand zentriert`;
  } else if (type === 'FIXED_BOTTOM_FLOOR') {
    label = `${frame.name} UK ${WandUnits.formatLength(value, 0)} v. Boden`;
  } else if (type === 'FIXED_TOP_CEILING') {
    label = `${frame.name} OK ${WandUnits.formatLength(value, 0)} v. Decke`;
  }
  const tried = _ruleTried();
  state.constraints.push({
    id: 'c' + state.nextConstraintId++,
    type, priority,
    frameA: frame.id, frameB: null,
    value: value || 0, userLabel: label, enabled: true,
  });
  applyAndCommit();
  if (tried()) return;
  saveToHistory();
  refreshAll();
  showRuleToast(`Regel erstellt: ${label}`);
}

// ---------------------------------------------------------------------------
// Phase 4 rule types (EQUAL_GAPS, SYMMETRIC, CENTER_AT, MIN_DIST_EDGE)
// ---------------------------------------------------------------------------

// The height comes from the project's centre line (centre-line.js).

function _isKiwiOnlyRule(rule) {
  return WandRules.KIWI_ONLY.has(rule.type) || (rule.type === 'CENTER_AT_FLOOR' && !!rule.frameB);
}

function _pushRules(rules, message) {
  const tried = _ruleTried();
  for (const r of rules) {
    state.constraints.push({ id: 'c' + state.nextConstraintId++, priority: 2, enabled: true,
                             value: 0, frameB: null, ...r });
  }
  applyAndCommit();
  if (tried()) return;
  saveToHistory();
  refreshAll();
  const legacyHint = window.WandSolver && WandSolver.getSolverId(state) !== 'kiwi' && rules.some(_isKiwiOnlyRule);
  const msg = legacyHint
    ? `${message} Sie wird nur mit dem Cassowary-Löser angewendet (Projekt → Einstellungen → Regel-Löser).`
    : message;
  if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(msg);
}

/** Equal gaps along a row/column: gap(f1,f2) = gap(f2,f3) = … (3+ frames). */
function createEqualGapsRules(frames, dir) {
  if (frames.length < 3) return;
  const h = dir === 'h';
  const sorted = [...frames].sort((a, b) => h ? a.x - b.x : a.y - b.y);
  const rules = [];
  for (let i = 1; i < sorted.length - 1; i++) {
    const [p, q, r] = [sorted[i - 1], sorted[i], sorted[i + 1]];
    rules.push({ type: h ? 'EQUAL_GAPS_H' : 'EQUAL_GAPS_V', frameA: p.id, frameB: q.id, frameC: q.id, frameD: r.id,
                 userLabel: `${p.name} → ${q.name} = ${q.name} → ${r.name} (${h ? 'horizontal' : 'vertikal'})` });
  }
  _pushRules(rules, `Gleiche Abstände: ${rules.length} Regel${rules.length > 1 ? 'n' : ''} gespeichert.`);
}

/** 2 frames: mirrored around the wall centre. 3 frames: outer two around the middle one. */
function createSymmetryRule(frames) {
  const sorted = [...frames].sort((a, b) => a.x - b.x);
  if (sorted.length === 2) {
    const [a, b] = sorted;
    _pushRules([{ type: 'SYMMETRIC_H', frameA: a.id, frameB: b.id, userLabel: `${a.name} ↔ ${b.name} symmetrisch zur Wandmitte` }],
               'Symmetrie zur Wandmitte gespeichert.');
  } else if (sorted.length === 3) {
    const [a, m, b] = sorted;
    _pushRules([{ type: 'SYMMETRIC_H', frameA: a.id, frameB: b.id, frameC: m.id, userLabel: `${a.name} ↔ ${b.name} symmetrisch um ${m.name}` }],
               `Symmetrie um ${m.name} gespeichert.`);
  }
}

/** Centre of one frame, or of the selection's vertical span, at a height above the floor. */
function createCenterAtRule(frames, heightCm = WandCentreLine.get(state)) {
  if (!frames.length) return;
  const h = WandUnits.formatLength(heightCm, 0);
  if (frames.length === 1) {
    const f = frames[0];
    _pushRules([{ type: 'CENTER_AT_FLOOR', frameA: f.id, value: heightCm, userLabel: `${f.name} Mitte auf ${h}` }],
               `Mitte von ${WandChecks.title(f)} auf ${h} gespeichert.`);
    return;
  }
  const top = frames.reduce((p, q) => q.y < p.y ? q : p);
  const bottom = frames.reduce((p, q) => (q.y + q.height) > (p.y + p.height) ? q : p);
  _pushRules([{ type: 'CENTER_AT_FLOOR', frameA: top.id, frameB: bottom.id, value: heightCm,
                userLabel: `Mitte ${top.name} … ${bottom.name} auf ${h}` }],
             `Mitte der Auswahl auf ${h} gespeichert.`);
}

/** Keep at least the current distance to an edge (frame nearest that edge). */
function createMinEdgeRule(frames, edge = 'top') {
  if (!frames.length) return;
  const W = state.wall.width, H = state.wall.height;
  const dist = f => edge === 'top' ? f.y : edge === 'bottom' ? H - (f.y + f.height)
                  : edge === 'left' ? f.x : W - (f.x + f.width);
  const f = frames.reduce((p, q) => dist(q) < dist(p) ? q : p);
  const value = Math.max(0, Math.floor(dist(f) * 10) / 10);
  _pushRules([{ type: 'MIN_DIST_EDGE', frameA: f.id, edge, value,
                userLabel: `${f.name} ≥ ${WandUnits.formatLength(value)} zur ${WandRules.EDGE_LABEL[edge]}` }],
             `Mindestabstand ${WandUnits.formatLength(value)} zur ${WandRules.EDGE_LABEL[edge]} gespeichert.`);
}

function centerSelectionOnWall(frames) {
  if (!frames.length) return;
  // Distance-lock safety check
  const status = canCenterSelectionOnWall(frames);
  if (!status.ok) { showSelectionBlockedToast(status); return; }
  const movable = frames.filter(f => !f.locked);
  if (movable.length === 0) { showRuleToast('Alle Bilder gesperrt.'); return; }
  const minX = Math.min(...frames.map(f => f.x));
  const maxX = Math.max(...frames.map(f => f.x + f.width));
  const groupW = maxX - minX;
  const offset = (state.wall.width - groupW) / 2 - minX;
  const was = _framePlaces(), movedIds = movable.map(f => { f.x += offset; return f.id; }), asked = _askedNow(movedIds);
  applyAndCommit(movedIds);
  saveToHistory();
  refreshUI();
  _flyBack(was);
  sayAfter(_notThere(asked) || `${movable.length} Bilder auf Wand zentriert.`);
}

function centerSelectedGroupOnWallOnce() {
  // If a group is active, also check group movement safety (cross-boundary distance rules)
  if (state.selectedGroupId) {
    const gStatus = canMoveGroup(state.selectedGroupId);
    if (!gStatus.ok) { showRuleToast(gStatus.message); closeFloatingMenus(); return; }
  }
  centerSelectionOnWall(getSelectedFrames());
  closeFloatingMenus();
}

function distributeSelectedFramesOnce(direction) {
  const frames = getSelectedFrames();
  // Distance-lock safety check
  const status = canDistributeSelection(frames);
  if (!status.ok) { showSelectionBlockedToast(status); closeFloatingMenus(); return; }
  applyDistributeAction(frames, direction);
  closeFloatingMenus();
}

function applyDistributeAction(frames, direction) {
  if (frames.length < 3) return;
  const sorted = [...frames];
  if (direction === 'h') {
    sorted.sort((a, b) => a.x - b.x);
    const first = sorted[0], last = sorted[sorted.length - 1];
    const totalFrameW = sorted.reduce((s, f) => s + f.width, 0);
    const totalSpan = (last.x + last.width) - first.x;
    const gap = (totalSpan - totalFrameW) / (sorted.length - 1);
    let cx = first.x + first.width;
    for (let i = 1; i < sorted.length - 1; i++) {
      sorted[i].x = cx + gap;
      cx = sorted[i].x + sorted[i].width;
    }
  } else {
    sorted.sort((a, b) => a.y - b.y);
    const first = sorted[0], last = sorted[sorted.length - 1];
    const totalFrameH = sorted.reduce((s, f) => s + f.height, 0);
    const totalSpan = (last.y + last.height) - first.y;
    const gap = (totalSpan - totalFrameH) / (sorted.length - 1);
    let cy = first.y + first.height;
    for (let i = 1; i < sorted.length - 1; i++) {
      sorted[i].y = cy + gap;
      cy = sorted[i].y + sorted[i].height;
    }
  }
  // Middle frames were moved; first and last are held where they are (RG-5)
  const movedIds = [sorted[0], sorted.at(-1), ...sorted.slice(1, -1)].map(f => f.id), asked = _askedNow(movedIds);
  applyAndCommit(movedIds);
  saveToHistory();
  refreshUI();
  sayAfter(_notThere(asked) || `${frames.length} Bilder gleichmässig verteilt`);
}

function describeLayoutRule(type, fA, fB) {
  const names = [fA, fB].filter(Boolean).map(f => f.name).join(' & ');
  const labels = {
    ALIGN_TOP: 'Oberkante ausrichten',
    ALIGN_BOTTOM: 'Unterkante ausrichten',
    ALIGN_LEFT: 'Linke Kante ausrichten',
    ALIGN_RIGHT: 'Rechte Kante ausrichten',
    ALIGN_CENTER_V: 'Vertikale Mitte ausrichten',
    ALIGN_CENTER_H: 'Horizontale Mitte ausrichten',
  };
  return `${labels[type] || type}: ${names}`;
}

function describeLayoutAction(type) {
  const labels = {
    ALIGN_TOP: 'Oberkanten ausgerichtet',
    ALIGN_BOTTOM: 'Unterkanten ausgerichtet',
    ALIGN_LEFT: 'Linke Kanten ausgerichtet',
    ALIGN_RIGHT: 'Rechte Kanten ausgerichtet',
    ALIGN_CENTER_V: 'Vertikale Mitten ausgerichtet',
    ALIGN_CENTER_H: 'Horizontale Mitten ausgerichtet',
  };
  return labels[type] || type;
}

/** `ms`: it stays at least so long. */
function showRuleToast(msg, ms = 0) {
  // One toast surface for the whole app (image-strip-toast.js). The old
  // #layout-rule-toast below sits in a hidden legacy section — messages
  // written there never reached the screen.
  const back = _unsaid(msg);
  if (back && back.rules.length) { sayHeld({ text: `${msg} ${back.text}`, rules: back.rules }); return; }
  if (window.showAppToast) { showAppToast(msg, ms); return; }
  const el = document.getElementById('layout-rule-toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  el.style.opacity = '1';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => { el.style.display = 'none'; el.style.opacity = '1'; }, 300);
  }, 3000);
}


// → distance-cluster.js



// → groups.js

// ---------------------------------------------------------------------------
// FLOATING CANVAS CONTROLS
// ---------------------------------------------------------------------------

// Zoom steps anchor on the centre of the view (they used to scale around
// the wall's top-left corner, so the wall slid away) and glide there.
function zoomIn()  { zoomByAtCenter(1.2); }
function zoomOut() { zoomByAtCenter(1 / 1.2); }
function setZoomTo100() {
  state.view.zoom = 1.5 / state.view.pxPerCm;   // pxPerCm was set by fitView; 1.5 is the base scale
  state.view.userAdjusted = true;
  render(); renderFloatingControls();
}
function resetView() {
  fitView();
}
function centerSelectionInView() {
  const frames = getSelectedFrames();
  if (!frames.length) { fitView(); return; }
  state.view.userAdjusted = true;
  const wrapper = document.getElementById('svg-wrapper');
  if (!wrapper) return;
  const W = wrapper.clientWidth, H = wrapper.clientHeight;
  const minX = Math.min(...frames.map(f => f.x));
  const maxX = Math.max(...frames.map(f => f.x + f.width));
  const minY = Math.min(...frames.map(f => f.y));
  const maxY = Math.max(...frames.map(f => f.y + f.height));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const s = state.view.pxPerCm * state.view.zoom;
  state.view.panX = W / 2 - cx * s;
  state.view.panY = H / 2 - cy * s;
  render(); renderFloatingControls();
}
// alias kept for onclick references
function centerSelection() { centerSelectionInView(); }

function getZoomPercent() {
  return Math.round(state.view.zoom * state.view.pxPerCm / 1.5 * 100);
}

// ---------------------------------------------------------------------------
// RIGHT SIDEBAR: SELECTION ALIGNMENT PANEL
// ---------------------------------------------------------------------------


function renderSelectionAlignPanel() {
  const section = document.getElementById('section-selection-actions');
  if (!section) return;

  const frames = getSelectedFrames();
  const n = frames.length;

  if (n === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = '';
  let html = '';

  if (n === 1) {
    const f = frames[0];
    const disabled = f.locked ? ' disabled' : '';
    html += '<div class="align-section-label">Ausrichten</div>';
    html += '<div class="align-single-actions">';
    html += `<button class="align-single-btn"${disabled} onclick="centerFrameOnWallOnce(${jsArg(f.id)})" title="Horizontal auf Wandmitte">${_alignIcons.centerH}<span>Horizontal auf Wandmitte</span></button>`;
    html += `<button class="align-single-btn"${disabled} onclick="centerFrameOnWallVerticalOnce(${jsArg(f.id)})" title="Vertikal auf Wandmitte">${_alignIcons.centerV}<span>Vertikal auf Wandmitte</span></button>`;
    // Safe zone alignment if safe zone guides exist
    const szGuides = (state.guides || []).filter(g => g.type === 'safe-zone');
    if (szGuides.length > 0) {
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'left')" title="An Randabstand links">${WandIcons.svg('align-left', 16)} An Randabstand links</button>`;
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'right')" title="An Randabstand rechts">${WandIcons.svg('align-right', 16)} An Randabstand rechts</button>`;
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'top')" title="An Randabstand oben">${WandIcons.svg('align-top', 16)} An Randabstand oben</button>`;
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'bottom')" title="An Randabstand unten">${WandIcons.svg('align-bottom', 16)} An Randabstand unten</button>`;
    }
    html += '</div>';
  }

  if (n >= 2) {
    // Check if alignment/distribute are blocked by distance rules
    const alignStatus = canAlignSelection(frames);
    const alignDisabled = !alignStatus.ok && alignStatus.reason === 'distanceRulesBlockAlignment';
    const alignAttr = alignDisabled ? ' disabled style="opacity:0.35;cursor:not-allowed"' : '';
    const alignTitle = alignDisabled ? 'Fixierte Abstände blockieren Ausrichtung' : '';

    html += '<div class="align-section-label">Ausrichten</div>';
    html += '<div class="align-btn-row">';
    html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_LEFT')" title="${alignTitle || 'Linke Kanten ausrichten'}">${_alignIcons.alignLeft}</button>`;
    html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_CENTER_H')" title="${alignTitle || 'Horizontal mittig ausrichten'}">${_alignIcons.alignCenterX}</button>`;
    html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_RIGHT')" title="${alignTitle || 'Rechte Kanten ausrichten'}">${_alignIcons.alignRight}</button>`;
    html += '<span style="width:6px"></span>';
    html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_TOP')" title="${alignTitle || 'Oberkanten ausrichten'}">${_alignIcons.alignTop}</button>`;
    html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_CENTER_V')" title="${alignTitle || 'Vertikal mittig ausrichten'}">${_alignIcons.alignCenterY}</button>`;
    html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_BOTTOM')" title="${alignTitle || 'Unterkanten ausrichten'}">${_alignIcons.alignBottom}</button>`;
    html += '</div>';
  }

  if (n >= 3) {
    const distribStatus = canDistributeSelection(frames);
    const distribDisabled = !distribStatus.ok && distribStatus.reason === 'distanceRulesBlockAlignment';
    const distribAttr = distribDisabled ? ' disabled style="opacity:0.35;cursor:not-allowed"' : '';

    html += '<div class="align-section-label">Verteilen</div>';
    html += '<div class="align-btn-row">';
    html += `<button class="align-btn align-btn-wide"${distribAttr} onclick="distributeSelectedFramesOnce('h')" title="Horizontal verteilen">${_alignIcons.distribH} H</button>`;
    html += `<button class="align-btn align-btn-wide"${distribAttr} onclick="distributeSelectedFramesOnce('v')" title="Vertikal verteilen">${_alignIcons.distribV} V</button>`;
    html += '</div>';
  }

  if (n >= 2) {
    html += '<div class="align-section-label">Abstand</div>';
    html += '<div class="align-btn-row">';
    if (n === 2) {
      const gapStatus = canCreateDistanceRule(frames);
      if (gapStatus.ok) {
        html += `<button class="align-btn align-btn-gap" onclick="createGapRuleFromSelection(getSelectedFrames())" title="${WandWords.say('Aktuellen Abstand als Layout-Regel speichern')}">${_alignIcons.gap} Abstand fixieren</button>`;
      } else if (gapStatus.reason === 'duplicateDistanceRule') {
        html += `<button class="align-btn align-btn-gap" disabled style="opacity:0.35;cursor:not-allowed" title="Zwischen diesen Bildern ist bereits ein Abstand fixiert">${_alignIcons.gap} Abstand bereits fixiert</button>`;
      } else {
        html += `<button class="align-btn align-btn-gap" disabled style="opacity:0.35;cursor:not-allowed" title="${escHtml(gapStatus.message)}">${_alignIcons.gap} Abstand fixieren</button>`;
      }
    } else {
      html += `<button class="align-btn align-btn-gap" disabled title="Nur für genau 2 Bilder. Für 3+ Bilder: Gruppe erstellen." style="opacity:0.35;cursor:not-allowed">${_alignIcons.gap} Abstand fixieren</button>`;
    }
    html += '</div>';
  }

  // Distance cluster warning
  if (n >= 1) {
    const selIds = new Set(frames.map(f => f.id));
    const rulesInvolved = getDistanceRulesForFrames([...selIds]);
    if (rulesInvolved.length > 0) {
      const fullCluster = getDistanceClusterForFrames([...selIds]);
      const missing = fullCluster.filter(fid => !selIds.has(fid));
      const isGroupActive = !!state.selectedGroupId;
      // A Verbund can become a named group when none of its frames is in one.
      const canGroup = !isGroupActive && typeof getGroupForFrame === 'function'
        && fullCluster.every(fid => !getGroupForFrame(fid));
      if (missing.length > 0 || canGroup) {
        const missingNames = missing.map(fid => { const f = getFrame(fid); return f ? escHtml(f.name) : '?'; }).join(', ');
        const text = isGroupActive
          ? `Abstand verbunden mit: ${missingNames} (blockieren Gruppenbewegung — löse die Regel oder füge sie zur Gruppe hinzu)`
          : missing.length
            ? `Abstands-Verbund mit ${missingNames} — bewegt sich als ein Block mit.`
            : `Abstands-Verbund: ${fullCluster.length} Bilder bewegen sich als ein Block.`;
        html += '<div class="align-cluster-warning">';
        html += `<div class="align-cluster-warning-text">${text}</div>`;
        if (missing.length) html += `<button class="align-cluster-warning-btn" onclick="selectEntireDistanceCluster()">Alle verbundenen Bilder auswählen</button>`;
        if (canGroup) html += `<button class="align-cluster-warning-btn" onclick="saveDistanceClusterAsGroup()" title="Den Verbund als benannte Gruppe speichern">Als Gruppe speichern</button>`;
        html += '</div>';
      }
    }
  }

  // --- Staircase safety section ---
  if (isStaircaseWall() && n >= 1) {
    const sc = getStaircaseSettings();
    html += '<div class="align-section-label">Treppenabstand</div>';

    if (n === 1) {
      const f = frames[0];
      const d = getFrameStaircaseDistances(f);
      if (d) {
        if (d.outsideSegment) {
          html += '<div class="staircase-info-grid">';
          html += '<span class="staircase-info-label">Status:</span><span class="staircase-info-val" style="color:#888">Ausserhalb der Treppenlinie</span>';
          html += '</div>';
        } else {
          const statusClass = d.isSafe ? 'staircase-status-ok' : 'staircase-status-warn';
          const statusText = d.isSafe ? 'OK' : 'Zu nah';
          const cornerLabel = d.criticalCornerSide === 'right' ? 'Rechts' : 'Links';
          html += '<div class="staircase-info-grid">';
          html += `<span class="staircase-info-label">Kritische Ecke (${cornerLabel}):</span><span class="staircase-info-val">${d.criticalCornerDistanceCm === Infinity ? '–' : WandUnits.formatLength(d.criticalCornerDistanceCm)}</span>`;
          html += `<span class="staircase-info-label">Kleinster Eckenabstand:</span><span class="staircase-info-val">${d.minBottomCornerDistanceCm === Infinity ? '–' : WandUnits.formatLength(d.minBottomCornerDistanceCm)}</span>`;
          html += `<span class="staircase-info-label">Mindestabstand:</span><span class="staircase-info-val">${WandUnits.formatLength(d.requiredSafetyDistanceCm)}</span>`;
          html += `<span class="staircase-info-label">Status:</span><span class="staircase-info-val ${statusClass}">${statusText}</span>`;
          if (f.staircaseLineLocked) {
            html += `<span class="staircase-info-label">Fixierung:</span><span class="staircase-info-val" style="color:#d97706;font-weight:600">Aktiv</span>`;
          }
          html += '</div>';
        }
      }
      // Lock/unlock toggle button
      if (!f.locked) {
        const lockBtnLabel = f.staircaseLineLocked ? 'Fixierung lösen' : 'An Sicherheitslinie fixieren';
        html += `<button class="align-single-btn" onclick="toggleFrameStaircaseLock(${jsArg(f.id)})" title="Fixiert die kritische untere Ecke dauerhaft an der Sicherheitslinie. Das Bild bewegt sich nur noch horizontal.">${WandIcons.svg('fixed', 16)} ${lockBtnLabel}</button>`;
      }
    } else {
      const status = getSelectedFramesStaircaseStatus(frames);
      if (status.unsafeCount > 0) {
        html += `<div class="staircase-status-warn" style="font-size:11px;margin-bottom:4px">${status.unsafeCount} von ${n} Bildern zu nah an der Treppenlinie.</div>`;
      } else {
        html += `<div class="staircase-status-ok" style="font-size:11px;margin-bottom:4px">Alle ${n} Bilder im sicheren Bereich.</div>`;
      }
    }

    const hasMovable = frames.some(f => !f.locked);
    const btnDisabled = hasMovable ? '' : ' disabled style="opacity:0.35;cursor:not-allowed"';
    html += `<button class="align-single-btn"${btnDisabled} onclick="alignSelectedFramesToStaircaseSafetyLine()" title="Richtet die kritische untere Ecke am Sicherheitsabstand zur Treppenlinie aus.">${WandIcons.svg('align-bottom', 16)} An Sicherheitslinie ausrichten</button>`;
  }

  section.innerHTML = html;
}

function alignFrameToSafeZone(frameId, edge) {
  const f = getFrame(frameId);
  if (!f) return;
  if (f.locked) { showRuleToast('Bild ist gesperrt.'); return; }
  const szGuides = (state.guides || []).filter(g => g.type === 'safe-zone');
  // Find matching safe zone guide
  let guide = null;
  if (edge === 'left') {
    guide = szGuides.filter(g => g.orientation === 'vertical').sort((a, b) => a.position - b.position)[0];
    if (guide) f.x = guide.position;
  } else if (edge === 'right') {
    guide = szGuides.filter(g => g.orientation === 'vertical').sort((a, b) => b.position - a.position)[0];
    if (guide) f.x = guide.position - f.width;
  } else if (edge === 'top') {
    guide = szGuides.filter(g => g.orientation === 'horizontal').sort((a, b) => a.position - b.position)[0];
    if (guide) f.y = guide.position;
  } else if (edge === 'bottom') {
    guide = szGuides.filter(g => g.orientation === 'horizontal').sort((a, b) => b.position - a.position)[0];
    if (guide) f.y = guide.position - f.height;
  }
  if (!guide) { showRuleToast('Keine passende Randabstand-Hilfslinie.'); return; }
  applyAndCommit([f.id]);
  saveToHistory();
  refreshUI();
  const edgeLabels = { left: 'links', right: 'rechts', top: 'oben', bottom: 'unten' };
  sayAfter(`${WandChecks.title(f)} an Randabstand ${edgeLabels[edge]} ausgerichtet.`);
}

function renderFloatingViewControls() {
  const el = document.getElementById('fc-view-zone');
  if (!el) return;
  const pct = getZoomPercent();
  const hasSel = getSelectedFrames().length > 0;
  let html = '';
  html += `<button class="fc-zoom-trigger" onclick="openZoomMenu(this)" title="Zoom-Optionen">${pct}% ${WandIcons.svg('down', 9, 'fc-caret')}</button>`;
  html += `<button class="fc-btn fc-btn-icon" onclick="zoomOut()" title="Rauszoomen (${_modKey}−)">${WandIcons.svg('zoom-out')}</button>`;
  html += `<button class="fc-btn fc-btn-icon" onclick="zoomIn()" title="Reinzoomen (${_modKey}+)">${WandIcons.svg('zoom-in')}</button>`;
  html += '<span class="fc-sep"></span>';
  html += `<button class="fc-btn" onclick="fitViewAnimated()" title="Wand einpassen (${_modKey}1)">${WandWords.home ? 'Ganze Wand' : 'Fit'}</button>`;
  if (hasSel && !(window.WandFocus && WandFocus.thing())) {      // one thing: "Fokus" beside 3D does it (home-focus.js)
    html += `<button class="fc-btn" onclick="centerSelectionInView()" title="Die Auswahl heranholen (${_modKey}2)">Heranholen</button>`;      // owner: «Auswahl» wird «Heranholen»: not to be taken for "Auswählen"
  }
  el.innerHTML = html;
}

function renderFloatingSelectionActions() {
  const selZone = document.getElementById('fc-sel-zone');
  const selDiv = document.getElementById('fc-sel-divider');
  if (!selZone || !selDiv) return;

  const frames = getSelectedFrames();
  const n = frames.length;

  if (n === 0) {
    selZone.style.display = 'none';
    selDiv.style.display = 'none';
    return;
  }

  selZone.style.display = 'flex';
  selDiv.style.display = '';

  let html = '';
  html += `<span class="fc-sel-label">${n} ${n === 1 ? 'Bild' : 'Bilder'}</span>`;

  if (n === 1) {
    const f = frames[0];
    html += `<button class="fc-btn" onclick="centerFrameOnWallOnce(${jsArg(f.id)})" title="Bild auf Wandmitte verschieben">Auf Wandmitte</button>`;
    // "Fixieren" button removed (audit: guide locks removed from simplified product model)
    // Guides remain as visual helpers but no longer create lock rules.
  }

  if (n >= 2) {
    // Show "add to group" when a group is active and extra ungrouped frames are selected
    const activeGroup = state.selectedGroupId ? getGroupById(state.selectedGroupId) : null;
    if (activeGroup) {
      const ungroupedInSel = frames.filter(f => !activeGroup.frameIds.includes(f.id) && !getGroupForFrame(f.id));
      if (ungroupedInSel.length > 0) {
        html += `<button class="fc-btn" onclick="addUngroupedSelectionToActiveGroup()" title="${ungroupedInSel.length} Bilder zu ${escHtml(activeGroup.name)} hinzufügen">+ Zur Gruppe</button>`;
      }
    }

    if (n === 2) {
      html += `<button class="fc-btn fc-btn-gap" onclick="createGapRuleFromSelection(getSelectedFrames())" title="${WandWords.say('Aktuellen Abstand als Layout-Regel speichern')}">Abstand fixieren</button>`;
    }
  }

  if (n >= 2) {
    html += `<button class="fc-btn" onclick="centerSelectedGroupOnWallOnce()" title="Auswahl auf Wand zentrieren">Zentrieren</button>`;
  }

  selZone.innerHTML = html;
}


// → context-menu.js (floating menus + right-click context menu)


// ---------------------------------------------------------------------------
// LAYOUT RULES LIST (redesigned constraint list)
// ---------------------------------------------------------------------------

function describeConstraintHumanReadable(c) {
  const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
  const faName = fa ? escHtml(fa.name) : '?';
  const fbName = fb ? escHtml(fb.name) : '';

  // User-friendly display for known persistent rule types
  if (c.type === 'GAP_H') {
    return {
      title: 'Abstand fixiert',
      frames: fbName ? `${faName} → ${fbName}` : faName,
      detail: ` · ${c.value} cm horizontal`,
    };
  }
  if (c.type === 'GAP_V') {
    return {
      title: 'Abstand fixiert',
      frames: fbName ? `${faName} → ${fbName}` : faName,
      detail: ` · ${c.value} cm vertikal`,
    };
  }
  if (c.type === 'WALL_CENTER_H') {
    return { title: 'Auf Wand zentriert', frames: faName, detail: '' };
  }
  if (c.type === 'FIXED_BOTTOM_FLOOR') {
    return { title: 'Abstand vom Boden', frames: faName, detail: ` · ${c.value} cm` };
  }
  if (c.type === 'FIXED_TOP_CEILING') {
    return { title: 'Abstand von Decke', frames: faName, detail: ` · ${c.value} cm` };
  }

  // Legacy / advanced constraints from old projects — show generically
  const legacyLabels = {
    ALIGN_TOP: 'Ausrichtung: Oberkanten',
    ALIGN_BOTTOM: 'Ausrichtung: Unterkanten',
    ALIGN_LEFT: 'Ausrichtung: Linke Kanten',
    ALIGN_RIGHT: 'Ausrichtung: Rechte Kanten',
    ALIGN_CENTER_V: 'Ausrichtung: Vertikale Mitte',
    ALIGN_CENTER_H: 'Ausrichtung: Horizontale Mitte',
    OFFSET_LEFT_EDGE: 'Kantenversatz',
    CENTER_ON_FRAME_H: 'Zentriert über',
  };
  const title = legacyLabels[c.type] || 'Erweiterte Regel';
  let frames = faName;
  if (fbName) frames += ` ↔ ${fbName}`;
  let detail = '';
  if (CT[c.type]?.needsVal && c.value !== 0) detail = ` · ${c.value} cm`;
  return { title, frames, detail };
}

// ---------------------------------------------------------------------------
// CONSTRAINT UI — Manual form removed. Only persistent distance rules (GAP_H, GAP_V)
// are created via "Abstand fixieren". Guide locks disabled. Legacy helpers kept for compat.
// ---------------------------------------------------------------------------

// Legacy internal helpers, not exposed in UI.
function buildConstraintTypeOptions() {}
function updateConstraintForm() {}
function populateFrameSelects() {}

function describeConstraint(c) {
  const def = CT[c.type]; if (!def) return escHtml(c.type);
  const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
  let desc = `${def.label.split('(')[0].trim()}`;
  if (fa) desc += `: ${escHtml(fa.name)}`;
  if (fb) desc += ` → ${escHtml(fb.name)}`;
  if (def.needsVal) desc += ` (${c.value} cm)`;
  return desc;
}

function updateConstraintList() {
  const list = document.getElementById('constraint-list');
  if (!state.constraints.length) { list.innerHTML = `<span class="text-muted">${WandWords.say('Keine Layout-Regeln vorhanden')}</span>`; return; }
  list.innerHTML = state.constraints.map(c => {
    const hr = describeConstraintHumanReadable(c);
    return `
      <div class="constraint-item p${c.priority}">
        <div class="constraint-item-body">
          <div class="constraint-item-type">${hr.title}</div>
          <div class="constraint-item-desc">${hr.frames}${hr.detail}</div>
        </div>
        <label class="constraint-toggle"><input type="checkbox" ${c.enabled ? 'checked' : ''} onchange="toggleConstraint(${jsArg(c.id)}, this.checked)"></label>
        <button class="constraint-delete" onclick="deleteConstraint(${jsArg(c.id)})">×</button>
      </div>`;
  }).join('');
}

function toggleConstraint(id, enabled) {
  const tried = _ruleTried();
  const c = state.constraints.find(c => c.id === id); if (c) c.enabled = enabled;
  applyAndCommit();
  if (tried()) return;
  saveToHistory();
  refreshAll();
  // The wall, a window or another rule may not let it: nobody goes half the way. Said when it is switched on, not at every step.
  if (c && enabled && c.priority > 2 && !_met(c, new Map(state.frames.map(f => [f.id, f])))) showRuleToast(`Diese Regel lässt sich hier nicht einhalten: ${_ruleInWords(c)}.`);
}
function deleteConstraint(id) {
  state.constraints = state.constraints.filter(c => c.id !== id);
  applyAndCommit();
  saveToHistory();
  refreshAll();
}

// ---------------------------------------------------------------------------
// DRILL TABLE & VIOLATIONS
// ---------------------------------------------------------------------------

function updateDrillTable() {
  const container = document.getElementById('drill-table-container');
  const title = document.querySelector('#section-drill-points .section-title');
  const rail = window.WandRail && WandRail.isRail(state);
  if (title) title.textContent = rail ? 'Seile (Galerieschiene)' : 'Bohrpunkte';
  // With a gallery rail the pictures hang on cords; the screws of a ledge are drilled all the same (rail.js toScrew), also without a picture.
  const none_ = '<span class="text-muted">Keine Rahmen</span>', screws = rail && !!window.WandLedge && WandLedge.list(state).some(z => WandLedge.screws(z).length);
  if (!state.frames.length && !screws) { container.innerHTML = none_; return; }
  const cords = !rail ? '' : state.frames.length ? renderRailCordTable() : none_;
  if (rail && !screws) { container.innerHTML = cords; return; }
  // Datums (datums.js): one more column each — only when there are any.
  const datums = window.WandDatums ? WandDatums.list(state) : [];
  const off = q => (WandExport.noDrill(q, state) ? `<br><b class="off-note">${WandExport.noDrillText({ noDrill: true })}</b>` : '') + (WandExport.hungElsewhere(q, state) ? `<br><b class="off-note">${WandExport.ELSEWHERE}</b>` : '');
  // Above a sloped ceiling there is no wall: the sentence of the other lists instead of figures.
  const wide = WandMounting.asMeasured(state).wall.width;             // as somebody measured it, where the plan has another width
  const none = (name, why) => `<tr class="drill-none"><td>${name}</td><td colspan="${4 + datums.length}">${escHtml(why)}</td></tr>`;
  const rows = (rail ? [] : state.frames).flatMap(f => {
    const ft = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
    const mounts = getFrameHoles(f);
    const st = window.WandHardware ? WandHardware.frameStatus(f) : 'measured';
    const mark = st === 'measured' ? '' : ` <span class="drill-est" title="Aufhängung ${WandHardware.STATUS_LABELS[st]}">~</span>`;
    const high = WandShape.noHoles(f), who = label => `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${f.color};margin-right:4px"></span>${label}${ft ? ` <span style="color:#999">(${escHtml(ft.name)})</span>` : ''}${off(f)}`;
    if (WandExport.hangs(f, state)) return [none(who(escHtml(f.name)), 'Hängt schon, kein Loch nötig')];
    if (high) return [none(who(escHtml(f.name)), high)];
    return mounts.map((m, i) => {
      const absX = f.x + m.x, absY = f.y + m.y;
      const label = (mounts.length > 1 ? `${escHtml(f.name)} #${i+1}` : escHtml(f.name)) + mark;
      return `<tr>
        <td>${who(label)}</td>
        <td class="val">${WandUnits.formatValue(absX)}</td>
        <td class="val">${WandUnits.formatValue(wide - absX)}</td>
        <td class="val">${WandUnits.formatValue(absY)}</td>
        <td class="val">${WandUnits.formatValue(state.wall.height - absY)}</td>${datums.map(d =>
          `<td class="val drill-datum">${WandDatums.formatSigned(WandUnits.formatValue(WandDatums.measure(d.orientation, d.positionCm, absX, absY)))}</td>`).join('')}
      </tr>`;
    });
  }).join('') + (window.WandLedge ? WandLedge.list(state) : []).flatMap(z => (WandExport.hangs(z, state) ? [none(escHtml(z.label), 'Hängt schon, kein Loch nötig')] : WandShape.noHoles(z) ? [none(`${escHtml(z.label)}${off(z)}`, WandShape.noHoles(z))] : WandLedge.screws(z).map((p, i) => `<tr class="drill-ledge">
        <td>${escHtml(z.label)} #${i + 1}${off(z)}</td><td class="val">${WandUnits.formatValue(p.x)}</td><td class="val">${WandUnits.formatValue(wide - p.x)}</td>
        <td class="val">${WandUnits.formatValue(p.y)}</td><td class="val">${WandUnits.formatValue(state.wall.height - p.y)}</td>${datums.map(d =>
          `<td class="val drill-datum">${WandDatums.formatSigned(WandUnits.formatValue(WandDatums.measure(d.orientation, d.positionCm, p.x, p.y)))}</td>`).join('')}</tr>`))).join('');
  container.innerHTML = `${cords ? `${cords}<div class="section-title" style="margin-top:12px">Bohrpunkte</div>` : ''}
    <table class="drill-table">
      <thead><tr><th>${rail ? 'Leiste' : 'Bild'}</th><th>X li.</th><th>X re.</th><th>Y Dck</th><th>Y Bod</th>${datums.map(d =>
        `<th class="drill-datum" title="${escHtml(WandDatums.columnLabel(d))}: + ${d.orientation === 'vertical' ? 'rechts, − links' : 'darüber, − darunter'}">${escHtml(d.label)}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="font-size:11px;color:#5f6670;margin-top:4px;">${WandUnits.unitLabel()} · Σ X=${WandUnits.formatValue(wide)} · Σ Y=${WandUnits.formatValue(state.wall.height)}${rows.includes('drill-est') ? ' · ~ = Aufhängung nicht gemessen / geschätzt' : ''}${WandMounting.hookCm(state) ? ` · Bilderhaken ${WandUnits.formatLength(WandMounting.hookCm(state))} eingerechnet` : ''}</div>${WandMounting.widthSaid() ? `<div style="font-size:11px;color:#5f6670;margin-top:4px;"><b>${escHtml(WandMounting.widthSaid())}</b></div>` : ''}`;
}

// Rail mode (rail.js): one row per hook — which cord (slider position from
// the left wall edge) and how far below the rail the hook sits.
function renderRailCordTable() {
  const cords = WandRail.cords(state);
  const rows = cords.flatMap((c, ci) => c.hooks.map((h, hi) => `<tr>
      <td class="val">${hi === 0 ? 'S' + (ci + 1) : ''}</td>
      <td>${escHtml(h.frameName)}${h.point ? ' #' + h.point : ''}${h.measured ? '' : ' <span class="drill-est" title="Aufhängung nicht gemessen">~</span>'}</td>
      <td class="val">${hi === 0 ? WandUnits.formatValue(c.xCm) : ''}</td>
      <td class="val">${WandUnits.formatValue(h.fromRailCm)}</td>
    </tr>`)).join('');
  const shared = cords.filter(c => c.hooks.length > 1).length;
  const load = WandRail.load(state);
  const kg = n => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
  const loadLine = (load.totalKg > 0 || load.cordMaxKg != null || load.railMaxKgPerM != null)
    ? `<div class="rail-load-line${load.overloads.length ? ' is-over' : ''}" id="rail-load-line">Gewicht ${kg(load.totalKg)} kg` +
      (load.cordMaxKg != null ? ` · schwerstes Seil ${kg(Math.max(0, ...cords.map(c => c.loadKg)))} von ${kg(load.cordMaxKg)} kg` : '') +
      (load.railMaxKgPerM != null ? ` · Schiene ${kg(load.railKgPerM)} von ${kg(load.railMaxKgPerM)} kg/m` : '') +
      (load.unknownFrames.length ? ` · ${load.unknownFrames.length} Bild${load.unknownFrames.length === 1 ? '' : 'er'} ohne Gewicht` : '') +
      (load.overloads.length ? ' · überlastet' : '') + '</div>'
    : '';
  return loadLine + `<table class="drill-table rail-table">
      <thead><tr><th title="Seil">Seil</th><th>Bild</th><th title="Gleiter in der Schiene, ab linker Wandkante">X li.</th><th title="Haken, gemessen ab der Schiene nach unten">Haken</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="font-size:11px;color:#5f6670;margin-top:4px;">${WandUnits.unitLabel()} · ${cords.length} Seil${cords.length === 1 ? '' : 'e'}${shared ? ` · ${shared} mit mehreren Bildern` : ''} · Haken = ab Schiene (${WandRail.slope(state) ? `${WandUnits.formatValue(WandRail.slope(state).floorCm)} über dem Boden` : `${WandUnits.formatValue(WandRail.get(state).railYCm)} unter der Decke`})${rows.includes('drill-est') ? ' · ~ = Aufhängung nicht gemessen' : ''}</div>`;
}

function updateViolations() {
  const container = document.getElementById('violations-list');
  let allWarnings = [];

  // Existing constraint solver violations
  if (state.violations && state.violations.length > 0) {
    allWarnings.push(...state.violations.map(v => `<div class="violation-item">${WandIcons.svg('warning', 14)} ${v}</div>`));
  }

  // Staircase safety violations
  if (isStaircaseWall()) {
    const status = getSelectedFramesStaircaseStatus(state.frames);
    for (const v of status.violations) {
      const icon = WandIcons.svg('warning', 14);
      allWarnings.push(`<div class="violation-item staircase-violation">${icon} ${escHtml(v.message)}</div>`);
    }
  }

  // Holes where a cable may run (zones.js)
  if (window.WandChecks) {
    const checks = WandChecks.evaluate(state).implicit, cables = checks.find(c => c.check === 'cable-lanes'), flues = checks.find(c => c.check === 'flue-lanes');
    for (const f of WandZones.once(cables ? cables.failures : [])) {
      allWarnings.push(`<div class="violation-item cable-warning">${WandIcons.svg('warning', 14)} ${escHtml(f.message)} Vor dem Bohren mit einem Ortungsgerät prüfen.</div>`);
    }
    for (const f of WandZones.once(flues ? flues.failures : [])) allWarnings.push(`<div class="violation-item flue-warning">${WandIcons.svg('warning', 14)} ${escHtml(f.message)}</div>`);
  }

  container.innerHTML = allWarnings.length
    ? allWarnings.join('')
    : '<span class="text-muted">Keine Warnungen</span>';

  updateLayoutChecks();
}

// ---------------------------------------------------------------------------
// LAYOUT CHECK REPORT (Projekt → Layout-Prüfung) — data from WandChecks
// ---------------------------------------------------------------------------

function _fmtSigned(cm) {
  const s = WandUnits.formatLength(cm);
  return cm > 0 ? '+' + s : s;
}

function _fmtToleranceMm(cm) {
  return String(Math.round(cm * 100) / 10).replace('.', ',');
}

function updateLayoutChecks() {
  const list = document.getElementById('layout-check-list');
  const summary = document.getElementById('layout-check-summary');
  if (!list || !summary || !window.WandChecks) return;

  const r = WandChecks.evaluate(state);
  const onlyFailed = !!document.getElementById('layout-check-only-failed')?.checked;

  const tolInput = document.getElementById('tolerance-input');
  if (tolInput && document.activeElement !== tolInput) {
    tolInput.value = String(Math.round(r.toleranceCm * 100) / 10);
  }
  const solverSel = document.getElementById('solver-select');
  if (solverSel && window.WandSolver) solverSel.value = WandSolver.getSolverId(state);
  const rejected = new Set(state.solverRejected || []);

  const s = r.summary;
  const implicitFailed = s.implicit - s.implicitPassed;
  const softFailed = r.rules.filter(x => x.soft && !x.pass).length;
  const onlySoft = !s.allPass && implicitFailed === 0 && softFailed === s.rules - s.rulesPassed;
  summary.className = 'lc-summary ' + (s.allPass && !r.warnings ? 'lc-summary-ok' : onlySoft || s.allPass ? 'lc-summary-soft' : 'lc-summary-fail');
  summary.textContent = state.frames.length === 0
    ? 'Keine Rahmen'
    : `${s.rulesPassed} / ${s.rules} Regeln erfüllt` +
      (softFailed ? ` · ${softFailed} weiche Regel${softFailed > 1 ? 'n' : ''} nicht ganz erfüllt` : '') +
      (implicitFailed ? ` · ${implicitFailed} Grundprüfung${implicitFailed > 1 ? 'en' : ''} nicht erfüllt` : '') +
      (r.warnings ? ` · ${r.warnings} Hinweis${r.warnings > 1 ? 'e' : ''}` : '') +
      ` · Toleranz ${_fmtToleranceMm(r.toleranceCm)} mm`;

  // Conflict banner (hard rules that cannot all hold).
  const conflictEl = document.getElementById('layout-check-conflict');
  const conflictIds = window.WandConflicts ? WandConflicts.current(state) : [];
  if (conflictEl) {
    conflictEl.style.display = conflictIds.length ? '' : 'none';
    conflictEl.innerHTML = conflictIds.length
      ? `<span>${WandIcons.svg('warning', 14)} ${conflictIds.length} harte Regeln widersprechen sich.</span>
         <button type="button" class="btn btn-small btn-secondary" id="btn-resolve-conflict">Konflikt lösen…</button>`
      : '';
  }
  renderDecisionLog();

  const ICON = { pass: WandIcons.svg('check', 13), fail: WandIcons.svg('close', 12), invalid: WandIcons.svg('warning', 14), warn: WandIcons.svg('warning', 14), soft: '≈' };
  const row = (status, frameIds, title, detail) => {
    const ids = escHtml((frameIds || []).join(','));
    return `<li class="lc-item lc-${status}">
      <button type="button" class="lc-row" data-frame-ids="${ids}" title="Rahmen auswählen">
        <span class="lc-icon" aria-label="${{ pass: 'erfüllt', fail: 'nicht erfüllt', soft: 'weich, nicht ganz erfüllt', warn: 'Hinweis' }[status] || 'ungültig'}">${ICON[status]}</span>
        <span class="lc-text"><span class="lc-title">${escHtml(title)}</span>${detail ? `<span class="lc-detail">${detail}</span>` : ''}</span>
      </button></li>`;
  };

  const ruleRows = r.rules.map(x => {
    if (x.status === 'invalid') return { status: x.status, html: row('invalid', x.frameIds, x.label, escHtml(x.message)) };
    const softFail = x.soft && !x.pass;
    const detail = `${escHtml(x.quantity)}: Soll ${WandUnits.formatLength(x.target)} · Ist ${WandUnits.formatLength(x.actual)}` +
      (x.pass ? '' : ` · Δ ${_fmtSigned(x.residual)}`) +
      (softFail ? ' · weiche Regel, nicht ganz erfüllt' : '') +
      (rejected.has(x.constraintId) ? ' · widerspricht anderen harten Regeln' : '');
    return { status: x.status, html: row(softFail ? 'soft' : x.status, x.frameIds, x.label, detail) };
  });
  const implicitRows = r.implicit.map(x => {
    const detail = WandZones.once(x.failures).map(f => escHtml(f.message)).join('<br>');
    const ids = [...new Set(x.failures.flatMap(f => f.frameIds))];
    return { status: x.status, html: row(x.status, ids, x.label, detail) };
  });

  // Failures first, then passes — each group in rule order.
  const all = [...ruleRows, ...implicitRows];
  const ordered = [...all.filter(x => x.status !== 'pass'), ...all.filter(x => x.status === 'pass')]
    .filter(x => !onlyFailed || x.status !== 'pass');
  list.innerHTML = ordered.length
    ? ordered.map(x => x.html).join('')
    : `<li class="text-muted">${onlyFailed ? 'Keine Abweichungen' : 'Keine Prüfungen'}</li>`;
}

// ---------------------------------------------------------------------------
// RULE CONFLICT DIALOG + DECISION LOG (data: conflicts.js)
// ---------------------------------------------------------------------------

function renderDecisionLog() {
  const box = document.getElementById('decision-log');
  const list = document.getElementById('decision-log-list');
  const sum = document.getElementById('decision-log-summary');
  if (!box || !list || !sum) return;
  const ds = Array.isArray(state.decisions) ? state.decisions : [];
  box.style.display = ds.length ? '' : 'none';
  sum.textContent = `Entscheidungen (${ds.length})`;
  list.innerHTML = ds.slice().reverse().map(d => {
    const when = new Date(d.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
    const rules = (d.conflict || []).map(c => escHtml(c.label)).join(' · ');
    const cons = (d.consequences || []).map(t => escHtml(t)).join('; ');
    return `<li><span class="lc-title">${escHtml(d.chosen)}</span>
      <span class="lc-detail">${when} · Konflikt: ${rules}${cons ? ` · Folge: ${cons}` : ''}</span></li>`;
  }).join('');
}

// Mini wall: base layout grey, option result dashed (only moved frames).
function _conflictPreviewSvg(base, pos) {
  const W = state.wall.width, H = state.wall.height;
  const vw = 240, vh = Math.max(60, Math.round(vw * H / W));
  const k = vw / W;
  let out = `<svg class="conflict-preview" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" aria-hidden="true">`;
  out += `<rect x="0" y="0" width="${vw}" height="${vh}" fill="#fff" stroke="#cfd6df"/>`;
  for (const f of state.frames) {
    const a = base[f.id]; if (!a) continue;
    out += `<rect x="${(a.x * k).toFixed(1)}" y="${(a.y * k).toFixed(1)}" width="${(f.width * k).toFixed(1)}" height="${(f.height * k).toFixed(1)}" fill="#eef0f4" stroke="#9aa3af" stroke-width="0.8"/>`;
  }
  for (const f of state.frames) {
    const a = base[f.id], b = pos[f.id]; if (!a || !b) continue;
    if (Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05) continue;
    out += `<rect x="${(b.x * k).toFixed(1)}" y="${(b.y * k).toFixed(1)}" width="${(f.width * k).toFixed(1)}" height="${(f.height * k).toFixed(1)}" class="conflict-moved" fill="rgba(67,97,238,0.12)" stroke="#4361ee" stroke-width="1.2" stroke-dasharray="3 2"/>`;
  }
  return out + '</svg>';
}

function openConflictDialog() {
  if (!window.WandConflicts) return;
  const ids = WandConflicts.current(state);
  const ov = document.getElementById('conflict-overlay');
  if (!ids.length || !ov) return;
  if (window.WandHangMode && WandHangMode.on()) { WandHangMode.conflict = true; return; }      // everything behind that mode is at rest: it says so and brings the dialog when it is left (hang-mode.js)
  const newestId = state.ui._conflict ? state.ui._conflict.newestId : null;
  const { base, options } = WandConflicts.buildOptions(state, ids, newestId);
  state.ui._conflictOptions = { ids, options };
  if (window.WandRulePage && WandRulePage.open(ids, options, newestId)) return;      // Zuhause: a page of the sheet, the wall shows what a choice does
  const label = id => { const c = state.constraints.find(x => x.id === id); return c ? (c.userLabel || describeConstraint(c)) : id; };
  document.getElementById('conflict-intro').textContent =
    `Diese ${ids.length} harten Regeln können nicht gleichzeitig gelten:`;
  document.getElementById('conflict-rules').innerHTML = ids.map(id =>
    `<li${id === newestId ? ' class="conflict-new"' : ''}>${escHtml(label(id))}${id === newestId ? ' <span class="conflict-badge">neu</span>' : ''}</li>`).join('');
  document.getElementById('conflict-options').innerHTML = options.map((o, i) => `
    <div class="conflict-option">
      ${_conflictPreviewSvg(base, o.pos)}
      <div class="conflict-option-body">
        <div class="conflict-option-title">${escHtml(o.title)}</div>
        <ul class="conflict-consequences">${o.consequences.map(k => `<li>${escHtml(k.text)}</li>`).join('') || '<li>Keine Verschiebung.</li>'}</ul>
        <button type="button" class="btn btn-small btn-primary" data-conflict-option="${i}">Übernehmen</button>
      </div>
    </div>`).join('');
  ov.style.display = 'flex';
  ov.querySelector('.conflict-dialog').scrollTop = 0;
  ov.querySelector('[data-conflict-option]')?.focus({ preventScroll: true });
}

function closeConflictDialog() {
  const ov = document.getElementById('conflict-overlay');
  if (ov) ov.style.display = 'none';
  if (state.ui) state.ui._conflictOptions = null;
  if (window.WandRulePage) WandRulePage.close();
}

function chooseConflictOption(index) {
  const pending = state.ui && state.ui._conflictOptions;
  const option = pending && pending.options[index];
  if (!option) return;
  WandConflicts.applyOption(state, pending.ids, option);
  closeConflictDialog();
  applyAndCommit();
  saveToHistory();
  refreshAll();
  if (window.WandProjects && WandProjects._showToast) WandProjects._showToast('Entscheidung übernommen und protokolliert.');
  // Another, independent conflict may remain.
  if (WandConflicts.current(state).length) setTimeout(() => openConflictDialog(), 0);
}

(function initLayoutChecksUI() {
  const list = document.getElementById('layout-check-list');
  if (list) list.addEventListener('click', (e) => {
    const btn = e.target.closest('.lc-row');
    if (!btn) return;
    const ids = (btn.dataset.frameIds || '').split(',').filter(id => getFrame(id));
    if (!ids.length) return;
    state.selectedGroupId = null;
    state.selectedFrameId = ids[0];
    state.selectedFrameIds = new Set(ids);
    updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); render();
  });
  document.getElementById('layout-check-only-failed')?.addEventListener('change', updateLayoutChecks);
  document.getElementById('layout-check-conflict')?.addEventListener('click', (e) => {
    if (e.target.closest('#btn-resolve-conflict')) openConflictDialog();
  });
  document.getElementById('btn-conflict-later')?.addEventListener('click', closeConflictDialog);
  document.getElementById('conflict-options')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-conflict-option]');
    if (btn) chooseConflictOption(parseInt(btn.dataset.conflictOption, 10));
  });
  document.addEventListener('keydown', (e) => {
    const ov = document.getElementById('conflict-overlay');
    if (e.key === 'Escape' && ov && ov.style.display !== 'none') closeConflictDialog();
  });
  document.getElementById('solver-select')?.addEventListener('change', (e) => {
    const id = e.target.value === 'kiwi' ? 'kiwi' : 'legacy';
    state.projectSettings = { ...(state.projectSettings || { unitSystem: 'metric' }), solver: id };
    refreshAll();
    saveToHistory();
  });
  const tol = document.getElementById('tolerance-input');
  if (tol) tol.addEventListener('change', () => {
    const mm = parseFloat(String(tol.value).replace(',', '.'));
    const cm = mm / 10;
    if (!Number.isFinite(cm) || cm < WandChecks.MIN_TOLERANCE_CM || cm > WandChecks.MAX_TOLERANCE_CM) {
      if (window.WandProjects && WandProjects._showToast) WandProjects._showToast('Toleranz zwischen 0,1 und 50 mm angeben.');
      tol.value = String(Math.round(WandChecks.getToleranceCm(state) * 100) / 10);   // restore stored value
      return;
    }
    state.projectSettings = { ...(state.projectSettings || { unitSystem: 'metric' }), toleranceCm: cm };
    saveToHistory();
    updateLayoutChecks();
  });
})();

// ---------------------------------------------------------------------------
// INLINE GAP EDITING (click on dimension labels to type exact values)
// ---------------------------------------------------------------------------

const _inlineOverlay = document.getElementById('inline-edit-overlay');
const _inlineInput   = document.getElementById('inline-edit-input');
let   _inlineCtx     = null; // { dir, frameAId, frameBId, oldVal }

function openInlineGapEdit(gapGroup, svgRect) {
  const dir   = gapGroup.dataset.gapDir;
  const idA   = gapGroup.dataset.gapA;
  const idB   = gapGroup.dataset.gapB;
  const val   = parseFloat(gapGroup.dataset.gapVal);

  _inlineCtx = { dir, frameAId: idA, frameBId: idB, oldVal: val };

  // Position overlay at the gap label's center within the svg-wrapper
  const wrapperRect = document.getElementById('svg-wrapper').getBoundingClientRect();
  const labelRect   = gapGroup.getBoundingClientRect();
  const cx = labelRect.left + labelRect.width / 2 - wrapperRect.left;
  const cy = labelRect.top  + labelRect.height / 2 - wrapperRect.top;

  _inlineOverlay.style.left    = cx + 'px';
  _inlineOverlay.style.top     = cy + 'px';
  _inlineOverlay.style.display = 'flex';

  if (WandUnits.tape()) WandUnits.setInputValue(_inlineInput, val);      // feet and inches, typed as well as shown
  else { _inlineInput.value = WandUnits.formatValue(val); _inlineInput._wandShown = null; }
  _inlineInput.focus();
  _inlineInput.select();
}

function closeInlineEdit() {
  _inlineOverlay.style.display = 'none';
  _inlineCtx = null;
}

/**
 * How far a picture may go this way (cm, with its sign) before it sticks out above the slope farther than now; one that comes under it on the way: before it
 * sticks out again. Null: all of `by`.
 */
function _underSlopeTo(f, axis, by) {
  if (!window.WandShape || !WandShape.slope(state.wall)) return null;
  const at = t => ({ ...f, [axis]: f[axis] + by * t }), up = t => _aboveSlope(at(t)), out = WandShape.over(f).cm;
  let lo = 0, hi = 1, now = Math.max(0, up(0)), from = out;
  if (out) { const low = _lowest(up, 0, 1); if (up(low) <= 1e-6) { lo = low; now = from = 0; } }
  if (!(WandShape.over(at(1)).cm > from + 0.05)) return null;
  for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (up(t) > now) hi = t; else lo = t; }
  return by * lo;
}
/** Along a way a picture sticks out less and less above the slope, then more again (under a gable), or only the one: where it is least. */
function _lowest(up, lo, hi) {
  if (up(lo) <= up(lo + (hi - lo) * 1e-6)) return lo;
  if (up(hi) <= up(hi - (hi - lo) * 1e-6)) return hi;
  for (let i = 0; i < 80; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (up(a) > up(b)) lo = a; else hi = b; }
  return (lo + hi) / 2;
}
/** Of the places from `lo` to `hi` (cm from where it hangs) the one nearest to `to` where the picture fits under the slope; null: nowhere. */
function _fitsAt(f, axis, to, lo, hi) {
  const at = t => ({ ...f, [axis]: f[axis] + t }), fits = t => !WandShape.over(at(t)).cm && (at(t).y < 0 || _aboveSlope(at(t)) <= 1e-6);
  if (lo > hi) return null;
  let yes = _lowest(t => _aboveSlope(at(t)), lo, hi), no = Math.max(lo, Math.min(hi, to));
  if (!fits(yes)) return null;
  if (fits(no)) return no;
  for (let i = 0; i < 50; i++) { const m = (yes + no) / 2; if (fits(m)) yes = m; else no = m; }
  return yes;
}

/** The rules of this list that tie one picture to another, the shortest way: [] when none does. */
function _tieBetween(from, to, rules) {
  const by = new Map([[from, []]]);
  for (const id of by.keys()) {                                      // grows while it is walked
    if (id === to) return by.get(id);
    for (const c of rules) if (WandRules.referencesAny(c, [id])) for (const q of WandRules.frameIds(c)) if (!by.has(q)) by.set(q, [...by.get(id), c]);
  }
  return [];
}

/** Rules that move the other picture by as much as this one (along their axis), and those that leave a picture no way at all. */
const _RIGID = ['GAP_H', 'GAP_V', 'ALIGN_LEFT', 'ALIGN_RIGHT', 'ALIGN_CENTER_H', 'CENTER_ON_FRAME_H', 'OFFSET_LEFT_EDGE', 'ALIGN_TOP', 'ALIGN_BOTTOM', 'ALIGN_CENTER_V'], _PINS = ['WALL_CENTER_H', 'FIXED_BOTTOM_FLOOR', 'FIXED_TOP_CEILING', 'CENTER_AT_FLOOR'];

/**
 * The windows, doors and pieces of furniture this picture sticks into already where it hung (in the free space around them, or on the thing itself) and at (x, y) of `f`
 * would stick into deeper (AB-1). A picture that is free of them is not asked about: there the solver stops it.
 */
function _deeperIn(f, was, tol = _DROP_TOL) {
  const p = { ...f, x: was.x, y: was.y };
  return WandZones.list(state).filter(z => {
    if (WandZones.kindOf(z).blocks !== 'frame' || (window.WandLedge && WandLedge.is(z))) return false;
    const r = WandZones.expanded(z);
    return _overlapDepth(p, r) > _DROP_TOL && [r, z].some(b => _overlapDepth(f, b) > _overlapDepth(p, b) + tol);
  });
}
/** This picture `by` cm farther along the axis. One that is fixed to the line of a staircase goes up or down with it. */
function _movedBy(f, axis, by) {
  const q = { ...f, [axis]: f[axis] + by };
  if (axis === 'x' && Math.abs(by) > 0.005 && !f.locked) enforceStaircaseLineLock(q);      // does nothing beside the stairs
  return q;
}
/**
 * How far such a picture may go this way (cm, with its sign) before it sticks in deeper than now; null: all of `by`. As one that is free it may pass the window when its new place is
 * clear of it; `through`: it may not, no place on the way is deeper. @returns {{by: number, zone: object} | null}
 */
function _clearTo(f, axis, by, through = false) {
  const size = axis === 'x' ? 'width' : 'height', at = t => _movedBy(f, axis, t), mid = z => z[axis] + z[size] / 2 - f[axis] - f[size] / 2;
  const slant = axis === 'x' && f.staircaseLineLocked && isStaircaseWall(), n = Math.ceil(Math.abs(by));      // along the line of a staircase it may come clear of the thing above or below it: looked at cm by cm
  let end = null;
  for (const z of WandZones.list(state)) {
    const deep = (t, tol) => _deeperIn(at(t), f, tol).includes(z), most = through ? Math.sign(by) * Math.max(0, Math.min(Math.abs(by), mid(z) * Math.sign(by))) : by;      // deepest where it is level with the middle of the thing
    let lo = 0, hi = most;
    if (slant) {
      let i = through ? 1 : n;
      if (through) while (i <= n && !deep(by * i / n)) i++; else if (deep(by)) while (i > 1 && deep(by * (i - 1) / n)) i--; else continue;
      if (i > n) continue;
      [lo, hi] = [by * (i - 1) / n, by * i / n];
    } else if (!deep(most)) continue;
    for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (deep(t, 1e-6)) hi = t; else lo = t; }
    if (!end || Math.abs(lo) < Math.abs(end.by)) end = { by: lo, zone: z };
  }
  return end;
}

/**
 * A typed distance: how far (at most `cm`) a picture can go this way with all that `rules` tie to it, and what stops it there.
 * @param {object} other  the second one of the two: they do not run into the edge of the wall while they come nearer to each other
 * @param {boolean} [giveWay]  it only gives way for the other one: what hangs already or stands on a ledge does not
 * @returns {{cm: number, by: {f: object, why: string, out?: boolean, rules: object[]}[]}} `why`: 'locked', 'line', 'hung', 'ledge', 'rule', 'slope', 'edge' or 'zone' (with the `zone` it sticks into); `out`: it sticks out above the slope
 *   already, and would farther; `rules`: those of the picture itself that bring it there
 */
function _roomFor(f, other, axis, way, cm, rules, giveWay = false) {
  const rigid = rules.filter(c => _RIGID.includes(c.type)), side = axis === 'x' ? 'width' : 'height', { hung } = WandMounting.get(state);
  const ids = [...WandSolver.tied({ constraints: rigid }, [f.id])].filter(getFrame);      // never the other one: commitInlineGapEdit has named those rules already
  /** The own rules of the picture that tie it to this one. */
  const links = id => { const own = rigid.filter(c => WandRules.referencesAny(c, [f.id])); return id === f.id ? [] : own.filter(c => WandSolver.tied({ constraints: rigid.filter(q => q === c || !own.includes(q)) }, [f.id]).has(id)); };
  const stops = ids.map(getFrame).map(q => {
    const at = (cm, why, more = [], out = false) => ({ q, cm, why, more, out });
    if (q.locked) return at(0, 'locked');
    if (axis === 'y' && q.staircaseLineLocked && isStaircaseWall() && _onStairLine(q)) return at(0, 'line');
    if (giveWay && hung[q.id]) return at(0, 'hung');
    if (giveWay && axis === 'y' && _standsOn(q)) return at(0, 'ledge');
    const pin = rules.find(c => _PINS.includes(c.type) && c.frameA === q.id && (!c.frameB || c.frameB === q.id) && _met(c, _then.at));
    const near = q === f && (other[axis] - q[axis]) * way > 0, edge = near ? cm : Math.min(cm, Math.max(0, way < 0 ? q[axis] : state.wall[side] - q[axis] - q[side]));
    const min = rules.filter(c => c.type === 'MIN_DIST_EDGE' && c.frameA === q.id && (way < 0) === !['right', 'bottom'].includes(c.edge) && _met(c, _then.at)).sort((a, b) => b.value - a.value)[0], left = min ? Math.max(0, (way < 0 ? q[axis] : state.wall[side] - q[axis] - q[side]) - min.value) : Infinity;
    const last = _underSlopeTo(q, axis, way * Math.min(edge, left));
    if (pin && !(giveWay && last !== null && Math.abs(last) < 0.05)) return at(0, 'rule', q === f ? [pin] : []);      // where the slope keeps it anyway, releasing the rule would not help
    return last !== null ? at(Math.abs(last), 'slope', [], WandShape.over({ ...q, [axis]: q[axis] + last }).cm > 0) : left < edge ? at(left, 'rule', q === f ? [min] : []) : at(edge, 'edge');
  });
  // Who sticks into the free space of a window or a sofa already goes no deeper; where all of them stop is asked again until nobody does.
  const end = () => Math.min(...stops.map(p => p.cm));
  for (let i = 0, on = true; on && i < 2 * stops.length + 9; i++) { on = false; for (const p of stops) { const z = _clearTo(p.q, axis, way * end()); if (z) { Object.assign(p, { cm: Math.abs(z.by), why: 'zone', zone: z.zone, more: [], out: false }); on = true; } } }
  const least = end(), last = stops.filter(p => p.cm < least + 0.05), self = last.filter(p => p.q === f);      // stopped by itself: no rule to another one keeps it from there
  return { cm: least, by: least < cm - 1e-9 ? (self.length ? self : last).map(p => ({ f: p.q, why: p.why, zone: p.zone, out: p.out, rules: [...links(p.q.id), ...p.more] })) : [] };
}

/**
 * On a staircase a distance one above the other may hold a picture sideways as well: the one fixed to the line would have to leave it. The figures of _roomFor do not know
 * that, so the reckoning of the step is asked how far the two come apart. A window in the way is no such thing: it is named after the step.
 */
function _roomOnStairs(go, f, other, axis, way, existing) {
  const line = _lineFrames().map(q => q.id), tied = axis === 'x' && go.cm > 0.05 && line.length ? WandSolver.tied(state, [f.id]) : new Set();
  if (!line.some(id => tied.has(id)) || f.locked) return go;
  const at = [f.x, f.y], last = state.ui && state.ui._lastSolvedPos, on = existing && existing.enabled, now = f.x - other.x;
  try {
    _meant = [f.id]; if (existing) existing.enabled = false; f.x += way * go.cm;
    const q = solve([f.id]), x = p => (q.pos[p.id] && (q.solved || p !== f) ? q.pos[p.id].x : p.x), cm = Math.max(0, (x(f) - x(other) - now) * way);
    if (cm > go.cm - 0.05 || ((q.stop || []).length && !(q.line || []).length)) return go;
    [f.x, f.y] = at;
    return { cm, by: [{ f, why: 'rule', rules: _slopeRules([f.id], line.filter(id => id !== f.id && tied.has(id)), ['x']) }] };
  } finally { _meant = null; [f.x, f.y] = at; if (existing) existing.enabled = on; if (state.ui) state.ui._lastSolvedPos = last; }
}

/** Why a typed distance has no room, to go on after the figure, and the rules that could be released: `sides` = [picture, what _roomFor found]. */
function _noRoom(sides) {
  const by = sides.flatMap(([own, go]) => go.by.map(b => ({ ...b, own }))), C = q => WandChecks.called(q), slope = by.find(b => b.why === 'slope' && !b.out), edge = by.some(b => b.why === 'edge'), worse = by.find(b => b.out), out = slope || edge || worse;
  const more = [], uniq = list => [...new Set(list)], put = (list, head) => { const n = list.length; if (n) more.push(`${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} ${head}${n > 2 ? ', ' : ': '}${_rulesInWords(list)}.`); };
  for (const [own] of sides) {
    const mine = by.filter(b => b.own === own && b.rules.length), far = mine.filter(b => b.why === 'slope' || b.why === 'edge');
    if (far.length && far.length === mine.length) put(uniq(far.flatMap(b => b.rules)), `${C(own)} und ${C(far[0].f)} zusammen`); else put(uniq(mine.flatMap(b => b.rules)), `${C(own)} hier`);
  }
  for (const [why, one, many] of [['line', 'ist an der Sicherheitslinie fixiert und bleibt', 'sind an der Sicherheitslinie fixiert und bleiben'], ['hung', 'hängt schon und bleibt', 'hängen schon und bleiben'], ['ledge', 'steht auf der Leiste und bleibt', 'stehen auf der Leiste und bleiben']]) { const ids = uniq(by.filter(b => b.why === why).map(b => b.f.id)); if (ids.length) more.push(`${_named(ids)} ${ids.length === 1 ? one : many} dort.`); }
  const fast = uniq(by.filter(b => b.why === 'locked' && (!out || b.rules.length)).map(b => b.f.id));
  if (fast.length) more.push(`${_named(fast)} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.`);
  return { rules: uniq(by.flatMap(b => b.rules)), text: `${slope ? `, sonst ragt ${WandChecks.called(slope.f)} über die Schräge` : edge ? ', sonst hängt ein Bild nicht mehr ganz an der Wand' : worse ? `, sonst ragt ${WandChecks.called(worse.f)} noch weiter über die Schräge` : ''}.${more.map(q => ` ${q}`).join('')}` };
}

/**
 * The one reckoning of a typed distance: how far each of the two goes when there are to be `by` cm more (or less) between them. `M` moves (the second one, with that one locked
 * the first), `N` gives way for what M has no room for. An M that sticks out above the slope already goes to where it fits where that is needed or
 * named, and N makes up for it; nearer to the wall it may be typed all the same. Rules, edge, slope, locks and partners of both count each time (`room`).
 * @param {number} sg  +1 when M is the second of the two, -1 when it is the first: the way it goes for more distance
 * @returns {{m: number, n: number, end: number, sides: [object, object][]} | {high: true}}  `m`, `n`: what each adds to the distance; `end`: the most (or least) change there is room for,
 *   `by` when there is room; `sides`: for _noRoom; `high`: M sticks out and fits nowhere this way, and nobody holds it
 */
function _gapPlan(M, N, sg, axis, by, oldVal, room) {
  const s = Math.sign(by), need = Math.abs(by), sticks = t => !!window.WandShape && WandShape.over({ ...M, [axis]: M[axis] + t * sg }).cm > 0, FAR = state.wall.width + state.wall.height;
  const goM = room(M, N, s * sg, need, false), direct = goM.cm >= need - 1e-9;
  if (sticks(0) && sticks(s * goM.cm)) {
    const less = room(M, N, -sg, FAR, false), more = room(M, N, sg, FAR, false), t = _fitsAt(M, axis, by * sg, ...(sg > 0 ? [-Math.min(less.cm, Math.max(0, oldVal)), more.cm] : [-more.cm, Math.min(less.cm, Math.max(0, oldVal))]));
    if (t !== null && !_deeperIn(_movedBy(M, axis, t), M).length) {
      const m = t * sg, p = Math.sign(by - m) || s, rest = Math.abs(by - m), all = room(N, M, -p * sg, rest, true), over = room(N, M, -p * sg, rest + 0.5, true), goN = over.cm < rest ? all : over, end = m + p * goN.cm, short = goN.cm < rest - 1e-9;
      // Taken as it is typed, unless it is the figure that is named here (rounded): there it fits.
      if (!direct || Math.abs(by - end) <= 0.2) return { m, n: p * Math.min(rest, goN.cm), end: short ? end : by, sides: [[M, { cm: 0, by: [{ f: M, why: 'slope', rules: [] }] }], [N, goN]] };
    } else if (t === null && !direct && ![...less.by, ...more.by].some(b => b.f !== M || !['edge', 'slope'].includes(b.why)) && !WandMounting.get(state).hung[M.id]) return { high: true };
  }
  const goN = direct ? { cm: 0, by: [] } : room(N, M, -s * sg, need - goM.cm, true), all = goM.cm + goN.cm;
  return { m: s * goM.cm, n: s * goN.cm, end: all < need - 1e-9 ? s * all : by, sides: [[M, goM], [N, goN]] };
}

/** Rules that tie pictures so that one goes another way than the other, or not as far: gaps of the same size, mirrored, a common middle height. */
const _bends = c => ['EQUAL_GAPS_H', 'EQUAL_GAPS_V', 'SYMMETRIC_H'].includes(c.type) || (c.type === 'CENTER_AT_FLOOR' && !!c.frameB && c.frameB !== c.frameA);
/**
 * The same where such a rule ties one of the two (NT-3): all it ties together are reckoned at once, with every rule kept and the new distance as one more. Null: no such rule.
 * @param {object[]} rules  those that count along this axis, without the one of the distance itself
 * @returns {{to: Map<string, number>, end: number, rules: object[], stops: object[]} | null}  `to`: where each of them goes; `end`: as above; `rules`: as few as keep it from the figure; `stops`: who has no room there
 */
function _gapTogether(fA, fB, axis, by, oldVal, rules) {
  const all = rules.filter(c => _met(c, _then.at)), ids = [...WandSolver.tied({ constraints: all }, [fA.id, fB.id])].filter(getFrame);
  if (!all.some(c => _bends(c) && WandRules.referencesAny(c, ids))) return null;
  const mine = all.filter(c => WandRules.referencesAny(c, ids)), F = ids.map(getFrame), size = axis === 'x' ? 'width' : 'height', { hung } = WandMounting.get(state), type = axis === 'x' ? 'GAP_H' : 'GAP_V', lead = fB.locked ? fA : fB;
  const stands = new Map(F.map(q => [q.id, q.locked ? 'locked' : axis === 'y' && q.staircaseLineLocked && isStaircaseWall() && _onStairLine(q) ? 'line' : q !== lead && hung[q.id] ? 'hung' : q !== lead && axis === 'y' && _standsOn(q) ? 'ledge' : '']));
  const inZone = new Map(), rooms = clear => Object.fromEntries(F.map(q => {
    const at = q[axis], to = way => {
      const edge = Math.max(0, way < 0 ? at : state.wall[size] - at - q[size]), last = _underSlopeTo(q, axis, way * edge), by = last !== null ? last : way * edge, z = clear ? _clearTo(q, axis, by, true) : null;
      if (z) inZone.set(q.id + way, z.zone);
      return at + (z ? z.by : by);
    }, own = stands.get(q.id) ? [at, at] : [to(-1), to(1)], free = [-Infinity, Infinity];
    return [q.id, axis === 'x' ? { x: own, y: free } : { x: free, y: own }];
  }));
  let room = rooms(false);
  const G = Object.fromEntries(F.map(q => [q.id, { x: [-1e5, 1e5], y: [-1e5, 1e5] }]));
  /** Where they all go for this change, null when they cannot. */
  const put = (v, kept = mine, box = room) => {
    if (!WandSolver.isKiwiAvailable()) return null;
    const gap = { id: '~gap', type, frameA: fA.id, frameB: fB.id, value: oldVal + v, priority: 1, enabled: true }, list = [gap, ...kept], r0 = Object.fromEntries(F.map(q => [q.id, { x: box[q.id].x.map((n, i) => (Number.isFinite(n) ? n : G[q.id].x[i])), y: box[q.id].y.map((n, i) => (Number.isFinite(n) ? n : G[q.id].y[i])) }]));
    let r;
    try { r = _ksSolve({ ...state, frames: F.map(q => ({ ...q, locked: false })), constraints: list }, { may: new Set(ids), hold: new Set(kept.map(c => c.id)), room: r0 }, false); } catch (e) { return null; }
    const at = new Map(F.map(q => [q.id, { ...q, [axis]: r.pos[q.id][axis] }])), inside = F.every(q => at.get(q.id)[axis] > r0[q.id][axis][0] - 0.005 && at.get(q.id)[axis] < r0[q.id][axis][1] + 0.005);
    return inside && list.every(c => _evaluateRule(c, at, state.wall, 0.005).pass) ? new Map(ids.map(id => [id, at.get(id)[axis]])) : null;
  };
  // Who sticks into the free space of a window already may pass it, as in _roomFor; else it goes no deeper.
  let there = put(by);
  if (there && F.some(q => _deeperIn(_movedBy(q, axis, there.get(q.id) - q[axis]), q).length)) there = null;
  if (!there) { room = rooms(true); there = put(by); }
  if (there) return { to: there, end: by, rules: [], stops: [] };
  let lo = 0, hi = by, to = new Map(F.map(q => [q.id, q[axis]]));
  for (let i = 0; i < 30; i++) { const v = (lo + hi) / 2, p = put(v); if (p) { lo = v; to = p; } else hi = v; }
  const beyond = lo + Math.sign(by) * Math.min(0.3, Math.abs(by - lo)), open = q => put(beyond, mine, { ...room, [q.id]: G[q.id] });
  const at = q => room[q.id][axis].some(v => Math.abs(v - to.get(q.id)) < 0.02), tight = F.filter(at), alone = tight.filter(open);
  let less = mine;
  if (!put(beyond, [])) less = []; else for (const c of [...mine].sort((a, b) => _bends(b) - _bends(a))) { const rest = less.filter(q => q !== c); if (!put(beyond, rest)) less = rest; }
  const inWay = q => [-1, 1].filter((w, i) => Math.abs(room[q.id][axis][i] - to.get(q.id)) < 0.02).map(w => inZone.get(q.id + w)).find(Boolean);
  const why = q => stands.get(q.id) || (inWay(q) ? 'zone' : WandShape.slope(state.wall) && room[q.id][axis].some((v, i) => Math.abs(v - to.get(q.id)) < 0.02 && Math.abs(v - (i ? state.wall[size] - q[size] : 0)) > 0.02) ? 'slope' : 'edge');
  return { to, end: lo, rules: less, stops: (alone.length ? alone : tight).map(q => ({ f: q, why: why(q), zone: inWay(q), out: !stands.get(q.id) && WandShape.over({ ...q, [axis]: to.get(q.id) }).cm > 0, rules: [] })) };
}

/** Who hangs elsewhere since `was` though it hangs on the wall already, who stood on a ledge then and does not now, who reaches over the picture rail now: never without a word. */
function _leftPlace(was) {
  const { hung } = WandMounting.get(state), gone = f => { const p = was.get(f.id); return p && Math.hypot(f.x - p.x, f.y - p.y) > 0.05; }, F = state.frames.filter(gone), up = F.filter(f => hung[f.id]).map(f => f.id);
  const off = !window.WandLedge ? [] : F.filter(f => WandLedge.under({ ...f, ...was.get(f.id) }) && !WandLedge.under(f)).map(f => f.id);
  const rail = window.WandRail && WandRail.isRail(state) ? WandRail.get(state).railYCm : -Infinity, high = F.filter(f => f.y < rail - 0.05 && was.get(f.id).y >= rail - 0.05).map(f => f.id);
  return [up.length && `${_named(up)} ${up.length === 1 ? 'hängt schon und ist' : 'hängen schon und sind'} im Plan jetzt an einer anderen Stelle.`,
    off.length && `${_named(off)} ${off.length === 1 ? 'steht' : 'stehen'} nicht mehr auf der Leiste.`,
    high.length && `${_named(high)} ${high.length === 1 ? 'reicht' : 'reichen'} jetzt über die Schiene.`].filter(Boolean).join(' ');
}

/** `leaving`: the field has lost the focus. A figure that does not fit is refused either way; after Enter the field stays open. */
function commitInlineGapEdit(leaving) {
  if (!_inlineCtx) return;
  let newVal = _inlineInput._wandShown && _inlineInput.value === _inlineInput._wandShown.text ? _inlineCtx.oldVal : WandUnits.parseNumberInput(_inlineInput.value);
  if (isNaN(newVal) || newVal < 0) { WandUnits.sayUnread(_inlineInput); closeInlineEdit(); return; }

  const { dir, frameAId, frameBId, oldVal: shown } = _inlineCtx;
  if (Math.abs(newVal - shown) < 0.01) { closeInlineEdit(); return; }      // the figure on the label is rounded: it only tells whether another one was typed

  const fA = getFrame(frameAId);
  const fB = getFrame(frameBId);
  if (!fA || !fB) { closeInlineEdit(); return; }
  // Both locked, nothing can move. The figure stays, also the one of a rule, and no undo step is written (it used to name a new distance all the same).
  if (fA.locked && fB.locked) {
    closeInlineEdit();
    showRuleToast(`„${fA.name}“ und „${fB.name}“ sind gesperrt. Entsperre eines davon, dann lässt sich der Abstand ändern.`);
    return;
  }

  // The pictures that move stay on the wall (7033 cm hung one far outside) and under the slope (ES-3). The second of the two moves, and where it has no
  // room left the first one gives way with the rest: the figure named below is what the two of them have together, with all that rules tie to them.
  const axis = dir === 'h' ? 'x' : 'y', side = dir === 'h' ? 'width' : 'height', apartNow = () => Math.round((fB[axis] - fA[axis] - fA[side]) * 1e6) / 1e6 + 0, oldVal = apartNow();      // reckoned from where they hang: a centred A4 has half millimetres
  const gapType = dir === 'h' ? 'GAP_H' : 'GAP_V', existing = state.constraints.find(c => c.type === gapType && ((c.frameA === frameAId && c.frameB === frameBId) || (c.frameA === frameBId && c.frameB === frameAId)));
  const fixedBy = id => _rulesNow([id]).rules.filter(c => c !== existing && WandRules.axis(c, CT) === axis);
  const kept = c => WandSolver.getSolverId(state) === 'kiwi' || !_isKiwiOnlyRule(c) || _met(c, _then.at);      // the older reckoning knows those only while they are met
  // Tied to each other by other rules this way: no figure can come between them. Nothing moves, and the rules are named (both went along by a few cm).
  const chain = _tieBetween(fA.id, fB.id, fixedBy(fA.id).filter(c => _RIGID.includes(c.type)));
  const holds = rules => { const n = rules.length; closeInlineEdit(); sayHeld({ rules, text: `${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} diesen Abstand${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}. Abstand: ${WandUnits.formatLength(oldVal)}` }); };
  if (chain.length) { holds(chain); return; }
  const no = (text, rules = []) => {
    sayHeld({ rules, text });
    if (leaving || rules.length) closeInlineEdit();        // beside "Regel lösen" no field: leaving it would say the same again
    else { _inlineInput.select(); _inlineInput.dispatchEvent(new Event('change', { bubbles: true })); }      // home-ui.js marks it as a fresh figure: the next click must not take the mark away
  };
  const M = fB.locked ? fA : fB, N = fB.locked ? fB : fA, sg = fB.locked ? -1 : 1, by = newVal - oldVal, between = `Zwischen „${fA.name}“ und „${fB.name}“`;
  const room = (f, other, way, cm, giveWay) => _roomOnStairs(_roomFor(f, other, axis, way, cm, fixedBy(f.id).filter(kept), giveWay), f, other, axis, way, existing);
  const bent = _gapTogether(fA, fB, axis, by, oldVal, _rulesNow([fA.id, fB.id]).rules.filter(c => c !== existing && kept(c) && WandRules.axis(c, CT) === axis)), go = bent || _gapPlan(M, N, sg, axis, by, oldVal, room);
  let refuse = null;
  const wish = newVal;                                      // as it was typed
  const block = (bent ? bent.stops : (go.sides || []).flatMap(([, g]) => g.by)).filter(b => b.why === 'zone').map(b => b.zone)[0] || null;      // one of them sticks into the free space of it already
  if (go.high) return no(`„${M.name}“ ragt schon über die Schräge. Schieb es zuerst darunter.`);
  if (Math.abs(by - go.end) > 1e-9) {
    const fits = Math.max(0, oldVal + go.end), most = `${between} ${by > go.end ? `passen höchstens ${WandUnits.formatLength(fits)}` : `müssen mindestens ${WandUnits.formatLength(fits)} bleiben`}`;
    if (Math.abs(by - go.end) > 0.2) {
      const n = bent ? bent.rules.length : 0, { text, rules } = _noRoom(bent ? [[fB, { by: bent.stops }]] : [...go.sides].sort((p, q) => (q[0] === fB) - (p[0] === fB)));
      refuse = () => (block ? no(`${WandChecks.called(block.label)} ist im Weg. ${Math.abs(fits - oldVal) < 0.05 ? `Abstand: ${WandUnits.formatLength(oldVal)}` : `Möglich sind ${WandUnits.formatLength(fits)}.`}`)
        : !bent ? no(`${most}${text}`, rules) : n && !bent.stops.length ? holds(bent.rules)
        : no(`${most}${text}${n ? ` ${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} die Bilder zusammen${n > 2 ? ', ' : ': '}${_rulesInWords(bent.rules)}.` : ''}`, bent.rules));
      // The figure named has to be there when it is typed: with a window or a door on the wall it is tried first.
      if (!WandZones.list(state).length || Math.abs(fits - oldVal) < 0.05) return refuse();
    }
    newVal = fits;                                         // the figure named above is rounded: typed as it stands there it is taken
    if (Math.abs(newVal - oldVal) < 0.01 && !(go.m && go.n)) { closeInlineEdit(); return; }
  }

  const back = _noteFrames(), ruled = existing && existing.value;
  let sent, movedId, aim;
  /** The step itself: each of them at its new place, the rule of the distance with its new figure. */
  const step = (to, value) => {
    for (const [id, v] of to) getFrame(id)[axis] = v;
    // Made the other way round (first the right one, then the left one) its figure counts from there: the plain one sent the picture to the other side.
    if (existing) existing.value = existing.frameA === frameAId ? value : -(value + fA[side] + fB[side]);
    // Tell solver which frames were intentionally moved so it won't override them
    const ids = [...to.keys()];
    aim = to;
    movedId = ids.includes(M.id) || !ids.length ? M.id : N.id;
    sent = _askedNow([frameBId, frameAId]);
    _inHand = [frameAId, frameBId];
    try { applyAndCommit(ids.length > 1 ? ids : movedId, undefined, undefined, ids.length > 1 ? ids : null); } finally { _inHand = []; }
  };
  const both = (m, n) => new Map([[M, m * sg], [N, -n * sg]].filter(([, v]) => Math.abs(v) > 1e-9).map(([f, v]) => [f.id, back.at.get(f.id)[axis] + v])), undone = () => { if (existing) existing.value = ruled; back(); };
  step(bent ? new Map([...bent.to].filter(([id, v]) => Math.abs(v - getFrame(id)[axis]) > 0.005)) : both(go.m, go.n), newVal);
  /** What makes this step one that is not taken, or null. */
  const wrong = () => {
    // A new figure that no side of a window or a sofa has room for, that would push a locked picture or, by the next rule, bring
    // another one over the edge of the wall (RC-2) or above a slope: refused, all stays.
    // Legacy hangs a picture where it is typed, also onto a window; a locked one stays there too.
    const from = [...back.at.values()], shoved = state.frames.filter(f => { const p = back.at.get(f.id); return f.locked && p && Math.hypot(f.x - p.x, f.y - p.y) > 0.05; }), out = shoved.length ? [] : applyAndCommit.out;
    // The solvers know the wall as a rectangle. Also the picture of the figure itself, where a rule or a window put it elsewhere than it was typed.
    const above = shoved.length || out.length || !window.WandShape ? [] : state.frames.filter(f => { const p = back.at.get(f.id); return p && WandShape.over(f).cm > WandShape.over({ ...f, ...p }).cm + 0.05; }).map(f => f.id);
    const onto = existing && !shoved.length && !out.length && !above.length && WandSolver.getSolverId(state) === 'kiwi' ? WandSolver.shovedOn(state, from, undefined, true) : [];
    // Nobody lies deeper on a window or a sofa than before, or nearer to it than its free space allows (AB-1).
    const deep = state.frames.flatMap(f => { const p = back.at.get(f.id); return p ? _deeperIn(f, p) : []; });
    const line = onto.length || shoved.length || out.length || above.length ? [] : applyAndCommit.line;
    return onto.length || shoved.length || out.length || above.length || line.length || deep.length ? { onto, shoved, out, above, line, deep } : null;
  };
  // One that does not give way was not brought along by the solver either, where a window stops the other one.
  const firm = !bent && (WandMounting.get(state).hung[N.id] || (axis === 'y' && _standsOn(N))), there = v => Math.abs(apartNow() - v) <= 0.1 && !(firm && Math.abs(N[axis] - back.at.get(N.id)[axis]) > 0.05), bad = wrong();
  if (bad || !there(newVal)) {
    // A window or a door has stopped one of them (with a fixed rule it is the solver that pushes somebody elsewhere). The other one gives way for the rest where
    // it can (GN-3); else nothing moves, and what is possible is named. `can`: the distance that is there when both have done what they can.
    const said = applyAndCommit.said, asked = [fB, fA].filter(f => Math.abs(f[axis] - sent.get(f.id)[axis]) > 0.05), zones = WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame');
    const why = asked.map(f => _inTheWay(f, dir)).find(t => t.endsWith(' ist im Weg.')), lies = zones.find(z => [...aim].some(([id, v]) => { const f = { ...getFrame(id), ...back.at.get(id) }, r = WandZones.expanded(z); return _overlapDepth(_movedBy(f, axis, v - f[axis]), r) > _overlapDepth(f, r) + _DROP_TOL; }));
    const sentBy = [...(said && said.held ? said.by.rules : []), ...(go.sides || []).flatMap(([, g]) => g.by.flatMap(b => b.rules))];      // the one that sent the other of the two there
    undone();
    let can = null, near = block || (bad && bad.deep[0]) || null, got = false;              // `got`: the step stands
    // A most is known: the typed one is tried first all the same, for where one of them stops earlier the other one may have room past the window.
    for (const goal of bent || !zones.length ? [] : refuse ? [wish, newVal] : [newVal]) {
      if (got) break;
      const on = existing && existing.enabled, tried = (m, n) => { const v = oldVal + m + n; step(both(m, n), v); return !wrong() && there(v) ? v : null; };
      if (existing) existing.enabled = false;              // else it would push the other one where this one is stopped
      const went = (m, n) => { step(both(m, n), goal); const r = [(M[axis] - back.at.get(M.id)[axis]) * sg, (back.at.get(N.id)[axis] - N[axis]) * sg]; near = near || zones.find(z => [...WandSolver.tied(state, [fA.id, fB.id])].some(id => getFrame(id) && _atZone(getFrame(id), z, dir))); undone(); return r; };
      let [m] = went(go.m, go.n), n, more = null;
      const rest = goal - oldVal - m;
      [m, n] = went(m, room(N, M, -Math.sign(rest) * sg, Math.abs(rest), true).cm * Math.sign(rest));
      if (existing) { existing.enabled = on; rememberRules(); }      // as before the try: else the next drawing takes it for a step, and a soft rule brings somebody back in a step that was refused
      if (Math.abs(m + n) > 0.05) { more = tried(m, n); got = more !== null && there(goal); if (!got) undone(); }
      if (more !== null && (more < 0 || !(why || lies || near))) more = null;      // a figure to type, and one that a thing on the wall has left
      if (more !== null && (can === null || (more - can) * by > 0)) can = more;
      if (got && refuse && goal === wish) { refuse = null; newVal = wish; }
    }
    if (refuse && got) { undone(); refreshAll(); return refuse(); }
    if (!got) {
      closeInlineEdit(); refreshAll();
      const { onto, shoved, out, above, line } = bad || {}, stop = lies || near, zone = why || (stop && `${WandChecks.called(stop.label)} ist im Weg.`);
      if (bad && (!zone || onto.length || shoved.length || line.length)) {
        const far = [...shoved.map(f => f.id), ...out, ...above, ...line], tie = c => c.enabled !== false && c !== existing && WandRules.axis(c, CT) === axis && WandRules.referencesAny(c, far) && (c.priority <= 2 || _met(c, back.at));
        const rules = [...new Set([existing, ...(far.length ? state.constraints.filter(tie) : sentBy.filter(c => c !== existing))].filter(Boolean))], n = rules.length;
        sayHeld({ rules, text: `Das geht hier nicht: ${out.length ? `${_named(out)} ${out.length === 1 ? 'käme' : 'kämen'} über den Rand der Wand.` : above.length ? `${_named(above)} ${above.length === 1 ? 'käme' : 'kämen'} über die Schräge.` : onto.length ? _ontoText(onto) : line.length ? _fixedText(line) : `${_named(shoved.map(f => f.id))} ${shoved.length === 1 ? 'ist gesperrt und müsste' : 'sind gesperrt und müssten'} sich verschieben.`}${n ? ` ${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} die Bilder zusammen${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.` : ''}` });
        return;
      }
      const held = !bad && said && said.held && !(bent && lies) ? said.by : null;      // not who was fetched back: that is undone; nor what a window that stopped one of them did to the others by the rule
      sayHeld({ rules: held ? held.rules : [], text: `${held ? held.text : zone || _inTheWay(getFrame(movedId), dir)} ${can === null ? `Abstand: ${WandUnits.formatLength(oldVal)}` : `Möglich sind ${WandUnits.formatLength(can)}.`}` });
      return;
    }
  }
  if (refuse) { undone(); refreshAll(); return refuse(); }
  const { said, over } = applyAndCommit;                 // refreshAll reckons once more, then there is nothing to say
  saveToHistory();
  closeInlineEdit();
  refreshAll();
  const p = back.at.get(N.id), gone = N[axis] - p[axis], aside = Math.abs(gone) > 0.05 && `${WandChecks.called(N)} ist dafür nach ${dir === 'h' ? (gone < 0 ? 'links' : 'rechts') : gone < 0 ? 'oben' : 'unten'} gerückt.`;
  const under = go.m * by < 0 && !WandShape.over(M).cm && `${WandChecks.called(M)} hängt jetzt unter der Schräge.`;      // it went the other way than for the distance
  // What was moved may now stick to a third picture or lie on it: never without a word.
  const now = _touchingPairs().find(p => p.ids.includes(movedId) && !(p.ids.includes(frameAId) && p.ids.includes(frameBId)));
  const gap = `Abstand: ${WandUnits.formatLength(apartNow())}`;
  const text = !now ? (over ? `${gap}. ${over}` : gap)
    : now.d < -0.05 ? `${gap}. Jetzt liegen „${now.a}“ und „${now.b}“ übereinander.`
    : over ? `${gap}. ${over}` : `${gap}. Jetzt ist zwischen „${now.a}“ und „${now.b}“ kein Platz mehr.`;
  // The figure is reached: nobody was held, whatever the way there (FR-2). When the other one of the two gave way for it, that is said. A soft
  // rule that had to give way or fetched its picture back is said here, too: this message covers the one of the step.
  const lie = WandSolver.shovedOn(state, [...back.at.values()], undefined, true), deep = lie.filter(q => _overlapDepth(getFrame(q.id), q.zone) > _DROP_TOL), close = lie.filter(q => !deep.some(o => o.id === q.id));
  const onto = [/jetzt auf „/.test(text) ? '' : _onText(deep), _nearText(close)].filter(Boolean).join(' ');      // the older reckoning stops at no window, and a soft rule may bring one back over a sofa
  const rest = said ? said.rest : [], more = [aside, under, onto, _leftPlace(back.at), ...rest.map(q => q.text)].filter(Boolean);
  if (more.length) sayHeld({ rules: [...new Set(rest.flatMap(q => q.rules))], text: `${text}${text.endsWith('.') ? '' : '.'} ${more.join(' ')}` }); else showRuleToast(text);
}

/** Pictures with less than 1 cm between them: [{ ids, a, b, d }], d < 0 = they overlap. */
function _touchingPairs() {
  const out = [], F = state.frames;
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const p = F[i], q = F[j], d = Math.max(q.x - p.x - p.width, p.x - q.x - q.width, q.y - p.y - p.height, p.y - q.y - q.height);
    if (d < 1) out.push({ ids: [p.id, q.id], a: p.name, b: q.name, d });
  }
  return out;
}

_inlineInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); commitInlineGapEdit(); }
  if (e.key === 'Escape') { e.preventDefault(); closeInlineEdit(); }
  e.stopPropagation(); // prevent canvas shortcuts
});
_inlineInput.addEventListener('blur', () => {
  // Small delay to allow click on overlay unit label
  setTimeout(() => { if (_inlineCtx) commitInlineGapEdit(true); }, 100);
});

// Intercept clicks on gap labels in the SVG
document.getElementById('wall-svg').addEventListener('click', (e) => {
  const gapGroup = e.target.closest('.gap-label-click');
  if (gapGroup) {
    e.stopPropagation();
    openInlineGapEdit(gapGroup, e.target);
  }
});

// Also make frame dimension labels editable on double-click (width / height above frames)
// and frame position X/Y on canvas. For frames inside a group, dblclick is
// already handled as "deep select" by onSvgMouseDown (e.detail === 2 branch);
// don't open the position editor in that case — the user wants to edit the
// child as a whole, not jump straight into the X input.
document.getElementById('wall-svg').addEventListener('dblclick', (e) => {
  const frameG = e.target.closest('[data-frame-id]');
  if (!frameG) return;
  const fid = frameG.dataset.frameId;
  const f = getFrame(fid);
  if (!f) return;

  const grp = (typeof getGroupForFrame === 'function') ? getGroupForFrame(fid) : null;
  if (grp) return;

  // Ungrouped frame — existing behavior: select + focus X input.
  selectFrame(fid);
  const feX = document.getElementById('fe-x');
  if (feX) { feX.focus(); feX.select(); }
});

// ---------------------------------------------------------------------------
// UNIT SYSTEM
// ---------------------------------------------------------------------------

function handleUnitSystemChange(newSystem) {
  if (newSystem !== 'metric' && newSystem !== 'imperial') return;
  WandUnits.setSystem(newSystem);
  // Re-display wall dimension inputs in the new unit
  updateWallDimInputs();
  saveToHistory();
  refreshUI();
}

function updateWallDimInputs() {
  // Whole centimetres without a decimal; 312.5 must not read 313.
  const d = v => WandUnits.isImperial() ? 2 : Math.abs(v - Math.round(v)) < 1e-6 ? 0 : undefined;
  WandUnits.setInputValue('wall-width', state.wall.width, d(state.wall.width));
  WandUnits.setInputValue('wall-height', state.wall.height, d(state.wall.height));
}

function updateUnitSystemUI() {
  const sel = document.getElementById('unit-system-select');
  if (sel) sel.value = WandUnits.getSystem();
  updateWallDimInputs();
  _typeEditorUnit();
  // Centre-line field, presets and the eye-level tooltips follow the unit
  updateCentreLineUI(true);
}

window.handleUnitSystemChange = handleUnitSystemChange;
window.updateUnitSystemUI = updateUnitSystemUI;

// ---------------------------------------------------------------------------
// TOGGLES / CLEAR / PRINT
// ---------------------------------------------------------------------------

document.getElementById('toggle-constraints').onchange = (e) => { state.showConstraintLines = e.target.checked; render(); };
document.getElementById('toggle-drills').onchange      = (e) => { state.showDrillPoints = e.target.checked; render(); };
document.getElementById('toggle-dims').onchange        = (e) => { state.showDimensions = e.target.checked; render(); };
document.getElementById('toggle-images').onchange      = (e) => { state.showImages = e.target.checked; render(); };

document.getElementById('btn-clear').onclick = () => {
  // H5, Zuhause: it can be taken back, so it happens at once and the message offers "Rückgängig".
  if (window.WandHome && WandHome.on()) { if (!state.frames.length && !state.guides.length) return; _clearAll(); WandImagePool.showUndoToast('Die Wand ist leer.', () => undo(), 7000); return; }
  WandDialogs.confirm('Alle Bilder, Regeln und Hilfslinien dieser Wand löschen?\n\nMit „Rückgängig“ kommen sie zurück.', { ok: 'Alles löschen', danger: true }, _clearAll);
};
function _clearAll() {
  // Only the layout on the wall goes. Frame types belong to the whole project (walls.js, variants.js):
  // pictures on the other walls and in the other ideas still point to them.
  state.frames = []; state.constraints = [];
  state.guides = []; state.guideLocks = []; state.selectedGuideId = null;
  state.nextGuideId = 1; state.nextGuideLockId = 1;
  state.groups = []; state.nextGroupId = 1; state.selectedGroupId = null;
  state.selectedFrameId = null; state.selectedFrameIds = new Set(); state.nextConstraintId = 1; state.violations = [];      // nextFrameId and nextTypeId go on: see restoreSnapshot; a type id handed out twice would be adopted by pictures on other walls
  saveToHistory();
  closeTypeEditor(); render(); updateFrameList(); updateFrameEditor(); updateConstraintList(); updateFrameTypeList(); updateDrillTable(); updateViolations();
  if (window.renderGuidesPanel) renderGuidesPanel();
  if (window.renderGuideLocksPanel) renderGuideLocksPanel();
}

function _setPrintTitle(t) { const el = document.getElementById('print-title'); if (el) el.textContent = t; }
document.getElementById('btn-print-close').onclick = () => { document.getElementById('print-overlay').style.display = 'none'; };

// ---------------------------------------------------------------------------
// LOAD EXAMPLE
// ---------------------------------------------------------------------------

document.getElementById('btn-load-example').onclick = loadExample;

// Builds Phil's real "Bilderwand" (430 × 242 cm, 8 frames, frame types from
// the archived project document) into `state` — data only: no DOM, no
// solver. The hand-entered start positions reproduce the expected drill
// table of the golden test (tests/smoke/golden-bilderwand.spec.js).
// goOn: there was a plan before. The numbers then go on (see restoreSnapshot: a number used twice takes over the tick
// "Hängt" and the rules of another picture).
function populateExampleBilderwand(goOn = false) {
  state.frames = []; state.constraints = []; state.frameTypes = [];
  state.selectedFrameId = null; state.selectedFrameIds = new Set();
  if (!goOn) state.nextFrameId = state.nextConstraintId = state.nextTypeId = 1;
  state.wall = { width: 430, height: 242, type: 'flat', staircase: { inputMode: 'points', startXcm: 0, startYcm: 201.5, endXcm: 430, endYcm: 72.5, runCm: 430, riseCm: 129, diagonalLengthCm: 449, risePercent: 30, direction: 'ascending', safetyDistanceCm: 20, showSafetyLine: true, showSafetyBand: true, snapToSafetyLine: true },
    // Table and chairs in front of the wall: chair backrests ≈ 80 cm (spec §golden).
    // With 10 cm clearance the lowest frame edge must stay ≥ 90 cm above the floor.
    zones: [{ id: 'z1', kind: 'furniture', label: 'Stuhllehnen', x: 0, y: 242 - 80, width: 430, height: 80, clearanceCm: 10, furniture: null }], hanging: { method: 'drill', railYCm: 3, cordMaxKg: null, railMaxKgPerM: null } };

  // --- Frame types from document ---
  const types = [
    { name:'Typ A', shortSide:52,   longSide:72,   mountOffsetPortrait:11.3, mountOffsetLandscape:11.0 },
    { name:'Typ B', shortSide:52,   longSide:52,   mountOffsetPortrait:7.2,  mountOffsetLandscape:7.2  },
    { name:'Typ C', shortSide:32,   longSide:42,   mountOffsetPortrait:7.3,  mountOffsetLandscape:7.3  },
    { name:'Typ D', shortSide:14.8, longSide:19.7, mountOffsetPortrait:3.2,  mountOffsetLandscape:3.2  },
    { name:'Typ E', shortSide:33.2, longSide:43.2, mountOffsetPortrait:7.2,  mountOffsetLandscape:7.2  },
  ];
  // Phil measured every hanger on the real frames (archived document).
  for (const td of types) state.frameTypes.push(createFrameType({ ...td,
    hardware: { type: 'sawtooth', dropCm: td.mountOffsetPortrait, insetCm: null, measured: true, measuredUnderLoad: false } }));

  const [ftA, ftB, ftC, ftD, ftE] = state.frameTypes;

  // --- Frames ---
  const fd = [
    { name:'Bild 1', typeId:ftA.id, orient:'portrait',  x:189,   y:80    },
    { name:'Bild 2', typeId:ftA.id, orient:'landscape', x:97,    y:80    },
    { name:'Bild 3', typeId:ftA.id, orient:'portrait',  x:261,   y:71.2  },
    { name:'Bild 4', typeId:ftB.id, orient:'portrait',  x:180,   y:18    },
    { name:'Bild 5', typeId:ftC.id, orient:'portrait',  x:114.6, y:28    },
    { name:'Bild 6', typeId:ftE.id, orient:'landscape', x:265.4, y:28    },
    { name:'Bild 7', typeId:ftD.id, orient:'portrait',  x:323,   y:56.2  },
    { name:'Bild 8', typeId:ftD.id, orient:'portrait',  x:89.8,  y:39.15 },
  ];

  for (const [i, d] of fd.entries()) {
    const f = createFrame({ name: d.name, color: FRAME_COLORS[i], orientation: d.orient, x: d.x, y: d.y });
    applyTypeToFrame(f, d.typeId, d.orient);
    state.frames.push(f);
  }

  const fid = name => state.frames.find(f => f.name === name).id;

  // Constraints
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_TOP',      priority:1, frameA:fid('Bild 1'), frameB:fid('Bild 2'), value:0,  userLabel:'B1 ↑ = B2 ↑', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_BOTTOM',   priority:1, frameA:fid('Bild 4'), frameB:fid('Bild 5'), value:0,  userLabel:'B4 ↓ = B5 ↓', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_TOP',      priority:1, frameA:fid('Bild 5'), frameB:fid('Bild 6'), value:0,  userLabel:'B5 ↑ = B6 ↑', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_CENTER_V', priority:1, frameA:fid('Bild 5'), frameB:fid('Bild 8'), value:0,  userLabel:'B8 Mitte = B5 Mitte', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'WALL_CENTER_H',      priority:2, frameA:fid('Bild 1'), frameB:null,          value:0,  userLabel:'B1 zentriert', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'FIXED_BOTTOM_FLOOR', priority:2, frameA:fid('Bild 1'), frameB:null,          value:90, userLabel:'B1 UK 90 cm v. Boden', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'OFFSET_LEFT_EDGE',   priority:2, frameA:fid('Bild 1'), frameB:fid('Bild 4'), value:-9, userLabel:'B4 li = B1 li −9 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'CENTER_ON_FRAME_H',  priority:2, frameA:fid('Bild 3'), frameB:fid('Bild 6'), value:0,  userLabel:'B6 über B3 zentriert', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 2'), frameB:fid('Bild 1'), value:20, userLabel:'B2→B1: 20 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 1'), frameB:fid('Bild 3'), value:20, userLabel:'B1→B3: 20 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 3'), frameB:fid('Bild 7'), value:10, userLabel:'B3→B7: 10 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 8'), frameB:fid('Bild 5'), value:10, userLabel:'B8→B5: 10 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_V', priority:2, frameA:fid('Bild 4'), frameB:fid('Bild 1'), value:10, userLabel:'B4↓→B1↑: 10 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_V', priority:2, frameA:fid('Bild 6'), frameB:fid('Bild 3'), value:10, userLabel:'B6↓→B3↑: 10 cm', enabled:true });
  state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_V', priority:2, frameA:fid('Bild 6'), frameB:fid('Bild 7'), value:-5, userLabel:'B7 5 cm über B6↓', enabled:true });

}

/** Nobody has said or drawn anything about the open wall yet: it is the one every new project begins with. */
function _wallUntouched() {
  const w = state.wall;
  return !state.frames.length && !WandZones.list(state).length && !(state.guides || []).length && !(w.datums || []).length
    && w.width === 430 && w.height === 242 && !w.widthConfirmed && w.type !== 'staircase' && !w.slope && !w.color && !w.studs && (w.hanging || {}).method !== 'rail';
}

function loadExample() {
  // The example brings its own frame types and counters: it would break
  // the other walls of a project. Nothing is replaced then.
  if (window.WandWalls && WandWalls.list(state).length > 1) {
    if (window.WandProjects && WandProjects._showToast) WandProjects._showToast('Das Beispiel ersetzt Rahmentypen und Bilder. In einem Projekt mit mehreren Wänden lässt es sich nicht laden — lege dafür ein neues Projekt an.');
    return;
  }
  // Wall, furniture and frame types belong to all ideas together, and their undo steps take over the wall of today when an
  // idea is opened (variants-ui.js, _vuRebase): one's own wall would be gone for good.
  if ((state.variants || []).length > 1) {
    WandProjects._showToast(WandWords.say('Das Beispiel würde die Wand für alle Varianten ersetzen. Lege dafür ein neues Projekt an.'));
    return;
  }
  if (window.WandHome && WandHome.on() && !_wallUntouched()) {
    // One undo step brings the wall back (H5), but only until the page is loaded anew, and a second later the example is
    // what is stored (job 39). So this one asks first (GG-1).
    WandDialogs.confirm('Das Beispiel ersetzt, was an dieser Wand ist: Bilder, Möbel, Masse und alles, was im Raum eingebaut ist. Danach wird dein Plan so gespeichert.\n\nDirekt danach bringt „Rückgängig“ alles zurück, später vielleicht nicht mehr.',
      { title: 'Beispiel laden?', ok: 'Beispiel laden', danger: true, calm: true },
      () => { _loadExample(); WandImagePool.showUndoToast('Das Beispiel ist jetzt an der Wand.', () => undo(), 7000); });
    return;
  }
  if (state.frames.length > 0) {
    if (window.WandProjects && WandProjects.hasUnsavedChanges()) WandProjects.confirmDiscardChanges('Laden', r => { if (r !== 'cancel') _loadExample(); });
    else WandDialogs.confirm('Den jetzigen Inhalt durch das Beispiel ersetzen?', { ok: 'Beispiel laden' }, _loadExample);
    return;
  }
  _loadExample();
}

function _loadExample() {
  saveToHistory();
  const { mounting } = state.wall;
  populateExampleBilderwand(true);
  state.wall.mounting = mounting || null;                    // the notes from "Aufhängen" are no part of a step: undo could not bring them back
  state.groups = []; state.selectedGroupId = null;
  updateWallDimInputs();                                     // 430 stood there as inches in a project in inches
  updateWallTypeUI();
  closeTypeEditor();

  applyAndCommit();
  fitView();
  render();
  updateFrameTypeList();
  updateFrameList();
  updateFrameEditor();
  updateConstraintList();
  updateDrillTable();
  updateViolations();
  updateSettingsUI();
  populateTypeSelects();
  saveToHistory();
}

// ---------------------------------------------------------------------------
// UTILITY
// ---------------------------------------------------------------------------

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ---------------------------------------------------------------------------
// COPY / PASTE FRAMES (with constraints)
// ---------------------------------------------------------------------------

let _clipboard = null; // { frames: [...], constraints: [...], order: [ids, the lowest first] }

function copySelectedFrames() {
  const selIds = new Set(state.selectedFrameIds);
  if (selIds.size === 0 && state.selectedFrameId) selIds.add(state.selectedFrameId);
  if (selIds.size === 0) return;

  // Deep-copy selected frames
  const frames = state.frames
    .filter(f => selIds.has(f.id))
    .map(f => JSON.parse(JSON.stringify(f)));

  // Collect constraints whose frames are ALL in the selection
  const constraints = state.constraints
    .filter(c => WandRules.frameIds(c).every(id => selIds.has(id)))
    .map(c => JSON.parse(JSON.stringify(c)));

  _clipboard = { frames, constraints, order: drawOrder().filter(f => selIds.has(f.id)).map(f => f.id) };      // order: what lies on top
  showRuleToast(`${frames.length} ${frames.length === 1 ? 'Bild' : 'Bilder'} kopiert` +
    (constraints.length > 0 ? ` (+ ${constraints.length} Regeln)` : ''));
}

function pasteFrames() {
  if (!_clipboard || _clipboard.frames.length === 0) return;
  if (!WandPlan.allowFrames(_clipboard.frames.length)) return;

  const OFFSET = 3; // cm offset so pasted frames don't sit exactly on top
  const oldToNewId = new Map();

  // Create new frames from clipboard
  const newFrames = [];
  for (const src of _clipboard.frames) {
    const nf = createFrame({
      name:        src.name + ' (Kopie)',
      frameTypeId: src.frameTypeId,
      orientation: src.orientation,
      width:       src.width,
      height:      src.height,
      mountOffset: src.mountOffset,
      mounts:      src.mounts ? JSON.parse(JSON.stringify(src.mounts)) : null,
      // Zuhause asks again at the copy; in the other apps a copy is the same product.
      hardware:    _asksForNail() ? WandHardware.copied(src.hardware) : src.hardware ? { ...src.hardware } : null,
      ...(src.look ? { look: { ...src.look } } : {}),
      ...(src.kind ? { kind: src.kind } : {}),
      ...(src.depthCm ? { depthCm: src.depthCm } : {}),
      shape:       src.shape,
      ...(src.assumedSize ? { assumedSize: { ...src.assumedSize } } : {}),
      weightKg:    src.weightKg != null ? src.weightKg : null,
      work:        src.work ? { ...src.work } : null,
      ...(src.mouldingHex ? { mouldingHex: src.mouldingHex } : {}),
      ...(src.matHex ? { matHex: src.matHex } : {}),
      ...(src.crop ? { crop: { ...src.crop } } : {}),
      x:           src.x + OFFSET,
      y:           src.y + OFFSET,
      color:       src.color,
      locked:      false,
      imageDataUrl:     src.imageDataUrl,
      imageId:          src.imageId,          // shared reference — same IndexedDB blob
      thumbnailDataUrl: src.thumbnailDataUrl,
    });
    oldToNewId.set(src.id, nf.id);
    newFrames.push(nf);
    state.frames.push(nf);
  }

  // Recreate constraints with remapped frame IDs
  for (const src of _clipboard.constraints) {
    // Every referenced frame (A–D) must have been pasted.
    const mapped = {};
    let complete = true;
    for (const k of WandRules.FRAME_KEYS) {
      if (!src[k]) continue;
      const nid = oldToNewId.get(src[k]);
      if (!nid) { complete = false; break; }
      mapped[k] = nid;
    }
    if (!complete || !mapped.frameA) continue;

    state.constraints.push({
      id: 'c' + state.nextConstraintId++,
      type:     src.type,
      frameA:   mapped.frameA,
      frameB:   mapped.frameB || null,
      ...(mapped.frameC ? { frameC: mapped.frameC } : {}),
      ...(mapped.frameD ? { frameD: mapped.frameD } : {}),
      ...(src.edge ? { edge: src.edge } : {}),
      value:    src.value,
      priority: src.priority,
      enabled:  src.enabled,
    });
  }

  // Select the new frames
  state.selectedFrameIds = new Set(newFrames.map(f => f.id));
  state.selectedFrameId  = newFrames.length === 1 ? newFrames[0].id : null;

  applyAndCommit();
  _stackCopies(_clipboard.order.map(id => newFrames.find(f => f.id === oldToNewId.get(id))));
  saveToHistory();
  render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
  updateDrillTable(); updateViolations(); renderSelectionActionBar();

  const cCount = _clipboard.constraints.length;
  showRuleToast(`${newFrames.length} ${newFrames.length === 1 ? 'Bild' : 'Bilder'} eingefügt` +
    (cCount > 0 ? ` (+ ${cCount} Regeln)` : ''));
}

// ---------------------------------------------------------------------------
// INIT
// ---------------------------------------------------------------------------

function init() {
  // Initialise image pool (state.imageAssets, ui flags, strip render).
  if (window.WandImagePool) WandImagePool.init();

  // Initialize IndexedDB image store (non-blocking)
  if (window.WandLocalImages) {
    WandLocalImages.initImageStore()
      .then(() => {
        console.log('[Init] IndexedDB image store ready');
        // Preload all imageIds referenced by either frames or pool assets so
        // the canvas can render synchronously and the strip thumbnails
        // appear instantly.
        const ids = new Set();
        for (const f of (state.frames || []))      if (f.imageId) ids.add(f.imageId);
        for (const a of (state.imageAssets || [])) if (a.imageId) ids.add(a.imageId);
        const fakeFrames = Array.from(ids).map(id => ({ imageId: id }));
        return WandLocalImages.preloadProjectImages(fakeFrames);
      })
      .then(async count => {
        // Migrate any legacy frames (imageId only) into the new image pool.
        if (window.WandImagePool) {
          const created = await WandImagePool.migrateLegacyFrameImages();
          if (created > 0) console.log(`[Init] Migrated ${created} legacy frame images into Bildpool.`);
        }
        if (count > 0 || (state.imageAssets && state.imageAssets.length)) {
          render();
          if (window.WandImagePool) WandImagePool.renderStrip();
        }
      })
      .catch(err => {
        console.warn('[Init] IndexedDB not available, using legacy base64:', err.message);
      });
  }

  // Load canvas helper preferences before first render
  loadCanvasHelperPreferences();
  // Sync smart-spacing module with our preference
  ensureCanvasHelperState();
  if (window.ensureSmartSpacingState) {
    ensureSmartSpacingState();
    if (state.smartSpacing) state.smartSpacing.active = state.ui.smartSpacingEnabled;
  }
  // Sync the existing toolbar checkbox
  const ssCb = document.getElementById('toggle-smart-spacing');
  if (ssCb) ssCb.checked = state.ui.smartSpacingEnabled;

  bindFrameEditorInputs();
  fitView();
  render();
  // Attach the image-pool drop target on the canvas SVG (idempotent).
  if (window.WandImagePool) WandImagePool.attachCanvasDropTarget(document.getElementById('wall-svg'));
  updateFrameTypeList();
  updateFrameList();
  updateFrameEditor();
  updateConstraintList();
  updateDrillTable();
  updateViolations();
  updateWallTypeUI();
  updateSettingsUI();
  window.addEventListener('resize', fitView);
  // Names on the wall are cut by the width of the interface font (_fitName). A face that comes after the first drawing (a slow
  // line, or Latin Extended with the first "ř") is measured anew; a drag draws by itself.
  if (WandBrand.studio()) document.fonts.addEventListener('loadingdone', () => { if (!(state.drag && state.drag.active)) render(); });

  // Undo / Redo buttons
  document.getElementById('btn-undo').onclick = undo;
  document.getElementById('btn-redo').onclick = redo;

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const isInput = _isTyping(e);

    // --- Escape priority chain ---
    // 1. Close context menu  2. Close floating menu  3. Close nudge modal
    // 4. Cancel drag/marquee  5. Deep-select child → parent group
    // 6. Clear selection
    if (e.key === 'Escape') {
      if (isContextMenuOpen()) { closeContextMenu(); return; }
      if (_activeMenu) { closeFloatingMenus(); return; }
      closeNudgeModal();
      if (isInput) return;
      // Cancel active interactions
      if (state.marquee) {
        state.marquee = null;
        const w = document.getElementById('svg-wrapper');
        if (w) w.classList.remove('is-marquee');
        render(); return;
      }
      if (state.drag) { cancelFrameDrag(); return; }
      // Deep-select child → step out to the parent group. Reuses the
      // existing selectGroup() helper so the multi-inspector picks up the
      // group's frames automatically; no undo-history entry.
      if (typeof isDeepSelectedGroupChild === 'function' && isDeepSelectedGroupChild()) {
        const grp = getGroupForFrame(state.selectedFrameId);
        if (grp && typeof selectGroup === 'function') {
          selectGroup(grp.id);
          return;
        }
      }
      // Clear selection
      if (state.selectedFrameIds.size > 0) { selectFrame(null); }
      return;
    }

    if (isInput) return;

    // No key changes, moves or chooses a picture behind a sheet or a question. Undo stays; an open sheet can be the reason for it.
    if (window.WandDialogs && WandDialogs.overWall()) {
      const cmd = e.ctrlKey || e.metaKey;
      if (cmd && /^[gdle]$/i.test(e.key)) e.preventDefault();      // still no bookmark, search or address bar of the browser; copying words is left to it
      if (/^(Delete|Backspace|Arrow(Up|Down|Left|Right))$/.test(e.key) || (cmd && /^[gcvxadle]$/i.test(e.key))) return;      // nor does the plan open behind it
    }
    // "Dein Raum": pictures are at rest in there, also one that was chosen some other way. The keys of what is built in are zones-ui.js.
    if (window.WandRoomPage && WandRoomPage.on && /^(Delete|Backspace|Arrow(Up|Down|Left|Right))$/.test(e.key)) return;

    // Delete / Backspace deletes selected guide or selected frames
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedGuideId) {
        e.preventDefault();
        deleteGuide(state.selectedGuideId);
        return;
      }
      if (state.selectedFrameIds.size > 0 || state.selectedFrameId) {
        e.preventDefault();
        deleteSelectedFrames();
      }
      return;
    }

    // Arrow key nudge
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
      const frames = getSelectedFrames();
      if (frames.length === 0) return;
      e.preventDefault();
      // Distance-lock cluster safety
      const nudgeStatus = canNudgeSelection(frames);
      if (!nudgeStatus.ok) { showSelectionBlockedToast(nudgeStatus); return; }
      // Group movement safety
      if (state.selectedGroupId) {
        const gStatus = canMoveGroup(state.selectedGroupId);
        if (!gStatus.ok) { showRuleToast(gStatus.message); return; }
      }
      ensureNudgeState();
      // Alt + arrow: fine step (0.1 mm; 0.01 in for imperial projects).
      const fine = e.altKey;
      const amount = fine ? nudgeFineCm() : (e.shiftKey ? state.ui.nudge.largeCm : state.ui.nudge.smallCm);
      const dx = e.key === 'ArrowRight' ? amount : e.key === 'ArrowLeft' ? -amount : 0;
      const dy = e.key === 'ArrowDown' ? amount : e.key === 'ArrowUp' ? -amount : 0;
      const movedIds = [];
      for (const f of frames) {
        if (f.locked) continue;
        f.x += dx;
        f.y += dy;
        movedIds.push(f.id);
      }
      // Also nudge the rest of the Abstands-Verbund (one block)
      const coMove = computeDistanceClusterCoMovement(movedIds, dx, dy);
      for (const [cid, delta] of Object.entries(coMove)) {
        const cf = getFrame(cid);
        if (!cf || cf.locked) continue;
        cf.x += delta.dx;
        cf.y += delta.dy;
        if (!movedIds.includes(cid)) movedIds.push(cid);
      }
      if (fine) {
        // Keep repeated fine steps exact (no 189.00999999999999).
        for (const id of movedIds) {
          const mf = getFrame(id);
          mf.x = Math.round(mf.x * 1e4) / 1e4;
          mf.y = Math.round(mf.y * 1e4) / 1e4;
        }
      }
      if (movedIds.length) {
        applyAndCommit(movedIds);
        saveToHistory();
        refreshUI();
        if (_heldShown && !applyAndCommit.said) WandImagePool._toastDismiss();      // it moves again: no rule holds it any more
      }
      return;
    }

    // Tool mode shortcuts (V = select, H = pan)
    if (e.key === 'v' && !e.ctrlKey && !e.metaKey) { setCanvasTool('select'); return; }
    if (e.key === 'h' && !e.ctrlKey && !e.metaKey) { setCanvasTool('pan'); return; }

    // Spacebar temporary pan
    handleSpacePanKeyDown(e);

    const ctrl = e.ctrlKey || e.metaKey;
    if (!ctrl) return;

    // Cmd/Ctrl + G: create group
    if ((e.key === 'g') && !e.shiftKey) {
      e.preventDefault();
      createGroupFromSelection();
      return;
    }
    // Cmd/Ctrl + Shift + G: ungroup
    if ((e.key === 'g' || e.key === 'G') && e.shiftKey) {
      e.preventDefault();
      ungroupSelected();
      return;
    }

    // History
    if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }

    // Clipboard
    if (e.key === 'c') { e.preventDefault(); copySelectedFrames(); return; }
    if (e.key === 'v') { e.preventDefault(); pasteFrames(); return; }
    if (e.key === 'x') { e.preventDefault(); copySelectedFrames(); deleteSelectedFrames(); return; }

    // Selection
    if (e.key === 'a') {
      e.preventDefault();
      state.selectedFrameIds = new Set(state.frames.map(f => f.id));
      if (state.frames.length > 0) state.selectedFrameId = state.frames[state.frames.length - 1].id;
      updateFrameList(); updateFrameEditor(); renderSelectionActionBar();
      renderSelectionAlignPanel(); render();
      return;
    }

    // Duplicate
    if (e.key === 'd') { e.preventDefault(); duplicateSelectedFrames(); return; }

    // Lock/unlock
    if (e.key === 'l') { e.preventDefault(); toggleSelectedFramesLocked(); return; }

    // Export
    if (e.key === 'e') {
      e.preventDefault();
      if (window.WandExport && WandExport.openExportModal) WandExport.openExportModal();
      return;
    }

    // Zoom shortcuts
    if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomIn(); return; }
    if (e.key === '-') { e.preventDefault(); zoomOut(); return; }
    if (e.key === '0') { e.preventDefault(); setZoomTo100(); return; }
    if (e.key === '1') { e.preventDefault(); fitViewAnimated(); return; }
    if (e.key === '2') { e.preventDefault(); centerSelectionInView(); return; }
  });

  document.addEventListener('keyup', handleSpacePanKeyUp);

  // Record initial blank state as first history entry
  saveToHistory();

  // Guide system
  if (window.initGuides) initGuides();

  // Smart spacing
  if (window.initSmartSpacing) initSmartSpacing();

  // Export modal: set up by WandExport.load() once its scripts are there (export-model.js, job 12)

  // Project system
  if (window.WandProjects && WandProjects.initProjectSystem) {
    WandProjects.initProjectSystem();
  }

  // Collapsible panels
  initPanelSystem();

  // Left sidebar tabs
  initLeftSidebarTabs();

  // Nudge & Fast Zoom UI state
  loadNudgeState();
  loadFastZoomState();
  loadCanvasToolPreference();
  updateCanvasToolUI();
  renderCanvasToolToggle();
  initNudgeModal();

  // Resolve platform-aware shortcut tooltips
  document.querySelectorAll('[data-shortcut-title]').forEach(el => {
    el.title = el.dataset.shortcutTitle.replace(/%/g, _modKey);
  });
}


// → canvas-tools.js
// → ui-panels.js

window.selectFrame          = selectFrame;
window.toggleFrameSelection = toggleFrameSelection;
window.toggleConstraint  = toggleConstraint;
window.deleteConstraint  = deleteConstraint;
window.openTypeEditor    = openTypeEditor;
window.getSelectedFrames = getSelectedFrames;
window.getFrame          = getFrame;
window.alignSelectedFramesOnce          = alignSelectedFramesOnce;
window.centerFrameOnWallOnce            = centerFrameOnWallOnce;
window.centerFrameOnWallVerticalOnce    = centerFrameOnWallVerticalOnce;
window.alignFrameToSafeZone             = alignFrameToSafeZone;
window.renderSelectionAlignPanel        = renderSelectionAlignPanel;
window.distributeSelectedFramesOnce     = distributeSelectedFramesOnce;
window.centerSelectedGroupOnWallOnce    = centerSelectedGroupOnWallOnce;
window.createAlignmentRuleFromSelection = createAlignmentRuleFromSelection;
window.createGapRuleFromSelection       = createGapRuleFromSelection;
window.createSingleFrameRule            = createSingleFrameRule;
window.centerSelectionOnWall            = centerSelectionOnWall;
window.applyDistributeAction            = applyDistributeAction;
window.zoomIn              = zoomIn;
window.zoomOut             = zoomOut;
window.setZoomTo100        = setZoomTo100;
window.resetView           = resetView;
window.centerSelection     = centerSelection;
window.centerSelectionInView = centerSelectionInView;
window.saveToHistory       = saveToHistory;
window.refreshAll          = refreshAll;
window.fitView             = fitView;
window.fitViewAnimated     = fitViewAnimated;
window.populateTypeSelects = populateTypeSelects;

init();
// The modules below this file were not there for that drawing (WandHoles, WandStuds …): once more with all of them.
document.addEventListener('DOMContentLoaded', () => render(), { once: true });
