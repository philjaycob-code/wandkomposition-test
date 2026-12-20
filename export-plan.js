// ============================================================
// WANDKOMPOSITION — Montageplan: the PDF to hang by, in our look
// ============================================================
//   page 1   the wall as it will look: front view with furniture, 3D view
//   page 2 … measures, drill points, table (appendInstallSheetPages,
//            export-install.js: the same page the other PDFs carry)
//   last     safety check for the country, checklist, sources
//
// Colours and type as on the website (docs/DESIGN.md), but on white paper:
// large tinted areas would only cost ink.
// ============================================================

window.WandExport = window.WandExport || {};

// Name, sign and the loud colours come from brand.js: a partner's sheets carry the partner's.
WandExport.SHEET = { w: 595.28, h: 841.89, m: 42, quiet: '#5b5d68', line: '#d9dbe2', pale: '#f1f2f6', alarm: '#c22a12',
  ink: WandBrand.colors.ink, red: WandBrand.colors.red, yellow: WandBrand.colors.yellow, blue: WandBrand.colors.blue };

/** Sign, name, project at the top; returns the page. */
WandExport.sheetPage = async function (doc, kit, title) {
  const S = WandExport.SHEET, page = doc.addPage([S.w, S.h]);
  await kit.picture(page, WandBrand.mark, S.m, 30, 22, 22);
  kit.text(page, WandBrand.name, S.m + 30, 46, { size: 15, font: 'bold', track: -0.045 });
  const name = (window.state && state.project && state.project.currentProjectName) || '';
  kit.text(page, kit.fit([name === 'Unbenanntes Projekt' ? '' : name, new Date().toLocaleDateString('de-CH')].filter(Boolean).join('  ·  '), 260, { size: 9 }), S.w - S.m, 45, { size: 9, color: S.quiet, align: 'right' });
  if (title) WandExport.sheetTitle(kit, page, title, 96, 30);
  return page;
};

/** "Masse und *Bohrpunkte*": the part between asterisks in the italic. */
WandExport.sheetTitle = function (kit, page, title, y, size) {
  let x = WandExport.SHEET.m;
  for (const part of title.split(/(\*[^*]+\*)/).filter(Boolean)) {
    const it = part[0] === '*', o = { size: it ? size * 1.06 : size, font: it ? 'serif' : 'text', track: it ? -0.01 : -0.05 };
    x += kit.text(page, it ? part.slice(1, -1) : part, x, y, o);
  }
};

WandExport.sheetFooters = function (kit, pages, model) {
  const S = WandExport.SHEET, wall = WandExport.sides(model).foot;          // which wall of a room this sheet is for
  pages.forEach((p, i) => {
    if (wall) kit.text(p, kit.fit(wall, 250, { size: 7.5, font: 'bold' }), S.w / 2 + 40, S.h - 24, { size: 7.5, font: 'bold', align: 'center' });
    kit.text(p, 'Alle Angaben ohne Gewähr. Vor dem Bohren nachmessen.', S.m, S.h - 24, { size: 7.5, color: S.quiet });
    kit.text(p, `${i + 1} / ${pages.length}`, S.w - S.m, S.h - 24, { size: 7.5, color: S.quiet, align: 'right' });
  });
};

/**
 * A plain table with hairlines. `at` = { page, y } moves along; `more` (async)
 * starts a new page and sets both when a row does not fit.
 * cols: [{ x, label, w, right?, bold?, get(row) → text or { text, color, font } }]
 */
WandExport.sheetTable = async function (kit, at, more, cols, rows, { size = 9.5, rowH = 17 } = {}) {
  const S = WandExport.SHEET, cw = S.w - 2 * S.m, end = S.h - 44;
  const head = () => {
    for (const c of cols) kit.text(at.page, c.label, S.m + c.x, at.y, { size: 8, color: S.quiet, align: c.right ? 'right' : 'left' });
    at.y += 6; kit.box(at.page, S.m, at.y, cw, 0.9, S.ink);
  };
  head();
  for (const r of rows) {
    if (at.y + rowH > end) { await more(); at.y += 6; head(); }
    for (const c of cols) {
      const v = c.get(r), t = v && typeof v === 'object' ? v : { text: v }, o = { size: t.size || size, font: t.font || (c.bold ? 'bold' : 'text') };
      kit.text(at.page, kit.fit(t.text, c.w || 400, o), S.m + c.x, at.y + 11.8, { ...o, color: t.color, align: c.right ? 'right' : 'left' });
    }
    at.y += rowH; kit.box(at.page, S.m, at.y, cw, 0.5, S.line);
  }
};

