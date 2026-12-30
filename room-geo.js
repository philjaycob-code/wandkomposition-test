(function (root) {
const WandGeo = root.WandGeo = root.WandGeo || {};
const RAD = Math.PI / 180;
WandGeo.MIN_CM = 50; WandGeo.MAX_CM = 2000; WandGeo.MAX_WALLS = 8;
WandGeo.STEP_CM = 5;                       // a wall is pushed in steps of this
WandGeo.GIVE_CM = 5;                       // so far apart, the angles nobody typed give way by themselves
WandGeo.CLOSED_CM = 0.5;                   // nearer than this the room is closed: what rounding an angle leaves
WandGeo.angleOk = deg => (deg >= 30 && deg <= 170) || (deg >= 190 && deg <= 330);
const r2 = v => Math.round(v * 100) / 100 + 0, mod = (i, n) => ((i % n) + n) % n;
const norm = deg => mod(deg + 180, 360) - 180;                                  // −180 … 180
const u = th => [Math.cos(th), Math.sin(th)], dot = (a, b) => a[0] * b[0] + a[1] * b[1], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const fixed = w => w.sure || !!w.hold;
const _right = (deg, tol = 0.05) => Math.abs(deg - 90) < tol || Math.abs(deg - 270) < tol;
WandGeo.shape = function (o) {
const walls = o.walls.map(w => ({ id: null, sure: false, hold: null, min: 0, by: null, used: false, ...(typeof w === 'number' ? { len: w } : w) })), n = walls.length, closed = !!o.closed && n > 2;
const turns = walls.map((w, i) => { const t = (o.turns || [])[i]; return typeof t === 'number' ? { deg: t, sure: false } : { deg: 90, sure: false, ...t }; });
if (closed) turns[n - 1] = { ...turns[n - 1], deg: _last(turns, n) };
return { walls, turns, closed, first: Math.min(n - 1, Math.max(0, o.first || 0)), ...(o.key ? { key: o.key } : {}), ...(o.taken ? { taken: o.taken } : {}), pose: { x: 0, y: 0, turn: 0, ...o.pose } };
};
const _last = (turns, n) => r2(180 - norm(360 - turns.slice(0, n - 1).reduce((s, t) => s + 180 - t.deg, 0)));
const _copy = s => ({ ...s, walls: s.walls.map(w => ({ ...w })), turns: s.turns.map(t => ({ ...t })), pose: { ...s.pose } });
WandGeo.letter = function (s, i) {
if (s.walls[i].letter || !s.walls.some(w => w.letter)) return s.walls[i].letter || String.fromCharCode(65 + mod(i - s.first, s.walls.length));
const has = [...s.walls.map(w => w.letter), ...(s.taken || [])], k = s.walls.slice(0, i).filter(w => !w.letter).length;
return 'ABCDEFGHIJKLMNOP'.split('').filter(l => !has.includes(l))[k] || '';
};
WandGeo.order = s => s.walls.map((w, k) => mod(s.first + k, s.walls.length));
WandGeo.beside = (s, i, d) => { const n = s.walls.length, k = i + d; return s.closed ? mod(k, n) : k < 0 || k >= n ? -1 : k; };
function _lay(s) {
const n = s.walls.length, th = [], at = [], end = [], a = s.first;
let d = s.pose.turn * RAD, p = [s.pose.x, s.pose.y];
for (let k = 0; k < (s.closed ? n : n - a); k++) {
const i = mod(a + k, n), e = u(d);
th[i] = d; at[i] = p; p = end[i] = [p[0] + e[0] * s.walls[i].len, p[1] + e[1] * s.walls[i].len];
d += (180 - s.turns[i].deg) * RAD;
}
if (!s.closed) for (let i = a - 1; i >= 0; i--) {
d = th[i + 1] - (180 - s.turns[i].deg) * RAD; const e = u(d);
th[i] = d; end[i] = at[i + 1]; at[i] = [end[i][0] - e[0] * s.walls[i].len, end[i][1] - e[1] * s.walls[i].len];
}
return { th, at, end };
}
WandGeo.points = s => { const l = _lay(s); return s.walls.map((w, i) => ({ x1: l.at[i][0], y1: l.at[i][1], x2: l.end[i][0], y2: l.end[i][1], turn: l.th[i] / RAD })); };
WandGeo.ends = function (s) {
const l = _lay(s), n = s.walls.length, [a, z] = s.closed ? [s.first, mod(s.first - 1, n)] : [0, n - 1];
return { from: l.end[z], to: l.at[a], cm: r2(dist(l.end[z], l.at[a])) };
};
WandGeo.gap = s => { const g = s.closed ? WandGeo.ends(s).cm : 0; return g < WandGeo.CLOSED_CM ? 0 : g; };
WandGeo.area = function (s) {
if (!s.closed || WandGeo.gap(s)) return null;
const p = _lay(s).at; let sum = 0;
p.forEach((a, i) => { const b = p[(i + 1) % p.length]; sum += a[0] * b[1] - b[0] * a[1]; });
return Math.abs(sum) / 20000;
};
WandGeo.nextOpen = s => { const i = WandGeo.order(s).find(k => !s.walls[k].sure); return i === undefined ? -1 : i; };
WandGeo.corner = function (s, i) {
const q = WandGeo.beside(s, i, 1);
return q < 0 ? null : fixed(s.walls[i]) || fixed(s.walls[q]) ? 'turn' : 'free';
};
function _segDist(a, b, c, d) {
const cr = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) return 0;
const to = (p, q, r) => { const l = dist(q, r) || 1, e = [(r[0] - q[0]) / l, (r[1] - q[1]) / l], t = Math.max(0, Math.min(l, (p[0] - q[0]) * e[0] + (p[1] - q[1]) * e[1])); return dist(p, [q[0] + e[0] * t, q[1] + e[1] * t]); };
return Math.min(to(a, c, d), to(b, c, d), to(c, a, b), to(d, a, b));
}
WandGeo.crossing = function (s) {
const l = _lay(s), n = s.walls.length;
for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
const ends = i === 0 && j === n - 1;
if (s.closed && ends) continue;
let b = l.end[j], a = l.at[i];
if (ends && dist(a, b) < 30) { const e = u(l.th[i]), f = u(l.th[j]); a = [a[0] + e[0] * 2, a[1] + e[1] * 2]; b = [b[0] - f[0] * 2, b[1] - f[1] * 2]; }      // ends that meet
if (_segDist(a, l.end[i], l.at[j], b) < 1) return [i, j];
}
return null;
};
const _why = (s, why, i, more = {}) => ({ why, wall: i == null ? null : s.walls[i].id, index: i == null ? null : i, letter: i == null ? '' : WandGeo.letter(s, i), cm: i == null ? null : s.walls[i].len, ...more });
const _holds = (s, i) => { const w = s.walls[i]; return w.hold === 'thing' ? _why(s, 'thing', i, { by: w.holdBy }) : w.hold && w.hold !== 'measured' ? _why(s, 'holes', i) : _why(s, 'measured', i, w.holdCm ? { cm: w.holdCm } : {}); };
const _corner = (s, why, c, deg) => _why(s, why, c, { corner: c, deg });
function _bad(s, was) {
for (let i = 0; i < s.walls.length; i++) {
const w = s.walls[i], o = was.walls.find(q => q.id === w.id && q.id != null) || (was.walls.length === s.walls.length ? was.walls[i] : null), L = o ? o.len : Infinity;
if (o && Math.abs(w.len - L) < 0.005) continue;
if (w.len > WandGeo.MAX_CM + 0.005) return _why(s, 'long', i);
if (w.len < L && w.min > WandGeo.MIN_CM && w.len < w.min - 0.005) return _why(s, 'thing', i, { by: w.by, min: w.min });
if (w.len < L && w.len < WandGeo.MIN_CM - 0.005) return _why(s, 'short', i);
}
const n = s.walls.length;
for (let c = 0; c < (s.closed ? n : n - 1); c++) {
const d = s.turns[c].deg;
if (WandGeo.angleOk(d) || (was.walls.length === n && Math.abs(was.turns[c].deg - d) < 0.005)) continue;
return _corner(s, d > 150 && d < 210 ? 'straight' : 'sharp', c, d);
}
const x = WandGeo.crossing(s);
return x && !WandGeo.crossing(was) ? _why(s, 'cross', x[0], { with: s.walls[x[1]].id, withIndex: x[1] }) : null;
}
function _done(was, s, held = [], more = {}) {
const same = was.walls.length === s.walls.length;
const changed = s.walls.map((w, i) => i).filter(i => !same || Math.abs(s.walls[i].len - was.walls[i].len) > 0.005), turned = s.turns.map((t, i) => i).filter(i => !same || Math.abs(s.turns[i].deg - was.turns[i].deg) > 0.005);
return { ok: true, shape: s, held: held.filter(Boolean), changed, turned, gap: WandGeo.gap(s), ...more };
}
const _no = (s, ...held) => ({ ok: false, shape: s, held, changed: [], turned: [], gap: WandGeo.gap(s) });
const _num = (cm, d = 0) => (root.WandUnits && root.WandUnits.formatLength ? root.WandUnits.formatLength(cm, d) : `${r2(cm)} cm`);
const _THE = { window: 'Hier ist das Fenster.', door: 'Hier ist die Tür.', outlet: 'Hier ist die Steckdose.', switch: 'Hier ist der Schalter.', niche: 'Hier ist die Nische.', stairs: 'Hier ist die Treppe.' };
WandGeo.say = function (h, typed = false) {
if (!h) return '';
const b = h.by || {};
switch (h.why) {
case 'measured': return `${h.letter} misst ${_num(h.cm, h.cm % 1 ? 1 : 0)}. Ändern geht über die Zahl.`;
case 'keeps':    return `${h.letter} ist gemessen und bleibt so lang.`;
case 'used':     return `An ${h.letter} ist schon etwas.`;
case 'holes':    return 'Hier hat das Aufhängen schon begonnen. Ändern geht über die Zahl.';
case 'thing':    return b.kind === 'picture' ? (b.idea ? `In ${b.idea} ist hier ${b.name}.` : `Hier ist ${b.name}.`) : _THE[b.kind] || `Hier ist „${b.name}“.`;
case 'short':    return typed || h.follows ? `Dann wird ${h.letter} zu kurz.` : `Mindestens ${_num(WandGeo.MIN_CM)}.`;
case 'long':     return h.follows ? `Dann wird ${h.letter} zu lang.` : `Höchstens ${_num(WandGeo.MAX_CM)}.`;
case 'min':      return `Mindestens ${_num(WandGeo.MIN_CM)}.`;
case 'max':      return `Höchstens ${_num(WandGeo.MAX_CM)}.`;
case 'angle':    return `${String(r2(h.deg))} Grad sind gemessen. Ändern geht über die Zahl.`;
case 'straight': return 'Gerader geht es nicht.';
case 'sharp':    return 'Spitzer geht es nicht.';
case 'cross':    return 'Wände können sich nicht kreuzen.';
case 'full':     return `Mehr als ${WandGeo.MAX_WALLS} Wände gehen hier nicht.`;
case 'reach':    return `${h.letter} ist zu lang für diesen Raum.`;
default:         return 'So schliesst sich der Raum nicht.';
}
};
function _solve(M, b) {
const n = b.length, A = M.map((r, i) => [...r, b[i]]), where = Array(n).fill(-1);
for (let c = 0, r = 0; c < n && r < n; c++) {
let p = r; for (let i = r + 1; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
if (Math.abs(A[p][c]) < 1e-9) continue;
[A[p], A[r]] = [A[r], A[p]]; where[c] = r;
for (let i = 0; i < n; i++) if (i !== r) { const f = A[i][c] / A[r][c]; if (f) for (let k = c; k <= n; k++) A[i][k] -= f * A[r][k]; }
r++;
}
return where.map((r, c) => (r < 0 ? 0 : A[r][n] / A[r][c]));
}
function _relax(s, th, { pin, still = [], go = null, turn = null, back = null }) {
const n = th.length, L = s.walls.map(w => w.len), nr = th.map(t => [-Math.sin(t), Math.cos(t)]), v = [...Array(n).keys()].filter(i => i !== pin), at = new Map(v.map((i, k) => [i, k])), m = v.length;
const rows = [], rhs = [], corners = s.closed ? n : n - 1, H = Array.from({ length: m }, () => Array(m).fill(0)), g = Array(m).fill(0);
const diff = c => { const r = Array(m).fill(0), q = mod(c + 1, n); if (at.has(q)) r[at.get(q)] += 1; if (at.has(c)) r[at.get(c)] -= 1; return r; };
const add = (r, w, want) => { for (let i = 0; i < m; i++) { g[i] += w * r[i] * want; for (let k = 0; k < m; k++) H[i][k] += w * r[i] * r[k]; } };
for (let c = 0; c < corners; c++) {
if (still.includes(c)) { rows.push(diff(c)); rhs.push(0); continue; }
if (turn && turn.corner === c) { rows.push(diff(c)); rhs.push(turn.by); continue; }
add(diff(c), 1, back ? -back[c] : 0);
}
if (s.closed) for (const k of [0, 1]) { rows.push(v.map(i => L[i] * nr[i][k] / 100)); rhs.push(-th.reduce((q, t, i) => q + L[i] * u(t)[k], 0) / 100); }
if (go) for (const k of [0, 1]) { const r = Array(m).fill(0); for (let i = go.from; ; i = mod(i + 1, n)) { if (at.has(i)) r[at.get(i)] = L[i] * nr[i][k] / 100; if (i === go.to) break; } add(r, 1e4, go.by[k] / 100); }
const N = m + rows.length, M = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, k) => (i < m && k < m ? H[i][k] + (i === k ? 1e-7 : 0) : i < m ? rows[k - m][i] : k < m ? rows[i - m][k] : i === k ? -1e-10 : 0)));
const x = _solve(M, [...g, ...rhs]), most = Math.max(...v.map((i, k) => Math.abs(x[k])), 1e-12), f = Math.min(1, 0.06 / most);
return th.map((t, i) => (at.has(i) ? t + x[at.get(i)] * f : t));
}
const _off = (s, th) => (s.closed ? Math.hypot(...[0, 1].map(k => th.reduce((q, t, i) => q + s.walls[i].len * u(t)[k], 0))) : 0);
function _turned(s, th, at) {
const o = _copy(s), n = th.length;
for (let c = 0; c < (s.closed ? n : n - 1); c++) { const d = r2(180 - norm((th[mod(c + 1, n)] - th[c]) / RAD)); if (Math.abs(d - o.turns[c].deg) > 0.004) o.turns[c].deg = d; }
o.pose.turn = th[s.first] / RAD;
if (Math.abs(norm(o.pose.turn - s.pose.turn)) < 1e-6) o.pose.turn = s.pose.turn;
if (at) { const l = _lay(o), p = l[at[1]][at[0]]; o.pose.x += at[2][0] - p[0]; o.pose.y += at[2][1] - p[1]; }
return o;
}
function _bend(s) {
const n = s.walls.length, still = s.turns.map((t, c) => c).filter(c => s.turns[c].sure), base = s.turns.map(t => (180 - t.deg) * RAD), start = _lay(s).th;
let th = start;
if (n - still.length < 3) return null;
for (let k = 0; k < 200; k++) {
const back = base.map((b, c) => norm(((th[mod(c + 1, n)] - th[c]) - b) / RAD) * RAD), next = _relax(s, th, { pin: s.first, still, back });
const step = Math.max(...next.map((t, i) => Math.abs(t - th[i])));
th = next;
if (step < 1e-9 && _off(s, th) < 1e-6) break;
}
if (_off(s, th) > 0.05) return null;
const o = _turned(s, th);
return still.some(c => Math.abs(o.turns[c].deg - s.turns[c].deg) > 0.05) ? null : o;      // what was typed holds: then these lengths do not close
}
function _square(s, wide) {
const o = _copy(s), n = s.walls.length;
o.turns.forEach((t, c) => {
if (t.sure) return;
const to = Math.abs(t.deg - 90) < Math.abs(t.deg - 270) ? 90 : 270, near = wide ? 15 : Math.min(6, Math.atan(1.2 * WandGeo.GIVE_CM / Math.min(s.walls[c].len, s.walls[mod(c + 1, n)].len)) / RAD);
if (Math.abs(t.deg - to) <= near) t.deg = to;
});
let over = o.turns.reduce((q, t) => q + 180 - t.deg, 0) - 360;               // all together turn once around
if (Math.abs(over) > 0.001) {
const give = o.turns.map((t, c) => c).filter(c => !o.turns[c].sure && !_right(o.turns[c].deg)), all = give.length ? give : o.turns.map((t, c) => c).filter(c => !o.turns[c].sure);
if (!all.length || (wide && !give.length)) return null;
for (const c of all) o.turns[c].deg = r2(o.turns[c].deg + over / all.length);
}
return o;
}
function _stretch(s, keep) {
const out = [], held = [];
for (let round = 0; round < 9; round++) {
const o = _copy(s), l = _lay(o), free = WandGeo.order(o).filter(i => !fixed(o.walls[i]) && i !== keep && !out.includes(i)), miss = [0, 1].map(k => -l.th.reduce((q, t, i) => q + o.walls[i].len * u(t)[k], 0));
if (Math.hypot(...miss) < 0.006 || !free.length) return { shape: o, held };
let pair = null;
const cross = (a, b) => Math.sin(l.th[b] - l.th[a]);
for (let j = free.length - 1; j > 0 && !pair; j--) for (let i = j - 1; i >= 0 && !pair; i--) if (Math.abs(cross(free[i], free[j])) > 0.2) pair = [free[i], free[j]];
if (pair) {
const [a, b] = pair, k = cross(a, b), ua = u(l.th[a]), ub = u(l.th[b]);
o.walls[a].len = r2(o.walls[a].len + (miss[0] * ub[1] - miss[1] * ub[0]) / k); o.walls[b].len = r2(o.walls[b].len + (ua[0] * miss[1] - ua[1] * miss[0]) / k);
} else { const a = free[free.length - 1]; pair = [a]; o.walls[a].len = r2(o.walls[a].len + dot(miss, u(l.th[a]))); }
const poor = pair.map(i => _bad({ ...o, walls: o.walls.map((w, q) => (q === i ? w : s.walls[q])), turns: o.turns }, s)).find(h => h && h.index != null && ['thing', 'short', 'long'].includes(h.why));
if (!poor) return { shape: o, held };
if (poor.why !== 'thing') return { shape: null, held: [{ ...poor, follows: true }] };
out.push(poor.index); held.push(poor);                                       // pictures hang there: another one has to follow
}
return { shape: _copy(s), held };
}
WandGeo.fit = function (s, keep) {
if (!s.closed) return _done(s, _copy(s));
let best = null, no = null;
for (const wide of [false, true]) {
let sq = _square(s, wide);
if (sq && !sq.turns.every((t, c) => WandGeo.angleOk(t.deg) || Math.abs(t.deg - s.turns[c].deg) < 0.005)) sq = null;      // shared out, a corner would be flatter or sharper than any may be: a row could not even keep it
sq = sq || (wide ? null : _copy(s));
if (!sq) continue;
const t = _stretch(sq, keep);
if (!t.shape) { no = no || t.held; if (wide) break; continue; }
const g = WandGeo.ends(t.shape).cm;
if (!best || g < best.g - 0.05) best = { g, ...t };
if (g < 0.05) break;
}
if (!best || (no && best.g > WandGeo.GIVE_CM)) return _no(s, ...no);
let o = best.shape, gave = 0;
if (best.g > 0.05 && best.g <= WandGeo.GIVE_CM + 0.005) { const b = _bend(o); if (b && !_bad(b, o)) { o = b; gave = best.g; } }
const x = WandGeo.crossing(o);
if (x && !WandGeo.crossing(s)) return _no(s, _why(o, 'cross', x[0], { withIndex: x[1] }));
return _done(s, o, best.held, { gave: r2(gave) });
};
WandGeo.adjustCorners = function (s) {
const long = _tooLong(s);
if (!s.closed) return _no(s, { why: 'open' });
if (long >= 0) return _no(s, _why(s, 'reach', long));
const typed = s.turns.findIndex(t => t.sure), o = _bend(s), bad = o && _bad(o, s);
return o && !bad ? _done(s, o) : _no(s, bad || (typed >= 0 ? _corner(s, 'angle', typed, s.turns[typed].deg) : { why: 'rigid' }));
};
const _tooLong = s => { const all = s.walls.reduce((q, w) => q + w.len, 0); return s.walls.findIndex(w => w.len >= all - w.len); };
WandGeo.canAdjust = s => { const r = WandGeo.adjustCorners(s); return r.ok ? null : r.held[0]; };
WandGeo.setLength = function (s, i, cm, sure = true) {
if (!(cm >= WandGeo.MIN_CM)) return _no(s, _why(s, 'min', i));
if (cm > WandGeo.MAX_CM) return _no(s, _why(s, 'max', i));
const o = _copy(s);
o.walls[i].len = r2(cm); o.walls[i].sure = !!sure;
const f = WandGeo.fit(o, i);
if (!f.ok) return _no(s, ...f.held);
const x = WandGeo.crossing(f.shape);
return x && !WandGeo.crossing(s) ? _no(s, _why(f.shape, 'cross', x[0], { withIndex: x[1] })) : _done(s, f.shape, f.held, { gave: f.gave, said: i });
};
WandGeo.setSure = function (s, i, sure) {
const o = _copy(s); o.walls[i].sure = !!sure;
const f = WandGeo.fit(o, sure ? i : undefined);
return { ..._done(s, f.ok ? f.shape : o, f.held, { gave: f.gave || 0 }), said: i };
};
WandGeo.setTurnSure = function (s, c, sure) { const o = _copy(s); o.turns[c].sure = !!sure; return _done(s, sure ? o : WandGeo.fit(o).shape); };
function _walk(s, to, step, make) {
const n = Math.round(Math.abs(to) / step), sign = Math.sign(to);
let last = _copy(s), held = null;
for (let k = 1; k <= n && !held; k++) {
const o = make(sign * k * step);
held = o.held || _bad(o, s);
if (!held) last = o;
}
return { shape: last, held };
}
WandGeo.pushWall = function (s, i, by, step = WandGeo.STEP_CM) {
const p = WandGeo.beside(s, i, -1), q = WandGeo.beside(s, i, 1), l = _lay(s), out = [Math.sin(l.th[i]), -Math.cos(l.th[i])], ui = u(l.th[i]);
if (Math.abs(by) < step / 2 || (p < 0 && q < 0)) return _done(s, _copy(s));      // a wall on its own: nothing gets longer or shorter by it
for (const k of [p, q]) if (k >= 0 && fixed(s.walls[k])) return _no(s, _holds(s, k));
const skew = [p >= 0 && !_right(s.turns[p].deg, 0.02), q >= 0 && !_right(s.turns[i].deg, 0.02)], own = !fixed(s.walls[i]), both = p >= 0 && q >= 0;
const near = k => { const e = u(l.th[k]), a = 1 / dot(out, e); return { a, side: a * dot(e, ui) }; };                          // per cm pushed: how far along the neighbour, and how far along the wall itself
const P = p >= 0 ? near(p) : null, Q = q >= 0 ? near(q) : null;
const { shape, held } = _walk(s, by, step, v => {
const o = _copy(s);
if (!(skew[0] || skew[1]) || own || !both) {                                                                                   // every angle stays
const a = P ? P.side * v : Q.side * v, b = Q ? Q.side * v : a;
if (P) o.walls[p].len = r2(o.walls[p].len + P.a * v);
if (Q) o.walls[q].len = r2(o.walls[q].len - Q.a * v);
if (P && Q && own) o.walls[i].len = r2(o.walls[i].len + b - a);
const at = [l.at[i][0] + out[0] * v + ui[0] * a, l.at[i][1] + out[1] * v + ui[1] * a];
return _place(o, i, at);
}
const move = [out[0] * v, out[1] * v], th = l.th.slice(), S = l.at[p], E = l.end[q], at = [l.at[i][0] + move[0], l.at[i][1] + move[1]], end = [l.end[i][0] + move[0], l.end[i][1] + move[1]];      // it keeps its length, and what is slanted turns
for (const c of [mod(p - 1, s.walls.length), p, i, q]) if (s.turns[c].sure && (s.closed || c < s.walls.length - 1)) return { held: _corner(s, 'angle', c, s.turns[c].deg) };
th[p] = Math.atan2(at[1] - S[1], at[0] - S[0]); th[q] = Math.atan2(E[1] - end[1], E[0] - end[0]);
o.walls[p].len = r2(dist(S, at)); o.walls[q].len = r2(dist(end, E));
return _turned(o, th, [i, 'at', at]);
});
return _moved(s, shape, held);
};
function _place(o, i, at) { const l = _lay(o); o.pose.x = r6(o.pose.x + at[0] - l.at[i][0]); o.pose.y = r6(o.pose.y + at[1] - l.at[i][1]); return o; }
const r6 = v => Math.round(v * 1e6) / 1e6 + 0;
const _moved = (s, o, held) => { const r = _done(s, o, held ? [held] : []); return held && !r.changed.length && !r.turned.length ? _no(s, held) : r; };
WandGeo.dragCorner = function (s, i, dx, dy, { snap = 11, loose = 12, step = WandGeo.STEP_CM } = {}) {
const kind = WandGeo.corner(s, i), q = WandGeo.beside(s, i, 1), l = _lay(s), d = [dx, dy];
if (!kind) return _no(s, { why: 'none' });
if (kind === 'free' && _right(s.turns[i].deg, 3)) {
const ui = u(l.th[i]), uq = u(l.th[q]), out = k => [Math.sin(l.th[k]), -Math.cos(l.th[k])];
const a = WandGeo.pushWall(s, q, dot(d, ui) * Math.sign(dot(out(q), ui)), step), b = WandGeo.pushWall(a.shape, i, dot(d, uq) * Math.sign(dot(out(i), uq)), step), held = [...a.held, ...b.held];
const r = _done(s, b.shape, held);
return held.length && !r.changed.length && !r.turned.length ? _no(s, ...held) : r;
}
const S = l.at[i], P = l.end[i], E = l.end[q], n = s.walls.length, last = s.closed ? n : n - 1;
const typed = [mod(i - 1, n), i, q].find((c, k) => s.turns[c].sure && (s.closed || (k ? c < last : i > 0)));
if (fixed(s.walls[i]) && fixed(s.walls[q])) return _hinge(s, i, d, loose);
if (typed !== undefined) return _no(s, _corner(s, 'angle', typed, s.turns[typed].deg));
if (kind === 'turn' && _right(s.turns[i].deg, 3) && Math.hypot(dx, dy) < loose) return _done(s, _copy(s));
const aim = [P[0] + dx, P[1] + dy], to = p => {                                 // where the corner may really be
if (kind === 'turn') { const [O, L] = fixed(s.walls[i]) ? [S, s.walls[i].len] : [E, s.walls[q].len], far = dist(p, O); if (far < 0.01) return P;      /* right on the other end: no direction, and the wall must not shrink to nothing */ const f = L / far; return [O[0] + (p[0] - O[0]) * f, O[1] + (p[1] - O[1]) * f]; }
const M = [(S[0] + E[0]) / 2, (S[1] + E[1]) / 2], R = dist(S, E) / 2, far = dist(p, M);
if (far > 0 && Math.abs(far - R) < snap) return [M[0] + (p[0] - M[0]) * R / far, M[1] + (p[1] - M[1]) * R / far];      // on this circle the corner is square
return _meet(S, Math.round(dist(S, p)), E, Math.round(dist(E, p)), p) || p;
};
const make = t => {
const p = to([P[0] + dx * t, P[1] + dy * t]), o = _copy(s), th = l.th.slice();
th[i] = Math.atan2(p[1] - S[1], p[0] - S[0]); th[q] = Math.atan2(E[1] - p[1], E[0] - p[0]);
if (!fixed(s.walls[i])) o.walls[i].len = r2(dist(S, p)); if (!fixed(s.walls[q])) o.walls[q].len = r2(dist(p, E));
return _turned(o, th, i === s.first || s.closed || i < s.first ? [i, 'at', S] : [q, 'end', E]);
};
const { shape, held } = _walk(s, 1, 1 / Math.max(1, Math.ceil(dist(aim, P) / 2)), make);
return _moved(s, shape, held);
};
function _meet(a, ra, b, rb, p) {
const d = dist(a, b); if (!d || ra + rb <= d || Math.abs(ra - rb) >= d) return null;
const x = (d * d + ra * ra - rb * rb) / (2 * d), y = Math.sqrt(Math.max(0, ra * ra - x * x)), e = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], f = k => [a[0] + e[0] * x - e[1] * y * k, a[1] + e[1] * x + e[0] * y * k];
return dist(f(1), p) < dist(f(-1), p) ? f(1) : f(-1);
}
function _hinge(s, i, d, loose = 0) {
const n = s.walls.length, q = WandGeo.beside(s, i, 1), typed = s.turns.findIndex((t, c) => t.sure && (s.closed || c < n - 1));
if (Math.hypot(...d) < loose && _right(s.turns[i].deg, 3)) return _done(s, _copy(s));
const why = () => (typed >= 0 ? _corner(s, 'angle', typed, s.turns[typed].deg) : _holds(s, i));
if (s.closed && (n < 4 || WandGeo.gap(s))) return _no(s, why());                // a triangle is stiff; and what does not close is measured again first, not bent by a finger
const near = s.first === i || (s.closed && s.first === q), pin = !near ? s.first : s.closed ? mod(i + 1 + Math.floor((n - 1) / 2), n) : q < n - 1 ? n - 1 : i > 0 ? 0 : i, l = _lay(s);
const still = s.turns.map((t, c) => c).filter(c => s.turns[c].sure), P = l.end[i], aim = [P[0] + d[0], P[1] + d[1]];
const go = s.closed || i >= pin ? { from: pin, to: i, sign: 1 } : { from: i + 1, to: mod(pin - 1, n), sign: -1 };      // from the wall that lies still to the corner
if (!s.closed && pin === i) go.from = go.to = q;                                // two walls only: the other one turns
const point = th => { let p = l.at[pin].slice(); for (let k = go.from; ; k = mod(k + 1, n)) { const e = u(th[k]); p = [p[0] + go.sign * e[0] * s.walls[k].len, p[1] + go.sign * e[1] * s.walls[k].len]; if (k === go.to) break; } return p; };
if (!s.closed && pin === i) return _hingeEnd(s, i, q, aim, l);
let th = l.th.slice(), last = _copy(s), held = null, stay = 0;
for (let k = 0; k < 1200 && !held; k++) {
const p = point(th), rest = [aim[0] - p[0], aim[1] - p[1]], far = Math.hypot(...rest);
if (far < 0.05) break;
const f = Math.min(1, 2 / far);
let next = _relax(s, th, { pin, still, go: { from: go.from, to: go.to, by: rest.map(v => v * f * go.sign) } });
for (let c = 0; c < 4 && _off(s, next) > 1e-7; c++) next = _relax(s, next, { pin, still });
const now = dist(point(next), aim);
if (_off(s, next) > 0.01 || now > far - 0.003) { if (++stay > 3) break; } else stay = 0;
const o = _turned(s, next, [pin, 'at', l.at[pin]]);
held = _bad(o, s);
if (!held) { th = next; last = o; }
}
const r = _moved(s, last, held);
return r.turned.length || r.held.length ? r : Math.hypot(...d) > 1 ? _no(s, why()) : r;
}
function _hingeEnd(s, i, q, aim, l) {
if (s.turns[i].sure) return _no(s, _corner(s, 'angle', i, s.turns[i].deg));
const th = l.th.slice(), O = l.at[i], a = Math.atan2(aim[1] - O[1], aim[0] - O[0]) - l.th[i], { shape, held } = _walk(s, a, Math.max(1e-4, Math.abs(a) / 60), v => { const t = th.slice(); t[i] = l.th[i] + v; return _turned(s, t, [i, 'at', O]); });
return _moved(s, shape, held);
}
WandGeo.slideWall = function (s, i, by, { loose = 0 } = {}) {
if (s.walls.some(w => !fixed(w)) || s.walls.length < 2) return _done(s, _copy(s));
const e = u(_lay(s).th[i]), c = WandGeo.beside(s, i, 1) >= 0 ? i : i - 1;
return _hinge(s, c, [e[0] * by, e[1] * by], loose);
};
WandGeo.dragWall = function (s, i, dx, dy, o = {}) {
const th = _lay(s).th[i], along = dot([dx, dy], u(th)), out = dot([dx, dy], [Math.sin(th), -Math.cos(th)]);
return Math.abs(along) > Math.abs(out) && s.walls.every(fixed) ? WandGeo.slideWall(s, i, along, o) : WandGeo.pushWall(s, i, out, o.step);
};
WandGeo.dragEnd = function (s, side, dx, dy, step = WandGeo.STEP_CM) {
const i = side === 'left' ? 0 : s.walls.length - 1, l = _lay(s);
if (s.closed) return _no(s, { why: 'none' });
if (fixed(s.walls[i])) return _no(s, _holds(s, i));
const { shape, held } = _walk(s, dot([dx, dy], u(l.th[i])) * (side === 'left' ? -1 : 1), step, v => { const o = _copy(s); o.walls[i].len = r2(o.walls[i].len + v); return side === 'left' ? _placeEnd(o, i, l.end[i]) : o; });
return _moved(s, shape, held);
};
function _placeEnd(o, i, end) { const l = _lay(o); o.pose.x = r6(o.pose.x + end[0] - l.end[i][0]); o.pose.y = r6(o.pose.y + end[1] - l.end[i][1]); return o; }
WandGeo.onlyA = function (s) {
const i = WandGeo.order(s).slice(1).find(k => fixed(s.walls[k]) || s.walls[k].used);
return i === undefined ? null : _why(s, s.walls[i].used || s.walls[i].hold ? 'used' : 'keeps', i);
};
function _build(s, lens, inward) {
const have = WandGeo.order(s).map(i => s.walls[i]), n = lens.length;
const walls = lens.map((len, k) => (k ? { ...(have[k] || { id: null, hold: null, min: 0, by: null, used: false }), len, sure: false } : { ...have[0] }));
return { ..._copy(s), walls, turns: walls.map((w, k) => ({ deg: k === inward ? 270 : 90, sure: false })), closed: true, first: 0, gone: have.slice(n).map(w => w.id).filter(id => id != null) };
}
WandGeo.rectangle = function (s, depth = 300) {
const no = WandGeo.onlyA(s), A = s.walls[s.first].len;
return no ? _no(s, no) : A < WandGeo.MIN_CM ? _no(s, _why(s, 'min', s.first)) : _all(s, _build(s, [A, depth, A, depth], -1));
};
const _all = (s, o) => _done({ ...s, walls: [], turns: [] }, o);
WandGeo.L = [
{ at: 2, lens: A => { const h = Math.round(A / 2); return [A, 150, h, 150, r2(A - h), 300]; } },
{ at: 1, lens: A => [A, 200, 150, 200, r2(A + 150), 400] },
{ at: 0, lens: A => [A, 150, 200, 300, r2(A + 200), 150] },
{ at: 5, lens: A => [A, 200, r2(A + 150), 400, 150, 200] },
{ at: 4, lens: A => [A, 300, r2(A + 200), 150, 200, 150] },
{ at: 3, lens: A => { const h = Math.round(A / 2); return [A, 400, h, 200, r2(A - h), 200]; } },
];
WandGeo.lShapes = s => WandGeo.L.map(q => { const lens = q.lens(s.walls[s.first].len); return { lens, corner: q.at, ok: lens.every(v => v >= WandGeo.MIN_CM && v <= WandGeo.MAX_CM) }; });
WandGeo.lShape = function (s, k) {
const no = WandGeo.onlyA(s), q = WandGeo.lShapes(s)[k];
if (no) return _no(s, no);
const o = _build(s, q.lens, q.corner), i = q.lens.findIndex(v => v < WandGeo.MIN_CM);
return q.ok ? _all(s, o) : _no(s, i >= 0 ? { ..._why(o, 'short', i), follows: true } : { ..._why(o, 'long', q.lens.findIndex(v => v > WandGeo.MAX_CM)), follows: true });
};
WandGeo.addWall = function (s, side = 'right') {
const n = s.walls.length, left = side === 'left';
if (s.closed) return _no(s, { why: 'none' });
if (n >= WandGeo.MAX_WALLS) return _no(s, { why: 'full' });
const w = { id: null, len: n > 1 ? Math.max(WandGeo.MIN_CM, s.walls[left ? 1 : n - 2].len) : 300, sure: false, hold: null, min: 0, by: null, used: false }, o = _copy(s), sq = { deg: 90, sure: false };
if (left) { o.walls.unshift(w); o.turns.unshift(sq); o.first++; } else { o.walls.push(w); o.turns.splice(n - 1, 1, sq, { ...sq }); }
const x = WandGeo.crossing(o);
return x && !WandGeo.crossing(s) ? _no(s, _why(o, 'cross', x[0], { withIndex: x[1] })) : { ..._done(s, o), added: left ? 0 : n };
};
WandGeo.closeRoom = function (s) {
const n = s.walls.length, l = _lay(s), turned = s.turns.slice(0, n - 1).reduce((q, t) => q + 180 - t.deg, 0);
if (s.closed) return _done(s, _copy(s));
const shut = o => {
const z = o.walls.length - 1, deg = _last(o.turns, z + 1);
o.closed = true; o.turns[z] = { deg, sure: false };
if (!WandGeo.angleOk(deg)) return _no(s, _corner(o, deg > 150 && deg < 210 ? 'straight' : 'sharp', z, deg));
const f = WandGeo.fit(o), x = f.ok && WandGeo.crossing(f.shape);
return !f.ok ? _no(s, ...f.held) : x ? _no(s, _why(o, 'cross', x[0], { withIndex: x[1] })) : { ..._all(s, f.shape), held: f.held, gave: f.gave };
};
if (n >= 3 && WandGeo.ends(s).cm <= WandGeo.GIVE_CM && WandGeo.angleOk(_last(s.turns, n))) return shut(_copy(s));
const m = (360 - turned) / 90 - 1, whole = Math.round(m);
if (Math.abs(m - whole) < 0.07 && whole >= 0) {
if (n + whole > WandGeo.MAX_WALLS) return _no(s, { why: 'full' });
if (n + whole < 3) return _no(s, { why: 'none' });
let o = _copy(s);
for (let k = 0; k < whole; k++) { const len = o.walls.length > 1 ? Math.max(WandGeo.MIN_CM, o.walls[o.walls.length - 2].len) : 300; o.walls.push({ id: null, len, sure: false, hold: null, min: 0, by: null, used: false }); o.turns.splice(o.turns.length - 1, 1, { deg: 90, sure: false }, { deg: 90, sure: false }); }
return shut(o);
}
if (n >= WandGeo.MAX_WALLS) return _no(s, { why: 'full' });
const a = l.end[n - 1], b = l.at[0], len = r2(dist(a, b)), dir = Math.atan2(b[1] - a[1], b[0] - a[0]), o = _copy(s);
if (n < 2 || len < WandGeo.MIN_CM || len > WandGeo.MAX_CM) return _no(s, { why: 'rigid' });
o.walls.push({ id: null, len, sure: false, hold: null, min: 0, by: null, used: false });
o.turns.splice(n - 1, 1, { deg: r2(180 - norm((dir - l.th[n - 1]) / RAD)), sure: false }, { deg: 90, sure: false });
if (!WandGeo.angleOk(o.turns[n - 1].deg)) return _no(s, _corner(o, 'sharp', n - 1, o.turns[n - 1].deg));
return shut(o);
};
WandGeo.openRoom = function (s) { const o = _copy(s), n = s.walls.length; if (s.closed) { o.closed = false; o.turns[n - 1] = { deg: 90, sure: false }; } return _done(s, o); };
WandGeo.setCorner = function (s, i, to, sure = typeof to === 'number') {
const q = WandGeo.beside(s, i, 1), n = s.walls.length, deg = { corner: 90, nook: 270, slant: 135 }[to] || Number(to);
if (q < 0) return _no(s, { why: 'none' });
if (!WandGeo.angleOk(deg)) return _no(s, _corner(s, deg > 150 && deg < 210 ? 'straight' : 'sharp', i, deg));
if (Math.abs(s.turns[i].deg - deg) < 0.005) { const o = _copy(s); o.turns[i].sure = !!sure; return _done(s, o); }
if (!s.closed) {
const o = _copy(s); o.turns[i] = { deg: r2(deg), sure: !!sure };
const bad = _bad(o, s); return bad ? _no(s, bad) : _done(s, o);
}
const now = s.turns[i].deg;
if (to === 'nook' && now < 180) return _cut(s, i, q);
if (to === 'corner' && now > 180) { const f = _fill(s, i, q); if (f) return f; }
return _angle(s, i, q, r2(deg), !!sure);
};
const _taken = (s, k) => (s.walls[k].used || s.walls[k].hold ? _why(s, 'used', k) : s.walls[k].sure ? _why(s, 'keeps', k) : null);
function _cut(s, i, q) {
const no = _taken(s, i) || _taken(s, q), m = Math.max(WandGeo.MIN_CM, Math.round(Math.min(s.walls[i].len, s.walls[q].len) / 3)), n = s.walls.length, t = s.turns[i];
if (no) return _no(s, no);
if (t.sure) return _no(s, _corner(s, 'angle', i, t.deg));
if (n + 2 > WandGeo.MAX_WALLS) return _no(s, { why: 'full' });
for (const k of [i, q]) if (s.walls[k].len - m < WandGeo.MIN_CM) return _no(s, { ..._why(s, 'short', k), follows: true });
const o = _copy(s), l = _lay(s), fresh = () => ({ id: null, len: m, sure: false, hold: null, min: 0, by: null, used: false });
o.walls[i].len = r2(o.walls[i].len - m); o.walls[q].len = r2(o.walls[q].len - m);
o.walls.splice(i + 1, 0, fresh(), fresh()); o.turns.splice(i, 1, { deg: t.deg, sure: false }, { deg: r2(360 - t.deg), sure: false }, { deg: t.deg, sure: false });
if (o.first > i) o.first += 2;
if (q === s.first) _placeEnd(o, o.first, l.end[q]);                              // A lost a piece at its left: the drawing stays, only its corner moves
const x = WandGeo.crossing(o);
return x ? _no(s, _why(o, 'cross', x[0])) : _all(s, o);
}
function _fill(s, i, q) {
const n = s.walls.length, p = mod(i - 1, n), r = mod(q + 1, n), a = 360 - s.turns[i].deg;
if (n < 6 || Math.abs(s.turns[p].deg - a) > 0.05 || Math.abs(s.turns[q].deg - a) > 0.05) return null;
for (const k of [i, q]) { const no = k === s.first ? _why(s, 'keeps', k) : _taken(s, k); if (no) return _no(s, no); }
for (const k of [p, r]) if (fixed(s.walls[k])) return _no(s, _why(s, s.walls[k].hold ? 'used' : 'keeps', k));
const o = _copy(s), l = _lay(s), first = s.walls[s.first];
o.walls[p].len = r2(o.walls[p].len + s.walls[q].len); o.walls[r].len = r2(o.walls[r].len + s.walls[i].len);
const keep = o.walls.map((w, k) => k).filter(k => k !== i && k !== q);
o.turns[p] = { deg: r2(a), sure: false };
o.gone = [s.walls[i].id, s.walls[q].id].filter(id => id != null);
const wasR = o.walls[r], A = o.walls[s.first]; o.turns = keep.map(k => o.turns[k]); o.walls = keep.map(k => o.walls[k]); o.first = o.walls.indexOf(A);
if (wasR === A) _placeEnd(o, o.first, l.end[r]);
const bad = o.walls.some(w => w.len > WandGeo.MAX_CM) ? _why(o, 'long', o.walls.findIndex(w => w.len > WandGeo.MAX_CM)) : null, x = WandGeo.crossing(o);
return first && (bad || x) ? _no(s, bad || _why(o, 'cross', x[0])) : _all(s, o);
}
function _angle(s, i, q, deg, sure) {
const n = s.walls.length, l = _lay(s), S = l.at[i], P = l.end[i], E = l.end[q], p = mod(i - 1, n), mark = o => { o.turns[i] = { deg, sure }; return o; };
const free = !fixed(s.walls[i]) && !fixed(s.walls[q]) && !s.turns[p].sure && !s.turns[q].sure;
if (free) {                                                                     // the corner moves towards the line between its two neighbours, or away from it
const M = [(S[0] + E[0]) / 2, (S[1] + E[1]) / 2], at = t => [M[0] + (P[0] - M[0]) * t, M[1] + (P[1] - M[1]) * t], half = dist(S, E) / 2;
const seen = t => { const c = at(t); return 180 - norm((Math.atan2(E[1] - c[1], E[0] - c[0]) - Math.atan2(c[1] - S[1], c[0] - S[0])) / RAD); };
const flip = s.turns[i].deg > 180 ? -1 : 1; let lo = -40 * half / (dist(P, M) || 1), hi = -lo;                            // t = 1 is now; smaller: flatter, then to the other side
for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if ((seen(mid) - deg) * flip > 0) lo = mid; else hi = mid; }
const c = at((lo + hi) / 2), o = _copy(s), th = l.th.slice();
th[i] = Math.atan2(c[1] - S[1], c[0] - S[0]); th[q] = Math.atan2(E[1] - c[1], E[0] - c[0]); o.walls[i].len = r2(dist(S, c)); o.walls[q].len = r2(dist(c, E));
const t = _turned(o, th, [i, 'at', S]);
if (Math.abs(t.turns[i].deg - deg) < 0.05) { const bad = _bad(t, s); return bad ? _no(s, bad) : _done(s, mark(t)); }
}
const still = s.turns.map((t, c) => c).filter(c => s.turns[c].sure && c !== i), typed = still[0];
if (n < 4 || n - still.length < 4) return _no(s, typed !== undefined ? _corner(s, 'angle', typed, s.turns[typed].deg) : _holds(s, fixed(s.walls[i]) ? i : q));
let th = l.th.slice(), o = null;
const left = () => ((180 - deg) - norm((th[q] - th[i]) / RAD)) * RAD;
for (let k = 0; k < 400 && (Math.abs(left()) > 1e-7 || _off(s, th) > 1e-6); k++) {
th = _relax(s, th, { pin: s.first, still, turn: { corner: i, by: Math.max(-0.03, Math.min(0.03, left())) } });
if (k % 5 === 4) { const x = _bad(_turned(s, th), s); if (x && _off(s, th) < 0.5 && x.corner !== i) return _no(s, x); }
}
if (Math.abs(left()) > 1e-4 || _off(s, th) > 0.05) return _no(s, typed !== undefined ? _corner(s, 'angle', typed, s.turns[typed].deg) : { why: 'rigid' });
o = _turned(s, th);
const bad = _bad(o, s);
return bad ? _no(s, bad) : _done(s, mark(o));
}
if (typeof module !== 'undefined' && module.exports) module.exports = WandGeo;
})(typeof window !== 'undefined' ? window : globalThis);
