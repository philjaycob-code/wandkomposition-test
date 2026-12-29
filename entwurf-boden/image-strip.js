// ===========================================================================
// WANDKOMPOSITION — Bildpool Core
// ===========================================================================
// Lightroom-style filmstrip for the project's image assets. Local-first:
// blobs live in IndexedDB via WandLocalImages; project JSON only carries
// metadata + small JPEG thumbnails.
//
// This file owns the `WandImagePool` namespace, state bootstrap, frame
// assignment, the rename helper, the editable-target bridge, the
// event-binding orchestrator, strip toggling, and init. Most feature
// surfaces live in focused sibling modules (load order in index.html
// matches the dependency direction).
//
// Sibling modules (all extend `window.WandImagePool`):
//
//   image-strip-lookup.js        read-only asset / status / usage helpers
//   image-strip-view.js          pure HTML / string helpers
//   image-strip-toast.js         toast surface + inline undo toast
//   image-strip-upload.js        file picker, file drop, upload pipeline
//   image-strip-migration.js     legacy frame-image migration (one-shot)
//   image-strip-rating.js        rating writes, status × rating filter,
//                                adaptive rating bar
//   image-strip-selection.js     UI-only asset selection + visible-list
//                                helpers + range / keyboard focus nav
//   image-strip-card.js          per-card HTML renderer
//   image-strip-focus.js         `focusAsset` + `isAssetCardTarget`
//   image-strip-drag.js          asset-to-frame drag/drop (source +
//                                canvas SVG drop target)
//   image-strip-delete.js        metadata-only deletion + undo toast
//   image-strip-quicklook.js     Space-to-preview lightbox
//   image-strip-context-menu.js  right-click / Shift+F10 floating menu
//   image-strip-keyboard.js      strip keydown listener (8 key branches)
//   image-strip-click.js         strip click + dblclick + contextmenu
//                                delegation (4 click branches)
//   image-strip-shell.js         `renderStrip()` — header markup + scroll
//                                body + 3 per-render onclick rebindings
//
// Cross-cutting contracts (must not break casually):
//
//   • State ownership
//       - `state.imageAssets`                   — persistent project metadata
//       - `state.ui.imageStripExpanded`         — UI (mirrored to localStorage)
//       - `state.ui.imageStripFilter`           — UI only
//       - `state.ui.imageStripRatingMin`         — UI only (0..5)
//       - `state.ui.selectedAssetId` / Set      — UI only, never undoable
//
//   • Single-chokepoint writes
//       - `setRatingForAssets`   (rating module) — every rating write routes here
//       - `deleteSelectedAssets` (delete module) — every UI deletion routes here
//
//   • Persistence + undo
//       - Project JSON allowlist for `imageAssets` lives in
//         `project-storage.js`. New persistent fields MUST be added there
//         or they default-drop.
//       - IndexedDB blobs are NEVER deleted by Bildpool deletion paths so
//         undo can restore deleted assets cleanly.
//
//   • Keyboard + focus
//       - Asset cards are the keyboard-focus unit (`tabindex="0"`); stars
//         are non-focusable aria-hidden spans, so the card owns navigation.
//       - Card click MUST call `focusAsset(id)`. A `<div tabindex="0">`
//         does not auto-focus on click in modern browsers.
//       - `renderStrip()` rebuilds card DOM, so any handler that triggers
//         a re-render must `focusAsset(id)` afterwards (rAF-deferred).
//       - Form-field guard uses the shared `WandKeyboard.isEditableTarget`.
//
//   • Context menu / Quick Look
//       - Right-click selection rule: replace selection if the clicked
//         card is not in the current selection, otherwise preserve.
//       - Quick Look opening/closing never changes selection.
//       - Future crop/fit/fill/rotate settings will live on the FRAME
//         INSTANCE binding, never on the asset itself.
//
// CORE PROTECTION RULE (baseline tag `bildpool-refactor-complete`):
//   • Do NOT expand this file with feature logic.
//   • New Bildpool behavior MUST go into the relevant sibling module
//     above. If no existing module fits, create a small focused
//     module instead.
//   • Only touch this file for namespace / state / init /
//     orchestration changes that truly belong here.
//   • Canonical source of truth: `docs/REFACTOR_PLAN.md` § Rules #6.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

