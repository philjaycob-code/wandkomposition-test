// ============================================================
// WANDKOMPOSITION — Exporting all walls of a room (docs/ROOM_PLAN.md 6)
// ============================================================
// One wall, one set of sheets: nobody drills two walls at once. "Alle Wände
// im Raum" therefore runs the normal export once per wall and
//
//   Montageplan, Bohrkarten, Messanleitung   puts the results into ONE file,
//                behind a page that shows the whole room
//   Druckerei    gives one file per wall, with its letter in the name: sheets
//                of two walls must not be mixed up
//   Tabelle (CSV)                            one block per wall
//   Anleitung am Bildschirm, Schiene         one after the other
//
// The sheets of a wall are exactly those of its own export; this file never
// draws a drill point. Walls without pictures, or hung the other way (rail /
// drilled), are left out and named.
// ============================================================

window.WandExport = window.WandExport || {};

WandExport.ROOM_WORKFLOWS = ['plan', 'cards', 'printshop', 'noprint', 'noprintpdf', 'csv', 'rail'];

/**
 * The walls of the row the open wall is in, left to right. Without a format: hung as the open wall is. A format with holes takes a wall with a
 * gallery rail along when a ledge is to be screwed on there, with that ledge only (WandExport.screwWall).
 * @returns {{ walls: {wallId, letter, name, src, model}[], skipped: {wallId, letter, why}[] } | null} null without a row
 */
WandExport.roomWalls = function (s, workflow) {
  s = s || window.state;
  const row = window.WandRoom ? WandRoom.row(s, s.activeWallId) : null;
  if (!row) return null;
  const rail = workflow ? WandExport.isRailFlow(workflow) : WandRail.isRail(s), walls = [], skipped = [];
  for (const id of row.wallIds) {
    const own = WandRoom.stateOf(s, id), src = rail ? own : WandExport.screwWall(own) || own, letter = WandRoom.letter(s, id), name = WandWalls.list(s).find(w => w.id === id).name;
    const model = WandExport.createExportModelFromState(src, { onWarn() {}, onError() {} });
    if (!model) skipped.push({ wallId: id, letter, why: 'ohne Bilder' });
    else if (WandRail.isRail(src) !== rail) skipped.push({ wallId: id, letter, why: rail ? 'wird gebohrt' : 'hängt an der Schiene' });
    else walls.push({ wallId: id, letter, name, src, model });
  }
  return { walls, skipped };
};

/**
 * The walls of the room with everything that is drilled there, for the safety check and the hints: the same list whichever wall is open. From a wall
 * with a gallery rail the sheets with holes are offered as soon as a ledge is to be screwed on there, and they take the drilled walls along, too.
 */
WandExport.holeWalls = s => WandExport.roomWalls(s, WandExport.screwWall(s || window.state) ? 'plan' : undefined);

/** "Ohne Wand C (ohne Bilder)." or '' */
WandExport.skippedText = list => (list.length ? `Nicht dabei: ${list.map(w => `Wand ${w.letter} (${w.why})`).join(', ')}.` : '');

/** A picture ledge still has to be put up, and nobody entered where its screws go: the app knows no hole there, but it is drilled. */
WandExport.ledgeOpen = function (m) {
  const s = WandExport.sourceOf(m);
  return !!window.WandLedge && WandLedge.list(s).some(z => !WandLedge.screws(z).length && !WandExport.hangs(z, s));
};
const _ER_LEDGE = 'Löcher der Bilderleiste fehlen';

/**
 * Why a wall of the room gets no sheet in this format, or ''. One answer for the export and for what the dialog says before it.
 * The cards are made of holes. A template for the print shop of a wall that hangs completely would be paper for nothing;
 * one without any hole for another reason (edges only, pictures on a ledge) still shows where the pictures go.
 */
WandExport.leftOut = function (workflow, m) {
  if (!['cards', 'printshop'].includes(workflow) || [...m.frames, ...(m.ledges || [])].some(f => (f.drillPoints || []).length)) return '';
  if (workflow === 'cards') return WandExport.ledgeOpen(m) ? _ER_LEDGE : m.hung ? 'hängt schon' : 'ohne Bohrloch';
  return !m.frames.every(f => f.hangs) ? '' : WandExport.ledgeOpen(m) ? _ER_LEDGE : 'hängt schon';
};
/** The walls of a room for this format: { walls, left }. left: with their reason. A template is made all the same when every wall hangs: then somebody wants just that. */
WandExport.roomSheets = function (workflow, walls) {
  const left = walls.map(w => ({ ...w, why: WandExport.leftOut(workflow, w.model) })).filter(w => w.why);
  if (left.length === walls.length && workflow === 'printshop') return { walls, left: [] };
  return { walls: walls.filter(w => !left.some(q => q.wallId === w.wallId)), left };
};

