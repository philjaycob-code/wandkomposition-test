// ============================================================
// WANDKOMPOSITION — Layout variants ("Varianten")
// ============================================================
// Named alternatives of one wall (spec §13, v1.1). A variant holds the
// LAYOUT — what changes when you try another arrangement:
//
//   frames, constraints (rules), decisions, groups, guides, guideLocks
//
// Everything else is shared by all variants of a project: the wall and
// its zones, frame types, the image pool, project settings and the id
// counters. Ids are unique within a layout; a copied variant keeps its
// frame / rule ids (they only ever refer to frames of the same layout).
//
//   state.variants        [{ id, name, createdAt, updatedAt, layout }]
//   state.activeVariantId id of the variant shown on the wall | null
//
// The active variant's layout IS the live state (state.frames …); its
// `layout` is null. Inactive variants keep a deep copy. Switching swaps
// the two. A project without variants has `variants: []` — exactly the
// pre-v1.1 shape, so nothing changes until the user creates one.
//
// Undo history belongs to the layout on the wall: switching starts a
// fresh history (like opening a project). Creating, renaming and deleting
// variants is not an undo step; deleting asks first.
// ============================================================

window.WandVariants = window.WandVariants || {};

WandVariants.MAX = 20;
WandVariants.LAYOUT_KEYS = ['frames', 'constraints', 'decisions', 'groups', 'guides', 'guideLocks'];

WandVariants.list = function (s) {
  s = s || window.state;
  return Array.isArray(s.variants) ? s.variants : [];
};

WandVariants.active = function (s) {
  s = s || window.state;
  return WandVariants.list(s).find(v => v.id === s.activeVariantId) || null;
};

function _wvClone(x) { return JSON.parse(JSON.stringify(x == null ? [] : x)); }

/** Deep copy of the live layout (heavy base64 dropped when IndexedDB has the image). */
WandVariants.captureLayout = function (s) {
  s = s || window.state;
  const layout = {};
  for (const k of WandVariants.LAYOUT_KEYS) layout[k] = _wvClone(s[k] || []);
  for (const f of layout.frames) if (f.imageId) delete f.imageDataUrl;
  return layout;
};

/** Layout of any variant (read only): the live state for the active one. */
WandVariants.layoutOf = function (s, v) {
  return v.layout || s;
};

/** A state-shaped object with the variant's layout (for checks / previews). */
WandVariants.stateFor = function (s, v) {
  return { ...s, ...WandVariants.layoutOf(s, v) };
};

function _wvUniqueName(s, base) {
  const names = new Set(WandVariants.list(s).map(v => v.name));
  if (base && !names.has(base)) return base;
  for (let n = WandVariants.list(s).length + 1; ; n++) {
    const name = `${_wvWord()} ${n}`;
    if (!names.has(name)) return name;
  }
}

function _wvId(s) {
  const used = new Set(WandVariants.list(s).map(v => v.id));
  let n = WandVariants.list(s).length + 1;
  while (used.has('v' + n)) n++;
  return 'v' + n;
}

/** What a new one is called; names already given stay as they are. */
const _wvWord = () => (window.WandWords ? WandWords.say('Variante') : 'Variante');

function _wvNew(s, name, layout) {
  const now = new Date().toISOString();
  return { id: _wvId(s), name: _wvUniqueName(s, name), createdAt: now, updatedAt: now, layout };
}

/**
 * Copy the current layout into a new variant and make it active. The
 * first call also turns the current layout into "Variante 1".
 * @returns {object|null} the new variant, null when the limit is reached
 */
WandVariants.create = function (s, name) {
  s = s || window.state;
  if (!Array.isArray(s.variants)) s.variants = [];
  if (!WandVariants.active(s)) {
    s.variants = [];
    const first = _wvNew(s, `${_wvWord()} 1`, null);
    s.variants.push(first);
    s.activeVariantId = first.id;
    // What was answered while there was one idea belongs to it (home-warn.js, WandWarn.mark: type|idea|…).
    const ok = s.wall && s.wall.accepted;
    if (ok) s.wall.accepted = Object.fromEntries(Object.entries(ok).map(([k, v]) => [k.replace(/^([^|]*)\|\|/, (all, type) => `${type}|${first.id}|`), v]));
  }
  if (s.variants.length >= WandVariants.MAX) return null;
  const prev = WandVariants.active(s);
  prev.layout = WandVariants.captureLayout(s);
  prev.updatedAt = new Date().toISOString();
  const v = _wvNew(s, name, null);   // live state = copy of prev
  s.variants.push(v);
  s.activeVariantId = v.id;
  return v;
};

