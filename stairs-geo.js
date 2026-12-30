window.WandStairs = window.WandStairs || {};
window.WandShape = window.WandShape || {};
WandStairs.LIMITS = { length: [20, 1500], rise: [20, 800], steps: [2, 40], handrailCm: [60, 120], landingCm: [40, 1000] };
WandStairs.SEEN_CM = 20;            // so much of it stays in front of the wall when it is moved sideways
WandStairs.LANDING_CM = 100;        // a landing nobody measured yet
WandStairs.STEP_CM = 17.5;
WandStairs.guessSteps = rise => Math.max(2, Math.round(rise / WandStairs.STEP_CM));
WandStairs.geo = function (wall) {
const sc = wall && wall.staircase;
if (!wall || wall.type !== 'staircase' || !sc || ![sc.startXcm, sc.startYcm, sc.endXcm, sc.endYcm].every(Number.isFinite)) return null;
const s = { x: sc.startXcm, y: sc.startYcm }, e = { x: sc.endXcm, y: sc.endYcm }, low = s.y >= e.y ? s : e, high = low === s ? e : s;
const sx = Math.sign(high.x - low.x) || 1, length = Math.abs(high.x - low.x), rise = low.y - high.y, n = Math.max(2, sc.steps || Math.round(rise / WandStairs.STEP_CM));
const step = sc.landingStep, long = sc.landingLengthCm;
const landing = sc.landing && Number.isInteger(step) && step >= 1 && step < n && long > 0 && long < length ? { step, cm: long } : null;      // noted without figures (before schema 30), or one that no longer fits: it is not drawn, and that is said
const g = landing ? (length - landing.cm) / (n - 1) : length / n, r = rise / n, more = landing ? landing.cm - g : 0;
return { sc, low, high, sx, length, rise, n, r, g, landing, left: Math.min(s.x, e.x), right: Math.max(s.x, e.x), at: k => (k - 1) * g + (landing && k > landing.step ? more : 0), x: d => low.x + sx * d };
};
function _sgRun(q, d) {
const { landing, g, r } = q;
if (!(g > 0)) return 0;
if (!landing) return d / g * r;
const from = (landing.step - 1) * g, up = Math.min(g, landing.cm);
return d <= from ? d / g * r : d <= from + landing.cm ? (landing.step - 1 + Math.min(1, (d - from) / up)) * r : (landing.step + (d - from - landing.cm) / g) * r;
}
WandStairs.lineY = function (wall, x) {
const q = WandStairs.geo(wall), sc = q && q.sc;
if (!q) return wall.height / 2;
const dx = sc.endXcm - sc.startXcm;
if (Math.abs(dx) < 0.001) return sc.startYcm;
if (!q.landing) return sc.startYcm + (x - sc.startXcm) / dx * (sc.endYcm - sc.startYcm);
return q.low.y - _sgRun(q, (x - q.low.x) * q.sx);
};
WandStairs.edgeY = function (wall, x) {
const q = WandStairs.geo(wall);
if (!q) return wall.height / 2;
return Math.max(q.high.y, q.low.y - _sgRun(q, (x - q.low.x) * q.sx + q.g));
};
WandStairs.ruleY = (wall, x) => (window.WandHome && WandHome.on() ? WandStairs.edgeY : WandStairs.lineY)(wall, x);
WandStairs.treadY = function (wall, x) {
const q = WandStairs.geo(wall), d = q && (x - q.low.x) * q.sx;
if (!q || d < -0.01 || d > q.length + 0.01) return null;
let k = 1;
while (k < q.n && q.at(k + 1) <= d + 1e-6) k++;
return q.low.y - k * q.r;
};
WandStairs.lowest = function (f, wall, air) {
const q = WandStairs.geo(wall);
if (!q || f.x >= q.right + 0.01 || f.x + f.width <= q.left - 0.01) return null;
return WandStairs.ruleY(wall, Math.max(q.left, Math.min(q.right, q.sx > 0 ? f.x + f.width : f.x))) - air;
};
WandStairs.into = function (f, wall) {
const q = wall.type === 'staircase' ? WandStairs.geo(wall) : null;
if (!q || f.x >= q.right - 0.05 || f.x + f.width <= q.left + 0.05) return 0;
const y = WandStairs.treadY(wall, Math.max(q.left, Math.min(q.right, q.sx > 0 ? f.x + f.width - 0.05 : f.x + 0.05)));      // the highest step under it
return y == null ? 0 : Math.max(0, f.y + f.height - y);
};
const _sgCeiling = wall => (window.WandShape && WandShape.slope(wall) ? WandShape.outline(wall).filter(([, y]) => y < wall.height) : [[0, 0], [wall.width, 0]]);
const _sgOn = ([ax, ay], [bx, by], x) => (bx - ax < 1e-9 ? Math.max(ay, by) : ay + (by - ay) * (x - ax) / (bx - ax));
function _sgBends(a, b, top) {
const xs = [];
for (let i = 0; i < top.length; i++) {
if (top[i][0] > a[0] + 1e-9 && top[i][0] < b[0] - 1e-9) xs.push(top[i][0]);
if (!i) continue;
const from = Math.max(a[0], top[i - 1][0]), to = Math.min(b[0], top[i][0]);
if (to - from < 1e-9) continue;
const u = _sgOn(a, b, from) - _sgOn(top[i - 1], top[i], from), v = _sgOn(a, b, to) - _sgOn(top[i - 1], top[i], to);
if (u * v < 0) xs.push(from + (to - from) * u / (u - v));
}
return [...new Set(xs)].sort((p, q) => p - q);
}
function _sgLine(pts, wall) {
const W = wall.width, H = wall.height, top = _sgCeiling(wall), roof = x => (window.WandShape ? WandShape.ceilingY(wall, x) : 0), out = [];
if (pts[0][0] > pts[pts.length - 1][0]) pts = [...pts].reverse();
const floor = [[0, H], [W, H]];
let part = null;
for (let i = 1; i < pts.length; i++) {
let [a, b] = [pts[i - 1], pts[i]];
if (b[0] <= 0 || a[0] >= W || b[0] - a[0] < 1e-9) continue;
if (a[0] < 0) a = [0, _sgOn(a, b, 0)];
if (b[0] > W) b = [W, _sgOn(a, b, W)];
const xs = [a[0], ..._sgBends(a, b, top), ..._sgBends(a, b, floor), b[0]].sort((p, q) => p - q), y = x => (x === a[0] ? a[1] : x === b[0] ? b[1] : _sgOn(a, b, x));
for (let k = 1; k < xs.length; k++) {
const m = (xs[k - 1] + xs[k]) / 2, in_ = xs[k] - xs[k - 1] > 1e-9 && _sgOn(a, b, m) >= roof(m) - 1e-6 && _sgOn(a, b, m) <= H + 1e-6;
if (!in_) { if (xs[k] - xs[k - 1] > 1e-9) part = null; continue; }
if (!part) out.push(part = [[xs[k - 1], y(xs[k - 1])]]);
const p = [xs[k], y(xs[k])], n = part.length;
if (n > 1 && Math.abs(_sgOn(part[n - 2], p, part[n - 1][0]) - part[n - 1][1]) < 1e-9) part[n - 1] = p; else part.push(p);      // straight on: no point in between
}
}
return out;
}
WandStairs.visible = function (wall) {
const q = WandStairs.geo(wall);
if (!q || !(q.length > 0)) return null;
const { low, high, sx, n, r } = q, W = wall.width, H = wall.height, roof = x => (window.WandShape ? WandShape.ceilingY(wall, x) : 0), top = _sgCeiling(wall);
const xs = Array.from({ length: n }, (_, i) => (i && q.landing ? q.x(q.at(i + 1)) : low.x + sx * i * q.g)), ends = [...xs.slice(1), high.x];
let tread = [];                                                          // the outline over the steps, from the foot up
for (let i = 0; i < n; i++) tread.push([xs[i], i ? low.y - i * r : H], [xs[i], low.y - (i + 1) * r]);
tread.push([high.x, high.y], [high.x, H]);
const inside = q.left >= 0 && q.right <= W && low.y <= H && tread.every(([x, y]) => y >= roof(x) - 1e-9) && top.every(([x, y]) => y < 1e-9 || WandStairs.treadY(wall, x) === null || WandStairs.treadY(wall, x) >= y - 1e-9);
const blocks = [];
for (let i = 0; i < n; i++) {
const x1 = Math.max(0, Math.min(xs[i], ends[i])), x2 = Math.min(W, Math.max(xs[i], ends[i])), y = i === n - 1 ? high.y : low.y - (i + 1) * r;
if (x2 - x1 < 0.05) continue;
const under = Math.max(y, roof(x1), roof(x2), ...top.filter(([x]) => x > x1 && x < x2).map(p => p[1]));      // under a slope it ends where the ceiling is lowest over it
if (under < H - 0.05) blocks.push({ x1, x2, y: under });
}
if (!blocks.length) return null;
let steps = tread;
if (!inside) {
steps = [];
const put = (x, y) => { const p = steps[steps.length - 1]; if (!p || Math.abs(p[0] - x) > 1e-9 || Math.abs(p[1] - y) > 1e-9) steps.push([x, y]); };
for (let i = 0; i < n; i++) {
const a = Math.max(0, Math.min(xs[i], ends[i])), b = Math.min(W, Math.max(xs[i], ends[i])), y = i === n - 1 ? high.y : low.y - (i + 1) * r;
if (b - a < 1e-9) continue;
const over = [a, ..._sgBends([a, y], [b, y], top), b].map(x => [x, Math.min(H, Math.max(y, roof(x)))]);
if (sx < 0) over.reverse();
if (!steps.length) put(over[0][0], H);
for (const [x, v] of over) put(x, v);
}
put(steps[steps.length - 1][0], H);
}
const edge = d => {
const at = q.landing ? [0, q.at(q.landing.step), q.at(q.landing.step + 1) - q.g, q.at(q.landing.step + 1), q.length - q.g, q.length] : [0, q.length - q.g, q.length];
return _sgLine([...new Set(at.map(v => Math.max(0, v)))].sort((a, b) => a - b).map(v => [q.x(v), WandStairs.edgeY(wall, q.x(v)) - d]), wall);
};
return { steps, blocks, line: edge(0), rail: q.sc.handrail ? edge(q.sc.handrailCm || WandStairs.HANDRAIL_CM) : null, clear: edge(WandStairs.clearance(q.sc)), cut: !inside };
};
WandStairs.path = (parts, to = p => p) => (parts || []).map(part => part.map((p, i) => { const [x, y] = to(p); return `${i ? 'L' : 'M'}${x} ${y}`; }).join('')).join('');
WandStairs.beyond = function (wall) {
const q = WandStairs.geo(wall), past = v => (v > 0.05 ? v : 0);
if (!q) return { left: 0, right: 0, top: false };
const a = Math.max(0, q.left), b = Math.min(wall.width, q.right), xs = b > a ? [a, b, ..._sgCeiling(wall).map(p => p[0]).filter(x => x > a && x < b)] : [];
return { left: past(-q.left), right: past(q.right - wall.width), top: xs.some(x => (window.WandShape ? WandShape.ceilingY(wall, x) : 0) - WandStairs.treadY(wall, x) > 0.05) };
};
WandShape.room = function (f, wall = state.wall, gap = null) {
const lo = WandShape.slope(wall) ? WandShape.needY(f, wall, gap) : 0, sc = wall.type === 'staircase' && wall.staircase;
const air = !sc ? 0 : window.WandHome && WandHome.on() ? WandStairs.clearance(sc) : sc.safetyDistanceCm || 20, on = sc ? WandStairs.lowest(f, wall, air) : null;
return { lo, hi: Math.min(wall.height, on === null ? Infinity : on) - f.height };
};
WandStairs.GUESSED = ['left', 'length', 'rise', 'landingStep', 'landingCm', 'handrailCm'];
WandStairs.sanitize = function (wall) {
const sc = wall.staircase, L = WandStairs.LIMITS, inside = (v, [lo, hi]) => Number.isFinite(v) && v >= lo && v <= hi;
sc.steps = Number.isInteger(sc.steps) && inside(sc.steps, L.steps) ? sc.steps : null;
sc.handrail = sc.handrail === true;
sc.handrailCm = Number.isFinite(sc.handrailCm) ? Math.max(L.handrailCm[0], Math.min(L.handrailCm[1], sc.handrailCm)) : 90;
sc.landing = sc.landing === true;
const both = Number.isInteger(sc.landingStep) && inside(sc.landingStep, [1, L.steps[1] - 1]) && inside(sc.landingLengthCm, L.landingCm);
if (!both) { sc.landingStep = null; sc.landingLengthCm = null; }
sc.assumed = Array.isArray(sc.assumed) ? WandStairs.GUESSED.filter(k => sc.assumed.includes(k)) : [];
if (wall.type !== 'staircase') return '';
const length = Math.abs(sc.endXcm - sc.startXcm), rise = Math.abs(sc.endYcm - sc.startYcm), long = length > Math.max(L.length[1], wall.width), high = rise > Math.max(L.rise[1], wall.height);
if (!long && !high) return '';
wall.type = 'flat';
const cm = v => (window.WandUnits && WandUnits.screenLength ? WandUnits.screenLength(v) : `${Math.round(v)} cm`);
return `Die Treppe an einer Wand ist ${cm(long ? length : rise)} ${long ? 'lang' : 'hoch'}. So gross ist keine Treppe, darum steht sie nicht im Plan.`;
};
