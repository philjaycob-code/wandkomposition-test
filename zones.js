window.WandZones = window.WandZones || {};
const _WZ_HOME = document.documentElement.dataset.app === 'home';
WandZones.KINDS = {
furniture:  { label: 'Möbel',                color: '#8d6e63', clearanceCm: 10, blocks: 'frame' },
window:     { label: 'Fenster',              color: '#29b6f6', clearanceCm: 5,  blocks: 'frame' },
door:       { label: 'Tür',                  color: '#a1887f', clearanceCm: 5,  blocks: 'frame' },
outlet:     { label: 'Steckdose',            color: '#f9a825', clearanceCm: 10, blocks: 'drill', cables: true },
switch:     { label: _WZ_HOME ? 'Schalter' : 'Lichtschalter',        color: '#f9a825', clearanceCm: 10, blocks: 'drill', cables: true, reach: true },   // reach: no picture in front
'no-drill': { label: 'Nicht bohren',         color: '#e53935', clearanceCm: 0,  blocks: 'drill' },
custom:     { label: _WZ_HOME ? 'Frei halten' : 'Sperrfläche',          color: '#78909c', clearanceCm: 0,  blocks: 'frame' },
niche:      { label: 'Nische',               color: '#6d7a99', clearanceCm: 0,  blocks: 'frame' },   // a recess in the wall (W2, schema 20)
};
WandZones.KIND_IDS = Object.keys(WandZones.KINDS);
WandZones.builtIn = z => z.kind !== 'furniture' || !!(z.furniture && WandZones.BUILT_IN_MODELS.includes(z.furniture.model));
WandZones.BUILT_IN_MODELS = ['lavabo', 'heizkoerper', 'cheminee'];
WandZones.isArea = z => z.kind === 'no-drill' || z.kind === 'custom';
WandZones.sides = function (b, wall) {
const r = window.WandShape ? WandShape.reach(b, wall) : null, top = r ? Math.min(b.y, -r.cm) : b.y;
return { left: b.x, right: wall.width - b.x - b.width, top, bottom: wall.height - b.y - b.height, slope: top < b.y - 0.05 };
};
WandZones.place = function (b, what, cm, wall) {
const s = WandZones.sides(b, wall);
if (what === 'left') b.x = cm;
else if (what === 'right') b.x += s.right - cm;
else if (what === 'top') b.y += cm - s.top;
else if (what === 'bottom') b.y += s.bottom - cm;
else if (what === 'width') {
const up = _wzFrom(b, 'top') ? _wzHeld(b, 'top', wall) : null;            // under a slope another width meets another piece of it: the figure stays (DM-3)
if (_wzFrom(b, 'right')) b.x = wall.width - _wzHeld(b, 'right', wall) - cm; else if (_wzFrom(b, 'left')) b.x = _wzHeld(b, 'left', wall);
b.width = cm;
if (up !== null) { const at = { ...b, width: Math.min(cm, wall.width) }; at.x = Math.max(0, Math.min(b.x, wall.width - at.width)); b.y += up - WandZones.sides(at, wall).top; }
}
else if (what === 'height') {
if (_wzFrom(b, 'top')) b.y += _wzHeld(b, 'top', wall) - s.top; else b.y = wall.height - (_wzFrom(b, 'bottom') ? _wzHeld(b, 'bottom', wall) : s.bottom) - cm;
b.height = cm;
}
};
const _WZ_SIDES = ['right', 'top', 'left', 'bottom'];
const _WZ_SAME = 0.06;                        // a drag rounds to a millimetre: that is no move
const _wzFrom = (z, side) => !!z.from && Number.isFinite(z.from[side]);
const _wzCeiling = (z, wall) => z.y - WandZones.sides(z, wall).top;
function _wzFigure(z, side, wall) {
const now = WandZones.sides(z, wall)[side], said = z.from[side], end = side === 'right' ? z.x <= 0.05 : side === 'top' ? z.y + z.height >= wall.height - 0.05 : true;      // a note counts until it is moved or measured anew (`measured`)
return Math.abs(now - said) < _WZ_SAME || (end && said > now) ? said : null;
}
function _wzHeld(z, side, wall) {
const now = WandZones.sides(z, wall)[side], said = _wzFigure(z, side, wall);
return said === null || Math.abs(now - said) < _WZ_SAME ? now : said;      // within the rounding: the exact edge stays
}
WandZones.kept = function (z, wall, sides = ['right', 'top']) {
const out = {};
for (const side of sides) {
const cm = _wzFrom(z, side) ? _wzFigure(z, side, wall) : null;
if (cm !== null && !((side === 'left' || side === 'bottom') && Math.abs(WandZones.sides(z, wall)[side] - cm) < _WZ_SAME)) out[side] = Math.round(cm * 1e4) / 1e4;      // back at its place: from the left and from the floor needs no note
}
return Object.keys(out).length ? out : null;
};
WandZones.measured = function (z, wall, said, was) {
const floor = said.top !== undefined;
if (was && said.top === undefined && Math.abs(_wzCeiling(z, wall) - _wzCeiling(was, wall)) > _WZ_SAME) said = { ...said, top: false };
const from = { ...z.from };                                            // `left`, `bottom`: a figure = the place a slip pushed it from (DM-2); another place typed or pulled ends that
if (said.right !== undefined) delete from.left;
if (floor) delete from.bottom;
for (const side of ['right', 'top']) if (said[side] === false) delete from[side]; else if (said[side]) from[side] = Math.round(WandZones.sides(z, wall)[side] * 1e3) / 1e3;
z.from = from;                                                          // a new object: whoever keeps the old one can put it back
for (const side of ['left', 'bottom']) if (Number.isFinite(said[side])) from[side] = said[side];
const kept = WandZones.kept(z, wall, _WZ_SIDES);
if (kept) z.from = kept; else delete z.from;
};
WandZones.dragged = function (z, was, wall) {
const moved = (...keys) => keys.some(k => Math.abs(z[k] - was[k]) > _WZ_SAME);
if (z.from) WandZones.measured(z, wall, { ...(moved('x', 'width') ? { right: false } : {}), ...(moved('y', 'height') ? { top: false } : {}) }, was);
};
WandZones.underNewCeiling = function (wall, change) {
const had = (wall.zones || []).filter(z => _wzFrom(z, 'top')).map(z => [z, _wzCeiling(z, wall)]);
change();
for (const [z, at] of had) if (Math.abs(_wzCeiling(z, wall) - at) > _WZ_SAME) WandZones.measured(z, wall, { top: false });
};
WandZones.unmet = (z, kept, wall) => Object.keys(kept).filter(side => Math.abs(WandZones.sides(z, wall)[side] - kept[side]) > 0.05);
WandZones.keep = function (z, kept, wall, stuck = []) {
const was = { x: z.x, y: z.y };
if (kept.right !== undefined) { WandZones.place(z, 'right', kept.right, wall); z.x = Math.round(Math.max(0, Math.min(z.x, wall.width - z.width)) * 1e4) / 1e4; }
if (kept.top !== undefined) { WandZones.place(z, 'top', kept.top, wall); z.y = Math.round(Math.min(wall.height - z.height, Math.max(0, z.y)) * 1e4) / 1e4; }
z.from = { ...Object.fromEntries(['left', 'bottom'].filter(side => _wzFrom(z, side)).map(side => [side, z.from[side]])), ...kept };
if (WandZones.unmet(z, kept, wall).some(side => !stuck.includes(side))) return 'edge';
return Math.abs(z.x - was.x) > 0.05 || Math.abs(z.y - was.y) > 0.05;
};
WandZones.names = function (list, after = false) {
const n = list.map(z => `„${z.label}“`);
return n.length < 2 ? n.join('') : n.length > 3 || new Set(n).size < n.length ? `${n.length} ${after ? 'eingebauten Dingen' : 'eingebaute Dinge'}` : `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`;
};
WandZones.keptText = function (went, edge, short = false) {
const names = WandZones.names;
if (short) return [went.length ? `${names(went)} ${went.length === 1 ? 'ist' : 'sind'} mitgegangen.` : '', edge.length ? `${names(edge)} ${edge.length === 1 ? 'steht' : 'stehen'} jetzt am Rand der Wand.` : ''].filter(Boolean).join(' ');
return [went.length === 1 ? `${names(went)} ist mitgegangen, der gemessene Abstand bleibt.` : went.length ? `${names(went)} sind mitgegangen, die gemessenen Abstände bleiben.` : '',
edge.length === 1 ? `${names(edge)} steht jetzt am Rand der Wand, weiter geht es nicht.` : edge.length ? `${names(edge)} stehen jetzt am Rand der Wand, weiter geht es nicht.` : ''].filter(Boolean).join(' ');
};
WandZones.meeting = function (moved, zones, was) {
const solid = z => WandZones.builtIn(z) && !WandZones.isArea(z) && z.kind !== 'niche', over = (a, b) => _wzOverlapDepth(a, b) > 0.05;
const place = z => was.get(z.id) || z, hit = new Set();
for (const a of moved.filter(solid)) for (const b of zones.filter(solid)) if (a !== b && over(a, b) && !over(place(a), place(b))) { hit.add(a); hit.add(b); }
return [...hit];
};
WandZones.meetingText = list => (list.length ? `${WandZones.names(list)} liegen jetzt übereinander. Prüf die Masse.` : '');
WandZones.freeX = function (z, wall, pictures = []) {
const end = Math.max(0, wall.width - z.width), mid = end / 2, others = (wall.zones || []).filter(q => q.id !== z.id);
const near = Math.max(2, z.clearanceCm || 0), tall = WandZones.kindOf(z).blocks === 'frame';      // what the check asks for around it, so its first place is not "zu nah" already (UR-1); up and down it asks that only where the picture itself counts, not its hole (NR-3)
const fixed = others.filter(WandZones.builtIn), loose = others.filter(q => !WandZones.builtIn(q));
const side = (q, x) => Math.max(q.x - x - z.width, x - q.x - q.width), level = q => Math.max(q.y - z.y - z.height, z.y - q.y - q.height);      // cm between them, below zero: they share that stretch
const hidden = (q, x) => side(q, x) < 0 && level(q) < 0, behind = (list, x) => list.filter(q => hidden(q, x)).length;
const gap = (q, x) => (tall && pictures.includes(q) ? Math.max(side(q, x), level(q)) : level(q) < 0 ? side(q, x) : near);
const lacks = x => Math.max(0, ...[...pictures, ...loose].filter(q => !hidden(q, x)).map(q => near - gap(q, x)));      // the cm that are missing beside those it does not lie behind
const shut = x => WandZones.sides({ ...z, x }, wall).top < 0 || fixed.some(q => side(q, x) < -1e-6 && level(q) < 0);
const tight = x => Math.max(0, ...fixed.filter(q => level(q) < 0).map(q => 4 - side(q, x)));      // 4 cm beside what is built in: a wish, better than behind a picture or over a thing (DM-1)
let best = mid, least = null;
const ask = x => {
if (x < 0 || x > end || shut(x)) return;
const cost = [behind(pictures, x), behind(loose, x), tight(x), lacks(x), Math.abs(x - mid)], i = least ? cost.findIndex((c, k) => Math.abs(c - least[k]) > 1e-6) : 0;
if (!least || (i >= 0 && cost[i] < least[i])) { least = cost; best = x; }
};
for (let d = 0; d <= mid + 2; d += 2) { ask(Math.max(0, mid - d)); ask(Math.min(end, mid + d)); }
if (!least || least.slice(0, 4).some(c => c > 1e-6)) for (const q of [...others, ...pictures]) for (const gap of [0, near, 4]) { ask(q.x - gap - z.width); ask(q.x + q.width + gap); }
return Math.round(best * 10) / 10;
};
WandZones.CABLES = { vertical: 'senkrecht', both: 'senkrecht und waagrecht', none: 'keine Leitung hier' };
WandZones.CABLE_LANE_CM = 20;
WandZones.HOLE_TOL_CM = 0.05;
WandZones.cablesOf = function (z) {
return z.cables === undefined ? 'vertical' : Object.keys(WandZones.CABLES).includes(z.cables) ? z.cables : 'both';
};
WandZones.isFlue = z => WandZones.kindOf(z).lanes === 'flue';
WandZones.FLUE_COLOR = '#a4572a';                                    // brick, so that nobody takes it for a cable zone
WandZones.FLUES = { vertical: 'bis zur Decke', none: 'kein Kaminzug hier' };
WandZones.flueLane = function (z, wall) {
if (!wall || !WandZones.isFlue(z) || WandZones.cablesOf(z) === 'none') return null;
return WandZones.clipToWall({ x: z.x, y: 0, width: z.width, height: Math.max(...WandZones.places(z).map(q => q.y)) + z.height }, wall);
};
WandZones.nearFlue = (zones, wall, x, y, tol = 0) => (zones || []).find(z => { const l = WandZones.flueLane(z, wall); return !!l && _wzInsideDepth(x, y, l) > tol; }) || null;
WandZones.flueText = label => `Hier kann der Kaminzug über „${label}“ liegen. Klär vor dem Bohren, wo er verläuft.`;
WandZones.cableLanes = function (z, wall) {
if (!WandZones.kindOf(z).cables || !wall || WandZones.isFlue(z)) return [];
const mode = WandZones.cablesOf(z);
if (mode === 'none') return [];
const w = Math.max(WandZones.CABLE_LANE_CM, z.width), h = Math.max(WandZones.CABLE_LANE_CM, z.height);
const lanes = [{ dir: 'senkrecht', x: z.x + z.width / 2 - w / 2, y: 0, width: w, height: wall.height }];
if (mode === 'both') for (const q of WandZones.places(z)) lanes.push({ dir: 'waagrecht', x: 0, y: q.y + z.height / 2 - h / 2, width: wall.width, height: h });
return lanes.map(l => ({ dir: l.dir, ...WandZones.clipToWall(l, wall) })).filter(l => l.width > 0);
};
WandZones.nearCable = function (zones, wall, x, y, tol = 0) {
for (const z of zones || []) {
for (const lane of WandZones.cableLanes(z, wall)) {
const depth = _wzInsideDepth(x, y, lane);
if (depth > tol) return { zone: z, dir: lane.dir, depth };
}
}
return null;
};
WandZones.list = function (s) {
return (s && s.wall && Array.isArray(s.wall.zones)) ? s.wall.zones : [];
};
WandZones.kindOf = function (z) {
const k = WandZones.KINDS[z && z.kind] || WandZones.KINDS.custom;
const m = z && z.kind === 'furniture' && z.furniture && window.WandFurniture && WandFurniture.MODELS[z.furniture.model];
if (z && z.kind === 'niche') return z.niche && z.niche.pictures ? { ...k, blocks: 'edge' } : k;
if (!m || !(m.free || m.lanes || m.hang)) return k;
return { ...k, ...(m.lanes || m.hang ? { body: true } : {}), ...(m.free ? { blocks: null, clearanceCm: 0 } : {}), ...(m.lanes ? { cables: true, lanes: m.lanes } : {}) };
};
WandZones.expanded = function (z) {
const c = Math.max(0, Number(z.clearanceCm) || 0);
const up = window.WandLedge && WandLedge.is(z) ? 0 : c;
return { x: z.x - c, y: z.y - up, width: z.width + 2 * c, height: z.height + up + c };
};
WandZones.clipToWall = function (r, wall) {
const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y);
const x1 = Math.min(wall.width, r.x + r.width), y1 = Math.min(wall.height, r.y + r.height);
return (x1 > x0 && y1 > y0) ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
};
WandZones.create = function (kind, wall, overrides = {}) {
if (!WandZones.KINDS[kind]) kind = 'custom';
const W = wall.width, H = wall.height;
const presets = {
furniture:  { width: Math.min(200, W), height: Math.min(80, H) },
window:     { width: Math.min(100, W), height: Math.min(120, H) },
door:       { width: Math.min(90, W),  height: Math.min(205, H) },
outlet:     { width: Math.min(8, W),   height: Math.min(8, H) },
switch:     { width: Math.min(8, W),   height: Math.min(8, H) },
'no-drill': { width: Math.min(20, W),  height: Math.min(60, H) },
custom:     { width: Math.min(50, W),  height: Math.min(50, H) },
niche:      { width: Math.min(60, W),  height: Math.min(80, H) },
};
const p = presets[kind];
const y = (kind === 'furniture' || kind === 'door') ? H - p.height
: kind === 'outlet' ? Math.max(0, H - 30 - p.height)
: kind === 'switch' ? Math.max(0, H - 105 - p.height / 2)
: kind === 'niche' ? Math.max(0, H - 100 - p.height)                                        // its lower edge 100 cm above the floor
: (H - p.height) / 2;
return {
id: 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
kind,
label: WandZones.KINDS[kind].label,
x: (W - p.width) / 2,
y,
width: p.width,
height: p.height,
clearanceCm: WandZones.KINDS[kind].clearanceCm,
...(kind === 'furniture' ? { furniture: null } : {}),
...(kind === 'window' || kind === 'door' ? { look: null } : {}),          // schema 15: how it looks (furniture.js OPENINGS)
...(WandZones.KINDS[kind].cables ? { cables: 'vertical' } : {}),
...(kind === 'niche' ? { niche: { depthCm: 20, pictures: true } } : {}),
...overrides,
};
};
function _wzNum(v, min, max, fallback) {
const n = Number(v);
return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
WandZones.sanitize = function (zones, wall) {
if (!Array.isArray(zones)) return [];
const seen = new Set();
const out = [];
for (const z of zones) {
if (!z || typeof z !== 'object') continue;
const id = typeof z.id === 'string' && z.id && !seen.has(z.id) ? z.id : null;
if (!id) continue;
seen.add(id);
const kind = WandZones.KINDS[z.kind] ? z.kind : 'custom';
const width = _wzNum(z.width, 0.5, 10000, NaN), height = _wzNum(z.height, 0.5, 10000, NaN);
if (!Number.isFinite(width) || !Number.isFinite(height)) continue;
const own = kind === 'furniture' && window.WandFurniture ? { furniture: WandFurniture.sanitize(z.furniture) } : {};
out.push({
id, kind,
label: (typeof z.label === 'string' && z.label.trim() ? z.label.trim() : WandZones.KINDS[kind].label).slice(0, 60),
x: _wzNum(z.x, -10000, 10000, 0),                                    // not by the wall: it may be too small just now (DR-1)
y: _wzNum(z.y, -10000, 10000, 0),
width, height,
clearanceCm: _wzNum(z.clearanceCm, 0, 200, WandZones.KINDS[kind].clearanceCm),
...(from => (Object.keys(from).length ? { from } : {}))(Object.fromEntries(_WZ_SIDES.filter(k => z.from && typeof z.from === 'object' && typeof z.from[k] === 'number' && Math.abs(z.from[k]) <= 10000).map(k => [k, z.from[k]]))),   // schema 24
...own,
...((kind === 'window' || kind === 'door') ? { look: window.WandFurniture ? WandFurniture.sanitizeLook(kind, z.look) : null } : {}),   // schema 15
...(WandZones.kindOf({ kind, ...own }).cables ? { cables: WandZones.cablesOf(z) }   // schema 14; kindOf, not KINDS: a lamp, a basin and a radiator have it from their model
: z.cables === 'both' ? { cables: 'both' } : {}),                                        // the careful answer waits here for the next lamp or outlet; no lane without kindOf(z).cables
...(kind === 'niche' ? { niche: { depthCm: _wzNum(z.niche && z.niche.depthCm, 1, 100, 20), pictures: !(z.niche && z.niche.pictures === false) } } : {}),   // schema 20
...(kind === 'door' && typeof z.twinId === 'string' && z.twinId && z.twinId.length <= 60 && z.twinId !== id
? { twinId: z.twinId, ...(typeof z.twinX === 'number' && Math.abs(z.twinX) <= 10000 ? { twinX: Math.round(z.twinX * 100) / 100 } : {}) } : {}),
});
}
return out;
};
function _wzOverlapDepth(a, b) {
const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
return (ox > 0 && oy > 0) ? Math.min(ox, oy) : 0;
}
function _wzInsideDepth(px, py, r) {
if (r.round) { const a = r.width / 2, b = r.height / 2; return Math.max(0, 1 - Math.hypot((px - r.x - a) / a, (py - r.y - b) / b)) * Math.max(a, b); }
const d = Math.min(px - r.x, r.x + r.width - px, py - r.y, r.y + r.height - py);
return d > 0 ? d : 0;
}
WandZones.places = z => (z.orY === undefined ? [z] : [z, { ...z, y: z.orY, orY: undefined }]);
WandZones.inPlan = z => (z.moved ? { ...z, x: z.moved.x, y: z.moved.y, orY: undefined, moved: undefined } : z);
function _wzWhy(hits, zones, inPlan) {
const of = new Map(zones.filter(z => z.moved).map(z => [z.id, z]));
if (of.size) for (const [k, list] of Object.entries(hits)) for (const h of list) {
const z = of.get(h.zoneId), p = z && inPlan()[k].find(q => q.zoneId === h.zoneId && q.frameIds[0] === h.frameIds[0]);
if (!z || (p && (k !== 'frameHits' || p.message === h.message))) continue;
Object.assign(h, { measured: z.moved.to }, p ? { also: true } : {});
h.message += WandShape.widthWhy(h);
}
return hits;
}
const _wzNoHoleAt = z => { const k = WandZones.kindOf(z); return k.blocks === 'drill' ? [WandZones.expanded(z)] : k.body ? WandFurniture.bodyOf(z) : k.blocks && z.kind !== 'furniture' ? [z] : []; };
WandZones.noHole = z => WandZones.places(z).flatMap(_wzNoHoleAt);
const _wzWithin = (f, z, tol = 0.05) => f.x >= z.x - tol && f.y >= z.y - tol && f.x + f.width <= z.x + z.width + tol && f.y + f.height <= z.y + z.height + tol;
const _wzInNiche = (f, z, tol) => (f.ledge || WandZones.kindOf(z).blocks !== 'edge' ? [] : WandZones.places(z).filter(q => _wzWithin(f, tol === undefined ? q : WandZones.expanded(q), tol)));
WandZones.across = (f, q, tol = 0) => { const r = WandZones.expanded(q); return _wzOverlapDepth(f, r) > tol && !_wzWithin(f, r, tol); };
const _wzDepths = (f, z, grown) => { const all = WandZones.places(z).map(q => _wzOverlapDepth(f, grown(q))); return { d: Math.max(...all), least: Math.min(...all) }; };
const _wzLedgeIn = (f, z) => !!f.ledge && (z.kind === 'niche' || z.kind === 'custom') && WandZones.places(z).some(q => _wzWithin({ ...f, ...f.ledge }, q));
WandZones.guessed = (f, s) => !!(window.WandHang && WandHang.assumed(f)) || !!(window.WandHardware && ['unmeasured', 'estimated', 'invalid'].includes(WandHardware.frameStatus(f, s)));
WandZones.holeAt = (at, label) => (at === 'in' ? `in „${label}“` : at === 'off' ? `nicht in „${label}“, das Bild schon` : at === 'maybe' ? `vielleicht zu nah an „${label}“` : `zu nah an „${label}“`);
const _wzHoleDepth = (parts, p) => Math.max(0, ...parts.map(r => _wzInsideDepth(p.x, p.y, r)));
const _wzNoHole = (f, z) => { const parts = f.id === z.id || _wzLedgeIn(f, z) ? [] : WandZones.noHole(z), own = f.id === z.id ? [] : _wzInNiche(f, z), tol = WandZones.HOLE_TOL_CM;
return p => (own.length ? !f.guess && own.some(q => !(p.x > q.x - tol && p.x < q.x + q.width + tol && p.y > q.y - tol && p.y < q.y + q.height + tol)) : _wzHoleDepth(parts, p) > tol); };
const _wzSay = (home, trade) => (_WZ_HOME ? home : trade);
const _wzWho = name => { const n = String(name), bare = n.replace(/^"(.*)"$/, '$1'); return /^„.*“$/.test(bare) || /^(Bild|Rahmen|Poster|Leinwand|Band|Nummer) \d/.test(bare) ? bare : `„${bare}“`; };
const _wzLen = cm => `${cm.toFixed(1)} cm`;
function _wzClearanceNote(z, len = _wzLen) {
return z.clearanceCm > 0 ? _wzSay(` (nötig: ${len(Number(z.clearanceCm))})`, ` (inkl. ${len(Number(z.clearanceCm))} Abstand)`) : '';
}
const _wzHole = (name, short) => _wzSay(`${short ? 'Loch' : 'Ein Loch'} von ${_wzWho(name)}`, `Bohrpunkt von ${name}`);
function _wzNearText(f, z, { d, least, maybe }, tol, len) {
const own = _wzDepths(f, z, q => q), who = _wzWho(f.name);
if (own.least > tol) return `${who} liegt über „${z.label}“.`;
if (own.d > tol) return maybe ? `${who} liegt vielleicht über „${z.label}“.` : `${who} liegt zu nah an „${z.label}“${_wzClearanceNote(z, len)}.`;
return `${who}: ${maybe ? 'vielleicht ' : len(least) !== len(d) ? 'bis zu ' : ''}${len(d)} zu nah an „${z.label}“${_wzClearanceNote(z, len)}.`;
}
WandZones.findIssues = function (input, tol = 0) {
const frameHits = [], drillHits = [], cableHits = [], rimHits = [], len = input.len || _wzLen, holeTol = WandZones.HOLE_TOL_CM;
for (const z of input.zones || []) {
const kind = WandZones.kindOf(z);
const r = WandZones.expanded(z);
for (const f of (kind.blocks ? input.frames || [] : [])) {             // a plant or a floor lamp blocks nothing
if (kind.blocks === 'edge') {                                           // a niche that takes pictures: inside or outside, not across
const at = WandZones.places(z).map(q => (WandZones.across(f, q, tol) ? _wzOverlapDepth(f, WandZones.expanded(q)) : 0)), d = Math.max(...at);
if (d && at.includes(0)) rimHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, ...(_wzInNiche(f, z, tol).length ? { own: true } : {}), message: `${_wzSay(`${_wzWho(f.name)} liegt vielleicht über dem Rand von „${z.label}“.`, `${f.name} hängt vielleicht über den Rand von „${z.label}“.`)} Miss nach, wie hoch „${z.label}“ liegt.` });
else if (d) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, message: _wzSay(`${_wzWho(f.name)} liegt über dem Rand von „${z.label}“.`, `${f.name} hängt über den Rand von „${z.label}“.`) });
} else if (kind.blocks === 'frame') {
const { d, least } = _wzDepths(f, z, WandZones.expanded), maybe = least <= tol;
if (d > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, ...(maybe ? { maybe } : {}),
message: _wzSay(_wzNearText(f, z, { d, least, maybe }, tol, len), `${f.name} ragt ${maybe ? 'vielleicht ' : len(least) !== len(d) ? 'bis zu ' : ''}${len(d)} in „${z.label}“${_wzClearanceNote(z, len)}.`) });
} else {
const { d: covered, least } = kind.reach ? _wzDepths(f, z, q => q) : { d: 0 }, maybe = least <= tol;
if (covered > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: covered, ...(maybe ? { maybe } : {}), message: `${_wzSay(_wzWho(f.name), f.name)} verdeckt ${maybe ? 'vielleicht ' : ''}„${z.label}“.` });
const deep = (f.drillPoints || []).map(p => _wzHoleDepth(WandZones.noHole(z), p)).filter(d => d > holeTol), sure = (f.drillPoints || []).some(p => _wzInsideDepth(p.x, p.y, r) > holeTol);
if (deep.length) drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: deep[0], holes: deep.length, at: sure ? 'near' : 'maybe',
message: sure ? _wzSay(z.clearanceCm > 0 ? `Ein Loch von ${_wzWho(f.name)} liegt in „${z.label}“ oder zu nah daran${_wzClearanceNote(z, len)}.` : `Ein Loch von ${_wzWho(f.name)} liegt in „${z.label}“.`, `Bohrpunkt von ${f.name} liegt in „${z.label}“${_wzClearanceNote(z, len)}.`) : `${_wzHole(f.name)} liegt ${WandZones.holeAt('maybe', z.label)}.` });
}
if (kind.blocks !== 'drill') {                                          // in the thing itself; a sofa stands in front and has no body in the wall
const bad = (f.drillPoints || []).filter(_wzNoHole(f, z)), at = _wzInNiche(f, z).length ? 'off' : bad.some(p => _wzHoleDepth(_wzNoHoleAt(z), p) > holeTol) ? 'in' : 'maybe';
const said = !input.holes && !kind.body && frameHits.some(h => h.zoneId === z.id && h.frameIds[0] === f.id && (!h.maybe || at === 'maybe'));      // a hole that is in there for sure is more than a picture that perhaps is
if (bad.length && !said) drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: _wzHoleDepth(WandZones.noHole(z), bad[0]), holes: bad.length, at, message: `${_wzHole(f.name)} liegt ${WandZones.holeAt(at, z.label)}.` });
}
}
}
if (input.wall) for (const f of input.frames || []) {
for (const z of input.zones || []) {
const kind = WandZones.kindOf(z), bad = _wzNoHole(f, z);
const near = (f.drillPoints || []).filter(p => !bad(p))      // this hole is an error here already: say it once
.map(p => WandZones.nearCable([z], input.wall, p.x, p.y, holeTol)).filter(Boolean), c = near[0];
if (c) cableHits.push({ frameIds: [f.id], zoneId: z.id, residual: c.depth, holes: near.length, dir: c.dir,
message: kind.lanes === 'pipes'                                      // basin, radiator: a careful hint, not a measure
? `${_wzHole(f.name, true)}: Hier können Leitungen zu „${z.label}“ liegen (${c.dir}).`
: `${_wzHole(f.name, true)}: Hier ${_wzSay('kann', 'könnte')} die Leitung zu „${z.label}“ liegen (${c.dir}).` });
}
}
let plan = null;
const out = { rimHits, ..._wzWhy({ frameHits, drillHits, cableHits }, input.zones || [], () => (plan ??= WandZones.findIssues({ ...input, zones: input.zones.map(WandZones.inPlan) }, tol))) };      // rimHits: their sentence says already what to measure
for (const h of frameHits) if (h.maybe) h.message += ` Miss nach, wie hoch „${input.zones.find(z => z.id === h.zoneId).label}“ liegt.`;
return out;
};
WandZones.flueHits = function (input) {
const flueHits = (input.frames || []).flatMap(f => (input.zones || []).flatMap(z => {
const l = WandZones.flueLane(z, input.wall), bad = _wzNoHole(f, z), deep = l ? (f.drillPoints || []).filter(p => !bad(p)).map(p => _wzInsideDepth(p.x, p.y, l)).filter(d => d > WandZones.HOLE_TOL_CM) : [];
return deep.length ? [{ frameIds: [f.id], zoneId: z.id, residual: deep[0], holes: deep.length, message: `${_wzHole(f.name, true)}: ${WandZones.flueText(z.label)}` }] : [];
}));
return _wzWhy({ flueHits }, input.zones || [], () => ({ flueHits: WandZones.flueHits({ ...input, zones: input.zones.map(WandZones.inPlan) }) })).flueHits;
};
WandZones.once = function (hits) {
const said = new Set(), key = h => JSON.stringify([h.frameIds, h.message]);
return hits.filter(h => !said.has(key(h)) && said.add(key(h)));
};
WandZones.framesForCheck = function (frames, s) {          // s: the wall's state, when it is not the open one
const rail = !!(window.WandRail && WandRail.isRail(s)), hook = window.WandMounting ? WandMounting.hookCm(s || window.state) : 0;      // a picture hook's nail sits higher: there is the hole
return (frames || []).map(f => {
const edgeOnly = rail || (window.WandExport && WandExport.hangs && WandExport.hangs(f, s || window.state)) ? true : window.WandHardware ? !WandHardware.hasDrillPoints(f, s) : false;   // no nail
const mounts = edgeOnly ? [] : (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
return { id: f.id, name: f.name || f.id, x: f.x, y: f.y, width: f.width, height: f.height, ...(!edgeOnly && WandZones.guessed(f, s) ? { guess: true } : {}),
drillPoints: mounts.filter(m => Number.isFinite(m.x) && Number.isFinite(m.y))
.map(m => ({ x: f.x + m.x, y: f.y + m.y - hook })) };
});
};