/** Numbered steps in black circles; returns the next y. `second` = the same in English, smaller. */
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

/** One picture in its frame at x, y; k = points per mm. */
WandExport.drawFramed = async function (kit, page, f, x, y, k, src) {
  src = src || window.state;
  const live = src.frames.find(q => q.id === f.id) || {}, type = (live.frameTypeId && (src.frameTypes || []).find(t => t.id === live.frameTypeId)) || null;
  const round = f.shape === 'circle' || f.shape === 'oval', w = f.widthMm * k, h = f.heightMm * k;
  const bar = Math.min(((type && type.profileCm) || 2) * 10 * k, w / 4, h / 4), wood = (window.WandCard && WandCard.moulding(live)) || '#2b2b2e';
  const shape = (d, dx, dy, fill, extra = '') => kit.svg(page, round ? `<ellipse cx="${x + w / 2 + dx}" cy="${y + h / 2 + dy}" rx="${w / 2 - d}" ry="${h / 2 - d}" fill="${fill}" ${extra}/>` : `<rect x="${x + d + dx}" y="${y + d + dy}" width="${w - 2 * d}" height="${h - 2 * d}" fill="${fill}" ${extra}/>`);
  shape(0, 0.8, 1.4, '#000000', 'opacity="0.16"'); shape(0, 0, 0, wood); shape(bar, 0, 0, '#ffffff');
  const url = typeof getFrameImageUrl === 'function' ? getFrameImageUrl(live) : null;
  if (url) return kit.picture(page, url, x + bar, y + bar, w - 2 * bar, h - 2 * bar, { round });
  kit.text(page, kit.fit(f.name, w - 2 * bar - 4, { size: 7 }), x + w / 2, y + h / 2 + 2.5, { size: 7, color: WandExport.SHEET.quiet, align: 'center' });
  return false;
};

/** The place to drill: ring and cross, centre left open. */
WandExport.drawTarget = function (kit, page, x, y, r, arm, color = WandExport.SHEET.alarm) {
  kit.svg(page, `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" stroke="${color}" stroke-width="1.4"/><path d="M${x - arm} ${y}L${x - 1.6} ${y}M${x + 1.6} ${y}L${x + arm} ${y}M${x} ${y - arm}L${x} ${y - 1.6}M${x} ${y + 1.6}L${x} ${y + arm}" fill="none" stroke="${color}" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="0.5" fill="${color}"/>`);
};

/** Black bar of an exact length with its label, to check the print. */
WandExport.drawPrintBar = function (kit, page, x, y, units) {
  const inch = units === 'imperial', n = inch ? 4 : 10, len = WandExport.mmToPt(inch ? 101.6 : 100), seg = len / n;
  for (let i = 0; i < n; i++) kit.box(page, x + i * seg, y, seg, 7, i % 2 ? '#ffffff' : '#0c0c0f');
  kit.box(page, x, y, len, 7, 'none', 0, 'stroke="#0c0c0f" stroke-width="0.5"');
  kit.text(page, inch ? 'genau 4 Zoll' : 'genau 10 cm', x + len + 10, y + 6.5, { size: 9 });
};

/** The wall as it will look, in the box x, y, w (height follows): colour, furniture, pictures in their frames. */
WandExport.drawWallLook = async function (kit, page, model, x, y, w) {
  const s = WandExport.sourceOf(model), k = w / model.wall.widthMm, h = model.wall.heightMm * k, floor = 9;
  kit.box(page, x, y, w, h, window.Wand3D ? Wand3D.wallColor() : '#f5f3ee');
  kit.box(page, x, y + h, w, floor, '#cdb392');
  const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
  for (const z of WandZones.list(s).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
    kit.svg(page, WandFurniture.frontSvg(z, x + z.x * 10 * k, y + z.y * 10 * k, z.width * 10 * k, z.height * 10 * k));
  }
  for (const f of model.frames) await WandExport.drawFramed(kit, page, f, x + f.xMm * k, y + f.yMm * k, k, s);
  return h + floor;
};

