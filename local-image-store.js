// ---------------------------------------------------------------------------
// LOCAL IMAGE STORE — IndexedDB-backed image storage for Wandkomposition
// ---------------------------------------------------------------------------
// Local-first: images never leave the device. They are stored in the
// browser's IndexedDB, separate from the project JSON in localStorage.
//
// This module provides:
//   - IndexedDB open/create
//   - Save/load/delete image blobs
//   - Object URL management (create + revoke to avoid leaks)
//   - Migration helper for legacy base64 imageDataUrl
//   - Storage quota estimation
//   - Cleanup of unreferenced images
// ---------------------------------------------------------------------------

'use strict';

(function() {

const DB_NAME    = 'wandkomposition-local';
const DB_VERSION = 1;
const STORE_NAME = 'images';

let _db = null;                        // IDBDatabase instance
const _objectUrls = new Map();         // imageId → objectURL (for revocation)

// -------------------------------------------------------------------------
// INIT
// -------------------------------------------------------------------------

/**
 * Open (or create) the IndexedDB database.
 * Returns a Promise that resolves when the DB is ready.
 */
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
      // Handle unexpected close (e.g. browser cleanup)
      _db.onclose = () => { _db = null; };
      resolve(_db);
    };

    req.onerror = (e) => {
      console.error('[WandLocalImages] Failed to open IndexedDB:', e.target.error);
      reject(e.target.error);
    };
  });
}

/**
 * Internal helper — ensures DB is open before any operation.
 */
function _ensureDb() {
  if (_db) return Promise.resolve(_db);
  return initImageStore();
}

// -------------------------------------------------------------------------
// SAVE
// -------------------------------------------------------------------------

/**
 * Generate a unique image ID.
 */
function _generateImageId() {
  return 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

/**
 * Save a File (from <input type="file">) into IndexedDB.
 * @param {string} projectId
 * @param {File} file
 * @returns {Promise<Object>} image record metadata (without blob)
 */
async function saveImageFile(projectId, file) {
  const db = await _ensureDb();

  const id = _generateImageId();
  const now = new Date().toISOString();

  // Read image dimensions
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

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => {
      const { blob, ...meta } = record;
      resolve(meta);
    };
    req.onerror = (e) => {
      console.error('[WandLocalImages] saveImageFile error:', e.target.error);
      reject(e.target.error);
    };
  });
}

/**
 * Save a raw Blob into IndexedDB (e.g. from migration of base64).
 * @param {string} projectId
 * @param {Blob} blob
 * @param {Object} opts  { fileName, mimeType, widthPx, heightPx }
 * @returns {Promise<Object>} image record metadata
 */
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

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => {
      const { blob: _, ...meta } = record;
      resolve(meta);
    };
    req.onerror = (e) => {
      console.error('[WandLocalImages] saveImageBlob error:', e.target.error);
      reject(e.target.error);
    };
  });
}

// -------------------------------------------------------------------------
// READ
// -------------------------------------------------------------------------

/**
 * Get the full image record (with Blob) from IndexedDB.
 * @param {string} imageId
 * @returns {Promise<Object|null>}
 */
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

/**
 * Get just the Blob for an image.
 * @param {string} imageId
 * @returns {Promise<Blob|null>}
 */
async function getImageBlob(imageId) {
  const rec = await getImageRecord(imageId);
  return rec ? rec.blob : null;
}

/**
 * Get (or create) a stable Object URL for an image.
 * Object URLs are cached and reused until explicitly revoked or the
 * image is deleted.
 * @param {string} imageId
 * @returns {Promise<string|null>}
 */
async function getImageObjectUrl(imageId) {
  if (!imageId) return null;

  // Return cached URL if still valid
  if (_objectUrls.has(imageId)) return _objectUrls.get(imageId);

  const blob = await getImageBlob(imageId);
  if (!blob) return null;

  const url = URL.createObjectURL(blob);
  _objectUrls.set(imageId, url);
  return url;
}

/**
 * Revoke the Object URL for an image (frees browser memory).
 * @param {string} imageId
 */
function revokeImageObjectUrl(imageId) {
  if (_objectUrls.has(imageId)) {
    URL.revokeObjectURL(_objectUrls.get(imageId));
    _objectUrls.delete(imageId);
  }
}

/**
 * Revoke ALL cached Object URLs.
 */
function revokeAllObjectUrls() {
  for (const [id, url] of _objectUrls) {
    URL.revokeObjectURL(url);
  }
  _objectUrls.clear();
}

// -------------------------------------------------------------------------
// DELETE
// -------------------------------------------------------------------------

/**
 * Delete a single image from IndexedDB.
 * @param {string} imageId
 * @returns {Promise<void>}
 */