/** Put another variant on the wall. @returns {boolean} */
WandVariants.switchTo = function (s, id) {
  s = s || window.state;
  const target = WandVariants.list(s).find(v => v.id === id);
  const cur = WandVariants.active(s);
  if (!target || !cur || target === cur) return false;
  cur.layout = WandVariants.captureLayout(s);
  cur.updatedAt = new Date().toISOString();
  const l = target.layout || {};
  for (const k of WandVariants.LAYOUT_KEYS) s[k] = Array.isArray(l[k]) ? l[k] : [];
  target.layout = null;
  s.activeVariantId = target.id;
  return true;
};

WandVariants.rename = function (s, id, name) {
  const v = WandVariants.list(s).find(x => x.id === id);
  const t = String(name || '').trim().slice(0, 60);
  if (!v || !t) return false;
  if (WandVariants.list(s).some(x => x !== v && x.name === t)) return false;
  v.name = t;
  v.updatedAt = new Date().toISOString();
  return true;
};

/**
 * Delete a variant. The active one hands the wall to its neighbour first.
 * The last variant cannot be deleted (it is the layout on the wall).
 */
WandVariants.remove = function (s, id) {
  s = s || window.state;
  const list = WandVariants.list(s);
  const i = list.findIndex(v => v.id === id);
  if (i < 0 || list.length < 2) return false;
  if (list[i].id === s.activeVariantId) WandVariants.switchTo(s, (list[i + 1] || list[i - 1]).id);
  s.variants = list.filter(v => v.id !== id);
  return true;
};

/**
 * Frames of every variant: the live ones first, then each inactive layout's.
 * For changes to SHARED things (frame types, the image pool) that must reach
 * frames that are not on the wall right now.
 */
WandVariants.allFrames = function (s) {
  s = s || window.state;
  const out = [...(s.frames || [])];
  for (const v of WandVariants.list(s)) {
    if (v.layout && Array.isArray(v.layout.frames)) out.push(...v.layout.frames);
  }
  return out;
};

/** Every IndexedDB image any variant's frames refer to. */
WandVariants.allImageIds = function (s) {
  s = s || window.state;
  const ids = new Set((s.frames || []).map(f => f.imageId).filter(Boolean));
  for (const v of WandVariants.list(s)) {
    if (!v.layout) continue;
    for (const f of v.layout.frames || []) if (f && f.imageId) ids.add(f.imageId);
  }
  return [...ids];
};

/**
 * Comparison figures for one variant (cm).
 *   frames, rules, rulesPassed, checks, checksPassed, allPass, warnings,
 *   drillPoints, planKind, bbox {x,y,width,height}|null, centreFromFloor
 */
WandVariants.metrics = function (s, v) {
  s = s || window.state;
  const vs = WandVariants.stateFor(s, v);
  const frames = vs.frames || [];
  const m = { frames: frames.length, rules: 0, rulesPassed: 0, checks: 0, checksPassed: 0,
              allPass: true, warnings: 0, drillPoints: 0, planKind: 'drill', bbox: null, centreFromFloor: null };
  if (window.WandChecks) {
    const e = WandChecks.evaluate(vs), r = e.summary;
    Object.assign(m, { rules: r.rules, rulesPassed: r.rulesPassed, checks: r.implicit,
                       checksPassed: r.implicitPassed, allPass: r.allPass, warnings: e.warnings });
  }
  for (const f of frames) {
    m.drillPoints += typeof getFrameDrillMounts === 'function' ? getFrameDrillMounts(f).length : 1;
  }
  if (window.WandHardware) m.planKind = WandHardware.planSummary(frames).kind;
  if (frames.length) {
    const x0 = Math.min(...frames.map(f => f.x)), y0 = Math.min(...frames.map(f => f.y));
    const x1 = Math.max(...frames.map(f => f.x + f.width)), y1 = Math.max(...frames.map(f => f.y + f.height));
    m.bbox = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
    m.centreFromFloor = s.wall.height - (y0 + y1) / 2;
  }
  return m;
};

