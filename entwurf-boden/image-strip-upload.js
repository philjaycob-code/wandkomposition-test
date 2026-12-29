// ===========================================================================
// WANDKOMPOSITION — Bildpool Upload / Ingestion
// ===========================================================================
// Owns the File → imageAsset conversion pipeline:
//   • thumbnail generation (canvas resample → JPEG data URL),
//   • single-file ingestion (`addImageFromFile`),
//   • bulk ingestion (`handleImageFiles`),
//   • the persistent off-screen file <input> (`_ensureFileInput`),
//   • the file-picker activation helper (`openFilePicker`),
//   • a backwards-compat alias (`uploadFiles`).
//
// It does NOT own:
//   • frame assignment           — `applyAssetToFrame` stays in `image-strip.js`
//   • asset-to-frame drag/drop   — dragstart/dragend listeners stay in core
//   • desktop file-drop listener — `dragover`/`dragleave`/`drop` on `#image-strip`
//                                  stay in `_bindStripEvents`; they call into
//                                  `WandImagePool.handleImageFiles`
//   • upload-button click        — bound directly in `renderStrip()` so the
//                                  user-gesture context survives `showPicker()`;
//                                  the binding calls `WandImagePool.openFilePicker`
//   • selection / rating / deletion / Quick Look / context menu / toast.
//
// Persistence contract (preserved verbatim):
//   • Full image blob is stored in IndexedDB via `WandLocalImages.saveImageFile`.
//   • Project JSON stores asset metadata + thumbnail data URL only.
//   • Asset metadata shape (id, imageId, fileName, displayName, mimeType,
//     sizeBytes, widthPx, heightPx, aspectRatio, thumbnailDataUrl, rating,
//     createdAt, updatedAt) is unchanged.
//   • Rating defaults to 0 for newly uploaded assets.
//   • `createdAt` and `updatedAt` are ISO timestamps captured once per
//     ingestion call.
//   • Files chosen together are ONE undo step (owner: "Einmal für alle"):
//     `readStep` writes it at the end, also when reading stops part way, and
//     before any other step, "Rückgängig" or "Wiederherstellen" meanwhile
//     (app.js); photos that come later join it (`photosToHistory`).
//     `addImageFromFile` alone writes its own.
//   • Asset id generation routes through `WandImagePool._generateAssetId`
//     (which stays in `image-strip.js` because it is also used by the
//     legacy frame-image migration).
//
// Tunables (file-scope `const`, identical values to the pre-Stage-9 inline
// declarations):
//   • POOL_THUMB_MAX_PX  — 160 px longest-edge for the thumbnail canvas.
//   • POOL_THUMB_QUALITY — 0.7 JPEG quality for `canvas.toDataURL`.
//   • MAX_FILE_BYTES     — 50 MB soft warning (toast only — no hard reject).
//
// Load order (index.html): MUST come AFTER `image-strip.js` so the
// `WandImagePool` namespace and helpers (`ensureState`, `renderStrip`,
// `_generateAssetId`) exist; AFTER `image-strip-toast.js` so callers
// can reach `_toast`. Defensive `window.WandImagePool ||= {}` keeps
// load-time errors away even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

const POOL_THUMB_MAX_PX = 160;
const POOL_THUMB_QUALITY = 0.7;
const MAX_FILE_BYTES = 50 * 1024 * 1024;     // 50 MB soft warning

/**
 * Generate a small thumbnail data URL (JPEG) and capture original dimensions.
 * Returns { thumbnailDataUrl, widthPx, heightPx, aspectRatio }.
 *
 * EXIF orientation is NOT applied — browser <img> handles it on decode for
 * most formats but not all. Documented as a known V1 limitation.
 */
WandImagePool.createImageThumbnail = function(fileOrBlob, maxSizePx = POOL_THUMB_MAX_PX) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fileOrBlob);
    const img = new Image();
    img.onload = () => {
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      let w = w0, h = h0;
      if (w >= h && w > maxSizePx) { h = Math.round(h * maxSizePx / w); w = maxSizePx; }
      else if (h > maxSizePx)      { w = Math.round(w * maxSizePx / h); h = maxSizePx; }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#222'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve({
        thumbnailDataUrl: canvas.toDataURL('image/jpeg', POOL_THUMB_QUALITY),
        widthPx:  w0,
        heightPx: h0,
        aspectRatio: h0 ? w0 / h0 : 1,
      });
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(new Error('Bild konnte nicht gelesen werden.')); };
    img.src = url;
  });
};