// ===========================================================================
// CONSTANTS
// ===========================================================================

// Upload tunables (POOL_THUMB_MAX_PX / POOL_THUMB_QUALITY / MAX_FILE_BYTES)
// live in `image-strip-upload.js`.

// Resolve through WandConstants.LS_KEYS when available; literal fallback
// guarantees the same string if app-constants.js failed to load.
const _POOL_LSK_EXPANDED = (window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.UI_IMAGE_STRIP_OPEN)
  || 'wandkomposition.imageStripExpanded';

// ===========================================================================
// ASSET ID GENERATOR
// ===========================================================================

WandImagePool._nextAssetSeq = 1;

WandImagePool._generateAssetId = function() {
  return 'ia_' + Date.now().toString(36) + '_' + (WandImagePool._nextAssetSeq++).toString(36);
};

// ===========================================================================
// STATE BOOTSTRAP
// ===========================================================================
// `state` is grown lazily — the literal in app.js declares a baseline,
// `ensureState` adds the Bildpool UI fields when needed. Callers must
// invoke `ensureState()` before reading state.imageAssets / state.ui.
// ===========================================================================

WandImagePool.ensureState = function() {
  if (!window.state) return;
  if (!Array.isArray(state.imageAssets)) state.imageAssets = [];
  if (!state.ui) state.ui = {};
  if (!state.ui.imageStripFilter) state.ui.imageStripFilter = 'all';
  if (typeof state.ui.imageStripRatingMin !== 'number') state.ui.imageStripRatingMin = 0;
  if (typeof state.ui.imageStripExpanded !== 'boolean') {
    try { state.ui.imageStripExpanded = localStorage.getItem(_POOL_LSK_EXPANDED) === '1'; }
    catch { state.ui.imageStripExpanded = false; }
  }
};

// ===========================================================================
// FRAME ASSIGNMENT
// ===========================================================================
// `applyAssetToFrame` binds an asset to a frame instance. Dual-write
// contract: sets both `frame.imageAssetId` (new path) and
// `frame.imageId` (legacy renderer path) so old and new render paths
// resolve the asset. Both are required.
// ===========================================================================

/**
 * Apply an image asset to a frame instance.
 * Sets BOTH frame.imageAssetId (new path) and frame.imageId (legacy renderer).
 */
WandImagePool.applyAssetToFrame = function(assetId, frameId, opts = {}) {
  const asset = WandImagePool.getAsset(assetId);
  if (!asset) return false;
  const f = state.frames.find(fr => fr.id === frameId);
  if (!f) return false;
  if (f.imageId !== asset.imageId) delete f.crop;          // another photo: seen as it comes (crop.js)
  f.imageAssetId    = asset.id;
  f.imageId         = asset.imageId;
  f.imageDataUrl    = null;
  f.thumbnailDataUrl = asset.thumbnailDataUrl || f.thumbnailDataUrl || null;
  if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
  if (opts.silent !== true) {
    if (typeof render === 'function') render();
    if (typeof updateFrameEditor === 'function') updateFrameEditor();
    WandImagePool.renderStrip();
  }
  return true;
};

// ===========================================================================
// EDITABLE-TARGET BRIDGE + FOCUSED-CARD READ
// ===========================================================================
// `isEditableTarget` delegates to the shared `WandKeyboard.isEditableTarget`
// (with an inline fallback so the predicate is safe even if
// `keyboard-helpers.js` failed to load). Used by the strip keydown
// handler in `image-strip-keyboard.js` and by Quick Look to gate native
// typing in form fields.
//
// `getFocusedAssetCard` reads the currently-focused card element (or
// null). Public-API surface for callers that need to read focus state
// without a query — currently no consumers, but kept for symmetry.
// ===========================================================================

/** True iff focusing this target should mean "user is typing" — used to
 *  preserve native keys (Cmd+A select-all, digits, Backspace, etc.).
 *  Delegates to the shared WandKeyboard.isEditableTarget helper so every
 *  gate in the app shares one canonical answer. The inline fallback
 *  keeps the predicate safe if keyboard-helpers.js fails to load. */
WandImagePool.isEditableTarget = function(target) {
  if (window.WandKeyboard && typeof WandKeyboard.isEditableTarget === 'function') {
    return WandKeyboard.isEditableTarget(target);
  }
  if (!target) return false;
  if (target.isContentEditable === true) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
};

