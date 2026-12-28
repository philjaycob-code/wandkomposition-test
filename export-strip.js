window.WandExport = window.WandExport || {};
WandExport.STRIP = { pageW: 297, pageH: 210, margin: 15, w: 267, h: 180, step: 255, side: 25, clear: 14, spread: 120, padTop: 14, padBottom: 22, markGap: 30 };
WandExport.stripBlocked = function (model) {
if (!model || !WandExport.printItems(model).length) return 'Zuerst ein Bild platzieren';
if (model.frames.some(WandExport.nailGap)) return 'Geht, sobald alles gemessen ist';
if (!WandExport.printItems(model).some(f => f.drillPoints.length)) return 'Hier braucht kein Bild ein Bohrloch';
return '';
};
const _stOver = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
WandExport.stripBusy = function (band, s) {
const T = WandExport.STRIP, right = s.next ?? s.to;
return band.nails.filter(q => q.x >= s.from - 1 && q.x <= right + 1).flatMap(q => {
const side = q.x - s.from > T.w / 2 ? -1 : 1;
return [[q.x - 9, q.y - 9, q.x + 9, q.y + 9], side > 0 ? [q.x + 8, q.y - 10, q.x + 92, q.y + 12] : [q.x - 92, q.y - 10, q.x - 8, q.y + 12]];
});
};
function _stripSheets(nails, T, W) {
const band = [...nails].sort((a, b) => a.x - b.x), start = Math.max(0, band[0].x - T.side), end = Math.min(W, band[band.length - 1].x + T.side), sheets = [];
for (let from = start; ;) {
const to = from + T.w;
if (to >= end) { sheets.push({ from, to, cut: sheets.length > 0, next: null }); break; }
let next = from + T.step;
for (let hit; (hit = band.find(n => Math.abs(n.x - next) < T.clear)) && next > from + 40;) next = hit.x - T.clear - 0.5;
sheets.push({ from, to, cut: sheets.length > 0, next: next > from + 40 ? next : from + T.step });
from = sheets[sheets.length - 1].next;
}
return sheets;
}
function _stripRows(nails, T, H, W) {
const room = T.h - T.padTop - T.padBottom, groups = [];
for (const n of nails) { const g = groups[groups.length - 1]; if (g && n.y - g[0].y <= T.spread) g.push(n); else groups.push([n]); }
for (;;) {
const out = []; let merged = false, epoch = 0;
for (const [k, g] of groups.entries()) {
const ys = g.map(n => n.y), y0 = Math.min(...ys), y1 = Math.max(...ys), sh = _stripSheets(g, T, W);
let lo = y1 + T.padBottom - T.h, hi = y0 - T.padTop;
if (Math.max(lo, 0) <= Math.min(hi, H - T.h)) { lo = Math.max(lo, 0); hi = Math.min(hi, H - T.h); }       // on the wall where it can be
const b = { nails: g, lo, hi, x: [sh[0].from - T.margin, sh[sh.length - 1].to + T.margin], top: Math.min(hi, Math.max(lo, (y0 + y1) / 2 - T.h / 2)), need: -Infinity, after: false };
const near = out.slice(epoch).filter(p => p.x[0] < b.x[1] && b.x[0] < p.x[1]), D = T.h + 2 * T.margin;       // whole sheets, margins too, never overlap
const need = Math.max(-Infinity, ...near.map(p => p.top + D)), prev = groups[k - 1] || [];
if (need <= b.top) b.need = need;
else if (k && near.includes(out[k - 1]) && Math.max(y1, ...prev.map(n => n.y)) - Math.min(y0, ...prev.map(n => n.y)) <= room) {
groups.splice(k - 1, 2, prev.concat(g)); merged = true; break;       // one strip for both rows: fewer sheets, nothing to keep apart
} else if (need <= hi) { b.top = need; b.need = need; }
else if (near.every(p => p.top + D <= hi || hi - D >= Math.max(p.lo, p.need))) {
for (const p of near) if (p.top + D > hi) p.top = hi - D;
b.top = hi; b.need = Math.max(-Infinity, ...near.map(p => p.top + D));
} else { b.after = true; epoch = out.length; }
out.push(b);
}
if (!merged) return out;
}
}
function _stripMarks(b, s, T, first) {
const busy = WandExport.stripBusy(b, s), right = s.next ?? s.to, free = r => !busy.some(q => _stOver(q, r)), own = [];
let mark = null;
if (first) {
const tries = [];
for (let c = Math.ceil((s.from + 6) / 10) * 10; c <= right - 6; c += 10) {
const gap = Math.min(...b.nails.map(n => Math.abs(n.x - c))), stroke = [c - 1.5, b.lineMm - 23, c + 1.5, b.lineMm + 23];
const sides = [[c + 2, b.lineMm + 17, c + 62, b.lineMm + 23, 1], [c - 62, b.lineMm + 17, c - 2, b.lineMm + 23, -1]].filter(r => r[0] >= s.from + 1 && r[2] <= s.to - 1 && free(r));
tries.push({ c, gap, ok: gap >= T.markGap && free(stroke) && sides.length, side: sides.length ? sides[0][4] : 1, rects: [stroke, ...sides.slice(0, 1)] });
}
const pick = tries.find(t => t.ok) || tries.sort((a, z) => z.gap - a.gap)[0];
mark = { mm: pick.c, side: pick.side }; own.push(...pick.rects);
}
let label = null;
for (let x = s.from + 4; !label && x <= s.to - 70; x += 5) for (const below of [false, true]) {
const r = below ? [x, b.lineMm + 1, x + 66, b.lineMm + 6] : [x, b.lineMm - 6, x + 66, b.lineMm - 0.5];
if (free(r) && !own.some(q => _stOver(q, r))) { label = { mm: x, below }; break; }
}
return { mark, label: label || { mm: s.from + 4, below: true } };
}
WandExport.stripLayout = function (model, rows) {
const T = WandExport.STRIP, W = model.wall.widthMm, H = model.wall.heightMm, step = new Map(), risky = WandExport.risks(rows || []);
for (const r of rows || []) { if (!step.has(r.frameId)) step.set(r.frameId, r.step); }
const nails = WandExport.printItems(model).flatMap(f => WandExport.knownHoles(f).map((d, i) => ({ x: d.absXMm, y: d.absYMm, left: d.fromLeftWallMm, floor: d.fromFloorMm, no: step.get(f.id) ?? '', name: f.name, ...(f.noDrill ? { noDrill: true } : {}), ...(f.elsewhere ? { elsewhere: true } : {}), ...((model.ledges || []).some(l => l.id === f.id) ? { ledge: true } : {}), ...(WandExport.inPile(model, f) ? { pile: true } : {}), cable: risky.has(f.id) || risky.has(`${f.id}:${i}`), risk: risky.get(f.id) || risky.get(`${f.id}:${i}`) }))).sort((a, b) => a.y - b.y || a.x - b.x);
return _stripRows(nails, T, H, W).map(r => {
const band = r.nails.sort((a, b) => a.x - b.x), mid = (Math.min(...band.map(n => n.y)) + Math.max(...band.map(n => n.y))) / 2, floor = Math.round((H - mid) / 10) * 10, line = H - floor;
const sheets = _stripSheets(band, T, W);
const b = { nails: band, lineMm: line, lineFloorMm: floor, top: r.top, after: r.after, sheets };
for (const [n, s] of sheets.entries()) {
const m = _stripMarks(b, s, T, !n);
if (m.mark) { b.markMm = m.mark.mm; b.markSide = m.mark.side; }
s.label = m.label; s.empty = !band.some(q => q.x >= s.from - 1 && q.x <= (s.next ?? s.to) + 1);
}
return b;
});
};
WandExport.stripSheetCount = model => (WandExport.stripBlocked(model) ? 0 : WandExport.stripLayout(model).reduce((n, b) => n + b.sheets.length, 0));
WandExport.stripLabelShift = function (yy, lineY, cable) {
const move = (top, bottom) => (lineY > top - 3 && lineY < bottom + 3 ? [lineY - 3 - bottom, lineY + 3 - top].reduce((p, q) => (Math.abs(q) < Math.abs(p) ? q : p)) : 0);
return { up: -move(yy - 23, yy - 5), down: move(yy + 7, yy + (cable ? 30 : 17)) };
};
WandExport.stripOverview = function (b, k, x0, ty) {
const T = WandExport.STRIP, a = b.sheets[0].from, h = T.h * k, px = mm => x0 + (mm - a) * k, py = mm => ty + (mm - b.top) * k;
const dots = [], cross = b.nails.map(n => [px(n.x), py(n.y)]), wide = px(b.sheets[b.sheets.length - 1].to), near = (x, y, q, d) => Math.max(Math.abs(q[0] - x), Math.abs(q[1] - y)) < d;
for (const n of b.nails) {
const cx = px(n.x), cy = py(n.y), v = cy - ty > h / 2 ? -1 : 1, spots = [11, 15, 20, 26].flatMap(r => [[0, v], [0, -v], [1, 0], [-1, 0], [0.8, v * 0.8], [-0.8, v * 0.8], [0.8, -v * 0.8], [-0.8, -v * 0.8]].map(([i, j]) => [cx + i * r, cy + j * r]));
const free = ([x, y]) => x > x0 + 5 && x < wide - 5 && y > ty + 5 && y < ty + h - 5 && !dots.some(d => near(x, y, [d.x, d.y], 9.5)) && !cross.some(q => near(x, y, q, 7.5));
const [x, y] = dots.some(d => near(...spots[0], [d.x, d.y], 9.5)) ? spots.find(free) || spots[0] : spots[0];
dots.push({ x, y, cx, cy, no: n.no });
}
const taken = dots.flatMap(d => [[d.x - 5.5, d.y - 5.5, d.x + 5.5, d.y + 5.5], [d.cx - 5, d.cy - 5, d.cx + 5, d.cy + 5]]);
const tags = b.sheets.map((s, n) => {
const l = px(s.from), r = px(s.next ?? s.to), w = String(n + 1).length * 4.6;
const spots = [[l + 4, ty + h - 4], [l + 4, ty + 10], [r - 4 - w, ty + 10], [r - 4 - w, ty + h - 4]].map(([x, y]) => ({ x, y, rect: [x - 1, y - 7, x + w + 1, y + 1.5] }));
const spot = spots.find(q => !taken.some(t => _stOver(t, q.rect))) || spots[0];
return { x: spot.x, y: spot.y, n: n + 1, rect: spot.rect };
});
return { dots, tags };
};
WandExport.renderDrillStripPdf = async function (model, options = {}) {
const blocked = WandExport.stripBlocked(model);
if (blocked) throw new Error(`Noch kein Bohrstreifen möglich: ${blocked}.`);
await WandExport.ensurePdfLib();
const { mmToPt } = WandExport, T = WandExport.STRIP, S = WandExport.SHEET, corr = WandExport.pageCorrection(options.corrX ?? 1, options.corrY ?? 1, T.pageW > T.pageH);      // the sheets lie across
const units = options.units === 'imperial' ? 'imperial' : 'metric', u = units === 'imperial' ? '' : 'cm', len = mm => `${_ioWith(mm, units)}`, words = WandExport.sides(model);
const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc), cw = S.w - 2 * S.m;
doc.setTitle('Bohrstreifen'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
const bands = WandExport.stripLayout(model, WandExport.buildDrillRows(model, { country: options.country, ledges: true })), many = bands.length > 1, total = bands.reduce((n, b) => n + b.sheets.length, 0);
const later = bands.some(b => b.after), whenText = 'erst ankleben, wenn die Streifen davor gebohrt und abgenommen sind';
const name = (window.state && state.project && state.project.currentProjectName) || '', stamp = [WandBrand.name, name === 'Unbenanntes Projekt' ? '' : name, new Date().toLocaleDateString('de-CH')].filter(Boolean).join('  ·  ');
const title = i => (many ? `Streifen ${i + 1}` : 'Bohrstreifen'), dot = (page, x, y, r, t) => { kit.box(page, x - r, y - r, 2 * r, 2 * r, S.ink, r); kit.text(page, t, x, y + r * 0.36, { size: r * 1.05, font: 'bold', color: '#ffffff', align: 'center' }); };
let page = await WandExport.sheetPage(doc, kit, 'Dein *Bohrstreifen*'), y = 116;
kit.text(page, `${total} ${total === 1 ? 'Blatt' : 'Blätter'} A4 quer in Originalgrösse${many ? `  ·  ${bands.length} Streifen` : ''}`, S.m, y, { size: 10, color: S.quiet }); y += 18;
let framed = true;                                           // every such cross has its frame in the overview
for (const [i, b] of bands.entries()) {
const a = b.sheets[0].from, e = b.sheets[b.sheets.length - 1].to, k = Math.min((cw - 32) / (e - a), 0.42), h = T.h * k, x0 = S.m + 16, boxH = h + (many ? 48 : 32);
if (y + boxH > S.h - 60) { page = await WandExport.sheetPage(doc, kit, 'Dein *Bohrstreifen*, weiter'); y = 116; }
kit.box(page, S.m, y, cw, boxH, S.pale, 14);
if (many) kit.text(page, kit.fit(b.after ? `${title(i)}, ${whenText}` : title(i), cw - 40, { size: 10, font: 'bold' }), x0, y + 20, { size: 10, font: 'bold' });
const ty = y + (many ? 32 : 16), px = mm => x0 + (mm - a) * k, py = mm => ty + (mm - b.top) * k;
kit.box(page, x0, ty, (e - a) * k, h, '#ffffff');
const o = WandExport.stripOverview(b, k, x0, ty);
for (const s of b.sheets) kit.box(page, px(s.from), ty, ((s.next ?? s.to) - s.from) * k, h, 'none', 0, `stroke="${S.blue}" stroke-width="0.8" stroke-dasharray="3 2"`);
for (const t of o.tags) kit.text(page, t.n, t.x, t.y, { size: 7.5, font: 'bold', color: S.blue });       // a sheet's number never under a nail's
kit.box(page, x0, py(b.lineMm) - 0.3, (e - a) * k, 0.6, S.ink);
const rings = [];
const reach = d => Math.min(5.2, ...o.dots.filter((q, j) => !b.nails[j].noDrill).map(q => Math.max(Math.abs(q.cx - d.cx), Math.abs(q.cy - d.cy)) - 3));
for (const [j, d] of o.dots.entries()) {
WandExport.drawTarget(kit, page, d.cx, d.cy, 2.2, 4.4);
if (b.nails[j].noDrill && reach(d) >= 3.2) rings.push(WandExport.ringBox([[d.cx, d.cy]], reach(d))); else if (b.nails[j].noDrill) framed = false;
dot(page, d.x, d.y, 4.5, d.no);
}
WandExport.drawNoDrillBoxes(kit, page, rings, o.dots.filter((q, j) => !b.nails[j].noDrill).map(q => [q.cx, q.cy]));
y += boxH + 10;
}
const place = bands.map((b, i) => `${many ? `${title(i)}: schwarze` : 'Schwarze'} Linie ${len(b.lineFloorMm)} über dem Boden. Der Strich auf Blatt 1 kommt ${len(b.markMm)} ${words.left}`).join('. ');
const steps = ['Alle Blätter mit 100 % drucken, nicht „An Seite anpassen“. Auf jedem Blatt den Balken nachmessen: genau 10 cm. Sonst nicht verwenden.',
...(total > bands.length ? [WandBrand.studio() ? 'Ab Blatt 2 den linken Rand an der grünen Schnittlinie abschneiden. Diese Kante an die grüne Linie des vorigen Blatts legen, die schwarze Linie läuft gerade durch. Festkleben.' : 'Ab Blatt 2 den linken Rand an der blauen Schnittlinie abschneiden. Diese Kante an die blaue Linie des vorigen Blatts legen, die schwarze Linie läuft gerade durch. Festkleben.'] : []),
`An die Wand kleben, mit der Wasserwaage ausrichten. ${place}.${later ? ` Die Streifen liegen an der Wand teils übereinander: ${bands.map((b, i) => (b.after ? title(i) : '')).filter(Boolean).join(', ')} ${whenText}.` : ''}`,
'Zwei Nägel mit dem Massband nachmessen. Die Zahlen stehen neben jedem Kreuz.',
`Jede Stelle mit dem Ortungsgerät prüfen. Dann durch die roten Kreuze bohren${bands.some(b => b.nails.some(q => q.noDrill)) ? `, ausser dort, wo „${WandExport.noDrillText({ noDrill: true })}“ steht` : ''}.`];
const stop = WandExport.noDrillNote(WandExport.noDrillNames(model), framed); if (stop) steps.push(stop);
const moved = WandExport.elsewhereText([...new Set(bands.flatMap(b => b.nails.filter(q => q.elsewhere).map(q => q.name)))]); if (moved) steps.push(moved);
const hook = WandExport.hookText(model, units), high = WandExport.hookText(model, units).replace(/\.$/, ''); if (hook) steps.push(hook);
const over = WandExport.overlapNote(model); if (over) steps.push(over);
const cords = WandExport.railText(model); if (cords) steps.push(cords);
if (model.hung) steps.push(WandExport.hungText(model).replace('Bohrloch', 'Kreuz'));
const need = steps.reduce((n, t) => n + kit.wrap(t, cw - 28, { size: 10.5 }).length * 14 + 9, 30);
if (y + need > S.h - 44) { page = await WandExport.sheetPage(doc, kit, 'Dein *Bohrstreifen*, weiter'); y = 116; }
WandExport.sheetSteps(kit, page, y + 22, steps);
const a4 = doc.getPages();                                   // numbered at the end: "1 / 30" counts the sheets too
for (const [i, b] of bands.entries()) for (const [n, s] of b.sheets.entries()) {
const PW = mmToPt(T.pageW), PH = mmToPt(T.pageH), M = mmToPt(T.margin), p = doc.addPage([PW, PH]), X = mm => M + mmToPt((mm - s.from) * corr.x), Y = mm => M + mmToPt((mm - b.top) * corr.y);
const line = (x1, y1, x2, y2, color, width, dash) => kit.svg(p, `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`);
line(M, Y(b.lineMm), PW - M, Y(b.lineMm), S.ink, 0.8);
kit.text(p, `Diese Linie: ${len(b.lineFloorMm)} über dem Boden`, X(s.label.mm), Y(b.lineMm) + (s.label.below ? 13 : -6), { size: 8.5 });
if (!n) { line(X(b.markMm), Y(b.lineMm) - mmToPt(22), X(b.markMm), Y(b.lineMm) + mmToPt(22), S.ink, 0.8); kit.text(p, `Dieser Strich: ${len(b.markMm)} ${words.left}`, X(b.markMm) + b.markSide * 8, Y(b.lineMm) + mmToPt(21), { size: 8.5, align: b.markSide < 0 ? 'right' : 'left' }); }
if (s.empty) { const ly = Math.abs(b.lineMm - (b.top + T.h / 2)) < 15 ? b.lineMm + 25 : b.top + T.h / 2; kit.text(p, 'Leer – nur zum Anlegen', PW / 2, Y(ly), { size: 16, font: 'bold', color: S.quiet, align: 'center' }); }
const L = Y(b.lineMm), black = Object.assign([M, L - 1.5, PW - M, L + 1.5], { thin: true }), edge = s.next == null ? PW - M - 2 : X(s.next) - 2;
const busy = [black, [M, PH - M - 20, M + mmToPt(130), PH - M],
WandExport.textBox(kit, `Diese Linie: ${len(b.lineFloorMm)} über dem Boden`, X(s.label.mm), L + (s.label.below ? 13 : -6), { size: 8.5 }),
...(n ? [] : [[X(b.markMm) - 1.5, L - mmToPt(22), X(b.markMm) + 1.5, L + mmToPt(22)], WandExport.textBox(kit, `Dieser Strich: ${len(b.markMm)} ${words.left}`, X(b.markMm) + b.markSide * 8, L + mmToPt(21), { size: 8.5, align: b.markSide < 0 ? 'right' : 'left' })]),
...(s.next == null ? [] : [[X(s.next) - 100, M, X(s.next), M + 16]]), ...(s.cut ? [[M, M, M + 90, M + 16]] : [])];
const holes = b.nails.filter(q => q.x >= s.from - 1 && q.x <= (s.next ?? s.to) + 1).map(q => {                    // every nail on one sheet only
const x = X(q.x), yy = Y(q.y), side = x > PW / 2 ? -1 : 1, tx = x + side * 28;
const sh = WandExport.stripLabelShift(yy, L, q.cable), up = yy - sh.up, dn = yy + sh.down;
const name = q.name && !/\d/.test(q.name) ? kit.fit(q.name, 150, { size: 9 }) : '', w = 18 + (name ? 5 + kit.width(name, { size: 9 }) : 0);
const no = { w, h: 18, color: S.ink, first: [[side > 0 ? tx - 1 : tx + 1 - w, up - 23]], draw: (a, y0, right) => { dot(p, right ? a + w - 9 : a + 9, y0 + 9, 9, q.no); if (name) kit.text(p, name, right ? a + w - 23 : a + 23, y0 + 13, { size: 9, color: S.quiet, align: right ? 'right' : 'left' }); } };
const measures = lines => WandExport.holeLabel(kit, p, [...lines.map(t => ({ t, size: 9, color: S.alarm })), ...WandExport.elsewhereLines(q, { size: 9, color: S.alarm }), ...(q.cable ? [{ t: WandExport.riskLabel(q.risk), size: 9, font: 'bold', color: S.alarm }] : [])], 13, [tx, dn + 14, side < 0 ? 'right' : 'left'], true);
return { x, y: yy, side, no: q.no, pile: q.pile, noDrill: q.noDrill, labels: [no, Object.assign(measures([`${len(q.left)} ${words.left}, ${len(q.floor)} über dem Boden`]), { narrow: measures([`${len(q.left)} ${words.left}`, `${len(q.floor)} über dem Boden`]) })] };
});
WandExport.drawHoles(kit, p, holes, busy, [M + 2, M + 2, edge, PH - M - 2]);
for (const r of [[0, 0, PW, M], [0, PH - M, PW, M], [0, 0, M, PH], [PW - M, 0, M, PH]]) kit.box(p, ...r, '#ffffff');       // nothing outside what a printer reaches
const upright = (x, dash) => line(x, M, x, PH - M, S.blue, 1, dash);
if (s.cut) { upright(M, '7 4'); kit.text(p, 'Hier abschneiden', M + 6, M + 12, { size: 8.5, color: S.blue }); }
if (s.next != null) { upright(X(s.next)); kit.text(p, `Hier Blatt ${n + 2} anlegen`, X(s.next) - 6, M + 12, { size: 8.5, color: S.blue, align: 'right' }); }
kit.text(p, kit.fit(`${title(i)}, Blatt ${n + 1} von ${b.sheets.length}${high && b.nails.some(q => !q.ledge && q.x >= s.from - 1 && q.x <= (s.next ?? s.to) + 1) ? ` – ${high}` : ''}${b.after ? ` – ${whenText}` : ''}`, PW - 2 * M - 150, { size: 11.5, font: 'bold' }), M, M - 11, { size: 11.5, font: 'bold' });
kit.text(p, model.room ? words.foot : 'Massstab 1:1, nicht skalieren', PW - M, M - 11, { size: 9, color: S.quiet, align: 'right' });
WandExport.drawPrintBar(kit, p, M + 10, PH - M - 16, 'metric');
kit.text(p, kit.fit(stamp, 260, { size: 8.5 }), M, PH - M + 14, { size: 8.5, color: S.quiet });
kit.text(p, 'Vor jedem Loch mit einem Ortungsgerät prüfen. Alle Angaben ohne Gewähr.', PW - M, PH - M + 14, { size: 8.5, color: S.quiet, align: 'right' });
}
WandExport.sheetFooters(kit, a4, model, units, doc.getPageCount());
kit.finish();
return doc.save();
};
