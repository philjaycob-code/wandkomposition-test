window.WandExport = window.WandExport || {};
const PRINT_FORMATS = [
{ id: 'A3',        wMm: 297,  hMm: 420  },
{ id: 'A2',        wMm: 420,  hMm: 594  },
{ id: 'A1',        wMm: 594,  hMm: 841  },
{ id: 'A0',        wMm: 841,  hMm: 1189 },
{ id: 'ROLL_914',  wMm: 914,  hMm: 30000, dynamic: true },  // 36"  plotter roll (HP/Epson)
{ id: 'ROLL_1067', wMm: 1067, hMm: 30000, dynamic: true },  // 42"  plotter roll (HP/Epson)
{ id: 'ROLL_CUSTOM', wMm: null, hMm: 30000, dynamic: true, custom: true },
{ id: 'custom',      wMm: null, hMm: null },
];
const ROLL_CUSTOM_MIN_MM = 300;
const ROLL_CUSTOM_MAX_MM = 3000;
WandExport.ROLL_CUSTOM_MIN_MM = ROLL_CUSTOM_MIN_MM;
WandExport.ROLL_CUSTOM_MAX_MM = ROLL_CUSTOM_MAX_MM;
WandExport.isValidCustomRollWidthMm = function(v) {
const n = Number(v);
return Number.isFinite(n) &&
n >= ROLL_CUSTOM_MIN_MM &&
n <= ROLL_CUSTOM_MAX_MM;
};
WandExport._getPrintShopFormatEntry = function(formatId) {
return PRINT_FORMATS.find(f => f.id === formatId) || null;
};
WandExport.PAGE_MAX_MM = 5080;
WandExport.recommendPrintShopFormat = function(widthMm, heightMm, paddingMm = 50) {
const needW = widthMm + paddingMm * 2, needH = heightMm + paddingMm * 2, fits = (w, h) => w >= needW - 0.01 && h >= needH - 0.01;
for (const fmt of PRINT_FORMATS) {
if (fmt.wMm == null) continue;                                       // chosen by hand only
if (fits(fmt.wMm, fmt.hMm)) return { id: fmt.id, wMm: fmt.wMm, hMm: fmt.dynamic ? needH : fmt.hMm, landscape: false };
if (fits(fmt.hMm, fmt.wMm) && needW <= WandExport.PAGE_MAX_MM) return { id: fmt.id, wMm: fmt.dynamic ? needW : fmt.hMm, hMm: fmt.wMm, landscape: true };
}
return { id: 'ROLL_1067', wMm: needW, hMm: needH, landscape: false, stripMm: 1067 };
};
WandExport.printShopPlan = function (model, formatId = 'auto', customRollWidthMm = NaN, paddingMm = WandExport.PRINTSHOP_PADDING_MM) {
const wall = model.wall || null, pb = WandExport.calculatePrintBounds(WandExport.printBoxes(model), { paddingMm, wallMm: wall }), entry = PRINT_FORMATS.find(f => f.id === formatId && f.id !== 'custom');
if (!pb) return null;
const b = pb.print, W = b.widthMm, H = b.heightMm, fits = (w, h) => w >= W - 0.01 && h >= H - 0.01, mm = (w, h) => `${w.toFixed(0)} × ${h.toFixed(0)} mm`;
let page;
if (!entry) page = WandExport.recommendPrintShopFormat(W, H, 0);
else {
const size = WandExport.getPrintShopPageSize(formatId, false, { customRollWidthMm });
if (!size) return null;
if (entry.dynamic) page = fits(size.wMm, H) ? { id: entry.id, wMm: size.wMm, hMm: H, landscape: false } : { id: entry.id, wMm: W, hMm: H, landscape: false, stripMm: size.wMm };
else { const across = !fits(size.wMm, size.hMm) && fits(size.hMm, size.wMm); page = { id: entry.id, wMm: across ? size.hMm : size.wMm, hMm: across ? size.wMm : size.hMm, landscape: across }; }
}
const layout = page.stripMm ? WandExport.buildVerticalStripLayout(b, page.stripMm, WandExport.STRIP_OVERLAP_MM, WandExport.templateHoles(model).map(d => d.absXMm)) : null, roll = /^ROLL/.test(page.id), short = page.landscape ? page.hMm : page.wMm;
const label = layout ? `Rolle ${Math.round(page.stripMm)} mm, ${layout.stripCount} Bahnen, zusammen ${mm(W, H)}` : roll ? `Rolle ${Math.round(short)} mm${page.landscape ? ' quer' : ''}, 1 Bahn, ${mm(page.wMm, page.hMm)}`
: `${page.id} ${page.landscape ? 'Querformat' : 'Hochformat'}, ${mm(page.wMm, page.hMm)}`;
const reach = (size, need, from, end) => Math.max(need, Math.min(size, (end || Infinity) - from));
return { id: page.id, label, wMm: page.wMm, hMm: page.hMm, landscape: page.landscape, fits: fits(page.wMm, page.hMm), layout, bounds: b,
placement: { ...pb.placement, widthCm: reach(page.wMm, W, b.minX, wall && wall.widthMm) / 10, heightCm: reach(page.hMm, H, b.minY, wall && wall.heightMm) / 10 } };
};
WandExport.rollText = () => WandExport.say(`Die Breite der Rolle passt nicht oder fehlt. Möglich sind ${WandExport.ROLL_CUSTOM_MIN_MM} bis ${WandExport.ROLL_CUSTOM_MAX_MM} mm.`, `Ungültige Rollenbreite. Bitte Wert zwischen ${WandExport.ROLL_CUSTOM_MIN_MM} und ${WandExport.ROLL_CUSTOM_MAX_MM} mm eingeben.`);
WandExport.tooSmallText = plan => `Die Schablone braucht mit Rand ${plan.bounds.widthMm.toFixed(0)} × ${plan.bounds.heightMm.toFixed(0)} mm und passt nicht auf ${plan.id}. ${WandExport.say('Nimm ein grösseres Format oder „Automatisch“.', 'Wähle ein grösseres Format oder „Auto“.')}`;
WandExport.offPaper = function (model, sheets) {
const mm = pt => pt * 25.4 / 72, E = 0.05, on = sheets.map(q => ({ x0: q.minX, y0: q.minY, x1: q.minX + mm(q.page.getWidth()), y1: q.minY + mm(q.page.getHeight()), holes: q.holes }));
const whole = f => {
let x = f.xMm;
for (const s of on.filter(q => q.y0 <= f.yMm + E && q.y1 >= f.yMm + f.heightMm - E).sort((a, b) => a.x0 - b.x0)) if (s.x0 <= x + E) x = Math.max(x, s.x1);
return x >= f.xMm + f.widthMm - E;
};
const drawn = d => on.some(s => s.holes.some(h => Math.abs(s.x0 + mm(h.x) - d.absXMm) < E && Math.abs(s.y0 + mm(h.y) - d.absYMm) < E) && d.absXMm >= s.x0 - E && d.absXMm <= s.x1 + E && d.absYMm >= s.y0 - E && d.absYMm <= s.y1 + E);
return [...new Set(WandExport.printItems(model).filter(f => !whole(f) || !WandExport.knownHoles(f).every(drawn)).map(f => f.name))];
};
WandExport.getPrintShopPageSize = function(formatId, landscape = false, options = {}) {
const fmt = PRINT_FORMATS.find(f => f.id === formatId) || PRINT_FORMATS[PRINT_FORMATS.length - 1];
if (fmt.id === 'ROLL_CUSTOM') {
if (!WandExport.isValidCustomRollWidthMm(options.customRollWidthMm)) return null;
const w = Number(options.customRollWidthMm);
return landscape
? { wMm: fmt.hMm, hMm: w }       // landscape: long roll edge horizontal
: { wMm: w, hMm: fmt.hMm };
}
if (fmt.wMm == null || fmt.hMm == null) return null;
return landscape
? { wMm: fmt.hMm, hMm: fmt.wMm }
: { wMm: fmt.wMm, hMm: fmt.hMm };
};
const _BP_WINANSI_OK = /[ -~ -ÿŒœŠšŽžŸƒˆ˜–—‘’‚“”„†‡•…‰‹›€™]/;
function _bpWinAnsiSafe(s) {
let out = '';
for (const ch of s) {
out += _BP_WINANSI_OK.test(ch) ? ch : '?';
}
return out;
}
WandExport.safeBlueprintText = function(value, maxLength = 80) {
if (value == null) return '';
let s = String(value).replace(/[\r\n\t\v\f]+/g, ' ').replace(/\s+/g, ' ').trim();
s = s.replace(/[\x00-\x1F\x7F]/g, '');
s = _bpWinAnsiSafe(s);
if (s.length > maxLength) s = s.slice(0, maxLength - 1) + '…';
return s;
};
WandExport.getCompositionBounds = function(frames) {
if (!frames || frames.length === 0) return null;
let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const f of frames) {
minX = Math.min(minX, f.xMm);
minY = Math.min(minY, f.yMm);
maxX = Math.max(maxX, f.xMm + f.widthMm);
maxY = Math.max(maxY, f.yMm + f.heightMm);
}
return { minX, minY, maxX, maxY, widthMm: maxX - minX, heightMm: maxY - minY };
};
WandExport.getWallMarginsForBounds = function(bounds, wall) {
if (!bounds || !wall) return null;
return {
leftMm:   bounds.minX,
rightMm:  wall.widthMm  - bounds.maxX,
topMm:    bounds.minY,
bottomMm: wall.heightMm - bounds.maxY,
};
};
WandExport.findHorizontalNeighborGaps = function(frames) {
const out = [];
const seen = new Set();
for (const a of frames) {
let best = null;
for (const b of frames) {
if (a.id === b.id) continue;
const gap = b.xMm - (a.xMm + a.widthMm);
if (gap < 0.1) continue; // b must be strictly right of a
const ovTop = Math.max(a.yMm, b.yMm);
const ovBot = Math.min(a.yMm + a.heightMm, b.yMm + b.heightMm);
const ov    = ovBot - ovTop;
if (ov <= 0) continue;
const minH = Math.min(a.heightMm, b.heightMm);
if (ov / minH < 0.2) continue;
if (!best || gap < best.gap) {
best = { b, gap, yMidMm: (ovTop + ovBot) / 2 };
}
}
if (best) {
const key = a.id + '>' + best.b.id;
if (!seen.has(key)) {
seen.add(key);
out.push({ aId: a.id, bId: best.b.id, gapMm: best.gap, yMidMm: best.yMidMm,
xStartMm: a.xMm + a.widthMm, xEndMm: best.b.xMm });
}
}
}
return out;
};
WandExport.findVerticalNeighborGaps = function(frames) {
const out = [];
const seen = new Set();
for (const a of frames) {
let best = null;
for (const b of frames) {
if (a.id === b.id) continue;
const gap = b.yMm - (a.yMm + a.heightMm);
if (gap < 0.1) continue;
const ovL = Math.max(a.xMm, b.xMm);
const ovR = Math.min(a.xMm + a.widthMm, b.xMm + b.widthMm);
const ov  = ovR - ovL;
if (ov <= 0) continue;
const minW = Math.min(a.widthMm, b.widthMm);
if (ov / minW < 0.2) continue;
if (!best || gap < best.gap) {
best = { b, gap, xMidMm: (ovL + ovR) / 2 };
}
}
if (best) {
const key = a.id + 'v' + best.b.id;
if (!seen.has(key)) {
seen.add(key);
out.push({ aId: a.id, bId: best.b.id, gapMm: best.gap, xMidMm: best.xMidMm,
yStartMm: a.yMm + a.heightMm, yEndMm: best.b.yMm });
}
}
}
return out;
};
WandExport.findBlueprintGapDimensions = function(frames) {
return {
horizontal: WandExport.findHorizontalNeighborGaps(frames),
vertical:   WandExport.findVerticalNeighborGaps(frames),
};
};
WandExport.stripSizes = function (layout) {
const w = q => q.widthMm.toFixed(0), h = layout.strips[0].heightMm.toFixed(0), runs = [];
for (const q of layout.strips) { const last = runs[runs.length - 1]; if (last && last.w === w(q)) last.to = q.index; else runs.push({ w: w(q), from: q.index, to: q.index }); }
const name = u => (u.from === u.to ? `Bahn ${u.from}: ` : `Bahn ${u.from} bis ${u.to}: je `);
return runs.length < 4 ? runs.map(u => `${name(u)}${u.w} × ${h} mm`).join('\n') : `Alle Bahnen sind ${h} mm hoch. Ihre Breite: ${runs.map(u => `${name(u)}${u.w} mm`).join(', ')}.`;
};
WandExport.barText = function (feet, strips, size) {
const there = feet.filter(Boolean), without = feet.flatMap((f, i) => (f ? [] : [i + 1]));
if (!there.length) return strips
? ['Nach dem Druck die Grösse jeder Bahn messen. Sie steht unten in der Nachricht. Stimmt sie nicht: nicht verwenden.', 'After printing, measure the size of every strip. It is in the message below.', 'Nach dem Druck bitte kurz prüfen, ob die Grösse jeder Bahn stimmt.']
: [`Nach dem Druck das ganze Blatt messen: genau ${size}. Sonst nicht verwenden.`, `After printing, measure the whole sheet: exactly ${size}.`, `Nach dem Druck bitte kurz prüfen, ob das Blatt genau ${size} gross ist.`];
const list = without.length > 1 ? `${without.slice(0, -1).join(', ')} und ${without[without.length - 1]}` : `${without[0]}`, en = without.length > 1 ? `strips ${list.replace(' und ', ' and ')}` : `strip ${list}`;
const miss = without.length ? [` Auf Bahn ${list} ist kein Platz dafür.`, ` There is no room for it on ${en}.`] : ['', ''];
if (there.every(f => f.usual)) return [`Nach dem Druck den Balken unten links messen: genau 10 cm. Sonst nicht verwenden.${miss[0]}`, `After printing, measure the bar at the bottom left: exactly 10 cm.${miss[1]}`, `Nach dem Druck bitte kurz prüfen, ob der Kontrollbalken unten links genau 10 cm lang ist.${miss[0]}`];
return [`Nach dem Druck den schwarz-weissen Balken messen: genau 10 cm. Sonst nicht verwenden.${miss[0]}`, `After printing, measure the black and white bar: exactly 10 cm.${miss[1]}`, `Nach dem Druck bitte kurz prüfen, ob der schwarz-weisse Kontrollbalken genau 10 cm lang ist.${miss[0]}`];
};
WandExport.createPrintShopOrderMessage = function(widthMm, heightMm, lang = 'de', layout = null, bar = '') {
const wIn = WandExport.mmToInch(widthMm).toFixed(1);
const hIn = WandExport.mmToInch(heightMm).toFixed(1);
if (lang === 'en') {
return `Hi

I need this PDF printed as a 1:1 wall mounting template.

Please print it at actual size / 100%.
Please do not scale, shrink, enlarge, or fit it to a page format.

The final printed size should be:
${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm
${wIn} × ${hIn} in

After printing, please check that the scale bar at the bottom left is exactly 10 cm long.

A simple black and white print on matte 80-120 gsm paper is enough.
No photo paper needed.
No bleed required.

Thank you.`;
}
return `Hallo

Ich möchte dieses PDF als 1:1-Bohrschablone für eine Bilderwand drucken lassen.

Bitte in Originalgrösse / 100 % drucken.
Bitte nicht skalieren, nicht verkleinern, nicht vergrössern und nicht an ein Papierformat anpassen.

${layout ? `Das PDF hat ${layout.stripCount} Bahnen, jede ist eine Seite:
${WandExport.stripSizes(layout)}` : `Das finale Druckformat soll sein:
${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm
${wIn} × ${hIn} Zoll`}

${bar || 'Nach dem Druck bitte kurz prüfen, ob der Kontrollbalken unten links genau 10 cm lang ist.'}

Ein einfacher Schwarz-Weiss-Druck auf mattem Papier mit ca. 80-120 g/m² reicht vollkommen aus.
Kein Fotopapier nötig.
Kein Beschnitt nötig.

Vielen Dank.`;
};
WandExport.renderPrintShopInstructionPage = async function (pdfDoc, widthMm, heightMm, options = {}) {
const kit = options.kit || await WandExport.typeKit(pdfDoc), S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(pdfDoc, kit, 'Für die *Druckerei*');
const strips = options.stripLayout && options.stripLayout.stripCount > 1 ? options.stripLayout : null;
const bar = WandExport.barText(options.feet || [{ usual: true }], !!strips, `${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm`);
let y = 116;
kit.box(page, S.m, y, cw, 78, S.yellow, 16);
kit.text(page, `${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm`, S.m + 18, y + 41, { size: 32, track: -0.05 });
kit.text(page, `${strips ? `${strips.stripCount} Bahnen zusammengelegt, Originalgrösse  ·  ${strips.stripCount} strips laid together, 1:1` : 'Endformat, Originalgrösse  ·  final size, 1:1'}  ·  ${WandExport.mmToInch(widthMm).toFixed(1)} × ${WandExport.mmToInch(heightMm).toFixed(1)} in`, S.m + 18, y + 62, { size: 10 });
y = WandExport.sheetSteps(kit, page, y + 106, [
['Mit 100 % drucken. Nicht skalieren, nicht an ein Format anpassen.', 'Print at 100 %. Do not scale, do not fit to page.'],
['Mattes Papier, 80 bis 120 g/m². Schwarz-Weiss reicht, kein Beschnitt.', 'Matte paper, 80 to 120 gsm. Black and white is fine, no bleed.'],
bar.slice(0, 2),
...(strips ? [[`Die Schablone hat ${strips.stripCount} Bahnen für eine Rolle von ${Math.round(strips.rollWidthMm)} mm. Jede Bahn ist eine Seite.`, `${strips.stripCount} strips for a roll of ${Math.round(strips.rollWidthMm)} mm, one page each.`]] : []),
]) + 8;
if (options.placement) {
const p = options.placement, inch = options.units === 'imperial', num = cm => (inch ? _ioWith(cm * 10, 'imperial') : `${cm.toFixed(1)} cm`).replace(/ /g, '\u00a0');
kit.text(page, 'So kommt sie an die Wand', S.m, y, { size: 15, track: -0.035 }); y += 12;
let tx = S.m, h = 0;
if (options.model) {
const m = options.model, w = 210, k = Math.min(w / m.wall.widthMm, 128 / m.wall.heightMm), ox = S.m + (w - m.wall.widthMm * k) / 2;
h = WandExport.drawWallPlan(kit, page, m, S.m, y, w, 128, { focus: '-' });
kit.box(page, ox + p.originXcm * 10 * k, y + p.originYcm * 10 * k, p.widthCm * 10 * k, p.heightCm * 10 * k, 'none', 0, `stroke="${S.blue}" stroke-width="1.2" stroke-dasharray="4 2"`);
tx += w + 18;
}
let ty = y + 10;
for (const t of [`Linke obere Ecke der Schablone: ${num(p.originXcm)} ${WandExport.sides(options.model).left}, ${options.model && WandExport.slopeAt(options.model, p.originXcm * 10) ? `${num(options.model.wall.heightMm / 10 - p.originYcm)} vom Boden` : `${num(p.originYcm)} von der Decke`}.`, WandExport.say('Mit Malerklebeband locker befestigen, waagrecht ausrichten. Zwei Masse nachmessen.', 'Mit Klebeband locker befestigen, mit der Wasserwaage ausrichten. Zwei Masse nachprüfen.'),
strips ? (WandBrand.studio() ? 'Mit Bahn 1 links beginnen. Die nächste so auflegen, dass die grünen Kreuze genau übereinander liegen.' : 'Mit Bahn 1 links beginnen. Die nächste so auflegen, dass die blauen Kreuze genau übereinander liegen.') : '', options.strategyLabel ? `Format: ${options.strategyLabel}.` : '', WandExport.hookText(options.model, options.units), ...(options.model ? [WandExport.overlapNote(options.model), WandExport.railText(options.model)] : [])].filter(Boolean)) {
for (const l of kit.wrap(t, S.w - S.m - tx, { size: 10 })) { kit.text(page, l, tx, ty, { size: 10 }); ty += 13; } ty += 5;
}
y = Math.max(y + h, ty) + 24;
}
const lines = WandExport.createPrintShopOrderMessage(widthMm, heightMm, 'de', strips, bar[2]).split('\n').flatMap(l => (l ? kit.wrap(l, cw - 32, { size: 8.6 }) : [''])).filter((l, i, all) => l || all[i - 1]);
const lead = Math.min(11, (S.h - 44 - y - 40) / lines.length);
kit.box(page, S.m, y - 6, cw, lines.length * lead + 36, S.pale, 14);
kit.text(page, 'Nachricht zum Kopieren', S.m + 16, y + 12, { size: 10, font: 'bold' });
lines.forEach((l, i) => { if (l) kit.text(page, l, S.m + 16, y + 27 + i * lead, { size: Math.min(8.6, lead * 0.85) }); });
if (!options.kit) kit.finish();
};
WandExport.drawTemplateSheet = function (kit, page, model, rows, minX, minY, units) {
const { mmToPt } = WandExport, S = WandExport.SHEET, W = page.getWidth(), H = page.getHeight(), u = units === 'imperial' ? '' : 'cm', len = mm => `${_ioWith(mm, units)}`;
const X = mm => mmToPt(mm - minX), Y = mm => mmToPt(mm - minY), wall = model.wall, live = WandZones.list(WandExport.sourceOf(model));
const line = (x1, y1, x2, y2, color, width, dash = '') => kit.svg(page, `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`);
const busy = [], holes = [], write = (t, x, y, o) => { kit.text(page, t, x, y, o); busy.push(WandExport.textBox(kit, t, x, y, o)); };
const x0 = Math.max(0, X(0)), x1 = Math.min(W, X(wall.widthMm)), y0 = Math.max(0, Y(0)), y1 = Math.min(H, Y(wall.heightMm));
for (let mm = 0; mm <= wall.widthMm; mm += 100) if (X(mm) >= 0 && X(mm) <= W) line(X(mm), y0, X(mm), y1, mm % 500 ? '#e6e7ec' : '#c3c5ce', mm % 500 ? 0.4 : 0.7);
for (let mm = 0; mm <= wall.heightMm; mm += 100) if (Y(mm) >= 0 && Y(mm) <= H) line(x0, Y(mm), x1, Y(mm), mm % 500 ? '#e6e7ec' : '#c3c5ce', mm % 500 ? 0.4 : 0.7);
kit.box(page, X(0), Y(0), mmToPt(wall.widthMm), mmToPt(wall.heightMm), 'none', 0, `stroke="${S.ink}" stroke-width="1.4"`);
for (const z of live) for (const l of WandZones.cableLanes(z, { width: wall.widthMm / 10, height: wall.heightMm / 10 })) {
kit.box(page, X(l.x * 10), Y(l.y * 10), mmToPt(l.width * 10), mmToPt(l.height * 10), 'none', 0, `stroke="#8a5a00" stroke-width="0.8" stroke-dasharray="2 5"`);
write('mögliche Leitung', Math.max(6, X(l.x * 10)) + 5, Math.max(6, Y(l.y * 10)) + 14, { size: 10, color: '#8a5a00' });
}
for (const z of live) {
const l = WandZones.flueLane(z, { width: wall.widthMm / 10, height: wall.heightMm / 10 });
if (!l) continue;
kit.box(page, X(l.x * 10), Y(l.y * 10), mmToPt(l.width * 10), mmToPt(l.height * 10), 'none', 0, `stroke="${WandZones.FLUE_COLOR}" stroke-width="0.8" stroke-dasharray="2 5"`);
write('möglicher Kaminzug', Math.max(6, X(l.x * 10)) + 5, Math.max(6, Y(l.y * 10)) + 28, { size: 10, color: WandZones.FLUE_COLOR });
}
for (const z of model.zones || []) {
kit.box(page, X(z.xMm), Y(z.yMm), mmToPt(z.widthMm), mmToPt(z.heightMm), '#ffffff', 0, `stroke="${S.quiet}" stroke-width="0.9" stroke-dasharray="7 4"`);
const from = Math.max(0, X(z.xMm)) + 8, room = Math.min(W, X(z.xMm + z.widthMm)) - from - 6;
const free = !model.frames.some(f => X(f.xMm) < from + room && X(f.xMm + f.widthMm) > from && f.yMm < z.yMm + 12 && f.yMm + f.heightMm > z.yMm);
if (room > 50 && free) write(kit.fit(`${z.label}, ${_ioLen(z.widthMm, units)} × ${len(z.heightMm)}`, room, { size: 12 }), from, Math.max(6, Y(z.yMm)) + 18, { size: 12, color: S.quiet });
}
const step = new Map(), risky = WandExport.risks(rows); for (const r of rows) { if (!step.has(r.frameId)) step.set(r.frameId, r.step); }
for (const f of model.frames) {
const round = f.shape === 'circle' || f.shape === 'oval', a = [X(f.xMm), Y(f.yMm), mmToPt(f.widthMm), mmToPt(f.heightMm)], at = `fill="#ffffff" stroke="${S.ink}" stroke-width="1.4"${f.sizeAssumed ? ' stroke-dasharray="12 6"' : ''}`;
kit.svg(page, round ? `<ellipse cx="${a[0] + a[2] / 2}" cy="${a[1] + a[3] / 2}" rx="${a[2] / 2}" ry="${a[3] / 2}" ${at}/>` : `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" ${at}/>`);
}
const names = [], crosses = WandExport.printItems(model).flatMap(f => WandExport.knownHoles(f)).map(d => [X(d.absXMm - 8), Y(d.absYMm - 8), X(d.absXMm + 8), Y(d.absYMm + 8)]), box = f => [X(f.xMm), Y(f.yMm), X(f.xMm + f.widthMm), Y(f.yMm + f.heightMm)];
for (const [n, f] of model.frames.entries()) {
const a = [X(f.xMm), Y(f.yMm), mmToPt(f.widthMm), mmToPt(f.heightMm)], meet = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3], pile = model.frames.some(q => q !== f && meet(box(f), box(q)));
const from = Math.max(0, a[0]), seen = Math.min(W, a[0] + a[2]) - from, size = Math.min(26, a[2] * 0.14, a[3] * 0.14, seen * 0.14);
if (seen < 60) continue;
const under = [step.has(f.id) ? `Nr. ${step.get(f.id)}` : '', WandExport.fillIn() && f.sizeAssumed ? '' : `${_ioLen(f.widthMm, units)} × ${len(f.heightMm)}`].filter(Boolean).join(', ');
const half = Math.max(Math.min(seen - 16, kit.width(f.name, { size, font: 'bold', track: -0.03 })) / 2 + 4, Math.min(seen / 2 - 5, kit.width(under, { size: size * 0.6 }) / 2 + 4));
let mid = from + seen / 2, ty = a[1] + a[3] * 0.62;
if (pile) {
const lie = (x, y) => [x - half, y - size, x + half, y + size * 1.3], cost = (x, y) => [...names, ...crosses].filter(q => meet(q, lie(x, y))).length * 10 + model.frames.slice(n + 1).filter(q => meet(box(q), lie(x, y))).length * 3;
let best = cost(mid, ty);
const room = Math.max(0, seen / 2 - half - 6), x0 = mid;
for (const v of [0.62, 0.75, 0.88, 0.5, 0.38, 0.26, 0.94, 0.12]) for (const u of [0, -0.5, 0.5, -1, 1]) { const x = x0 + u * room, y = Math.max(a[1] + size + 6, Math.min(a[1] + a[3] - size * 1.3 - 6, a[1] + a[3] * v)), c = cost(x, y); if (c < best) [best, mid, ty] = [c, x, y]; }
names.push(lie(mid, ty)); kit.box(page, mid - half, ty - size, 2 * half, size * 2.3, '#ffffff');
}
kit.text(page, kit.fit(f.name, seen - 16, { size, font: 'bold', track: -0.03 }), mid, ty, { size, font: 'bold', track: -0.03, align: 'center' });
kit.text(page, kit.fit(under, seen - 10, { size: size * 0.6 }), mid, ty + size, { size: size * 0.6, color: S.quiet, align: 'center' });
const why = WandExport.noCrossText(f), ws = Math.max(9, size * 0.6);
busy.push(WandExport.textBox(kit, kit.fit(f.name, seen - 16, { size, font: 'bold', track: -0.03 }), mid, ty, { size, font: 'bold', track: -0.03, align: 'center' }), [pile ? mid - half : from + 5, ty + size * 0.4, pile ? mid + half : from + seen - 5, ty + size * (why ? 3.4 : 1.2)]);
if (why) kit.wrap(why, seen - 16, { size: ws, font: 'bold' }).forEach((l, i) => kit.text(page, l, mid, ty + size * 1.9 + i * ws * 1.25, { size: ws, font: 'bold', color: S.alarm, align: 'center' }));
}
const gaps = WandExport.findBlueprintGapDimensions(model.frames);
const dim = (xa, ya, xb, yb) => { const v = xa === xb; line(xa, ya, xb, yb, S.blue, 0.8); busy.push(Object.assign([Math.min(xa, xb) - 1, Math.min(ya, yb) - 1, Math.max(xa, xb) + 1, Math.max(ya, yb) + 1], { thin: true })); for (const [x, y] of [[xa, ya], [xb, yb]]) v ? line(x - 4, y, x + 4, y, S.blue, 0.8) : line(x, y - 4, x, y + 4, S.blue, 0.8); };
const tag = (t, x, y) => { const w = kit.width(t, { size: 9.5, font: 'bold' }) + 8; kit.box(page, x - w / 2, y - 10, w, 14, '#ffffff', 3); busy.push([x - w / 2, y - 10, x + w / 2, y + 4]); kit.text(page, t, x, y, { size: 9.5, font: 'bold', color: S.blue, align: 'center' }); };
for (const g of gaps.horizontal) if (g.gapMm >= 1) { dim(X(g.xStartMm), Y(g.yMidMm), X(g.xEndMm), Y(g.yMidMm)); tag(len(g.gapMm), (X(g.xStartMm) + X(g.xEndMm)) / 2, Y(g.yMidMm) - 9); }
for (const g of gaps.vertical) if (g.gapMm >= 1) { dim(X(g.xMidMm), Y(g.yStartMm), X(g.xMidMm), Y(g.yEndMm)); tag(len(g.gapMm), X(g.xMidMm) + kit.width(len(g.gapMm), { size: 9.5, font: 'bold' }) / 2 + 12, (Y(g.yStartMm) + Y(g.yEndMm)) / 2 + 4); }
const items = WandExport.printItems(model), b = WandExport.getCompositionBounds(items), far = WandExport.getWallMarginsForBounds(b, wall), side = WandExport.getCompositionBounds(items.filter(f => f.xMm - b.minX < 0.5)), top = Y(b.minY) - 20, left = X(b.minX) - 20, o = { size: 11, font: 'bold' };
const la = Math.max(4, X(0)), ra = Math.min(W - 4, X(wall.widthMm)), ta = Math.max(4, Y(0)), ba = Math.min(H - 4, Y(wall.heightMm));
if (X(b.minX) - la > 12 && top > 14) { dim(la, top, X(b.minX), top); write(len(far.leftMm), la, top - 21, o); write(WandExport.sides(model).leftWall, la, top - 8, { size: 10 }); }
if (ra - X(b.maxX) > 12 && X(b.maxX) < W && top > 14) { dim(X(b.maxX), top, ra, top); write(len(far.rightMm), ra, top - 21, { ...o, align: 'right' }); write(WandExport.sides(model).rightWall, ra, top - 8, { size: 10, align: 'right' }); }
if (left > 40) {
const cut = WandExport.slopeAt(model, side.minX), up = Math.max(ta, Y(cut));      // under a slope the way up ends there (BR-5)
if (Y(side.minY) - up > 12 && WandExport.slopeSure(model, side.minX)) { dim(left, up, left, Y(side.minY)); write(len(side.minY - cut), left - 8, Math.max(ta + 34, top + 14), { ...o, align: 'right' }); write(cut ? 'zur Schräge' : 'zur Decke', left - 8, Math.max(ta + 34, top + 14) + 13, { size: 10, align: 'right' }); }
if (ba - Y(side.maxY) > 12) { dim(left, Y(side.maxY), left, ba); write(len(wall.heightMm - side.maxY), left - 8, Y(side.maxY) + 14, { ...o, align: 'right' }); write('zum Boden', left - 8, Y(side.maxY) + 27, { size: 10, align: 'right' }); }
}
for (const f of WandExport.printItems(model)) for (const [i, d] of WandExport.knownHoles(f).entries()) {
const x = X(d.absXMm), y = Y(d.absYMm); if (x < -mmToPt(8) || x > W + mmToPt(8)) continue;                   // nothing of the cross is on this sheet: the next one has it
const t = `${_ioLen(d.fromLeftWallMm, units)} ${WandExport.sides(model).left}`, t2 = `${len(d.fromFloorMm)} vom Boden`, right = x + 28 + kit.width(t2, { size: 9 }) > Math.min(W - 6, X(f.xMm + f.widthMm)), tx = right ? x - 28 : x + 28, al = right ? 'right' : 'left';
const risk = risky.get(f.id) || risky.get(`${f.id}:${i}`), red = { size: 9, color: S.alarm };
holes.push({ x, y, side: right ? -1 : 1, no: step.get(f.id), pile: WandExport.inPile(model, f), noDrill: f.noDrill, labels: [WandExport.holeLabel(kit, page, [...(step.has(f.id) && WandExport.inPile(model, f) ? [{ t: `Nr. ${step.get(f.id)}`, ...red, font: 'bold' }] : []), { t, ...red }, { t: t2, ...red }, ...WandExport.elsewhereLines(f, red)], 11, [tx, y + 14, al], true), ...(risk ? [WandExport.holeLabel(kit, page, [{ t: WandExport.riskLabel(risk), ...red, font: 'bold' }], 11, [x, y + (f.elsewhere ? 64 : 42), 'center'], true)] : [])] });
}
const all = WandExport.getCompositionBounds(WandExport.printBoxes(model)), area = { top: Y(all.minY), bottom: Y(all.maxY) };      // the crosses, too: one can lie above its picture
const foot = WandExport.sheetFoot(model, { wMm: W * 25.4 / 72, hMm: H * 25.4 / 72, minX, minY });
if (foot) busy.push(foot.box);
WandExport.drawHoles(kit, page, holes, busy, [6, 6, W - 6, H - 6], 12);
return Object.assign(area, { holes, foot });
};
WandExport.templateHoles = model => WandExport.printItems(model).flatMap(WandExport.knownHoles);
WandExport.sheetFoot = function (model, { wMm, hMm, minX, minY }) {
const { mmToPt } = WandExport, W = mmToPt(wMm), H = mmToPt(hMm), w = Math.min(W - 24, 560), h = 96, X = mm => mmToPt(mm - minX), Y = mm => mmToPt(mm - minY), E = 0.01;
const all = WandExport.getCompositionBounds(WandExport.printBoxes(model)), low = H - Y(all.maxY), usual = low >= 104 || low >= Y(all.minY) ? H - 104 : 4;
const arm = mmToPt(8) + 5, holes = WandExport.templateHoles(model).map(d => [X(d.absXMm) - arm, Y(d.absYMm) - arm, X(d.absXMm) + arm, Y(d.absYMm) + arm]).filter(q => q[2] > 0 && q[0] < W && q[3] > 0 && q[1] < H);
const free = (x, y) => x >= 12 - E && x + w <= W - 12 + E && y >= 4 - E && y + h <= H - 4 + E && !holes.some(q => x < q[2] - E && x + w > q[0] + E && y < q[3] - E && y + h > q[1] + E);
const at = (x, y) => ({ box: [x, y, x + w, y + h], usual: x === 12 && y === H - 104 });
if (free(12, usual)) return at(12, usual);
const boxes = model.frames.map(f => [X(f.xMm), Y(f.yMm), X(f.xMm + f.widthMm), Y(f.yMm + f.heightMm)]).filter(q => q[2] > 0 && q[0] < W);
const xs = new Set([12, W - 12 - w, ...holes.map(q => q[2]), ...boxes.flatMap(q => [q[0] + 2, q[2] - w - 2, q[2] + 2])]), ys = new Set([H - 104, 4, ...holes.flatMap(q => [q[3], q[1] - h]), ...boxes.flatMap(q => [q[1] - h - 2, q[1] + 2, q[3] - h - 2, q[3] + 2])]);
const over = (q, x, y) => Math.max(0, Math.min(q[2], x + w) - Math.max(q[0], x)) * Math.max(0, Math.min(q[3], y + h) - Math.max(q[1], y));
let best = null;
for (const y of ys) for (const x of xs) {
if (!free(x, y)) continue;
let c = x / 10 + Math.abs(y - (H - 104)) / 10;                        // at the bottom left when nothing else speaks
for (const q of boxes) {
const v = (q[3] - q[1]) * 0.12, mid = q[1] + (q[3] - q[1]) * 0.62;      // the name stands a little below the middle
for (const e of [[q[0], q[1], q[2], q[1] + 1], [q[0], q[3] - 1, q[2], q[3]], [q[0], q[1], q[0] + 1, q[3]], [q[2] - 1, q[1], q[2], q[3]]]) c += 5 * over(e, x, y);
c += over([q[0], mid - v, q[2], mid + v], x, y);
}
if (!best || c < best.c) best = { c, x, y };
}
return best && at(best.x, best.y);
};
WandExport.drawTemplateFoot = async function (kit, page, model, area, info, units) {
if (!area.foot) return;
const S = WandExport.SHEET, W = page.getWidth(), [x0, y, x1, y1] = area.foot.box, x = x0 + 12, right = x1 - 12;
kit.box(page, x0, y, x1 - x0, y1 - y, '#ffffff', 10);
await WandExport.sheetSign(kit, page, x, y + 10, 26);
if (model.room) kit.text(page, `Wand ${model.room.letter}`, right, y + 30, { size: 19, font: 'bold', track: -0.045, align: 'right' });     // which wall of the room: large, a strip is narrow
kit.text(page, kit.fit(info, Math.min(W - 60, 536), { size: 10 }), x, y + 54, { size: 10, color: S.quiet });
WandExport.drawPrintBar(kit, page, x, y + 70, 'metric');
const hook = model.frames.some(f => WandExport.knownHoles(f).length) ? WandExport.hookText(model, units) : '', o = { size: 9, font: 'bold', align: 'right' }, de = 'Mit 100 % drucken, nicht skalieren', both = `${de}  ·  Print at actual size`;
if (hook) kit.text(page, hook, right, y + 90, o);
kit.text(page, hook && x + kit.width(both, { size: 9 }) + 14 > right - kit.width(hook, o) ? de : both, x, y + 90, { size: 9 });       // a strip can be narrow
};
WandExport.renderPrintShopPdf = async function(exportModel, options = {}) {
await WandExport.ensurePdfLib();
const { PDFDocument } = PDFLib;
const { mmToPt } = WandExport;
const { paddingMm = WandExport.PRINTSHOP_PADDING_MM, formatId = 'auto', includeInstructionPage = true, customRollWidthMm } = options;
if (formatId === 'ROLL_CUSTOM' && !WandExport.isValidCustomRollWidthMm(customRollWidthMm)) {
throw new Error(WandExport.rollText());
}
const model = exportModel;      // see the head of this file: no printer correction here
const paper = model.frames && WandExport.printItems(model).length ? WandExport.printShopPlan(model, formatId, customRollWidthMm, paddingMm) : null;
if (!paper) throw new Error(WandExport.say('Kein Bild an der Wand. Platzier zuerst eins.', 'Keine Bilder zu exportieren.'));
if (!paper.fits) throw new Error(WandExport.tooSmallText(paper));      // a page with something cut off is no template
const { bounds, layout } = paper;
const pdfDoc = await PDFDocument.create();
const kit = await WandExport.typeKit(pdfDoc), units = options.units === 'imperial' ? 'imperial' : 'metric';
pdfDoc.setTitle(WandExport.say('Schablone 1:1', 'Druckerei-Schablone')); pdfDoc.setCreator(WandBrand.name); pdfDoc.setLanguage('de');
const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true });
const feet = (layout ? layout.strips : [{ widthMm: paper.wMm, heightMm: paper.hMm, minX: bounds.minX, minY: bounds.minY }]).map(q => WandExport.sheetFoot(model, { wMm: q.widthMm, hMm: q.heightMm, minX: q.minX, minY: q.minY }));
if (includeInstructionPage) await WandExport.renderPrintShopInstructionPage(pdfDoc, paper.wMm, paper.hMm, { units, feet, placement: paper.placement, strategyLabel: paper.label, stripLayout: layout, model, kit });
if (options.includeCheckReport && typeof WandExport.appendCheckReportPages === 'function') {
await WandExport.appendCheckReportPages(pdfDoc, exportModel,
{ units, selectedOnly: options.selectedOnly, kit });
}
if (options.includeInstallSheet && typeof WandExport.appendInstallSheetPages === 'function') {
await WandExport.appendInstallSheetPages(pdfDoc, exportModel,
{ units, order: options.installOrder, country: options.country, kit });
}
const a4 = pdfDoc.getPages(), foot = () => WandExport.sheetFooters(kit, a4, model, units, pdfDoc.getPageCount());       // numbered once the large sheets are there too
const s = WandExport.sourceOf(model) || {}, plan = model.plan || {}, open = plan.counts ? model.frames.length - plan.counts.measured - (plan.counts.standing || 0) - (plan.counts.glued || 0) - (plan.counts.hung || 0) - (plan.counts['edge-only'] || 0) : 0, short = open > 0 ? WandExport.say(open === 1 ? '1 Bild ohne gemessenen Aufhänger' : `${open} Bilder ohne gemessenen Aufhänger`, `${open} ${open === 1 ? 'Aufhängung' : 'Aufhängungen'} nicht gemessen`) : '';      // a picture on a ledge needs none, nor does one that hangs
const name = s.project && s.project.currentProjectName, stairs = s.wall && s.wall.type === 'staircase' ? 'Treppenlinie nicht eingezeichnet' : '';
const info = [model.wall.plannedMm ? `Wand mit ${_ioWith(model.wall.widthMm, units)} gemessen` : '', name && name !== 'Unbenanntes Projekt' && WandExport.writable(name) ? name : '', model.variant && WandExport.writable(model.variant.name) ? model.variant.name : '', new Date().toLocaleDateString('de-CH'), short, stairs].filter(Boolean).join('  ·  ');
const sheets = [], S = WandExport.SHEET, sheet = (wMm, hMm, minX, minY) => {
const page = pdfDoc.addPage([mmToPt(wMm), mmToPt(hMm)]), area = WandExport.drawTemplateSheet(kit, page, model, rows, minX, minY, units);
sheets.push({ page, minX, minY, holes: area.holes });
return [page, area];
};
for (const strip of layout ? layout.strips : []) {
const [page, area] = sheet(strip.widthMm, strip.heightMm, strip.minX, strip.minY), H = page.getHeight();
await WandExport.drawTemplateFoot(kit, page, model, area, `Bahn ${strip.index} von ${strip.count}, 1:1  ·  Beginnt ${_ioWith(strip.minX, units)} ${WandExport.sides(model).left}  ·  ${info}`, units);
for (const x of [strip.overlapLeftMm ? strip.overlapLeftMm : 0, strip.overlapRightMm ? strip.widthMm - strip.overlapRightMm : 0].filter(Boolean)) kit.svg(page, `<path d="M${mmToPt(x)} 0L${mmToPt(x)} ${H}" fill="none" stroke="${S.blue}" stroke-width="0.7" stroke-dasharray="6 4"/>`);
for (const x of WandExport.stripMarks(strip)) for (const t of [0.12, 0.5, 0.8]) kit.svg(page, `<circle cx="${mmToPt(x - strip.minX)}" cy="${H * t}" r="${mmToPt(1.2)}" fill="none" stroke="${S.blue}" stroke-width="0.7"/><path d="M${mmToPt(x - strip.minX - 2.3)} ${H * t}L${mmToPt(x - strip.minX + 2.3)} ${H * t}M${mmToPt(x - strip.minX)} ${H * t - mmToPt(6)}L${mmToPt(x - strip.minX)} ${H * t + mmToPt(6)}" fill="none" stroke="${S.blue}" stroke-width="0.7"/>`);
}
if (!layout) {
const [page, area] = sheet(paper.wMm, paper.hMm, bounds.minX, bounds.minY);
await WandExport.drawTemplateFoot(kit, page, model, area, `${WandExport.say('Schablone', plan.title || 'Bohrplan')} 1:1  ·  ${info}`, units);
}
const off = WandExport.offPaper(model, sheets);
if (off.length) throw new Error(`Es gibt keine Datei, weil nicht alles auf dem Papier wäre: ${off.join(', ')}. ${WandExport.say('Nimm', 'Wähle')} ein anderes Format.`);
foot(); kit.finish();
return await pdfDoc.save();
};
WandExport.stripMarks = strip => [strip.overlapLeftMm ? strip.minX + strip.overlapLeftMm / 2 : null, strip.overlapRightMm ? strip.maxX - strip.overlapRightMm / 2 : null].filter(x => x != null);