/** The wall as a plan: furniture pale, frames numbered, holes as crosses, cable zones. Box x, y, w × at most maxH. */
WandExport.drawWallPlan = function (kit, page, model, x, y, w, maxH, opts = {}) {
  const S = WandExport.SHEET, W = model.wall.widthMm, H = model.wall.heightMm, k = Math.min(w / W, maxH / H), pw = W * k, h = H * k;
  x += (w - pw) / 2;
  const px = mm => x + mm * k, py = mm => y + mm * k, zones = WandZones.list(WandExport.sourceOf(model)), wall = { width: W / 10, height: H / 10 };
  kit.box(page, x, y, pw, h, '#ffffff');
  for (const l of opts.lanes || []) kit.box(page, px(l.x * 10), py(l.y * 10), l.width * 10 * k, l.height * 10 * k, '#ffc93c', 0, 'opacity="0.28"');
  for (const z of zones) {
    const a = [px(z.x * 10), py(z.y * 10), z.width * 10 * k, z.height * 10 * k];
    if (['furniture', 'window', 'door', 'outlet', 'switch'].includes(z.kind)) {
      kit.svg(page, WandFurniture.frontSvg(z, ...a));
      if (z.kind !== 'outlet' && z.kind !== 'switch') kit.box(page, ...a, '#ffffff', 0, 'opacity="0.62"');
    } else kit.box(page, ...a, '#ff5a36', 0, 'opacity="0.16"');
    if (z.kind !== 'outlet' && z.kind !== 'switch') {
      const size = `${_ioLen(z.width * 10, opts.units)} × ${_ioLen(z.height * 10, opts.units)}`, o = { size: 7, color: S.quiet, align: 'center' };
      if (a[2] > 46 && a[3] > 20 && !opts.focus) { kit.text(page, kit.fit(z.label, a[2] - 6, { size: 7.5, font: 'bold' }), a[0] + a[2] / 2, a[1] + a[3] / 2 - 1, { ...o, size: 7.5, font: 'bold' }); kit.text(page, size, a[0] + a[2] / 2, a[1] + a[3] / 2 + 8, o); }
    }
  }
  kit.box(page, x, y, pw, h, 'none', 0, `stroke="${S.ink}" stroke-width="1.2"`);
  // Guide lines (measuring guide) lie under the frames.
  for (const g of opts.guides || []) kit.svg(page, `<path d="M${px(g.mm)} ${y - 8}L${px(g.mm)} ${y + h}" fill="none" stroke="${g.color}" stroke-width="1.2" stroke-dasharray="5 3"/>`);
  const step = new Map(); for (const r of opts.rows || []) if (!step.has(r.frameId)) step.set(r.frameId, r.step);
  for (const f of model.frames) {
    const round = f.shape === 'circle' || f.shape === 'oval', a = [px(f.xMm), py(f.yMm), f.widthMm * k, f.heightMm * k];
    // With a focus only that frame stands out.
    const off = opts.focus && opts.focus !== f.id, paper = opts.focus === f.id ? S.yellow : '#ffffff', edge = off ? '#b4b6c0' : S.ink;
    kit.svg(page, round ? `<ellipse cx="${a[0] + a[2] / 2}" cy="${a[1] + a[3] / 2}" rx="${a[2] / 2}" ry="${a[3] / 2}" fill="${paper}" stroke="${edge}" stroke-width="0.9"/>` : `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" fill="${paper}" stroke="${edge}" stroke-width="0.9"/>`);
    if (step.has(f.id) && !opts.focus) {
      // The number stands below the crosses when there is room, else above them.
      const ys = (f.drillPoints || []).map(d => py(d.absYMm)), low = ys.length ? Math.max(...ys) + 4.5 : a[1], high = ys.length ? Math.min(...ys) - 4.5 : a[1] + a[3];
      const [from, to] = a[1] + a[3] - low >= high - a[1] ? [low, a[1] + a[3]] : [a[1], high], size = Math.max(5, Math.min(16, (to - from) * 0.86, a[2] * 0.6));
      kit.text(page, step.get(f.id), a[0] + a[2] / 2, (from + to) / 2 + size * 0.35, { size, font: 'bold', align: 'center' });
    }
    if (off) continue;
    for (const d of f.drillPoints || []) {
      const cx = px(d.absXMm), cy = py(d.absYMm);
      kit.svg(page, `<circle cx="${cx}" cy="${cy}" r="2.3" fill="none" stroke="${S.alarm}" stroke-width="0.8"/><path d="M${cx - 4} ${cy}L${cx + 4} ${cy}M${cx} ${cy - 4}L${cx} ${cy + 4}" fill="none" stroke="${S.alarm}" stroke-width="0.8"/>`);
    }
  }
  // The screws of a ledge; the ledge itself stands out when a card is about it.
  for (const l of model.ledges || []) if (opts.focus === l.id) kit.box(page, px(l.xMm), py(l.yMm), l.widthMm * k, Math.max(3, l.heightMm * k), S.yellow, 0, `stroke="${S.ink}" stroke-width="0.9"`);
  for (const l of model.ledges || []) if (!opts.focus || opts.focus === l.id) for (const d of l.drillPoints || []) {
    const cx = px(d.absXMm), cy = py(d.absYMm);
    kit.svg(page, `<circle cx="${cx}" cy="${cy}" r="1.6" fill="none" stroke="${S.alarm}" stroke-width="0.7"/><path d="M${cx - 3} ${cy}L${cx + 3} ${cy}M${cx} ${cy - 3}L${cx} ${cy + 3}" fill="none" stroke="${S.alarm}" stroke-width="0.7"/>`);
  }
  return h;
};

