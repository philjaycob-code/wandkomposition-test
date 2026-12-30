window.WandLedge = window.WandLedge || {};
const _wlHome = document.documentElement.dataset.app === 'home';      // Zuhause and Gratis say some things in their own words
WandLedge.MODEL = 'bilderleiste';
WandLedge.TOL_CM = 0.05;
WandLedge.GAP_CM = 3;           // between pictures put on the ledge by the button
WandLedge.is = z => !!(z && z.kind === 'furniture' && z.furniture && z.furniture.model === WandLedge.MODEL);
WandLedge.list = s => (window.WandZones ? WandZones.list(s || window.state) : []).filter(WandLedge.is);
function _wlOver(z, x, width) { const m = x + width / 2; return m >= z.x && m <= z.x + z.width; }
WandLedge.under = function (f, s) {
return WandLedge.list(s).find(z => Math.abs(f.y + f.height - z.y) <= WandLedge.TOL_CM && _wlOver(z, f.x, f.width)) || null;
};
WandLedge.standing = (z, frames) => (frames || []).filter(f => Math.abs(f.y + f.height - z.y) <= WandLedge.TOL_CM && _wlOver(z, f.x, f.width)).sort((a, b) => a.x - b.x);
WandLedge.snapY = function (f, x, y, tol, s) {
const near = WandLedge.list(s).filter(z => _wlOver(z, x, f.width) && z.y >= f.height).map(z => z.y - f.height)
.sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
return near != null && Math.abs(near - y) <= tol ? near : null;
};
WandLedge.place = function (frames, s) {
s = s || window.state;
const out = { placed: [], full: [] }, ledges = WandLedge.list(s);
for (const f of [...frames].filter(f => !f.locked).sort((a, b) => a.x - b.x)) {
const spots = ledges.filter(z => z.y >= f.height && z.width >= f.width).flatMap(z => {
let from = z.x;
const free = [];
for (const o of WandLedge.standing(z, s.frames.filter(o => o !== f))) { free.push([from, o.x - WandLedge.GAP_CM]); from = Math.max(from, o.x + o.width + WandLedge.GAP_CM); }
free.push([from, z.x + z.width]);
const y = z.y - f.height, [lo, hi] = window.WandShape && WandShape.slope(s.wall) ? WandShape.between(y, f, 0, s.wall) : [-Infinity, Infinity], fits = free.filter(([a, b]) => b - a >= f.width - 1e-6).map(([a, b]) => [a, b - f.width]);
const low = fits.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => a <= b);
return (low.length ? low : fits).map(([a, b]) => ({ x: Math.max(a, Math.min(b, f.x)), y, high: !low.length }));
}).sort((p, q) => p.high - q.high || Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y));
if (!spots.length) { out.full.push(f); continue; }
f.x = spots[0].x; f.y = spots[0].y;
out.placed.push(f);
}
return out;
};
WandLedge.remember = function (s) {
const on = {};
for (const z of WandLedge.list(s)) for (const f of WandLedge.standing(z, s.frames)) {
on[f.id] = { ledge: z.id, zx: z.x, zy: z.y, zw: z.width, x: f.x, height: f.height };
}
s.ui = s.ui || {};
s.ui._ledge = on;
s.ui._ledgeMoved = null;
};
WandLedge.leaves = function (s) {
const on = (s.ui && s.ui._ledge) || {};
return s.frames.filter(f => { const m = f.locked && on[f.id], z = m && WandLedge.list(s).find(q => q.id === m.ledge); return z && (z.x !== m.zx || z.y !== m.zy); });
};
WandLedge.holds = function (f, s) {
const m = !f.locked && s.ui && s.ui._ledge && s.ui._ledge[f.id];
return (m && WandLedge.list(s).find(z => z.id === m.ledge)) || null;
};
WandLedge.follow = function (s) {
const on = s.ui && s.ui._ledge;
if (!on) return;
for (const f of s.frames) {
const m = on[f.id], z = m && WandLedge.list(s).find(q => q.id === m.ledge);
if (!z) continue;
const moved = z.x !== m.zx || z.y !== m.zy || z.width !== m.zw || s.ui._ledgeMoved === z.id;
if (f.locked || (!moved && f.height === m.height)) continue;             // a locked picture never moves
f.y = z.y - f.height;
if (moved) f.x = m.x + (z.width === m.zw ? z.x - m.zx : 0);          // a longer ledge leaves the pictures where they are
if (moved) s.ui._ledgeMoved = z.id;                                    // so that Esc brings them back too
}
};
WandLedge.findIssues = function (s, tol = 0) {
return WandLedge.list(s).flatMap(z => WandLedge.standing(z, s.frames).map(f => ({ f, z, over: Math.max(z.x - f.x, f.x + f.width - z.x - z.width) })))
.filter(h => h.over > tol).map(({ f, z, over }) => ({ frameIds: [f.id], zoneId: z.id, residual: over,
message: `${_wlHome ? WandChecks.called(f) : f.name || f.id} ragt ${WandUnits.formatLength(over, 1)} über das Ende von „${z.label}“.` }));
};
WandLedge.screws = function (z) {
const P = (WandLedge.is(z) && z.furniture.params) || {}, n = P.screws, end = P.screwEndCm, down = P.screwDownCm;
if (!(n >= 1) || down == null) return [];
if (P.screwAt) {
const at = P.screwAt.slice(0, n);
return at.length === n && at.every(v => v != null && v <= z.width) && new Set(at).size === n ? at.sort((a, b) => a - b).map(v => ({ x: z.x + v, y: z.y + down })) : [];
}
if (n === 1) return [{ x: z.x + z.width / 2, y: z.y + down }];
if (end == null || 2 * end >= z.width) return [];
return Array.from({ length: n }, (_, i) => ({ x: z.x + end + i * (z.width - 2 * end) / (n - 1), y: z.y + down }));
};
WandLedge.asFrames = (s, only) => WandLedge.list(s).filter(z => !only || only(z)).map(z => ({ id: z.id, name: z.label, x: z.x, y: z.y, width: 0, height: 0, ledge: { width: z.width, height: z.height }, drillPoints: window.WandExport && WandExport.hangs && WandExport.hangs(z, s) ? [] : WandLedge.screws(z) }))
.filter(f => f.drillPoints.length);
WandLedge.SCREWS = _wlHome ? 'Die Löcher der Bilderleiste sind nicht geprüft. Prüf dort jede Stelle mit einem Ortungsgerät. Trag die Löcher bei der Bilderleiste ein, dann prüft die App sie mit.'
: 'Die Löcher der Bilderleiste sind nicht geprüft, die App kennt ihre Lage nicht: dort jede Stelle mit dem Ortungsgerät prüfen. Trag sie bei der Leiste ein, dann prüft die App sie mit.';
WandLedge.notes = function (model, len) {
const W = model.wall.widthMm, H = model.wall.heightMm;
return (model.ledges || []).map(l => l.noDrill ? `„${l.label}“ noch nicht montieren: zuerst in der App verschieben, dann neu drucken.` : (l.drillPoints || []).length
? `Zuerst „${l.label}“ montieren: Oberkante ${len(H - l.yMm)} über dem Boden, linkes Ende ${len(l.xMm)} von links. ${l.drillPoints.length === 1 ? 'Ihr Loch steht in der Tabelle (L).' : `Ihre ${l.drillPoints.length} Löcher stehen in der Tabelle (L).`}`
: `Zuerst „${l.label}“ montieren: Oberkante ${len(H - l.yMm)} über dem Boden, linkes Ende ${len(l.xMm)} von links, rechtes Ende ${len(W - l.xMm - l.widthMm)} von rechts. `
+ (_wlHome ? 'Setz die Löcher, wie die Bilderleiste sie braucht. Prüf vorher jede Stelle mit einem Ortungsgerät.' : 'Löcher nach der Anleitung der Leiste, auch dort vorher mit dem Ortungsgerät prüfen.') + (l.elsewhere ? ` ${WandExport.ELSEWHERE}.` : ''));      // with screws its rows say it (riskNotes)
};
