// ============================================================
// WANDKOMPOSITION – Project Management (localStorage V1)
// ============================================================

window.WandProjects = window.WandProjects || {};

// ---------------------------------------------------------------------------
// CONSTANTS
// ---------------------------------------------------------------------------

// Resolve through WandConstants.LS_KEYS when available; the literals remain
// as a fallback so this file still works if app-constants.js failed to load.
// The resolved strings are byte-for-byte identical either way — no rename.
const _LSK = (window.WandConstants && WandConstants.LS_KEYS) || {};
const _PK = {
  INDEX:   _LSK.PROJECT_INDEX   || 'wandkomposition.projects.index',
  PREFIX:  _LSK.PROJECT_PREFIX  || 'wandkomposition.project.',
  LAST:    _LSK.LAST_PROJECT_ID || 'wandkomposition.lastProjectId',
  AUTO:    _LSK.AUTOSAVE        || 'wandkomposition.autosave',
};

const APP_VERSION = '1.0';
const DATA_VERSION = 1;   // legacy envelope field, still written for old readers

// Project schema version. Every saved project carries `schemaVersion`;
// projects without it are version 1. Bump this together with a new entry
// in SCHEMA_MIGRATIONS below — never change the data shape without one.
const SCHEMA_VERSION = 27;
WandProjects.SCHEMA_VERSION = SCHEMA_VERSION;

// ---------------------------------------------------------------------------
// STATE
// ---------------------------------------------------------------------------

WandProjects.ensureProjectState = function() {
  if (!window.state) return;
  if (!state.project) {
    state.project = {
      currentProjectId: null,
      currentProjectName: 'Unbenanntes Projekt',
      isDirty: false,
      lastSavedAt: null,
    };
  }
};

// ---------------------------------------------------------------------------
// STORAGE – Low Level
// ---------------------------------------------------------------------------

WandProjects.getProjectIndex = function() {
  try {
    const raw = localStorage.getItem(_PK.INDEX);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch(e) {
    console.error('Projektindex lesen fehlgeschlagen:', e);
    return [];
  }
};

WandProjects.saveProjectIndex = function(index) {
  try {
    localStorage.setItem(_PK.INDEX, JSON.stringify(index));
  } catch(e) {
    WandProjects._handleStorageError(e);
  }
};

WandProjects.saveProject = function(project) {
  try {
    localStorage.setItem(_PK.PREFIX + project.id, JSON.stringify(project));
    if (window.state && state.project && state.project.currentProjectId === project.id) WandProjects._stored = { id: project.id, at: String(project.updatedAt || '') };
    WandProjects.updateProjectIndexEntry(project);
  } catch(e) {
    WandProjects._handleStorageError(e);
    throw e; // propagate so callers know it failed
  }
};

/** Counts every plan that replaces the one on screen (opened, new, deleted): what was begun for the one before ends then. */
WandProjects._opened = 0;

/** When the stored project was saved: '' without a date, null when it is not there. */
WandProjects._storedAt = function(projectId) {
  try {
    const raw = localStorage.getItem(_PK.PREFIX + projectId);
    return raw === null ? null : String(JSON.parse(raw).updatedAt || '');
  } catch(e) { return null; }
};

/**
 * Job 39: did another window save ('newer') or delete ('gone') the open project since this one loaded or saved it, or was
 * asked about it (WandProjects._stored; at null: it was gone, and known)? null: no, or never stored from here. Asked only where the app saves by itself.
 */
WandProjects.changedElsewhere = function() {
  const known = WandProjects._stored, id = state.project && state.project.currentProjectId;
  if (!id || !known || known.id !== id || !(window.WandAutosave && WandAutosave.on())) return null;
  const at = WandProjects._storedAt(id);
  return at === known.at ? null : at === null ? 'gone' : 'newer';
};

/**
 * What a project plans, whichever wall and idea is open in it: no moments, no counters, nothing of the real wall (mounting.js).
 * Two windows that show different walls of the same plan give the same text. `d`: a cleaned project state.
 */
WandProjects._planText = function(d) {
  const keys = WandVariants.LAYOUT_KEYS, layout = s => Object.fromEntries(keys.map(k => [k, s[k] || []]));
  const wall = s => ({ wall: s.wall, ideas: (s.variants || []).length ? s.variants.map(v => ({ ...v, layout: v.id === s.activeVariantId ? layout(s) : v.layout })) : layout(s) });
  const plan = {
    types: d.frameTypes, settings: d.projectSettings, pool: d.imageAssets, rooms: d.rooms,
    walls: (d.walls || []).length ? d.walls.map(w => ({ ...w, data: wall(w.id === d.activeWallId ? d : w.data) })) : wall(d),
  };
  return JSON.stringify(plan, (k, v) => (k === 'updatedAt' || k === 'mounting' || v === null ? undefined
    : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v));
};

/**
 * The other window saved the project, but only looked at another wall or idea, or noted something in "Aufhängen" (SF-2):
 * this window keeps its wall, its idea and "Rückgängig", and takes over the notes and the name. Only without changes of its own.
 * @param {boolean} draw  false: somebody types here, the notes show with the next change
 * @returns {boolean} false: the plan itself is another one (or cannot be compared)
 */
WandProjects.sameElsewhere = function(draw) {
  const p = state.project, theirs = WandProjects.loadProject(p.currentProjectId);
  if (!theirs || theirs._newerSchema || !WandProjects.validateProjectData(theirs).valid) return false;
  const mine = WandProjects.migrateProjectData(JSON.parse(JSON.stringify(WandProjects.serializeCurrentProject())));
  for (const q of [theirs, mine]) {
    WandProjects.sanitizeProjectState(q.state);
    for (const w of q.state.walls || []) if (w.data) _wallFields(w.data.wall);
  }
  if (WandProjects._planText(theirs.state) !== WandProjects._planText(mine.state)) return false;
  const notes = (s, id) => { const w = (s.walls || []).find(q => q.id === id); return (((w && w.data) || s).wall.mounting) || null; };
  const ids = WandWalls.list(state).length ? WandWalls.list(state).map(w => w.id) : [null];
  let changed = p.currentProjectName !== theirs.name;
  for (const id of ids) {
    const now = notes(theirs.state, id);
    if (JSON.stringify(now) === JSON.stringify(notes(mine.state, id))) continue;
    const w = WandWalls.list(state).find(q => q.id === id);
    ((w && w.data) || state).wall.mounting = now; changed = true;
  }
  for (const k of Object.keys(theirs.state)) if (/^next[A-Z]\w*Id$/.test(k)) state[k] = Math.max(Number(state[k]) || 1, Number(theirs.state[k]) || 1);      // no number is given twice
  p.currentProjectName = theirs.name;
  p.lastSavedAt = theirs.updatedAt || null;
  WandProjects._stored = { id: p.currentProjectId, at: WandProjects._storedAt(p.currentProjectId) || '' };
  WandProjects.updateProjectHeader();
  if (changed && draw) refreshUI();
  return true;
};

/** Open the wall and the idea `at` in a stored state, as far as it still has them. None: there was only one, it is the first now. */
WandProjects._goTo = function(d, at) {
  const first = list => (list && list[0] ? list[0].id : null), wall = at.wall || first(d.walls);
  if (wall !== (d.activeWallId || null) && !WandWalls.switchTo(d, wall)) return;
  WandVariants.switchTo(d, at.idea || first(d.variants));
};

/** The open project's id while what is stored of it comes from a newer app version, else null (openProject). */
WandProjects._newerId = null;

WandProjects.loadProject = function(projectId) {
  try {
    const raw = localStorage.getItem(_PK.PREFIX + projectId);
    if (!raw) return null;
    const project = JSON.parse(raw);
    return WandProjects.migrateProjectData(project);
  } catch(e) {
    console.error('Projekt laden fehlgeschlagen:', e);
    return null;
  }
};

/**
 * Delete a project AND its pictures. A picture another project still shows (a copy of this one) stays.
 * With a second window open the files wait for the next start (tidyImages): that window may show this project, with
 * photos known only there, and must be able to save it again whole.
 * @returns {Promise<number|null>} pictures removed from the device; null: they wait
 */
WandProjects.deleteProject = function(projectId) {
  let own = null;
  try {
    const raw = localStorage.getItem(_PK.PREFIX + projectId) || '';
    own = new Set(WandProjects._imageIdsIn(raw));
    localStorage.removeItem(_PK.PREFIX + projectId);
    const index = WandProjects.getProjectIndex().filter(p => p.id !== projectId);
    WandProjects.saveProjectIndex(index);
  } catch(e) {
    console.error('Projekt löschen fehlgeschlagen:', e);
    return Promise.resolve(0);
  }
  return WandProjects.openElsewhere().then(other => (other ? (own.size ? null : 0)
    : WandProjects.removeLooseImages(img => img.projectId === projectId || own.has(img.id))));
};

// ---------------------------------------------------------------------------
// PICTURES NOBODY SHOWS ANY MORE
// ---------------------------------------------------------------------------
// Deleted means deleted (docs/PRIVACY_INSIGHT_PLAN.md 2). The picture files lie in IndexedDB, apart from
// the projects; a file goes as soon as no saved project, nothing on screen and no undo step refers to it.

WandProjects._imageIdsIn = text => [...String(text || '').matchAll(/"imageId":"([^"]+)"/g)].map(m => m[1]);

/** Every picture file something still refers to. Throws when the storage cannot be read: then nothing may be deleted. */
WandProjects.imagesInUse = function() {
  const used = new Set(), add = text => { for (const id of WandProjects._imageIdsIn(text)) used.add(id); };
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(_PK.PREFIX)) add(localStorage.getItem(k)); }
  add(JSON.stringify(WandProjects.serializeCurrentProject()));
  for (const step of state.history || []) add(step);
  if (window.variantHistorySteps) for (const step of variantHistorySteps()) add(step);
  return used;
};

/** Delete the files `which` picks among those nothing refers to. @returns {Promise<number>} */
WandProjects.removeLooseImages = async function(which = () => true) {
  if (!window.WandLocalImages) return 0;
  let n = 0;
  try {
    const all = (await WandLocalImages.listAllImages()).filter(which), used = WandProjects.imagesInUse();      // asked last: nothing can slip in between
    for (const img of all) if (!used.has(img.id)) { await WandLocalImages.deleteImage(img.id); n++; }
    return n;
  } catch (err) {
    console.warn('[Bilder] Aufräumen nicht möglich:', err);
    return n;                                                // the rest goes the next time
  }
};

/**
 * Is the app open in another window too? Its unsaved pictures are known only there. Every window holds a
 * shared lock as long as it lives; more than one means yes.
 * @returns {Promise<boolean|null>} null: this browser cannot tell
 */
WandProjects.openElsewhere = async function() {
  try {
    WandProjects._windowLock = WandProjects._windowLock || new Promise((done, fail) => navigator.locks.request('wand-open', { mode: 'shared' }, () => { done(); return new Promise(() => {}); }).catch(fail));
    await WandProjects._windowLock;
    return (await navigator.locks.query()).held.filter(l => l.name === 'wand-open').length > 1;
  } catch (err) {
    WandProjects._blind = true;                                // for the question after deleting (autosave.js)
    return null;
  }
};

/** Once at the start: files left behind (deleted from the pool, uploaded and never saved). Only when no other window is open for sure. */
WandProjects.tidyImages = async function() {
  return await WandProjects.openElsewhere() === false ? WandProjects.removeLooseImages() : 0;
};

WandProjects.getLastProjectId = function() {
  return localStorage.getItem(_PK.LAST) || null;
};

WandProjects.setLastProjectId = function(projectId) {
  if (projectId) {
    localStorage.setItem(_PK.LAST, projectId);
  } else {
    localStorage.removeItem(_PK.LAST);
  }
};

WandProjects.updateProjectIndexEntry = function(project) {
  const index = WandProjects.getProjectIndex();
  const existing = index.findIndex(p => p.id === project.id);
  const entry = {
    id:               project.id,
    name:             project.name,
    createdAt:        project.createdAt,
    updatedAt:        project.updatedAt,
    // Only an image data URL: the value lands in <img src> (imported files).
    thumbnailDataUrl: /^data:image\//.test(project.thumbnailDataUrl || '') ? project.thumbnailDataUrl : null,
    frameCount:       project.state ? project.state.frames.length : 0,
  };
  if (existing >= 0) {
    index[existing] = entry;
  } else {
    index.unshift(entry); // newest first
  }
  WandProjects.saveProjectIndex(index);
};

// ---------------------------------------------------------------------------
// ID GENERATION
// ---------------------------------------------------------------------------

WandProjects._generateId = function() {
  return 'prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
};

// ---------------------------------------------------------------------------
// SERIALIZATION
// ---------------------------------------------------------------------------