/**
 * Upload one File (image/*) into the pool: generates thumbnail, stores
 * blob in IndexedDB, creates image asset, and saves history.
 * Returns the new asset object, or null on failure; then `opts.onError(message, notStored)` says why:
 * notStored = the picture is fine, the storage is full or blocked. Null without a word when another project was opened
 * meanwhile (WandProjects._opened): the picture was not meant for that one.
 */
WandImagePool.addImageFromFile = async function(file, opts = {}) {
  if (!opts.motifId && !WandPlan.allow('images')) return null;
  if (!file || !file.type || !file.type.startsWith('image/')) {
    if (opts.onError) opts.onError('Datei ist kein Bild.');
    return null;
  }
  if (file.size > MAX_FILE_BYTES) {
    if (opts.onWarn) opts.onWarn(`„${file.name}" ist sehr gross (${(file.size/1024/1024).toFixed(1)} MB). Speichern kann lange dauern.`);
  }
  if (!window.WandLocalImages) {
    if (opts.onError) opts.onError('Lokale Bildverwaltung nicht verfügbar.');
    return null;
  }
  WandImagePool.ensureState();
  const plan = WandProjects._opened;

  let meta, thumbInfo;
  try {
    // First, so a file that is no picture is never written. From the file to the asset that names it (below) nothing
    // may wait: "Ungenutzte Bilder bereinigen" would take it for a loose one and delete it.
    thumbInfo = await WandImagePool.createImageThumbnail(file, POOL_THUMB_MAX_PX);
    const projectId = (state.project && state.project.currentProjectId) || '_unsaved';
    meta = await WandLocalImages.saveImageFile(projectId, file);
  } catch (e) {
    console.warn('[WandImagePool] addImageFromFile failed:', e);
    if (opts.onError) { if (thumbInfo) opts.onError(WandImagePool.notStoredText(1).trim(), true); else opts.onError(e.message || 'Bild konnte nicht gelesen werden.'); }
    return null;
  }

  if (WandProjects._opened !== plan) { WandLocalImages.deleteImage(meta.id).catch(() => {}); return null; }

  const now = new Date().toISOString();
  const asset = {
    id:                WandImagePool._generateAssetId(),
    imageId:           meta.id,
    fileName:          file.name || 'image',
    displayName:       opts.displayName ? opts.displayName : file.name ? file.name.replace(/\.[^.]+$/, '') : 'Bild',
    mimeType:          meta.mimeType || file.type,
    sizeBytes:         meta.sizeBytes || file.size || 0,
    widthPx:           thumbInfo.widthPx  || meta.widthPx  || null,
    heightPx:          thumbInfo.heightPx || meta.heightPx || null,
    aspectRatio:       thumbInfo.aspectRatio || 1,
    thumbnailDataUrl:  thumbInfo.thumbnailDataUrl,
    rating:            0,        // Lightroom-style 0–5 star rating (Phase 2). 0 = unrated.
    createdAt:         now,
    updatedAt:         now,
  };

  if (opts.motifId) asset.motifId = opts.motifId;   // from the motif library (motifs-ui.js)

  state.imageAssets.push(asset);
  if (opts.loose) opts.loose.push(JSON.stringify(asset));      // at once: another change may be committed while its address is made
  if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
  else WandProjects.markProjectDirty();                       // its step in undo comes later, with the others; saving must not wait for that
  // Pre-warm the Object URL cache so canvas renders synchronously. Without it the drawing fetches the picture itself.
  await WandLocalImages.getImageObjectUrl(meta.id).catch(e => console.warn('[WandImagePool]', e));
  return WandProjects._opened === plan ? asset : null;
};

/**
 * Persistent, off-screen <input type="file"> hosted in document.body.
 *
 * Created exactly once. The change handler is bound exactly once via the
 * `_wandBound` marker. Because the input is NOT inside the strip header,
 * rebuilding the header (every renderStrip call) cannot detach it — so the
 * file picker can stay open and its change event always lands on the same
 * node.
 *
 * Off-screen positioning (left:-9999px) is used instead of display:none
 * because some browsers historically refuse to programmatically activate
 * a display:none input.
 */