/** Page 1: what it will look like. */
WandExport.appendLookPage = async function (doc, kit, model, opts) {
  const S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(doc, kit, null), u = opts.units === 'imperial' ? 'in' : 'cm';
  WandExport.sheetTitle(kit, page, 'So kommt deine Idee', 104, 40);
  WandExport.sheetTitle(kit, page, '*an die* Wand', 145, 40);
  // The front view takes what it needs, the room gets the rest (at least 150 pt, at most 5 : 3).
  const ratio = model.wall.heightMm / model.wall.widthMm, top = 168, free = S.h - 92 - 14 - top, floor = 9, gap = 14;
  const wants = opts.room !== false && window.Wand3D && Wand3D.snapshot && WandExport.sourceOf(model) === window.state,   /* the 3D picture shows the open wall */ most = wants ? free - 150 - gap - floor : free - floor, w = Math.min(cw, most / ratio);
  const room = Math.min(cw * 0.6, free - w * ratio - floor - gap), shot = wants ? await Wand3D.snapshot(1600, Math.round(1600 * room / cw)) : null;
  const h = await WandExport.drawWallLook(kit, page, model, S.m + (cw - w) / 2, top, w);
  if (shot) await kit.picture(page, shot, S.m, top + h + gap, cw, room, { dpi: 220 });
  // Three facts, like the cards on the start page.
  const ys = model.frames.map(f => f.yMm), ye = model.frames.map(f => f.yMm + f.heightMm), unknown = (model.ledges || []).some(l => !l.drillPoints.length), holes = [...model.frames, ...(model.ledges || [])].reduce((n, f) => n + (f.drillPoints || []).length, 0);
  const facts = [[S.yellow, S.ink, `${_ioLen(model.wall.widthMm, opts.units)} × ${_ioLen(model.wall.heightMm, opts.units)} ${u}`, 'deine Wand'],
    [S.red, S.ink, `${model.frames.length} ${model.frames.length === 1 ? 'Bild' : 'Bilder'}`, `${holes} ${holes === 1 ? 'Bohrloch' : 'Bohrlöcher'}${unknown ? ', dazu die Leiste' : ''}`],
    [S.blue, '#ffffff', `${_ioLen(model.wall.heightMm - (Math.min(...ys) + Math.max(...ye)) / 2, opts.units)} ${u}`, 'Mitte über dem Boden']];
  const fw = (cw - 20) / 3, fy = S.h - 92;
  facts.forEach(([bg, fg, big, small], i) => { const x = S.m + i * (fw + 10); kit.box(page, x, fy, fw, 50, bg, 12); kit.text(page, big, x + 14, fy + 23, { size: 15, track: -0.04, color: fg }); kit.text(page, small, x + 14, fy + 38, { size: 9, color: fg }); });
  return page;
};