/**
 * Clean stored variants (load / import). Each inactive layout runs through
 * the same frame / rule / guide sanitiser as the live state; counters are
 * raised past every variant's ids. Warnings are prefixed with the name.
 */
WandVariants.sanitize = function (d, sanitizeLayout, warnings) {
  // Ids compare as strings (a file may carry numeric ids).
  const raw = (Array.isArray(d.variants) ? d.variants : [])
    .filter(v => v && typeof v === 'object' && v.id != null && v.id !== '')
    .map(v => ({ ...v, id: String(v.id) }));
  if (d.activeVariantId != null) d.activeVariantId = String(d.activeVariantId);
  // A lost active id: the variant without a stored layout is the live one.
  if (raw.length && !raw.some(v => v.id === d.activeVariantId)) {
    const live = raw.find(v => !v.layout);
    if (live) {
      warnings.push('Aktive Variante nicht gefunden — die Variante ohne gespeichertes Layout ist auf der Wand.');
      d.activeVariantId = live.id;
    }
  }
  const out = [];
  const seen = new Set();
  for (const v of raw) {
    if (seen.has(v.id) || out.length >= WandVariants.MAX) continue;
    seen.add(v.id);
    const name = (typeof v.name === 'string' && v.name.trim()) ? v.name.trim().slice(0, 60) : `Variante ${out.length + 1}`;
    let layout = null;
    if (v.id !== d.activeVariantId) {
      // An inactive variant without a stored layout has nothing to show —
      // opening it would put an empty wall up. Drop it, say so.
      if (!v.layout || typeof v.layout !== 'object') {
        warnings.push(`${name}: kein gespeichertes Layout — Variante entfernt.`);
        continue;
      }
      const l = v.layout;
      const pseudo = { wall: _wvClone(d.wall), frameTypes: _wvClone(d.frameTypes) };
      for (const k of WandVariants.LAYOUT_KEYS) pseudo[k] = Array.isArray(l[k]) ? l[k] : [];
      for (const k of ['nextFrameId', 'nextConstraintId', 'nextTypeId', 'nextGuideId', 'nextGuideLockId']) pseudo[k] = d[k];
      const r = sanitizeLayout(pseudo);
      for (const w of r.warnings) warnings.push(`${name}: ${w}`);
      for (const k of ['nextFrameId', 'nextConstraintId', 'nextGuideId', 'nextGuideLockId']) d[k] = Math.max(d[k] || 1, pseudo[k] || 1);
      layout = {};
      for (const k of WandVariants.LAYOUT_KEYS) layout[k] = pseudo[k];
      const ids = new Set(layout.frames.map(f => f.id));
      layout.groups = (Array.isArray(layout.groups) ? layout.groups : [])
        .filter(g => g && Array.isArray(g.frameIds))
        .map(g => ({ ...g, frameIds: g.frameIds.filter(id => ids.has(id)) }))
        .filter(g => g.frameIds.length >= 2);
    }
    out.push({ id: String(v.id), name, createdAt: v.createdAt || null, updatedAt: v.updatedAt || null, layout });
  }
  // Exactly one active variant (layout null), or none at all.
  if (out.length && !out.some(v => v.id === d.activeVariantId)) {
    warnings.push('Aktive Variante nicht gefunden — aktuelles Layout als eigene Variante übernommen.');
    const cur = { id: 'v' + (out.length + 1), name: 'Aktuelles Layout', createdAt: null, updatedAt: null, layout: null };
    while (out.some(v => v.id === cur.id)) cur.id += '_';
    if (out.length >= WandVariants.MAX) out.pop();
    out.push(cur);
    d.activeVariantId = cur.id;
  }
  if (!out.length) d.activeVariantId = null;
  d.variants = out;
  // Group ids ('g<n>') of every layout stay below the shared counter.
  let next = d.nextGroupId || 1;
  for (const layout of [d, ...out.map(v => v.layout).filter(Boolean)]) {
    for (const g of Array.isArray(layout.groups) ? layout.groups : []) {
      const n = /^g(\d+)$/.exec(String(g && g.id));
      if (n && +n[1] >= next) next = +n[1] + 1;
    }
  }
  d.nextGroupId = next;
};
