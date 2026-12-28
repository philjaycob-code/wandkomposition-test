window.WandShape = window.WandShape || {};
WandShape.GAP_CM = 8;               // the gap a picture keeps under the slope
WandShape.SNAP_CM = 6;              // nearer than gap + this, a dragged picture snaps to the gap
WandShape.MIN_LOW_CM = 40;          // the low end of a slope at least this high
WandShape.sanitize = function (s, wall) {
if (!s || typeof s !== 'object') return null;
const n = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
const W = wall && wall.width || 400, H = wall && wall.height || 250;
return { side: s.side === 'left' ? 'left' : 'right', startCm: n(s.startCm, 0, 10000, Math.round(W / 2)),
lowCm: n(s.lowCm, WandShape.MIN_LOW_CM, 10000, Math.round(H / 2)), gable: !!s.gable, gapCm: n(s.gapCm, 0, 40, WandShape.GAP_CM) };
};
WandShape.slope = function (wall) {
const s = wall && wall.slope;
if (!s) return null;
const W = wall.width, H = wall.height, low = Math.max(WandShape.MIN_LOW_CM, Math.min(H - 1, s.lowCm)), drop = H - low;
const run = Math.max(1, Math.min(s.gable ? W / 2 : W, W - Math.max(0, Math.min(W - 10, s.startCm))));
return { side: s.side === 'left' ? 'left' : 'right', gable: !!s.gable, run, drop, low, gap: Number.isFinite(s.gapCm) ? s.gapCm : WandShape.GAP_CM,
angle: Math.atan2(drop, run) * 180 / Math.PI };
};
function _wsRuns(wall, s) {
const left = s.side === 'left' || s.gable, right = s.side === 'right' || s.gable, W = wall.width, P = wall.plannedWidth ?? W;
if (P === W) return { left: left ? s.run : 0, right: right ? s.run : 0, end: W };
const run = width => WandShape.slope({ ...wall, width, plannedWidth: undefined }).run;
return { left: left ? run(Math.max(W, P)) : 0, right: right ? run(Math.min(W, P)) : 0, end: Math.min(W, P) };
}
WandShape.runs = wall => { const s = WandShape.slope(wall); return s && _wsRuns(wall, s); };
WandShape.ceilingY = function (wall, x) {
const s = WandShape.slope(wall);
if (!s) return 0;
const r = _wsRuns(wall, s);
let y = 0;
if (r.right && x > r.end - r.right) y = Math.max(y, Math.min(1, (x - (r.end - r.right)) / r.right) * s.drop);
if (r.left && x < r.left) y = Math.max(y, Math.min(1, (r.left - x) / r.left) * s.drop);
return y;
};
WandShape.ceilingUnsure = (wall, x) => wall.plannedWidth != null && wall.plannedWidth !== wall.width && !!wall.slope
&& Math.abs(WandShape.ceilingY({ ...wall, plannedWidth: undefined }, x) - WandShape.ceilingY({ ...wall, width: wall.plannedWidth, plannedWidth: undefined }, x)) > 0.05;
WandShape.outline = function (wall) {
const W = wall.width, H = wall.height, s = WandShape.slope(wall);
if (!s) return [[0, 0], [W, 0], [W, H], [0, H]];
const r = _wsRuns(wall, s), from = r.end - r.right, end = [[r.end, s.drop], ...(r.end < W ? [[W, s.drop]] : [])];
if (r.left && r.right && r.left > from + 1e-9) {                      // the lower halves of two gables: they meet below the top
const x = (1 + from / r.right) / (1 / r.right + 1 / r.left);
return [[0, s.drop], [x, (1 - x / r.left) * s.drop], ...end, [W, H], [0, H]];
}
return [...(r.left ? [[0, s.drop], [r.left, 0]] : [[0, 0]]), ...(r.right ? [[from, 0], ...end] : [[W, 0]]), [W, H], [0, H]];
};
const _wsRound = f => f.shape === 'circle' || f.shape === 'oval';
const _wsFalls = (wall, s) => { const r = _wsRuns(wall, s); return [[r.left, -1], [r.right, 1]].filter(([run]) => run).map(([run, dir]) => ({ dir, m: s.drop / run, from: dir < 0 ? run : r.end - run, end: r.end })); };
const _wsTouch = (f, dir, m) => { const rx = f.width / 2, ry = (f.height || 0) / 2; return _wsRound(f) && rx && ry ? rx + dir * m * rx * rx / Math.hypot(m * rx, ry) : dir < 0 ? 0 : f.width; };
WandShape.reach = function (f, wall = state.wall, inside = false) {
const s = WandShape.slope(wall);
if (!s) return null;
const W = wall.width, rx = f.width / 2, ry = (f.height || 0) / 2, cx = f.x + rx, round = _wsRound(f);
let best = null;
for (const { dir, m, from, end } of _wsFalls(wall, s)) {
const short = dir > 0 && end < W, line = x => dir * ((short ? Math.min(x, end) : x) - from) * m;      // past the end of the narrower wall it stays as low as there
const lo = Math.max(f.x, 0, inside && dir > 0 ? from : 0), hi = Math.min(f.x + f.width, W, inside && dir < 0 ? from : W);
if (lo > hi) continue;
let x = Math.max(lo, Math.min(hi, f.x + _wsTouch(f, dir, m)));
if (short && round && x > end) x = Math.max(lo, Math.min(x, Math.max(end, cx)));      // there its top meets the low ceiling first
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
WandShape.misfitText = (m, who, ledge = false) => (m.hole ? `Ein Loch für ${who} liegt über der Schräge. Dort ist keine Wand.${WandShape.widthWhy(m)} Verschieb ${ledge ? 'die Leiste' : 'das Bild'}.`
: `${who} ragt ${WandUnits.screenLength(Math.ceil(m.cm - 1e-6))} über die Schräge hinaus.${WandShape.widthWhy(m)} Schieb ${ledge ? 'sie' : 'es'} unter die Schräge.`);
WandShape.onWall = (x, y, wall) => x > 0.05 && x < wall.width - 0.05 && y > 0.05 && y < wall.height - 0.05;
WandShape.insteadOfHoles = function (item, holes) {
if (WandExport.hangs(item, state)) return '';
const ledge = !!window.WandLedge && WandLedge.is(item), up = ledge ? 0 : WandMounting.hookCm(state), who = () => (ledge ? `„${item.label}“` : WandChecks.called(item.name)), W = WandMounting.asMeasured(state).wall;
const at = holes.map(h => ({ x: h.x, y: h.y - up })), m = WandShape.misfit(item, W, at);
return m ? WandShape.misfitText(m, who(), ledge)
: at.some((h, i) => !WandShape.onWall(h.x, h.y, W) || holes[i].y > W.height + 0.005) ? `Ein Loch für ${who()} liegt ausserhalb der Wand${W.width < state.wall.width && at.some(h => !WandShape.onWall(h.x, h.y, W) && WandShape.onWall(h.x, h.y, state.wall)) ? `, sie ist nur ${WandUnits.formatLength(W.width)} breit` : ''}. Verschieb ${ledge ? 'die Leiste' : 'das Bild'}.` : '';
};
WandShape.noHoles = function (item) {
const holes = window.WandLedge && WandLedge.is(item) ? WandLedge.screws(item) : getFrameDrillMounts(item).map(m => ({ x: item.x + m.x, y: item.y + m.y }));
return holes.length ? WandShape.insteadOfHoles(item, holes) : '';
};
WandShape.between = function (y, f, gap = 0, wall = state.wall) {
const s = WandShape.slope(wall), W = wall.width, rx = f.width / 2, ry = (f.height || 0) / 2;
let lo = 0, hi = W - f.width;
for (const { dir, m, from, end } of s ? _wsFalls(wall, s) : []) {
if (dir > 0 && end < W && y - gap >= s.drop) continue;                 // past the end of the narrower wall the ceiling stays as low as there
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
function _wsOnBoth(look) {
const wall = state.wall;
state.wall = _wsBoth();
try { return look(); } finally { state.wall = wall; }
}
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
return () => { const n = was.filter(([f, x, y]) => state.frames.includes(f) && Math.hypot(f.x - x, f.y - y) > 0.05).map(([f]) => WandChecks.called(f.name)); return !n.length ? '' : n.length === 1 ? `${n[0]} hängt schon und ist im Plan mitgegangen.` : `${n.slice(0, -1).join(', ')} und ${n.at(-1)} hängen schon und sind im Plan mitgegangen.`; };
}
WandShape.tuck = function (f) {
const who = WandChecks.called(f.name), x = f.x, y = f.y, W = _wsBoth(), tol = 0.05, above = q => WandShape.over(q, WandMounting.asMeasured(state).wall).cm;
if (f.locked) { showRuleToast(`${who} ist gesperrt. Entsperre das Bild zuerst.`); return; }
if (WandExport.hangs(f, state)) { showRuleToast(`${who} hängt schon. Das Bild bleibt, wo es ist.`); return; }
const ledge = _standsOn(f), stairs = !!f.staircaseLineLocked && isStaircaseWall();
if (ledge && above(ledge) && !WandExport.hangs(ledge, state)) { showRuleToast(`„${ledge.label}“ ragt selbst über die Schräge. Schieb zuerst die Leiste darunter, das Bild kommt mit.`); return; }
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
const near = gap => { const p = _nearestFree([f], '', true, Infinity, gap); return p && { x: x + p.dx, y: y + p.dy }; };
const ways = [{ x: Math.max(0, Math.min(x, W.width - f.width)), y: Math.ceil(WandShape.needY(f) * 10) / 10 }, near(null), near(0), WandShape.nearest(f, 0, { ok: clear })].filter(p => p && _whole({ ...f, ...p }, true) && clear(p));
to = ways.find(p => free(p, rest)) || ways[0] || null;                // where every place lies on another picture, straight down
}
return to;
};
const to = _wsOnBoth(look);
if (!to) { showRuleToast(`${who} hat ${stairs ? 'an der Sicherheitslinie ' : ''}unter der Schräge keinen ${WandShape.nearest(f, 0, { wall: W }) ? 'freien ' : ''}Platz.`); return; }
const gone = _wsHungGone();
Object.assign(f, to);
applyAndCommit([f.id]); saveToHistory(); refreshUI();
const there = !above(f), dx = f.x - x, aside = `weiter ${dx < 0 ? 'links' : 'rechts'}`, said = [], stands = !!ledge && WandLedge.under(f, state) === ledge;
if (stands) { if (there && Math.abs(dx) > tol) said.push(`${who} steht jetzt ${aside} auf „${ledge.label}“.`); }
else if (ledge && Math.hypot(dx, f.y - y) > tol) said.push(`Auf „${ledge.label}“ hat ${who} unter der Schräge keinen freien Platz. Das Bild steht nicht mehr darauf.`);
else if (there && Math.abs(dx) > tol) said.push(`${who} hängt jetzt ${aside}, dort ist unter der Schräge Platz.`);
if (!there && !applyAndCommit.said) said.push(_inTheWay(f, stands ? 'h' : ''));      // on a ledge it went sideways: what it stands on is not in its way
said.push(gone());
if (said.some(Boolean)) _sayWith(said.filter(Boolean).join(' '));
};
WandShape.tuckLedge = function (z) {
if (WandExport.hangs(z, state)) return () => '';
const gone = _wsHungGone();
const both = _wsBoth(), by = q => WandShape.needY(q, both) - q.y, y = z.y, on = WandLedge.standing(z, state.frames).filter(f => !f.locked), own = by(z), all = Math.max(own, ...on.map(by)), room = state.wall.height - z.height - y;
const tol = 0.05, zones = WandZones.list(state).filter(q => q !== z), solid = zones.filter(q => WandZones.kindOf(q).blocks === 'frame'), rest = state.frames.filter(f => !on.includes(f));
const under = () => {
const pins = WandLedge.asFrames(state, q => q === z), holes = WandZones.findIssues({ zones, frames: pins }).drillHits.map(h => h.zoneId), pin = (p, q) => p.x > q.x && p.x < q.x + q.width && p.y > q.y && p.y < q.y + q.height;
const over = (w, r) => _overlapDepth(w, r) > tol, list = (key, w, all, is) => all.filter(is).map(q => ({ key, w, q }));
return [...list('body', z, [...solid, ...rest], q => over(z, q)), ...list('hole', z, zones, q => holes.includes(q.id) || (solid.includes(q) && q.kind !== 'furniture' && pins.some(f => f.drillPoints.some(p => pin(p, q))))),
...on.flatMap(f => [...list('margin', f, solid, q => over(f, WandZones.expanded(q))), ...list('on', f, solid, q => over(f, q))])];
};
const was = under(), since = () => under().filter(n => !was.some(o => o.key === n.key && o.w === n.w && o.q === n.q));
const down = cm => { z.y = y + cm; for (const f of on) f.y = z.y - f.height; }, back = on.map(f => f.y);
down(Math.max(0, Math.ceil(all * 10) / 10));
const no = all > room || since().length > 0;
down(0); on.forEach((f, i) => { f.y = back[i]; });
if (no) WandShape.under(z, both); else z.y += Math.max(0, Math.ceil(all * 10) / 10);
return () => {
const now = since(), who = [...new Set(now.map(({ w }) => (w === z ? `„${z.label}“` : WandChecks.called(w.name))))], what = [...new Set(now.map(({ q }) => WandChecks.called(q.label || q.name)))];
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
if (window.WandRoomPage && WandRoomPage.locked()) { WandRoomPage.no(); return false; }
if (!state.wall.slope) return false;
WandShape.set(null);
if (window.WandImagePool) WandImagePool.showUndoToast('Die Decke ist wieder gerade.', () => undo(), 7000);
return true;
};
WandShape.straight = function () {
if (window.WandRoomPage && WandRoomPage.locked()) { WandRoomPage.no(); return; }      // "Dein Raum" is locked: whoever asks (room-page.js)
const n = WandShape.niches(state.wall).length, had = !!state.wall.slope;
if (!n && !had) return;
WandZones.underNewCeiling(state.wall, () => { state.wall.slope = null; });
state.wall.zones = (state.wall.zones || []).filter(z => z.kind !== 'niche');
saveToHistory();
refreshUI();
if (window.WandImagePool) WandImagePool.showUndoToast(n ? (had ? 'Die Wand ist wieder gerade, ohne Nische.' : 'Die Nische ist weg.') : 'Die Wand ist wieder gerade.', () => undo(), 7000);
};
WandShape.set = function (s) {
const wall = state.wall, was = wall.slope || {}, to = s ? WandShape.sanitize(s, wall) : null;
if (to && to.startCm !== was.startCm) to.startCm = Math.min(to.startCm, Math.max(0, wall.width - 10));
if (to && to.lowCm !== was.lowCm) to.lowCm = Math.min(to.lowCm, Math.max(WandShape.MIN_LOW_CM, wall.height - 1));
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
if (window.WandRoomPage && WandRoomPage.locked()) { WandRoomPage.no(); return; }      // "Dein Raum" is locked: whoever asks (room-page.js)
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
