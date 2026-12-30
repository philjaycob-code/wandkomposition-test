window.WandImagePool = window.WandImagePool || {};
const POOL_THUMB_MAX_PX = 160;
const POOL_THUMB_QUALITY = 0.7;
const MAX_FILE_BYTES = 50 * 1024 * 1024;     // 50 MB soft warning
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
img.onerror = (e) => { URL.revokeObjectURL(url); reject(new Error(WandWords.or('Dieses Bild öffnet der Browser nicht. JPG oder PNG gehen meist.', 'Bild konnte nicht gelesen werden.'))); };
img.src = url;
});
};
WandImagePool.addImageFromFile = async function(file, opts = {}) {
if (!opts.motifId && !WandPlan.allow('images')) return null;
if (!file || !file.type || !file.type.startsWith('image/')) {
if (opts.onError) opts.onError(WandWords.or('Diese Datei geht nicht. Nimm JPG oder PNG.', 'Datei ist kein Bild.'));
return null;
}
if (file.size > MAX_FILE_BYTES) {
if (opts.onWarn) opts.onWarn(WandWords.or(`„${file.name}“ ist gross. Das Speichern kann dauern.`, `„${file.name}“ ist sehr gross (${(file.size/1024/1024).toFixed(1)} MB). Speichern kann lange dauern.`));
}
if (!window.WandLocalImages) {
if (opts.onError) opts.onError(WandWords.or('Dieser Browser kann keine Bilder speichern. Versuch es mit einem anderen.', 'Lokale Bildverwaltung nicht verfügbar.'));
return null;
}
WandImagePool.ensureState();
const plan = WandProjects._opened;
let meta, thumbInfo;
try {
thumbInfo = await WandImagePool.createImageThumbnail(file, POOL_THUMB_MAX_PX);
const projectId = (state.project && state.project.currentProjectId) || '_unsaved';
meta = await WandLocalImages.saveImageFile(projectId, file);
} catch (e) {
console.warn('[WandImagePool] addImageFromFile failed:', e);
if (opts.onError) { if (thumbInfo) opts.onError(WandImagePool.notStoredText(1).trim(), true); else opts.onError(e.message || WandWords.or('Dieses Bild öffnet der Browser nicht. JPG oder PNG gehen meist.', 'Bild konnte nicht gelesen werden.')); }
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
await WandLocalImages.getImageObjectUrl(meta.id).catch(e => console.warn('[WandImagePool]', e));
return WandProjects._opened === plan ? asset : null;
};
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
WandImagePool.openFilePicker = function() {
if (!WandPlan.allow('images')) return;
const input = WandImagePool._ensureFileInput();
try { input.value = ''; } catch (_) { /* some browsers ignore */ }
if (typeof input.showPicker === 'function') {
try { input.showPicker(); return; }
catch (_) { /* fall through to click() */ }
}
try { input.click(); } catch (_) { /* swallow — picker just won't open */ }
};
WandImagePool.unreadText = n => !n ? '' : WandWords.or(n === 1 ? ' Eine Datei liess sich nicht öffnen.' : ` ${n} Dateien liessen sich nicht öffnen.`, n === 1 ? ' Eine Datei konnte nicht gelesen werden.' : ` ${n} Dateien konnten nicht gelesen werden.`);
WandImagePool.notStoredText = n => !n ? '' : WandWords.or(n === 1 ? ' Ein Bild fehlt.' : ` ${n} Bilder fehlen.`, n === 1 ? ' Ein Bild konnte nicht gespeichert werden.' : ` ${n} Bilder konnten nicht gespeichert werden.`) + ` ${WandLocalImages.STORE_FULL}`;
const _reads = new Set();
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
onError: (m, full) => { if (full) notStored++; else unread++; },      // no room: told once, below
onWarn:  (m) => WandImagePool._toast(m),
});
if (WandProjects._opened !== plan) {                     // the rest was meant for the project before
WandImagePool.failToast(WandWords.or('Projekt gewechselt. Prüf, ob Bilder fehlen.', 'Das Einlesen der Bilder wurde abgebrochen, weil inzwischen ein anderes Projekt geöffnet wurde.'));
return { added: assets.length, errors: unread + notStored };
}
if (asset) assets.push(asset);
} done = true; } finally {
const own = state.history.lastIndexOf(read.step), alone = own < 0 || own > state.historyIndex;
if (!(hang && done && alone)) WandImagePool.readStep();
_reads.delete(read);
if (window.WandAutosave) WandAutosave.hold(-1);
}
const here = assets.filter(a => WandImagePool.getAsset(a.id));      // taken away again meanwhile ("Rückgängig", deleted): not hung, not counted
added = here.length;
const errors = unread + notStored, failed = WandImagePool.unreadText(unread) + WandImagePool.notStoredText(notStored);
if (hang && added) {
if (window.WandHome && WandHome._sheet === 'pictures') WandHome.tool(null);
WandHang.hang(here, { failed }); return { added, errors };
}
if (added) {
const home = !!window.WandHome && WandHome.on();          // there what failed stands on its own, until it is closed
WandImagePool._toast((added === 1 ? 'Bild hinzugefügt.' : `${added} Bilder hinzugefügt.`) + (home ? '' : failed));
if (home) WandImagePool.failToast(failed, { after: true });
} else if (notStored) {
WandImagePool.failToast(failed);
} else if (errors) {
WandImagePool.failToast(WandWords.or('Nichts geöffnet. JPG oder PNG gehen meist.', 'Keine gültigen Bilder gefunden.'));
}
WandImagePool.renderStrip();
return { added, errors };
};
WandImagePool.uploadFiles = function(fileList) {
return WandImagePool.handleImageFiles(fileList);
};
WandImagePool.bindDesktopFileDrop = function(root) {
if (!root || root._wandFileDropBound) return;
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