WandProjects.sanitizeStateForSave = function() {
  const s = window.state;

  // Deep-clone frames, then strip heavy base64 imageDataUrl when the frame
  // has an imageId (stored in IndexedDB). This keeps localStorage saves small.
  // The small thumbnailDataUrl (~2-5 KB JPEG) is kept for project listing previews.
  const frames = JSON.parse(JSON.stringify(s.frames || []));
  for (const f of frames) {
    if (f.imageId) {
      delete f.imageDataUrl; // stored in IndexedDB, not needed in JSON
    }
  }

  // Image pool: serialise metadata + small thumbnails. Blobs live in IndexedDB.
  const imageAssets = (s.imageAssets || []).map(a => {
    // Defensive copy + drop any oversized fields if they ever leak in.
    return {
      id:               a.id,
      imageId:          a.imageId,
      fileName:         a.fileName,
      displayName:      a.displayName,
      mimeType:         a.mimeType,
      sizeBytes:        a.sizeBytes,
      widthPx:          a.widthPx,
      heightPx:         a.heightPx,
      aspectRatio:      a.aspectRatio,
      thumbnailDataUrl: a.thumbnailDataUrl,
      // Lightroom-style 0..5 rating (Phase 2). Default 0 for projects
      // saved before this field existed.
      rating:           Math.max(0, Math.min(5, Math.round(Number(a.rating)) || 0)),
      createdAt:        a.createdAt,
      updatedAt:        a.updatedAt,
      // Optional: which library motif this is (motifs-ui.js).
      ...(typeof a.motifId === 'string' && a.motifId ? { motifId: a.motifId } : {}),
    };
  });

  const out = {
    wall:             JSON.parse(JSON.stringify(s.wall)),
    frameTypes:       JSON.parse(JSON.stringify(s.frameTypes || [])),
    frames,
    constraints:      JSON.parse(JSON.stringify(s.constraints || [])),
    guides:           JSON.parse(JSON.stringify(s.guides || [])),
    guideLocks:       JSON.parse(JSON.stringify(s.guideLocks || [])),
    decisions:        JSON.parse(JSON.stringify(s.decisions || [])),
    groups:           JSON.parse(JSON.stringify(s.groups || [])),
    imageAssets,
    nextFrameId:      s.nextFrameId || 1,
    nextGroupId:      s.nextGroupId || 1,
    nextConstraintId: s.nextConstraintId || 1,
    nextTypeId:       s.nextTypeId || 1,
    nextGuideId:      s.nextGuideId || 1,
    nextGuideLockId:  s.nextGuideLockId || 1,
    projectSettings:  JSON.parse(JSON.stringify(s.projectSettings || { unitSystem: 'metric' })),
    // Layout variants (variants.js): the active one's layout is the state above.
    variants:         JSON.parse(JSON.stringify((s.variants || []).map(v => v.id === s.activeVariantId ? { ...v, layout: null } : v))),
    activeVariantId:  (s.variants || []).length ? s.activeVariantId : null,
    // Rooms and walls (walls.js): the open wall is the state above.
    rooms:            JSON.parse(JSON.stringify(Array.isArray(s.rooms) ? s.rooms : [])),
    walls:            window.WandWalls ? WandWalls.forSave(s) : [],
    activeWallId:     (s.walls || []).length ? s.activeWallId : null,
  };
  // What lies on top is of this session only (drawOrder in app.js): of the open wall, of every idea and of every other wall.
  const layouts = d => [d, ...(d.variants || []).map(v => v.layout)];
  for (const l of [...layouts(out), ...out.walls.flatMap(w => (w.data ? layouts(w.data) : []))]) for (const f of (l && l.frames) || []) delete f._top;
  return out;
};

WandProjects.serializeCurrentProject = function() {
  WandProjects.ensureProjectState();
  const p = state.project;
  const now = new Date().toISOString();
  return {
    id:               p.currentProjectId || WandProjects._generateId(),
    name:             p.currentProjectName || 'Unbenanntes Projekt',
    createdAt:        p._createdAt || now,
    updatedAt:        now,
    appVersion:       APP_VERSION,
    dataVersion:      DATA_VERSION,
    schemaVersion:    SCHEMA_VERSION,
    thumbnailDataUrl: WandProjects.generateProjectThumbnail(),
    state:            WandProjects.sanitizeStateForSave(),
  };
};

WandProjects.restoreProjectToState = function(project) {
  if (!project || !project.state) return false;
  WandProjects._opened++;
  if (window.WandWays && WandWays.forget) WandWays.forget();
  const d = project.state;
  const s = window.state;

  s.wall             = d.wall || { width: 430, height: 242 };
  // Ensure wall type defaults for legacy projects
  if (!s.wall.type) s.wall.type = 'flat';
  if (!s.wall.staircase) s.wall.staircase = { direction: 'ascending', slopePercent: 30 };
  if (typeof migrateOldStaircaseData === 'function') migrateOldStaircaseData(s.wall);
  s.frameTypes       = d.frameTypes || [];
  s.frames           = d.frames || [];
  // Ensure staircaseLineLocked field on all frames
  for (const f of s.frames) {
    if (f.staircaseLineLocked === undefined) f.staircaseLineLocked = false;
  }
  s.constraints      = d.constraints || [];
  s.guides           = d.guides || [];
  s.guideLocks       = d.guideLocks || [];
  s.decisions        = Array.isArray(d.decisions) ? d.decisions : [];
  if (s.ui) s.ui._lastSolvedPos = s.ui._ledge = null;   // kiwi neighbour order (stale ids)
  s.nextFrameId      = d.nextFrameId || 1;
  s.nextConstraintId = d.nextConstraintId || 1;
  s.nextTypeId       = d.nextTypeId || 1;
  s.nextGuideId      = d.nextGuideId || 1;
  s.nextGuideLockId  = d.nextGuideLockId || 1;
  s.groups           = d.groups || [];
  s.nextGroupId      = d.nextGroupId || 1;
  s.selectedGroupId  = null;
  s.projectSettings  = d.projectSettings || { unitSystem: 'metric' };
  s.imageAssets      = Array.isArray(d.imageAssets) ? d.imageAssets : [];
  s.variants         = Array.isArray(d.variants) ? d.variants : [];
  s.activeVariantId  = s.variants.length ? d.activeVariantId : null;
  s.walls            = Array.isArray(d.walls) ? d.walls : [];
  s.rooms            = s.walls.length && Array.isArray(d.rooms) ? d.rooms : [];
  s.activeWallId     = s.walls.length ? d.activeWallId : null;
  if (window.rememberRules) rememberRules();              // which rules are met in this plan (app.js)

  // Clear transient UI
  s.selectedFrameId  = null;
  s.selectedFrameIds = new Set();
  s.selectedGuideId  = null;
  s.drag             = null;
  s.marquee          = null;
  s.snapGuides       = { x: null, y: null };
  s.violations       = [];
  if (window.clearSmartSpacingFull) clearSmartSpacingFull();

  // Update wall inputs (through unit system)
  if (window.WandUnits) {
    WandUnits.setInputValue('wall-width', s.wall.width, WandUnits.isImperial() ? 2 : 0);
    WandUnits.setInputValue('wall-height', s.wall.height, WandUnits.isImperial() ? 2 : 0);
  } else {
    const ww = document.getElementById('wall-width');
    const wh = document.getElementById('wall-height');
    if (ww) ww.value = s.wall.width;
    if (wh) wh.value = s.wall.height;
  }
  // Update wall type UI (staircase controls)
  if (window.updateWallTypeUI) updateWallTypeUI();

  // Clean up invalid groups
  if (typeof cleanupInvalidGroups === 'function') cleanupInvalidGroups();

  // Preload IndexedDB image Object URLs so render() can use them synchronously.
  // This is non-blocking — first render may show frames without images until loaded.
  if (window.WandLocalImages) {
    const photos = WandLocalImages.preloadProjectImages(s.frames);
    if (window.Wand3D && Wand3D.waits) Wand3D.waits(photos, 'Das Projekt wird geöffnet.');      // our sign, when it takes longer than a moment (job 107)
    photos
      .then(count => {
        if (count > 0 && window.render) render();
      })
      .catch(err => console.warn('[RestoreProject] Image preload failed:', err));
  }

  return true;
};

// ---------------------------------------------------------------------------
// FIRST FILTER: a file is a text anybody can write (job 18a)
// ---------------------------------------------------------------------------
// Runs over EVERY field before anything else reads it: project import, backup
// import, opening, the copy in the project list. It goes by the name of a field,
// so a field added later is covered too. Ids and colours land in attributes and
// handlers, so only plain ones pass; an odd id gets a new one, the same
// everywhere it is used. Names and notes stay as they are: whoever draws them
// escapes them. The ranges and defaults come after, in sanitizeProjectState.

const _CF_ID = /^[A-Za-z0-9][\w.:-]{0,99}$/;
const _CF_IS_ID = /^(id|frame[A-D]|motif|\w*Ids?)$/;
const _CF_IS_COLOR = /^(color|\w+Color|\w*[hH]ex)$/;
const _CF_IS_WORD = /^(type|kind|shape|orientation|edge|snapPoint|unitSystem|source|model|method|direction|inputMode|solver|profile|country|cables|mountPreset|mimeType)$/;
const _CF_IS_NUMBER = /^(x|y|w|c|width|height|value|position|priority|rating|shortSide|longSide|from(Top|Left)|aspectRatio|sizeBytes|schemaVersion|dataVersion|next\w+Id|mountOffset\w*|\w+(Cm|Px|Mm|Kg|PerM|Percent))$/;
const _CF_IMAGE = /^data:image\/[a-z0-9.+-]+(;[\w=.-]+)*;base64,[A-Za-z0-9+/=\s]*$/i;

const _cfIdOk = v => _CF_ID.test(v) && !(v in {});              // not "constructor" and the like

/** Is this text a picture and nothing else? */
WandProjects.isImageDataUrl = v => typeof v === 'string' && _CF_IMAGE.test(v);

