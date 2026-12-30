'use strict';
(function() {
const DB_NAME    = 'wandkomposition-local';
const DB_VERSION = 1;
const STORE_NAME = 'images';
let _db = null;                        // IDBDatabase instance
const _objectUrls = new Map();         // imageId → objectURL (for revocation)
const _asked = new Map();              // imageId → the request that is running for its object URL
const _types = new Map();              // objectURL → type of the file (wall-photo.js)
const _heads = new Map();              // objectURL → the first part of the file, where its colour profile is (a reference, nothing is read)
function initImageStore() {
if (_db) return Promise.resolve(_db);
return new Promise((resolve, reject) => {
if (!window.indexedDB) {
console.warn('[WandLocalImages] IndexedDB not available. Falling back to legacy mode.');
reject(new Error('IndexedDB not available'));
return;
}
const req = indexedDB.open(DB_NAME, DB_VERSION);
req.onupgradeneeded = (e) => {
const db = e.target.result;
if (!db.objectStoreNames.contains(STORE_NAME)) {
const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
store.createIndex('projectId', 'projectId', { unique: false });
}
};
req.onsuccess = (e) => {
_db = e.target.result;
_db.onclose = () => { _db = null; };
resolve(_db);
};
req.onerror = (e) => {
console.error('[WandLocalImages] Failed to open IndexedDB:', e.target.error);
reject(e.target.error);
};
});
}
function _ensureDb() {
if (_db) return Promise.resolve(_db);
return initImageStore();
}
const STORE_FULL = 'Der Speicher ist voll oder gesperrt.';
function _write(db, requests) {
return new Promise((resolve, reject) => {
const tx = db.transaction(STORE_NAME, 'readwrite');
tx.oncomplete = () => resolve();
tx.onerror = (e) => reject(e.target.error || tx.error);      // a request failed; the abort that follows changes nothing any more
tx.onabort = () => reject(tx.error || new DOMException('Transaction aborted', 'AbortError'));
try { requests(tx.objectStore(STORE_NAME)); }
catch (e) { reject(e); tx.abort(); }                         // what was asked for before it is not written either
});
}
function _generateImageId() {
return 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}
async function saveImageFile(projectId, file) {
const db = await _ensureDb();
const id = _generateImageId();
const now = new Date().toISOString();
let widthPx = null, heightPx = null;
try {
const dims = await _getImageDimensions(file);
widthPx = dims.width;
heightPx = dims.height;
} catch (e) { /* dimensions optional */ }
const record = {
id,
projectId:  projectId || '',
fileName:   file.name || 'unknown',
mimeType:   file.type || 'image/png',
sizeBytes:  file.size || 0,
widthPx,
heightPx,
blob:       file,               // File extends Blob
createdAt:  now,
updatedAt:  now,
};
await _write(db, store => store.put(record));
const { blob, ...meta } = record;
return meta;
}
async function saveImageBlob(projectId, blob, opts = {}) {
const db = await _ensureDb();
const id = _generateImageId();
const now = new Date().toISOString();
const record = {
id,
projectId:  projectId || '',
fileName:   opts.fileName || 'migrated.png',
mimeType:   opts.mimeType || blob.type || 'image/png',
sizeBytes:  blob.size || 0,
widthPx:    opts.widthPx || null,
heightPx:   opts.heightPx || null,
blob,
createdAt:  now,
updatedAt:  now,
};
await _write(db, store => store.put(record));
const { blob: _, ...meta } = record;
return meta;
}
async function getImageRecord(imageId) {
if (!imageId) return null;
const db = await _ensureDb();
return new Promise((resolve, reject) => {
const tx = db.transaction(STORE_NAME, 'readonly');
const store = tx.objectStore(STORE_NAME);
const req = store.get(imageId);
req.onsuccess = () => resolve(req.result || null);
req.onerror = (e) => reject(e.target.error);
});
}
async function getImageBlob(imageId) {
const rec = await getImageRecord(imageId);
return rec ? rec.blob : null;
}
function getImageObjectUrl(imageId) {
if (!imageId) return Promise.resolve(null);
if (_objectUrls.has(imageId)) return Promise.resolve(_objectUrls.get(imageId));      // still valid
if (_asked.has(imageId)) return _asked.get(imageId);
const mine = getImageBlob(imageId).then(blob => {
if (_asked.get(imageId) !== mine) return getCachedObjectUrl(imageId) || _asked.get(imageId) || null;      // let go while it was read: no URL that nobody would revoke
_asked.delete(imageId);
if (!blob) return null;
const url = URL.createObjectURL(blob);
_objectUrls.set(imageId, url);
_types.set(url, blob.type);
_heads.set(url, blob.slice(0, 262144));
return url;
}, e => { if (_asked.get(imageId) === mine) _asked.delete(imageId); throw e; });
_asked.set(imageId, mine);
return mine;
}
function _revoke(url) {
URL.revokeObjectURL(url);
_types.delete(url);
_heads.delete(url);
if (window.WandWallPhoto) WandWallPhoto.forget(url);
}
function revokeImageObjectUrl(imageId) {
_asked.delete(imageId);
if (_objectUrls.has(imageId)) {
_revoke(_objectUrls.get(imageId));
_objectUrls.delete(imageId);
}
}
function revokeAllObjectUrls() {
for (const [id, url] of _objectUrls) {
_revoke(url);
}
_objectUrls.clear();
_asked.clear();
}
async function deleteImage(imageId) {
if (!imageId) return;
revokeImageObjectUrl(imageId);
const db = await _ensureDb();
return _write(db, store => store.delete(imageId));
}
async function listImagesForProject(projectId) {
const db = await _ensureDb();
return new Promise((resolve, reject) => {
const tx = db.transaction(STORE_NAME, 'readonly');
const store = tx.objectStore(STORE_NAME);
const index = store.index('projectId');
const req = index.getAll(projectId);
req.onsuccess = () => {
const results = (req.result || []).map(r => {
const { blob, ...meta } = r;
meta.sizeBytes = blob ? blob.size : r.sizeBytes;
return meta;
});
resolve(results);
};
req.onerror = (e) => reject(e.target.error);
});
}
async function listAllImages() {
const db = await _ensureDb();
return new Promise((resolve, reject) => {
const tx = db.transaction(STORE_NAME, 'readonly');
const store = tx.objectStore(STORE_NAME);
const req = store.getAll();
req.onsuccess = () => {
const results = (req.result || []).map(r => {
const { blob, ...meta } = r;
meta.sizeBytes = blob ? blob.size : r.sizeBytes;
return meta;
});
resolve(results);
};
req.onerror = (e) => reject(e.target.error);
});
}
async function estimateStorageUsage() {
if (navigator.storage && navigator.storage.estimate) {
try {
const est = await navigator.storage.estimate();
return {
usageBytes:     est.usage || 0,
quotaBytes:     est.quota || 0,
usageFormatted: _formatBytes(est.usage || 0),
quotaFormatted: _formatBytes(est.quota || 0),
};
} catch (e) {
console.warn('[WandLocalImages] storage.estimate() failed:', e);
}
}
return null;
}
function dataUrlToBlob(dataUrl) {
const parts = dataUrl.split(',');
const mime  = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
const b64   = parts[1];
const bytes = atob(b64);
const arr   = new Uint8Array(bytes.length);
for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
return new Blob([arr], { type: mime });
}
async function migrateFrameImage(frame, projectId, notStored) {
if (!frame.imageDataUrl || frame.imageId) return false;
let blob = null;
try {
blob = dataUrlToBlob(frame.imageDataUrl);
const thumb = await _generateThumbnail(frame.imageDataUrl, 120);
const meta = await saveImageBlob(projectId, blob, {
fileName: (frame.name || 'image') + '.png',
mimeType: blob.type,
});
frame.thumbnailDataUrl = thumb;
frame.imageId          = meta.id;
frame.imageDataUrl     = null; // Remove the heavy base64 data
return true;
} catch (e) {
console.error('[WandLocalImages] Migration failed for frame:', frame.id, e);
if (blob && notStored) notStored();
return false;
}
}
function _nameFileEverywhere(moved, old) {
let any = false;
const inFrames = (s, thumb = moved.thumbnailDataUrl) => {
let hit = false;
for (const f of WandWalls.allFrames(s)) {
if (!f || f.imageDataUrl !== old || f.imageId) continue;
f.thumbnailDataUrl = thumb;
f.imageId          = moved.imageId;
delete f.imageDataUrl;                                 // no such key beside an imageId, as in every step (app.js getSnapshot)
hit = any = true;
}
return hit;
};
const text = JSON.stringify(old);
const inStep = step => {
if (!step.includes(text)) return step;                 // most steps: not worth parsing
const d = JSON.parse(step);
return inFrames({ frames: d.frames }, WandThumbs.note(moved).thumbnailDataUrl) ? JSON.stringify(d) : step;
};
inFrames(state);
state.history = (state.history || []).map(inStep);
if (window.mapVariantHistorySteps) mapVariantHistorySteps(inStep);
if (window.WandUndo) WandUndo.map(inStep, walls => inFrames({ walls }));
return any;
}
async function migrateAllFrameImages(projectId, notStored) {
if (!window.state || !state.frames) return 0;
const todo = WandWalls.allFrames(state).filter(f => f && f.imageDataUrl && !f.imageId).map(f => ({ id: f.id, name: f.name, imageDataUrl: f.imageDataUrl }));
const tried = new Set();                                 // two frames with one picture share its file
let count = 0;
for (const pic of todo) {
const old = pic.imageDataUrl;
if (tried.has(old)) continue;
tried.add(old);
const ok = await migrateFrameImage(pic, projectId, notStored);
if (!state.project || state.project.currentProjectId !== projectId) break;      // another project is open: this one migrates the next time
if (ok && _nameFileEverywhere(pic, old)) count++;
}
return count;
}
async function exportProjectBackup(project) {
const projectId = project.id || '';
const images = [];
const imageIds = new Set();
for (const ref of _backupImageRefs(project)) imageIds.add(ref.imageId);
for (const imageId of imageIds) {
const rec = await getImageRecord(imageId);
if (rec && rec.blob) {
const b64 = await _blobToBase64(rec.blob);
images.push({
id:        rec.id,
projectId: rec.projectId,
fileName:  rec.fileName,
mimeType:  rec.mimeType,
sizeBytes: rec.sizeBytes,
widthPx:   rec.widthPx,
heightPx:  rec.heightPx,
dataUrl:   b64,
createdAt: rec.createdAt,
updatedAt: rec.updatedAt,
});
}
}
return {
_format:    'wandkomposition-backup',
_version:   1,
project,
images,
exportedAt: new Date().toISOString(),
};
}
async function importProjectBackup(backup, stored = []) {
if (!backup || backup._format !== 'wandkomposition-backup') {
throw new Error('Das ist keine Sicherung dieser App.');
}
const idMap = new Map(), records = [];      // id in the file → id here
for (const img of (Array.isArray(backup.images) ? backup.images : [])) {
if (!img || !img.id || idMap.has(img.id) || !WandProjects.isImageDataUrl(img.dataUrl)) continue;      // a picture, nothing else
const blob = dataUrlToBlob(img.dataUrl);
const newId = _generateImageId();
records.push({
id:        newId,
projectId: backup.project?.id || '',
fileName:  img.fileName || 'imported.png',
mimeType:  blob.type || 'image/png',
sizeBytes: blob.size,
widthPx:   img.widthPx || null,
heightPx:  img.heightPx || null,
blob,
createdAt: img.createdAt || new Date().toISOString(),
updatedAt: new Date().toISOString(),
});
idMap.set(img.id, newId);
}
if (records.length) {
try {
await _write(await _ensureDb(), store => { for (const r of records) store.add(r); });      // add, not put: never over another one
} catch (e) {
throw new Error(STORE_FULL, { cause: e });
}
stored.push(...idMap.values());
}
const project = backup.project;
for (const ref of _backupImageRefs(project)) {
if (idMap.has(ref.imageId)) ref.imageId = idMap.get(ref.imageId);
}
return project;
}
function _backupImageRefs(project) {
const refs = [];
(function walk(o) {
if (!o || typeof o !== 'object') return;
if (typeof o.imageId === 'string' && o.imageId) refs.push(o);
for (const v of Object.values(o)) walk(v);
})(project && project.state);
return refs;
}
function _getImageDimensions(fileOrBlob) {
return new Promise((resolve, reject) => {
const url = URL.createObjectURL(fileOrBlob);
const img = new Image();
img.onload = () => {
resolve({ width: img.naturalWidth, height: img.naturalHeight });
URL.revokeObjectURL(url);
};
img.onerror = () => {
URL.revokeObjectURL(url);
reject(new Error('Could not read image dimensions'));
};
img.src = url;
});
}
function _generateThumbnail(dataUrl, maxDim = 120) {
return new Promise((resolve) => {
const img = new Image();
img.onload = () => {
const canvas = document.createElement('canvas');
let w = img.naturalWidth, h = img.naturalHeight;
if (w > h) {
if (w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
} else {
if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
}
canvas.width = w;
canvas.height = h;
canvas.getContext('2d').drawImage(img, 0, 0, w, h);
resolve(canvas.toDataURL('image/jpeg', 0.6));
};
img.onerror = () => resolve(null);
img.src = dataUrl;
});
}
function generateThumbnailFromBlob(blob, maxDim = 120) {
return new Promise((resolve) => {
const url = URL.createObjectURL(blob);
const img = new Image();
img.onload = () => {
const canvas = document.createElement('canvas');
let w = img.naturalWidth, h = img.naturalHeight;
if (w > h) {
if (w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
} else {
if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
}
canvas.width = w;
canvas.height = h;
canvas.getContext('2d').drawImage(img, 0, 0, w, h);
URL.revokeObjectURL(url);
resolve(canvas.toDataURL('image/jpeg', 0.6));
};
img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
img.src = url;
});
}
function _blobToBase64(blob) {
return new Promise((resolve, reject) => {
const reader = new FileReader();
reader.onload = () => resolve(reader.result);
reader.onerror = reject;
reader.readAsDataURL(blob);
});
}
function _formatBytes(bytes) {
if (bytes === 0) return '0 B';
const k = 1024;
const sizes = ['B', 'KB', 'MB', 'GB'];
const i = Math.floor(Math.log(bytes) / Math.log(k));
return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
function getCachedObjectUrl(imageId) {
if (!imageId) return null;
return _objectUrls.get(imageId) || null;
}
function typeOf(url) {
return _types.get(url) || '';
}
async function isWide(url) {
const head = _heads.get(url);
if (!head) return false;
const text = new TextDecoder('latin1').decode(await head.arrayBuffer()), word = w => new RegExp([...w].join('\\0?'));      // a name in a profile has two bytes per letter
return word('Display P3').test(text) || (/ICC_PROFILE\0|iCCP|cICP|ICCP|colr/.test(text) && !word('sRGB').test(text));
}
async function isSolid(url) {
const head = _heads.get(url), type = typeOf(url);
if (!head) return false;
if (/^image\/(jpeg|heic|heif)$/.test(type)) return true;
const b = new Uint8Array(await head.arrayBuffer()), v = new DataView(b.buffer), word = at => String.fromCharCode(...b.subarray(at, at + 4));
if (b.length < 32) return false;
if (type === 'image/webp') {                             // plain VP8 has no transparency, the two others say so in one bit
const kind = word(12);
return word(8) === 'WEBP' && (kind === 'VP8 ' || (kind === 'VP8X' && !(b[20] & 16)) || (kind === 'VP8L' && !(b[24] & 16)));
}
if (type === 'image/png') {
if (word(12) !== 'IHDR' || b[25] & 4) return false;
for (let at = 8; at + 8 <= b.length; at += v.getUint32(at) + 12) { const kind = word(at + 4); if (kind === 'IDAT') return true; if (kind === 'tRNS') return false; }
return false;                                          // the picture itself begins farther on: not known
}
if (type === 'image/avif') {                             // transparency is a second picture, named in the list of its parts
for (let at = 0; at + 8 <= b.length; at += v.getUint32(at)) {
const size = v.getUint32(at);
if (size < 8) return false;
if (word(at + 4) === 'meta') return at + size <= b.length && !new TextDecoder('latin1').decode(b.subarray(at, at + size)).includes('auxC');
}
}
return false;
}
async function preloadProjectImages(frames) {
const imageIds = new Set();
for (const f of (frames || [])) {
if (f.imageId && !_objectUrls.has(f.imageId)) {
imageIds.add(f.imageId);
}
}
let count = 0;
for (const id of imageIds) {
const url = await getImageObjectUrl(id);
if (url) count++;
}
return count;
}
window.WandLocalImages = {
STORE_FULL,
initImageStore,
saveImageFile,
saveImageBlob,
getImageRecord,
getImageBlob,
getImageObjectUrl,
getCachedObjectUrl,
typeOf,
isWide,
isSolid,
revokeImageObjectUrl,
revokeAllObjectUrls,
preloadProjectImages,
deleteImage,
listImagesForProject,
listAllImages,
estimateStorageUsage,
dataUrlToBlob,
migrateFrameImage,
migrateAllFrameImages,
generateThumbnailFromBlob,
exportProjectBackup,
importProjectBackup,
};
})();