WandImagePool._ensureFileInput = function() {
  let input = document.getElementById('image-strip-file-input');

  if (!input) {
    input = document.createElement('input');
    input.type = 'file';
    input.id = 'image-strip-file-input';
    input.accept = 'image/*';
    input.multiple = true;
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '-9999px';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0';
    input.setAttribute('aria-hidden', 'true');
    input.setAttribute('tabindex', '-1');
    document.body.appendChild(input);
  }

  if (!input._wandBound) {
    input.addEventListener('change', async (ev) => {
      // FileList is a *live* collection in most browsers — clearing
      // input.value also empties the FileList we just captured. Snapshot
      // into a plain array first so the upload pipeline keeps the files
      // even after we reset the input for re-selection.
      const filesArray = Array.from(ev.target.files || []);
      ev.target.value = '';                   // allow same file to be re-selected
      if (!filesArray.length) return;
      const hang = !!(window.WandHang && WandHang.on());      // chosen = it hangs (home-hang.js)
      if (!hang && !state.ui.imageStripExpanded) WandImagePool.toggleStrip(true);
      await WandImagePool.handleImageFiles(filesArray, { hang });
    });
    input._wandBound = true;
  }

  return input;
};

/**
 * Open the native file picker. Prefers HTMLInputElement.showPicker() — the
 * spec-correct way to activate a hidden input — and falls back to .click()
 * for older browsers. Both must be called synchronously inside a user
 * gesture handler, which the direct onclick on the upload button satisfies.
 *
 * The input.value reset is *also* defensively done here (in addition to
 * inside the change handler) so that even if a prior change-handler call
 * was interrupted before clearing, the next open still allows reselecting
 * the same file.
 */
WandImagePool.openFilePicker = function() {
  if (!WandPlan.allow('images')) return;
  const input = WandImagePool._ensureFileInput();
  // Defensive reset: same-file reselection works regardless of state.
  try { input.value = ''; } catch (_) { /* some browsers ignore */ }

  // Prefer showPicker() — but only when callable from this user gesture.
  // If anything throws (NotAllowedError, SecurityError, browsers without
  // the API), fall through to .click() which has worked on hidden inputs
  // for ~20 years.
  if (typeof input.showPicker === 'function') {
    try { input.showPicker(); return; }
    catch (_) { /* fall through to click() */ }
  }
  try { input.click(); } catch (_) { /* swallow — picker just won't open */ }
};

/**
 * Single shared entry point for ingesting an iterable of File objects into
 * the Bildpool. Both the file-input change handler and the desktop drop
 * handler route through here so the pipeline (validation, IndexedDB save,
 * thumbnail generation, asset creation, history, toast, re-render) is
 * literally identical for every entry point.
 *
 * @param {FileList|File[]} fileList
 * @returns {Promise<{added:number, errors:number}>}
 */
/** What to say about files that are no pictures or broken; with a space in front, or nothing. */
WandImagePool.unreadText = n => !n ? '' : n === 1 ? ' Eine Datei konnte nicht gelesen werden.' : ` ${n} Dateien konnten nicht gelesen werden.`;

/** The same for pictures the device has no room for. */
WandImagePool.notStoredText = n => !n ? '' : ` ${n === 1 ? 'Ein Bild konnte' : `${n} Bilder konnten`} nicht gespeichert werden. ${WandLocalImages.STORE_FULL}`;

/** The choices that are being read in right now: { plan: the project they are for, loose: photos already in that no step of undo holds (as they came), step: the step of this choice }. */
const _reads = new Set();

/** Photos already in go into the undo step of their choice before anything else is written or undone: a change made meanwhile, taken back, must not take them along. */
WandImagePool.readStep = () => {
  for (const r of _reads) {
    if (!r.loose.length || r.plan !== WandProjects._opened) continue;
    const step = photosToHistory(r.loose, r.step);
    if (step) { r.step = step; r.loose.length = 0; }
  }
};