/** Last page: the safety check. */
WandExport.appendSafetyPage = async function (doc, kit, model, opts) {
  const S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(doc, kit, 'Vor dem *Bohren*');
  const ids = new Set(model.frames.map(f => f.id)), src = WandExport.sourceOf(model), r = WandSafety.check(src, src.frames.filter(f => ids.has(f.id)), (model.ledges || []).map(l => l.id)), c = WandSafety.COUNTRIES[r.country];
  let y = 116;
  // What the app found.
  const danger = r.findings.some(f => f.level === 'danger'), shown = r.findings.slice(0, 9), more = r.findings.length - shown.length;
  const ledge = (model.ledges || []).some(l => !l.drillPoints.length);
  const head = !r.holes && ledge ? 'Für diese Bilder wird nur die Leiste gebohrt.' : !r.findings.length ? 'Kein Bohrloch liegt in einer üblichen Leitungszone.' : `${r.findings.length} von ${r.holes} ${r.findings.length === 1 ? 'Bohrlöchern liegt' : 'Bohrlöchern liegen'} an einer heiklen Stelle.`;
  const boxH = 48 + (shown.length ? shown.length * 14 + (more ? 14 : 0) : 12);
  kit.box(page, S.m, y, cw, boxH, danger ? S.red : r.findings.length ? S.yellow : S.pale, 14);
  kit.text(page, head, S.m + 16, y + 25, { size: 15, track: -0.035 });
  if (!shown.length) kit.text(page, 'Das heisst nicht, dass dort keine Leitung ist. Prüfe trotzdem jede Stelle.', S.m + 16, y + 43, { size: 9.5 });
  shown.forEach((f, i) => { const w = kit.text(page, kit.fit(f.name, 150, { size: 9.5, font: 'bold' }), S.m + 16, y + 44 + i * 14, { size: 9.5, font: 'bold' }); kit.text(page, kit.fit(f.text, cw - 44 - w, { size: 9.5 }), S.m + 22 + w, y + 44 + i * 14, { size: 9.5 }); });
  if (more) kit.text(page, `und ${more} weitere, siehe Bohrtabelle (!)`, S.m + 16, y + 44 + shown.length * 14, { size: 9.5 });
  y += boxH + 14;
  // Map of the usual zones.
  const lanes = WandExport.safetyLanes(model, r.country);
  const mapH = WandExport.drawWallPlan(kit, page, model, S.m, y, cw * 0.56, 190, { lanes, rows: opts.rows, units: opts.units });
  const tx = S.m + cw * 0.56 + 18, tw = cw * 0.44 - 18;
  kit.text(page, 'Das gilt: ' + c.label, tx, y + 12, { size: 12, font: 'bold', track: -0.02 });
  let ty = y + 28;
  for (const t of c.facts) { for (const line of kit.wrap(t, tw, { size: 8.8 })) { kit.text(page, line, tx, ty, { size: 8.8 }); ty += 11.5; } ty += 4; }
  kit.box(page, tx, ty - 6, 14, 9, S.yellow, 2); kit.text(page, 'übliche Leitungszone', tx + 20, ty + 1.5, { size: 8.5, color: S.quiet }); ty += 14;
  y = Math.max(y + mapH, ty) + 34;
  // Checklist to tick off.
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
    // An address has no spaces to break at: cut it after a slash or hyphen.
    let line = '';
    for (const part of q.url.split(/(?<=[/-])/)) { if (line && kit.width(line + part, { size: 7.2 }) > cw) { kit.text(page, line, S.m, y, { size: 7.2, color: S.quiet }); y += 9; line = ''; } line += part; }
    kit.text(page, line, S.m, y, { size: 7.2, color: S.quiet }); y += 12;
  }
  return page;
};

/** @returns {Promise<Uint8Array>} the whole Montageplan */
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
