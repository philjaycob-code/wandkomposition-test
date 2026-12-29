// ============================================================
// WANDKOMPOSITION — Layout checks ("Prüfbericht")
// ============================================================
// Measures every enabled layout rule against the current frame positions
// and reports target, actual, residual and pass/fail within the project
// tolerance — plus implicit checks that hold for every wall: frames
// inside the wall, no frame overlaps, keep-clear zones (zones.js),
// staircase safety distance.
//
// Pure read: never moves frames, never touches the DOM. One source for
// the UI (Projekt → Layout-Prüfung), the export model / PDFs and tests.
//
// All lengths in cm (internal unit). `target` / `actual` follow the
// same formulas the solver uses to APPLY a rule (applyConstraintAtoB in
// app.js), so a rule the solver satisfied always measures residual 0.
//
// Axis convention: wall origin top-left, y grows downward.
// ============================================================

window.WandChecks = window.WandChecks || {};

WandChecks.DEFAULT_TOLERANCE_CM = 0.05;   // 0.5 mm (spec §3.1)
WandChecks.MIN_TOLERANCE_CM = 0.01;       // 0.1 mm
WandChecks.MAX_TOLERANCE_CM = 5;          // 5 cm

WandChecks.getToleranceCm = function (s) {
  const t = s && s.projectSettings ? Number(s.projectSettings.toleranceCm) : NaN;
  if (Number.isFinite(t) && t >= WandChecks.MIN_TOLERANCE_CM && t <= WandChecks.MAX_TOLERANCE_CM) return t;
  return WandChecks.DEFAULT_TOLERANCE_CM;
};

// What each rule type measures: { quantity, target(c), actual(a, b, wall) }.
// `quantity` is the German noun shown in the report.
const _RULE_MEASURES = {
  ALIGN_TOP:          { quantity: 'Versatz Oberkanten',   target: () => 0,       actual: (a, b) => b.y - a.y },
  ALIGN_BOTTOM:       { quantity: 'Versatz Unterkanten',  target: () => 0,       actual: (a, b) => (b.y + b.height) - (a.y + a.height) },
  ALIGN_LEFT:         { quantity: 'Versatz linke Kanten', target: () => 0,       actual: (a, b) => b.x - a.x },
  ALIGN_RIGHT:        { quantity: 'Versatz rechte Kanten', target: () => 0,      actual: (a, b) => (b.x + b.width) - (a.x + a.width) },
  ALIGN_CENTER_V:     { quantity: 'Versatz Mitten vertikal', target: () => 0,  actual: (a, b) => (b.y + b.height / 2) - (a.y + a.height / 2) },
  ALIGN_CENTER_H:     { quantity: 'Versatz Mitten horizontal', target: () => 0, actual: (a, b) => (b.x + b.width / 2) - (a.x + a.width / 2) },
  CENTER_ON_FRAME_H:  { quantity: 'Versatz Mitten horizontal', target: () => 0, actual: (a, b) => (b.x + b.width / 2) - (a.x + a.width / 2) },
  WALL_CENTER_H:      { quantity: 'Abstand zur Wandmitte', target: () => 0,      actual: (a, _b, w) => (a.x + a.width / 2) - w.width / 2 },
  FIXED_BOTTOM_FLOOR: { quantity: 'Unterkante über Boden', target: c => c.value, actual: (a, _b, w) => w.height - (a.y + a.height) },
  FIXED_TOP_CEILING:  { quantity: 'Oberkante unter Decke', target: c => c.value, actual: (a) => a.y },
  OFFSET_LEFT_EDGE:   { quantity: 'Versatz linke Kanten', target: c => c.value,  actual: (a, b) => b.x - a.x },
  GAP_H:              { quantity: 'Horizontaler Abstand', target: c => c.value,  actual: (a, b) => b.x - (a.x + a.width) },
  GAP_V:              { quantity: 'Vertikaler Abstand',   target: c => c.value,  actual: (a, b) => b.y - (a.y + a.height) },
  // Phase 4 — signature target(c, a, b, wall, C, D), actual(a, b, wall, C, D, c)
  EQUAL_GAPS_H:       { quantity: 'Abstand A→B (Soll = C→D)',
                        target: (c, a, b, w, C, D) => D.x - (C.x + C.width),
                        actual: (a, b) => b.x - (a.x + a.width) },
  EQUAL_GAPS_V:       { quantity: 'Abstand A→B (Soll = C→D)',
                        target: (c, a, b, w, C, D) => D.y - (C.y + C.height),
                        actual: (a, b) => b.y - (a.y + a.height) },
  SYMMETRIC_H:        { quantity: 'Versatz zur Spiegelachse', target: () => 0,
                        actual: (a, b, w, C) => ((a.x + a.width / 2) + (b.x + b.width / 2)) / 2 -
                                                (C ? C.x + C.width / 2 : w.width / 2) },
  CENTER_AT_FLOOR:    { quantity: 'Mitte über Boden', target: c => c.value,
                        actual: (a, b, w) => w.height - (b ? (a.y + b.y + b.height) / 2 : a.y + a.height / 2) },
  MIN_DIST_EDGE:      { quantity: 'Abstand zum Rand (mindestens)', target: c => c.value, atLeast: true,
                        actual: (a, b, w, C, D, c) => c.edge === 'bottom' ? w.height - (a.y + a.height)
                          : c.edge === 'left' ? a.x : c.edge === 'right' ? w.width - (a.x + a.width) : a.y },
};
WandChecks.RULE_MEASURES = _RULE_MEASURES;

