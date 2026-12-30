window.WandShape = window.WandShape || {};
WandShape.GAP_CM = 8;               // the gap a picture keeps under the slope
WandShape.SNAP_CM = 6;              // nearer than gap + this, a dragged picture snaps to the gap
WandShape.MIN_LOW_CM = 40;          // the low end of a slope at least this high
WandShape.sanitize = function (s, wall) {
if (!s || typeof s !== 'object') return null;
const n = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
const W = wall && wall.width || 400, H = wall && wall.height || 250;
return { side: s.side === 'left' ? 'left' : 'right', startCm: n(s.startCm, 0, 10000, Math.round(W / 2)),
lowCm: n(s.lowCm, WandShape.MIN_LOW_CM, 10000, Math.round(H / 2)), gable: !!s.gable, gapCm: n(s.gapCm, 0, 40, WandShape.GAP_CM), flatCm: n(s.flatCm, 0, 10000, 0) };
};
WandShape.slope = function (wall) {
const s = wall && wall.slope;
if (!s) return null;
const W = wall.width, H = wall.height, low = Math.max(WandShape.MIN_LOW_CM, Math.min(H - 1, s.lowCm)), drop = H - low;
const all = Math.max(1, Math.min(s.gable ? W / 2 : W, W - Math.max(0, Math.min(W - 10, s.startCm)))), flat = Math.max(0, Math.min(s.flatCm || 0, all - 1)), run = all - flat;
return { side: s.side === 'left' ? 'left' : 'right', gable: !!s.gable, run, flat, drop, low, gap: Number.isFinite(s.gapCm) ? s.gapCm : WandShape.GAP_CM,
angle: Math.atan2(drop, run) * 180 / Math.PI };
};
function _wsRuns(wall, s) {
const left = s.side === 'left' || s.gable, right = s.side === 'right' || s.gable, W = wall.width, P = wall.plannedWidth ?? W;
if (P === W) return { left: left ? s.run : 0, right: right ? s.run : 0, low: left ? s.flat : 0, end: right ? W - s.flat : W };
const run = width => WandShape.slope({ ...wall, width, plannedWidth: undefined }).run;
const flat = width => WandShape.slope({ ...wall, width, plannedWidth: undefined }).flat;
return { left: left ? run(Math.max(W, P)) : 0, right: right ? run(Math.min(W, P)) : 0, low: left ? flat(Math.max(W, P)) : 0, end: Math.min(W, P) - (right ? flat(Math.min(W, P)) : 0) };
}
WandShape.runs = wall => { const s = WandShape.slope(wall); return s && _wsRuns(wall, s); };
WandShape.ceilingY = function (wall, x) {
const s = WandShape.slope(wall);
if (!s) return 0;
const r = _wsRuns(wall, s);
let y = 0;
if (r.right && x > r.end - r.right) y = Math.max(y, Math.min(1, (x - (r.end - r.right)) / r.right) * s.drop);
if (r.left && x < r.low + r.left) y = Math.max(y, Math.min(1, (r.low + r.left - x) / r.left) * s.drop);
return y;
};
WandShape.ceilingUnsure = (wall, x) => wall.plannedWidth != null && wall.plannedWidth !== wall.width && !!wall.slope
&& Math.abs(WandShape.ceilingY({ ...wall, plannedWidth: undefined }, x) - WandShape.ceilingY({ ...wall, width: wall.plannedWidth, plannedWidth: undefined }, x)) > 0.05;
WandShape.outline = function (wall) {
const W = wall.width, H = wall.height, s = WandShape.slope(wall);
if (!s) return [[0, 0], [W, 0], [W, H], [0, H]];
const r = _wsRuns(wall, s), from = r.end - r.right, end = [[r.end, s.drop], ...(r.end < W ? [[W, s.drop]] : [])], low = r.low > 0 ? [[0, s.drop], [r.low, s.drop]] : [[0, s.drop]];
if (r.left && r.right && r.low + r.left > from + 1e-9) {              // the lower halves of two gables: they meet below the top
const x = (1 + r.low / r.left + from / r.right) / (1 / r.right + 1 / r.left);
return [...low, [x, (1 + r.low / r.left - x / r.left) * s.drop], ...end, [W, H], [0, H]];
}
return [...(r.left ? [...low, [r.low + r.left, 0]] : [[0, 0]]), ...(r.right ? [[from, 0], ...end] : [[W, 0]]), [W, H], [0, H]];
};
const _wsRound = f => f.shape === 'circle' || f.shape === 'oval';
const _wsFalls = (wall, s) => { const r = _wsRuns(wall, s); return [[r.left, -1], [r.right, 1]].filter(([run]) => run).map(([run, dir]) => ({ dir, m: s.drop / run, from: dir < 0 ? r.low + run : r.end - run, end: dir < 0 ? r.low : r.end, level: dir < 0 ? r.low > 0 : r.end < wall.width })); };
const _wsTouch = (f, dir, m) => { const rx = f.width / 2, ry = (f.height || 0) / 2; return _wsRound(f) && rx && ry ? rx + dir * m * rx * rx / Math.hypot(m * rx, ry) : dir < 0 ? 0 : f.width; };
WandShape.reach = function (f, wall = state.wall, inside = false) {
const s = WandShape.slope(wall);
if (!s) return null;
const W = wall.width, rx = f.width / 2, ry = (f.height || 0) / 2, cx = f.x + rx, round = _wsRound(f);
let best = null;
for (const { dir, m, from, end, level } of _wsFalls(wall, s)) {
const line = x => dir * ((!level ? x : dir > 0 ? Math.min(x, end) : Math.max(x, end)) - from) * m;      // past its end it stays as low as there
const lo = Math.max(f.x, 0, inside && dir > 0 ? from : 0), hi = Math.min(f.x + f.width, W, inside && dir < 0 ? from : W);
if (lo > hi) continue;
let x = Math.max(lo, Math.min(hi, f.x + _wsTouch(f, dir, m)));
if (level && round && (x - end) * dir > 0) x = Math.max(lo, Math.min(hi, dir > 0 ? Math.min(x, Math.max(end, cx)) : Math.max(x, Math.min(end, cx))));      // there its top meets the low ceiling first
const y = f.y + (round && rx ? ry - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)) : 0), cm = line(x) - y;
if (!best || cm > best.cm) best = { cm, x, y };
}
return best;
};
const _wsAbove = (wall, x, y) => { const c = WandShape.ceilingY(wall, x); return c > 0.05 && c - y > 0.05; };
WandShape.over = function (f, wall = state.wall) {
const r = WandShape.reach(f, wall, true);
let on = !!r && r.cm > 0.05;
if (on && r.y < 0) {                                     // it reaches over the top of the wall: over the slope as well only when it still lies on it below that edge
const rx = f.width / 2, ry = f.height / 2, half = f.y + f.height <= 0 ? null : f.shape === 'circle' || f.shape === 'oval' ? rx * Math.sqrt(1 - ((f.y + ry) / ry) ** 2) : rx;
on = half !== null && Math.max(WandShape.ceilingY(wall, f.x + rx - half), WandShape.ceilingY(wall, f.x + rx + half)) > 0.05;
}
return on ? { cm: r.cm, corner: r.x > f.x + f.width / 2 ? 'oben rechts' : 'oben links', ..._wsWide(wall, w => !WandShape.over(f, w).cm) } : { cm: 0, corner: null };
};
const _wsWide = (wall, fits) => (wall.plannedWidth != null && wall.plannedWidth !== wall.width && fits({ ...wall, width: wall.plannedWidth, plannedWidth: undefined }) ? { measured: wall.width } : {});
WandShape.widthWhy = m => (m && m.measured ? ` ${m.also ? '' : 'Grund ist die Breite: '}Die Wand ist mit ${WandUnits.screenLength(m.measured)} gemessen.` : '');
WandShape.overText = (f, o) => `${f.shape === 'circle' || f.shape === 'oval' ? 'Der Rand' : 'Die Ecke'} ${o.corner} ragt ${WandUnits.screenLength(Math.ceil(o.cm - 1e-6))} hinaus.${WandShape.widthWhy(o)}`;
WandShape.misfit = function (box, wall, holes = []) {
if (!WandShape.slope(wall)) return null;
const { cm, measured } = WandShape.over(box, wall), up = w => holes.some(h => _wsAbove(w, h.x, h.y));
return cm ? { cm, ...(measured ? { measured } : {}) } : up(wall) ? { hole: true, ..._wsWide(wall, w => !up(w)) } : null;
};
WandShape.misfitText = (m, who, ledge = false) => (m.hole ? `Ein Loch für ${who} liegt über der Schräge. Dort ist keine Wand.${WandShape.widthWhy(m)} Verschieb ${ledge ? _wzSay('die Bilderleiste', 'die Leiste') : 'das Bild'}.`
: `${who} ragt ${WandUnits.screenLength(Math.ceil(m.cm - 1e-6))} über die Schräge hinaus.${WandShape.widthWhy(m)} Schieb ${ledge ? 'sie' : 'es'} unter die Schräge.`);
WandShape.onWall = (x, y, wall) => x > 0.05 && x < wall.width - 0.05 && y > 0.05 && y < wall.height - 0.05;
WandShape.insteadOfHoles = function (item, holes) {
if (WandExport.hangs(item, state)) return '';
const ledge = !!window.WandLedge && WandLedge.is(item), up = ledge ? 0 : WandMounting.hookCm(state), who = () => (ledge ? `„${item.label}“` : WandChecks.called(item)), W = WandMounting.asMeasured(state).wall;
const at = holes.map(h => ({ x: h.x, y: h.y - up })), m = WandShape.misfit(item, W, at);
return m ? WandShape.misfitText(m, who(), ledge)
: at.some((h, i) => !WandShape.onWall(h.x, h.y, W) || holes[i].y > W.height + 0.005) ? `Ein Loch für ${who()} liegt ausserhalb der Wand${W.width < state.wall.width && at.some(h => !WandShape.onWall(h.x, h.y, W) && WandShape.onWall(h.x, h.y, state.wall)) ? `, sie ist nur ${WandUnits.formatLength(W.width)} breit` : ''}. Verschieb ${ledge ? _wzSay('die Bilderleiste', 'die Leiste') : 'das Bild'}.` : '';
};
WandShape.noHoles = function (item) {
const holes = window.WandLedge && WandLedge.is(item) ? WandLedge.screws(item) : getFrameDrillMounts(item).map(m => ({ x: item.x + m.x, y: item.y + m.y }));
return holes.length ? WandShape.insteadOfHoles(item, holes) : '';
};
WandShape.between = function (y, f, gap = 0, wall = state.wall) {
const s = WandShape.slope(wall), W = wall.width, rx = f.width / 2, ry = (f.height || 0) / 2;
let lo = 0, hi = W - f.width;
for (const { dir, m, from, level } of s ? _wsFalls(wall, s) : []) {
if (level && y - gap >= s.drop) continue;                              // past its end the ceiling stays as low as there
const at = _wsTouch(f, dir, m), top = _wsRound(f) && rx ? ry - ry * Math.sqrt(Math.max(0, 1 - ((at - rx) / rx) ** 2)) : 0, x = from + dir * (y + top - gap) / m - at;
if (dir < 0) lo = Math.max(lo, x); else hi = Math.min(hi, x);
}
return [lo, hi];
};
WandShape.nearest = function (f, gap = 0, { at = null, ok = () => true, wall = state.wall } = {}) {
const low = wall.height - f.height, x = Math.max(0, Math.min(f.x, wall.width - f.width)), y = at === null ? Math.max(0, Math.min(f.y, low)) : at;
if (low < -0.005 || f.width > wall.width + 0.005) return null;
const up = v => Math.ceil(v * 100 - 1e-6) / 100, far = p => (p ? Math.hypot(p.x - x, p.y - y) : Infinity);
const side = v => { const [lo, hi] = WandShape.between(v, f, gap, wall); return lo > hi ? null : { x: x < lo ? Math.min(hi, up(lo)) : x > hi ? Math.max(lo, -up(-hi)) : x, y: v }; };
const can = p => (p && p.y <= low + 1e-6 && ok(p) ? p : null), need = Math.max(y, WandShape.reach({ ...f, x, y }, wall) ? y + WandShape.reach({ ...f, x, y }, wall).cm + gap : 0);
if (need <= y + 1e-6 && can({ x, y })) return { x, y };
const one = [at === null && { x, y: need <= low + 1e-6 ? Math.min(low, up(need)) : Infinity }, side(y)].filter(Boolean).sort((p, q) => far(p) - far(q)).map(can).find(Boolean);
if (one || at !== null) return one || null;
let lo = y, hi = low;
for (let i = 0; i < 60; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3, wa = far(side(a)); if (wa === Infinity || wa > far(side(b))) lo = a; else hi = b; }
return can(side(Math.min(low, up(hi)))) || can(side(low));
};
function _wsBoth() {
const w = state.wall, real = WandMounting.asMeasured(state).wall;
return real.plannedWidth == null ? w : { ...w, width: Math.min(real.width, w.width), plannedWidth: Math.max(real.width, w.width) };
}
const _wsOnBoth = look => WandShape.askOn(_wsBoth(), look);
WandShape.both = _wsBoth;
WandShape.wallFor = function (was) {
if (!was || !WandShape.slope(state.wall)) return state.wall;
const w = _wsBoth();
return w !== state.wall && was.x + was.width <= w.width + 0.005 && !WandShape.over(was, w).cm ? w : state.wall;
};
WandShape.askOn = function (wall, look) {
const open = state.wall;
state.wall = wall;
try { return look(); } finally { state.wall = open; }
};
WandShape.needY = (f, wall = state.wall, gap = null) => {
const r = WandShape.reach(f, wall);
return r ? Math.max(0, f.y + r.cm + (gap === null ? WandShape.slope(wall).gap : gap)) : 0;
};
WandShape.under = function (f, wall = state.wall) {
const y0 = f.y, need = Math.ceil(WandShape.needY(f, wall) * 10) / 10;
if (f.y < need) f.y = Math.min(wall.height - f.height, need);
return f.y - y0;
};
function _wsHungGone() {
const was = state.frames.filter(f => WandExport.hangs(f, state)).map(f => [f, f.x, f.y]);
return () => { const n = was.filter(([f, x, y]) => state.frames.includes(f) && Math.hypot(f.x - x, f.y - y) > 0.05).map(([f]) => WandChecks.called(f)); return !n.length ? '' : n.length === 1 ? `${n[0]} hängt schon und ist im Plan mitgegangen.` : `${n.slice(0, -1).join(', ')} und ${n.at(-1)} hängen schon und sind im Plan mitgegangen.`; };
}
function _wsBlock(f, goes = [], down = 0) {
const { rules, hold } = _rulesNow([f.id]), met = rules.filter(c => hold.has(c.id)), way = { x: new Map([[f.id, 1]]), y: new Map([[f.id, 1]]) }, fixed = { x: false, y: false }, loose = new Set(), many = { x: false, y: false };
for (const k of ['x', 'y']) for (const [id, by] of way[k]) {
const q = getFrame(id);
if (q !== f && !goes.includes(q) && (q.locked || WandExport.hangs(q, state))) fixed[k] = true;
for (const c of met) {
if (WandRules.axis(c, CT) !== k || c.type === 'MIN_DIST_EDGE' || !WandRules.referencesAny(c, [id])) continue;
const others = [...new Set(WandRules.frameIds(c))].filter(o => o !== id);
if (!others.length || ['WALL_CENTER_H', 'FIXED_BOTTOM_FLOOR', 'FIXED_TOP_CEILING'].includes(c.type)) { fixed[k] = true; continue; }
if (others.length > 1) { many[k] = true; others.forEach(o => loose.add(o)); continue; }
const to = c.type === 'SYMMETRIC_H' || c.type === 'CENTER_AT_FLOOR' ? -by : by;
if (!way[k].has(others[0])) way[k].set(others[0], to); else if (way[k].get(others[0]) !== to) fixed[k] = true;
}
}
const plain = k => (fixed[k] ? [] : [{ dir: 0, by: way[k] }]), ways = { x: plain('x'), y: plain('y') };
const straight = { x: way.x, y: way.y }, any = new Set(loose);
let uneven = false;
if (loose.size) {
const stays = q => q !== f && !goes.includes(q) && (q.locked || WandExport.hangs(q, state)), open = { x: false, y: false };
for (const k of ['x', 'y']) {
if (!many[k] || fixed[k] || (down && k === 'x')) continue;
const all = _wsShares(f, goes, k, met, down);
if (!all.length && !down) { open[k] = true; continue; }
uneven = uneven || !!all.uneven;
for (const { by } of all) for (const id of by.keys()) if (!straight[k].has(id)) any.add(id);
ways[k] = all.filter(({ by }) => !state.frames.some(q => stays(q) && by.has(q.id)));
if (!ways[k].length) fixed[k] = true;
way[k] = new Map([[f.id, 1], ...all.flatMap(({ by }) => [...by])]);
}
if (!open.x && !open.y) loose.clear(); else for (const id of [...way.x.keys(), ...way.y.keys()]) loose.delete(id);
}
const moving = (x, y) => [...new Set([...x.keys(), ...y.keys()])].map(id => ({ q: getFrame(id), ax: x.get(id) || 0, ay: y.get(id) || 0 })), none = [{ dir: 0, by: new Map([[f.id, 1]]) }];
const turns = (ways.x.length ? ways.x : none).flatMap(x => (ways.y.length ? ways.y : none).map(y => ({ moving: moving(x.by, y.by), dirX: x.dir, dirY: y.dir })));
if (uneven) { for (const id of [...straight.x.keys(), ...straight.y.keys()]) any.delete(id); turns.push({ moving: moving(straight.x, straight.y), dirX: 0, dirY: 0, loose: any }); }      // somebody is stopped on the way and another one goes on for it: also what the solver alone finds
return { f, met, fixed, loose, uneven, turns, moving: moving(way.x, way.y) };
}
function _wsShares(f, goes, k, met, only = 0) {
const ui = state.ui = state.ui || {}, last = ui._lastSolvedPos, go = [...new Set([f, ...goes])], from = go.map(q => q[k]), was = new Map(state.frames.map(q => [q.id, q[k]])), ways = [];
const ask = (dir, cm) => {
try {
go.forEach((q, i) => { q[k] = from[i] + dir * cm; });
const { pos, solved } = solve(go.map(q => q.id)), at = new Map(state.frames.map(q => [q.id, pos[q.id] && (solved || !go.includes(q)) ? { ...q, ...pos[q.id] } : { ...q }]));
if (go.every((q, i) => Math.abs(at.get(q.id)[k] - from[i] - dir * cm) < 0.02) && met.every(c => _met(c, at, 0.06))) return new Map([...was].map(([id, v]) => [id, Math.round((at.get(id)[k] - v) / dir / cm * 12) / 12]).filter(e => e[1]));
} finally { go.forEach((q, i) => { q[k] = from[i]; }); ui._lastSolvedPos = last; }
return null;
}, same = (a, b) => a.size === b.size && [...a].every(([id, v]) => b.get(id) === v);
let uneven = false;
for (const dir of only ? [only] : [1, -1]) {
const by = ask(dir, 6) || ask(dir, 1);
if (by) ways.push({ dir: only ? 0 : dir, by });
if (!only) uneven = [20, 50, 90].map(cm => ask(dir, cm)).some(far => far && (!by || !same(by, far))) || uneven;
}
const [a, b] = ways;
return Object.assign(!b ? ways.map(w => ({ ...w, dir: 0 })) : same(a.by, b.by) ? [{ ...a, dir: 0 }] : ways, { uneven });
}
const _wsSolid = (q, own, reach = false) => WandZones.list(state).filter(z => z !== own && (WandZones.kindOf(z).blocks === 'frame' || (reach && WandZones.kindOf(z).reach))).map(WandZones.expanded);
function _wsPlaces(block, opts) {
const parts = block.turns.map(turn => _wsPlacesOne({ ...block, ...turn }, opts));
return { all: parts.flatMap(p => p.all).sort((p, q) => p.d - q.d), fits: (dx, dy) => parts.some(p => p.fits(dx, dy)) };
}
function _wsPlacesOne({ f, moving, fixed, loose, dirX, dirY }, { air, apart = 0, pics = true, reach = false, on = null, ledge = null, leave = null }) {
const W = state.wall, E = 0.002, no = [], ids = new Set(moving.map(m => m.q.id)), still = state.frames.filter(q => !ids.has(q.id) && !loose.has(q.id)), x = [-Infinity, Infinity], y = [-Infinity, Infinity];
const span = (p, len, q, wide, c, d) => { if (d >= Math.min(len, wide) - E) return null; const a = q - len - p + d, b = q + wide - p - d; return !c ? (a < -E && b > E ? [-Infinity, Infinity] : null) : c > 0 ? [a / c, b / c] : [b / c, a / c]; };
const bar = (a, b, ax, ay, gap = 0) => { const r = { x: b.x - gap, y: b.y - gap, width: b.width + 2 * gap, height: b.height + 2 * gap }, d = _overlapDepth(a, r), h = span(a.x, a.width, r.x, r.width, ax, d), v = span(a.y, a.height, r.y, r.height, ay, d); if (h && v) no.push([...h, ...v]); };
const limit = (range, c, lo, hi) => { if (c) { range[0] = Math.max(range[0], (c > 0 ? lo : hi) / c); range[1] = Math.min(range[1], (c > 0 ? hi : lo) / c); } };
const falls = moving.map(({ q, ax, ay }, i) => {
const at = _standsOn(q), own = at && at === leave ? null : at, me = q === f, r = WandShape.reach(q, W);
for (const z of _wsSolid(q, me ? (on ? ledge : null) : own, me && reach)) bar(q, z, ax, ay);
if (pics) for (const gap of apart ? [apart, 0] : [0]) { for (const p of still) bar(q, p, ax, ay, gap); for (const m of moving.slice(i + 1)) bar(q, m.q, ax - m.ax, ay - m.ay, gap); }      // who lies on it now does not come deeper either
const least = (edge, v) => Math.max(v, ...state.constraints.filter(c => c.enabled !== false && c.type === 'MIN_DIST_EDGE' && c.frameA === q.id && (c.edge || 'top') === edge).map(c => c.value)), low = (at, v) => (me ? v : Math.min(at, v)) - at, high = (at, v) => (me ? v : Math.max(at, v)) - at;
limit(x, ax, low(q.x, least('left', 0)), high(q.x, W.width - least('right', 0) - q.width)); limit(y, ay, low(q.y, least('top', 0)), high(q.y, W.height - least('bottom', 0) - q.height));
if (!me && own) { limit(y, ay, 0, 0); limit(x, ax, own.x - q.x - q.width / 2, own.x + own.width - q.x - q.width / 2); }      // it stays on its ledge
return { q, ax, ay, may: me ? -air : Math.max(r ? r.cm : -Infinity, -air) };
});
if (on) { limit(x, 1, on.x - f.x - f.width / 2, on.x + on.width - f.x - f.width / 2); limit(y, 1, on.top - f.y, on.top - f.y); }
if (dirX) limit(x, dirX, 0, Infinity);
if (dirY) limit(y, dirY, 0, Infinity);
if (fixed.x) limit(x, 1, 0, 0);
if (fixed.y) limit(y, 1, 0, 0);
const heights = dx => {
let [lo, hi] = y;
for (const { q, ax, ay, may } of falls) {
const r = WandShape.reach({ ...q, x: q.x + ax * dx }, W), over = r ? r.cm - may : -Infinity;
if (ay > 0) lo = Math.max(lo, over / ay); else if (ay < 0) hi = Math.min(hi, over / ay); else if (over > 1e-6) return null;
}
return lo > hi + 1e-6 ? null : [lo, hi];
};
const inside = (r, dx) => r[0] + E < dx && dx < r[1] - E, fits = (dx, dy) => { const h = dx >= x[0] - 1e-6 && dx <= x[1] + 1e-6 && heights(dx); return !!h && dy >= h[0] - 1e-6 && dy <= h[1] + 1e-6 && !no.some(r => inside(r, dx) && r[2] + E < dy && dy < r[3] - E); };
const down = [...no].sort((a, b) => a[2] - b[2]), up = [...no].sort((a, b) => b[3] - a[3]), xs = new Map(), add = v => { if (v >= x[0] - 1e-6 && v <= x[1] + 1e-6) xs.set(Math.round(v * 1000), v); };
for (const v of [0, ...x, ...no.flatMap(r => [r[0], r[1]])]) add(v);
if (x[1] > x[0]) {
for (let v = Math.ceil(x[0]); v <= x[1]; v++) add(v);
const levels = new Set([0, ...y, ...no.flatMap(r => [r[2], r[3]])].filter(Number.isFinite));
for (const { q, ax, ay, may } of falls) if (ax && Number.isFinite(may)) for (const v of ay ? levels : [0]) for (const at of WandShape.between(q.y + ay * v, q, -may, W)) add((at - q.x) / ax);
}
const all = [];
for (const dx of xs.values()) {
const h = heights(dx);
if (!h) continue;
let a = Math.min(Math.max(0, h[0]), Math.max(h[0], h[1])), b = Math.max(Math.min(0, h[1]), Math.min(h[0], h[1]));
for (const r of down) { if (r[2] + E >= a) break; if (a < r[3] - E && inside(r, dx)) a = r[3]; }
for (const r of up) { if (r[3] - E <= b) break; if (b > r[2] + E && inside(r, dx)) b = r[2]; }
for (const dy of a === b ? [a] : [a, b]) if (dy >= h[0] - 1e-6 && dy <= h[1] + 1e-6) all.push({ dx, dy, d: Math.hypot(dx, dy) });
}
return { all, fits };
}
function _wsArrives(f, to, met, pics, leave = null) {
const ui = state.ui = state.ui || {}, last = ui._lastSolvedPos, x = f.x, y = f.y, W = _wsBoth(), tol = 0.06;
let at;
Object.assign(f, to);
try { const { pos, solved } = solve([f.id]); at = new Map(state.frames.map(q => [q.id, pos[q.id] && (solved || q !== f) ? { ...q, x: pos[q.id].x, y: pos[q.id].y } : { ...q }])); } finally { f.x = x; f.y = y; ui._lastSolvedPos = last; }
const there = at.get(f.id), gone = state.frames.filter(q => Math.hypot(at.get(q.id).x - q.x, at.get(q.id).y - q.y) > tol), deeper = (q, now, r, r0 = r) => _overlapDepth(now, r) > _overlapDepth(q, r0) + tol;
if (Math.hypot(there.x - to.x, there.y - to.y) > tol || !met.every(c => _met(c, at, tol))) return false;
return gone.every(q => {
const now = at.get(q.id), on = _standsOn(q), own = on && on === leave ? null : on;
if (q !== f && (q.locked || WandExport.hangs(q, state) || (own && (Math.abs(now.y - q.y) > tol || now.x + q.width / 2 < own.x || now.x + q.width / 2 > own.x + own.width)))) return false;
return WandShape.over(now, W).cm <= WandShape.over(q, W).cm + tol && !_wsSolid(q, own).some(r => deeper(q, now, r)) && (!pics || state.frames.every(p => p === q || !deeper(q, now, at.get(p.id), p)));
});
}
function _wsTogether(f, block, ledge) {
block.unsure = block.loose.size > 0 || block.uneven;                      // the place of these is not reckoned, only tried
const gap = WandShape.slope(state.wall).gap, usual = WandHang.GAP_CM, way = to => Math.hypot(to.x - f.x, to.y - f.y);
let leave = null;                                                        // its ledge, once it has no room on it: whom a rule ties to it goes off it, too (SA-1)
const place = opts => _wsOnBoth(() => _wsPlaces(block, { ledge, leave, ...opts }));
const first = (all, pics = true) => {
const tried = [];
for (const { dx, dy } of all) {
if (tried.length >= 400) { block.unsure = true; return null; }
if (tried.some(t => Math.hypot(t.dx - dx, t.dy - dy) < 1)) continue;
const to = { x: f.x + dx, y: f.y + dy };
if (_wsArrives(f, to, block.met, pics, leave)) return to;
tried.push({ dx, dy });
}
return null;
};
const down = pics => { const x = Math.max(0, Math.min(f.x, _wsBoth().width - f.width)), dx = x - f.x, dy = Math.ceil(WandShape.needY({ ...f, x }, _wsBoth()) * 10) / 10 - f.y; return place({ air: gap, pics }).fits(dx, dy) ? first([{ dx, dy }], pics) : null; };
const near = (air, reach, pics = true) => {              // with the usual gap to other pictures, unless that is clearly farther (_nearestFree)
const wide = pics ? place({ air, reach, apart: usual }).all : [], all = place({ air, reach, pics }).all;
return (wide.length && (wide[0].d <= 2 * usual || !all.length || wide[0].d <= all[0].d + 2 * usual) && first(wide)) || first(all, pics);
};
if (ledge) {
const on = { x: ledge.x, width: ledge.width, top: ledge.y - f.height };
for (const [air, apart] of [[gap, WandLedge.GAP_CM], [0, WandLedge.GAP_CM], [gap, 0], [0, 0]]) { const to = first(place({ air, apart, on }).all); if (to) return to; }
leave = ledge;
}
const under = () => { const wide = near(gap, true), close = !wide || way(wide) > 2 * usual ? near(0, true) : null; return wide && close && way(wide) > way(close) + 2 * usual ? close : wide || close; };
return down(true) || under() || near(0, false) || down(false) || near(gap, false, false) || near(0, false, false);
}
function _wsHeld(f, { met, fixed, moving, unsure }, instead = '') {
const who = WandChecks.called(f), own = met.filter(c => WandRules.referencesAny(c, [f.id])), y = own.filter(c => WandRules.axis(c, CT) === 'y'), rules = fixed.y && y.length ? y : own, n = rules.length, others = moving.filter(m => m.q !== f && (!fixed.y || m.ay)).map(m => m.q), held = fixed.x || fixed.y || !others.length;
const list = (F, one, many) => (!F.length ? '' : ` ${_named(F.map(q => q.id))} ${F.length === 1 ? one : many}.`), words = `${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.`;
sayHeld({ rules, text: instead ? `${instead} ${n === 1 ? 'Eine Regel verlangt' : `${n} Regeln verlangen`} das${words}` : unsure && !fixed.y ? `Unter der Schräge fand sich für ${who} kein Platz, an dem ${n === 1 ? 'diese Regel bleibt' : `diese ${n} Regeln bleiben`}${words}` : held ? `${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} ${who} hier${words}${list(others.filter(q => q.locked), 'ist gesperrt', 'sind gesperrt')}${list(others.filter(q => !q.locked && WandExport.hangs(q, state)), 'hängt schon', 'hängen schon')}`
: `${who} hat zusammen mit ${others.length === 1 ? WandChecks.called(others[0]) : `${others.length} anderen Bildern`} unter der Schräge keinen freien Platz. ${n === 1 ? 'Eine Regel hält sie zusammen' : `${n} Regeln halten sie zusammen`}${words}` });
}
WandShape.tuck = function (f) {
const who = WandChecks.called(f), x = f.x, y = f.y, W = _wsBoth(), tol = 0.05, above = q => WandShape.over(q, WandMounting.asMeasured(state).wall).cm;
if (f.locked) { showRuleToast(`${who} ist gesperrt. Entsperr es zuerst.`); return; }
if (WandExport.hangs(f, state)) { showRuleToast(`${who} hängt schon. Das Bild bleibt, wo es ist.`); return; }
const ledge = _standsOn(f), stairs = !!f.staircaseLineLocked && isStaircaseWall();
if (ledge && above(ledge) && !WandExport.hangs(ledge, state)) { showRuleToast(`„${ledge.label}“ ragt selbst über die Schräge. Schieb zuerst die Bilderleiste, das Bild kommt mit.`); return; }
const zones = WandZones.list(state).filter(z => z !== ledge && WandZones.kindOf(z).blocks === 'frame').map(WandZones.expanded), rest = state.frames.filter(q => q !== f);
const free = (p, all) => all.every(r => _overlapDepth({ ...f, ...p }, r) <= Math.max(0, _overlapDepth(f, r)) + tol), clear = p => free(p, zones) && (!ledge || free(p, [WandZones.expanded(ledge)]));
const look = () => {
let to = null;
if (ledge) {
const beside = WandLedge.standing(ledge, rest), top = ledge.y - f.height, on = p => p.x + f.width / 2 >= ledge.x && p.x + f.width / 2 <= ledge.x + ledge.width && free(p, zones) && free(p, rest) && !beside.some(q => _overlapDepth({ ...f, ...p }, q) > tol);
const tries = (gap, air) => [x, ...[...zones.map(r => [r, 0]), ...rest.map(q => [q, air])].flatMap(([r, a]) => [r.x - a - f.width, r.x + r.width + a])].map(x => WandShape.nearest({ ...f, x }, gap, { at: top })).filter(p => p && on(p)).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0];
const gap = WandShape.slope(W).gap;
to = tries(gap, WandLedge.GAP_CM) || tries(0, WandLedge.GAP_CM) || tries(gap, 0) || tries(0, 0) || null;
} else if (stairs) to = _placeOn(f, true, false, clear);               // only along its line
if (!to && !stairs) {
const inX = Math.max(0, Math.min(x, W.width - f.width)), near = gap => { const p = _nearestFree([{ ...f, x: inX }], '', true, Infinity, gap); return p && { x: inX + p.dx, y: y + p.dy }; };      // from inside the narrower of the two walls
const ways = [{ x: inX, y: Math.ceil(WandShape.needY(f) * 10) / 10 }, near(null), near(0), WandShape.nearest(f, 0, { ok: clear })].filter(p => p && _whole({ ...f, ...p }, true) && clear(p));
const over = p => !isStaircaseWall() || p.y <= WandShape.room({ ...f, ...p }).hi + tol;      // not into the way of the stairs, where there is another place
to = ways.find(p => free(p, rest) && over(p)) || ways.find(p => free(p, rest)) || ways[0] || null;                // where every place lies on another picture, straight down
}
return to;
};
let to = _wsOnBoth(look);
if (!to) { showRuleToast(stairs ? `${who} hat mit dem Abstand zur Treppe unter der Schräge keinen Platz.` : WandShape.nearest(f, 0, { wall: W }) ? `${who} hat unter der Schräge keinen freien Platz.` : `${who} hat unter der Schräge keinen Platz.`); return; }
const block = _wsBlock(f);
if (block.met.some(c => WandRules.referencesAny(c, [f.id]))) {
if (!stairs) to = _wsTogether(f, block, ledge);                      // where only its height is held, sideways (SA-2, SB-2)
else if (block.fixed.y) to = null;
else { const { fits } = _wsOnBoth(() => _wsPlaces(block, { air: 0, pics: false })); to = _wsOnBoth(() => _placeOn(f, true, false, p => clear(p) && fits(p.x - x, p.y - y))); if (to && !_wsArrives(f, to, block.met, false)) to = null; }
if (!to) { _wsHeld(f, block); return; }
}
if (!ledge && !stairs && to && !block.met.length) {
const was = { x: f.x, y: f.y }, high = y => { f.x = to.x; f.y = y; const t = WandShape.noHoles(f); Object.assign(f, was); return !!t; };
for (let y = to.y; y <= state.wall.height - f.height; y += 0.5) if (!high(y)) { const p = { x: to.x, y }; if (_whole({ ...f, ...p }, true) && clear(p) && free(p, rest)) to = p; break; }
}
const gone = _wsHungGone(), mates = ledge ? WandLedge.standing(ledge, rest) : [];
Object.assign(f, to);
applyAndCommit([f.id]); saveToHistory(); refreshUI();
const there = !above(f), dx = f.x - x, aside = `weiter ${dx < 0 ? 'links' : 'rechts'}`, said = [], stands = !!ledge && WandLedge.under(f, state) === ledge, off = mates.filter(q => WandLedge.under(q, state) !== ledge).map(q => q.id);
if (stands) { if (there && Math.abs(dx) > tol) said.push(`${who} steht jetzt ${aside} auf „${ledge.label}“.`); }
else if (ledge && Math.hypot(dx, f.y - y) > tol) said.push(`${off.length ? `${_named([f.id, ...off])} stehen` : `${who} steht`} nicht mehr auf „${ledge.label}“: Unter der Schräge ist dort kein Platz.`);
else if (there && Math.abs(dx) > tol) said.push(`${who} ist jetzt ${aside}: Dort ist unter der Schräge Platz.`);
const nail = there && !ledge ? WandShape.noHoles(f) : '';
if (nail) said.push(nail);                                              // no room for the nail: said at once, not only in "Hängen"
if (!there && !applyAndCommit.said) said.push(_inTheWay(f, stands ? 'h' : ''));      // on a ledge it went sideways: what it stands on is not in its way
said.push(gone());
if (said.some(Boolean)) _sayWith(said.filter(Boolean).join(' '));
};
WandShape.tuckLedge = function (z) {
if (WandExport.hangs(z, state)) return () => '';
const gone = _wsHungGone();
const both = _wsBoth(), by = q => WandShape.needY(q, both) - q.y, y = z.y, on = WandLedge.standing(z, state.frames).filter(f => !f.locked), own = by(z), all = Math.max(own, ...on.map(by)), room = state.wall.height - z.height - y;
const tol = 0.05, zones = WandZones.list(state).filter(q => q !== z), solid = zones.filter(q => WandZones.kindOf(q).blocks === 'frame'), rest = state.frames.filter(f => !on.includes(f));
const blocks = on.map(f => _wsBlock(f, on, 1)), along = new Map(blocks.flatMap(b => b.moving.filter(m => m.ay && !on.includes(m.q)).map(m => [m.q, m.ay]))), came = [...along].map(([q, by]) => ({ q, by, y: q.y, up: Math.max(0, WandShape.over(q, both).cm) }));
const held = blocks.find(b => b.met.some(c => WandRules.axis(c, CT) === 'y') && (b.fixed.y || b.moving.some(m => m.ay && (on.includes(m.q) ? m.ay !== 1 : along.get(m.q) !== m.ay || _standsOn(m.q)))));
const under = () => {
const pins = WandLedge.asFrames(state, q => q === z), holes = WandZones.findIssues({ zones, frames: pins }).drillHits.map(h => h.zoneId), pin = (p, q) => p.x > q.x && p.x < q.x + q.width && p.y > q.y && p.y < q.y + q.height;
const over = (w, r) => _overlapDepth(w, r) > tol, list = (key, w, all, is) => all.filter(is).map(q => ({ key, w, q }));
return [...list('body', z, [...solid, ...rest], q => over(z, q)), ...list('hole', z, zones, q => holes.includes(q.id) || (solid.includes(q) && q.kind !== 'furniture' && pins.some(f => f.drillPoints.some(p => pin(p, q))))),
...on.flatMap(f => [...list('margin', f, solid, q => over(f, WandZones.expanded(q))), ...list('on', f, solid, q => over(f, q))])];
};
const was = under(), since = () => under().filter(n => !was.some(o => o.key === n.key && o.w === n.w && o.q === n.q));
const down = cm => { z.y = y + cm; for (const f of on) f.y = z.y - f.height; for (const { q, by, y } of came) q.y = y + by * cm; }, back = on.map(f => f.y);
const harm = ({ q, y, up }) => {
const lies = solid.find(z => { const r = WandZones.expanded(z); return _overlapDepth(q, r) > _overlapDepth({ ...q, y }, r) + tol; });
return q.y < Math.min(0, y) - tol || q.y + q.height > Math.max(state.wall.height, y + q.height) + tol ? 'über den Rand der Wand' : WandShape.over(q, both).cm > up + tol ? 'über die Schräge' : lies ? `auf ${WandChecks.called(lies.label)} zu liegen` : '';
}, harmed = () => came.map(m => [m.q, harm(m)]).find(h => h[1]);
const up = v => Math.max(0, Math.ceil(v * 10) / 10), least = Math.min(up(own), Math.max(0, room));
down(up(all));
let out = harmed();
const no = all > room || since().length > 0 || !!out;
if (no && least) { down(least); out = harmed(); }
if (held || out) {
z.y = y; on.forEach((f, i) => { f.y = back[i]; }); for (const m of came) m.q.y = m.y;
const by = held || blocks.find(b => b.moving.some(m => m.q === out[0]));
return () => { _wsHeld(by.f, { ...by, fixed: { x: false, y: true } }, held ? '' : `„${z.label}“ hat mit den Bildern darauf unter der Schräge keinen Platz: ${WandChecks.called(out[0])} käme ${out[1]}.`); return ''; };
}
if (no && !least) { z.y = y; on.forEach((f, i) => { f.y = back[i]; }); for (const m of came) m.q.y = m.y; }
return () => {
const now = since(), who = [...new Set(now.map(({ w }) => (w === z ? `„${z.label}“` : WandChecks.called(w))))], what = [...new Set(now.map(({ q }) => WandChecks.called(q.label || q)))];
const list = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} und ${a.at(-1)}` : a[0]);
return [now.length ? `${list(who)} ${who.length === 1 ? 'liegt' : 'liegen'} jetzt auf ${list(what)}.` : '', gone()].filter(Boolean).join(' ');
};
};
WandShape.snap = function (f, wall = state.wall) {
if (!WandShape.slope(wall)) return;
const need = WandShape.needY(f, wall);
if (need <= 0) return;                                   // the flat ceiling holds it, not the slope: that is the edge of the wall, as on a straight one
if (f.y < need + WandShape.SNAP_CM) f.y = Math.min(wall.height - f.height, need);
};
WandShape.svg = function () {
const wall = state.wall, s = WandShape.slope(wall);
if (!s || typeof toSvg !== 'function') return '';
const W = wall.width, pts = WandShape.outline(wall), top = pts.filter(([, y]) => y < wall.height);
const cut = [[0, 0], ...top, [W, 0]].map(([x, y]) => { const p = toSvg(x, y); return `${p.x},${p.y}`; }).join(' ');
const edge = top.map(([x, y]) => { const p = toSvg(x, y); return `${p.x},${p.y}`; }).join(' ');
return `<g class="wall-slope" pointer-events="none"><polygon class="wall-slope-cut" points="${cut}" fill="#eceef4" stroke="#9aa0b4" stroke-width="1" stroke-dasharray="5 4"/>` +
`<polyline class="wall-slope-edge" points="${edge}" fill="none" stroke="#444" stroke-width="2"/></g>`;
};
WandShape.kind = function (wall) {
const s = WandShape.slope(wall);
return !s ? 'flat' : s.gable ? 'gable' : s.side;
};
WandShape.nicheSvg = function (x, y, w, h) {
const d = Math.max(2, Math.min(10, w * 0.1, h * 0.1));
return `<rect class="niche-look" x="${x}" y="${y}" width="${w}" height="${h}" fill="#ebe7de" stroke="#9b968b" stroke-width="1"/>` +
`<path d="M${x} ${y}H${x + w}L${x + w - d} ${y + d}H${x + d}V${y + h - d}L${x} ${y + h}Z" fill="#d8d2c5"/>`;
};
WandShape.niches = wall => (wall && Array.isArray(wall.zones) ? wall.zones.filter(z => z.kind === 'niche') : []);
WandShape.nicheOf = (f, wall = state.wall) => WandShape.niches(wall).find(z => z.niche && z.niche.pictures &&
f.x >= z.x - 0.05 && f.y >= z.y - 0.05 && f.x + f.width <= z.x + z.width + 0.05 && f.y + f.height <= z.y + z.height + 0.05) || null;
WandShape.addNiche = () => addZone('niche');
WandShape.flat = function () {
if (!state.wall.slope) return false;
WandShape.set(null);
if (window.WandImagePool) WandImagePool.showUndoToast('Die Decke ist wieder gerade.', () => undo(), 7000);
return true;
};
WandShape.straight = function () {
const n = WandShape.niches(state.wall).length, had = !!state.wall.slope;
if (!n && !had) return;
WandZones.underNewCeiling(state.wall, () => { state.wall.slope = null; });
state.wall.zones = (state.wall.zones || []).filter(z => z.kind !== 'niche');
saveToHistory();
refreshUI();
if (window.WandImagePool) WandImagePool.showUndoToast(n ? (had ? 'Die Wand ist wieder gerade, ohne Nische.' : 'Die Nische ist weg.') : 'Die Wand ist wieder gerade.', () => undo(), 7000);
};
WandShape.flatMost = (wall, s) => { const k = WandShape.slope({ ...wall, slope: s, plannedWidth: undefined }); return Math.max(0, k.run + k.flat - 10); };
WandShape.set = function (s) {
const wall = state.wall, was = wall.slope || {}, to = s ? WandShape.sanitize(s, wall) : null;
if (to && to.startCm !== was.startCm) to.startCm = Math.min(to.startCm, Math.max(0, wall.width - 10));
if (to && to.lowCm !== was.lowCm) to.lowCm = Math.min(to.lowCm, Math.max(WandShape.MIN_LOW_CM, wall.height - 1));
if (to && to.flatCm !== (was.flatCm || 0)) to.flatCm = Math.min(to.flatCm, WandShape.flatMost(wall, to));
WandZones.underNewCeiling(wall, () => { wall.slope = to; });          // what was measured up to the old one is no longer (zones.js)
saveToHistory();
refreshUI();
};
WandShape._render = function () {
const s = state.wall.slope, u = WandUnits.fieldUnit(), body = document.getElementById('shape-body');
const field = (id, label, cm) => `<label class="stairs-field"><span>${label}</span><span class="stairs-value"><input ${WandUnits.figureAttrs(cm)} id="${id}"><span>${u}</span></span></label>`;
const k = WandShape.slope(state.wall);
body.innerHTML = !s ? '' : `
    <p class="stairs-q" id="shape-side-label">Auf welcher Seite fällt die Decke ab?</p>
    <div class="stairs-seg" role="group" aria-labelledby="shape-side-label">${[['left', 'Links'], ['right', 'Rechts']].map(([v, t]) => `<button type="button" data-shape-side="${v}" aria-pressed="${s.side === v}">${t}</button>`).join('')}</div>
    <div class="stairs-grid">${field('shape-start', 'Schräge beginnt nach', s.startCm)}${field('shape-low', 'Höhe am tiefen Ende', s.lowCm)}</div>
    <p class="stairs-calc" id="shape-angle">Neigung ${Math.round(k.angle)}°<small>gerechnet aus deinen Angaben</small></p>
    <div class="stairs-toggles"><label class="stairs-toggle"><input type="checkbox" id="shape-gable"${s.gable ? ' checked' : ''}> Beide Seiten schräg (Giebel)</label></div>
    <div class="stairs-grid">${field('shape-gap', 'Abstand der Bilder zur Schräge', s.gapCm)}</div>
    <p class="stairs-tips">Beide Masse an der Wand messen, nicht schätzen. Die Schräge beginnt dort, wo die Decke abfällt, gemessen von der hohen Seite.</p>
    <button type="button" class="home-link stairs-remove" id="btn-shape-straight">Wieder gerade</button>`;
};
WandShape._read = function (changed) {
const s = state.wall.slope, v = (id, now) => { const cm = WandUnits.getInputValueOr(document.getElementById(id), now); return Number.isFinite(cm) ? cm : now; };
if (WandUnits.sayUnread(document.getElementById(changed))) { WandShape._render(); document.getElementById(changed)?.focus(); return; }      // what counts stands there again
WandShape.set({ ...s, startCm: v('shape-start', s.startCm), lowCm: v('shape-low', s.lowCm), gapCm: v('shape-gap', s.gapCm), gable: document.getElementById('shape-gable').checked });
WandShape._render();
document.getElementById(changed)?.focus();
};
WandShape.open = function () {
if (window.WandRoomPage && window.WandHome && WandHome.on()) { WandRoomPage.enter('decke'); return; }
if (!state.wall.slope) WandShape.set({ side: 'right', startCm: Math.round(state.wall.width / 2), lowCm: Math.round(state.wall.height * 0.6), gable: false, gapCm: WandShape.GAP_CM });
WandShape._render();
document.getElementById('shape-overlay').style.display = 'flex';
document.querySelector('#shape-body [aria-pressed="true"]')?.focus();
};
WandShape.close = function () { const ov = document.getElementById('shape-overlay'); if (ov) ov.style.display = 'none'; };
(function initShape() {
const ov = document.createElement('div');
ov.id = 'shape-overlay'; ov.className = 'print-overlay'; ov.style.display = 'none';
ov.innerHTML = `<div class="print-content stairs-dialog" role="dialog" aria-labelledby="shape-title"><div class="print-header"><h1 id="shape-title">Dachschräge</h1><button type="button" id="btn-shape-close" class="btn btn-secondary btn-close" aria-label="Fertig" title="Fertig">${WandIcons.svg('close', 18)}</button></div><div id="shape-body"></div></div>`;
document.body.append(ov);
document.getElementById('btn-shape-close').addEventListener('click', WandShape.close);
ov.addEventListener('click', e => {
if (e.target === ov) return WandShape.close();
const side = e.target.closest('[data-shape-side]');
if (side) { WandShape.set({ ...state.wall.slope, side: side.dataset.shapeSide }); WandShape._render(); return document.querySelector(`[data-shape-side="${side.dataset.shapeSide}"]`).focus(); }
if (e.target.closest('#btn-shape-straight')) { WandShape.set(null); WandShape.close(); }
});
ov.addEventListener('change', e => { if (e.target.id && e.target.id.startsWith('shape-')) WandShape._read(e.target.id); });
})();
