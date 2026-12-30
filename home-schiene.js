window.WandCords = window.WandCords || {};
(function () {
'use strict';
const C = WandCords, SAME = 0.3;                              // cm: two distances between hangers are the same (rail.js shares a cord up to 0.5)
C.on = () => !!(window.WandHome && WandHome.on() && window.WandRail && WandRail.isRail(state));
C.KINDS = ['stairs', 'cords', 'one', 'grid', 'tops', 'line', 'row'];
C.NAMES = { cords: 'Säulen', one: 'Untereinander', tops: 'Oben gleich' };
C.TOP = 5;                                                    // cm between the rail and a picture, as to the edges of the wall
C.item = function (f) {
const hooks = getFrameDrillMounts(f, state).map(m => ({ x: m.x, y: m.y })), xs = hooks.map(h => h.x).sort((a, b) => a - b), mid = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : f.width / 2;
return { hooks, mid, spread: xs.map(x => x - mid), kg: WandRail.frameWeightKg(f, state) };
};
C.hangs = f => !(window.WandKind && WandKind.glued(f)) && getFrameDrillMounts(f, state).length > 0;
const alike = (a, b) => a.spread.length === b.spread.length && a.spread.every((x, i) => Math.abs(x - b.spread[i]) <= SAME);
const kin = L => { const G = []; for (const f of L) { const g = G.find(q => alike(q[0], f)); if (g) g.push(f); else G.push([f]); } return G; };
const carries = (Z, f) => { const max = WandRail.get(state).cordMaxKg; return max == null || [...Z, f].reduce((s, q) => s + (q.kg || 0) / q.hooks.length, 0) <= max + 1e-9; };
function columns(L, n) {
const out = [];
for (const g of kin(L)) {
let Z = [];
for (const f of [...g].sort((a, b) => b.w - a.w || b.h - a.h)) {
const strong = !Z.length || carries(Z, f);
if (Z.length === n || !strong) { out.push(Z); Z = []; }
Z.push(f);
}
if (Z.length) out.push(Z);
}
const wide = z => Math.max(...z.map(f => f.w)), row = [];
out.sort((a, b) => wide(b) - wide(a)).forEach((z, i) => (i % 2 ? row.unshift(z) : row.push(z)));
return row.map(z => z.sort((a, b) => b.h - a.h));
}
function beside(cols, g, y) {
let x = 0;
return cols.flatMap(z => {
const left = Math.max(...z.map(f => f.mid)), right = Math.max(...z.map(f => f.w - f.mid)), at = y(z), q = z.map((f, i) => ({ ...f, x: x + left - f.mid, y: at[i] }));
x += left + right + g;
return q;
});
}
const even = g => z => { let y = 0; return z.map(f => { const at = y; y += f.h + g; return at; }); };
const tries = L => { const best = Math.max(2, Math.round(Math.sqrt(L.length / 2) + 0.4)); return Array.from({ length: L.length - 1 }, (_, i) => i + 2).sort((a, b) => Math.abs(a - best) - Math.abs(b - best) || a - b); };
const shares = L => columns(L, L.length).some(z => z.length > 1);
C.LAY = {
cords: { min: 3, can: shares, tries, lay: (L, g, n) => beside(columns(L, n), g, even(g)) },
one: { min: 2, can: L => columns(L, L.length).length === 1, lay: (L, g) => beside(columns(L, L.length), g, even(g)) },
grid: { min: 4, can: shares, tries, lay: (L, g, n) => {
const c = columns(L, n), high = Array.from({ length: n }, (_, i) => Math.max(0, ...c.map(z => (z[i] ? z[i].h : 0)))), y = high.map((_, i) => high.slice(0, i).reduce((s, h) => s + h + g, 0));
return beside(c, g, z => z.map((_, i) => y[i]));
} },
tops: { min: 2, lay: (L, g) => { let x = 0; return L.map(f => { const q = { ...f, x, y: 0 }; x += f.w + g; return q; }); } },
};
C.seat = function (moving) {
const rail = WandRail.get(state).railYCm, slope = WandRail.slope(state), rest = { ...state, frames: state.frames.filter(f => !moving.has(f.id)) }, far = 1e4;
const block = [...rest.frames, ...WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).reach || z.kind === 'furniture')].map(q => ({ x: q.x, y: q.y, w: q.width, h: q.height }));
if (slope) block.push({ x: -far, y: -far, w: far + slope.from, h: 3 * far }, { x: slope.to, y: -far, w: far, h: 3 * far });
return { rail, top: rail + C.TOP, block, cords: WandRail.cords(rest).filter(c => c.hooks.some(h => !(window.WandKind && WandKind.glued(rest.frames.find(f => f.id === h.frameId))))).map(c => ({ x: c.xCm - 1, y: rail, w: 2, h: Math.max(0, c.lengthCm) })) };
};
C.true = function (boxes) {
const at = new Map(boxes.map(b => [b.id, b])), s = Object.assign(Object.create(Object.getPrototypeOf(state)), state, { frames: state.frames.map(f => (at.has(f.id) ? { ...f, x: at.get(f.id).x, y: at.get(f.id).y } : f)) });
const { aboveRail, crossings, noRail } = WandRail.findIssues(s, 0.05);
return ![...aboveRail, ...crossings, ...noRail].some(i => i.frameIds.some(id => at.has(id)));
};
const hookOf = f => ({ x: f.x + f.width / 2, y: f.y + Math.min(10, Math.round(f.height / 4)) });
C.fair = function (frames) {
const rail = WandRail.get(state).railYCm;
return frames.every(f => f.y >= rail && frames.every(q => {
const h = hookOf(q), side = Math.min(h.x - f.x, f.x + f.width - h.x);
return q === f || side <= 0 || h.y <= f.y || Math.abs(h.x - hookOf(f).x) <= SAME;
}));
};
C.form = function (frames) {
const W = 168, H = 104, pad = 14, air = 12, x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y)), w = Math.max(...frames.map(f => f.x + f.width)) - x, h = Math.max(...frames.map(f => f.y + f.height)) - y;
const s = Math.min((W - 2 * pad) / w, (H - 2 * pad - air) / h), n = v => v.toFixed(1), X = v => (W - w * s) / 2 + (v - x) * s, top = (H - h * s - air) / 2, Y = v => top + air + (v - y) * s, lines = new Map();
for (const f of frames) for (const k of f.hooks ? f.hooks.map(q => ({ x: f.x + q.x, y: f.y + q.y })) : [hookOf(f)]) { const key = [...lines.keys()].find(v => Math.abs(v - k.x) <= WandRail.SHARE_TOL_CM) ?? k.x; lines.set(key, Math.max(lines.get(key) ?? -Infinity, k.y)); }
return `<svg class="tpl-thumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path class="tpl-cord" d="M${n(X(x))} ${n(top)}H${n(X(x + w))}${[...lines].map(([a, b]) => `M${n(X(a))} ${n(top)}V${n(Y(b))}`).join('')}"/>${frames.map(f => `<rect x="${n(X(f.x))}" y="${n(Y(f.y))}" width="${n(f.width * s)}" height="${n(f.height * s)}"/>`).join('')}</svg>`;
};
})();
