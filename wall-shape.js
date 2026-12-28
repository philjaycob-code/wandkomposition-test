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
WandShape.reach = function (f, wall = state.wall, inside = false) {
const s = WandShape.slope(wall);
if (!s) return null;
const W = wall.width, runs = _wsRuns(wall, s), rx = f.width / 2, ry = (f.height || 0) / 2, cx = f.x + rx, round = f.shape === 'circle' || f.shape === 'oval';
let best = null;
for (const [run, dir] of [[runs.left, -1], [runs.right, 1]]) {
if (!run) continue;
const m = s.drop / run, from = dir < 0 ? run : runs.end - run, line = x => dir * ((dir > 0 && runs.end < W ? Math.min(x, runs.end) : x) - from) * m;      // past the end of the narrower wall it stays as low as there
const lo = Math.max(f.x, 0, inside && dir > 0 ? from : 0), hi = Math.min(f.x + f.width, W, inside && dir < 0 ? from : W);
if (lo > hi) continue;
let x = Math.max(lo, Math.min(hi, round && rx && ry ? cx + dir * m * rx * rx / Math.hypot(m * rx, ry) : dir < 0 ? f.x : f.x + f.width));
if (dir > 0 && round && runs.end < W && x > runs.end) x = Math.max(lo, Math.min(x, Math.max(runs.end, cx)));      // there its top meets the low ceiling first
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
return on ? { cm: r.cm, corner: r.x > f.x + f.width / 2 ? 'oben rechts' : 'oben links' } : { cm: 0, corner: null };
};
WandShape.overText = (f, o) => `${f.shape === 'circle' || f.shape === 'oval' ? 'Der Rand' : 'Die Ecke'} ${o.corner} ragt ${WandUnits.screenLength(Math.ceil(o.cm - 1e-6))} hinaus.`;
WandShape.misfit = function (box, wall, holes = []) {
if (!WandShape.slope(wall)) return null;
const { cm } = WandShape.over(box, wall);
return cm ? { cm } : holes.some(h => _wsAbove(wall, h.x, h.y)) ? { hole: true } : null;
};
WandShape.misfitText = (m, who, ledge = false) => (m.hole ? `Ein Loch für ${who} liegt über der Schräge. Dort ist keine Wand. Verschieb ${ledge ? 'die Leiste' : 'das Bild'}.`
: `${who} ragt ${WandUnits.screenLength(Math.ceil(m.cm - 1e-6))} über die Schräge hinaus. Schieb ${ledge ? 'sie' : 'es'} unter die Schräge.`);
WandShape.insteadOfHoles = function (item, holes) {
if (WandExport.hangs(item, state)) return '';
const ledge = !!window.WandLedge && WandLedge.is(item), up = ledge ? 0 : WandMounting.hookCm(state), who = () => (ledge ? `„${item.label}“` : WandChecks.called(item.name)), W = WandMounting.asMeasured(state).wall;
const at = holes.map(h => ({ x: h.x, y: h.y - up })), m = WandShape.misfit(item, W, at);
return m ? WandShape.misfitText(m, who(), ledge)
: at.some((h, i) => h.x < -0.005 || h.x > W.width + 0.005 || h.y < -0.005 || holes[i].y > W.height + 0.005) ? `Ein Loch für ${who()} liegt ausserhalb der Wand${W.width < state.wall.width && at.some(h => h.x > W.width + 0.005 && h.x <= state.wall.width + 0.005) ? `, sie ist nur ${WandUnits.formatLength(W.width)} breit` : ''}. Verschieb ${ledge ? 'die Leiste' : 'das Bild'}.` : '';
};
WandShape.noHoles = function (item) {
const holes = window.WandLedge && WandLedge.is(item) ? WandLedge.screws(item) : getFrameDrillMounts(item).map(m => ({ x: item.x + m.x, y: item.y + m.y }));
return holes.length ? WandShape.insteadOfHoles(item, holes) : '';
};
WandShape.between = function (y, width, wall = state.wall) {
const s = WandShape.slope(wall), W = wall.width;
if (!s || y >= s.drop) return [0, W - width];
const far = s.run * (1 - y / s.drop);
return [s.side === 'left' || s.gable ? far : 0, (s.side === 'right' || s.gable ? W - far : W) - width];
};
WandShape.needY = (f, wall = state.wall) => {
const r = WandShape.reach(f, wall);
return r ? Math.max(0, f.y + r.cm + WandShape.slope(wall).gap) : 0;
};
WandShape.under = function (f, wall = state.wall) {
const y0 = f.y, need = Math.ceil(WandShape.needY(f, wall) * 10) / 10;
if (f.y < need) f.y = Math.min(wall.height - f.height, need);
return f.y - y0;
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
