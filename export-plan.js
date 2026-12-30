window.WandExport = window.WandExport || {};
WandExport.SHEET = { w: 595.28, h: 841.89, m: 42, quiet: '#5b5d68', line: '#d9dbe2', pale: '#f1f2f6', alarm: '#c22a12',
ink: WandBrand.colors.ink, red: WandBrand.colors.red, yellow: WandBrand.colors.yellow, blue: WandBrand.colors.blue };
WandExport.sheetSign = async function (kit, page, x, y, s) {
await kit.picture(page, WandBrand.mark, x, y, s, s);
const h = s * 0.5;
if (WandBrand.word) await kit.picture(page, WandBrand.word, x + s * 1.35, y + (s - h) / 2, h * WandExport.WORD, h, { dpi: 600 });
else kit.text(page, WandBrand.name, x + s * 1.35, y + s * 0.73, { size: s * 0.7, font: 'bold', track: -0.045 });
};
WandExport.WORD = 588.12 / 102;      // the wordmark's width to its height
WandExport.sheetPage = async function (doc, kit, title) {
const S = WandExport.SHEET, page = doc.addPage([S.w, S.h]);
await WandExport.sheetSign(kit, page, S.m, 30, 22);
const name = (window.state && state.project && state.project.currentProjectName) || '';
kit.text(page, kit.fit([name === 'Unbenanntes Projekt' || !WandExport.writable(name) ? '' : name, new Date().toLocaleDateString('de-CH')].filter(Boolean).join('  ·  '), 260, { size: 9 }), S.w - S.m, 45, { size: 9, color: S.quiet, align: 'right' });
if (title) WandExport.sheetTitle(kit, page, title, 96, 30);
return page;
};
WandExport.sheetTitle = function (kit, page, title, y, size) {
let x = WandExport.SHEET.m;
for (const part of title.split(/(\*[^*]+\*)/).filter(Boolean)) {
const it = part[0] === '*', o = { size: it ? size * 1.06 : size, font: it ? 'serif' : 'text', track: it ? -0.01 : -0.05 };
x += kit.text(page, it ? part.slice(1, -1) : part, x, y, o);
}
};
WandExport.sheetFooters = function (kit, pages, model, units, total = pages.length) {
const S = WandExport.SHEET, wall = WandExport.sides(model).foot, width = WandExport.widthText(model, units);          // which wall of a room this sheet is for; which width its figures from the right have
pages.forEach((p, i) => {
if (wall) kit.text(p, kit.fit(wall, 250, { size: 7.5, font: 'bold' }), S.w / 2 + 40, S.h - 24, { size: 7.5, font: 'bold', align: 'center' });
if (width) kit.text(p, kit.fit(width, S.w - 2 * S.m, { size: 8.5, font: 'bold' }), S.m, S.h - 36, { size: 8.5, font: 'bold', color: S.alarm });
kit.text(p, 'Alle Angaben ohne Gewähr. Vor dem Bohren nachmessen.', S.m, S.h - 24, { size: 7.5, color: S.quiet });
kit.text(p, `${i + 1} / ${total}`, S.w - S.m, S.h - 24, { size: 7.5, color: S.quiet, align: 'right' });
});
};
WandExport.sheetTable = async function (kit, at, more, cols, rows, { size = 9.5, rowH = 17, tall = null, over = null } = {}) {        // tall(row): how much higher this one is
const S = WandExport.SHEET, cw = S.w - 2 * S.m, end = S.h - 44;
const head = () => {
for (const c of cols) kit.text(at.page, c.label, S.m + c.x, at.y, { size: 8, color: S.quiet, align: c.right ? 'right' : 'left' });
at.y += 6; kit.box(at.page, S.m, at.y, cw, 0.9, S.ink);
};
head();
for (const r of rows) {
const h = rowH + (tall ? tall(r) : 0);
if (at.y + h > end) { await more(); at.y += 6; head(); }
for (const c of cols) {
const v = c.get(r), t = v && typeof v === 'object' ? v : { text: v }, o = { size: t.size || size, font: t.font || (c.bold ? 'bold' : 'text') };
kit.text(at.page, kit.fit(t.text, c.w || 400, o), S.m + c.x, at.y + 11.8, { ...o, color: t.color, align: c.right ? 'right' : 'left' });
}
if (over) over(r, at.page, at.y);                                    // something else than text in this row
at.y += h; kit.box(at.page, S.m, at.y, cw, 0.5, S.line);
}
};
WandExport.sheetSteps = function (kit, page, y, steps) {
const S = WandExport.SHEET;
steps.forEach((step, i) => {
const [t, second] = [].concat(step);
kit.box(page, S.m, y - 12, 17, 17, S.ink, 8.5); kit.text(page, i + 1, S.m + 8.5, y + 0.2, { size: 9.5, font: 'bold', color: '#ffffff', align: 'center' });
for (const l of kit.wrap(t, S.w - 2 * S.m - 28, { size: 10.5 })) { kit.text(page, l, S.m + 26, y, { size: 10.5 }); y += 14; }
for (const l of second ? kit.wrap(second, S.w - 2 * S.m - 28, { size: 9 }) : []) { kit.text(page, l, S.m + 26, y - 1, { size: 9, color: S.quiet }); y += 12; }
y += 9;
});
return y;
};
WandExport.drawFramed = async function (kit, page, f, x, y, k, src) {
src = src || window.state;
const live = src.frames.find(q => q.id === f.id) || {}, type = (live.frameTypeId && (src.frameTypes || []).find(t => t.id === live.frameTypeId)) || null;
const round = f.shape === 'circle' || f.shape === 'oval', w = f.widthMm * k, h = f.heightMm * k;
const bare = WandKind.bare(live), bar = bare ? 0.6 : Math.min(((type && type.profileCm) || 2) * 10 * k, w / 4, h / 4), wood = (window.WandCard && WandCard.moulding(live)) || '#2b2b2e';
const shape = (d, dx, dy, fill, extra = '') => kit.svg(page, round ? `<ellipse cx="${x + w / 2 + dx}" cy="${y + h / 2 + dy}" rx="${w / 2 - d}" ry="${h / 2 - d}" fill="${fill}" ${extra}/>` : `<rect x="${x + d + dx}" y="${y + d + dy}" width="${w - 2 * d}" height="${h - 2 * d}" fill="${fill}" ${extra}/>`);
shape(0, 0.8, 1.4, '#000000', 'opacity="0.16"'); shape(0, 0, 0, wood); shape(bar, 0, 0, '#ffffff');
const url = typeof getFrameImageUrl === 'function' ? getFrameImageUrl(live) : null;
const mat = window.WandCard && !round ? WandCard.board(live) : null, in_ = mat ? Math.min(mat.inset * 10 * k, w / 2 - 2, h / 2 - 2) : bar, edge = mat ? Math.min(mat.bar * 10 * k, in_) : bar;
if (mat) { shape(0, 0, 0, wood); shape(edge, 0, 0, mat.colour); shape(in_, 0, 0, '#ffffff'); }
if (url) return kit.picture(page, url, x + in_, y + in_, w - 2 * in_, h - 2 * in_, { round, crop: WandCrop.clean(live.crop) });
kit.text(page, kit.fit(f.name, w - 2 * in_ - 4, { size: 7 }), x + w / 2, y + h / 2 + 2.5, { size: 7, color: WandExport.SHEET.quiet, align: 'center' });
return false;
};
WandExport.drawTarget = function (kit, page, x, y, r, arm, color = WandExport.SHEET.alarm) {
kit.svg(page, `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" stroke="${color}" stroke-width="1.4"/><path d="M${x - arm} ${y}L${x - 1.6} ${y}M${x + 1.6} ${y}L${x + arm} ${y}M${x} ${y - arm}L${x} ${y - 1.6}M${x} ${y + 1.6}L${x} ${y + arm}" fill="none" stroke="${color}" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="0.5" fill="${color}"/>`);
};
WandExport.noDrillSize = (kit, size, nr) => ({ w: kit.width(WandExport.noDrillText({ noDrill: true, nr }), { size, font: 'bold' }) + size * 1.1, h: size * 1.5 });
WandExport.drawNoDrill = function (kit, page, x, y, size = 8, nr) {
const { w, h } = WandExport.noDrillSize(kit, size, nr);
kit.box(page, x, y, w, h, WandExport.SHEET.ink, h * 0.25);
kit.text(page, WandExport.noDrillText({ noDrill: true, nr }), x + size * 0.55, y + h / 2 + size * 0.35, { size, font: 'bold', color: '#ffffff' });
};
WandExport.drawNoDrillRing = function (kit, page, points, half = 6) {
WandExport.drawNoDrillBoxes(kit, page, [WandExport.ringBox(points, half)]);
};
WandExport.ringBox = (points, half) => { const xs = points.map(p => p[0]), ys = points.map(p => p[1]); return [Math.min(...xs) - half, Math.min(...ys) - half, Math.max(...xs) + half, Math.max(...ys) + half]; };
WandExport.drawNoDrillBoxes = (kit, page, boxes, fine = []) => { for (const b of WandExport.joinBoxes(boxes, fine)) kit.box(page, b[0], b[1], b[2] - b[0], b[3] - b[1], 'none', 0, `stroke="${WandExport.SHEET.ink}" stroke-width="1.5"`); };
const _epDist = (r, x, y) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3]));
const _epCuts = (x0, y0, x1, y1, b) => {
let a = 0, z = 1;
for (const [p, d, lo, hi] of [[x0, x1 - x0, b[0], b[2]], [y0, y1 - y0, b[1], b[3]]]) {
if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
const t = [(lo - p) / d, (hi - p) / d].sort((q, r) => q - r); a = Math.max(a, t[0]); z = Math.min(z, t[1]);
}
return z - a > 1e-6;
};
const _epJoin = (r, x, y, half, ring) => {
const px = Math.max(r[0], Math.min(r[2], x)), py = Math.max(r[1], Math.min(r[3], y)), far = Math.hypot(px - x, py - y) || 1;
return half ? [px, py, Math.max(x - half, Math.min(x + half, px)), Math.max(y - half, Math.min(y + half, py))] : [px, py, x + (px - x) / far * ring, y + (py - y) / far * ring];
};
WandExport.noDrillSpot = function (x, y, w, h, arm, side, busy, area, { others = [], first = [], soft = [], half = 0, ring = arm * 0.375 } = {}) {
busy = [...busy, [x - arm, y - arm, x + arm, y + arm]];
const lefts = [], tops = [];
for (let i = 0; i <= 16; i++) lefts.push(x - arm - 5 - w + i / 16 * (2 * arm + 10 + w));      // outside what drawHoles keeps free around a locked cross (arm + 3, and 1.5 of air)
lefts.push(x - w / 2);
for (const [i, l] of lefts.entries()) lefts[i] = Math.max(area[0], Math.min(area[2] - w, l));      // a cross at or beside the edge of the sheet
for (let k = 0; k <= 55; k++) tops.push(y + 2 + k * 4, y - h - 2 - k * 4);
const near = (r, all) => all.reduce((d, q) => Math.min(d, _epDist(r, q[0], q[1])), Infinity), fine = others.filter(q => q[2]);
const crossed = busy.filter(b => !b.thin && !(b[0] < x && b[2] > x && b[1] < y && b[3] > y));
const cost = r => {
if (r[0] < area[0] - 0.01 || r[1] < area[1] - 0.01 || r[2] > area[2] + 0.01 || r[3] > area[3] + 0.01) return Infinity;
const own = _epDist(r, x, y), l = _epJoin(r, x, y, half, ring), mid = (r[0] + r[2]) / 2 - x;
let c = own + (Math.abs(mid) < arm ? 6 : mid * side < 0 ? 4 : 0) + (r[1] >= y + arm || r[3] <= y - arm ? 4 : 0) + 4 * Math.max(0, 14 - (near(r, fine) - own));
const over = busy.reduce((n, b) => n + Math.max(0, Math.min(r[2], b[2]) + 1.5 - Math.max(r[0], b[0])) * Math.max(0, Math.min(r[3], b[3]) + 1.5 - Math.max(r[1], b[1])), 0);
if (over) c += 1e6 + over * 100;
for (const [all, much] of [[others, 5e3], [fine, 5e4]]) { const d = near(r, all) - own; if (d < 0.5) c += much + 50 * (0.5 - d); }
for (const b of soft) if (_epOver(b, r) > 0) c += 150;
for (const q of others) if (q[0] > r[0] && q[0] < r[2]) c += 30;                      // not right above or below another cross
return c + crossed.reduce((n, b) => n + (_epCuts(...l, b) ? 2e4 : 0), 0);
};
for (const r of first) if (cost(r) < 4e3) return r;
let best = null;
for (const top of tops) for (const left of lefts) { const r = [left, top, left + w, top + h], c = cost(r); if (c < Infinity && (!best || c < best.c)) best = { c, r }; }
if (best) return best.r;
const l = Math.max(area[0], Math.min(area[2] - w, side > 0 ? x + arm + 5 : x - arm - 5 - w)), t = Math.max(area[1], Math.min(area[3] - h, y + 2));      // the cross itself lies beside the sheet
return [l, t, l + w, t + h];
};
WandExport.drawHoles = function (kit, page, holes, busy, area, noteSize = 10) {
const { mmToPt } = WandExport, arm = mmToPt(8), ring = mmToPt(3), taken = [...busy], out = new Map();
for (const q of holes) {
const rest = holes.filter(p => p !== q), others = rest.map(p => [p.x, p.y, !p.noDrill]);
const half = q.noDrill ? Math.min(arm + 2, ...others.map(p => Math.max(Math.abs(p[0] - q.x), Math.abs(p[1] - q.y)) - arm - 1.5)) : 0;
out.set(q, { x: q.x, y: q.y, others, half: half >= ring + 3.5 ? half : 0, note: null, nr: null, labels: [], drawn: [], named: [] });
const r = arm + (q.noDrill ? 3 : 0); taken.push([q.x - r, q.y - r, q.x + r, q.y + r]);
}
const unclear = (r, q) => q.no && holes.some(p => p.no !== q.no && _epDist(r, p.x, p.y) < _epDist(r, q.x, q.y) + 2);
const usual = q => q.labels.flatMap(l => l.first.map(([a, b]) => [a, b, a + l.w, b + l.h]));
const place = (q, w, h, more) => WandExport.noDrillSpot(q.x, q.y, w, h, arm, q.side, taken, area, { others: out.get(q).others, ring, ...more });
const note = (q, nr, soft) => { const z = WandExport.noDrillSize(kit, noteSize, nr); return { nr, r: place(q, z.w, z.h, { half: out.get(q).half, soft }) }; };
const noted = holes.filter(q => q.noDrill), soft = holes.flatMap(usual), put = (q, n) => { Object.assign(out.get(q), { note: n.r, nr: n.nr }); taken.push(n.r); };
for (const q of noted) { let n = note(q, q.pile && q.no ? q.no : null, soft); if (!n.nr && unclear(n.r, q)) n = note(q, q.no, soft); put(q, n); }
for (const q of [...noted, ...holes.filter(p => !p.noDrill)]) {
const o = out.get(q);
for (let l of q.labels) {
const find = v => place(q, v.w, v.h, { first: v.first.map(([a, b]) => [a, b, a + v.w, b + v.h]) });
let r = find(l), named = false;
if (l.named && unclear(r, q)) { l = l.named(q.no); r = find(l); named = true; }
o.labels.push(r); o.drawn.push(l); o.named.push(named); taken.push(r);
}
}
for (const q of noted) {
const o = out.get(q), gap = (r, l) => Math.hypot(Math.max(l[0] - r[2], r[0] - l[2], 0), Math.max(l[1] - r[3], r[1] - l[3], 0)), to = all => Math.min(Infinity, ...all.flatMap(p => out.get(p).labels).map(l => gap(o.note, l)));
if (o.nr || !q.no || to(holes.filter(p => p.no !== q.no)) > Math.min(12, to(holes.filter(p => p.no === q.no)))) continue;
taken.splice(taken.indexOf(o.note), 1);
const n = note(q, q.no, []), free = !taken.some(t => _epOver(t, n.r) > 0.3) && !unclear(n.r, q);
put(q, free ? n : { r: o.note, nr: null });
}
const line = (r, q, half, color, width) => { const [a, b, c, d] = _epJoin(r, q.x, q.y, half, ring); if (Math.hypot(a - c, b - d) > 0.4) kit.svg(page, `<path d="M${a} ${b}L${c} ${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`); };
for (const q of holes) out.get(q).drawn.forEach((l, i) => {
const r = out.get(q).labels[i];
if (_epDist(r, q.x, q.y) > arm + 12 || holes.some(p => p !== q && _epDist(r, p.x, p.y) < _epDist(r, q.x, q.y) + 6)) line(r, q, 0, l.color, 0.6);      // away from its cross, or the next is hardly farther: a thin line leads back
l.draw(r[0], r[1], (r[0] + r[2]) / 2 < q.x);
});
for (const q of holes) { const o = out.get(q); if (q.noDrill) line(o.note, q, o.half, WandExport.SHEET.ink, 1.5); }
for (const q of holes) WandExport.drawTarget(kit, page, q.x, q.y, ring, arm);
for (const q of holes) { const o = out.get(q); if (o.half) WandExport.drawNoDrillRing(kit, page, [[q.x, q.y]], o.half); if (q.noDrill) WandExport.drawNoDrill(kit, page, o.note[0], o.note[1], noteSize, o.nr); }
return holes.map(q => out.get(q));
};
WandExport.holeLabel = function (kit, page, lines, lead, [x, y, align], ground = false) {
const w = Math.max(...lines.map(l => kit.width(l.t, l))), up = lines[0].size * 0.8, h = up + (lines.length - 1) * lead + lines[lines.length - 1].size * 0.28;
const named = /^Nr\. /.test(lines[0].t) ? null : no => WandExport.holeLabel(kit, page, [{ ...lines[0], t: `Nr. ${no}`, font: 'bold' }, ...lines], lead, [x, y, align], ground);
return { w, h, color: lines[0].color, named, first: [[align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y - up]], draw: (a, b, right) => lines.forEach((l, i) => {
const lx = align === 'center' ? a + w / 2 : right ? a + w : a, ly = b + up + i * lead, lw = kit.width(l.t, l), al = align === 'center' ? 'center' : right ? 'right' : 'left';
if (ground) kit.box(page, (align === 'center' ? lx - lw / 2 : right ? lx - lw : lx) - 1.5, ly - l.size * 0.85, lw + 3, l.size * 1.2, '#ffffff');
kit.text(page, l.t, lx, ly, { ...l, align: al });
}) };
};
WandExport.elsewhereLines = (q, o) => (q.elsewhere ? WandExport.ELSEWHERE.split(/(?<=,) /).map(t => ({ ...o, t, font: 'bold' })) : []);
WandExport.textBox = function (kit, t, x, y, o) {
const w = kit.width(t, o), left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
return [left, y - o.size * 0.8, left + w, y + o.size * 0.28];
};
WandExport.drawPrintBar = function (kit, page, x, y, units) {
const inch = units === 'imperial', n = inch ? 4 : 10, len = WandExport.mmToPt(inch ? 101.6 : 100), seg = len / n;
for (let i = 0; i < n; i++) kit.box(page, x + i * seg, y, seg, 7, i % 2 ? '#ffffff' : '#0c0c0f');
kit.box(page, x, y, len, 7, 'none', 0, 'stroke="#0c0c0f" stroke-width="0.5"');
kit.text(page, inch ? 'genau 4 Zoll' : 'genau 10 cm', x + len + 10, y + 6.5, { size: 9 });
};
WandExport.drawWallLook = async function (kit, page, model, x, y, w) {
const s = WandExport.sourceOf(model), k = w / model.wall.widthMm, h = model.wall.heightMm * k, floor = 9;
kit.box(page, x, y, w, h, window.Wand3D ? Wand3D.wallColor(s && s.wall ? s : null) : '#f5f3ee');      // the colour of this wall
kit.box(page, x, y + h, w, floor, '#cdb392');
const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
for (const z of WandZones.list(s).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
kit.svg(page, WandFurniture.frontSvg(z, x + z.x * 10 * k, y + z.y * 10 * k, z.width * 10 * k, z.height * 10 * k, WandFurniture.ground() && s && s.wall ? WandHome.wallFill(s) : undefined));
}
for (const f of model.frames) await WandExport.drawFramed(kit, page, f, x + f.xMm * k, y + f.yMm * k, k, s);
return h + floor;
};
WandExport.studsOf = model => (WandExport.fillIn() && window.WandStuds ? WandStuds.list(WandExport.sourceOf(model)) : []);
WandExport.rowFixing = function (r, model) {
const studs = WandExport.studsOf(model);
if (!studs.length || r.gap || r.ledge || r.edgeOnly || r.fromLeftMm == null) return null;
return WandStuds.fixing(WandStuds.at(r.fromLeftMm / 10, studs), WandStuds.of(WandExport.sourceOf(model)));
};
WandExport.inPile = (model, f) => model.frames.some(q => q.id !== f.id && Math.min(q.xMm + q.widthMm, f.xMm + f.widthMm) - Math.max(q.xMm, f.xMm) > 1 && Math.min(q.yMm + q.heightMm, f.yMm + f.heightMm) - Math.max(q.yMm, f.yMm) > 1);
const _epOver = (a, b) => Math.max(0, Math.min(Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])));
const _epNumber = function ({ mid, size, len, a, own, foreign, over, others, pile, taken }) {
const at = (x, y, s) => [x - s * 0.31 * len - 0.8, y - s * 0.37, x + s * 0.31 * len + 0.8, y + s * 0.37], usual = at(...mid, size), far = (r, all) => Math.min(...all.map(p => _epDist(r, p[0], p[1])));
if (!pile && !taken.some(t => _epOver(t, usual) > 0.3)) return { r: usual, size, moved: false };
let best = null;
const most = Math.min(12, Math.max(7, size));
for (const s of [most, most * 0.8, most * 0.65, 5].filter((v, i, l) => v >= 5 && l.indexOf(v) === i)) {
const xs = [mid[0]], ys = [mid[1]], w = s * 0.31 * len + 0.8, h = s * 0.37;
for (let i = 0; i <= 12; i++) { xs.push(a[0] + w + 1 + i / 12 * Math.max(0, a[2] - a[0] - 2 * w - 2)); ys.push(a[1] + h + 1 + i / 12 * Math.max(0, a[3] - a[1] - 2 * h - 2)); }
for (const [x, y] of own) { xs.push(x, x - 5 - w, x + 5 + w, x - 8 - w, x + 8 + w); ys.push(y, y - 5 - h, y + 5 + h, y - 8 - h, y + 8 + h); }
for (const t of taken) if (_epOver(t, [a[0], a[1] - 12, a[2], a[3] + 12]) > 0) ys.push(t[1] - h, t[3] + h);      // right beside what is there
for (const x of xs) for (const y of ys) {
const r = at(x, y, s), d = own.length ? far(r, own) : 0;
let c = d + (most - s) * 4 + taken.reduce((n, t) => n + (_epOver(t, r) > 0.2 ? 5000 + 500 * _epOver(t, r) : 0), 0);
if (own.length && foreign.length && far(r, foreign) < d + 1) c += 2000;
c += 15 * Math.max(0, a[0] - r[0], a[1] - r[1], r[2] - a[2], r[3] - a[3]) + over.reduce((n, o) => n + (_epOver(o, r) > 0.2 ? 40 : 0), 0) + others.reduce((n, o) => n + (_epOver(o, r) > 0.2 ? 6 : 0), 0);
if (others.some(o => !_epOver(o, a) && _epOver(o, r) > 0.2)) c += 3000;                                 // there it would be the number of that picture
if (!best || c < best.c) best = { c, r, size: s, moved: true };
}
}
return best;
};
WandExport.drawWallPlan = function (kit, page, model, x, y, w, maxH, opts = {}) {
const S = WandExport.SHEET, W = model.wall.widthMm, H = model.wall.heightMm, k = Math.min(w / W, maxH / H), pw = W * k, h = H * k;
x += (w - pw) / 2;
const px = mm => x + mm * k, py = mm => y + mm * k, zones = WandZones.list(WandExport.sourceOf(model)), wall = { width: W / 10, height: H / 10 };
kit.box(page, x, y, pw, h, '#ffffff');
for (const l of opts.lanes || []) kit.box(page, px(l.x * 10), py(l.y * 10), l.width * 10 * k, l.height * 10 * k, l.reason === 'flue' ? WandZones.FLUE_COLOR : '#ffc93c', 0, 'opacity="0.28"');
for (const z of zones) {
const a = [px(z.x * 10), py(z.y * 10), z.width * 10 * k, z.height * 10 * k];
if (z.kind === 'niche' && window.WandShape) kit.svg(page, WandShape.nicheSvg(...a));             // a niche (W2)
else if (['furniture', 'window', 'door', 'outlet', 'switch'].includes(z.kind)) {
kit.svg(page, WandFurniture.frontSvg(z, ...a));
if (z.kind !== 'outlet' && z.kind !== 'switch') kit.box(page, ...a, '#ffffff', 0, 'opacity="0.62"');
} else kit.box(page, ...a, '#ff5a36', 0, 'opacity="0.16"');
if (z.kind !== 'outlet' && z.kind !== 'switch') {
const size = `${_ioLen(z.width * 10, opts.units)} × ${_ioLen(z.height * 10, opts.units)}`, o = { size: 7, color: S.quiet, align: 'center' };
if (a[2] > 46 && a[3] > 20 && !opts.focus) { kit.text(page, kit.fit(z.label, a[2] - 6, { size: 7.5, font: 'bold' }), a[0] + a[2] / 2, a[1] + a[3] / 2 - 1, { ...o, size: 7.5, font: 'bold' }); kit.text(page, size, a[0] + a[2] / 2, a[1] + a[3] / 2 + 8, o); }
}
}
const src = (WandExport.sourceOf(model) || {}).wall;
if (window.WandShape && src && WandShape.slope(src)) {
const top = WandShape.outline(src).filter(([, sy]) => sy < src.height), pts = [[0, 0], ...top, [src.width, 0]];
kit.svg(page, `<polygon data-shape="cut" points="${pts.map(([sx, sy]) => `${px(sx * 10)},${py(sy * 10)}`).join(' ')}" fill="#e8eaf0" stroke="none"/>`);
kit.svg(page, `<polyline data-shape="edge" points="${top.map(([sx, sy]) => `${px(sx * 10)},${py(sy * 10)}`).join(' ')}" fill="none" stroke="${S.ink}" stroke-width="1.2"/>`);
}
const stair = window.WandStairs && src ? WandStairs.visible(src) : null;
if (stair) {
const guess = (src.staircase.assumed || []).length > 0, at = ([sx, sy]) => [px(sx * 10), py(sy * 10)], way = (parts, name, look) => (parts.length ? kit.svg(page, `<path data-stair="${name}" d="${WandStairs.path(parts, at)}" fill="none" ${look}/>`) : null);
kit.svg(page, `<polygon data-stair="steps" points="${stair.steps.map(p => at(p).join(',')).join(' ')}" fill="#e6ddd0" stroke="#8f7c62" stroke-width="0.6"${guess ? ' stroke-dasharray="3 2"' : ''}/>`);
way(stair.line, 'line', `stroke="${S.ink}" stroke-width="0.8" stroke-dasharray="4 2"`);
if (stair.rail) way(stair.rail, 'rail', 'stroke="#5f5446" stroke-width="1.4"');
if (guess && !opts.focus) {
const xs = stair.blocks.flatMap(q => [q.x1, q.x2]), mid = px((Math.min(...xs) + Math.max(...xs)) * 5), room = (Math.max(...xs) - Math.min(...xs)) * 10 * k;
if (room > 60) kit.text(page, kit.fit('Treppe angenommen', room - 8, { size: 7 }), mid, y + h - 5, { size: 7, color: S.quiet, align: 'center' });
}
}
for (const t of opts.studs ? WandExport.studsOf(model) : []) {
const a = [px((t.c - t.w / 2) * 10), y, Math.max(1, t.w * 10 * k), h];
if (t.found) kit.box(page, ...a, S.blue, 0, 'opacity="0.3"');
else { kit.box(page, ...a, S.blue, 0, 'opacity="0.07"'); kit.box(page, ...a, 'none', 0, `stroke="${S.blue}" stroke-width="0.6" stroke-dasharray="2.5 2" opacity="0.6"`); }
if (t.found) kit.text(page, _ioLen(t.c * 10, opts.units), a[0] + a[2] / 2 + 2, y + 8, { size: 6.5, color: S.blue });
}
kit.box(page, x, y, pw, h, 'none', 0, `stroke="${S.ink}" stroke-width="1.2"`);
for (const g of opts.guides || []) kit.svg(page, `<path d="M${px(g.mm)} ${y - 8}L${px(g.mm)} ${y + h}" fill="none" stroke="${g.color}" stroke-width="1.2" stroke-dasharray="${g.dash || '5 3'}"/>`);
const frames = opts.focus ? null : WandExport.noDrillFrames(model, k), ring = q => (!q.noDrill ? 0 : frames ? frames.get(q.id) || 0 : 6);       // with a focus no other cross is drawn
const step = new Map(); for (const r of opts.rows || []) if (!step.has(r.frameId)) step.set(r.frameId, r.step);
const box = f => [px(f.xMm), py(f.yMm), px(f.xMm + f.widthMm), py(f.yMm + f.heightMm)], order = opts.focus ? [...model.frames.filter(f => f.id !== opts.focus), ...model.frames.filter(f => f.id === opts.focus)] : model.frames;
const outline = (f, look) => { const a = box(f), w2 = (a[2] - a[0]) / 2, h2 = (a[3] - a[1]) / 2; kit.svg(page, f.shape === 'circle' || f.shape === 'oval' ? `<ellipse cx="${a[0] + w2}" cy="${a[1] + h2}" rx="${w2}" ry="${h2}" ${look}/>` : `<rect x="${a[0]}" y="${a[1]}" width="${2 * w2}" height="${2 * h2}" ${look}/>`); };
const above = new Map(order.map((f, n) => [f, order.slice(n + 1).filter(q => _epOver(box(f), box(q)) > 0.5)]));
for (const f of order) {
const off = opts.focus && opts.focus !== f.id, paper = opts.focus === f.id ? S.yellow : f.hangs ? '#dfe1e8' : '#ffffff';
outline(f, `fill="${paper}" stroke="${off ? '#b4b6c0' : S.ink}" stroke-width="0.9"${WandExport.fillIn() && f.sizeAssumed ? ' stroke-dasharray="3 2"' : ''}`);
}
if (!opts.focus) for (const f of order) if (above.get(f).length) outline(f, `fill="none" stroke="${S.quiet}" stroke-width="0.5" stroke-dasharray="1.5 2"`);      // the edges that are covered
for (const l of model.ledges || []) if (opts.focus === l.id) kit.box(page, px(l.xMm), py(l.yMm), l.widthMm * k, Math.max(3, l.heightMm * k), S.yellow, 0, `stroke="${S.ink}" stroke-width="0.9"`);
const items = [...order.map(f => ({ q: f, holes: WandExport.shownHoles(f), r: 2.3, arm: 4, width: 0.8, most: 6 })), ...(model.ledges || []).map(l => ({ q: l, holes: l.drillPoints || [], r: 1.6, arm: 3, width: 0.7, most: 5 }))]
.filter(i => i.holes.length && (!opts.focus || opts.focus === i.q.id)).map(i => ({ ...i, at: i.holes.map(d => [px(d.absXMm), py(d.absYMm)]) }));
for (const i of items) for (const [cx, cy] of i.at) kit.svg(page, `<circle cx="${cx}" cy="${cy}" r="${i.r}" fill="none" stroke="${S.alarm}" stroke-width="${i.width}"/><path d="M${cx - i.arm} ${cy}L${cx + i.arm} ${cy}M${cx} ${cy - i.arm}L${cx} ${cy + i.arm}" fill="none" stroke="${S.alarm}" stroke-width="${i.width}"/>`);
const rings = WandExport.joinBoxes(items.filter(i => ring(i.q)).map(i => WandExport.ringBox(i.at, Math.min(i.most, ring(i.q)))), items.filter(i => !i.q.noDrill).flatMap(i => i.at));
WandExport.drawNoDrillBoxes(kit, page, rings);
if (opts.focus) return h;
const taken = [...items.flatMap(i => i.at.map(([cx, cy]) => [cx - i.arm, cy - i.arm, cx + i.arm, cy + i.arm])), ...rings.map(b => [b[0] - 0.8, b[1] - 0.8, b[2] + 0.8, b[3] + 0.8])];
const place = (f, late) => {
const a = box(f), own = (items.find(i => i.q === f) || { at: [] }).at, foreign = items.filter(i => i.q !== f).flatMap(i => i.at), over = above.get(f), pile = over.length > 0 || order.some(q => above.get(q).includes(f));
const ys = own.map(p => p[1]), clear = ring(f) ? ring(f) + 1.5 : 4.5, low = ys.length ? Math.max(...ys) + clear : a[1], high = ys.length ? Math.min(...ys) - clear : a[3];
const below = a[3] - low >= high - a[1], [from, to] = below ? [low, a[3]] : [a[1], high], size = Math.max(5, Math.min(16, (to - from) * 0.86, (a[2] - a[0]) * 0.6));
const mid = !ring(f) || to - from >= size ? (from + to) / 2 : below ? low + size / 2 : high - size / 2;       // never on the frame, rather beyond the picture's edge
const spot = _epNumber({ mid: [(a[0] + a[2]) / 2, mid], size, len: String(step.get(f.id)).length, a, own, foreign, over: over.map(box), others: order.filter(q => q !== f).map(box), pile, taken });
if (spot.moved && !late) return true;
taken.push(spot.r);
if (pile || spot.moved) kit.box(page, ...spot.r.slice(0, 2), spot.r[2] - spot.r[0], spot.r[3] - spot.r[1], '#ffffff', 1.5);      // readable on whatever lies there
kit.text(page, step.get(f.id), (spot.r[0] + spot.r[2]) / 2, (spot.r[1] + spot.r[3]) / 2 + spot.size * 0.35, { size: spot.size, font: 'bold', align: 'center' });
return false;
};
for (const f of order.filter(q => step.has(q.id)).filter(q => place(q, false))) place(f, true);
return h;
};
WandExport.appendLookPage = async function (doc, kit, model, opts) {
const S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(doc, kit, null), u = opts.units === 'imperial' ? '' : 'cm';
WandExport.sheetTitle(kit, page, 'So kommt deine Idee', 104, 40);
WandExport.sheetTitle(kit, page, '*an die* Wand', 145, 40);
const ratio = model.wall.heightMm / model.wall.widthMm, top = 168, fy = S.h - 92 - (WandExport.widthText(model, opts.units) ? 12 : 0), free = fy - 14 - top, floor = 9, gap = 14;
const wants = opts.room !== false && window.Wand3D && Wand3D.snapshot && WandExport.sourceOf(model).wall === window.state.wall,   /* the 3D picture shows the open wall as it is planned: not beside a drawing of the measured one */ most = wants ? free - 150 - gap - floor : free - floor, w = Math.min(cw, most / ratio);
const room = Math.min(cw * 0.6, free - w * ratio - floor - gap), shot = wants ? await Wand3D.snapshot(1600, Math.round(1600 * room / cw)) : null;
const h = await WandExport.drawWallLook(kit, page, model, S.m + (cw - w) / 2, top, w);
if (shot) await kit.picture(page, shot, S.m, top + h + gap, cw, room, { dpi: 220 });
const items = model.frames.length ? model.frames : model.ledges, board = items !== model.frames, ys = items.map(f => f.yMm), ye = items.map(f => f.yMm + f.heightMm), unknown = (model.ledges || []).some(l => !l.drillPoints.length), holes = [...model.frames, ...(model.ledges || [])].reduce((n, f) => n + WandExport.shownHoles(f).length, 0), open = WandExport.openFrames(model).length, up = model.frames.filter(f => f.hangs).length;
const facts = [[S.yellow, S.ink, `${_ioLen(model.wall.widthMm, opts.units)} × ${_ioWith(model.wall.heightMm, opts.units)}`, model.wall.plannedMm ? 'deine Wand, gemessen' : 'deine Wand'],
[S.red, S.ink, board ? `${items.length} ${items.length === 1 ? WandExport.say('Bilderleiste', 'Leiste') : WandExport.say('Bilderleisten', 'Leisten')}` : `${model.frames.length} ${model.frames.length === 1 ? 'Bild' : 'Bilder'}`, open ? `bei ${open === model.frames.length && open > 1 ? 'allen' : open} fehlt noch ein Mass` : up && !holes ? (up === 1 ? 'hängt schon' : `${up} hängen schon`) : `${up ? `${up} ${up === 1 ? 'hängt' : 'hängen'}, ` : ''}${holes} ${holes === 1 ? WandExport.say('Loch', 'Bohrloch') : WandExport.say('Löcher', 'Bohrlöcher')}${unknown && !up ? WandExport.say((model.ledges || []).filter(l => !l.drillPoints.length).length === 1 ? ', dazu die Bilderleiste' : ', dazu die Bilderleisten', ', dazu die Leiste') : ''}`],
[S.blue, '#ffffff', `${_ioWith(model.wall.heightMm - (board ? Math.min(...ys) : (Math.min(...ys) + Math.max(...ye)) / 2), opts.units)}`, board ? 'Oberkante über dem Boden' : 'Mitte über dem Boden']];
const fw = (cw - 20) / 3;                                      // fy: above the red line about the measured width (sheetFooters) as much air as else above the grey one (WB-5)
facts.forEach(([bg, fg, big, small], i) => { const x = S.m + i * (fw + 10); kit.box(page, x, fy, fw, 50, bg, 12); kit.text(page, big, x + 14, fy + 23, { size: Math.min(15, 15 * (fw - 28) / kit.width(big, { size: 15, track: -0.04 })), track: -0.04, color: fg });      /* a wall in feet and inches is long */ kit.text(page, small, x + 14, fy + 38, { size: Math.min(9, 9 * (fw - 28) / kit.width(small, { size: 9 })), color: fg }); });
return page;
};
WandExport.appendSafetyPage = async function (doc, kit, model, opts) {
const S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(doc, kit, 'Vor dem *Bohren*');
const ids = new Set(model.frames.map(f => f.id)), src = WandExport.sourceOf(model), r = WandSafety.check(src, WandExport.toDrill(src).frames.filter(f => ids.has(f.id)), (model.ledges || []).map(l => l.id)), c = WandSafety.COUNTRIES[r.country];
let y = 116;
const off = kit.wrap(WandExport.noDrillNote(WandExport.noDrillNames(model), WandExport.allFramed(model, Math.min(cw * 0.56 / model.wall.widthMm, 190 / model.wall.heightMm))), cw - 32, { size: 9.5, font: 'bold' }).filter(Boolean);      // each of its lines takes the place of one finding: the page is full with nine
const danger = r.findings.some(f => f.level === 'danger'), { shown, more, corners } = WandSafety.forPaper(r.findings, Math.max(4, 9 - off.length));
const ledge = (model.ledges || []).some(l => !l.drillPoints.length);
const open = WandExport.openFrames(model), nothing = open.length > 0 && !r.holes;
const first = open.length > 0 && !nothing, many = WandExport.say(r.holes === 1 ? 'Ein Loch liegt an einer heiklen Stelle.' : `${r.hit} von ${r.holes} Löchern ${r.hit === 1 ? 'liegt' : 'liegen'} an einer heiklen Stelle.`, `${r.hit} von ${r.holes} ${r.hit === 1 ? 'Bohrlöchern liegt' : 'Bohrlöchern liegen'} an einer heiklen Stelle.`);
const head = nothing ? WandExport.say('Noch steht kein Loch fest.', 'Noch steht kein Nagel fest.') : first ? `${open.length === 1 ? '1 Bild ist' : `${open.length} Bilder sind`} noch nicht geprüft.` : !r.holes && !ledge && model.hung ? 'Was gebohrt werden muss, hängt schon.' : !r.holes && ledge ? WandExport.say('Hier bohrst du nur für die Bilderleiste.', 'Für diese Bilder wird nur die Leiste gebohrt.') : !r.findings.length ? WandExport.say('Kein Loch liegt in einer üblichen Leitungszone.', 'Kein Bohrloch liegt in einer üblichen Leitungszone.') : many;
const missing = kit.wrap(WandExport.unknownText(open.map(f => f.name)), cw - 32, { size: 9.5 }).filter(Boolean).slice(0, 3);
const calm = !r.holes && !ledge && model.hung ? WandExport.say('Auf diesem Plan ist kein Loch mehr offen.', 'Auf diesem Plan ist kein Bohrloch mehr offen.') : WandExport.say('Das heisst nicht, dass dort keine Leitung ist. Prüf trotzdem jede Stelle.', 'Das heisst nicht, dass dort keine Leitung ist. Prüfe trotzdem jede Stelle.');
const rest = !first ? [] : kit.wrap(r.findings.length ? WandExport.say(`Geprüft: ${many}`, `Bei den übrigen: ${many}`) : `${WandExport.say('Sonst liegt kein Loch in einer üblichen Leitungszone.', 'Bei den übrigen liegt kein Bohrloch in einer üblichen Leitungszone.')} ${calm}`, cw - 32, { size: 9.5 });
const lines = first ? [...missing.map(t => [t, 'text']), ...rest.map(t => [t, r.findings.length ? 'bold' : 'text'])] : !shown.length && !nothing ? [[calm, 'text']] : [];
const tail = [...(first ? [] : missing).map(t => [t, 'text']), ...off.map(t => [t, 'bold'])], listH = (shown.length ? shown.length * 14 + (more ? 14 : 0) : 0) + lines.length * 13 + (nothing ? -4 : 0);
const boxH = 48 + listH + tail.length * 13;
kit.box(page, S.m, y, cw, boxH, danger ? S.red : r.findings.length || first ? S.yellow : S.pale, 14);
kit.text(page, head, S.m + 16, y + 25, { size: 15, track: -0.035 });
let ly = y + 43;
for (const [t, font] of lines) { kit.text(page, t, S.m + 16, ly, { size: 9.5, font }); ly += 13; }
if (lines.length && shown.length) ly += 1;
const called = new Map(model.frames.map(f => [f.id, f.name]));       // the name on paper ("Bild 7" for the thirteenth that was loaded), not the one in the app
shown.forEach(f => { const w = kit.text(page, kit.fit(called.get(f.frameId) ?? f.name, 150, { size: 9.5, font: 'bold' }), S.m + 16, ly, { size: 9.5, font: 'bold' }); kit.text(page, kit.fit(f.text, cw - 44 - w, { size: 9.5 }), S.m + 22 + w, ly, { size: 9.5 }); ly += 14; });
if (more) { kit.text(page, corners ? `und ${more} weitere, davon ${corners} nahe an einer Ecke (${WandExport.say('nicht in der Tabelle', 'nicht in der Bohrtabelle')})` : `und ${more} weitere, ${WandExport.say('in der Tabelle mit ! markiert', 'siehe Bohrtabelle (!)')}`, S.m + 16, ly, { size: 9.5 }); ly += 14; }
tail.forEach(([l, font], i) => kit.text(page, l, S.m + 16, y + 44 + listH + i * 13 + (shown.length ? 0 : 1), { size: 9.5, font }));
y += boxH + 14;
const lanes = WandExport.safetyLanes(model, r.country);
const mapH = WandExport.drawWallPlan(kit, page, model, S.m, y, cw * 0.56, 190, { lanes, rows: opts.rows, units: opts.units });
const tx = S.m + cw * 0.56 + 18, tw = cw * 0.44 - 18;
kit.text(page, 'Das gilt: ' + c.label, tx, y + 12, { size: 12, font: 'bold', track: -0.02 });
let ty = y + 28;
for (const t of c.facts) { for (const line of kit.wrap(t, tw, { size: 8.8 })) { kit.text(page, line, tx, ty, { size: 8.8 }); ty += 11.5; } ty += 4; }
kit.box(page, tx, ty - 6, 14, 9, S.yellow, 2); kit.text(page, 'übliche Leitungszone', tx + 20, ty + 1.5, { size: 8.5, color: S.quiet }); ty += 14;
if (lanes.some(l => l.reason === 'flue')) { kit.box(page, tx, ty - 6, 14, 9, WandZones.FLUE_COLOR, 2, 'opacity="0.45"'); kit.text(page, 'möglicher Kaminzug', tx + 20, ty + 1.5, { size: 8.5, color: S.quiet }); ty += 14; }
y = Math.max(y + mapH, ty) + 34;
kit.text(page, 'Zum Abhaken', S.m, y, { size: 15, track: -0.035 }); y += 18;
for (const t of [...(ledge ? [WandLedge.SCREWS] : []), ...WandSafety.CHECKLIST]) {
const lines = kit.wrap(t, cw - 30, { size: 10 });
kit.box(page, S.m, y - 9, 11, 11, '#ffffff', 2.5, `stroke="${S.ink}" stroke-width="1"`);
for (const line of lines) { kit.text(page, line, S.m + 22, y, { size: 10 }); y += 13; }
y += 6;
}
y += 4;
const note = kit.wrap(WandSafety.NOTICE, cw - 32, { size: 9 }), noteH = note.length * 12 + 20;
kit.box(page, S.m, y, cw, noteH, S.ink, 12);
note.forEach((l, i) => kit.text(page, l, S.m + 16, y + 18 + i * 12, { size: 9, color: '#ffffff' }));
y += noteH + 16;
kit.text(page, `Quellen, gelesen am ${WandSafety.READ_ON}`, S.m, y, { size: 8, font: 'bold', color: S.quiet }); y += 11;
for (const q of c.sources) {
kit.text(page, q.name, S.m, y, { size: 7.2, color: S.quiet }); y += 9;
let line = '';
for (const part of q.url.split(/(?<=[/-])/)) { if (line && kit.width(line + part, { size: 7.2 }) > cw) { kit.text(page, line, S.m, y, { size: 7.2, color: S.quiet }); y += 9; line = ''; } line += part; }
kit.text(page, line, S.m, y, { size: 7.2, color: S.quiet }); y += 12;
}
return page;
};
WandExport.renderMountingPlanPdf = async function (model, opts = {}) {
await WandExport.ensurePdfLib();
const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc);
doc.setTitle(WandExport.say('Plan', 'Montageplan')); doc.setCreator(WandBrand.name); doc.setLanguage('de');
const o = { units: opts.units === 'imperial' ? 'imperial' : 'metric', order: opts.installOrder, country: WandSafety.country(WandExport.sourceOf(model)), room: opts.room, kit };
o.ledges = true;
o.rows = WandExport.buildDrillRows(model, o);
await WandExport.appendLookPage(doc, kit, model, o);
await WandExport.appendInstallSheetPages(doc, model, o);
await WandExport.appendSafetyPage(doc, kit, model, o);
WandExport.sheetFooters(kit, doc.getPages(), model, o.units);
kit.finish();
return doc.save();
};