/** What to say when no wall gets a sheet in this format. */
WandExport.nothingText = function (workflow, walls) {
  const why = walls.map(w => WandExport.leftOut(workflow, w.model)), ledge = walls.filter((w, i) => why[i] === _ER_LEDGE).map(w => w.letter);
  if (ledge.length === 1) return `Bei der Bilderleiste an Wand ${ledge[0]} fehlen die Löcher. Trag sie bei der Leiste ein.`;
  if (ledge.length) return `Bei den Bilderleisten an diesen Wänden fehlen die Löcher: ${ledge.join(', ')}. Trag sie bei der Leiste ein.`;
  return why.every(w => w === 'hängt schon') ? 'Was gebohrt werden muss, hängt schon.' : 'An keiner Wand wird ein Loch gebohrt.';
};

/** Issues of every wall in one list, each saying which wall it is about. */
WandExport.roomPreflight = function (room, check) {
  const issues = room.walls.flatMap(w => check(w.model).issues.map(i => ({ ...i, message: `Wand ${w.letter}: ${i.message}`, wallId: w.wallId, letter: w.letter })));
  if (!room.walls.length) issues.push({ severity: 'critical', type: 'no-frames', message: 'An keiner Wand ist ein Bild.' });
  if (room.skipped.length) issues.push({ severity: 'info', type: 'room-skipped', message: WandExport.skippedText(room.skipped) });
  return _finalize(issues);
};

/** Split `widths` into at most `n` lines, in order, so that the longest line is as short as possible. */
function _erLines(widths, n) {
  const sum = (a, b) => widths.slice(a, b).reduce((p, q) => p + q, 0);
  let best = null;
  const cut = (from, left, done) => {
    if (left === 1 || from === widths.length - 1) {
      const lines = [...done, [from, widths.length]], max = Math.max(...lines.map(l => sum(...l)));
      if (!best || max < best.max) best = { lines, max };
      return;
    }
    for (let to = from + 1; to < widths.length; to++) cut(to, left - 1, [...done, [from, to]]);
  };
  cut(0, n, []);
  return best;
}

