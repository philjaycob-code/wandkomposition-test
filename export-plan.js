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
kit.text(page, kit.fit([name === 'Unbenanntes Projekt' ? '' : name, new Date().toLocaleDateString('de-CH')].filter(Boolean).join('  ·  '), 260, { size: 9 }), S.w - S.m, 45, { size: 9, color: S.quiet, align: 'right' });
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
WandExport.sheetFooters = function (kit, pages, model, total = pages.length) {
const S = WandExport.SHEET, wall = WandExport.sides(model).foot;          // which wall of a room this sheet is for
pages.forEach((p, i) => {
if (wall) kit.text(p, kit.fit(wall, 250, { size: 7.5, font: 'bold' }), S.w / 2 + 40, S.h - 24, { size: 7.5, font: 'bold', align: 'center' });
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
if (second) { kit.text(page, second, S.m + 26, y - 1, { size: 9, color: S.quiet }); y += 12; }
y += 9;
});
return y;
};
WandExport.drawFramed = async function (kit, page, f, x, y, k, src) {
src = src || window.state;
const live = src.frames.find(q => q.id === f.id) || {}, type = (live.frameTypeId && (src.frameTypes || []).find(t => t.id === live.frameTypeId)) || null;
const round = f.shape === 'circle' || f.shape === 'oval', w = f.widthMm * k, h = f.heightMm * k;
const bar = Math.min(((type && type.profileCm) || 2) * 10 * k, w / 4, h / 4), wood = (window.WandCard && WandCard.moulding(live)) || '#2b2b2e';
const shape = (d, dx, dy, fill, extra = '') => kit.svg(page, round ? `<ellipse cx="${x + w / 2 + dx}" cy="${y + h / 2 + dy}" rx="${w / 2 - d}" ry="${h / 2 - d}" fill="${fill}" ${extra}/>` : `<rect x="${x + d + dx}" y="${y + d + dy}" width="${w - 2 * d}" height="${h - 2 * d}" fill="${fill}" ${extra}/>`);
shape(0, 0.8, 1.4, '#000000', 'opacity="0.16"'); shape(0, 0, 0, wood); shape(bar, 0, 0, '#ffffff');
const url = typeof getFrameImageUrl === 'function' ? getFrameImageUrl(live) : null;
const mat = window.WandCard && !round ? WandCard.board(live) : null, in_ = mat ? Math.min(mat.inset * 10 * k, w / 2 - 2, h / 2 - 2) : bar, edge = mat ? Math.min(mat.bar * 10 * k, in_) : bar;
if (mat) { shape(0, 0, 0, wood); shape(edge, 0, 0, mat.colour); shape(in_, 0, 0, '#ffffff'); }
if (url) return kit.picture(page, url, x + in_, y + in_, w - 2 * in_, h - 2 * in_, { round });
kit.text(page, kit.fit(f.name, w - 2 * in_ - 4, { size: 7 }), x + w / 2, y + h / 2 + 2.5, { size: 7, color: WandExport.SHEET.quiet, align: 'center' });
return false;
};
WandExport.drawTarget = function (kit, page, x, y, r, arm, color = WandExport.SHEET.alarm) {
kit.svg(page, `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" stroke="${color}" stroke-width="1.4"/><path d="M${x - arm} ${y}L${x - 1.6} ${y}M${x + 1.6} ${y}L${x + arm} ${y}M${x} ${y - arm}L${x} ${y - 1.6}M${x} ${y + 1.6}L${x} ${y + arm}" fill="none" stroke="${color}" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="0.5" fill="${color}"/>`);
};
WandExport.noDrillSize = (kit, size) => ({ w: kit.width(WandExport.noDrillText({ noDrill: true }), { size, font: 'bold' }) + size * 1.1, h: size * 1.5 });
WandExport.drawNoDrill = function (kit, page, x, y, size = 8) {
const { w, h } = WandExport.noDrillSize(kit, size);
kit.box(page, x, y, w, h, WandExport.SHEET.ink, h * 0.25);
kit.text(page, WandExport.noDrillText({ noDrill: true }), x + size * 0.55, y + h / 2 + size * 0.35, { size, font: 'bold', color: '#ffffff' });
};
WandExport.drawNoDrillRing = function (kit, page, points, half = 6) {
const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x = Math.min(...xs) - half, y = Math.min(...ys) - half;
kit.box(page, x, y, Math.max(...xs) + half - x, Math.max(...ys) + half - y, 'none', 0, `stroke="${WandExport.SHEET.ink}" stroke-width="1.5"`);
};
WandExport.noDrillSpot = function (x, y, w, h, arm, side, busy, area) {
const beside = s => (s > 0 ? x + arm + 4 : x - arm - 4 - w);
let best = null;
for (let k = 0; k <= 24; k++) for (const top of [y + 2 + k * 4, y - h - 2 - k * 4]) for (const left of [beside(side), beside(-side), x - w / 2]) {
const r = [left, top, left + w, top + h];
if (r[0] < area[0] || r[1] < area[1] || r[2] > area[2] || r[3] > area[3]) continue;
const cost = busy.reduce((n, b) => n + Math.max(0, Math.min(r[2], b[2]) + 1.5 - Math.max(r[0], b[0]) + 1.5) * Math.max(0, Math.min(r[3], b[3]) + 1.5 - Math.max(r[1], b[1]) + 1.5), 0);
if (!cost) return r;
if (!best || cost < best.cost) best = { cost, r };
}
return best ? best.r : [Math.max(area[0], Math.min(area[2] - w, beside(side))), Math.max(area[1], Math.min(area[3] - h, y + 2))].flatMap((v, i, a) => (i ? [v, a[0] + w, v + h] : [v]));
};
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
kit.svg(page, WandFurniture.frontSvg(z, x + z.x * 10 * k, y + z.y * 10 * k, z.width * 10 * k, z.height * 10 * k));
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
const stair = window.WandStairs && WandStairs.shape((WandExport.sourceOf(model) || {}).wall);
if (stair) {
kit.svg(page, `<polygon data-stair="steps" points="${stair.steps.map(([sx, sy]) => `${px(sx * 10)},${py(sy * 10)}`).join(' ')}" fill="#e6ddd0" stroke="#8f7c62" stroke-width="0.6"/>`);
const [a, b, c, d] = stair.line;
kit.svg(page, `<path data-stair="line" d="M${px(a * 10)} ${py(b * 10)}L${px(c * 10)} ${py(d * 10)}" fill="none" stroke="${S.ink}" stroke-width="0.8" stroke-dasharray="4 2"/>`);
if (stair.rail) kit.svg(page, `<path data-stair="rail" d="M${px(stair.rail[0] * 10)} ${py(stair.rail[1] * 10)}L${px(stair.rail[2] * 10)} ${py(stair.rail[3] * 10)}" fill="none" stroke="#5f5446" stroke-width="1.4"/>`);
}
for (const t of opts.studs ? WandExport.studsOf(model) : []) {
const a = [px((t.c - t.w / 2) * 10), y, Math.max(1, t.w * 10 * k), h];
if (t.found) kit.box(page, ...a, S.blue, 0, 'opacity="0.3"');
else { kit.box(page, ...a, S.blue, 0, 'opacity="0.07"'); kit.box(page, ...a, 'none', 0, `stroke="${S.blue}" stroke-width="0.6" stroke-dasharray="2.5 2" opacity="0.6"`); }
if (t.found) kit.text(page, _ioLen(t.c * 10, opts.units), a[0] + a[2] / 2 + 2, y + 8, { size: 6.5, color: S.blue });
}
kit.box(page, x, y, pw, h, 'none', 0, `stroke="${S.ink}" stroke-width="1.2"`);
for (const g of opts.guides || []) kit.svg(page, `<path d="M${px(g.mm)} ${y - 8}L${px(g.mm)} ${y + h}" fill="none" stroke="${g.color}" stroke-width="1.2" stroke-dasharray="5 3"/>`);
const frames = opts.focus ? null : WandExport.noDrillFrames(model, k), ring = q => (!q.noDrill ? 0 : frames ? frames.get(q.id) || 0 : 6);       // with a focus no other cross is drawn
const step = new Map(); for (const r of opts.rows || []) if (!step.has(r.frameId)) step.set(r.frameId, r.step);
for (const f of model.frames) {
const round = f.shape === 'circle' || f.shape === 'oval', a = [px(f.xMm), py(f.yMm), f.widthMm * k, f.heightMm * k];
const off = opts.focus && opts.focus !== f.id, paper = opts.focus === f.id ? S.yellow : f.hangs ? '#dfe1e8' : '#ffffff', edge = off ? '#b4b6c0' : S.ink;
const line = `fill="${paper}" stroke="${edge}" stroke-width="0.9"${WandExport.fillIn() && f.sizeAssumed ? ' stroke-dasharray="3 2"' : ''}`;
kit.svg(page, round ? `<ellipse cx="${a[0] + a[2] / 2}" cy="${a[1] + a[3] / 2}" rx="${a[2] / 2}" ry="${a[3] / 2}" ${line}/>` : `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" ${line}/>`);
if (step.has(f.id) && !opts.focus) {
const ys = WandExport.shownHoles(f).map(d => py(d.absYMm)), clear = ring(f) ? ring(f) + 1.5 : 4.5, low = ys.length ? Math.max(...ys) + clear : a[1], high = ys.length ? Math.min(...ys) - clear : a[1] + a[3];
const below = a[1] + a[3] - low >= high - a[1], [from, to] = below ? [low, a[1] + a[3]] : [a[1], high], size = Math.max(5, Math.min(16, (to - from) * 0.86, a[2] * 0.6));
const mid = !ring(f) || to - from >= size ? (from + to) / 2 : below ? low + size / 2 : high - size / 2;       // never on the frame, rather beyond the picture's edge
kit.text(page, step.get(f.id), a[0] + a[2] / 2, mid + size * 0.35, { size, font: 'bold', align: 'center' });
}
if (off) continue;
for (const d of WandExport.shownHoles(f)) {
const cx = px(d.absXMm), cy = py(d.absYMm);
kit.svg(page, `<circle cx="${cx}" cy="${cy}" r="2.3" fill="none" stroke="${S.alarm}" stroke-width="0.8"/><path d="M${cx - 4} ${cy}L${cx + 4} ${cy}M${cx} ${cy - 4}L${cx} ${cy + 4}" fill="none" stroke="${S.alarm}" stroke-width="0.8"/>`);
}
if (ring(f) && WandExport.shownHoles(f).length) WandExport.drawNoDrillRing(kit, page, WandExport.shownHoles(f).map(d => [px(d.absXMm), py(d.absYMm)]), ring(f));
}
for (const l of model.ledges || []) if (opts.focus === l.id) kit.box(page, px(l.xMm), py(l.yMm), l.widthMm * k, Math.max(3, l.heightMm * k), S.yellow, 0, `stroke="${S.ink}" stroke-width="0.9"`);
for (const l of model.ledges || []) if (!opts.focus || opts.focus === l.id) for (const d of l.drillPoints || []) {
const cx = px(d.absXMm), cy = py(d.absYMm);
kit.svg(page, `<circle cx="${cx}" cy="${cy}" r="1.6" fill="none" stroke="${S.alarm}" stroke-width="0.7"/><path d="M${cx - 3} ${cy}L${cx + 3} ${cy}M${cx} ${cy - 3}L${cx} ${cy + 3}" fill="none" stroke="${S.alarm}" stroke-width="0.7"/>`);
}
for (const l of model.ledges || []) if (ring(l) && l.drillPoints.length && (!opts.focus || opts.focus === l.id)) WandExport.drawNoDrillRing(kit, page, l.drillPoints.map(d => [px(d.absXMm), py(d.absYMm)]), Math.min(5, ring(l)));
return h;
};
WandExport.appendLookPage = async function (doc, kit, model, opts) {
const S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(doc, kit, null), u = opts.units === 'imperial' ? '' : 'cm';
WandExport.sheetTitle(kit, page, 'So kommt deine Idee', 104, 40);
WandExport.sheetTitle(kit, page, '*an die* Wand', 145, 40);
const ratio = model.wall.heightMm / model.wall.widthMm, top = 168, free = S.h - 92 - 14 - top, floor = 9, gap = 14;
const wants = opts.room !== false && window.Wand3D && Wand3D.snapshot && WandExport.sourceOf(model) === window.state,   /* the 3D picture shows the open wall */ most = wants ? free - 150 - gap - floor : free - floor, w = Math.min(cw, most / ratio);
const room = Math.min(cw * 0.6, free - w * ratio - floor - gap), shot = wants ? await Wand3D.snapshot(1600, Math.round(1600 * room / cw)) : null;
const h = await WandExport.drawWallLook(kit, page, model, S.m + (cw - w) / 2, top, w);
if (shot) await kit.picture(page, shot, S.m, top + h + gap, cw, room, { dpi: 220 });
const ys = model.frames.map(f => f.yMm), ye = model.frames.map(f => f.yMm + f.heightMm), unknown = (model.ledges || []).some(l => !l.drillPoints.length), holes = [...model.frames, ...(model.ledges || [])].reduce((n, f) => n + WandExport.shownHoles(f).length, 0), open = WandExport.openFrames(model).length, up = model.frames.filter(f => f.hangs).length;
const facts = [[S.yellow, S.ink, `${_ioLen(model.wall.widthMm, opts.units)} × ${_ioWith(model.wall.heightMm, opts.units)}`, 'deine Wand'],
[S.red, S.ink, `${model.frames.length} ${model.frames.length === 1 ? 'Bild' : 'Bilder'}`, open ? `bei ${open === model.frames.length && open > 1 ? 'allen' : open} fehlt noch ein Mass` : up && !holes ? (up === 1 ? 'hängt schon' : `${up} hängen schon`) : `${up ? `${up} ${up === 1 ? 'hängt' : 'hängen'}, ` : ''}${holes} ${holes === 1 ? 'Bohrloch' : 'Bohrlöcher'}${unknown && !up ? ', dazu die Leiste' : ''}`],
[S.blue, '#ffffff', `${_ioWith(model.wall.heightMm - (Math.min(...ys) + Math.max(...ye)) / 2, opts.units)}`, 'Mitte über dem Boden']];
const fw = (cw - 20) / 3, fy = S.h - 92;
facts.forEach(([bg, fg, big, small], i) => { const x = S.m + i * (fw + 10); kit.box(page, x, fy, fw, 50, bg, 12); kit.text(page, big, x + 14, fy + 23, { size: 15, track: -0.04, color: fg }); kit.text(page, small, x + 14, fy + 38, { size: 9, color: fg }); });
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
const first = open.length > 0 && !nothing, many = `${r.hit} von ${r.holes} ${r.hit === 1 ? 'Bohrlöchern liegt' : 'Bohrlöchern liegen'} an einer heiklen Stelle.`;
const head = nothing ? 'Noch steht kein Nagel fest.' : first ? `${open.length === 1 ? '1 Bild ist' : `${open.length} Bilder sind`} noch nicht geprüft.` : !r.holes && !ledge && model.hung ? 'Was gebohrt werden muss, hängt schon.' : !r.holes && ledge ? 'Für diese Bilder wird nur die Leiste gebohrt.' : !r.findings.length ? 'Kein Bohrloch liegt in einer üblichen Leitungszone.' : many;
const missing = kit.wrap(WandExport.unknownText(open.map(f => f.name)), cw - 32, { size: 9.5 }).filter(Boolean).slice(0, 3);
const calm = !r.holes && !ledge && model.hung ? 'Auf diesem Plan ist kein Bohrloch mehr offen.' : 'Das heisst nicht, dass dort keine Leitung ist. Prüfe trotzdem jede Stelle.';
const rest = !first ? [] : kit.wrap(r.findings.length ? `Bei den übrigen: ${many}` : `Bei den übrigen liegt kein Bohrloch in einer üblichen Leitungszone. ${calm}`, cw - 32, { size: 9.5 });
const lines = first ? [...missing.map(t => [t, 'text']), ...rest.map(t => [t, r.findings.length ? 'bold' : 'text'])] : !shown.length && !nothing ? [[calm, 'text']] : [];
const tail = [...(first ? [] : missing).map(t => [t, 'text']), ...off.map(t => [t, 'bold'])], listH = (shown.length ? shown.length * 14 + (more ? 14 : 0) : 0) + lines.length * 13 + (nothing ? -4 : 0);
const boxH = 48 + listH + tail.length * 13;
kit.box(page, S.m, y, cw, boxH, danger ? S.red : r.findings.length || first ? S.yellow : S.pale, 14);
kit.text(page, head, S.m + 16, y + 25, { size: 15, track: -0.035 });
let ly = y + 43;
for (const [t, font] of lines) { kit.text(page, t, S.m + 16, ly, { size: 9.5, font }); ly += 13; }
if (lines.length && shown.length) ly += 1;
const called = new Map(model.frames.map(f => [f.id, f.name]));       // the name on paper ("Nummer 7" for "Bild 13"), not the one in the app
shown.forEach(f => { const w = kit.text(page, kit.fit(called.get(f.frameId) ?? f.name, 150, { size: 9.5, font: 'bold' }), S.m + 16, ly, { size: 9.5, font: 'bold' }); kit.text(page, kit.fit(f.text, cw - 44 - w, { size: 9.5 }), S.m + 22 + w, ly, { size: 9.5 }); ly += 14; });
if (more) { kit.text(page, corners ? `und ${more} weitere, davon ${corners} nahe an einer Ecke (nicht in der Bohrtabelle)` : `und ${more} weitere, siehe Bohrtabelle (!)`, S.m + 16, ly, { size: 9.5 }); ly += 14; }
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
doc.setTitle('Montageplan'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
const o = { units: opts.units === 'imperial' ? 'imperial' : 'metric', order: opts.installOrder, country: WandSafety.country(WandExport.sourceOf(model)), room: opts.room, kit };
o.ledges = true;
o.rows = WandExport.buildDrillRows(model, o);
await WandExport.appendLookPage(doc, kit, model, o);
await WandExport.appendInstallSheetPages(doc, model, o);
await WandExport.appendSafetyPage(doc, kit, model, o);
WandExport.sheetFooters(kit, doc.getPages(), model);
kit.finish();
return doc.save();
};