/** Currently-focused asset card (or null). The Bildpool's keyboard
 *  contract requires that the focused element be a card; the strip
 *  root is intentionally excluded so the answer is the user's
 *  "current" asset, not whatever leaf element happens to have focus. */
WandImagePool.getFocusedAssetCard = function() {
  const a = document.activeElement;
  if (!a || !a.classList || !a.classList.contains('image-asset-card')) return null;
  return a;
};

// ===========================================================================
// RENAME
// ===========================================================================

WandImagePool.renameAsset = function(assetId, newName) {
  const a = WandImagePool.getAsset(assetId);
  if (!a) return false;
  const safe = String(newName || '').trim().slice(0, 80);
  if (!safe) return false;
  a.displayName = safe;
  a.updatedAt = new Date().toISOString();
  if (typeof saveToHistory === 'function') saveToHistory();
  WandImagePool.renderStrip();
  return true;
};

// ===========================================================================
// EVENT-BINDING ORCHESTRATOR
// ===========================================================================
// `_bindStripEvents` runs on every `renderStrip()` call. The `_bound`
// flag gates the body so the per-listener binders run exactly once.
// Each binder is itself idempotent (flag on the bound element), giving
// belt-and-suspenders protection. Per-render onclick rebindings
// (upload button, rating bar, delete button) happen inside
// `renderStrip()` (image-strip-shell.js) because the header
// `innerHTML` is replaced every call.
// ===========================================================================

WandImagePool._bound = false;

WandImagePool._bindStripEvents = function() {
  const root = document.getElementById('image-strip');
  if (!root) return;
  // Persistent file input lives in document.body; idempotent.
  WandImagePool._ensureFileInput();
  if (WandImagePool._bound) return;

  // Click / dblclick / contextmenu (image-strip-click.js).
  if (typeof WandImagePool.bindStripClicks === 'function') {
    WandImagePool.bindStripClicks(root);
  }

  // Asset-to-frame drag source — dragstart/dragend on the strip
  // (image-strip-drag.js). Asset id MIME, distinct from file drop.
  if (typeof WandImagePool.bindAssetDragSource === 'function') {
    WandImagePool.bindAssetDragSource(root);
  }

  // Desktop file drop — dragover/dragleave/drop, gated on Files MIME
  // (image-strip-upload.js). Routes to `handleImageFiles`.
  if (typeof WandImagePool.bindDesktopFileDrop === 'function') {
    WandImagePool.bindDesktopFileDrop(root);
  }

  // Strip keydown — 8 key branches (image-strip-keyboard.js).
  if (typeof WandImagePool.bindStripKeyboard === 'function') {
    WandImagePool.bindStripKeyboard(root);
  }

  WandImagePool._bound = true;
};

// ===========================================================================
// STRIP VISIBILITY
// ===========================================================================
// `toggleStrip` flips `state.ui.imageStripExpanded`, mirrors to
// localStorage, re-renders, and triggers a global `render()` so any
// layout-aware code can react to the bottom-strip height change.
// ===========================================================================

WandImagePool.toggleStrip = function(forceExpanded) {
  WandImagePool.ensureState();
  const target = (typeof forceExpanded === 'boolean') ? forceExpanded : !state.ui.imageStripExpanded;
  state.ui.imageStripExpanded = target;
  try { localStorage.setItem(_POOL_LSK_EXPANDED, target ? '1' : '0'); } catch {}
  WandImagePool.renderStrip();
  // Bottom strip changes height → trigger any layout-aware code.
  if (typeof render === 'function') render();
};

// ===========================================================================
// PUBLIC INIT — called from app.js init()
// ===========================================================================
// Bootstraps the Bildpool subsystem: ensures `state.ui` shape, creates
// the persistent off-screen file input, performs the first render, and
// attaches the canvas SVG drop target so asset-to-frame drag works.
// ===========================================================================

WandImagePool.init = function() {
  WandImagePool.ensureState();
  WandImagePool._ensureFileInput();   // create the persistent off-screen input up front
  WandImagePool.renderStrip();
  const svg = document.getElementById('wall-svg');
  if (svg) WandImagePool.attachCanvasDropTarget(svg);
};
