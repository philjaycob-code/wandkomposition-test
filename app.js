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
  frame.frameTypeId = typeId || null;
  if (orientation) frame.orientation = orientation;

  const ft = typeId ? getFrameType(typeId) : null;
  if (!ft) return;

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
      WandLocalImages.getImageObjectUrl(asset.imageId).then(url => { if (url) render(); });
      return null;
    }
  }
  // 2) Legacy IndexedDB-backed image
  if (f.imageId && window.WandLocalImages) {
    const cached = WandLocalImages.getCachedObjectUrl(f.imageId);
    if (cached) return cached;
    WandLocalImages.getImageObjectUrl(f.imageId).then(url => {
      if (url) render();
    });
    return null;
  }
  // 3) Legacy base64 path
  return f.imageDataUrl || null;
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
  mounts.forEach((m, i) => {
    WandUnits.setInputValue(`fe-mount-${i}-x`, m.x);
    WandUnits.setInputValue(`fe-mount-${i}-y`, m.y);
  });

  // Actions
  if (addBtn)   addBtn.disabled   = mounts.length >= MAX_MOUNTS;
  if (resetBtn) resetBtn.disabled = !f.frameTypeId;
}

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
  const copy = cur.map(m => ({ x: m.x, y: m.y }));
  copy.push(next);
  f.mounts = copy;
  _markFrameMountsMeasured(f);
  return true;
}

/** Remove the indexed Bohrpunkt; refuses to remove the last remaining one. */
function _removeMountFromFrame(f, idx) {
  if (!f) return false;
  const cur = getFrameMounts(f);
  if (cur.length <= 1) return false;
  if (idx < 0 || idx >= cur.length) return false;
  const copy = cur.map(m => ({ x: m.x, y: m.y }));
  copy.splice(idx, 1);
  f.mounts = copy;
  _markFrameMountsMeasured(f);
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
    const clamped = _applyMountEdit(f, idx, field, cm);
    _markFrameMountsMeasured(f);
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
function solve(movedFrameIds = null) {
  if (window.WandSolver && WandSolver.getSolverId(state) === 'kiwi') {
    return solveWithKiwi(movedFrameIds);
  }
  return solveLegacy(movedFrameIds);
}

function solveWithKiwi(movedFrameIds = null) {
  const moved = Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : []);
  // Neighbour order comes from the last solved layout: while dragging, the
  // dragged frame already sits at the mouse position (possibly overlapping).
  state.ui = state.ui || {};
  // Only while frames are being moved; otherwise the current positions are
  // authoritative. Cleared on undo/redo/project restore (stale ids).
  const orderFrom = moved.length ? (state.ui._lastSolvedPos || null) : null;
  const r = WandSolver.solveKiwi(state, { movedFrameIds: moved, orderFrom });
  state.ui._lastSolvedPos = r.pos;
  const violations = r.rejected.map(id => {
    const c = state.constraints.find(x => x.id === id);
    const label = c ? (c.userLabel || describeConstraint(c)) : id;
    return `${label}: widerspricht anderen harten Regeln`;
  });
  return { pos: r.pos, violations, rejected: r.rejected, engine: 'kiwi' };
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

  // Phase 3: constraint violation checks (soft constraints + GAP enforcement violations)
  const violations = [];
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
        const label = c.userLabel || describeConstraint(c);
        violations.push(`${label}: ${dev > 0 ? '+' : ''}${WandUnits.formatLength(dev)}`);
      }
    }
  }

  return { pos, violations };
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

// kiwi only: when the user dragged a frame along an axis but hard rules
// kept it in place, say which rules pin it (otherwise it looks broken).
function _explainPinnedDrag(drag) {
  if (!drag || !window.WandSolver || WandSolver.getSolverId(state) !== 'kiwi') return;
  if (drag.requestedX == null) return;
  const f = getFrame(drag.frameId);
  if (!f) return;
  const blocked = [];
  if (Math.abs(drag.requestedX - drag.startFrameX) > 1 && Math.abs(f.x - drag.startFrameX) < 0.05) blocked.push('x');
  if (Math.abs(drag.requestedY - drag.startFrameY) > 1 && Math.abs(f.y - drag.startFrameY) < 0.05) blocked.push('y');
  if (!blocked.length) return;
  // Rules anchoring the frame to the wall (no partner frame) first — they
  // are the usual reason it cannot move; rules to other frames after.
  const rules = state.constraints.filter(c => c.enabled !== false && c.priority <= 2 &&
    WandRules.frameIds(c).includes(f.id) && CT[c.type] && blocked.includes(WandRules.axis(c, CT)))
    .sort((p, q) => (p.frameB ? 1 : 0) - (q.frameB ? 1 : 0));
  const names = rules.slice(0, 3).map(c => c.userLabel || describeConstraint(c)).join(', ');
  const axis = blocked.length === 2 ? '' : (blocked[0] === 'x' ? ' horizontal' : ' vertikal');
  // Global toast: showRuleToast writes into the hidden rules section.
  if (!window.WandProjects || !WandProjects._showToast) return;
  WandProjects._showToast(`„${f.name}“ ist${axis} durch harte Regeln fixiert` +
    (names ? `: ${names}${rules.length > 3 ? ` (+${rules.length - 3} weitere)` : ''}` : '') +
    '. Regel lockern oder auf Priorität 3 stellen, um frei zu ziehen.');
}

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