function _frameName(f) { return f ? (f.name || f.id) : '?'; }

function _ruleLabel(c, fa, fb) {
  if (c.userLabel) return c.userLabel;
  const def = (typeof CT !== 'undefined' && CT[c.type]) ? CT[c.type] : null;
  const base = def ? def.label.split('(')[0].trim() : c.type;
  return fb ? `${base}: ${_frameName(fa)} → ${_frameName(fb)}` : `${base}: ${_frameName(fa)}`;
}

function _evaluateRule(c, frames, wall, tol) {
  const fa = frames.get(c.frameA) || null;
  const fb = c.frameB ? (frames.get(c.frameB) || null) : null;
  const fc = c.frameC ? (frames.get(c.frameC) || null) : null;
  const fd = c.frameD ? (frames.get(c.frameD) || null) : null;
  const measure = _RULE_MEASURES[c.type];
  const def = (typeof CT !== 'undefined' && CT[c.type]) ? CT[c.type] : null;
  const needsB = def ? def.needsB : !!c.frameB;
  const needsCD = !!(def && def.needsCD);
  const base = {
    kind: 'rule',
    constraintId: c.id,
    type: c.type,
    priority: c.priority,
    soft: c.priority >= 3,          // P3: satisfied "as well as possible"
    label: _ruleLabel(c, fa, fb),
    quantity: measure ? measure.quantity : null,
    frameIds: (window.WandRules ? WandRules.frameIds(c) : [c.frameA, c.frameB].filter(Boolean)),
  };
  if (!measure) {
    return { ...base, status: 'invalid', pass: false, target: null, actual: null, residual: null,
             message: 'Regeltyp wird nicht geprüft.' };
  }
  if (!fa || (needsB && !fb) || (needsCD && (!fc || !fd)) || (c.frameC && !fc)) {
    return { ...base, status: 'invalid', pass: false, target: null, actual: null, residual: null,
             message: 'Rahmen der Regel fehlt.' };
  }
  const target = measure.target(c, fa, fb, wall, fc, fd);
  const actual = measure.actual(fa, fb, wall, fc, fd, c);
  if (!Number.isFinite(target) || !Number.isFinite(actual)) {
    return { ...base, status: 'invalid', pass: false, target: null, actual: null, residual: null,
             message: 'Regel hat keinen gültigen Wert.' };
  }
  // "At least" rules (MIN_DIST_EDGE) only fail when the distance is too small.
  const residual = measure.atLeast ? Math.min(0, actual - target) : actual - target;
  const pass = Math.abs(residual) <= tol + 1e-9;
  return { ...base, status: pass ? 'pass' : 'fail', pass, target, actual, residual };
}

// Overlap depth of two rectangles (0 when they only touch or are apart).
function _overlapDepth(a, b) {
  const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return (ox > 0 && oy > 0) ? Math.min(ox, oy) : 0;
}

// ---- Only said in Zuhause and Gratis, never in the way -----
// Pictures on top of each other, and a picture near to a piece of furniture, are the user's business: the app names
// them, the plan works all the same. The Galerie keeps both as errors. Every place that judges them asks here
// (the checks below, the pre-check of the exports, the card, the toast after a drag, "Bereit", "Aufhängen").
// What prevents a safe hole, and windows, doors and switches, is not touched by this.

WandChecks.onlyWarns = () => document.documentElement.dataset.app === 'home';
/** A name the app gave, not the user: it counts in the order of the upload and says nothing about the picture. */
WandChecks.autoName = name => /^(Bild|Rahmen|Poster|Leinwand|Band) \d+( \(Kopie\))*$/.test(String(name || '').trim());
/**
 * What a picture is called while planning (Zuhause, Gratis; job 49): the name somebody gave it, else what it is and its size. Numbers belong
 * to hanging, to the warnings and to paper (WandMounting.numbers); there a picture without a name comes as "Bild 3" already.
 */