WandImagePool.handleImageFiles = function(fileList, how) {
  const work = WandImagePool._readFiles(fileList, how);
  return window.Wand3D && Wand3D.waits ? Wand3D.waits(work, 'Deine Bilder werden gelesen.') : work;
};
WandImagePool._readFiles = async function(fileList, { hang = false } = {}) {
  if (!WandPlan.allow('images')) return { added: 0, errors: 0 };
  const files = Array.from(fileList || []);
  let added = 0, unread = 0, notStored = 0;
  const assets = [], plan = WandProjects._opened;
  const read = { plan, loose: [], step: null };
  let done = false;
  _reads.add(read);
  if (window.WandAutosave) WandAutosave.hold(1);              // the saving waits a little while they are read in
  try { for (const f of files) {
    if (!f || !f.type || !f.type.startsWith('image/')) { unread++; continue; }
    const asset = await WandImagePool.addImageFromFile(f, {
      commitHistory: false, loose: read.loose,           // one undo step for all: below, or WandHang.hang
      onError: (m, full) => { if (full) notStored++; else { unread++; WandImagePool._toast(m); } },      // no room: told once, below
      onWarn:  (m) => WandImagePool._toast(m),
    });
    if (WandProjects._opened !== plan) {                     // the rest was meant for the project before
      WandImagePool._toast('Das Einlesen der Bilder wurde abgebrochen, weil inzwischen ein anderes Projekt geöffnet wurde.');
      return { added: assets.length, errors: unread + notStored };
    }
    if (asset) assets.push(asset);
  } done = true; } finally {
    // Hung at once, and nobody did anything meanwhile: read in and hung are one step (WandHang.hang).
    const own = state.history.lastIndexOf(read.step), alone = own < 0 || own > state.historyIndex;
    if (!(hang && done && alone)) WandImagePool.readStep();
    _reads.delete(read);
    if (window.WandAutosave) WandAutosave.hold(-1);
  }
  const here = assets.filter(a => WandImagePool.getAsset(a.id));      // taken away again meanwhile ("Rückgängig", deleted): not hung, not counted
  added = here.length;
  const errors = unread + notStored, failed = WandImagePool.unreadText(unread) + WandImagePool.notStoredText(notStored);
  if (hang && added) {
    // Phone: chosen from the "Bilder" sheet, the photos hang; the sheet steps back so the wall and its open question show.
    if (window.WandHome && WandHome._sheet === 'pictures') WandHome.tool(null);
    WandHang.hang(here, { failed }); return { added, errors };
  }
  if (added) {
    WandImagePool._toast((added === 1 ? 'Bild hinzugefügt.' : `${added} Bilder hinzugefügt.`) + failed);
  } else if (notStored) {
    WandImagePool._toast(failed.trim());
  } else if (errors) {
    WandImagePool._toast('Keine gültigen Bilder gefunden.');
  }
  WandImagePool.renderStrip();
  return { added, errors };
};

// Backwards-compat alias for any external caller still using uploadFiles.
WandImagePool.uploadFiles = function(fileList) {
  return WandImagePool.handleImageFiles(fileList);
};

// ===========================================================================
// Desktop file-drop binding for the Bildpool strip.
// Owns only dropping OS / filesystem files into the Bildpool. Does NOT
// own asset-to-frame drag/drop — that lives in `image-strip-drag.js`
// (the source-side `bindAssetDragSource(root)` for `dragstart` /
// `dragend` on cards, and the target-side `attachCanvasDropTarget(svg)`
// for the wall SVG).
//
// Separation rule:
//   • Desktop file drop carries `Files` in `dataTransfer.types` and
//     `dataTransfer.files` is populated. This module handles those
//     drops and routes through `WandImagePool.handleImageFiles`.
//   • Asset-to-frame drag carries `application/x-wand-asset-id` in
//     `dataTransfer.types`. The `dragover` handler below intentionally
//     skips when `Files` is NOT present, so asset-card drags fall
//     through unprevented and reach the canvas drop target.
//
// Listener summary (preserved verbatim from the inline implementation):
//   • `dragover` — gated by `dataTransfer.types.includes('Files')`.
//     When matched: `preventDefault`, `dropEffect = 'copy'`, add
//     `dropzone-active` class to root (CSS hook for the drop overlay).
//   • `dragleave` — removes `dropzone-active` only when
//     `e.target === root` (avoids flicker when leaving child elements
//     like the scroll body or header).
//   • `drop` (async) — bails when `!files.length`. Otherwise:
//     `preventDefault`, removes `dropzone-active`, auto-expands the
//     strip via `toggleStrip(true)` if currently collapsed, awaits
//     `handleImageFiles(e.dataTransfer.files)`.
//
// Idempotency: `root._wandFileDropBound` flag prevents double-binding
// even if the binder is accidentally called twice. Mirrors the same
// pattern used by `bindAssetDragSource`, `bindStripKeyboard`,
// `bindStripClicks`.
// ===========================================================================

WandImagePool.bindDesktopFileDrop = function(root) {
  if (!root || root._wandFileDropBound) return;

  // File drop onto the strip itself: upload images directly.
  root.addEventListener('dragover', (e) => {
    if (e.dataTransfer && e.dataTransfer.types && e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      root.classList.add('dropzone-active');
    }
  });
  root.addEventListener('dragleave', (e) => {
    if (e.target === root) root.classList.remove('dropzone-active');
  });
  root.addEventListener('drop', async (e) => {
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault();
    root.classList.remove('dropzone-active');
    if (!state.ui.imageStripExpanded) WandImagePool.toggleStrip(true);
    await WandImagePool.handleImageFiles(e.dataTransfer.files);
  });

  root._wandFileDropBound = true;
};