async function deleteImage(imageId) {
  if (!imageId) return;
  revokeImageObjectUrl(imageId);

  const db = await _ensureDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(imageId);
    req.onsuccess = () => resolve();
    req.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Delete ALL images associated with a specific project.
 * @param {string} projectId
 * @returns {Promise<number>} count of deleted images
 */
async function deleteImagesForProject(projectId) {
  const images = await listImagesForProject(projectId);
  let count = 0;
  for (const img of images) {
    await deleteImage(img.id);
    count++;
  }
  return count;
}

// -------------------------------------------------------------------------
// LIST / QUERY
// -------------------------------------------------------------------------

/**
 * List all image metadata for a given project (without blobs).
 * @param {string} projectId
 * @returns {Promise<Array<Object>>}
 */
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

/**
 * List ALL images in the store (across all projects), metadata only.
 * @returns {Promise<Array<Object>>}
 */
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

// -------------------------------------------------------------------------
// CLEANUP
// -------------------------------------------------------------------------

/**
 * Remove images for a project that are no longer referenced by any frame.
 * @param {string} projectId
 * @param {Array<string>} usedImageIds – IDs still referenced by frames
 * @returns {Promise<number>} count of removed images
 */
async function cleanupUnusedImages(projectId, usedImageIds) {
  const usedSet = new Set(usedImageIds || []);
  const all = await listImagesForProject(projectId);
  let removed = 0;

  for (const img of all) {
    if (!usedSet.has(img.id)) {
      await deleteImage(img.id);
      removed++;
    }
  }
  return removed;
}

// -------------------------------------------------------------------------
// STORAGE QUOTA
// -------------------------------------------------------------------------

/**
 * Estimate storage usage using the Storage API.
 * @returns {Promise<{usageBytes: number, quotaBytes: number, usageFormatted: string, quotaFormatted: string}|null>}
 */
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

// -------------------------------------------------------------------------
// MIGRATION — Legacy base64 imageDataUrl → IndexedDB
// -------------------------------------------------------------------------

/**
 * Convert a data:image/...;base64,... string to a Blob.
 * @param {string} dataUrl
 * @returns {Blob}
 */
function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mime  = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
  const b64   = parts[1];
  const bytes = atob(b64);
  const arr   = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

/**
 * Migrate a single frame's imageDataUrl to IndexedDB.
 * Sets frame.imageId and clears frame.imageDataUrl.
 * Generates a small thumbnail for lightweight previews.
 *
 * @param {Object} frame    – the frame object (mutated in place)
 * @param {string} projectId
 * @returns {Promise<boolean>} true if migration happened
 */
async function migrateFrameImage(frame, projectId) {
  if (!frame.imageDataUrl || frame.imageId) return false;

  try {
    const blob = dataUrlToBlob(frame.imageDataUrl);
    const meta = await saveImageBlob(projectId, blob, {
      fileName: (frame.name || 'image') + '.png',
      mimeType: blob.type,
    });

    // Generate a small thumbnail for project JSON (keeps previews fast)
    frame.thumbnailDataUrl = await _generateThumbnail(frame.imageDataUrl, 120);
    frame.imageId          = meta.id;
    frame.imageDataUrl     = null; // Remove the heavy base64 data

    return true;
  } catch (e) {
    console.error('[WandLocalImages] Migration failed for frame:', frame.id, e);
    // Keep imageDataUrl as fallback — don't break the project
    return false;
  }
}

/**
 * Migrate ALL frames in the current state that have legacy imageDataUrl.
 * @param {string} projectId
 * @returns {Promise<number>} count of migrated frames
 */
async function migrateAllFrameImages(projectId) {
  if (!window.state || !state.frames) return 0;

  let count = 0;
  for (const frame of state.frames) {
    if (frame.imageDataUrl && !frame.imageId) {
      const ok = await migrateFrameImage(frame, projectId);
      if (ok) count++;
    }
  }
  return count;
}

// -------------------------------------------------------------------------
// BACKUP EXPORT / IMPORT
// -------------------------------------------------------------------------

/**
 * Export a full project backup: project JSON + all image blobs encoded as base64.
 * Returns a JSON-serializable object.
 * @param {Object} project – the project object from serializeCurrentProject()
 * @returns {Promise<Object>}
 */
async function exportProjectBackup(project) {
  const projectId = project.id || '';
  const images = [];

  // Gather every image the project refers to: frames on the wall, frames of
  // inactive layout variants and the Bildpool.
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

/**
 * Import a project backup: restore images into IndexedDB, return project data.
 * @param {Object} backup – the backup object from exportProjectBackup()
 * @returns {Promise<Object>} the project data (ready for restoreProjectToState)
 */
async function importProjectBackup(backup) {
  if (!backup || backup._format !== 'wandkomposition-backup') {
    throw new Error('Ungültiges Backup-Format.');
  }

  const db = await _ensureDb();

  // Restore images
  const idMap = {}; // old imageId → new imageId (in case of conflicts)
  for (const img of (backup.images || [])) {
    if (!img.dataUrl) continue;

    const blob = dataUrlToBlob(img.dataUrl);
    // Use the original ID if possible, generate new if conflict
    const newId = img.id || _generateImageId();
    idMap[img.id] = newId;

    const record = {
      id:        newId,
      projectId: backup.project?.id || '',
      fileName:  img.fileName || 'imported.png',
      mimeType:  img.mimeType || blob.type || 'image/png',
      sizeBytes: blob.size,
      widthPx:   img.widthPx || null,
      heightPx:  img.heightPx || null,
      blob,
      createdAt: img.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record).onsuccess = resolve;
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  // Update imageId references if IDs changed
  const project = backup.project;
  for (const ref of _backupImageRefs(project)) {
    if (idMap[ref.imageId]) ref.imageId = idMap[ref.imageId];
  }

  return project;
}

/** Objects in a project that carry an `imageId` (frames of every wall and variant, pool assets). */
function _backupImageRefs(project) {
  const d = project && project.state;
  if (!d) return [];
  const refs = [...(Array.isArray(d.frames) ? d.frames : [])];
  for (const v of (Array.isArray(d.variants) ? d.variants : [])) {
    if (v && v.layout && Array.isArray(v.layout.frames)) refs.push(...v.layout.frames);
  }
  // Closed walls (walls.js): their frames and the frames of their variants.
  for (const w of (Array.isArray(d.walls) ? d.walls : [])) {
    const wd = w && w.data;
    if (!wd || typeof wd !== 'object') continue;
    if (Array.isArray(wd.frames)) refs.push(...wd.frames);
    for (const v of (Array.isArray(wd.variants) ? wd.variants : [])) {
      if (v && v.layout && Array.isArray(v.layout.frames)) refs.push(...v.layout.frames);
    }
  }
  refs.push(...(Array.isArray(d.imageAssets) ? d.imageAssets : []));
  return refs.filter(r => r && typeof r.imageId === 'string' && r.imageId);
}

// -------------------------------------------------------------------------
// HELPERS
// -------------------------------------------------------------------------

/**
 * Get image dimensions from a File/Blob.
 */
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

/**
 * Generate a small thumbnail data URL from a full data URL.
 * @param {string} dataUrl  – full-size image data URL
 * @param {number} maxDim   – max width or height in pixels
 * @returns {Promise<string>} small data URL (JPEG)
 */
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

/**
 * Generate a thumbnail from a Blob.
 * @param {Blob} blob
 * @param {number} maxDim
 * @returns {Promise<string|null>}
 */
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

/**
 * Convert a Blob to a base64 data URL string.
 */
function _blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Format bytes into a human-readable string.
 */
function _formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// -------------------------------------------------------------------------
// SYNCHRONOUS CACHE ACCESS (for render loop)
// -------------------------------------------------------------------------

/**
 * Synchronous — returns the cached Object URL for an image, or null.
 * Does NOT trigger IndexedDB reads. Use getImageObjectUrl() to populate the cache first.
 * This is safe to call inside the synchronous render() loop.
 */
function getCachedObjectUrl(imageId) {
  if (!imageId) return null;
  return _objectUrls.get(imageId) || null;
}

/**
 * Preload Object URLs for all frames that have imageId.
 * Call this after loading a project so that the render loop can find URLs synchronously.
 * @param {Array<Object>} frames — array of frame objects
 * @returns {Promise<number>} count of URLs loaded
 */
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

// -------------------------------------------------------------------------
// PUBLIC API
// -------------------------------------------------------------------------

window.WandLocalImages = {
  // Init
  initImageStore,

  // Save
  saveImageFile,
  saveImageBlob,

  // Read
  getImageRecord,
  getImageBlob,
  getImageObjectUrl,
  getCachedObjectUrl,
  revokeImageObjectUrl,
  revokeAllObjectUrls,
  preloadProjectImages,

  // Delete
  deleteImage,
  deleteImagesForProject,

  // List / Query
  listImagesForProject,
  listAllImages,

  // Cleanup
  cleanupUnusedImages,

  // Storage
  estimateStorageUsage,

  // Migration
  dataUrlToBlob,
  migrateFrameImage,
  migrateAllFrameImages,
  generateThumbnailFromBlob,

  // Backup
  exportProjectBackup,
  importProjectBackup,
};

})();