WandChecks.title = f => (WandChecks.onlyWarns() && f.width && WandChecks.autoName(f.name) && !f.widthMm ? `${WandKind.bare(f) ? WandKind.WORD[WandKind.of(f)] : 'Bild'} ${WandChecks.size(f)}` : f.name);
/** The size of the picture itself, not of its frame: the one it was chosen by. */
WandChecks.size = f => { const p = window.WandCard ? WandCard.picture(f) : f; return WandUnits.formatDimensions(p.width, p.height); };
/** A picture (or a name) in a sentence: the app's own words bare, a name somebody gave in quotes. */
WandChecks.called = q => { const f = q && typeof q === 'object' ? q : null, name = f ? f.name : q; return WandChecks.autoName(name) || /^Nummer \d+$/.test(String(name).trim()) ? (f ? WandChecks.title(f) : String(name).trim()) : `„${name}“`; };
const _wcAnd = (list, most = 5) => {
  const l = list.length > most ? [...list.slice(0, most - 1), `${list.length - most + 1} weitere`] : list;
  return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`;
};
const _wcSort = names => [...names].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));

/** Every two pictures that lie on each other: [[a, b], …]. `ids`: only pairs with one of these. */
WandChecks.overlapPairs = function (frames, ids = null, tol = WandChecks.DEFAULT_TOLERANCE_CM) {
  const out = [];
  for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
    const a = frames[i], b = frames[j];
    if ((!ids || ids.includes(a.id) || ids.includes(b.id)) && _overlapDepth(a, b) > tol) out.push([a, b]);
  }
  return out;
};

/**
 * What is not whole on the wall: [{ i, by, over, whole, measured? }]. i: a picture or a zone, by: the side it reaches over most, over: how far (cm),
 * whole: nothing of it is on the wall, measured: only because the wall was measured that wide (WandShape.over; `also`: in the plan, too, but not that far). The slope of a wall counts for pictures and picture ledges only. but: sides somebody else speaks about.
 */
WandChecks.outside = function (items, wall, but = [], tol = WandChecks.DEFAULT_TOLERANCE_CM) {
  const out = [], plan = wall.plannedWidth != null && wall.plannedWidth !== wall.width && { ...wall, width: wall.plannedWidth, plannedWidth: undefined };
  const why = (i, cm) => { const [p] = WandChecks.outside([i.kind ? WandZones.inPlan(i) : i], plan, but, tol); return p && Math.abs(p.over - cm) < 0.05 ? {} : { measured: wall.width, ...(p ? { also: true } : {}) }; };
  for (const i of items) {
    const slope = (!i.kind || (window.WandLedge && WandLedge.is(i))) && window.WandShape ? WandShape.over(i, wall) : { cm: 0 };
    const by = [['right', i.x + i.width - wall.width], ['left', -i.x], ['top', -i.y], ['slope', slope.cm], ['bottom', i.y + i.height - wall.height]].filter(([side]) => !but.includes(side)).sort((a, b) => b[1] - a[1])[0];
    if (by[1] > tol) out.push({ i, by: by[0], over: by[1], whole: i.x >= wall.width || i.y >= wall.height || i.x + i.width <= 0 || i.y + i.height <= 0, ...(by[0] === 'slope' ? (slope.measured ? { measured: slope.measured } : {}) : plan ? why(i, by[1]) : {}) });
  }
  return out;
};
const _WC_OVER = { right: 'über den rechten Rand der Wand hinaus', left: 'über den linken Rand der Wand hinaus', top: 'über die Decke hinaus', slope: 'über die Schräge hinaus', bottom: 'unter den Boden' };
/** How far, as it is written: above the slope up to whole cm, as on the card (WandShape.overText). */
const _wcFar = (h, len) => len(h.by === 'slope' ? Math.ceil(h.over - 1e-6) : h.over);
/** The reason of several hits in one sentence: { measured, also? } for WandShape.widthWhy, or null when none is there because of the measured width. */
WandChecks.byWidth = hits => { const m = hits.filter(h => h.measured); return m.length ? { measured: m[0].measured, ...(m.length < hits.length || m.some(h => h.also) ? { also: true } : {}) } : null; };
/** "im Plan", or for what is so only on the wall as it was measured "bei 352 cm Breite". */
WandChecks.whereText = hits => { const m = WandChecks.byWidth(hits); return m ? `bei ${WandUnits.screenLength(m.measured)} Breite` : 'im Plan'; };
/** The same as one sentence, or '': "Bild 2 ragt 20 cm über den rechten Rand der Wand hinaus." */
WandChecks.outsideText = function (hits, len = WandUnits.screenLength, name = i => (i.kind ? `„${i.label}“` : WandChecks.called(i))) {
  if (!hits.length) return '';
  if (hits.length > 1) return `${_wcAnd(_wcSort(hits.map(h => name(h.i))), 4)} liegen nicht ganz auf der Wand.${WandShape.widthWhy(WandChecks.byWidth(hits))}`;
  const [h] = hits;
  return `${name(h.i)} ${h.whole ? 'liegt ganz ausserhalb der Wand' : `ragt ${_wcFar(h, len)} ${_WC_OVER[h.by]}`}.${WandShape.widthWhy(h)}`;
};

/** Of pictures that hang already: they do hang on the wall, so its size or their place in the plan is wrong. `unknown` (WandMounting.placeUnknown): somebody said that it hangs elsewhere, so the plan is no reason to measure the wall again; 'maybe': nobody knows, so "Miss nochmals nach" leaves it open what. */
WandChecks.hungOutsideText = function (hits, len = WandUnits.screenLength, name = i => (i.kind ? `„${i.label}“` : WandChecks.called(i))) {
  const again = hits.some(h => h.unknown) ? 'Miss nochmals nach.' : 'Miss die Wand nochmals.', lost = hits.filter(h => h.unknown === true);
  if (!hits.length) return '';
  if (lost.length) return [WandChecks.hungOutsideText(hits.filter(h => h.unknown !== true), len, name), `${_wcAnd(_wcSort(lost.map(h => name(h.i))), 4)} ${lost.length === 1 ? 'hängt' : 'hängen'} schon, aber nicht an der Stelle im Plan.`].filter(Boolean).join(' ');
  if (hits.length > 1) return `${_wcAnd(_wcSort(hits.map(h => name(h.i))), 4)} hängen schon, liegen ${WandChecks.whereText(hits)} aber nicht ganz auf der Wand. ${again}`;
  const [h] = hits;
  return `${name(h.i)} hängt schon, ${h.whole ? `liegt ${WandChecks.whereText(hits)} aber ganz ausserhalb der Wand` : `ragt ${h.measured ? `bei ${len(h.measured)} Breite` : 'im Plan'} aber ${_wcFar(h, len)} ${_WC_OVER[h.by]}`}. ${again}`;
};
/** The same for one picture or ledge above the slope. `m`: WandShape.over or misfit. '' when only a hole would be up there: nothing is drilled for it any more. */
WandChecks.hungSlopeText = (i, m, s = state) => (m.cm ? WandChecks.hungOutsideText([{ i, by: 'slope', over: m.cm, measured: m.measured, unknown: WandMounting.placeUnknown(i, s) }]) : '');
/**
 * Pictures that hang already and lie in the plan on a window, a door, a switch or another area kept free: [{ f, z, by }].
 * by: 'over' it, 'near' (only in its margin) or 'edge' (across the rim of a niche); measured: so only on the wall as it was measured. They do hang there, so nothing is to be drilled
 * wrongly for them; maybe: so only at one of the two places it may have there, plan: only at that of the plan (WandZones.places). That is said and holds up no other picture (owner, 26.12.2026). One still to be drilled keeps the lock.
 * Furniture has its own sentences (nearFurniture). Zuhause and Gratis; the Galerie treats every picture alike.
 */
WandChecks.hungOver = function (frames, zones, hangs, tol = WandChecks.DEFAULT_TOLERANCE_CM) {
  if (!WandChecks.onlyWarns() || !window.WandZones) return [];
  const up = frames.filter(hangs).map(f => ({ ...f, drillPoints: [] })), of = id => zones.find(z => z.id === id);
  if (!up.length) return [];
  const { frameHits, rimHits } = WandZones.findIssues({ zones, frames: up }, tol);
  return [...frameHits, ...rimHits.filter(h => !h.own)].filter(h => of(h.zoneId).kind !== 'furniture').map(h => {
    const z = of(h.zoneId), f = frames.find(q => q.id === h.frameIds[0]), edge = WandZones.kindOf(z).blocks === 'edge';
    const at = q => (edge ? (WandZones.across(f, q, tol) ? 'edge' : '') : _overlapDepth(f, q) > tol ? 'over' : _overlapDepth(f, WandZones.expanded(q)) > tol ? 'near' : '');
    const all = WandZones.places(z).map(at), by = ['edge', 'over', 'near'].find(k => all.includes(k)), measured = !!z.moved && at(WandZones.inPlan(z)) !== by, part = all.some(k => k !== by);
    return { f, z, by, ...(measured ? { measured: z.moved.to } : {}), ...(part ? { [measured ? 'maybe' : 'plan']: true } : {}) };
  });
};
/** One sentence for every such area: "Bild 2 hängt schon, liegt im Plan aber über „Fenster“. Miss nochmals nach." */
WandChecks.hungOverTexts = function (hits, name = f => WandChecks.called(f)) {
  const out = [], where = { over: 'über', near: 'zu nah an', edge: 'über dem Rand von' };
  for (const z of new Set(hits.map(h => h.z))) for (const by of Object.keys(where)) {
    const all = hits.filter(h => h.z === z && h.by === by), sure = all.filter(h => !h.maybe), apart = sure.some(h => h.measured) && sure.some(h => h.plan);      // no place named that is not the one of all in the sentence
    for (const list of [sure.filter(h => !apart || !h.plan), sure.filter(h => apart && h.plan), all.filter(h => h.maybe)]) {
      const one = list.length === 1;
      if (list.length) out.push(`${_wcAnd(_wcSort(list.map(h => name(h.f))))} ${one ? 'hängt' : 'hängen'} schon, ${one ? 'liegt' : 'liegen'} ${WandChecks.whereText(list)} aber ${list[0].maybe ? 'vielleicht ' : ''}${where[by]} „${z.label}“. Miss nochmals nach.`);
    }
  }
  return [...new Set(out)];
};
/**
 * Pictures across the rim of a niche at only one of the two heights it may have (rimHits of WandZones.findIssues): [{ f, z, text }]. No lock, so everybody who shows the wall says it.
 * Not of what hangs whole in it at one of them, nor in Zuhause and Gratis of what hangs at all: there hungOver has the word.
 */
WandChecks.nearRim = function (frames, zones, hangs, name = f => WandChecks.called(f), tol = WandChecks.DEFAULT_TOLERANCE_CM) {
  if (!window.WandZones || !zones.some(z => WandZones.kindOf(z).blocks === 'edge')) return [];
  return WandZones.findIssues({ zones, frames: frames.map(f => ({ ...f, name: name(f), drillPoints: [] })) }, tol).rimHits.map(h => ({ f: frames.find(q => q.id === h.frameIds[0]), z: zones.find(z => z.id === h.zoneId), own: h.own, text: h.message }))
    .filter(h => !hangs(h.f) || (!h.own && !WandChecks.onlyWarns()));
};
/** The same for all of them together, without the things: "2 Bilder hängen schon, passen im Plan aber nicht. Miss nochmals nach." */
WandChecks.hungOverCount = function (hits) {
  const n = new Set(hits.map(h => h.f)).size, at = WandChecks.whereText(hits), both = hits.some(h => h.measured) && hits.some(h => h.plan);
  return !n ? '' : `${n === 1 ? 'Ein Bild hängt schon, passt' : `${n} Bilder hängen schon, passen`} ${both ? 'im Plan oder ' : ''}${at} aber ${hits.some(h => h.maybe) ? 'vielleicht ' : ''}nicht. Miss nochmals nach.`;
};
/** The ideas that are not on the wall now: which of them have pictures that are not whole on it, or ''. All ideas share the wall. */
WandChecks.ideasOutsideText = function (s) {
  const called = (v, i) => (window.WandHome && WandHome.on() ? WandHome.ideaName(v, i) : v.name);      // as in the header: "Idee A", never the "Idee 1" it is saved as
  const off = WandVariants.list(s).map((v, i) => ({ v, i })).filter(({ v }) => v.id !== s.activeVariantId && v.layout).map(({ v, i }) => ({ name: `„${called(v, i)}“`, n: WandChecks.outside(v.layout.frames || [], s.wall).length })).filter(v => v.n);
  if (!off.length) return '';
  if (off.length > 1) return `In ${_wcAnd(off.map(v => v.name), 4)} liegen Bilder nicht ganz auf der Wand.`;
  return `In ${off[0].name} ${off[0].n === 1 ? 'liegt ein Bild' : `liegen ${off[0].n} Bilder`} nicht ganz auf der Wand.`;
};

/** What lies on each other, put together: [{ frames: Set, pairs: [[a, b], …] }], one for every pile. */
WandChecks.overlapPiles = function (pairs) {
  const piles = [];
  for (const pair of pairs) {
    const hit = piles.filter(p => pair.some(f => p.frames.has(f)));
    for (const p of hit) piles.splice(piles.indexOf(p), 1);
    piles.push({ frames: new Set([...hit.flatMap(p => [...p.frames]), ...pair]), pairs: [...hit.flatMap(p => p.pairs), pair] });
  }
  return piles;
};
/** One sentence for every pile: "Bild 2 und Bild 5 liegen übereinander." `name`: what a picture is called there. */
WandChecks.overlapTexts = (pairs, name = f => WandChecks.called(f)) => WandChecks.overlapPiles(pairs).map(p => `${_wcAnd(_wcSort([...p.frames].map(name)))} liegen übereinander.`);

/**
 * Pictures nearer to a piece of furniture than its distance: [{ f, z, gap, behind }]. gap: cm of free wall between them
 * (round the corner of the furniture the straight way), measured, also: as in `outside`, behind: '' | 'part' | 'all' of the picture is where the furniture is.
 * Furniture that may be at two places (WandZones.places): the worse of them, `maybe` when it is not the same at the other.
 */
WandChecks.nearFurniture = function (frames, zones, tol = WandChecks.DEFAULT_TOLERANCE_CM) {
  const out = [];
  if (!window.WandZones) return out;
  const at = (f, z) => {
    if (_overlapDepth(f, WandZones.expanded(z)) <= tol) return null;
    const gap = Math.hypot(Math.max(0, z.x - f.x - f.width, f.x - z.x - z.width), Math.max(0, z.y - f.y - f.height, f.y - z.y - z.height));
    if (gap > 0 && gap >= z.clearanceCm - tol) return null;
    const all = f.x >= z.x - tol && f.y >= z.y - tol && f.x + f.width <= z.x + z.width + tol && f.y + f.height <= z.y + z.height + tol;
    return { gap, behind: _overlapDepth(f, z) <= tol ? '' : all ? 'all' : 'part' };
  }, bad = ['', 'part', 'all'], same = (a, b) => !!a && !!b && a.behind === b.behind && Math.abs(a.gap - b.gap) < 0.05;
  for (const z of zones) {
    if (z.kind !== 'furniture' || WandZones.kindOf(z).blocks !== 'frame') continue;        // a plant, a floor lamp: nothing to say
    for (const f of frames) {
      const hits = WandZones.places(z).map(q => at(f, q)), [w] = hits.filter(Boolean).sort((a, b) => bad.indexOf(b.behind) - bad.indexOf(a.behind) || a.gap - b.gap);
      if (!w) continue;
      const maybe = !hits.every(h => same(h, w)), p = z.moved ? at(f, WandZones.inPlan(z)) : null;
      out.push({ f, z, ...w, ...(maybe ? { maybe } : {}), ...(z.moved && (maybe || !same(p, w)) ? { measured: z.moved.to, ...(p && !p.behind === !w.behind ? { also: true } : {}) } : {}) });      // behind it only at the wall: that is because of the width
    }
  }
  return out;
};

/** One sentence for every piece of furniture and kind: "Zwischen Bild 2 und „Sofa“ sind nur 5 cm Platz." `len`: a length in cm as text. */
WandChecks.nearTexts = function (hits, name = f => WandChecks.called(f), len = WandUnits.screenLength) {
  const out = [], none = WandUnits.isImperial() ? 0.16 : 0.05;                    // less than the tape shows: no "nur 0 cm"
  for (const z of new Set(hits.map(h => h.z))) for (const behind of [true, false]) for (const maybe of [false, true]) {
    const list = hits.filter(h => h.z === z && !!h.behind === behind && !!h.maybe === maybe), may = maybe ? 'vielleicht ' : '', who = _wcAnd(_wcSort(list.map(h => name(h.f)))), thing = `„${z.label}“`, why = WandShape.widthWhy(WandChecks.byWidth(list));
    if (!list.length) continue;
    if (behind) out.push(list.length > 1 ? `${who} hängen ${may}zum Teil hinter ${thing}.${why}` : `${who} hängt ${may}${list[0].behind === 'all' ? 'hinter' : 'zum Teil hinter'} ${thing}.${why}`);
    else if (list.length > 1) out.push(`${who} hängen ${may}näher als ${len(z.clearanceCm)} an ${thing}.${why}`);
    else out.push(list[0].gap < none ? `Zwischen ${who} und ${thing} ist ${may}kein Platz.${why}` : `Zwischen ${who} und ${thing} sind ${may}nur ${len(list[0].gap)} Platz.${why}`);
  }
  return [...new Set(out)];
};

/** At most two sentences of a kind in one message, then that there is more. */
WandChecks.few = (list, more) => (list.length > 2 ? [list[0], more] : list);
WandChecks.MORE = { over: 'An weiteren Stellen liegen auch Bilder übereinander.', near: 'Auch bei anderen Möbeln ist es eng.' };
/** What is to be said where these pictures hang now, for the message after a button or a drop; '' in the Galerie. */
WandChecks.saidAt = function (s, ids) {
  if (!WandChecks.onlyWarns()) return '';
  const own = s.frames.filter(f => ids.includes(f.id)), zones = window.WandZones ? WandZones.list(s) : [];
  return [...WandChecks.few(WandChecks.overlapTexts(WandChecks.overlapPairs(s.frames, ids)), WandChecks.MORE.over), ...WandChecks.few(WandChecks.nearTexts(WandChecks.nearFurniture(own, zones)), WandChecks.MORE.near)].join(' ');
};

function _implicitChecks(s, tol) {
  const wall = s.wall;
  const frames = s.frames || [];
  const out = [];

  // 1. Every frame fully inside the wall.
  const outside = [];
  for (const f of frames) {
    const over = Math.max(0, -f.x, -f.y, (f.x + f.width) - wall.width, (f.y + f.height) - wall.height);
    if (over > tol) outside.push({ frameIds: [f.id], residual: over,
      message: `${_frameName(f)} ragt ${over.toFixed(1)} cm über die Wand.${WandShape.widthWhy(WandChecks.outside([f], wall, ['slope'], tol)[0])}` });
  }
  out.push({ kind: 'implicit', check: 'inside-wall', label: 'Alle Rahmen innerhalb der Wand',
             pass: outside.length === 0, status: outside.length ? 'fail' : 'pass', failures: outside });

  // 2. No two frames overlap (an overlap is never reported as a gap).
  const overlaps = [];
  for (let i = 0; i < frames.length; i++) {
    for (let j = i + 1; j < frames.length; j++) {
      const d = _overlapDepth(frames[i], frames[j]);
      if (d > tol) overlaps.push({ frameIds: [frames[i].id, frames[j].id], residual: d,
        message: `${_frameName(frames[i])} und ${_frameName(frames[j])} überlappen um ${d.toFixed(1)} cm.` });
    }
  }
  const soft = WandChecks.onlyWarns();
  out.push({ kind: 'implicit', check: 'no-overlap', label: 'Keine Überlappungen',
             pass: soft || overlaps.length === 0, status: !overlaps.length ? 'pass' : soft ? 'warn' : 'fail', failures: overlaps });

  // 3. Keep-clear zones (only when the wall has zones; zones.js).
  if (window.WandZones && WandZones.list(s).length) {
    const zones = WandZones.list(s);
    const ledges = window.WandLedge ? WandLedge.asFrames(s) : [];                                                                    // the ledges with entered screws
    const found = WandZones.findIssues({ zones, frames: [...WandZones.framesForCheck(frames, s), ...ledges], wall }, tol), { drillHits, cableHits } = found;
    // Zuhause: furniture only warns, and goes by the same measure as every sentence there.
    const near = soft ? WandChecks.nearFurniture(frames, zones, tol) : [], up = WandChecks.hungOver(frames, zones, f => !!(window.WandExport && WandExport.hangs && WandExport.hangs(f, s)), tol);
    const hung = h => up.find(q => q.z.id === h.zoneId && q.f.id === h.frameIds[0]), hard = h => !soft || (zones.find(z => z.id === h.zoneId).kind !== 'furniture' && !hung(h));
    const frameHits = found.frameHits.filter(h => hard(h) || hung(h) || near.some(n => n.z.id === h.zoneId && n.f.id === h.frameIds[0])).map(h => (hung(h) ? { ...h, message: WandChecks.hungOverTexts([hung(h)])[0] } : h)), fails = frameHits.some(hard);
    if (zones.some(z => WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).blocks === 'edge' || WandZones.kindOf(z).reach)) {
      out.push({ kind: 'implicit', check: 'zones-frames', label: 'Rahmen frei von Sperrzonen',
                 pass: !fails, status: fails ? 'fail' : frameHits.length ? 'warn' : 'pass', failures: frameHits });
    }
    // With a gallery rail nothing is drilled per picture (framesForCheck), only the screws of a ledge.
    const drilled = !(window.WandRail && WandRail.isRail(s)) || ledges.length > 0;
    if (drilled && (drillHits.length || zones.some(z => WandZones.kindOf(z).blocks === 'drill'))) {      // a lamp or a radiator forbids only the holes inside it: said when there is one
      out.push({ kind: 'implicit', check: 'zones-drill', label: 'Bohrpunkte ausserhalb der Bohrverbotszonen',
                 pass: drillHits.length === 0, status: drillHits.length ? 'fail' : 'pass', failures: drillHits });
    }
    // Only a warning: it does not fail the layout (nobody knows where the cable is). Asked by the lanes themselves:
    // a lamp, a basin and a radiator have one, too, and they block pictures, not holes.
    if (drilled && zones.some(z => WandZones.cableLanes(z, wall).length)) {
      out.push({ kind: 'implicit', check: 'cable-lanes', label: 'Bohrpunkte abseits möglicher Leitungen',
                 pass: true, status: cableHits.length ? 'warn' : 'pass', failures: cableHits });
    }
    // The flue above a fireplace: a warning of its own, only on a wall that has one.
    if (drilled && zones.some(z => WandZones.flueLane(z, wall))) {
      const flues = WandZones.flueHits({ zones, frames: [...WandZones.framesForCheck(frames, s), ...ledges], wall });
      out.push({ kind: 'implicit', check: 'flue-lanes', label: 'Bohrpunkte abseits des möglichen Kaminzugs',
                 pass: true, status: flues.length ? 'warn' : 'pass', failures: flues });
    }
  }

  // 3a. Picture ledges: a hint when a standing picture reaches over the end (ledge.js).
  if (window.WandLedge && frames.some(f => WandLedge.under(f, s))) {
    const over = WandLedge.findIssues(s, tol);
    out.push({ kind: 'implicit', check: 'ledge-end', label: 'Bilder stehen ganz auf der Leiste',
               pass: true, status: over.length ? 'warn' : 'pass', failures: over });
  }

  // 3b. Gallery rail (only in rail mode; rail.js).
  if (window.WandRail && WandRail.isRail(s)) {
    const { aboveRail, crossings, noRail } = WandRail.findIssues(s, tol);
    if (WandRail.slope(s)) out.push({ kind: 'implicit', check: 'rail-slope', label: 'Über jedem Seil ist Platz für die Schiene',
               pass: noRail.length === 0, status: noRail.length ? 'fail' : 'pass', failures: noRail });
    out.push({ kind: 'implicit', check: 'rail-below', label: 'Alle Rahmen unter der Schiene',
               pass: aboveRail.length === 0, status: aboveRail.length ? 'fail' : 'pass', failures: aboveRail });
    out.push({ kind: 'implicit', check: 'rail-cords', label: 'Kein Seil läuft hinter einem fremden Bild',
               pass: crossings.length === 0, status: crossings.length ? 'fail' : 'pass', failures: crossings });
    // Load: only when the user entered a limit — the app assumes none.
    const load = WandRail.load(s);
    if (load.cordMaxKg != null || load.railMaxKgPerM != null) {
      out.push({ kind: 'implicit', check: 'rail-load', label: 'Seile und Schiene tragen das Gewicht',
                 pass: load.overloads.length === 0, status: load.overloads.length ? 'fail' : 'pass', failures: load.overloads });
    }
  }

  // 3c. Walls joined at corners (room.js): what meets or hides in a corner. Only for a wall in a row.
  const wallId = window.WandRoom ? WandRoom.idOf(s) : null;
  if (wallId && WandRoom.row(WandRoom.root(s), wallId)) {
    const c = WandRoom.cornerFindings(s, wallId), q = n => `„${n}“`;
    // Only because a wall was measured otherwise: this one for its right corner, the neighbour for the left one.
    const before = Object.hasOwn(s, 'planned') ? WandRoom.cornerFindings(s.planned, wallId) : null, same = (a, b) => a.wallId === b.wallId && a.mine.id === b.mine.id && a.theirs.id === b.theirs.id;
    const why = (x, list) => { const w = !before || before[list].some(p => same(p, x)) ? null : x.side === 'right' ? wall : WandRoom.stateOf(WandRoom.root(s), x.wallId).wall;
      return !w || w.plannedWidth == null ? '' : x.side === 'right' ? WandShape.widthWhy({ measured: w.width }) : ` Grund ist die Breite: Wand ${x.letter} ist mit ${WandUnits.screenLength(w.width)} gemessen.`; };
    const hit = c.collisions.map(x => ({ frameIds: [x.mine.id], wallId: x.wallId,
      message: `${q(x.mine.name)} und ${q(x.theirs.name)} an Wand ${x.letter} stossen in der Ecke zusammen. Beide können so nicht hängen.${why(x, 'collisions')}` }));
    out.push({ kind: 'implicit', check: 'corner-pictures', label: 'Über Eck: Bilder stossen nicht zusammen',
               pass: hit.length === 0, status: hit.length ? 'fail' : 'pass', failures: hit });
    const soft = [
      ...c.touching.map(x => ({ frameIds: x.mine.kind === 'picture' ? [x.mine.id] : [], wallId: x.wallId,
        message: (x.mine.kind === 'picture' ? `${q(x.mine.name)} stösst an ${q(x.theirs.name)} von Wand ${x.letter}.`
          : x.theirs.kind === 'picture' ? `${q(x.mine.name)} steht im Weg von ${q(x.theirs.name)} an Wand ${x.letter}.`
          : `${q(x.mine.name)} und ${q(x.theirs.name)} von Wand ${x.letter} brauchen in der Ecke denselben Platz.`) + why(x, 'touching') })),
      ...c.hidden.map(x => ({ frameIds: [x.mine.id], wallId: x.wallId,
        message: `${q(x.mine.name)} hängt hinter ${q(x.theirs.name)} von Wand ${x.letter} (steht ${Math.round(x.dist)} cm davor).${why(x, 'hidden')}` })),
    ];
    // Hints only: furniture can be moved, and a picture may hang behind a sofa on purpose.
    out.push({ kind: 'implicit', check: 'corner-furniture', label: 'Über Eck: Möbel und Bilder kommen sich nicht in den Weg',
               pass: true, status: soft.length ? 'warn' : 'pass', failures: soft });
  }

  // 3d. Under a sloped ceiling (wall-shape.js): no picture and no drill hole above it.
  if (window.WandShape && WandShape.slope(s.wall)) {
    const out2 = [];
    const hung = f => !!(window.WandExport && WandExport.hangs && WandExport.hangs(f, s));      // it hangs: only said, in every app, as before the sheets (export-preflight.js)
    for (const f of frames) { const o = WandShape.over(f, s.wall), up = o.cm && hung(f); if (o.cm) out2.push({ frameIds: [f.id], severity: up ? 'warning' : 'error', message: up ? WandChecks.hungSlopeText(f, o, s) : `${WandChecks.called(f)} ragt über die Schräge: ${f.shape === 'circle' || f.shape === 'oval' ? 'der Rand' : 'die Ecke'} ${o.corner} um ${Math.ceil(o.cm)} cm.${WandShape.widthWhy(o)}`, residual: o.cm }); }
    for (const z of window.WandLedge ? WandLedge.list(s) : []) { const up = hung(z), m = WandShape.misfit(z, s.wall, up ? [] : WandLedge.screws(z)); if (m) out2.push({ frameIds: [], severity: up ? 'warning' : 'error', message: up ? WandChecks.hungSlopeText(z, m, s) : WandShape.misfitText(m, `„${z.label}“`, true), residual: m.cm || 0 }); }
    const fails = out2.some(q => q.severity === 'error');
    out.push({ kind: 'implicit', check: 'slope', label: 'Bilder bleiben unter der Schräge', pass: !fails, status: fails ? 'fail' : out2.length ? 'warn' : 'pass', failures: out2 });
  }

  // 4. Staircase safety distance (only on staircase walls).
  // The staircase code works on the open wall only; parked staircase walls are not joined into rows (room.js).
  if ((Object.hasOwn(s, 'planned') ? s.planned : s) === window.state && typeof isStaircaseWall === 'function' && isStaircaseWall() &&
      typeof getFrameStaircaseViolation === 'function') {
    const stair = [];
    for (const f of frames) {
      const v = getFrameStaircaseViolation(f);
      if (v) stair.push({ frameIds: [f.id], severity: v.severity, message: v.message,
        residual: v.requiredSafetyDistanceCm - v.minBottomCornerDistanceCm });
    }
    out.push({ kind: 'implicit', check: 'staircase', label: 'Sicherheitsabstand zur Treppe',
               pass: stair.length === 0, status: stair.length ? 'fail' : 'pass', failures: stair });
  }
  return out;
}

/**
 * Evaluate all enabled rules + implicit checks.
 * @param {object} [s=window.state]
 * @returns {{toleranceCm:number, rules:object[], implicit:object[],
 *            summary:{rules:number, rulesPassed:number, implicit:number,
 *                     implicitPassed:number, allPass:boolean}}}
 */
WandChecks.evaluate = function (s) {
  s = s || window.state;
  const tol = WandChecks.getToleranceCm(s);
  const frames = new Map((s.frames || []).map(f => [f.id, f]));
  const rules = (s.constraints || []).filter(c => c && c.enabled !== false)
    .map(c => _evaluateRule(c, frames, s.wall, tol));
  const implicit = _implicitChecks(s, tol);
  const rulesPassed = rules.filter(r => r.pass).length;
  const implicitPassed = implicit.filter(r => r.pass).length;
  return {
    toleranceCm: tol,
    rules,
    implicit,
    warnings: implicit.filter(r => r.status === 'warn').reduce((n, r) => n + WandZones.once(r.failures).length, 0),      // sentences, as they are shown
    summary: {
      rules: rules.length, rulesPassed,
      implicit: implicit.length, implicitPassed,
      allPass: rulesPassed === rules.length && implicitPassed === implicit.length,
    },
  };
};