/** The whole room on one page: walls unfolded with numbers, floor plan, corners, and the room in 3D. */
WandExport.appendRoomPage = async function (doc, kit, s, opts = {}) {
  s = WandMounting.asMeasured(s);                                 // every wall as wide as it was measured: the row, the floor plan and the distances to the corners
  const S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(doc, kit, 'Der ganze *Raum*'), units = opts.units;
  const len = cm => _ioWith(cm * 10, units), deg = a => `${String(a).replace('.', ',')}°`;
  const plan = WandRoom.plan(s, s.activeWallId), row = WandRoom.row(s, s.activeWallId);
  const walls = plan.map(p => {
    const src = WandRoom.stateOf(s, p.wallId), model = WandExport.createExportModelFromState(src, { onWarn() {}, onError() {} }) || Object.defineProperty({ wall: { widthMm: p.width * 10, heightMm: p.height * 10, ...(src.wall.plannedWidth ? { plannedMm: src.wall.plannedWidth * 10 } : {}) }, frames: [], ledges: [] }, 'source', { value: src });
    if (WandRail.isRail(src)) for (const f of model.frames) f.drillPoints = [];      // they hang on cords: drawn, but without a cross
    return { ...p, model, name: WandWalls.list(s).find(w => w.id === p.wallId).name, right: WandRoom.cornerReport(s, p.wallId).find(c => c.side === 'right') || null };
  });
  kit.text(page, 'Die Wände nebeneinander, wie man sie von links nach rechts sieht. Der Boden liegt auf einer Linie.', S.m, 116, { size: 10, color: S.quiet });

  // --- Unfolded, in as many lines as show it largest ---
  const tall = Math.max(...walls.map(w => w.height)), widths = walls.map(w => w.width), room = 250;
  const fits = [1, 2, 3].filter(n => n <= walls.length).map(n => { const l = _erLines(widths, n); return { ...l, k: Math.min(cw / l.max, (room - 34 * l.lines.length) / l.lines.length / tall) }; }).sort((a, b) => b.k - a.k)[0];
  let y = 136;
  for (const [a, b] of fits.lines) {
    const k = fits.k, line = walls.slice(a, b), total = line.reduce((p, w) => p + w.width, 0) * k;
    let x = S.m + (cw - total) / 2;
    for (const w of line) {
      const top = y + 14 + (tall - w.height) * k, pw = w.width * k;
      kit.text(page, w.letter, x + 1, top - 4, { size: 11, font: 'bold' });
      kit.text(page, kit.fit(`${/^Wand \d+$/.test(w.name) ? '' : `${w.name}  ·  `}${len(w.width)}`, pw - 18, { size: 7.5 }), x + 14, top - 4, { size: 7.5, color: S.quiet });
      WandExport.drawWallPlan(kit, page, w.model, x, top, pw, w.height * k, { rows: w.model.frames.length ? WandExport.buildDrillRows(w.model, { units, order: opts.order }) : [], units });
      x += pw;
      if (w.corner != null) kit.text(page, deg(w.corner), w === line[line.length - 1] ? x - 2 : x, y + 14 + tall * k + 11, { size: 8, font: 'bold', align: w === line[line.length - 1] ? 'right' : 'center' });
    }
    y += tall * k + 34;
  }
  y += 10;

  // --- Floor plan on the left, what is on which page and the corners on the right ---
  const boxW = cw * 0.44, boxH = 190, tx = S.m + boxW + 20, tw = cw - boxW - 20;
  kit.box(page, S.m, y, boxW, boxH, S.pale, 14);
  const items = plan.map(p => WandRoom.items(s, p.wallId).map(i => ({ kind: i.kind, poly: WandRoom.footprint(p, i.kind === 'picture' ? { ...i, depth: Math.max(6, i.depth) } : i).poly })));
  const pts = [...plan.flatMap(p => [p.at, p.end]), ...items.flat().filter(i => i.kind === 'furniture').flatMap(i => i.poly)], xs = pts.map(p => p[0]), ys = pts.map(p => -p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w0 = Math.max(...xs) - x0 || 1, h0 = Math.max(...ys) - y0 || 1, f = Math.min((boxW - 56) / w0, (boxH - 56) / h0);
  const P = p => `${(S.m + (boxW - w0 * f) / 2 + (p[0] - x0) * f).toFixed(2)} ${(y + (boxH - h0 * f) / 2 + (-p[1] - y0) * f).toFixed(2)}`;
  for (const i of items.flat()) kit.svg(page, `<path d="M${i.poly.map(P).join('L')}Z" fill="${i.kind === 'picture' ? S.ink : '#c9ccd5'}"/>`);
  for (const p of plan) {
    kit.svg(page, `<path d="M${P(p.at)}L${P(p.end)}" fill="none" stroke="${S.ink}" stroke-width="2.2"/>`);
    const [mx, my] = P([(p.at[0] + p.end[0]) / 2 - p.out[0] * 12 / f, (p.at[1] + p.end[1]) / 2 - p.out[1] * 12 / f]).split(' ').map(Number);
    kit.text(page, p.letter, mx, my + 4, { size: 11, font: 'bold', align: 'center' });
  }
  kit.text(page, 'Grundriss, von oben', S.m + 12, y + boxH - 9, { size: 7.5, color: S.quiet });
  let ty = y + 11;
  const put = (t, o) => { for (const l of kit.wrap(t, tw, o)) { if (ty > S.h - 60) return; kit.text(page, l, tx, ty, o); ty += o.size * 1.32; } };
  put('Was wo steht', { size: 12, font: 'bold' }); ty += 3;
  for (const w of walls) {
    const at = (opts.pages || []).find(q => q.wallId === w.wallId), n = w.model.frames.length;
    put(`Wand ${w.letter}: ${n ? `${n} ${n === 1 ? 'Bild' : 'Bilder'}` : 'ohne Bilder'}${at ? `, Seite ${at.from}${at.to > at.from ? ` bis ${at.to}` : ''} dieser Datei` : n && opts.pages ? ', nicht in dieser Datei' : ''}`, { size: 9 });
  }
  for (const w of walls) { const t = WandExport.noDrillNote(WandExport.noDrillNames(w.model), WandExport.allFramed(w.model, fits.k / 10)); if (t) put(`Wand ${w.letter}: ${t}`, { size: 9, font: 'bold' }); }
  for (const w of walls) { const t = WandExport.elsewhereText([...(w.model.ledges || []).map(l => ({ ...l, name: l.label })), ...w.model.frames].filter(q => q.elsewhere).map(q => q.name)); if (t) put(`Wand ${w.letter}: ${t}`, { size: 9, font: 'bold' }); }
  for (const w of walls) { const t = WandExport.hookText(w.model, opts.units); if (t) put(`Wand ${w.letter}: ${t}`, { size: 9, font: 'bold' }); }
  for (const w of walls) { const t = WandExport.widthText(w.model, opts.units); if (t) put(`Wand ${w.letter}: ${t}`, { size: 9, font: 'bold' }); }
  for (const w of walls) { const t = WandExport.overlapNote(w.model); if (t) put(`Wand ${w.letter}: ${t}`, { size: 9 }); }
  ty += 8; put('Die Ecken', { size: 12, font: 'bold' }); ty += 3;
  const HEIGHT = { top: 'Oberkanten', middle: 'Mitten', bottom: 'Unterkanten' };
  for (const w of walls) {
    const c = w.right; if (!c) continue;
    const same = c.heights.filter(q => q.state === 'equal').map(q => HEIGHT[q.what]);
    put(`${w.letter} | ${c.letter}: ${deg(c.angle)}${c.angle === 90 || c.angle === 270 ? '' : `, 100 cm ab der Ecke sind es ${WandRoom.chordFromAngle(c.angle).toFixed(1)} cm von Marke zu Marke`}.${c.gap ? ` Nächste Bilder ${len(c.mine.gap)} und ${len(c.theirs.gap)} von der Ecke${same.length ? `, ${same.join(' und ')} gleich hoch` : ''}.` : ''}`, { size: 9 });
    ty += 2;
  }
  y = Math.max(y + boxH, ty) + 16;

  // --- The room, when there is space for it ---
  const left = S.h - 46 - y;
  if (opts.room !== false && !s.planned && window.Wand3D && Wand3D.snapshot && left > 110) {      // the room in 3D stands as it is planned
    const h = Math.min(left, cw * 0.6), shot = await Wand3D.snapshot(1600, Math.round(1600 * h / cw));
    if (shot) await kit.picture(page, shot, S.m, y, cw, h, { dpi: 220 });
  }
  kit.text(page, 'Alle Angaben ohne Gewähr. Vor dem Bohren nachmessen.', S.m, S.h - 24, { size: 7.5, color: S.quiet });
  kit.text(page, 'Übersicht', S.w - S.m, S.h - 24, { size: 7.5, color: S.quiet, align: 'right' });
  return page;
};

/** Exporters that make one PDF for one wall. */
const _ER_PDF = {
  plan: (m, o) => WandExport.renderMountingPlanPdf(m, { ...o, room: false }),
  cards: (m, o) => WandExport.renderSmartDrillCardsPdf(m, o),
  noprintpdf: (m, o) => WandExport.renderNoPrintGuidePdf(m, { ...o, includeCheckReport: !WandExport.fillIn(), includeInstallSheet: true }),
  printshop: (m, o) => WandExport.renderPrintShopPdf(m, { ...o, includeInstructionPage: true, includeCheckReport: !WandExport.fillIn(), includeInstallSheet: true }),
};

/**
 * Export all walls of the open wall's room.
 * @param {'plan'|'cards'|'noprintpdf'|'printshop'} workflow
 * @returns {Promise<{ files: {name, bytes}[], skipped: object[] }>}
 */
WandExport.exportRoom = async function (workflow, opts = {}) {
  const NAME = { plan: 'montageplan', cards: 'bohrkarten', noprintpdf: 'messanleitung', printshop: 'druckerei-schablone' }[workflow];
  const room = WandExport.roomWalls(window.state, workflow);
  if (!room || !room.walls.length) throw new Error('An keiner Wand ist ein Bild.');
  await WandExport.ensurePdfLib();
  const go = WandExport.roomSheets(workflow, room.walls), done = [], skipped = [...room.skipped, ...go.left];
  for (const w of go.walls) done.push({ ...w, bytes: await _ER_PDF[workflow](w.model, opts) });
  if (!done.length) throw new Error(WandExport.nothingText(workflow, room.walls));
  if (workflow === 'printshop') return { files: done.map(w => ({ name: `${NAME}-wand-${w.letter.toLowerCase()}.pdf`, bytes: w.bytes })), skipped };

  const L = window.PDFLib, parts = [];
  let next = 2;                                                  // page 1 is the overview
  for (const w of done) { const d = await L.PDFDocument.load(w.bytes), n = d.getPageCount(); parts.push({ w, d, from: next, to: next + n - 1 }); next += n; }
  const doc = await L.PDFDocument.create(), kit = await WandExport.typeKit(doc);
  doc.setTitle(`${{ plan: 'Montageplan', cards: 'Bohrkarten', noprintpdf: 'Messanleitung' }[workflow]}, ganzer Raum`); doc.setCreator(WandBrand.name); doc.setLanguage('de');
  await WandExport.appendRoomPage(doc, kit, window.state, { units: opts.units, order: opts.installOrder, room: workflow === 'plan' ? opts.room : false, pages: parts.map(p => ({ wallId: p.w.wallId, from: p.from, to: p.to })) });
  kit.finish();
  for (const p of parts) for (const pg of await doc.copyPages(p.d, p.d.getPageIndices())) doc.addPage(pg);
  return { files: [{ name: `${NAME}-raum.pdf`, bytes: await doc.save() }], skipped };
};

/** Drill tables of all walls, one block per wall, each with its own column names. */
WandExport.roomCsv = function (opts) {
  return '\uFEFF' + WandExport.roomWalls(window.state, 'csv').walls.map(w => `${WandWorks.csvCell(WandExport.sides(w.model).foot)}\r\n${WandExport.drillTableCsv(w.model, opts).replace(/^\uFEFF/, '')}`).join('\r\n');
};
