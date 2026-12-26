window.WandZones = window.WandZones || {};
WandZones.KINDS = {
furniture:  { label: 'Möbel',                color: '#8d6e63', clearanceCm: 10, blocks: 'frame' },
window:     { label: 'Fenster',              color: '#29b6f6', clearanceCm: 5,  blocks: 'frame' },
door:       { label: 'Tür',                  color: '#a1887f', clearanceCm: 5,  blocks: 'frame' },
outlet:     { label: 'Steckdose',            color: '#f9a825', clearanceCm: 10, blocks: 'drill', cables: true },
switch:     { label: 'Lichtschalter',        color: '#f9a825', clearanceCm: 10, blocks: 'drill', cables: true, reach: true },   // reach: no picture in front
'no-drill': { label: 'Nicht bohren',         color: '#e53935', clearanceCm: 0,  blocks: 'drill' },
custom:     { label: 'Sperrfläche',          color: '#78909c', clearanceCm: 0,  blocks: 'frame' },
niche:      { label: 'Nische',               color: '#6d7a99', clearanceCm: 0,  blocks: 'frame' },   // a recess in the wall (W2, schema 20)
};
WandZones.KIND_IDS = Object.keys(WandZones.KINDS);
WandZones.builtIn = z => z.kind !== 'furniture' || !!(z.furniture && WandZones.BUILT_IN_MODELS.includes(z.furniture.model));
WandZones.BUILT_IN_MODELS = ['lavabo', 'heizkoerper', 'cheminee'];
WandZones.isArea = z => z.kind === 'no-drill' || z.kind === 'custom';
WandZones.sides = function (b, wall) {
const cut = x => (window.WandShape ? WandShape.ceilingY(wall, x) : 0), up = Math.max(cut(b.x), cut(b.x + b.width));
return { left: b.x, right: wall.width - b.x - b.width, top: b.y - up, bottom: wall.height - b.y - b.height, slope: up > 0.05 };
};
WandZones.place = function (b, what, cm, wall) {
const s = WandZones.sides(b, wall);
if (what === 'left') b.x = cm;
else if (what === 'right') b.x += s.right - cm;
else if (what === 'top') b.y += cm - s.top;
else if (what === 'bottom') b.y += s.bottom - cm;
else if (what === 'width') b.width = cm;
else if (what === 'height') { b.y += b.height - cm; b.height = cm; }
};
WandZones.freeX = function (z, wall, pictures = []) {
const end = Math.max(0, wall.width - z.width), mid = end / 2, others = (wall.zones || []).filter(q => q.id !== z.id);
const hits = (list, x, m) => list.filter(q => x < q.x + q.width + m && x + z.width > q.x - m && z.y < q.y + q.height && z.y + z.height > q.y).length;
const fixed = others.filter(WandZones.builtIn), loose = [...pictures, ...others.filter(q => !WandZones.builtIn(q))];
let best = mid, least = 1e4;
for (let d = 0; d <= mid + 2; d += 2) for (const x of [Math.max(0, mid - d), Math.min(end, mid + d)]) {
const cost = hits(fixed, x, 4) * 1e4 + (WandZones.sides({ ...z, x }, wall).top < 0 ? 1e4 : 0) + hits(loose, x, 2) * 1e3 + Math.abs(x - mid);
if (cost < least) { least = cost; best = x; }
}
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
return WandZones.clipToWall({ x: z.x, y: 0, width: z.width, height: z.y + z.height }, wall);
};
WandZones.nearFlue = (zones, wall, x, y, tol = 0) => (zones || []).find(z => { const l = WandZones.flueLane(z, wall); return !!l && _wzInsideDepth(x, y, l) > tol; }) || null;
WandZones.flueText = label => `Hier kann der Kaminzug über „${label}“ liegen. Klär vor dem Bohren, wo er verläuft.`;
WandZones.cableLanes = function (z, wall) {
if (!WandZones.kindOf(z).cables || !wall || WandZones.isFlue(z)) return [];
const mode = WandZones.cablesOf(z);
if (mode === 'none') return [];
const w = Math.max(WandZones.CABLE_LANE_CM, z.width), h = Math.max(WandZones.CABLE_LANE_CM, z.height);
const lanes = [{ dir: 'senkrecht', x: z.x + z.width / 2 - w / 2, y: 0, width: w, height: wall.height }];
if (mode === 'both') lanes.push({ dir: 'waagrecht', x: 0, y: z.y + z.height / 2 - h / 2, width: wall.width, height: h });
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
const W = wall.width, H = wall.height;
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
x: _wzNum(z.x, -W, 2 * W, 0),
y: _wzNum(z.y, -H, 2 * H, 0),
width, height,
clearanceCm: _wzNum(z.clearanceCm, 0, 200, WandZones.KINDS[kind].clearanceCm),
...own,
...((kind === 'window' || kind === 'door') ? { look: window.WandFurniture ? WandFurniture.sanitizeLook(kind, z.look) : null } : {}),   // schema 15
...(WandZones.kindOf({ kind, ...own }).cables ? { cables: WandZones.cablesOf(z) }   // schema 14; kindOf, not KINDS: a lamp, a basin and a radiator have it from their model
: z.cables === 'both' ? { cables: 'both' } : {}),                                        // the careful answer waits here for the next lamp or outlet; no lane without kindOf(z).cables
...(kind === 'niche' ? { niche: { depthCm: _wzNum(z.niche && z.niche.depthCm, 1, 100, 20), pictures: !(z.niche && z.niche.pictures === false) } } : {}),   // schema 20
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
WandZones.noHole = z => { const k = WandZones.kindOf(z); return k.blocks === 'drill' ? [WandZones.expanded(z)] : k.body ? WandFurniture.bodyOf(z) : []; };
const _wzHoleDepth = (parts, p) => Math.max(0, ...parts.map(r => _wzInsideDepth(p.x, p.y, r)));
const _wzNoHole = (f, z) => { const parts = f.id === z.id ? [] : WandZones.noHole(z); return p => _wzHoleDepth(parts, p) > WandZones.HOLE_TOL_CM; };
const _wzLen = cm => `${cm.toFixed(1)} cm`;
function _wzClearanceNote(z, len = _wzLen) {
return z.clearanceCm > 0 ? ` (inkl. ${len(Number(z.clearanceCm))} Abstand)` : '';
}
WandZones.findIssues = function (input, tol = 0) {
const frameHits = [], drillHits = [], cableHits = [], len = input.len || _wzLen, holeTol = WandZones.HOLE_TOL_CM;
for (const z of input.zones || []) {
const kind = WandZones.kindOf(z);
const r = WandZones.expanded(z);
for (const f of (kind.blocks ? input.frames || [] : [])) {             // a plant or a floor lamp blocks nothing
if (kind.blocks === 'edge') {                                           // a niche that takes pictures: inside or outside, not across
const d = _wzOverlapDepth(f, r), inside = f.x >= r.x - tol && f.y >= r.y - tol && f.x + f.width <= r.x + r.width + tol && f.y + f.height <= r.y + r.height + tol;
if (d > tol && !inside) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, message: `${f.name} hängt über den Rand von „${z.label}“.` });
} else if (kind.blocks === 'frame') {
const d = _wzOverlapDepth(f, r);
if (d > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d,
message: `${f.name} ragt ${len(d)} in „${z.label}“${_wzClearanceNote(z, len)}.` });
const bad = kind.body ? (f.drillPoints || []).filter(_wzNoHole(f, z)) : [];      // a sofa stands in front: no body in the wall
if (bad.length) drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: _wzHoleDepth(WandZones.noHole(z), bad[0]), holes: bad.length, message: `Bohrpunkt von ${f.name} liegt in „${z.label}“.` });
} else {
const covered = kind.reach ? _wzOverlapDepth(f, z) : 0;
if (covered > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: covered, message: `${f.name} verdeckt „${z.label}“.` });
const deep = (f.drillPoints || []).map(p => _wzInsideDepth(p.x, p.y, r)).filter(d => d > holeTol);
if (deep.length) drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: deep[0], holes: deep.length,
message: `Bohrpunkt von ${f.name} liegt in „${z.label}“${_wzClearanceNote(z, len)}.` });
}
}
}
if (input.wall) for (const f of input.frames || []) {
for (const z of input.zones || []) {
const kind = WandZones.kindOf(z), bad = _wzNoHole(f, z);
const near = (f.drillPoints || []).filter(p => !bad(p))      // this hole is an error here already: say it once
.map(p => WandZones.nearCable([z], input.wall, p.x, p.y, holeTol)).filter(Boolean), c = near[0];
if (c) cableHits.push({ frameIds: [f.id], zoneId: z.id, residual: c.depth, holes: near.length,
message: kind.lanes === 'pipes'                                      // basin, radiator: a careful hint, not a measure
? `Bohrpunkt von ${f.name}: Hier können Leitungen zu „${z.label}“ liegen (${c.dir}).`
: `Bohrpunkt von ${f.name}: Hier könnte die Leitung zu „${z.label}“ liegen (${c.dir}).` });
}
}
return { frameHits, drillHits, cableHits };
};
WandZones.flueHits = function (input) {
return (input.frames || []).flatMap(f => (input.zones || []).flatMap(z => {
const l = WandZones.flueLane(z, input.wall), bad = _wzNoHole(f, z), deep = l ? (f.drillPoints || []).filter(p => !bad(p)).map(p => _wzInsideDepth(p.x, p.y, l)).filter(d => d > WandZones.HOLE_TOL_CM) : [];
return deep.length ? [{ frameIds: [f.id], zoneId: z.id, residual: deep[0], holes: deep.length, message: `Bohrpunkt von ${f.name}: ${WandZones.flueText(z.label)}` }] : [];
}));
};
WandZones.once = function (hits) {
const said = new Set(), key = h => JSON.stringify([h.frameIds, h.message]);
return hits.filter(h => !said.has(key(h)) && said.add(key(h)));
};
WandZones.framesForCheck = function (frames, s) {          // s: the wall's state, when it is not the open one
const rail = !!(window.WandRail && WandRail.isRail(s));
return (frames || []).map(f => {
const edgeOnly = rail || (window.WandExport && WandExport.hangs && WandExport.hangs(f, s || window.state)) ? true : window.WandHardware ? !WandHardware.hasDrillPoints(f, s) : false;   // no nail
const mounts = edgeOnly ? [] : (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
return { id: f.id, name: f.name || f.id, x: f.x, y: f.y, width: f.width, height: f.height,
drillPoints: mounts.filter(m => Number.isFinite(m.x) && Number.isFinite(m.y))
.map(m => ({ x: f.x + m.x, y: f.y + m.y })) };
});
};