/** Clean a parsed file in place (a project, or a whole backup). Returns it. */
WandProjects.cleanFile = function(file) {
  if (!file || typeof file !== 'object') return file;
  const taken = new Set(), renamed = new Map();
  const eachId = (v, fn) => (Array.isArray(v) ? v.map(q => eachId(q, fn)) : typeof v === 'string' && v ? fn(v) : typeof v === 'number' || v === null ? v : v === '' ? '' : null);
  (function collect(o) {
    for (const k of Object.keys(o)) {
      if (_CF_IS_ID.test(k)) eachId(o[k], v => { if (_cfIdOk(v)) taken.add(v); return v; });
      else if (o[k] && typeof o[k] === 'object') collect(o[k]);
    }
  })(file);
  const plainId = v => {
    if (_cfIdOk(v)) return v;
    if (!renamed.has(v)) {
      let n = renamed.size + 1;
      while (taken.has(`neu-${n}`)) n++;
      taken.add(`neu-${n}`); renamed.set(v, `neu-${n}`);
    }
    return renamed.get(v);
  };
  (function clean(o) {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') { delete o[k]; continue; }
      if (_CF_IS_NUMBER.test(k)) { if (v !== null && typeof v !== 'number') { const n = parseFloat(v); if (typeof v === 'string' && Number.isFinite(n)) o[k] = n; else delete o[k]; } }
      else if (_CF_IS_ID.test(k)) o[k] = eachId(v, plainId);
      else if (v && typeof v === 'object') clean(v);
      else if (typeof v !== 'string') continue;
      else if (_CF_IS_COLOR.test(k)) { if (!/^#[0-9a-f]{3,8}$/i.test(v)) o[k] = null; }
      else if (/[dD]ataUrl$/.test(k)) { if (!WandProjects.isImageDataUrl(v)) o[k] = null; }
      else if (/\w(At)$/.test(k) || k === 'at') { if (v !== 'copy' && !/^[\dTZ:. +-]{1,40}$/.test(v)) o[k] = null; }
      else if (_CF_IS_WORD.test(k) && !(k === 'model' && 'brand' in o)) { if (!/^[\w./+-]{0,60}$/.test(v) || v in {}) o[k] = null; }      // a frame type's model is free text
    }
  })(file);
  return file;
};

WandProjects.validateProjectData = function(project) {
  if (!project) return { valid: false, reason: 'Keine Projektdaten.' };
  if (!project.id) return { valid: false, reason: 'Fehlende Projekt-ID.' };
  if (!project.state) return { valid: false, reason: 'Fehlende Zustandsdaten.' };
  if (!project.state.wall) return { valid: false, reason: 'Fehlende Wanddaten.' };
  if (!Array.isArray(project.state.frames)) return { valid: false, reason: 'Fehlende Bilder-Daten.' };
  return { valid: true };
};

// ---------------------------------------------------------------------------
// MIGRATION
// ---------------------------------------------------------------------------
// Two layers, both run on every load / import (loadProject, importProjectFile,
// importBackup all go through migrateProjectData):
//
//   1. Versioned steps (SCHEMA_MIGRATIONS) — ordered, each runs exactly once
//      when the stored schemaVersion is below its `to`. Use these whenever
//      the MEANING or SHAPE of stored data changes.
//   2. The defaults pass below — idempotent "fill missing fields" that is
//      safe to run any number of times.
//
// A project from a NEWER app (schemaVersion > SCHEMA_VERSION): no steps run
// and the version is left untouched, but `project._newerSchema` is set so
// openProject can warn — saving it here re-labels it with SCHEMA_VERSION
// and drops state keys this app does not know (see docs/DATA_MODEL.md).

const SCHEMA_MIGRATIONS = [
  {
    to: 2,
    name: 'frame-type-landscape-drop',
    // Landscape hangers are re-attached at the top edge (they used to be
    // rotated with the frame). Types saved with a mounts array stored the
    // portrait fromLeft in mountOffsetLandscape; pure legacy types (no
    // mounts array) stored the landscape drop there. Make both explicit.
    up(project) {
      const d = project.state;
      for (const ft of (d.frameTypes || [])) {
        if (!ft || typeof ft !== 'object' || ft.landscapeDropCm != null) continue;
        const hasMounts = Array.isArray(ft.mounts) && ft.mounts.length > 0;
        if (hasMounts) {
          const m0 = ft.mounts[0];
          const top = m0.fromTop != null ? m0.fromTop : m0.yCm;
          ft.landscapeDropCm = null;                       // = portrait drop
          if (top != null) ft.mountOffsetLandscape = top;  // effective drop
        } else {
          ft.landscapeDropCm = ft.mountOffsetLandscape != null ? ft.mountOffsetLandscape : null;
        }
      }
    },
  },
];
WandProjects.SCHEMA_MIGRATIONS = SCHEMA_MIGRATIONS;
SCHEMA_MIGRATIONS.push({
  to: 3,
  name: 'decision-log',
  // New top-level `decisions` array (conflict-resolution log, conflicts.js).
  up(project) {
    if (!Array.isArray(project.state.decisions)) project.state.decisions = [];
  },
});
SCHEMA_MIGRATIONS.push({
  to: 4,
  name: 'wall-zones',
  // Keep-clear zones live under `wall.zones` (zones.js).
  up(project) {
    const w = project.state.wall;
    if (w && !Array.isArray(w.zones)) w.zones = [];
  },
});
SCHEMA_MIGRATIONS.push({
  to: 5,
  name: 'hanging-hardware',
  // Frame types and frames get `hardware` (hardware.js). Existing mount
  // lists become 'custom-points'; values the user typed count as measured,
  // system-preset defaults do not (WandFrameTypes.normalize decides).
  up(project) {
    const d = project.state;
    const types = Array.isArray(d.frameTypes) ? d.frameTypes : [];
    for (const ft of types) {
      if (ft && !ft.hardware) {
        ft.hardware = window.WandFrameTypes ? WandFrameTypes.normalize(ft).hardware
          : { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false };
      }
    }
    const byId = new Map(types.filter(Boolean).map(t => [t.id, t]));
    for (const f of (Array.isArray(d.frames) ? d.frames : [])) {
      if (!f || f.hardware !== undefined) continue;
      const ft = byId.get(f.frameTypeId);
      if (ft) f.hardware = { ...ft.hardware };
      else if (f.frameTypeId && String(f.frameTypeId).startsWith('sys-')) {
        // System preset: default 10 cm sawtooth, never measured.
        f.hardware = { type: 'sawtooth', dropCm: 10, insetCm: null, measured: false, measuredUnderLoad: false };
      } else if (f.frameTypeId || (Array.isArray(f.mounts) && f.mounts.length)) {
        // User-library type or points typed into the inspector.
        f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false };
      } else {
        f.hardware = null;   // only the default mountOffset → "nicht gemessen"
      }
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 6,
  name: 'layout-variants',
  // Named layout variants (variants.js). No variants = the old shape.
  up(project) {
    const d = project.state;
    if (!Array.isArray(d.variants)) d.variants = [];
    if (d.activeVariantId === undefined) d.activeVariantId = null;
  },
});

SCHEMA_MIGRATIONS.push({
  to: 7,
  name: 'wall-datums',
  // Datum lines live under `wall.datums` (datums.js). None = old outputs.
  up(project) {
    const w = project.state.wall;
    if (w && !Array.isArray(w.datums)) w.datums = [];
  },
});

SCHEMA_MIGRATIONS.push({
  to: 8,
  name: 'frame-type-look',
  // Frame types gain depthCm, profileCm, colorHex (3D look) and `catalog`
  // (origin of the sizes, ikea-catalog.js). All optional: null = as before.
  up(project) {
    for (const ft of (Array.isArray(project.state.frameTypes) ? project.state.frameTypes : [])) {
      if (!ft || typeof ft !== 'object') continue;
      for (const k of ['depthCm', 'profileCm', 'colorHex', 'catalog']) if (ft[k] === undefined) ft[k] = null;
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 9,
  name: 'zone-furniture',
  // Furniture zones may carry `furniture` (3D form, depth, colour, origin —
  // furniture.js). null = a plain furniture zone, as before.
  up(project) {
    const w = project.state.wall;
    for (const z of (w && Array.isArray(w.zones) ? w.zones : [])) {
      if (z && z.kind === 'furniture' && z.furniture === undefined) z.furniture = null;
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 10,
  name: 'wall-hanging',
  // How the pictures hang (rail.js): every wall so far was drilled.
  up(project) {
    const w = project.state.wall;
    if (w && !w.hanging) w.hanging = { method: 'drill', railYCm: 3 };
  },
});

SCHEMA_MIGRATIONS.push({
  to: 11,
  name: 'rail-weights',
  // Weights for the rail load check (rail.js): frames and frame types gain
  // `weightKg`, wall.hanging gains `cordMaxKg` / `railMaxKgPerM`. All null =
  // unknown / not checked, exactly as before.
  up(project) {
    const d = project.state, w = d.wall;
    if (w && w.hanging && typeof w.hanging === 'object') {
      if (w.hanging.cordMaxKg === undefined) w.hanging.cordMaxKg = null;
      if (w.hanging.railMaxKgPerM === undefined) w.hanging.railMaxKgPerM = null;
    }
    const lists = [d.frames, d.frameTypes, ...(Array.isArray(d.variants) ? d.variants.map(v => v && v.layout && v.layout.frames) : [])];
    for (const list of lists) for (const x of (Array.isArray(list) ? list : [])) {
      if (x && typeof x === 'object' && x.weightKg === undefined) x.weightKg = null;
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 12,
  name: 'frame-work',
  // Frames gain `work` (artist, title, year, … — works.js). null = none.
  up(project) {
    const d = project.state;
    const lists = [d.frames, ...(Array.isArray(d.variants) ? d.variants.map(v => v && v.layout && v.layout.frames) : [])];
    for (const list of lists) for (const f of (Array.isArray(list) ? list : [])) {
      if (f && typeof f === 'object' && f.work === undefined) f.work = null;
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 13,
  name: 'rooms-walls',
  // Several rooms and walls per project (walls.js). No walls = the old
  // shape: the single wall on screen. LATER STEPS: a step that changes
  // frames, rules or the wall must also visit `d.walls[].data` (same keys
  // as `d`, with its own `variants`).
  up(project) {
    const d = project.state;
    if (!Array.isArray(d.walls)) d.walls = [];
    if (!Array.isArray(d.rooms)) d.rooms = [];
    if (d.activeWallId === undefined) d.activeWallId = null;
  },
});
SCHEMA_MIGRATIONS.push({
  to: 14,
  name: 'zone-cables',
  // Outlets (and the new kind 'switch') say where their cable probably runs
  // (zones.js). Old ones get the upright lane: it only warns.
  up(project) {
    const d = project.state;
    for (const w of [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(x => x && x.data && x.data.wall)]) {
      for (const z of (w && Array.isArray(w.zones) ? w.zones : [])) {
        if (z && z.kind === 'outlet' && z.cables === undefined) z.cables = 'vertical';
      }
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 15,
  name: 'opening-look',
  // Windows and doors can say how they look (furniture.js OPENINGS): null =
  // as before. Never used for checks or measuring.
  up(project) {
    const d = project.state;
    for (const w of [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(x => x && x.data && x.data.wall)]) {
      for (const z of (w && Array.isArray(w.zones) ? w.zones : [])) {
        if (z && (z.kind === 'window' || z.kind === 'door') && z.look === undefined) z.look = null;
      }
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 16,
  name: 'room-row',
  // Walls of a room can meet at corners (room.js): room.row, null = not joined, as before.
  up(project) {
    for (const r of (Array.isArray(project.state.rooms) ? project.state.rooms : [])) if (r && r.row === undefined) r.row = null;
  },
});
SCHEMA_MIGRATIONS.push({
  to: 17,
  name: 'wall-studs',
  // Studs behind a drywall (studs.js): wall.studs, null = nothing entered, as before. Closed walls of a room too.
  up(project) {
    const d = project.state, walls = [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(w => w && w.data && w.data.wall)];
    for (const w of walls) if (w && typeof w === 'object' && w.studs === undefined) w.studs = null;
  },
});

SCHEMA_MIGRATIONS.push({
  to: 18,
  name: 'wall-colour-per-wall',
  // The wall's colour belongs to each wall (wall.color), no longer to the project (projectSettings.wallColor).
  // An old project gives its one colour to every wall of it, closed walls too.
  up(project) {
    const d = project.state, ps = d.projectSettings, c = ps && typeof ps.wallColor === 'string' ? ps.wallColor : null;
    const walls = [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(w => w && w.data && w.data.wall)];
    for (const w of walls) if (w && typeof w === 'object' && w.color === undefined) w.color = c;
    if (ps && 'wallColor' in ps) delete ps.wallColor;
  },
});

SCHEMA_MIGRATIONS.push({
  to: 19,
  name: 'wall-shape',
  // A wall can have a sloped ceiling (wall-shape.js): wall.slope, null = straight, as every wall before. Closed walls too.
  up(project) {
    const d = project.state, walls = [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(w => w && w.data && w.data.wall)];
    for (const w of walls) if (w && typeof w === 'object' && w.slope === undefined) w.slope = null;
  },
});

SCHEMA_MIGRATIONS.push({
  to: 20,
  name: 'wall-niche',
  // A wall can have niches (zones.js kind 'niche', with niche: { depthCm, pictures }). No wall had one before:
  // nothing to change; the step marks the format, so an older app does not open a niche as a plain area.
  up() {},
});

SCHEMA_MIGRATIONS.push({
  to: 21,
  name: 'wall-mounting',
  // What is marked, checked and hangs on the real wall (mounting.js): wall.mounting, null = nothing yet, as before. Closed walls too.
  up(project) {
    const d = project.state, walls = [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(w => w && w.data && w.data.wall)];
    for (const w of walls) if (w && typeof w === 'object' && w.mounting === undefined) w.mounting = null;
  },
});

SCHEMA_MIGRATIONS.push({
  to: 22,
  name: 'furniture-cables-asked-anew',
  // Up to 21 the editor could hand "keine Leitung hier" on from a lamp to the basin in its place, and loading
  // read every lamp, basin and radiator as upright, whatever the file said. Now loading believes the file: such
  // a 'none' becomes upright once more, as it was shown so far. 'both' stays. An outlet or a switch keeps its
  // 'none', that one was always believed. Closed walls too. The names are written out: a step describes the old files.
  // A fireplace ('cheminee') is among them since the flue above it is warned about (zones.js): up to 21 a 'none' on it
  // came from the lamp before it, too, and nobody had said anything about a flue.
  up(project) {
    const d = project.state;
    for (const w of [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(x => x && x.data && x.data.wall)]) {
      for (const z of (w && Array.isArray(w.zones) ? w.zones : [])) {
        if (z && z.kind === 'furniture' && z.cables === 'none' && z.furniture && ['wandlampe', 'lavabo', 'heizkoerper', 'cheminee'].includes(z.furniture.model)) z.cables = 'vertical';
      }
    }
  },
});

SCHEMA_MIGRATIONS.push({
  to: 23,
  name: 'passepartout-colour',
  // A frame may carry the colour of its passepartout (frame.matHex, home-card.js, job 37). Absent = the off-white
  // drawn until now, so an old file looks as it did and nothing is written here; the number says who can read it.
  up() {},
});

SCHEMA_MIGRATIONS.push({
  to: 24,
  name: 'measured-from',
  // A thing on the wall may say which figure somebody typed: zone.from = { right?, top? } in cm (zones.js, BR-1). Absent = its
  // left end and the floor count, as for every one before; nobody can tell afterwards from where an old one was measured.
  up() {},
});

SCHEMA_MIGRATIONS.push({
  to: 25,
  name: 'picture-kind',
  // A picture may be a poster or a canvas (kind.js): f.kind, absent = framed, as every one before. An older app would
  // draw a frame around it and measure from the wrong edge, so it says that the project is newer.
  up() {},
});

SCHEMA_MIGRATIONS.push({
  to: 26,
  name: 'picture-depth',
  // A picture may say how far it stands out from the wall (home-back.js): f.depthCm, absent = what its kind or its frame
  // type says, as before. And it may have up to 24 hangers; an older app keeps them, its own editor stops at six.
  up() {},
});

SCHEMA_MIGRATIONS.push({
  to: 27,
  name: 'photo-part',
  // A picture may say which part of its photo is seen (crop.js): f.crop = { x, y, zoom, ratio }, absent = the middle filling the
  // frame, as every one before. An older app would show another part, so it says that the project is newer.
  up() {},
});

/** Fields every wall has. The open one gets them on loading; a closed one from before when it is opened (or compared, sameElsewhere). */
function _wallFields(wall) {
  // Ensure wall type fields (migration for pre-staircase projects)
  if (!wall.type) wall.type = 'flat';
  if (!wall.staircase) wall.staircase = { direction: 'ascending', slopePercent: 30 };
  // Migrate old slopePercent model to start/end point model
  if (typeof migrateOldStaircaseData === 'function') migrateOldStaircaseData(wall);
  const sc = wall.staircase;
  if (sc.safetyDistanceCm === undefined) sc.safetyDistanceCm = 20;
  if (sc.showSafetyLine === undefined) sc.showSafetyLine = true;
  if (sc.showSafetyBand === undefined) sc.showSafetyBand = true;
  // The stair's own figures (stairs-ui.js): steps, a handrail on this wall, a landing
  sc.steps = Number.isInteger(sc.steps) && sc.steps >= 2 && sc.steps <= 40 ? sc.steps : null;
  sc.handrail = sc.handrail === true;
  sc.handrailCm = Number.isFinite(sc.handrailCm) ? Math.max(60, Math.min(120, sc.handrailCm)) : 90;
  sc.landing = sc.landing === true;
  if (sc.snapToSafetyLine === undefined) {
    sc.snapToSafetyLine = sc.snapBottomCenterToSafetyLine !== undefined ? sc.snapBottomCenterToSafetyLine : true;
  }
  if (!Array.isArray(wall.zones)) wall.zones = [];
  if (!Array.isArray(wall.datums)) wall.datums = [];
}

WandProjects.migrateProjectData = function(project) {
  if (!project) return project;
  WandProjects.cleanFile(project);
  const d = project.state;
  if (!d) return project;

  // --- 1. Versioned steps ---
  const from = Number.isFinite(project.schemaVersion) ? project.schemaVersion : 1;
  delete project._newerSchema;                                // renamed or copied by an older app it is stored, and wrong by now
  if (from > SCHEMA_VERSION) {
    project._newerSchema = from;
    console.warn(`Projekt stammt aus einer neueren Version (Schema ${from} > ${SCHEMA_VERSION}); keine Migration.`);
  } else {
    for (const step of SCHEMA_MIGRATIONS) {
      if (step.to > from) step.up(project);
    }
    project.schemaVersion = SCHEMA_VERSION;
  }

  // --- 2. Defaults pass ---

  // Ensure arrays exist
  if (!Array.isArray(d.frames))      d.frames = [];
  if (!Array.isArray(d.constraints)) d.constraints = [];
  if (!Array.isArray(d.frameTypes))  d.frameTypes = [];
  if (!Array.isArray(d.guides))      d.guides = [];
  if (!Array.isArray(d.guideLocks))  d.guideLocks = [];
  if (!Array.isArray(d.imageAssets)) d.imageAssets = [];
  if (!Array.isArray(d.decisions))   d.decisions = [];
  if (!Array.isArray(d.variants))    d.variants = [];
  if (!Array.isArray(d.walls))       d.walls = [];
  if (!Array.isArray(d.rooms))       d.rooms = [];

  // Sanitize the rating field on every loaded asset. Pre-Phase-2 projects
  // have no `rating`; clamp + integer-coerce so the runtime always sees a
  // valid 0..5 value regardless of how the JSON was authored.
  for (const a of d.imageAssets) {
    if (!a || typeof a !== 'object') continue;
    const n = Math.round(Number(a.rating));
    a.rating = (Number.isFinite(n) && n > 0) ? Math.min(5, n) : 0;
  }

  // Image asset migration: legacy projects (no imageAssets) gain placeholder
  // assets for any frame.imageId so the Bildpool shows them. The proper
  // migration runs at app init via WandImagePool.migrateLegacyFrameImages.

  // Ensure counters
  d.nextFrameId      = d.nextFrameId || 1;
  d.nextConstraintId = d.nextConstraintId || 1;
  d.nextTypeId       = d.nextTypeId || 1;
  d.nextGuideId      = d.nextGuideId || 1;
  d.nextGuideLockId  = d.nextGuideLockId || 1;

  // Ensure wall
  if (!d.wall) d.wall = { width: 430, height: 242 };
  _wallFields(d.wall);

  // Ensure staircaseLineLocked field on all frames
  for (const f of d.frames) {
    if (f.staircaseLineLocked === undefined) f.staircaseLineLocked = false;
  }

  // Ensure projectSettings (migration for pre-unit-system projects)
  if (!d.projectSettings) d.projectSettings = {};
  if (!d.projectSettings.unitSystem) d.projectSettings.unitSystem = 'metric';

  // Ensure metadata
  if (!project.createdAt) project.createdAt = new Date().toISOString();
  if (!project.updatedAt) project.updatedAt = project.createdAt;
  if (!project.dataVersion) project.dataVersion = 1;

  return project;
};

// ---------------------------------------------------------------------------
// DEEP SANITIZATION
// ---------------------------------------------------------------------------
// Cleans individual objects inside project state to prevent NaN positions,
// orphaned references, missing fields, and out-of-range values from
// corrupting the running app. Called on every load/import.

// The farthest place from the wall's corner a file may name. Never the wall's own size: that may be wrong just now (140 typed for
// 1400), and what is cut to it on loading does not come back with the right one (DR-1, DR-2).
const PLACE_CM = 10000;

WandProjects.sanitizeProjectState = function(projectState) {
  if (!projectState) return { warnings: [] };
  const d = projectState;
  const warnings = [];

  // --- Wall ---
  d.wall.width  = _safeNum(d.wall.width,  10, 5000, 430);
  d.wall.height = _safeNum(d.wall.height, 10, 5000, 242);
  // The width somebody typed or confirmed (setWallSize). Anything else than the wall's own width says nothing: gone.
  if (d.wall.widthConfirmed !== d.wall.width) delete d.wall.widthConfirmed;
  // "So lassen" (home-warn.js): which point of the plan's check was accepted, and how it was then: a number (cm) or the exact place.
  const ok = d.wall.accepted;
  if (!ok || typeof ok !== 'object' || Array.isArray(ok)) delete d.wall.accepted;
  else {
    const keep = Object.entries(ok).filter(([k, v]) => k.length <= 600 && k !== '__proto__' && (Number.isFinite(v) || (typeof v === 'string' && v.length <= 2000))).slice(-200);
    if (keep.length) d.wall.accepted = Object.fromEntries(keep); else delete d.wall.accepted;
  }
  if (typeof d.wall.widthAnswer !== 'string' || d.wall.widthAnswer.length > 40) delete d.wall.widthAnswer;      // which measure that was the answer to (mounting.js)
  // Wall type
  if (!d.wall.type || !['flat', 'staircase'].includes(d.wall.type)) d.wall.type = 'flat';
  if (!d.wall.staircase || typeof d.wall.staircase !== 'object') {
    d.wall.staircase = { direction: 'ascending', inputMode: 'points', startXcm: 0, startYcm: d.wall.height * 0.75, endXcm: d.wall.width, endYcm: d.wall.height * 0.75 - d.wall.width * 0.3 };
  } else {
    const wsc = d.wall.staircase;
    if (!['ascending', 'descending'].includes(wsc.direction)) wsc.direction = 'ascending';
    if (!['points', 'diagonal', 'runRise', 'percent'].includes(wsc.inputMode)) wsc.inputMode = 'points';
    wsc.startXcm = _safeNum(wsc.startXcm, -500, 10000, 0);
    wsc.startYcm = _safeNum(wsc.startYcm, -500, 10000, d.wall.height * 0.75);
    wsc.endXcm = _safeNum(wsc.endXcm, -500, 10000, d.wall.width);
    wsc.endYcm = _safeNum(wsc.endYcm, -500, 10000, d.wall.height * 0.25);
    wsc.diagonalLengthCm = _safeNum(wsc.diagonalLengthCm, 0, 20000, 0);
    wsc.runCm = _safeNum(wsc.runCm, 0, 10000, d.wall.width);
    wsc.riseCm = _safeNum(wsc.riseCm, 0, 10000, 0);
    wsc.risePercent = _safeNum(wsc.risePercent, 0, 1000, 30);
    wsc.safetyDistanceCm = _safeNum(wsc.safetyDistanceCm, 0, 200, 20);
    if (typeof wsc.showSafetyLine !== 'boolean') wsc.showSafetyLine = true;
    if (typeof wsc.showSafetyBand !== 'boolean') wsc.showSafetyBand = true;
    if (typeof wsc.snapToSafetyLine !== 'boolean') wsc.snapToSafetyLine = true;
  }

  // Keep-clear zones (zones.js)
  if (window.WandZones) {
    const before = Array.isArray(d.wall.zones) ? d.wall.zones.length : 0;
    d.wall.zones = WandZones.sanitize(d.wall.zones, d.wall);
    if (d.wall.zones.length < before) warnings.push(`${before - d.wall.zones.length} ungültige Sperrzone(n) entfernt.`);
  } else if (!Array.isArray(d.wall.zones)) {
    d.wall.zones = [];
  }
  // Hanging method (rail.js): drill holes or a gallery rail
  if (window.WandRail) d.wall.hanging = WandRail.kept(d.wall.hanging);
  // The wall's own colour (schema 18): #rrggbb, else null = the usual off-white
  d.wall.color = typeof d.wall.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.wall.color) ? d.wall.color.toLowerCase() : null;
  // A sloped ceiling (wall-shape.js, schema 19): null = straight
  d.wall.slope = window.WandShape ? WandShape.sanitize(d.wall.slope, d.wall) : (d.wall.slope && typeof d.wall.slope === 'object' ? d.wall.slope : null);
  // Studs behind a drywall (studs.js)
  d.wall.studs = window.WandStuds ? WandStuds.sanitize(d.wall.studs) : (d.wall.studs && typeof d.wall.studs === 'object' ? d.wall.studs : null);
  // Marked, checked, hung (mounting.js, schema 21); after the zones: a ledge is one of them
  d.wall.mounting = window.WandMounting ? WandMounting.sanitize(d.wall.mounting, d) : null;
  // Datum lines (datums.js)
  if (window.WandDatums) {
    const before = Array.isArray(d.wall.datums) ? d.wall.datums.length : 0;
    d.wall.datums = WandDatums.sanitize(d.wall.datums, { width: PLACE_CM, height: PLACE_CM });
    if (d.wall.datums.length < before) warnings.push(`${before - d.wall.datums.length} ungültige Bezugslinie(n) entfernt.`);
  } else if (!Array.isArray(d.wall.datums)) {
    d.wall.datums = [];
  }

  // --- Frame Types ---
  const validTypeIds = new Set();
  const VALID_SHAPES = ['rectangle', 'square', 'circle', 'oval'];
  d.frameTypes = d.frameTypes.filter(ft => {
    if (!ft || !ft.id) { warnings.push('Rahmentyp ohne ID entfernt.'); return false; }
    ft.name      = _safeStr(ft.name, 'Unbenannter Typ');
    ft.shortSide = _safeNum(ft.shortSide, 1, 500, 50);
    ft.longSide  = _safeNum(ft.longSide,  1, 500, 70);
    ft.mountOffsetPortrait  = _safeNum(ft.mountOffsetPortrait,  0, 500, 10);
    ft.mountOffsetLandscape = _safeNum(ft.mountOffsetLandscape, 0, 500, 10);
    ft.landscapeDropCm = (ft.landscapeDropCm == null) ? null : _safeNum(ft.landscapeDropCm, 0, 500, null);
    if (ft.hardware != null && window.WandHardware) ft.hardware = WandHardware.normalize(ft.hardware);
    // New fields (optional, with defaults). The full normaliser runs at app
    // startup via WandFrameTypes.normalize, but we still defensively sanitise
    // here so legacy projects load even if frame-types.js is unavailable.
    ft.source        = (ft.source === 'user' || ft.source === 'system') ? ft.source : 'project';
    // Look and origin (schema 8): untrusted like everything in a file — the
    // catalogue link ends up in an <a href>, the colour in the 3D scene.
    if (typeof _ftCatalog === 'function') {
      ft.depthCm   = _ftPositive(ft.depthCm, 30);
      ft.profileCm = _ftPositive(ft.profileCm, 20);
      ft.colorHex  = /^#[0-9a-fA-F]{6}$/.test(ft.colorHex || '') ? ft.colorHex.toLowerCase() : null;
      ft.catalog   = _ftCatalog(ft.catalog);
    }
    ft.weightKg = window.WandRail ? WandRail.kg(ft.weightKg) : null;
    // System types should never be persisted in project data — coerce.
    if (ft.source === 'system') ft.source = 'project';
    ft.shape         = VALID_SHAPES.includes(ft.shape) ? ft.shape : 'rectangle';
    ft.outerWidthCm  = _safeNum(ft.outerWidthCm,  0.1, 500, ft.shortSide);
    ft.outerHeightCm = _safeNum(ft.outerHeightCm, 0.1, 500, ft.longSide);
    ft.imageWidthCm  = (ft.imageWidthCm  == null) ? null : _safeNum(ft.imageWidthCm,  0, 500, null);
    ft.imageHeightCm = (ft.imageHeightCm == null) ? null : _safeNum(ft.imageHeightCm, 0, 500, null);
    ft.mountPreset   = ['none','single-center','two-points','custom'].includes(ft.mountPreset) ? ft.mountPreset : 'single-center';
    ft.brand         = _safeStr(ft.brand, '');
    ft.model         = _safeStr(ft.model, '');
    ft.notes         = _safeStr(ft.notes, '');
    // Force equal w/h on circle/square shapes
    if (ft.shape === 'circle' || ft.shape === 'square') {
      ft.outerHeightCm = ft.outerWidthCm;
      ft.shortSide = ft.outerWidthCm;
      ft.longSide  = ft.outerWidthCm;
    }
    // Sanitize mounts array (keep both legacy and new keys)
    if (ft.mounts && Array.isArray(ft.mounts)) {
      ft.mounts = ft.mounts.filter(m => m && typeof m === 'object').map((m, i) => {
        const fromTop  = _safeNum(m.fromTop  != null ? m.fromTop  : m.yCm, 0, 500, 10);
        const fromLeft = _safeNum(m.fromLeft != null ? m.fromLeft : m.xCm, 0, 500, ft.outerWidthCm / 2);
        return { id: m.id || ('m' + i), label: _safeStr(m.label, 'Halterung ' + (i + 1)),
                 fromTop, fromLeft, xCm: fromLeft, yCm: fromTop };
      });
      if (ft.mounts.length === 0) ft.mounts = null;
    } else {
      ft.mounts = null;
    }
    validTypeIds.add(ft.id);
    return true;
  });

  // --- Frames ---
  const validFrameIds = new Set();
  d.frames = d.frames.filter(f => {
    if (!f || !f.id) { warnings.push('Bild ohne ID entfernt.'); return false; }
    f.name        = _safeStr(f.name, 'Bild');
    f.width       = _safeNum(f.width,  1, 500, 50);
    f.height      = _safeNum(f.height, 1, 500, 70);
    f.x           = _safeNum(f.x, -PLACE_CM, PLACE_CM, 20);
    f.y           = _safeNum(f.y, -PLACE_CM, PLACE_CM, 20);
    f.hardware    = (f.hardware != null && window.WandHardware) ? WandHardware.normalize(f.hardware) : (f.hardware || null);
    const rail = !!window.WandHardware && WandHardware.above(f);      // its nail is above the picture (hardware.js)
    if (rail) { f.mounts = null; if (!(Number(f.mountOffset) < 0)) f.hardware.measured = false; f.mountOffset = _safeNum(f.mountOffset, -100, -0.1, -10); }
    else f.mountOffset = _safeNum(f.mountOffset, 0, 500, 10);
    if (window.WandHardware) WandHardware.stamp([f]);             // from before: measured at the size it has
    f.locked      = !!f.locked;
    f.staircaseLineLocked = !!f.staircaseLineLocked;
    delete f._top;                                          // never saved (drawOrder in app.js)
    f.weightKg    = window.WandRail ? WandRail.kg(f.weightKg) : null;
    f.work        = window.WandWorks ? WandWorks.sanitize(f.work) : null;
    // Optional: this picture's own frame colour (home-card.js); absent = the type's.
    if (/^#[0-9a-fA-F]{6}$/.test(f.mouldingHex || '')) f.mouldingHex = f.mouldingHex.toLowerCase(); else delete f.mouldingHex;
    // Optional: the colour of its passepartout (job 37); absent = the off-white from before.
    if (/^#[0-9a-fA-F]{6}$/.test(f.matHex || '')) f.matHex = f.matHex.toLowerCase(); else delete f.matHex;
    // Optional: moulding width, passepartout and corners (home-card.js, F3); absent = the type's or the defaults.
    const lk = f.look;
    if (lk && typeof lk === 'object' && Number(lk.barCm) >= 0.5 && Number(lk.barCm) <= 20 && Number(lk.matCm) >= 0 && Number(lk.matCm) <= 30) f.look = { barCm: Number(lk.barCm), matCm: Number(lk.matCm), round: !!lk.round }; else delete f.look;
    // Optional: the size it was hung with, while nobody confirmed it (home-hang.js); absent = confirmed or from before.
    const as = f.assumedSize;
    if (as && as.width > 0 && as.width <= 500 && as.height > 0 && as.height <= 500) f.assumedSize = { width: Number(as.width), height: Number(as.height) }; else delete f.assumedSize;
    // Optional: the part of its photo that is seen (crop.js); absent = the middle, as before.
    const cut = window.WandCrop ? WandCrop.clean(f.crop) : null;
    if (cut) f.crop = cut; else delete f.crop;
    if (window.WandKind) WandKind.sanitize(f);              // poster, canvas; absent = framed (kind.js)
    if (!f.orientation || !['portrait','landscape'].includes(f.orientation)) {
      f.orientation = 'portrait';
    }
    if (!f.color || typeof f.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(f.color)) {
      f.color = '#4361ee';
    }
    // Frame shape: validate, default 'rectangle'. The instance carries its
    // own shape so it survives type deletion / library moves.
    f.shape = VALID_SHAPES.includes(f.shape) ? f.shape : 'rectangle';

    // Resolve frameTypeId across project + user library + system. If the type
    // is unknown locally we DO NOT null the reference — the frame already
    // contains copied dimensions/mounts/shape, and the type may live in the
    // global user library which loads independently from the project blob.
    if (f.frameTypeId && !validTypeIds.has(f.frameTypeId)) {
      const knownGlobally = window.WandFrameTypes
        && (WandFrameTypes.getUserFrameTypes().some(t => t.id === f.frameTypeId)
            || WandFrameTypes.getSystemFrameTypes().some(t => t.id === f.frameTypeId));
      if (!knownGlobally) {
        warnings.push(`"${f.name}": Rahmentyp "${f.frameTypeId}" nicht gefunden — Rahmen behält gespeicherte Masse.`);
        // Keep the id; UI will surface "type missing" if needed.
      }
    }
    // Sanitize mounts array
    if (f.mounts && Array.isArray(f.mounts)) {
      f.mounts = f.mounts.filter(m => m && typeof m === 'object').map(m => ({
        // Not moved into the frame: a hanger outside has to be measured again, on the edge it would count as one.
        x: _safeNum(m.x, 0, 500, f.width / 2),
        y: _safeNum(m.y, 0, 500, f.mountOffset),
      }));
      if (f.mounts.length === 0) f.mounts = null;
    } else if (f.mounts !== null) {
      f.mounts = null;
    }
    // Strip imageDataUrl if it's not a valid data URL (prevent XSS / garbage)
    if (f.imageDataUrl && typeof f.imageDataUrl === 'string') {
      if (!WandProjects.isImageDataUrl(f.imageDataUrl)) {
        warnings.push(`"${f.name}": Ungültige Bild-URL entfernt.`);
        f.imageDataUrl = null;
      }
    } else {
      f.imageDataUrl = null;
    }
    // Validate imageId (IndexedDB reference) — must be a non-empty string starting with 'img_'
    if (f.imageId && (typeof f.imageId !== 'string' || !f.imageId.startsWith('img_'))) {
      f.imageId = null;
    }
    // Validate thumbnailDataUrl
    if (f.thumbnailDataUrl && typeof f.thumbnailDataUrl === 'string') {
      if (!WandProjects.isImageDataUrl(f.thumbnailDataUrl)) f.thumbnailDataUrl = null;
    } else {
      f.thumbnailDataUrl = null;
    }
    validFrameIds.add(f.id);
    return true;
  });

  // --- Constraints ---
  d.constraints = d.constraints.filter(c => {
    if (!c || !c.id || !c.type) { warnings.push('Regel ohne ID/Typ entfernt.'); return false; }
    if (typeof CT !== 'undefined' && !Object.hasOwn(CT, c.type)) { warnings.push('Regel mit unbekanntem Typ entfernt.'); return false; }      // the solver has no axis for it
    // Validate frameA exists
    if (!c.frameA || !validFrameIds.has(c.frameA)) {
      warnings.push(`Regel "${c.userLabel || c.type}": Bild A nicht gefunden, entfernt.`);
      return false;
    }
    // Validate frameB if present
    if (c.frameB) {
      if (!validFrameIds.has(c.frameB)) {
        warnings.push(`Regel "${c.userLabel || c.type}": Bild B nicht gefunden, entfernt.`);
        return false;
      }
    } else {
      c.frameB = null; // normalize empty string to null
    }
    // frameC / frameD (EQUAL_GAPS_*, SYMMETRIC_H axis frame)
    for (const k of ['frameC', 'frameD']) {
      if (!c[k]) { delete c[k]; continue; }
      if (!validFrameIds.has(c[k])) {
        warnings.push(`Regel "${c.userLabel || c.type}": Bild ${k.slice(-1)} nicht gefunden, entfernt.`);
        return false;
      }
    }
    if ((c.type === 'EQUAL_GAPS_H' || c.type === 'EQUAL_GAPS_V') && (!c.frameB || !c.frameC || !c.frameD)) {
      warnings.push(`Regel "${c.userLabel || c.type}": unvollständig, entfernt.`);
      return false;
    }
    if (c.type === 'MIN_DIST_EDGE' && !['top', 'bottom', 'left', 'right'].includes(c.edge)) c.edge = 'top';
    c.priority = _safeInt(c.priority, 1, 3, 2);
    c.value    = _safeNum(c.value, -10000, 10000, 0);
    c.enabled  = c.enabled !== false;
    c.userLabel = _safeStr(c.userLabel, '');
    return true;
  });

  // --- Guides ---
  const validGuideIds = new Set();
  d.guides = (d.guides || []).filter(g => {
    if (!g || !g.id) { warnings.push('Hilfslinie ohne ID entfernt.'); return false; }
    g.name = _safeStr(g.name, '');
    if (!g.orientation || !['horizontal','vertical'].includes(g.orientation)) {
      g.orientation = 'horizontal';
    }
    const maxPos = g.orientation === 'horizontal' ? d.wall.height : d.wall.width;
    g.position = _safeNum(g.position, -PLACE_CM, PLACE_CM, maxPos / 2);
    g.visible  = g.visible !== false;
    g.locked   = !!g.locked;
    g.type     = _safeStr(g.type, 'custom');
    if (!g.color || typeof g.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(g.color)) g.color = null; // let renderer pick from type
    validGuideIds.add(g.id);
    return true;
  });

  // --- Groups --- (the ones of a variant or a closed wall come through here too)
  if (d.groups !== undefined) d.groups = (Array.isArray(d.groups) ? d.groups : []).filter(g => {
    if (!g || typeof g !== 'object' || !g.id || !Array.isArray(g.frameIds)) return false;
    g.frameIds = [...new Set(g.frameIds)].filter(id => validFrameIds.has(id));
    g.name   = _safeStr(g.name, 'Gruppe');
    g.color  = /^#[0-9a-fA-F]{6}$/.test(g.color || '') ? g.color : '#4361ee';
    g.locked = !!g.locked;
    return g.frameIds.length >= 2;                                   // as cleanupInvalidGroups does
  });

  // --- Picture pool ---
  if (d.imageAssets !== undefined) d.imageAssets = (Array.isArray(d.imageAssets) ? d.imageAssets : []).filter(a => {
    if (!a || typeof a !== 'object' || !a.id) return false;
    a.fileName    = _safeStr(a.fileName, '');
    a.displayName = _safeStr(a.displayName, a.fileName);
    return true;
  });

  // --- Guide Locks ---
  d.guideLocks = (d.guideLocks || []).filter(l => {
    if (!l || !l.id) { warnings.push('Fixierung ohne ID entfernt.'); return false; }
    if (!l.frameId || !validFrameIds.has(l.frameId)) {
      warnings.push('Fixierung: Bild nicht gefunden, entfernt.');
      return false;
    }
    if (!l.guideId || !validGuideIds.has(l.guideId)) {
      warnings.push('Fixierung: Hilfslinie nicht gefunden, entfernt.');
      return false;
    }
    const validSnaps = ['left','right','top','bottom','centerX','centerY','drillPointX','drillPointY'];
    if (!l.snapPoint || !validSnaps.includes(l.snapPoint)) {
      warnings.push('Fixierung: Ungültiger Snap-Punkt, entfernt.');
      return false;
    }
    l.enabled = l.enabled !== false;
    return true;
  });

  // --- Decisions (conflict-resolution log) ---
  // Archival record: keep every well-formed entry, even if the rules or
  // frames it mentions were deleted later.
  d.decisions = (Array.isArray(d.decisions) ? d.decisions : []).filter(x => {
    if (!x || typeof x !== 'object' || !x.id) { warnings.push('Entscheidung ohne ID entfernt.'); return false; }
    x.chosen = _safeStr(x.chosen, '');
    if (!Array.isArray(x.conflict)) x.conflict = [];
    if (!Array.isArray(x.consequences)) x.consequences = [];
    return true;
  });

  // --- Counter reconciliation ---
  // Ensure nextId counters are higher than any existing ID to prevent collisions
  d.nextFrameId      = _reconcileCounter(d.nextFrameId,      d.frames,      'f');
  d.nextConstraintId = _reconcileCounter(d.nextConstraintId, d.constraints, 'c');
  d.nextTypeId       = _reconcileCounter(d.nextTypeId,       d.frameTypes,  'ft');
  d.nextGuideId      = _reconcileCounter(d.nextGuideId,      d.guides,      'g');
  d.nextGuideLockId  = _reconcileCounter(d.nextGuideLockId,  d.guideLocks,  'gl');

  // --- Layout variants (variants.js) ---
  // Inactive layouts get the same cleaning; ids stay below the counters.
  if (window.WandVariants && Array.isArray(d.variants)) {
    WandVariants.sanitize(d, WandProjects.sanitizeProjectState, warnings);
  }

  // --- Rooms and walls (walls.js) ---
  // Closed walls get the same cleaning (the call below recurses once per
  // wall; a wall's own data has no `walls`, so it ends there).
  if (window.WandWalls && Array.isArray(d.walls)) {
    WandWalls.sanitize(d, WandProjects.sanitizeProjectState, warnings);
  }

  return { warnings };
};

// --- Sanitization helpers ---

function _safeNum(val, min, max, fallback) {
  const n = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(n) || !isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function _safeInt(val, min, max, fallback) {
  const n = typeof val === 'number' ? Math.round(val) : parseInt(val, 10);
  if (isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function _safeStr(val, fallback) {
  return (val != null && typeof val === 'string') ? val : fallback;
}

function _reconcileCounter(current, items, prefix) {
  let max = current || 1;
  for (const item of items) {
    if (item.id && typeof item.id === 'string' && item.id.startsWith(prefix)) {
      const num = parseInt(item.id.slice(prefix.length), 10);
      if (!isNaN(num) && num >= max) max = num + 1;
    }
  }
  return max;
}

// ---------------------------------------------------------------------------
// PROJECT ACTIONS
// ---------------------------------------------------------------------------

/** An empty wall, nothing of the project that was open. */
WandProjects._clearState = function() {
  WandProjects._opened++;
  if (window.WandWays && WandWays.forget) WandWays.forget();      // what was confirmed for the pictures of the last project (home-export.js)
  // Reset state
  state.wall = { width: 430, height: 242, zones: [], datums: [], hanging: { method: 'drill', railYCm: 3, cordMaxKg: null, railMaxKgPerM: null } };
  state.frameTypes = [];
  state.frames = [];
  state.imageAssets = [];             // the pool belongs to the project, with its pictures
  state.constraints = [];
  state.guides = [];
  state.guideLocks = [];
  state.decisions = [];
  state.groups = [];
  state.variants = [];
  state.activeVariantId = null;
  state.rooms = [];
  state.walls = [];
  state.activeWallId = null;
  state.nextFrameId = 1;
  state.nextConstraintId = 1;
  state.nextTypeId = 1;
  state.nextGuideId = 1;
  state.nextGuideLockId = 1;
  state.selectedFrameId = null;
  state.selectedFrameIds = new Set();
  state.selectedGuideId = null;
  state.drag = null;
  state.marquee = null;
  state.violations = [];
  if (window.letGoOfZone) letGoOfZone();
  if (window.clearSmartSpacingFull) clearSmartSpacingFull();
};

WandProjects.createNewProject = function() {
  WandProjects.ensureProjectState();
  if (!WandPlan.allowNewProject()) return false;

  // Ask for project name
  const name = prompt('Name für das neue Projekt:', 'Unbenanntes Projekt');
  if (name === null) return false; // cancelled

  WandProjects._clearState();

  // Update wall inputs
  document.getElementById('wall-width').value = 430;
  document.getElementById('wall-height').value = 242;

  // Project metadata
  const id = WandProjects._generateId();
  state.project.currentProjectId = id;
  state.project.currentProjectName = name.trim() || 'Unbenanntes Projekt';
  state.project.lastSavedAt = null;
  state.project._createdAt = new Date().toISOString();

  // Reset history (saveToHistory marks dirty, we override after)
  state.history = []; if (window.forgetVariantHistories) forgetVariantHistories();
  state.historyIndex = -1;
  if (window.saveToHistory) saveToHistory();
  state.project.isDirty = false;

  // Refresh UI
  if (window.fitView) fitView();
  if (window.refreshAll) refreshAll();
  WandProjects.updateProjectHeader();
  if (window.populateTypeSelects) populateTypeSelects();

  // Save immediately so it appears in list. Where the app saves by itself: its quiet way, a full storage is told by the app.
  if (window.WandAutosave && WandAutosave.on()) { WandProjects.markProjectDirty(); WandAutosave.flush(); }
  else WandProjects.saveCurrentProject();

  return true;
};

WandProjects.saveCurrentProject = function() {
  WandProjects.ensureProjectState();
  const p = state.project;

  // If no project id, this is a first-time save
  if (!p.currentProjectId) {
    return WandProjects.saveCurrentProjectAs();
  }
  if (window.WandAutosave && WandAutosave.refuse()) return false;      // another window or a newer version saved it: the question is open

  try {
    const project = WandProjects.serializeCurrentProject();
    project.id = p.currentProjectId;
    project.name = p.currentProjectName;
    WandProjects.saveProject(project);

    // Update state
    WandProjects._newerId = null;
    p.isDirty = false;
    p.lastSavedAt = new Date().toISOString();
    WandProjects.setLastProjectId(p.currentProjectId);
    WandProjects.updateProjectHeader();
    WandProjects._showToast('Projekt gespeichert.');
    return true;
  } catch(e) {
    console.error('Speichern fehlgeschlagen:', e);
    return false;
  }
};

/** Somebody asks for saving (key, project list, question before leaving): where the app saves by itself, its way (autosave.js). */
WandProjects.saveNow = function() {
  if (window.WandAutosave && WandAutosave.on()) return WandAutosave.now();
  const gap = WandRoomUI.gap(), corner = WandRoomUI.pending();
  if (!WandAutosave.take()) return false;                              // what stands in the field somebody is in counts, the open sheet of a corner as well; refused, the field, the sheet or a message says why (SV-2)
  const saved = WandProjects.saveCurrentProject();
  if (saved && corner) WandProjects._showToast(WandRoomUI.savedText(gap));
  return saved;
};

WandProjects.saveCurrentProjectAs = function(nameArg) {
  WandProjects.ensureProjectState();
  // A first save is never refused (it would lose work); a second project is.
  if (state.project.currentProjectId && !WandPlan.allowNewProject()) return false;
  const currentName = state.project.currentProjectName || 'Unbenanntes Projekt';
  const name = nameArg || prompt('Name für das Projekt:', currentName);
  if (name === null) return false; // cancelled

  // A copy, not the first save: as with "Duplizieren" it hangs nowhere yet (HK-3). What was done on the wall stays in the first project, so that one is saved before.
  if (state.project.currentProjectId) {
    if (WandAutosave.on() && WandProjects.hasUnsavedChanges() && !WandAutosave.now()) return false;
    WandMounting.clear(state);
    if (window.render) render();
  }

  const id = WandProjects._generateId();
  state.project.currentProjectId = id;
  state.project.currentProjectName = name.trim() || 'Unbenanntes Projekt';
  state.project._createdAt = new Date().toISOString();

  return WandProjects.saveCurrentProject();
};

WandProjects.duplicateCurrentProject = function() {
  WandProjects.ensureProjectState();
  if (!WandPlan.allowNewProject()) return false;
  const currentName = state.project.currentProjectName || 'Unbenanntes Projekt';
  const copyName = prompt('Name für die Kopie:', currentName + ' Kopie');
  if (copyName === null) return false;

  const id = WandProjects._generateId();
  state.project.currentProjectId = id;
  state.project.currentProjectName = copyName.trim() || currentName + ' Kopie';
  WandMounting.clear(state);                           // the copy hangs nowhere yet
  state.project._createdAt = new Date().toISOString();

  // Reset history to single baseline (saveToHistory marks dirty, saveCurrentProject marks clean)
  state.history = []; if (window.forgetVariantHistories) forgetVariantHistories();
  state.historyIndex = -1;
  if (window.saveToHistory) saveToHistory();

  const result = WandProjects.saveCurrentProject();
  if (result) {
    WandProjects._showToast('Kopie erstellt und geöffnet.');
  }
  return result;
};

/** @param {{stay?:boolean}} [how]  stay: the newer state of the project that is open; the wall and the idea on screen stay open, if it still has them */
WandProjects.openProject = function(projectId, { stay = false } = {}) {
  WandProjects.ensureProjectState();
  const at = stay && state.project.currentProjectId === projectId ? { wall: state.activeWallId || null, idea: state.activeVariantId || null } : null;

  const project = WandProjects.loadProject(projectId);
  if (!project) {
    alert('Projekt konnte nicht geladen werden.');
    return false;
  }

  const v = WandProjects.validateProjectData(project);
  if (!v.valid) {
    alert('Ungültige Projektdaten: ' + v.reason);
    return false;
  }

  // Sanitize state data before restoring
  const sanitizeResult = WandProjects.sanitizeProjectState(project.state);
  if (sanitizeResult.warnings.length > 0) {
    console.warn('Projekt-Bereinigung:', sanitizeResult.warnings);
    WandProjects._showToast(`Projekt bereinigt (${sanitizeResult.warnings.length} Problem${sanitizeResult.warnings.length > 1 ? 'e' : ''} behoben).`);
  }
  if (project._newerSchema) {
    WandProjects._showToast('Dieses Projekt stammt aus einer neueren App-Version. Beim Speichern können neuere Daten verloren gehen.');
  }

  if (at) WandProjects._goTo(project.state, at);

  // Restore state
  WandProjects.restoreProjectToState(project);

  // Set project metadata
  state.project.currentProjectId = project.id;
  state.project.currentProjectName = project.name || 'Unbenanntes Projekt';
  state.project.lastSavedAt = project.updatedAt || null;
  state.project._createdAt = project.createdAt;
  WandProjects._stored = { id: project.id, at: WandProjects._storedAt(projectId) || '' };
  WandProjects._newerId = project._newerSchema ? project.id : null;

  // Reset history (saveToHistory will mark dirty, we override below)
  state.history = []; if (window.forgetVariantHistories) forgetVariantHistories();
  state.historyIndex = -1;
  if (window.saveToHistory) saveToHistory();
  state.project.isDirty = false;

  // Auto-migrate legacy base64 images to IndexedDB (non-blocking).
  // After migration, re-save the project so future loads are fast + lightweight.
  // Not for a project of a newer version: nobody asked for that saving.
  if (window.WandLocalImages && !project._newerSchema) {
    const legacyCount = WandWalls.allFrames(state).filter(f => f && f.imageDataUrl && !f.imageId).length;
    if (legacyCount > 0) {
      let notStored = 0;
      WandLocalImages.migrateAllFrameImages(project.id, () => { notStored++; })
        .then(count => {
          if (state.project.currentProjectId !== project.id) return;      // another project opened meanwhile
          if (count > 0) {
            console.log(`[Migration] Migrated ${count} legacy images to IndexedDB`);
            // Re-save so the heavy base64 data is no longer in localStorage. Where the app saves by itself: its quiet way,
            // and not behind another window: nobody changed anything here, so nobody is asked.
            if (!(window.WandAutosave && WandAutosave.on())) WandProjects.saveCurrentProject();
            else if (!WandAutosave.why()) WandProjects.markProjectDirty();
            // Re-render with Object URLs
            if (window.render) render();
            if (!notStored) WandProjects._showToast(`${count} Bild${count > 1 ? 'er' : ''} lokal optimiert.`);
          }
          if (notStored) WandProjects._showToast(`${WandLocalImages.STORE_FULL} Deine Bilder bleiben im Projekt.`);
        })
        .catch(err => {
          console.warn('[Migration] Legacy image migration failed:', err);
          // Not fatal — images remain as base64 fallback
        });
    }
  }

  // Refresh everything
  if (window.letGoOfZone) letGoOfZone();                   // a thing of the project that was open
  if (window.fitView) fitView();
  if (window.refreshAll) refreshAll();
  WandProjects.updateProjectHeader();
  if (window.populateTypeSelects) populateTypeSelects();
  WandProjects.setLastProjectId(projectId);

  return true;
};

WandProjects.renameCurrentProject = function(nameArg) {
  WandProjects.ensureProjectState();
  const currentName = state.project.currentProjectName || 'Unbenanntes Projekt';
  const name = nameArg || prompt('Neuer Projektname:', currentName);
  if (name === null || name.trim() === '') return false;

  state.project.currentProjectName = name.trim();
  WandProjects.markProjectDirty();
  WandProjects.updateProjectHeader();
  // Auto-save on rename
  WandProjects.saveCurrentProject();
  return true;
};

// ---------------------------------------------------------------------------
// DUPLICATE FROM INDEX (without opening)
// ---------------------------------------------------------------------------

WandProjects.duplicateProjectById = function(projectId) {
  if (!WandPlan.allowNewProject()) return false;
  const src = WandProjects.loadProject(projectId);
  if (!src) return false;

  const copyName = prompt('Name für die Kopie:', (src.name || 'Projekt') + ' Kopie');
  if (copyName === null) return false;

  const newId = WandProjects._generateId();
  const now = new Date().toISOString();
  const copy = {
    ...JSON.parse(JSON.stringify(src)),
    id: newId,
    name: copyName.trim() || src.name + ' Kopie',
    createdAt: now,
    updatedAt: now,
  };
  WandMounting.clear(copy.state);                      // the copy hangs nowhere yet
  WandProjects.saveProject(copy);
  WandProjects._showToast('Projekt dupliziert.');
  return true;
};

// ---------------------------------------------------------------------------
// DIRTY STATE
// ---------------------------------------------------------------------------

WandProjects.markProjectDirty = function() {
  WandProjects.ensureProjectState();
  if (window.WandAutosave) WandAutosave.touch();
  if (!state.project.isDirty) {
    state.project.isDirty = true;
    WandProjects.updateProjectHeader();
  }
};

WandProjects.markProjectClean = function() {
  WandProjects.ensureProjectState();
  state.project.isDirty = false;
  WandProjects.updateProjectHeader();
};

WandProjects.hasUnsavedChanges = function() {
  WandProjects.ensureProjectState();
  return state.project.isDirty;
};

// ---------------------------------------------------------------------------
// UNSAVED CHANGES GUARD
// ---------------------------------------------------------------------------

/**
 * Unsaved changes before opening or making another project: one question
 * with three answers (save, discard, back). `done` gets 'proceed' (nothing
 * unsaved), 'saved', 'discard' or 'cancel'.
 */
WandProjects.confirmDiscardChanges = function(actionLabel, done) {
  if (window.WandAutosave) WandAutosave.flush();                    // saves by itself: the question is left for when that fails
  if (!WandProjects.hasUnsavedChanges()) { done('proceed'); return; }
  // A failed save (storage full, name prompt cancelled) must not let the
  // caller go on and replace the unsaved work.
  const save = () => done(WandProjects.saveNow() ? 'saved' : 'cancel');
  if (WandDialogs._stubbed()) {                                    // a test's window.confirm: the two questions of the browser box
    if (window.confirm('Möchtest du vor dem ' + (actionLabel || 'Fortfahren') + ' speichern?')) save();
    else done(window.confirm('Änderungen wirklich verwerfen?') ? 'discard' : 'cancel');
    return;
  }
  WandDialogs.ask('Möchtest du sie vor dem ' + (actionLabel || 'Fortfahren') + ' speichern?',
    { title: 'Du hast ungespeicherte Änderungen', buttons: [{ id: 'discard', label: 'Nicht speichern', kind: 'danger' }, { id: 'save', label: 'Speichern', kind: 'primary' }] },
    a => { if (a === 'save') save(); else done(a); });
};

// ---------------------------------------------------------------------------
// THUMBNAIL
// ---------------------------------------------------------------------------

WandProjects.generateProjectThumbnail = function() {
  // Generate a tiny SVG thumbnail from current wall/frame state
  try {
    const s = window.state;
    if (!s || !s.frames || s.frames.length === 0) return null;

    const w = s.wall.width;
    const h = s.wall.height;
    const scale = 120 / Math.max(w, h);
    const svgW = Math.round(w * scale);
    const svgH = Math.round(h * scale);

    let rects = '';
    for (const f of s.frames) {
      const x = Math.round(f.x * scale);
      const y = Math.round(f.y * scale);
      const fw = Math.round(f.width * scale);
      const fh = Math.round(f.height * scale);
      rects += `<rect x="${x}" y="${y}" width="${fw}" height="${fh}" fill="${f.color}" opacity="0.7" rx="1"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">` +
      `<rect width="${svgW}" height="${svgH}" fill="#f5f5f5" rx="2"/>` +
      rects + '</svg>';

    return 'data:image/svg+xml;base64,' + btoa(svg);
  } catch(e) {
    return null;
  }
};

// ---------------------------------------------------------------------------
// TOAST
// ---------------------------------------------------------------------------

WandProjects._showToast = function(msg) {
  // Shared app toast (image-strip-toast.js); the own node is the fallback.
  if (window.showAppToast) { showAppToast(msg); return; }
  let toast = document.getElementById('project-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'project-toast';
    toast.className = 'project-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(WandProjects._toastTimer);
  WandProjects._toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
};

// ---------------------------------------------------------------------------
// STORAGE ERROR
// ---------------------------------------------------------------------------

WandProjects._handleStorageError = function(e) {
  if (WandProjects._quiet) throw e;                                 // the caller says it itself, once
  if (e && e.name === 'QuotaExceededError') {
    alert(
      'Das Projekt ist zu gross für den lokalen Browser-Speicher.\n\n' +
      'Bitte entferne grosse Bilder oder exportiere das Projekt als Datei.'
    );
  } else {
    console.error('localStorage-Fehler:', e);
    alert('Fehler beim Speichern: ' + (e ? e.message : 'Unbekannter Fehler'));
  }
};

// ---------------------------------------------------------------------------
// PROJECT HEADER UI
// ---------------------------------------------------------------------------

/** "Gespeichert: 14:05"; "Nicht gespeichert" while saving by itself does not work; '' before the first time. */
WandProjects.savedText = function() {
  if (window.WandAutosave && WandAutosave._stopped) return 'Nicht gespeichert';
  const at = state.project && state.project.lastSavedAt;
  return at ? 'Gespeichert: ' + new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
};

WandProjects.updateProjectHeader = function() {
  WandProjects.ensureProjectState();
  const p = state.project;

  const nameEl = document.getElementById('project-name-display');
  const dirtyEl = document.getElementById('project-dirty-dot');
  const savedEl = document.getElementById('project-last-saved');

  if (nameEl) {
    nameEl.textContent = p.currentProjectName || 'Unbenanntes Projekt';
    nameEl.title = 'Doppelklick zum Umbenennen';
  }
  // Saving by itself (autosave.js): the dot and the words only say when that does not work.
  const auto = !!(window.WandAutosave && WandAutosave.on());
  if (auto && !p.isDirty) WandAutosave._stopped = WandAutosave._told = null;
  const failed = auto && !!WandAutosave._stopped;
  if (dirtyEl) {
    dirtyEl.style.display = (auto ? failed : p.isDirty) ? 'inline' : 'none';
  }
  if (savedEl) {
    savedEl.textContent = WandProjects.savedText();
    savedEl.style.display = savedEl.textContent ? 'inline' : 'none';
  }
  if (window.WandAutosave) WandAutosave.sign(failed);
  if (window.WandHome && WandHome.savedMark) WandHome.savedMark();

  // Update save button state
  const btnSave = document.getElementById('btn-project-save');
  if (btnSave) {
    btnSave.disabled = !p.isDirty && !!p.currentProjectId;
  }
};

// ---------------------------------------------------------------------------
// PROJECT MANAGER MODAL
// ---------------------------------------------------------------------------

WandProjects.openProjectManagerModal = function() {
  let overlay = document.getElementById('project-manager-overlay');
  if (!overlay) return;
  if (window.WandOrt && WandOrt.projects && WandOrt.projects()) return;      // Zuhause: a page of the sheet
  overlay.style.display = 'flex';                             // first: a question of the saving then waits for the list to close
  if (window.WandAutosave) WandAutosave.flush();              // the list shows, and copies, the present state
  WandProjects.renderProjectManagerList();
  // Update storage info (non-blocking)
  WandProjects.updateStorageInfo();
};

WandProjects.closeProjectManagerModal = function() {
  const overlay = document.getElementById('project-manager-overlay');
  if (overlay) overlay.style.display = 'none';
};

WandProjects.renderProjectManagerList = function() {
  const container = document.getElementById('project-manager-list');
  if (!container) return;

  const index = WandProjects.getProjectIndex();
  WandProjects.ensureProjectState();
  const currentId = state.project.currentProjectId;
  const had = container.contains(document.activeElement) && document.activeElement.closest('.pm-item'), nth = had ? [...had.querySelectorAll('button')].indexOf(document.activeElement) : -1;      // the keyboard stays where it was

  if (index.length === 0) {
    container.innerHTML = '<div class="pm-empty">Noch keine gespeicherten Projekte.</div>';
    return;
  }

  // Sort by updatedAt descending
  index.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  let html = '';
  for (const entry of index) {
    const isCurrent = entry.id === currentId;
    const updatedStr = entry.updatedAt ? new Date(entry.updatedAt).toLocaleString('de-DE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }) : '–';

    const thumbHtml = entry.thumbnailDataUrl
      ? `<img src="${_escHtml(entry.thumbnailDataUrl)}" class="pm-thumb" alt="">`
      : `<div class="pm-thumb pm-thumb-empty">${WandIcons.svg('plan', 26)}</div>`;

    html += `<div class="pm-item${isCurrent ? ' pm-item-current' : ''}" data-project-id="${_escHtml(entry.id)}">
      ${thumbHtml}
      <div class="pm-item-info">
        <div class="pm-item-name">${_escHtml(entry.name || 'Unbenannt')}${isCurrent ? ' <span class="pm-current-badge">Aktuell</span>' : ''}</div>
        <div class="pm-item-meta">${updatedStr} · ${entry.frameCount === 1 ? '1 Bild' : `${Number(entry.frameCount) || 0} Bilder`}</div>
      </div>
      <div class="pm-item-actions">
        ${!isCurrent ? `<button class="btn btn-small btn-secondary pm-btn" onclick="WandProjects._pmOpen(${jsArg(entry.id)})">Öffnen</button>` : ''}
        <button class="btn btn-small btn-secondary pm-btn" onclick="WandProjects._pmDuplicate(${jsArg(entry.id)})">${WandPlan.isFree() && index.length >= WandPlan.FREE.projects ? WandIcons.svg('lock', 14) + ' ' : ''}Duplizieren</button>
        <button class="btn btn-small btn-secondary pm-btn" onclick="WandProjects._pmRename(${jsArg(entry.id)})">Umbenennen</button>
        <button class="btn btn-small btn-danger pm-btn" onclick="WandProjects._pmDelete(${jsArg(entry.id)})">Löschen</button>
      </div>
    </div>`;
  }
  container.innerHTML = html;
  if (had) container.querySelectorAll(`[data-project-id="${CSS.escape(had.dataset.projectId)}"] button`)[nth]?.focus({ preventScroll: true });
};

// Manager actions
WandProjects._pmOpen = function(id) {
  WandProjects.confirmDiscardChanges('Laden', result => {
    if (result === 'cancel') return;
    WandProjects.openProject(id);
    WandProjects.closeProjectManagerModal();
  });
};

WandProjects._pmDuplicate = function(id) {
  WandProjects.duplicateProjectById(id);
  WandProjects.renderProjectManagerList();
};

WandProjects._pmRename = function(id) {
  const index = WandProjects.getProjectIndex();
  const entry = index.find(p => p.id === id);
  if (!entry) return;

  const name = prompt('Neuer Projektname:', entry.name);
  if (name === null || name.trim() === '') return;

  // Update the full project
  const project = WandProjects.loadProject(id);
  if (!project) return;
  project.name = name.trim();
  project.updatedAt = new Date().toISOString();
  const known = WandProjects._stored, behind = WandProjects.changedElsewhere();
  WandProjects.saveProject(project);
  if (behind) WandProjects._stored = known;                   // only the name is new here: the plan on screen is still the older one

  // If this is the current project, update state too
  WandProjects.ensureProjectState();
  if (state.project.currentProjectId === id) {
    state.project.currentProjectName = name.trim();
    WandProjects.updateProjectHeader();
  }

  WandProjects.renderProjectManagerList();
  WandProjects._showToast('Projekt umbenannt.');
};

WandProjects._pmDelete = function(id) {
  WandDialogs.confirm('Projekt und seine Bilder löschen?\n\nDas lässt sich nicht rückgängig machen.', { ok: 'Projekt löschen', danger: true }, () => WandProjects._pmDeleteNow(id));
};

WandProjects._pmDeleteNow = function(id) {

  WandProjects.ensureProjectState();
  const wasCurrent = state.project.currentProjectId === id;

  if (wasCurrent) { WandProjects._clearState(); state.history = []; if (window.forgetVariantHistories) forgetVariantHistories(); state.historyIndex = -1; }      // nothing of it stays on screen or in undo
  WandProjects.deleteProject(id).then(n => {
    WandProjects.updateStorageInfo();
    if (n === null) WandProjects._showToast('Projekt gelöscht. Seine Bilder werden entfernt, sobald du die App das nächste Mal nur in einem Fenster öffnest.');
  });

  if (wasCurrent) {
    // Load another project or create empty
    const remaining = WandProjects.getProjectIndex();
    if (remaining.length > 0) {
      WandProjects.openProject(remaining[0].id);
    } else {
      // Reset to empty
      state.project.currentProjectId = null;
      state.project.currentProjectName = 'Unbenanntes Projekt';
      state.project.isDirty = false;
      state.project.lastSavedAt = null;
      WandProjects.setLastProjectId(null);
      saveToHistory();
      state.project.isDirty = false;
      refreshAll();
      if (window.WandImagePool) WandImagePool.renderStrip();
      fitView();
      WandProjects.updateProjectHeader();
    }
  }

  WandProjects.renderProjectManagerList();
  if (window.WandAutosave && WandAutosave._stopped === 'full') WandAutosave.touch();      // there may be room now: not only after ten seconds
  WandProjects._showToast('Projekt gelöscht.');
};

// ---------------------------------------------------------------------------
// IMPORT / EXPORT FILE
// ---------------------------------------------------------------------------

WandProjects.exportProjectFile = function() {
  WandProjects.ensureProjectState();
  // Save current state first
  const project = WandProjects.serializeCurrentProject();
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (project.name || 'projekt').replace(/[^a-zA-Z0-9äöüÄÖÜß_\- ]/g, '').replace(/\s+/g, '-');
  a.href = url;
  a.download = safeName + `.${WandBrand.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  WandProjects._showToast('Projekt exportiert.');
};

/** Read and clean a file somebody chose. A file that cannot be read (moved, stick removed, still in a cloud) is an error in plain words. */
WandProjects._readFile = function(file) {
  const read = WandProjects._read(file);
  return window.Wand3D && Wand3D.waits ? Wand3D.waits(read, 'Die Datei wird gelesen.') : read;
};
WandProjects._read = async function(file) {
  let text;
  try { text = await file.text(); }
  catch (err) { throw new Error('Die Datei lässt sich nicht lesen. Prüfe, ob sie noch da ist, und wähle sie noch einmal aus.', { cause: err }); }
  return WandProjects.cleanFile(JSON.parse(text));
};

WandProjects.importProjectFile = function() {
  if (!WandPlan.allowNewProject()) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';                                    // also the old ".wandkomposition.json": the last part counts
  input.onchange = async function(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      WandProjects._showToast('Die Datei wird gelesen …');      // with pictures it can be large
      const project = await WandProjects._readFile(file);
      if (project && project._format === 'wandkomposition-backup') { await WandProjects._restoreBackup(project); return; }      // "Mit Bildern sichern" made it (SF-1)
      const v = WandProjects.validateProjectData(project);
      if (!v.valid) {
        alert('Ungültige Projektdatei: ' + v.reason);
        return;
      }

      // Migrate, sanitize, and assign new ID
      const migrated = WandProjects.migrateProjectData(project);
      const sanitizeResult = WandProjects.sanitizeProjectState(migrated.state);
      if (sanitizeResult.warnings.length > 0) {
        console.warn('Import-Bereinigung:', sanitizeResult.warnings);
      }
      migrated.id = WandProjects._generateId();
      migrated.updatedAt = new Date().toISOString();

      WandProjects.saveProject(migrated);

      // Ask if user wants to open it
      WandDialogs.confirm('Projekt „' + migrated.name + '“ importiert. Jetzt öffnen?', { ok: 'Öffnen', cancel: 'Später' }, () => WandProjects.confirmDiscardChanges('Laden', result => {
        if (result !== 'cancel') WandProjects.openProject(migrated.id);
      }));

      WandProjects.renderProjectManagerList();
    } catch(err) {
      alert('Fehler beim Importieren: ' + err.message);
    }
  };
  input.click();
};

// ---------------------------------------------------------------------------
// BACKUP EXPORT / IMPORT (with images)
// ---------------------------------------------------------------------------

/** Pictures that lie in the project itself, not in a file of their own: a browser without a picture store keeps them there. */
const _insidePictures = project => new Set(WandWalls.allFrames(project.state).filter(f => f && f.imageDataUrl && !f.imageId).map(f => f.imageDataUrl)).size;
/** How many pictures the project refers to that are not among `ids`. */
const _picturesGone = (project, ids) => [...new Set(WandProjects._imageIdsIn(JSON.stringify(project)))].filter(id => !ids.includes(id)).length;
const _goneText = n => (n === 1 ? '1 Bild fehlt in der Datei.' : `${n} Bilder fehlen in der Datei.`);

/** @param {{plain?:boolean}} [how]  plain: asked for in the question about a full storage, answered in its words (autosave.js) */
WandProjects.exportBackup = async function({ plain = false } = {}) {
  if (!window.WandLocalImages) {
    alert('Backup-Funktion benötigt IndexedDB (nicht verfügbar in diesem Browser).');
    return;
  }
  WandProjects.ensureProjectState();

  try {
    WandProjects._showToast(plain ? 'Dein Projekt wird als Datei gesichert …' : 'Backup wird erstellt…');
    const project = WandProjects.serializeCurrentProject();
    const backup = await WandLocalImages.exportProjectBackup(project);
    const json = JSON.stringify(backup);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (project.name || 'projekt').replace(/[^a-zA-Z0-9äöüÄÖÜß_\- ]/g, '').replace(/\s+/g, '-');
    a.href = url;
    a.download = safeName + '.wandbackup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    const imgCount = backup.images.length + _insidePictures(project);
    // A picture whose file is gone from this browser is not in there: say so, or somebody relies on it (SF-3).
    const gone = _picturesGone(project, backup.images.map(q => q.id));
    if (plain && gone) { WandProjects._showToast(gone === 1 ? 'Dein Projekt ist gesichert, aber 1 Bild fehlt in der Datei.' : `Dein Projekt ist gesichert, aber ${gone} Bilder fehlen in der Datei.`); return; }
    if (plain) { WandProjects._showToast(imgCount ? `Dein Projekt ist mit ${imgCount} ${imgCount === 1 ? 'Bild' : 'Bildern'} als Datei gesichert.` : 'Dein Projekt ist als Datei gesichert.'); return; }
    const sizeStr = _formatBackupSize(json.length);
    WandProjects._showToast(`Backup exportiert (${imgCount} Bild${imgCount !== 1 ? 'er' : ''}, ${sizeStr}).${gone ? ` ${_goneText(gone)}` : ''}`);
  } catch (err) {
    console.error('[Backup] Export failed:', err);
    alert('Backup-Export fehlgeschlagen: ' + err.message);
  }
};

WandProjects.importBackup = function() {
  if (!WandPlan.allowNewProject()) return;
  if (!window.WandLocalImages) {
    alert('Backup-Funktion benötigt IndexedDB (nicht verfügbar in diesem Browser).');
    return;
  }

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.wandbackup.json';
  input.onchange = async function(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      WandProjects._showToast('Backup wird geladen…');
      const backup = await WandProjects._readFile(file);      // project AND pictures: their ids belong together

      // Check format
      if (backup._format !== 'wandkomposition-backup') {
        alert('Keine gültige Backup-Datei. Verwende "Projekt importieren" für normale Projektdateien.');
        return;
      }
      await WandProjects._restoreBackup(backup);
    } catch (err) {
      console.error('[Backup] Import failed:', err);
      alert('Backup-Import fehlgeschlagen: ' + err.message);
    }
  };
  input.click();
};

/** Store what a backup holds, pictures first, as a project of its own, and ask whether to open it. `backup`: read and cleaned (cleanFile). */
WandProjects._restoreBackup = async function(backup) {
  if (!window.WandLocalImages) {
    alert('Backup-Funktion benötigt IndexedDB (nicht verfügbar in diesem Browser).');
    return;
  }
  const stored = [];                                           // the pictures written so far
  try {
    // Before the pictures are stored: a refused file leaves nothing behind
    const v = WandProjects.validateProjectData(backup.project);
    if (!v.valid) {
      alert('Ungültige Projektdaten im Backup: ' + v.reason);
      return;
    }

    const put = WandLocalImages.importProjectBackup(backup, stored), project = await (window.Wand3D && Wand3D.waits ? Wand3D.waits(put, 'Die Bilder werden gespeichert.') : put);

    // Migrate + sanitize
    const migrated = WandProjects.migrateProjectData(project);
    const sanitizeResult = WandProjects.sanitizeProjectState(migrated.state);
    if (sanitizeResult.warnings.length > 0) {
      console.warn('Backup-Bereinigung:', sanitizeResult.warnings);
    }

    // Assign new ID to avoid collisions
    migrated.id = WandProjects._generateId();
    migrated.updatedAt = new Date().toISOString();

    WandProjects._quiet = true;
    try { WandProjects.saveProject(migrated); }
    catch (err) { localStorage.removeItem(_PK.PREFIX + migrated.id); throw err; }      // written, but no room for its line in the list
    finally { WandProjects._quiet = false; }

    // Counted is what is here now, not what the file lists: a damaged picture is left out. The question stays until it is answered, so it says so.
    const imgCount = stored.length + _insidePictures(migrated), gone = _picturesGone(migrated, stored);
    WandProjects._showToast(`Backup importiert (${imgCount} Bild${imgCount !== 1 ? 'er' : ''}).`);

    WandDialogs.confirm('Backup „' + migrated.name + '“ importiert. Jetzt öffnen?' + (gone ? `\n\n${_goneText(gone)}` : ''), { ok: 'Öffnen', cancel: 'Später' }, () => WandProjects.confirmDiscardChanges('Laden', result => {
      if (result !== 'cancel') WandProjects.openProject(migrated.id);
    }));

    WandProjects.renderProjectManagerList();
  } catch (err) {
    console.error('[Backup] Import failed:', err);
    if (stored.length) await WandProjects.removeLooseImages(img => stored.includes(img.id));      // no project names them
    if (err.message === WandLocalImages.STORE_FULL || err.name === 'QuotaExceededError') WandProjects._showToast(`Das Backup wurde nicht importiert. ${WandLocalImages.STORE_FULL}`);
    else alert('Backup-Import fehlgeschlagen: ' + err.message);
  }
};

function _formatBackupSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// ---------------------------------------------------------------------------
// STORAGE MANAGEMENT
// ---------------------------------------------------------------------------

WandProjects.updateStorageInfo = async function() {
  const container = document.getElementById('pm-storage-info');
  if (!container) return;

  if (!window.WandLocalImages) {
    container.style.display = 'none';
    return;
  }

  try {
    const est = await WandLocalImages.estimateStorageUsage();
    // The estimate is about the pictures' store; the plans have a small one of their own. While that one is full, only this is true (SF-4).
    if (window.WandAutosave && WandAutosave._stopped === 'full') {
      const fill = document.getElementById('pm-storage-fill');
      container.style.display = '';
      document.getElementById('pm-storage-text').textContent = 'Voll';
      fill.style.width = '100%'; fill.style.background = '#e53935';
      return;
    }
    if (!est) { container.style.display = 'none'; return; }

    container.style.display = '';
    const textEl = document.getElementById('pm-storage-text');
    const fillEl = document.getElementById('pm-storage-fill');

    const pct = est.quotaBytes > 0 ? Math.min(100, (est.usageBytes / est.quotaBytes) * 100) : 0;
    textEl.textContent = `${est.usageFormatted} / ${est.quotaFormatted}`;
    fillEl.style.width = pct.toFixed(1) + '%';

    // Color the bar based on usage
    if (pct > 80) fillEl.style.background = '#e53935';
    else if (pct > 60) fillEl.style.background = '#FF9800';
    else fillEl.style.background = '';                         // the sheet's own colour (Zuhause has its own)
  } catch (err) {
    console.warn('[Storage] Could not read storage info:', err);
    container.style.display = 'none';
  }
};

WandProjects.cleanupUnusedImages = async function() {
  if (!window.WandLocalImages) return;
  WandProjects.ensureProjectState();

  const projectId = state.project.currentProjectId;
  if (!projectId) {
    WandProjects._showToast('Kein Projekt geladen.');
    return;
  }

  try {
    const elsewhere = await WandProjects.openElsewhere();
    if (elsewhere) {
      WandProjects._showToast('Nichts gelöscht: Schliesse zuerst alle anderen Fenster mit dieser App und bereinige dann noch einmal.');
      return;
    }
    // A browser that cannot tell never tidies at the start either: the button is the only way there, so the user decides.
    if (elsewhere === null && !await new Promise(answer => WandDialogs.confirm('Ist die App nur in diesem Fenster offen?\n\nBilder, die in einem anderen Fenster noch nicht gespeichert sind, gehen beim Bereinigen verloren. Schliesse die anderen Fenster zuerst.',
      { ok: 'Bereinigen', danger: true }, () => answer(true), () => answer(false)))) return;
    const removed = await WandProjects.removeLooseImages(img => img.projectId === projectId);
    if (removed > 0) {
      WandProjects._showToast(`${removed} ungenutzte${removed > 1 ? '' : 's'} Bild${removed > 1 ? 'er' : ''} entfernt.`);
    } else {
      WandProjects._showToast('Keine ungenutzten Bilder gefunden.');
    }
    WandProjects.updateStorageInfo();
  } catch (err) {
    console.error('[Cleanup] Failed:', err);
    WandProjects._showToast('Bereinigung fehlgeschlagen.');
  }
};

// ---------------------------------------------------------------------------
// HTML ESCAPE
// ---------------------------------------------------------------------------

function _escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------------------------------------------------------------------------
// KEYBOARD SHORTCUT (Ctrl+S)
// ---------------------------------------------------------------------------

WandProjects._bindKeyboard = function() {
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key === 's') {
      e.preventDefault();
      WandProjects.saveNow();
    }
    if (ctrl && e.key === 'o') {
      e.preventDefault();
      WandProjects.openProjectManagerModal();
    }
  });
};

// ---------------------------------------------------------------------------
// BEFOREUNLOAD
// ---------------------------------------------------------------------------

WandProjects._bindBeforeUnload = function() {
  window.addEventListener('beforeunload', (e) => {
    if (window.WandAutosave) WandAutosave.flush('all');
    if (WandProjects.hasUnsavedChanges()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
};

// ---------------------------------------------------------------------------
// INIT
// ---------------------------------------------------------------------------

WandProjects.initProjectSystem = function() {
  WandProjects.ensureProjectState();
  WandProjects._bindKeyboard();
  WandProjects._bindBeforeUnload();

  // Bind header buttons
  const btnSave = document.getElementById('btn-project-save');
  if (btnSave) btnSave.addEventListener('click', () => WandProjects.saveNow());

  const btnNew = document.getElementById('btn-project-new');
  if (btnNew) btnNew.addEventListener('click', () => {
    WandProjects.confirmDiscardChanges('Erstellen', result => { if (result !== 'cancel') WandProjects.createNewProject(); });
  });

  const btnProjects = document.getElementById('btn-project-manager');
  if (btnProjects) btnProjects.addEventListener('click', () => WandProjects.openProjectManagerModal());

  // Double-click project name to rename
  const nameEl = document.getElementById('project-name-display');
  if (nameEl) nameEl.addEventListener('dblclick', () => WandProjects.renameCurrentProject());

  // Modal close
  const overlay = document.getElementById('project-manager-overlay');
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) WandProjects.closeProjectManagerModal();
    });
    const btnClose = document.getElementById('btn-pm-close');
    if (btnClose) btnClose.addEventListener('click', () => WandProjects.closeProjectManagerModal());
  }

  // Modal action buttons
  const btnMSave = document.getElementById('btn-pm-save');
  if (btnMSave) btnMSave.addEventListener('click', () => {
    WandProjects.saveNow();
    WandProjects.renderProjectManagerList();
  });

  const btnMSaveAs = document.getElementById('btn-pm-save-as');
  if (btnMSaveAs) btnMSaveAs.addEventListener('click', () => {
    WandProjects.saveCurrentProjectAs();
    WandProjects.renderProjectManagerList();
  });

  const btnMNew = document.getElementById('btn-pm-new');
  if (btnMNew) btnMNew.addEventListener('click', () => {
    WandProjects.confirmDiscardChanges('Erstellen', result => {
      if (result === 'cancel') return;
      WandProjects.createNewProject();
      WandProjects.closeProjectManagerModal();
    });
  });

  const btnExportFile = document.getElementById('btn-pm-export-file');
  if (btnExportFile) btnExportFile.addEventListener('click', () => WandProjects.exportProjectFile());

  const btnImportFile = document.getElementById('btn-pm-import-file');
  if (btnImportFile) btnImportFile.addEventListener('click', () => WandProjects.importProjectFile());

  const btnBackupExport = document.getElementById('btn-pm-backup-export');
  if (btnBackupExport) btnBackupExport.addEventListener('click', () => WandProjects.exportBackup());

  const btnBackupImport = document.getElementById('btn-pm-backup-import');
  if (btnBackupImport) btnBackupImport.addEventListener('click', () => WandProjects.importBackup());

  const btnCleanup = document.getElementById('btn-pm-cleanup');
  if (btnCleanup) btnCleanup.addEventListener('click', () => WandProjects.cleanupUnusedImages());

  WandProjects.openElsewhere();      // takes this window's lock before a project opens: old photos it moves into files now are known only here
  addEventListener('load', () => WandProjects.tidyImages());

  // Try to auto-load last project
  const lastId = WandProjects.getLastProjectId();
  if (lastId) {
    const project = WandProjects.loadProject(lastId);
    if (project) {
      WandProjects.openProject(lastId);
      return; // loaded successfully
    }
  }

  // No last project — check if there are any projects
  const index = WandProjects.getProjectIndex();
  if (index.length > 0) {
    WandProjects.openProject(index[0].id);
    return;
  }

  // No projects at all — fresh start, mark clean
  state.project.isDirty = false;
  WandProjects.updateProjectHeader();
};

// Expose for inline onclick
window.WandProjects = WandProjects;