function applyAndCommit(movedFrameIds = null) {
  const movedSet = new Set(
    Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : [])
  );
  if (window.WandLedge) WandLedge.follow(state);          // pictures on a ledge that moved come along
  const { pos, violations, rejected, engine } = solve([...movedSet]);
  // Legacy: dragged frames keep the drag position (drag wins over rules).
  // kiwi: the drag is only a suggestion — hard rules win, so every frame,
  // dragged or not, takes the solved position.
  const writeMoved = engine === 'kiwi';
  for (const f of state.frames) {
    if (!writeMoved && movedSet.has(f.id)) continue;
    if (pos[f.id]) { f.x = pos[f.id].x; f.y = pos[f.id].y; }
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

// ---------------------------------------------------------------------------
// UNDO / REDO
// ---------------------------------------------------------------------------

const MAX_HISTORY = 40;

function getSnapshot() {
  // Strip heavy base64 imageDataUrl from snapshots when the frame has an
  // imageId (IndexedDB-backed). This prevents undo/redo history from
  // ballooning with multi-MB base64 strings per frame per snapshot.
  // The small thumbnailDataUrl (~2-5 KB) is kept for preview continuity.
  const snapshotFrames = state.frames.map(f => {
    if (f.imageDataUrl) {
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
    wall:        JSON.parse(JSON.stringify(state.wall)),
    nextFrameId:      state.nextFrameId,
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
  const snap = getSnapshot();
  if (state.history[state.historyIndex] === snap) return; // nothing actually changed
  state.history.splice(state.historyIndex + 1);           // drop redo future
  state.history.push(snap);
  if (state.history.length > MAX_HISTORY) state.history.shift();
  else state.historyIndex++;
  updateUndoRedoButtons();
  if (window.WandInsight) WandInsight.saved();
  // Mark project dirty whenever actual state changes
  if (window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
}

function restoreSnapshot(snap) {
  const d = JSON.parse(snap);
  if (window.WandRoomUI) WandRoomUI.beforeRestore(d);            // opens the wall the snapshot belongs to
  state.frames      = d.frames;
  state.constraints = d.constraints;
  state.frameTypes  = d.frameTypes;
  state.wall        = d.wall;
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
  state.nextFrameId      = d.nextFrameId;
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
  state.selectedFrameId  = null;
  state.selectedFrameIds = new Set();
  state.selectedGuideId  = null;
  state.selectedGroupId  = null;
  state.drag    = null;
  state.marquee = null;
  if (window.WandRoomUI) WandRoomUI.afterRestore(d);
  if (window.clearSmartSpacingFull) clearSmartSpacingFull();
  if (window.WandImagePool) WandImagePool.renderStrip();
}

function undo() {
  if (state.historyIndex <= 0) return;
  if (window.WandInsight) WandInsight.note('undo');
  state.historyIndex--;
  restoreSnapshot(state.history[state.historyIndex]);
  // Use refreshUI (not refreshAll) so the solver doesn't override
  // the snapshot's saved positions (e.g. after one-time alignment moves).
  refreshUI();
}

function redo() {
  if (state.historyIndex >= state.history.length - 1) return;
  state.historyIndex++;
  restoreSnapshot(state.history[state.historyIndex]);
  refreshUI();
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

function render() {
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
        clipShape = `<rect x="${fx.x}" y="${fx.y}" width="${fw}" height="${fh}" rx="2"/>`;
      }
      return `<clipPath id="clip-${f.id}">${clipShape}</clipPath>`;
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
  html += `<rect x="${origin.x+4}" y="${origin.y+4}" width="${wPx}" height="${hPx}" fill="rgba(0,0,0,0.12)" rx="2"/>`;
  html += `<rect x="${origin.x}" y="${origin.y}" width="${wPx}" height="${hPx}" fill="${window.WandHome ? WandHome.wallFill() : '#fdfbf5'}" stroke="#444" stroke-width="2" rx="2"/>`;

  // Canvas grid (toggleable via helper button)
  html += renderCanvasGrid();

  // Staircase slope line (behind everything except grid)
  html += renderStaircaseLine();

  // (The scale is drawn once, by the rulers along the canvas edge — guides.js.)

  // Keep-clear zones (zones-ui.js), behind guides and frames
  if (window.renderZonesSvg) html += renderZonesSvg();

  // Datum lines (datums-ui.js): extra references to measure from
  if (window.renderDatumsSvg) html += renderDatumsSvg();

  // Gallery rail and cords (rail-ui.js), behind the frames like real cords
  if (window.renderRailSvg) html += renderRailSvg();

  // Guide lines (behind frames)
  if (window.renderGuideSvg) html += renderGuideSvg();

  // Constraint lines
  // Zuhause: the wall as it will look, figures only for the selection.
  const calm = !!window.WandHome && WandHome.calm();
  if (state.showConstraintLines && !calm) html += renderConstraintLines();

  // Frames — the ones being dragged are drawn last (on top)
  const dragIds = (state.drag && state.drag.active)
    ? new Set([state.drag.frameId, ...state.drag.others.map(o => o.id)]) : null;
  for (const f of state.frames) if (!dragIds || !dragIds.has(f.id)) html += renderFrame(f);
  if (dragIds) for (const f of state.frames) if (dragIds.has(f.id)) html += renderFrame(f);

  // Where the pointer asks a rule-pinned frame to go (dashed helper only)
  html += renderDragGhost();

  // Gap indicators (always shown, drawn on top of frames)
  html += renderGaps(calm ? state.selectedFrameIds : null);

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
  html += `<text x="${origin.x + wPx/2}" y="${origin.y + hPx + 20}" text-anchor="middle" font-size="12" fill="#666">${WandUnits.formatLength(w.width)} × ${WandUnits.formatLength(w.height)}${wallTypeLabel}</text>`;

  if (window.WandRoomUI) html += WandRoomUI.front();

  svg.innerHTML = html;
  svg.onmousedown = onSvgMouseDown;

  // Update rulers after SVG render (reflects pan/zoom changes)
  if (window.renderRulers) renderRulers();

  // The 3D view (view3d-ui.js) follows every change while it is shown.
  if (window.Wand3D && Wand3D.active) Wand3D.requestSync();
  if (window.WandMeasure) WandMeasure.draw();
  if (state.drag && window.WandCard) WandCard.figures();
  if (window.WandFull) WandFull.update();
  if (window.WandRoomUI) WandRoomUI.update();
}

function renderFrame(f) {
  const { x, y } = toSvg(f.x, f.y);
  const w = scale(f.width), h = scale(f.height);
  const isSel = state.selectedFrameIds.has(f.id);
  // Zuhause: the moulding in its colour, also while selected (the ring marks it).
  const asSeen = !!window.WandHome && WandHome.calm() && frameHasImage(f);
  const stroke = asSeen ? (WandCard.moulding(f) || '#26262a') : isSel ? '#4361ee' : f.color;
  const sw = !asSeen && isSel ? 2.5 : asSeen ? Math.max(1.5, scale(1.4)) : 1.5;
  const fontSize = Math.min(14, Math.max(8, scale(3)));
  let html = `<g data-frame-id="${f.id}" style="cursor:${f.locked ? 'default' : 'grab'}">`;

  const shape = f.shape || 'rectangle';
  const isCirc = (shape === 'circle' || shape === 'oval');
  const cx = x + w/2, cy = y + h/2, rx = w/2, ry = h/2;
  // Outline element shared by image-overlay and empty paths. Bounding-box-based
  // selection still works because all snapping/groups use frame.x/y/width/height.
  const outlineSvg = (fillAttr, opts = {}) => {
    const filter = opts.filter || '';
    if (isCirc) {
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${fillAttr} stroke="${stroke}" stroke-width="${sw}" ${filter}/>`;
    }
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${fillAttr} stroke="${stroke}" stroke-width="${sw}" rx="2" ${filter}/>`;
  };
  // Selection: a crisp ring just outside the edge. (A blur glow used to sit
  // exactly on the true edge — wrong for a measuring tool.)
  const selRing = () => {
    if (!isSel) return '';
    const o = 4;
    return isCirc
      ? `<ellipse class="sel-ring" cx="${cx}" cy="${cy}" rx="${rx + o}" ry="${ry + o}" fill="none" stroke="#4361ee" stroke-width="1" opacity="0.55" pointer-events="none"/>`
      : `<rect class="sel-ring" x="${x - o}" y="${y - o}" width="${w + 2 * o}" height="${h + 2 * o}" rx="4" fill="none" stroke="#4361ee" stroke-width="1" opacity="0.55" pointer-events="none"/>`;
  };

  const imageUrl = getFrameImageUrl(f);
  if (imageUrl && state.showImages) {
    // Show uploaded image (from Object URL or legacy base64).
    // Image stays a rectangle; clip-path masks it to the frame's actual shape.
    html += `<image href="${imageUrl}" x="${x}" y="${y}" width="${w}" height="${h}"
      clip-path="url(#clip-${f.id})" preserveAspectRatio="xMidYMid slice"/>`;
    html += outlineSvg('fill="none"') + selRing();
  } else {
    // Empty frame: light fill with diagonal cross
    html += outlineSvg(`fill="${hexToRgba(f.color, 0.15)}"`) + selRing();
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
    html += `<text x="${x+w/2}" y="${y+h/2 - 1}" text-anchor="middle" dominant-baseline="middle"
      font-size="${fontSize}" font-weight="700" fill="${labelFg}" pointer-events="none" style="user-select:none">${escHtml(f.name)}</text>`;
    if (h > 25) {
      const subSize = Math.max(7, fontSize - 3);
      html += `<text x="${x+w/2}" y="${y+h/2 + fontSize + 1}" text-anchor="middle"
        font-size="${subSize}" fill="${subFg}"${hasVisibleImage ? ' opacity="0.85"' : ''} pointer-events="none" style="user-select:none">${WandUnits.formatDimensions(f.width, f.height)}</text>`;
    }
  }

  // Drill points (all mounts)
  if (state.showDrillPoints && !calm) {
    const mounts = getFrameDrillMounts(f);
    // Not measured / estimated hardware: dashed amber marker (hardware.js).
    const st = window.WandHardware ? WandHardware.frameStatus(f) : 'measured';
    const col = st === 'measured' ? '#e63946' : '#d97706';
    const dash = st === 'measured' ? '' : ' stroke-dasharray="2 1.5"';
    for (const m of mounts) {
      const drill = toSvg(f.x + m.x, f.y + m.y);
      const r = Math.max(3, scale(0.8));
      html += `<circle class="drill-marker" data-hw-status="${st}" cx="${drill.x}" cy="${drill.y}" r="${r}" fill="none" stroke="${col}" stroke-width="1.5"${dash}/>`;
      html += `<line x1="${drill.x-r*1.5}" y1="${drill.y}" x2="${drill.x+r*1.5}" y2="${drill.y}" stroke="${col}" stroke-width="1.5"/>`;
      html += `<line x1="${drill.x}" y1="${drill.y-r*1.5}" x2="${drill.x}" y2="${drill.y+r*1.5}" stroke="${col}" stroke-width="1.5"/>`;
    }
  }

  // Dimension labels
  if (state.showDimensions && !calm && w > 40) {
    const ls = Math.max(7, scale(2.2));
    html += `<text x="${x+w/2}" y="${y-3}" text-anchor="middle" font-size="${ls}" fill="#555" pointer-events="none">${WandUnits.formatLength(f.width)}</text>`;
    if (h > 25) {
      html += `<text x="${x+w+4}" y="${y+h/2}" text-anchor="start" dominant-baseline="middle"
        font-size="${ls}" fill="#555" pointer-events="none" transform="rotate(90,${x+w+4},${y+h/2})">${WandUnits.formatLength(f.height)}</text>`;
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
    const label = g.gap < 0.05 ? '0' : WandUnits.formatValue(g.gap);
    lines += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>`;
    lines += `<line x1="${p1.x}" y1="${p1.y - tickLen}" x2="${p1.x}" y2="${p1.y + tickLen}" stroke="${color}" stroke-width="1"/>`;
    lines += `<line x1="${p2.x}" y1="${p2.y - tickLen}" x2="${p2.x}" y2="${p2.y + tickLen}" stroke="${color}" stroke-width="1"/>`;
    const mx = (p1.x + p2.x) / 2;
    const rw = Math.max(fs*3.6, 38), rh = fs + 6;
    labels += `<g class="gap-label-click" data-gap-dir="h" data-gap-a="${g.leftId}" data-gap-b="${g.rightId}" data-gap-val="${g.gap.toFixed(1)}" style="cursor:pointer">`;
    labels += `<rect x="${mx - rw/2}" y="${my - fs - 3}" width="${rw}" height="${rh}" fill="rgba(255,255,255,0.85)" rx="3" stroke="transparent" stroke-width="1"/>`;
    labels += `<text x="${mx}" y="${my - 2}" text-anchor="middle" dominant-baseline="auto" font-size="${fs}" fill="${color}" font-weight="600" pointer-events="none">${label} ${WandUnits.unitLabel()}</text>`;
    labels += `</g>`;
  }

  for (const g of bestV.values()) {
    const p1 = toSvg(g.midX, g.top.bottom), p2 = toSvg(g.midX, g.bot.top);
    const mx = (p1.x + p2.x) / 2;
    const label = g.gap < 0.05 ? '0' : WandUnits.formatValue(g.gap);
    lines += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>`;
    lines += `<line x1="${p1.x - tickLen}" y1="${p1.y}" x2="${p1.x + tickLen}" y2="${p1.y}" stroke="${color}" stroke-width="1"/>`;
    lines += `<line x1="${p2.x - tickLen}" y1="${p2.y}" x2="${p2.x + tickLen}" y2="${p2.y}" stroke="${color}" stroke-width="1"/>`;
    const my = (p1.y + p2.y) / 2;
    const rw = Math.max(fs*3.6, 38), rh = fs + 6;
    labels += `<g class="gap-label-click" data-gap-dir="v" data-gap-a="${g.topId}" data-gap-b="${g.botId}" data-gap-val="${g.gap.toFixed(1)}" style="cursor:pointer">`;
    labels += `<rect x="${mx + 3}" y="${my - rh/2}" width="${rw}" height="${rh}" fill="rgba(255,255,255,0.85)" rx="3" stroke="transparent" stroke-width="1"/>`;
    labels += `<text x="${mx + 3 + rw/2}" y="${my}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" fill="${color}" font-weight="600" pointer-events="none">${label} ${WandUnits.unitLabel()}</text>`;
    labels += `</g>`;
  }

  return `<g class="frame-gaps" font-family="system-ui" style="user-select:none"><g pointer-events="none">${lines}</g>${labels}</g>`;
}

function renderSnapGuides() {
  const { x, y } = state.snapGuides;
  if (x === null && y === null) return '';
  const o = toSvg(0, 0), end = toSvg(state.wall.width, state.wall.height);
  let html = '<g pointer-events="none">';
  if (x !== null) {
    const px = toSvg(x, 0).x;
    html += `<line x1="${px}" y1="${o.y}" x2="${px}" y2="${end.y}" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.8"/>`;
  }
  if (y !== null) {
    const py = toSvg(0, y).y;
    const span = window.WandRoomUI ? WandRoomUI.spanPx() : null;      // across all joined walls
    html += `<line x1="${span ? span[0] : o.x}" y1="${py}" x2="${span ? span[1] : end.x}" y2="${py}" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.8"/>`;
  }
  html += '</g>';
  return html;
}

function renderMarquee() {
  if (!state.marquee) return '';
  const { x1, y1, x2, y2 } = state.marquee;
  const p1 = toSvg(Math.min(x1, x2), Math.min(y1, y2));
  const p2 = toSvg(Math.max(x1, x2), Math.max(y1, y2));
  return `<rect x="${p1.x}" y="${p1.y}" width="${p2.x - p1.x}" height="${p2.y - p1.y}"
    fill="rgba(67,97,238,0.07)" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" pointer-events="none"/>`;
}

// ---------------------------------------------------------------------------
// MOUSE / DRAG / ZOOM
// ---------------------------------------------------------------------------

function computeSnap(rawX, rawY, draggingFrame) {
  const THRESH = snapToleranceCm();   // screen pixels → cm at the current zoom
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
  if (e.target.closest('[data-room-add], [data-room-seam]')) return;      // room-ui.js: a tap, never a drag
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
    if (_grpForFid && e.detail === 2 && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      selectFrameInsideGroup(fid);
      return;
    }

    if (e.shiftKey) {
      // If a group is active, add/remove the frame to/from the group
      if (state.selectedGroupId) {
        const group = getGroupById(state.selectedGroupId);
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
          }
          updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); render();
        }
      } else {
        toggleFrameSelection(fid);
      }
    } else {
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
      }

      // Group movement safety check
      if (state.selectedGroupId) {
        const groupMoveStatus = canMoveGroup(state.selectedGroupId);
        if (!groupMoveStatus.ok) {
          showRuleToast(groupMoveStatus.message);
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
          showSelectionBlockedToast(moveStatus);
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

/**
 * Esc during a frame drag: every frame goes back to where it was when the
 * drag started and no undo step is written (the history still holds that
 * state).
 */
function cancelFrameDrag() {
  const d = state.drag;
  if (!d) return;
  if (window.WandRoomUI) WandRoomUI._drop = null;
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

document.addEventListener('mousemove', (e) => {
  // Zone drag (Sperrzonen mode)
  if (window.onZoneMouseMove && onZoneMouseMove(e)) return;
  // Guide drag
  if (window.onGuideMouseMove && onGuideMouseMove(e)) return;

  if (state.isPanning && state.panStart) {
    state.view.panX = state.panStart.panX + (e.clientX - state.panStart.x);
    state.view.panY = state.panStart.panY + (e.clientY - state.panStart.y);
    state.view.userAdjusted = true;
    render(); return;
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
    const el = svg.querySelector(`[data-frame-id="${pl.frameId}"]`);
    if (el) onSvgMouseDown({ target: el, button: 0, detail: 1, clientX: pl.clientX, clientY: pl.clientY,
      shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, preventDefault() {} });
  }
  if (!state.drag) return;
  const pt = getSvgPoint(e);
  // A press only becomes a drag after a few pixels: a click with a slight
  // wobble must not move the frame, run the solver or add an undo step.
  if (!state.drag.active) {
    if (Math.hypot(pt.x - state.drag.startSvgX, pt.y - state.drag.startSvgY) < DRAG_THRESHOLD_PX) return;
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

  f.x = Math.max(0, Math.min(state.wall.width  - f.width,  smartSnapX));
  f.y = Math.max(0, Math.min(state.wall.height - f.height, smartSnapY));

  // Staircase line lock: if the primary frame is locked, force Y to safety line
  if (f.staircaseLineLocked && isStaircaseWall()) {
    enforceStaircaseLineLock(f);
  }

  // Move all other selected/cluster frames
  const dx = f.x - state.drag.startFrameX, dy = f.y - state.drag.startFrameY;
  // Compute axis-aware co-movement for distance cluster frames
  const primaryDragIds = [state.drag.frameId, ...state.drag.others.filter(o => !o.distanceCoMove).map(o => o.id)];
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
  }
  const allMoved = [state.drag.frameId, ...state.drag.others.map(o => o.id)];
  state.drag.requestedX = f.x; state.drag.requestedY = f.y;   // before the solver may pull it back
  applyAndCommit(allMoved);
  render(); updateFrameEditor(); updateDrillTable(); updateViolations();
  updateConstraintList(); renderSelectionActionBar();
});

document.addEventListener('mouseup', () => {
  state.pendingLabelDrag = null;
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
  if (wrapper) wrapper.classList.remove('is-dragging');
  if (state.drag) {
    const allMoved = [state.drag.frameId, ...state.drag.others.map(o => o.id)];
    if (window.WandInsight && state.drag.active) WandInsight.note('moved', state.drag.frameId);
    applyAndCommit(allMoved);
    _explainPinnedDrag(state.drag);
    state.drag = null;
    state.snapGuides = { x: null, y: null };
    state._activeGuideSnap = null;
    if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
    // Smart spacing: clear visual hints, show fix action if snapped
    const hadSmartSnap = state.smartSpacing?.activeSnap?.snappedH || state.smartSpacing?.activeSnap?.snappedV;
    if (window.clearSmartSpacingSuggestions) clearSmartSpacingSuggestions();
    saveToHistory();
    render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
    updateDrillTable(); updateViolations(); renderSelectionActionBar();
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
  const done = () => { Object.assign(state.view, target); render(); renderFloatingControls(); };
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
    render();
    _cameraAnim.raf = requestAnimationFrame(step);
  };
  _cameraAnim = { end: target, raf: requestAnimationFrame(step) };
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
  const wrapper = document.getElementById('svg-wrapper');
  const W = wrapper.clientWidth, H = wrapper.clientHeight;
  // On a phone the wall needs the width; below it stays room for its size label.
  const small = W < 480, padX = small ? 14 : 60, padY = small ? 32 : 60;
  const edge = (window.WandFull && WandFull.insets()) || { left: padX, right: padX, top: padY, bottom: padY };   // home-full.js
  const roomW = W - edge.left - edge.right, roomH = H - edge.top - edge.bottom;
  // With walls joined at corners and "Ganzer Raum": all of them (room-ui.js); cm relative to the open wall.
  const box = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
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
      <div class="type-item ${t.id === editingTypeId ? 'selected' : ''}" onclick="openTypeEditor('${t.id}')">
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
      ? `openTypeEditor('${t.id}')`
      : `openSystemTypePreview('${t.id}')`;
    return `
      <div class="type-item ${t.id === editingTypeId ? 'selected' : ''}" data-ft-id="${t.id}" data-ft-source="${t.source}" onclick="${onClick}">
        <div class="type-item-icon">${icon}</div>
        <div class="type-item-name">${escHtml(t.name)}</div>
        <div class="type-item-dims">${dims}</div>
        <div class="type-item-actions">
          <button class="btn btn-tiny" title="In Projekt kopieren" onclick="event.stopPropagation();copyFrameTypeToProject('${t.id}')">⊕</button>
          ${t.source === 'project' ? `<button class="btn btn-tiny" title="In Meine Library speichern" onclick="event.stopPropagation();saveFrameTypeToUserLibrary('${t.id}')">${WandIcons.svg('star', 14)}</button>` : ''}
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
  html += renderGroup('System',        grouped.system,  '#6c757d');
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
  let html = '';
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    html += `<div class="mount-row">
      <label>${i+1}.</label>
      <div class="mount-field">
        <span class="mount-field-label">Oben</span>
        <input type="number" data-tmount-idx="${i}" data-tmount-field="fromTop" value="${m.fromTop}" step="0.1" min="0" max="500">
      </div>
      <div class="mount-field">
        <span class="mount-field-label">Links</span>
        <input type="number" data-tmount-idx="${i}" data-tmount-field="fromLeft" value="${m.fromLeft}" step="0.1" min="0" max="500">
      </div>
      ${list.length > 1 ? `<button class="mount-remove" onclick="removeTypeMount(${i})" title="Entfernen">×</button>` : '<span></span>'}
    </div>`;
  }
  if (list.length < MAX_MOUNTS) {
    html += `<button class="mount-add-btn" onclick="addTypeMount()">+ Halterung hinzufügen</button>`;
  }
  container.innerHTML = html;
}

function readTypeMounts() {
  const inputs = document.getElementById('fte-mounts').querySelectorAll('input[data-tmount-idx]');
  const mounts = [];
  inputs.forEach(inp => {
    const idx = parseInt(inp.dataset.tmountIdx);
    const field = inp.dataset.tmountField;
    if (!mounts[idx]) mounts[idx] = { fromTop: 10, fromLeft: 25 };
    mounts[idx][field] = parseFloat(inp.value) || 0;
  });
  return mounts;
}

function addTypeMount() {
  const mounts = readTypeMounts();
  if (mounts.length >= MAX_MOUNTS) return;
  const short = parseFloat(document.getElementById('fte-short').value) || 50;
  const long  = parseFloat(document.getElementById('fte-long').value) || 70;
  mounts.push({ fromTop: mounts[0]?.fromTop || 10, fromLeft: short / 2 });
  renderTypeMountInputs(mounts, short, long);
}

function removeTypeMount(idx) {
  const mounts = readTypeMounts();
  if (mounts.length <= 1) return;
  mounts.splice(idx, 1);
  const short = parseFloat(document.getElementById('fte-short').value) || 50;
  const long  = parseFloat(document.getElementById('fte-long').value) || 70;
  renderTypeMountInputs(mounts, short, long);
}

window.addTypeMount = addTypeMount;
window.removeTypeMount = removeTypeMount;

function _setEditorField(id, val) { const el = document.getElementById(id); if (el) el.value = val == null ? '' : val; }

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
  if (hw.dropCm != null) WandUnits.setInputValue('fte-hw-drop', hw.dropCm); else _setEditorField('fte-hw-drop', '');
  if (hw.insetCm != null) WandUnits.setInputValue('fte-hw-inset', hw.insetCm); else _setEditorField('fte-hw-inset', '');
  if (ft && ft.landscapeDropCm != null) WandUnits.setInputValue('fte-hw-ldrop', ft.landscapeDropCm); else _setEditorField('fte-hw-ldrop', '');
  document.getElementById('fte-hw-measured').checked = !!hw.measured;
  document.getElementById('fte-hw-load').checked = !!hw.measuredUnderLoad;
  _syncHardwareEditorRows();
}

/** Read + validate the hardware fields. Returns {hardware, landscapeDropCm} or {error}. */
function _readHardwareEditor(outerW, outerH, mounts) {
  const num = id => { const raw = document.getElementById(id).value; return raw === '' ? null : WandUnits.getInputValue(id); };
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
  if (ft.imageWidthCm  != null) WandUnits.setInputValue('fte-img-w', ft.imageWidthCm);  else _setEditorField('fte-img-w', '');
  if (ft.imageHeightCm != null) WandUnits.setInputValue('fte-img-h', ft.imageHeightCm); else _setEditorField('fte-img-h', '');
  _setEditorField('fte-notes',  ft.notes || '');
  _setEditorField('fte-weight', ft.weightKg != null ? String(ft.weightKg).replace('.', ',') : '');
  _setEditorField('fte-source', ft.source === 'user' ? 'user' : 'project');

  // Convert legacy or new mount format
  const mounts = ft.mounts || [{ fromTop: ft.mountOffsetPortrait, fromLeft: (ft.outerWidthCm || ft.shortSide) / 2 }];
  renderTypeMountInputs(mounts, ft.outerWidthCm || ft.shortSide, ft.outerHeightCm || ft.longSide);
  _fillHardwareEditor(ft);

  // Only show delete for editable sources.
  document.getElementById('btn-type-delete').style.display = (ft.source === 'system') ? 'none' : '';
  document.getElementById('frame-type-editor').style.display = 'block';
  updateFrameTypeList();
}

function openNewTypeEditor() {
  editingTypeId = null;
  _setEditorField('fte-name', '');
  _setEditorField('fte-shape', 'rectangle');
  _setEditorField('fte-short', '');
  _setEditorField('fte-long', '');
  _setEditorField('fte-img-w', '');
  _setEditorField('fte-img-h', '');
  _setEditorField('fte-notes', '');
  _setEditorField('fte-weight', '');
  _setEditorField('fte-source', 'project');
  renderTypeMountInputs([{ fromTop: 10, fromLeft: 25 }], 50, 70);
  _fillHardwareEditor(null);
  document.getElementById('btn-type-delete').style.display = 'none';
  document.getElementById('frame-type-editor').style.display = 'block';
}

function closeTypeEditor() {
  editingTypeId = null;
  document.getElementById('frame-type-editor').style.display = 'none';
  updateFrameTypeList();
}

document.getElementById('btn-add-type').onclick = openNewTypeEditor;

document.getElementById('btn-type-cancel').onclick = closeTypeEditor;

document.getElementById('btn-type-save').onclick = () => {
  const name      = document.getElementById('fte-name').value.trim() || 'Typ';
  const shape     = (document.getElementById('fte-shape')?.value) || 'rectangle';
  let outerW      = WandUnits.getInputValue('fte-short');
  let outerH      = WandUnits.getInputValue('fte-long');
  const imgWraw   = document.getElementById('fte-img-w')?.value || '';
  const imgHraw   = document.getElementById('fte-img-h')?.value || '';
  const imgW      = imgWraw === '' ? null : WandUnits.parseNumberInput(imgWraw);
  const imgH      = imgHraw === '' ? null : WandUnits.parseNumberInput(imgHraw);
  const notes     = document.getElementById('fte-notes')?.value || '';
  const target    = document.getElementById('fte-source')?.value || 'project';

  const mounts = readTypeMounts();

  if (isNaN(outerW) || isNaN(outerH) || outerW <= 0 || outerH <= 0) {
    alert('Bitte gültige Aussenmasse eingeben.'); return;
  }

  // For square / circle: enforce equal outer w/h
  if ((shape === 'square' || shape === 'circle') && Math.abs(outerW - outerH) > 0.01) {
    if (!confirm('Quadrat/Kreis benötigt gleiche Breite und Höhe. Höhe wird auf Breite gesetzt?')) return;
    outerH = outerW;
    WandUnits.setInputValue('fte-long', outerH);
  }

  const hw = _readHardwareEditor(outerW, outerH, mounts);
  if (hw.error) { alert(hw.error); return; }

  const newFields = {
    hardware: hw.hardware,
    landscapeDropCm: hw.landscapeDropCm,
    name, shape,
    shortSide: outerW, longSide: outerH,
    outerWidthCm: outerW, outerHeightCm: outerH,
    imageWidthCm:  (!isNaN(imgW) && imgW != null) ? imgW : null,
    imageHeightCm: (!isNaN(imgH) && imgH != null) ? imgH : null,
    notes,
    weightKg: window.WandRail ? WandRail.kg(parseKgInput(document.getElementById('fte-weight')?.value)) : null,
    mounts,
    mountOffsetPortrait:  mounts[0]?.fromTop  || 0,
  };

  // Editing path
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
      for (const f of WandWalls.allFrames(state)) {
        if (f.frameTypeId === editingTypeId || (target === 'user' && f.frameTypeId === merged.id)) {
          applyTypeToFrame(f, f.frameTypeId, f.orientation);
        }
      }
    } else if (userMatch && window.WandFrameTypes) {
      WandFrameTypes.updateUserFrameType(editingTypeId, newFields);
      // Sync any frame instances (all variants) that reference this user-library type
      for (const f of WandWalls.allFrames(state)) {
        if (f.frameTypeId === editingTypeId) applyTypeToFrame(f, editingTypeId, f.orientation);
      }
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

  applyAndCommit();
  saveToHistory();
  render();
  closeTypeEditor();
  populateTypeSelects();
  updateDrillTable();
};

document.getElementById('btn-type-delete').onclick = () => {
  if (!editingTypeId) return;
  if (!confirm('Rahmentyp löschen? Zugeordnete Rahmen behalten ihre aktuellen Masse.')) return;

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
};

function populateTypeSelects() {
  // Frame instance "Type" select: include project + user library + system, grouped.
  const sel = document.getElementById('fe-type');
  if (!sel) return;
  let opts = '<option value="">– Kein Typ –</option>';
  if (window.WandFrameTypes) {
    const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
    const optFor = (t) => `<option value="${t.id}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)})</option>`;
    if (grouped.project.length) opts += `<optgroup label="Projekt">${grouped.project.map(optFor).join('')}</optgroup>`;
    if (grouped.user.length)    opts += `<optgroup label="Meine Library">${grouped.user.map(optFor).join('')}</optgroup>`;
    if (grouped.system.length)  opts += `<optgroup label="System">${grouped.system.map(optFor).join('')}</optgroup>`;
  } else {
    opts += state.frameTypes.map(t => `<option value="${t.id}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.shortSide, t.longSide)})</option>`).join('');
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
      <div class="frame-item ${state.selectedFrameIds.has(f.id) ? 'selected' : ''}" onclick="selectFrame('${f.id}')">
        <div class="frame-color-dot" style="background:${f.color}"></div>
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
  const e = frameEdges(f);
  const mounts = getFrameMounts(f);
  let drillHtml = '<table>';
  for (let i = 0; i < mounts.length; i++) {
    const m = mounts[i];
    const absX = f.x + m.x;
    const absY = f.y + m.y;
    const prefix = mounts.length > 1 ? `<strong>${i+1}.</strong> ` : '';
    drillHtml += `<tr><td>${prefix}X von links</td><td>${WandUnits.formatLength(absX)}</td></tr>`;
    drillHtml += `<tr><td>${prefix}X von rechts</td><td>${WandUnits.formatLength(state.wall.width - absX)}</td></tr>`;
    drillHtml += `<tr><td>${prefix}Y von Decke</td><td>${WandUnits.formatLength(absY)}</td></tr>`;
    drillHtml += `<tr><td>${prefix}Y vom Boden</td><td>${WandUnits.formatLength(state.wall.height - absY)}</td></tr>`;
    if (i < mounts.length - 1) drillHtml += `<tr><td colspan="2" style="border-top:1px solid #eee;height:2px"></td></tr>`;
  }
  drillHtml += '</table>';
  document.getElementById('fe-drill-info').innerHTML = drillHtml;
}

// Size and place of the picture. A figure counts when it is complete (Enter, Tab, a click elsewhere, an
// arrow step), not letter by letter: "54" is never a picture of 5 cm, which the rules would push others for.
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
  const v = WandUnits.getInputValueOr(el, f[key]), ok = Number.isFinite(v) && (v > 0 || key === 'x' || key === 'y');
  el._wandShown = null;                                  // written back below, also after Enter with the field still open
  if (!ok || v === f[key]) { updateFrameEditor(); return; }
  f[key] = v;
  _afterFrameEdit(f);
  saveToHistory();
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
    applyTypeToFrame(f, document.getElementById('fe-type').value || null, f.orientation);
    applyAndCommit();
    saveToHistory();
    refreshAll();
  });

  // Orientation buttons
  document.getElementById('fe-orient-portrait').addEventListener('click', () => setOrientation('portrait'));
  document.getElementById('fe-orient-landscape').addEventListener('click', () => setOrientation('landscape'));

  // Image upload — saves to IndexedDB (local-first), falls back to base64 if unavailable
  const fileInput = document.getElementById('fe-image-file');
  document.getElementById('fe-image-upload-label').addEventListener('click', () => { if (WandPlan.allow('images')) fileInput.click(); });
  fileInput.addEventListener('change', async (e) => {
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f || !e.target.files[0] || !WandPlan.allow('images')) return;
    const file = e.target.files[0];
    e.target.value = ''; // reset so same file can be re-uploaded

    // Preferred path: create a Bildpool asset AND apply it to this frame.
    // This unifies the per-frame upload flow with the new image pool so
    // every uploaded image appears in the bottom strip.
    if (window.WandImagePool && window.WandLocalImages) {
      try {
        const asset = await WandImagePool.addImageFromFile(file, {
          onError: (m) => alert(m),
          onWarn:  (m) => console.warn('[Upload]', m),
        });
        if (asset) {
          // applyAssetToFrame writes both imageAssetId and imageId, sets
          // thumbnailDataUrl, and saves history.
          WandImagePool.applyAssetToFrame(asset.id, f.id, { commitHistory: false });
          saveToHistory();
          render(); updateFrameEditor();
          if (window.WandImagePool) WandImagePool.renderStrip();
          return;
        }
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

        f.imageId          = meta.id;
        f.thumbnailDataUrl = thumb;
        f.imageDataUrl     = null;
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
      f.imageDataUrl = ev.target.result;
      f.imageId      = null;
      saveToHistory();
      render(); updateFrameEditor();
    };
    reader.readAsDataURL(file);
  });

  // ---- Remove image from frame (does NOT delete from Bildpool / IndexedDB) ----
  // Shared by both the small "×" overlay and the new "Bild entfernen" action.
  function _removeImageFromCurrentFrame() {
    const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
    if (!f) return;
    const removedImageId = f.imageId;

    f.imageDataUrl     = null;
    f.imageId          = null;
    f.imageAssetId     = null;
    f.thumbnailDataUrl = null;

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
      WandImagePool._toast && WandImagePool._toast('Bild aus Rahmen entfernt.');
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
  if (f.frameTypeId) {
    applyTypeToFrame(f, f.frameTypeId, orient);
  } else {
    // Swap width/height manually
    f.orientation = orient;
    [f.width, f.height] = [f.height, f.width];
  }
  // Re-enforce staircase lock after dimension change
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit();
  saveToHistory();
  refreshAll();
}

function onFrameEditorChange() {
  const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
  if (!f) return;
  f.name        = document.getElementById('fe-name').value;
  f.locked      = document.getElementById('fe-locked').checked;
  _afterFrameEdit(f);
}

function _afterFrameEdit(f) {
  // Re-enforce staircase lock after manual position/size change
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit(); render(); updateFrameList(); updateFrameEditor();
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
  const label = confirmMessage
    || (typeof getDeleteConfirmMessageForSelection === 'function'
          ? getDeleteConfirmMessageForSelection(defaultLabel)
          : defaultLabel);
  if (!confirm(label)) return;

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
  if (affectedRules.length > 0) {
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
    chips.push(`<div class="inspector-chip"><span>Bild aus Bildpool</span></div>`);
  }

  // Gesperrt
  if (f.locked) {
    chips.push(`<div class="inspector-chip inspector-chip-locked"><span>Gesperrt</span></div>`);
  }

  el.innerHTML = chips.join('');
  el.style.display = chips.length ? '' : 'none';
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

  // Staircase safety — uses existing helper, no new geometry.
  if (typeof isStaircaseWall === 'function' && isStaircaseWall() &&
      typeof getFrameStaircaseViolation === 'function') {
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

  // Furniture, windows, outlets and the cables behind them (zones.js).
  if (window.WandZones && WandZones.list(state).length) {
    const rail = window.WandRail && WandRail.isRail(state);
    const [own] = WandZones.framesForCheck([{ ...f, name: 'diesem Bild' }]);
    const { frameHits, drillHits, cableHits } = WandZones.findIssues({ zones: WandZones.list(state), frames: [own], wall: state.wall }, WandChecks.getToleranceCm(state));
    const label = h => WandZones.list(state).find(z => z.id === h.zoneId).label;
    const covers = h => WandZones.kindOf(WandZones.list(state).find(z => z.id === h.zoneId)).reach;
    for (const h of frameHits) warnings.push({ severity: 'error', text: covers(h) ? `Das Bild verdeckt „${label(h)}“.` : `Zu nah an „${label(h)}“.` });
    if (!rail) {
      for (const h of drillHits) warnings.push({ severity: 'error', text: `Das Bohrloch liegt zu nah an „${label(h)}“.` });
      for (const h of cableHits) warnings.push({ severity: 'warning', text: `Am Bohrloch könnte die Leitung zu „${label(h)}“ liegen. Vor dem Bohren mit einem Ortungsgerät prüfen.` });
    }
  }
  // Usual cable zones of the country, beside doors, corners … (drill-safety.js)
  if (window.WandSafety && !warnings.some(w => /Bohrloch/.test(w.text))) {
    for (const s of WandSafety.check(state, [f], false).findings) {
      warnings.push({ severity: 'warning', text: `${s.text} Vor dem Bohren mit einem Ortungsgerät prüfen.` });
    }
  }

  el.innerHTML = warnings.map(w => {
    const cls = 'inspector-warning-chip' + (w.severity === 'error' ? ' warn-error' : '');
    return `<div class="${cls}">${escHtml(w.text)}</div>`;
  }).join('');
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
  _setTitleWithShortcut('btn-delete-frame',    'Rahmen löschen — Bilder im Bildpool bleiben erhalten.',
                        _IS_MAC_LIKE ? '⌫' : 'Entf');
  _setTitleWithShortcut('fe-m-group',          'Gruppe aus Auswahl erstellen', _MOD_LABEL + 'G');
  _setTitleWithShortcut('fe-m-duplicate',      'Rahmen duplizieren', _MOD_LABEL + 'D');
  _setTitleWithShortcut('fe-m-delete',         'Rahmen löschen — Bilder im Bildpool bleiben erhalten.',
                        _IS_MAC_LIKE ? '⌫' : 'Entf');
  // Image actions — no keyboard shortcut wired; tooltips stay descriptive.
  _setTitleWithShortcut('fe-image-replace',
                        'Anderes Bild aus dem Bildpool wählen oder neues hochladen', null);
  _setTitleWithShortcut('fe-image-remove',
                        'Bild aus diesem Rahmen entfernen — bleibt im Bildpool erhalten', null);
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
  if (titleEl) titleEl.textContent = `${frames.length} Rahmen ausgewählt`;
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
    else { inpW.value = ''; inpW.placeholder = 'Gemischt'; }
  }
  if (inpH) {
    inpH.disabled = sizeDisabled;
    if (sharedH != null) WandUnits.setInputValue('fe-m-height', sharedH);
    else { inpH.value = ''; inpH.placeholder = 'Gemischt'; }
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
      const optFor = (t) => `<option value="${t.id}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)})</option>`;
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
      if (!isFinite(cm) || cm <= 0) { renderMultiInspector(); return; }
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
      if (!isFinite(newVal)) { renderMultiInspector(); return; }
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
      applyAndCommit();
      saveToHistory();
      refreshUI();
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
    if (!confirm(`Rahmentyp auf ${frames.length} Rahmen anwenden? Masse und Aufhängung werden übernommen.`)) {
      renderMultiInspector(); return;
    }
    for (const f of frames) applyTypeToFrame(f, typeId, f.orientation);
    applyAndCommit();
    saveToHistory();
    refreshUI();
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

['wall-width','wall-height'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => {
    const width = WandUnits.getInputValue('wall-width') || 430, height = WandUnits.getInputValue('wall-height') || 242;
    if (!WandPlan.allowWallSize(width, height)) { updateWallDimInputs(); return; }
    state.wall.width  = width;
    state.wall.height = height;
    fitView(); applyAndCommit();
    saveToHistory();
    refreshAll();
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
  const movedIds = [];
  let skippedLocked = 0;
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
  // Re-enforce staircase locks after alignment
  if (isStaircaseWall()) {
    for (const fid of movedIds) {
      const ff = getFrame(fid);
      if (ff && ff.staircaseLineLocked) enforceStaircaseLineLock(ff);
    }
  }
  applyAndCommit(movedIds);
  saveToHistory();
  refreshUI();
  closeFloatingMenus();
  const labels = {
    ALIGN_TOP: 'Oberkanten', ALIGN_BOTTOM: 'Unterkanten',
    ALIGN_LEFT: 'Linke Kanten', ALIGN_RIGHT: 'Rechte Kanten',
    ALIGN_CENTER_H: 'Horizontale Mitten', ALIGN_CENTER_V: 'Vertikale Mitten',
  };
  let msg = `${labels[type] || type} ausgerichtet.`;
  if (skippedLocked) msg += ` (${skippedLocked} gesperrt)`;
  showRuleToast(msg);
}

// Center single frame on wall (one-time, no constraint)
function centerFrameOnWallOnce(frameId) {
  const f = getFrame(frameId);
  if (!f) return;
  if (f.locked) { showRuleToast('Bild ist gesperrt.'); return; }
  f.x = (state.wall.width - f.width) / 2;
  // Re-enforce staircase lock (X changed → Y must follow safety line)
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit([f.id]);
  saveToHistory();
  refreshUI();
  showRuleToast(`${f.name} horizontal auf Wandmitte.`);
}

function centerFrameOnWallVerticalOnce(frameId) {
  const f = getFrame(frameId);
  if (!f) return;
  if (f.locked) { showRuleToast('Bild ist gesperrt.'); return; }
  f.y = (state.wall.height - f.height) / 2;
  // Re-enforce staircase lock (overrides vertical centering)
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit([f.id]);
  saveToHistory();
  refreshUI();
  showRuleToast(`${f.name} vertikal auf Wandmitte.`);
}

// Legacy: create persistent alignment constraints (kept for manual rule form)
function createAlignmentRuleFromSelection(type, frames) {
  if (frames.length < 2) return;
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

  state.constraints.push({
    id: 'c' + state.nextConstraintId++,
    type: cType, priority: 2,
    frameA: sorted[0].id, frameB: sorted[1].id,
    value: parseFloat(gap.toFixed(1)),
    userLabel: label, enabled: true,
  });

  applyAndCommit();
  saveToHistory();
  refreshAll();
  showRuleToast('Abstand als Layout-Regel gespeichert.');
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
  state.constraints.push({
    id: 'c' + state.nextConstraintId++,
    type, priority,
    frameA: frame.id, frameB: null,
    value: value || 0, userLabel: label, enabled: true,
  });
  applyAndCommit();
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
  for (const r of rules) {
    state.constraints.push({ id: 'c' + state.nextConstraintId++, priority: 2, enabled: true,
                             value: 0, frameB: null, ...r });
  }
  applyAndCommit();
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
               `Mitte von ${f.name} auf ${h} gespeichert.`);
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
  const movedIds = movable.map(f => { f.x += offset; return f.id; });
  applyAndCommit(movedIds);
  saveToHistory();
  refreshUI();
  showRuleToast(`${movable.length} Bilder auf Wand zentriert.`);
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
  // Middle frames were moved (first and last stay as anchors)
  const movedIds = sorted.slice(1, -1).map(f => f.id);
  applyAndCommit(movedIds);
  saveToHistory();
  refreshUI();
  showRuleToast(`${frames.length} Bilder gleichmässig verteilt`);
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

function showRuleToast(msg) {
  // One toast surface for the whole app (image-strip-toast.js). The old
  // #layout-rule-toast below sits in a hidden legacy section — messages
  // written there never reached the screen.
  if (window.showAppToast) { showAppToast(msg); return; }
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
    html += `<button class="align-single-btn"${disabled} onclick="centerFrameOnWallOnce('${f.id}')" title="Horizontal auf Wandmitte">${_alignIcons.centerH}<span>Horizontal auf Wandmitte</span></button>`;
    html += `<button class="align-single-btn"${disabled} onclick="centerFrameOnWallVerticalOnce('${f.id}')" title="Vertikal auf Wandmitte">${_alignIcons.centerV}<span>Vertikal auf Wandmitte</span></button>`;
    // Safe zone alignment if safe zone guides exist
    const szGuides = (state.guides || []).filter(g => g.type === 'safe-zone');
    if (szGuides.length > 0) {
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone('${f.id}', 'left')" title="An Randabstand links">${WandIcons.svg('align-left', 16)} An Randabstand links</button>`;
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone('${f.id}', 'right')" title="An Randabstand rechts">${WandIcons.svg('align-right', 16)} An Randabstand rechts</button>`;
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone('${f.id}', 'top')" title="An Randabstand oben">${WandIcons.svg('align-top', 16)} An Randabstand oben</button>`;
      html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone('${f.id}', 'bottom')" title="An Randabstand unten">${WandIcons.svg('align-bottom', 16)} An Randabstand unten</button>`;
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
        html += `<button class="align-btn align-btn-gap" onclick="createGapRuleFromSelection(getSelectedFrames())" title="Aktuellen Abstand als Layout-Regel speichern">${_alignIcons.gap} Abstand fixieren</button>`;
      } else if (gapStatus.reason === 'duplicateDistanceRule') {
        html += `<button class="align-btn align-btn-gap" disabled style="opacity:0.35;cursor:not-allowed" title="Zwischen diesen Bildern ist bereits ein Abstand fixiert">${_alignIcons.gap} Abstand bereits fixiert</button>`;
      } else {
        html += `<button class="align-btn align-btn-gap" disabled style="opacity:0.35;cursor:not-allowed" title="${gapStatus.message}">${_alignIcons.gap} Abstand fixieren</button>`;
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
        html += `<button class="align-single-btn" onclick="toggleFrameStaircaseLock('${f.id}')" title="Fixiert die kritische untere Ecke dauerhaft an der Sicherheitslinie. Das Bild bewegt sich nur noch horizontal.">${WandIcons.svg('fixed', 16)} ${lockBtnLabel}</button>`;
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
  showRuleToast(`${f.name} an Randabstand ${edgeLabels[edge]} ausgerichtet.`);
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
  html += `<button class="fc-btn" onclick="fitViewAnimated()" title="Wand einpassen (${_modKey}1)">Fit</button>`;
  if (hasSel) {
    html += `<button class="fc-btn" onclick="centerSelectionInView()" title="Auswahl einpassen (${_modKey}2)">Auswahl</button>`;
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
    html += `<button class="fc-btn" onclick="centerFrameOnWallOnce('${f.id}')" title="Bild auf Wandmitte verschieben">Auf Wandmitte</button>`;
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
      html += `<button class="fc-btn fc-btn-gap" onclick="createGapRuleFromSelection(getSelectedFrames())" title="Aktuellen Abstand als Layout-Regel speichern">Abstand fixieren</button>`;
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
  const def = CT[c.type]; if (!def) return c.type;
  const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
  let desc = `${def.label.split('(')[0].trim()}`;
  if (fa) desc += `: ${escHtml(fa.name)}`;
  if (fb) desc += ` → ${escHtml(fb.name)}`;
  if (def.needsVal) desc += ` (${c.value} cm)`;
  return desc;
}

function updateConstraintList() {
  const list = document.getElementById('constraint-list');
  if (!state.constraints.length) { list.innerHTML = '<span class="text-muted">Keine Layout-Regeln vorhanden</span>'; return; }
  list.innerHTML = state.constraints.map(c => {
    const hr = describeConstraintHumanReadable(c);
    return `
      <div class="constraint-item p${c.priority}">
        <div class="constraint-item-body">
          <div class="constraint-item-type">${hr.title}</div>
          <div class="constraint-item-desc">${hr.frames}${hr.detail}</div>
        </div>
        <label class="constraint-toggle"><input type="checkbox" ${c.enabled ? 'checked' : ''} onchange="toggleConstraint('${c.id}', this.checked)"></label>
        <button class="constraint-delete" onclick="deleteConstraint('${c.id}')">×</button>
      </div>`;
  }).join('');
}

function toggleConstraint(id, enabled) {
  const c = state.constraints.find(c => c.id === id); if (c) c.enabled = enabled;
  applyAndCommit();
  saveToHistory();
  refreshAll();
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
  if (!state.frames.length) { container.innerHTML = '<span class="text-muted">Keine Rahmen</span>'; return; }
  if (rail) { container.innerHTML = renderRailCordTable(); return; }
  // Datums (datums.js): one more column each — only when there are any.
  const datums = window.WandDatums ? WandDatums.list(state) : [];
  const rows = state.frames.flatMap(f => {
    const ft = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
    const mounts = getFrameDrillMounts(f);
    const st = window.WandHardware ? WandHardware.frameStatus(f) : 'measured';
    const mark = st === 'measured' ? '' : ` <span class="drill-est" title="Aufhängung ${WandHardware.STATUS_LABELS[st]}">~</span>`;
    return mounts.map((m, i) => {
      const absX = f.x + m.x, absY = f.y + m.y;
      const label = (mounts.length > 1 ? `${escHtml(f.name)} #${i+1}` : escHtml(f.name)) + mark;
      return `<tr>
        <td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${f.color};margin-right:4px"></span>${label}${ft ? ` <span style="color:#999">(${escHtml(ft.name)})</span>` : ''}</td>
        <td class="val">${WandUnits.formatValue(absX)}</td>
        <td class="val">${WandUnits.formatValue(state.wall.width - absX)}</td>
        <td class="val">${WandUnits.formatValue(absY)}</td>
        <td class="val">${WandUnits.formatValue(state.wall.height - absY)}</td>${datums.map(d =>
          `<td class="val drill-datum">${WandDatums.formatSigned(WandUnits.formatValue(WandDatums.measure(d.orientation, d.positionCm, absX, absY)))}</td>`).join('')}
      </tr>`;
    });
  }).join('') + (window.WandLedge ? WandLedge.list(state) : []).flatMap(z => WandLedge.screws(z).map((p, i) => `<tr class="drill-ledge">
        <td>${escHtml(z.label)} #${i + 1}</td><td class="val">${WandUnits.formatValue(p.x)}</td><td class="val">${WandUnits.formatValue(state.wall.width - p.x)}</td>
        <td class="val">${WandUnits.formatValue(p.y)}</td><td class="val">${WandUnits.formatValue(state.wall.height - p.y)}</td>${datums.map(d =>
          `<td class="val drill-datum">${WandDatums.formatSigned(WandUnits.formatValue(WandDatums.measure(d.orientation, d.positionCm, p.x, p.y)))}</td>`).join('')}</tr>`)).join('');
  container.innerHTML = `
    <table class="drill-table">
      <thead><tr><th>Bild</th><th>X li.</th><th>X re.</th><th>Y Dck</th><th>Y Bod</th>${datums.map(d =>
        `<th class="drill-datum" title="${escHtml(WandDatums.columnLabel(d))}: + ${d.orientation === 'vertical' ? 'rechts, − links' : 'darüber, − darunter'}">${escHtml(d.label)}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="font-size:11px;color:#5f6670;margin-top:4px;">${WandUnits.unitLabel()} · Σ X=${WandUnits.formatValue(state.wall.width)} · Σ Y=${WandUnits.formatValue(state.wall.height)}${rows.includes('drill-est') ? ' · ~ = Aufhängung nicht gemessen / geschätzt' : ''}</div>`;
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
    <div style="font-size:11px;color:#5f6670;margin-top:4px;">${WandUnits.unitLabel()} · ${cords.length} Seil${cords.length === 1 ? '' : 'e'}${shared ? ` · ${shared} mit mehreren Bildern` : ''} · Haken = ab Schiene (${WandUnits.formatValue(WandRail.get(state).railYCm)} unter der Decke)${rows.includes('drill-est') ? ' · ~ = Aufhängung nicht gemessen' : ''}</div>`;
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
      allWarnings.push(`<div class="violation-item staircase-violation">${icon} ${v.message}</div>`);
    }
  }

  // Holes where a cable may run (zones.js)
  if (window.WandChecks) {
    const cables = WandChecks.evaluate(state).implicit.find(c => c.check === 'cable-lanes');
    for (const f of (cables ? cables.failures : [])) {
      allWarnings.push(`<div class="violation-item cable-warning">${WandIcons.svg('warning', 14)} ${escHtml(f.message)} Vor dem Bohren mit einem Ortungsgerät prüfen.</div>`);
    }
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
    const detail = x.failures.map(f => escHtml(f.message)).join('<br>');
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
    out += `<rect x="${(b.x * k).toFixed(1)}" y="${(b.y * k).toFixed(1)}" width="${(f.width * k).toFixed(1)}" height="${(f.height * k).toFixed(1)}" fill="rgba(67,97,238,0.12)" stroke="#4361ee" stroke-width="1.2" stroke-dasharray="3 2"/>`;
  }
  return out + '</svg>';
}

function openConflictDialog() {
  if (!window.WandConflicts) return;
  const ids = WandConflicts.current(state);
  const ov = document.getElementById('conflict-overlay');
  if (!ids.length || !ov) return;
  const newestId = state.ui._conflict ? state.ui._conflict.newestId : null;
  const { base, options } = WandConflicts.buildOptions(state, ids, newestId);
  state.ui._conflictOptions = { ids, options };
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

  _inlineInput.value = WandUnits.formatValue(val);
  _inlineInput.focus();
  _inlineInput.select();
}

function closeInlineEdit() {
  _inlineOverlay.style.display = 'none';
  _inlineCtx = null;
}

function commitInlineGapEdit() {
  if (!_inlineCtx) return;
  const newVal = WandUnits.parseNumberInput(_inlineInput.value);
  if (isNaN(newVal) || newVal < 0) { closeInlineEdit(); return; }

  const { dir, frameAId, frameBId, oldVal } = _inlineCtx;
  if (Math.abs(newVal - oldVal) < 0.01) { closeInlineEdit(); return; }

  const fA = getFrame(frameAId);
  const fB = getFrame(frameBId);
  if (!fA || !fB) { closeInlineEdit(); return; }

  const diff = newVal - oldVal;

  // Move frame B (or A if B is locked) to achieve the desired gap
  if (dir === 'h') {
    if (!fB.locked) fB.x += diff;
    else if (!fA.locked) fA.x -= diff;
  } else {
    if (!fB.locked) fB.y += diff;
    else if (!fA.locked) fA.y -= diff;
  }

  // If there's an existing gap constraint between these frames, update its value
  const gapType = dir === 'h' ? 'GAP_H' : 'GAP_V';
  const existing = state.constraints.find(c =>
    c.type === gapType && (
      (c.frameA === frameAId && c.frameB === frameBId) ||
      (c.frameA === frameBId && c.frameB === frameAId)
    )
  );
  if (existing) existing.value = newVal;

  // Tell solver which frame was intentionally moved so it won't override it
  const movedId = (!fB.locked) ? frameBId : frameAId;
  applyAndCommit(movedId);
  saveToHistory();
  closeInlineEdit();
  refreshAll();
  showRuleToast(`Abstand: ${WandUnits.formatLength(newVal)}`);
}

_inlineInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); commitInlineGapEdit(); }
  if (e.key === 'Escape') { e.preventDefault(); closeInlineEdit(); }
  e.stopPropagation(); // prevent canvas shortcuts
});
_inlineInput.addEventListener('blur', () => {
  // Small delay to allow click on overlay unit label
  setTimeout(() => { if (_inlineCtx) commitInlineGapEdit(); }, 100);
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
  WandUnits.setInputValue('wall-width', state.wall.width, WandUnits.isImperial() ? 2 : 0);
  WandUnits.setInputValue('wall-height', state.wall.height, WandUnits.isImperial() ? 2 : 0);
}

function updateUnitSystemUI() {
  const sel = document.getElementById('unit-system-select');
  if (sel) sel.value = WandUnits.getSystem();
  updateWallDimInputs();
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
  if (!confirm('Alle Bilder, Regeln und Hilfslinien im aktuellen Projekt löschen?')) return;
  state.frames = []; state.constraints = []; state.frameTypes = [];
  state.guides = []; state.guideLocks = []; state.selectedGuideId = null;
  state.nextGuideId = 1; state.nextGuideLockId = 1;
  state.groups = []; state.nextGroupId = 1; state.selectedGroupId = null;
  state.selectedFrameId = null; state.selectedFrameIds = new Set(); state.nextFrameId = 1; state.nextConstraintId = 1; state.nextTypeId = 1; state.violations = [];
  saveToHistory();
  closeTypeEditor(); render(); updateFrameList(); updateFrameEditor(); updateConstraintList(); updateFrameTypeList(); updateDrillTable(); updateViolations();
  if (window.renderGuidesPanel) renderGuidesPanel();
  if (window.renderGuideLocksPanel) renderGuideLocksPanel();
};

document.getElementById('btn-print').onclick = () => { if (!WandPlan.allow('export')) return; buildPrintBody(); _setPrintTitle(`${WandBrand.title} – Bohrpositionen`); document.getElementById('print-overlay').style.display = 'flex'; };
function _setPrintTitle(t) { const el = document.getElementById('print-title'); if (el) el.textContent = t; }
document.getElementById('btn-print-close').onclick = () => { document.getElementById('print-overlay').style.display = 'none'; };

function buildPrintBody() {
  const rows = state.frames.flatMap(f => {
    const ft = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
    const orient = f.orientation === 'landscape' ? 'Querformat' : 'Hochformat';
    const mounts = getFrameDrillMounts(f);
    return mounts.map((m, i) => {
      const absX = f.x + m.x, absY = f.y + m.y;
      const label = mounts.length > 1 ? `${escHtml(f.name)} #${i+1}` : escHtml(f.name);
      const mountLabel = `${WandUnits.formatLength(m.x)}×${WandUnits.formatLength(m.y)}`;
      return `<tr>
        <td>${label}</td>
        <td>${ft ? escHtml(ft.name) : '–'}</td>
        <td>${orient}</td>
        <td>${WandUnits.formatDimensions(f.width, f.height)}</td>
        <td>${mountLabel}</td>
        <td><strong>${WandUnits.formatValue(absX)}</strong></td>
        <td><strong>${WandUnits.formatValue(state.wall.width - absX)}</strong></td>
        <td><strong>${WandUnits.formatValue(absY)}</strong></td>
        <td><strong>${WandUnits.formatValue(state.wall.height - absY)}</strong></td>
      </tr>`;
    });
  }).join('');
  document.getElementById('print-body').innerHTML = `
    <p style="color:#666;margin-bottom:12px">Wand: ${WandUnits.formatLength(state.wall.width)} × ${WandUnits.formatLength(state.wall.height)}</p>
    <table style="width:100%;border-collapse:collapse;font-size:12px">
      <thead><tr style="background:#f0f0f0">
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Bild</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Typ</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Ausrichtung</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Format</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Halterung</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">X v. links</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">X v. rechts</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Y v. Decke</th>
        <th style="padding:5px 7px;border:1px solid #ddd;text-align:left">Y v. Boden</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="font-size:11px;color:#5f6670;margin-top:6px">Sanity-Check: X li + X re = ${WandUnits.formatLength(state.wall.width)} · Y Dck + Y Bod = ${WandUnits.formatLength(state.wall.height)}</p>
    ${state.violations.length ? `<div style="margin-top:12px;padding:8px;background:#fff3cd;border-radius:4px"><strong>Verletzungen:</strong><br>${state.violations.join('<br>')}</div>` : ''}`;
}

// ---------------------------------------------------------------------------
// LOAD EXAMPLE
// ---------------------------------------------------------------------------

document.getElementById('btn-load-example').onclick = loadExample;

// Builds Phil's real "Bilderwand" (430 × 242 cm, 8 frames, frame types from
// the archived project document) into `state` — data only: no DOM, no
// solver. The hand-entered start positions reproduce the expected drill
// table of the golden test (tests/smoke/golden-bilderwand.spec.js).
function populateExampleBilderwand() {
  state.frames = []; state.constraints = []; state.frameTypes = [];
  state.selectedFrameId = null; state.selectedFrameIds = new Set(); state.nextFrameId = 1; state.nextConstraintId = 1; state.nextTypeId = 1;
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

  const ftA = state.frameTypes[0], ftB = state.frameTypes[1];
  const ftC = state.frameTypes[2], ftD = state.frameTypes[3], ftE = state.frameTypes[4];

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

function loadExample() {
  // The example brings its own frame types and counters: it would break
  // the other walls of a project. Nothing is replaced then.
  if (window.WandWalls && WandWalls.list(state).length > 1) {
    if (window.WandProjects && WandProjects._showToast) WandProjects._showToast('Das Beispiel ersetzt Rahmentypen und Bilder. In einem Projekt mit mehreren Wänden lässt es sich nicht laden — lege dafür ein neues Projekt an.');
    return;
  }
  if (state.frames.length > 0) {
    if (window.WandProjects && WandProjects.hasUnsavedChanges()) {
      const result = WandProjects.confirmDiscardChanges('Laden');
      if (result === 'cancel') return;
    } else {
      if (!confirm('Aktuellen Inhalt ersetzen?')) return;
    }
  }
  saveToHistory();
  populateExampleBilderwand();
  document.getElementById('wall-width').value  = 430;
  document.getElementById('wall-height').value = 242;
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

let _clipboard = null; // { frames: [...], constraints: [...] }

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

  _clipboard = { frames, constraints };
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
      hardware:    src.hardware ? { ...src.hardware } : null,
      weightKg:    src.weightKg != null ? src.weightKg : null,
      work:        src.work ? { ...src.work } : null,
      ...(src.mouldingHex ? { mouldingHex: src.mouldingHex } : {}),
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

  // Export modal
  if (window.WandExport && WandExport.initExportModal) {
    WandExport.initExportModal();
  }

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
