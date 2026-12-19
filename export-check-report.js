// ============================================================
// WANDKOMPOSITION — PDF "Prüfbericht" pages
// ============================================================
// Appends one or more A4 pages listing every layout rule with target,
// actual, deviation and status, plus the implicit checks (inside wall,
// no overlap, staircase). Data comes from exportModel.checks
// (WandExport.buildChecksForExport → WandChecks.evaluate), so the PDF,
// the in-app "Layout-Prüfung" panel and the tests share one source.
//
// Used by renderPrintShopPdf and renderNoPrintGuidePdf when called with
// `includeCheckReport: true` (the export modal always does).
// ============================================================

window.WandExport = window.WandExport || {};

// Characters used in rule labels that Helvetica/WinAnsi cannot encode.
const _CR_REPLACE = [
  // Spaced so "B4↓→B1↑" reads "B4 unten -> B1 oben"; safeBlueprintText
  // collapses the extra whitespace.
  [/→/g, ' -> '], [/←/g, ' <- '], [/↑/g, ' oben '], [/↓/g, ' unten '],
  [/↕/g, ' vert. '], [/↔/g, ' <-> '], [/≥/g, '>='], [/≤/g, '<='], [/−/g, '-'], [/Δ/g, 'd'], [/✓/g, 'OK'], [/✗/g, 'X'],
];

WandExport.checkReportText = function (s, maxLength = 80) {
  let t = s == null ? '' : String(s);
  for (const [re, rep] of _CR_REPLACE) t = t.replace(re, rep);
  t = t.replace(/\s+([:,.;)])/g, '$1');
  return WandExport.safeBlueprintText ? WandExport.safeBlueprintText(t, maxLength) : t;
};

function _crLen(mm, units, signed) {
  if (mm == null || !Number.isFinite(mm)) return '–';
  const v = units === 'imperial' ? mm / 25.4 : mm / 10;
  const s = units === 'imperial' ? `${v.toFixed(2)} in` : `${v.toFixed(1)} cm`;
  return signed && v > 0 ? '+' + s : s;
}

// Split text into lines of at most maxChars, breaking at spaces.
function _crWrap(text, maxChars) {
  const words = String(text).split(' ');
  const lines = []; let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > maxChars) { lines.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

const _CR_STATUS = { pass: 'OK', fail: 'FEHLER', invalid: 'UNGÜLTIG', soft: 'WEICH', warn: 'HINWEIS' };

/**
 * @param {PDFDocument} pdfDoc
 * @param {object} model   export model with `checks`
 * @param {object} opts    { units: 'metric'|'imperial', selectedOnly?: boolean }
 * @returns {Promise<number>} number of pages appended (0 when no checks)
 */
WandExport.appendCheckReportPages = async function (pdfDoc, model, opts = {}) {
  const checks = model && model.checks;
  if (!checks) return 0;
  const { rgb, StandardFonts } = PDFLib;
  const { mmToPt } = WandExport;
  const units = opts.units === 'imperial' ? 'imperial' : 'metric';
  const T = WandExport.checkReportText;

  const font  = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const black = rgb(0, 0, 0), grey = rgb(0.4, 0.4, 0.4);
  const red = rgb(0.71, 0.14, 0.09), green = rgb(0.12, 0.48, 0.2), amber = rgb(0.54, 0.35, 0);
  const statusColor = st => st === 'pass' ? green : st === 'fail' ? red : amber;

  const A4W = mmToPt(210), A4H = mmToPt(297), MAR = mmToPt(18);
  const rowH = mmToPt(6);
  // Status | Regel | Grösse | Soll | Ist | Abweichung
  const colW = [18, 62, 40, 20, 20, 22].map(mmToPt);
  const tblW = colW.reduce((a, b) => a + b, 0);

  let pages = 0, page, y;
  const newPage = (continued) => {
    page = pdfDoc.addPage([A4W, A4H]); pages++;
    y = A4H - MAR;
    page.drawText(continued ? 'Prüfbericht (Fortsetzung)' : 'Prüfbericht', { x: MAR, y: y - 14, size: 16, font: fontB, color: black });
    y -= mmToPt(12);
    page.drawText(WandExport.checkReportText(`Wandkomposition  |  ${model.variant ? model.variant.name + '  |  ' : ''}Prüfbericht  |  ${new Date().toLocaleDateString('de-DE')}`, 120),
      { x: MAR, y: mmToPt(10), size: 7, font, color: rgb(0.6, 0.6, 0.6) });
  };
  const header = () => {
    page.drawRectangle({ x: MAR, y: y - rowH, width: tblW, height: rowH, color: rgb(0.1, 0.1, 0.18) });
    let x = MAR + 3;
    ['Status', 'Regel', 'Grösse', 'Soll', 'Ist', 'Abweichung'].forEach((h, i) => {
      page.drawText(h, { x, y: y - rowH + 5, size: 7.5, font: fontB, color: rgb(1, 1, 1) });
      x += colW[i];
    });
    y -= rowH;
  };
  const ensureRoom = (needed) => {
    if (y - needed < MAR + mmToPt(10)) { newPage(true); header(); }
  };

  newPage(false);
  const s = checks.summary;
  const tol = units === 'imperial' ? `${(checks.toleranceMm / 25.4).toFixed(3)} in` : `${String(checks.toleranceMm).replace('.', ',')} mm`;
  const softFailed = checks.rules.filter(r => r.soft && !r.pass).length;
  const onlySoft = !s.allPass && s.implicitPassed === s.implicit && softFailed === s.rules - s.rulesPassed;
  page.drawText(`${s.rulesPassed} / ${s.rules} Regeln erfüllt` +
    (softFailed ? `  ·  ${softFailed} weich nicht ganz erfüllt` : '') +
    `  ·  Grundprüfungen ${s.implicitPassed} / ${s.implicit}  ·  Toleranz ${tol}`,
    { x: MAR, y: y - 10, size: 10, font: fontB, color: s.allPass ? green : onlySoft ? amber : red });
  y -= mmToPt(7);
  const notes = [
    'Jede aktive Layout-Regel mit Soll- und Ist-Wert. "OK" = Abweichung innerhalb der Toleranz.',
  ];
  if (opts.selectedOnly) notes.push('Hinweis: Export enthält nur ausgewählte Bilder; geprüft wurde die gesamte Wand.');
  for (const n of notes) {
    page.drawText(T(n, 120), { x: MAR, y: y - 8, size: 8, font, color: grey });
    y -= mmToPt(5);
  }
  y -= mmToPt(3);

  header();
  checks.rules.forEach((r, i) => {
    ensureRoom(rowH);
    if (i % 2 === 0) page.drawRectangle({ x: MAR, y: y - rowH, width: tblW, height: rowH, color: rgb(0.97, 0.97, 0.97) });
    // Soft (P3) rules that miss their target are "WEICH", not "FEHLER".
    const st = (r.soft && r.status === 'fail') ? 'soft' : r.status;
    const cells = r.status === 'invalid'
      ? [_CR_STATUS.invalid, T(r.label, 40), T(r.message || '', 26), '–', '–', '–']
      : [_CR_STATUS[st], T(r.label, 40), T(r.quantity || '', 26),
         _crLen(r.targetMm, units), _crLen(r.actualMm, units), _crLen(r.residualMm, units, true)];
    let x = MAR + 3;
    cells.forEach((c, ci) => {
      page.drawText(c, { x, y: y - rowH + 5, size: 7.5,
        font: ci === 0 ? fontB : font, color: ci === 0 ? statusColor(st === 'soft' ? 'invalid' : r.status) : black });
      x += colW[ci];
    });
    y -= rowH;
  });
  if (checks.rules.length === 0) {
    ensureRoom(rowH);
    page.drawText('Keine aktiven Layout-Regeln.', { x: MAR + 3, y: y - rowH + 5, size: 8, font, color: grey });
    y -= rowH;
  }

  // Implicit checks
  y -= mmToPt(6);
  ensureRoom(mmToPt(10));
  page.drawText('Grundprüfungen', { x: MAR, y: y - 10, size: 11, font: fontB, color: black });
  y -= mmToPt(7);
  for (const c of checks.implicit) {
    ensureRoom(rowH);
    page.drawText(_CR_STATUS[c.status], { x: MAR + 3, y: y - rowH + 5, size: 7.5, font: fontB, color: statusColor(c.status) });
    page.drawText(T(c.label, 90), { x: MAR + 3 + colW[0], y: y - rowH + 5, size: 7.5, font, color: black });
    y -= rowH;
    for (const f of c.failures) {
      ensureRoom(rowH);
      page.drawText(T(f.message, 110), { x: MAR + 3 + colW[0] + mmToPt(3), y: y - rowH + 5, size: 7, font, color: c.status === 'warn' ? amber : red });
      y -= rowH;
    }
  }
  // Decision log (conflict resolutions) — archival record.
  const decisions = Array.isArray(model.decisions) ? model.decisions : [];
  if (decisions.length) {
    y -= mmToPt(6);
    ensureRoom(mmToPt(14));
    page.drawText('Entscheidungen', { x: MAR, y: y - 10, size: 11, font: fontB, color: black });
    y -= mmToPt(7);
    for (const d of decisions) {
      const when = new Date(d.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
      ensureRoom(rowH * 3);
      page.drawText(T(`${when}  ${d.chosen}`, 110), { x: MAR + 3, y: y - rowH + 5, size: 7.5, font: fontB, color: black });
      y -= rowH;
      // Archival record: wrap instead of truncating.
      const rules = (d.conflict || []).map(c => T(c.label, 200)).join(' / ');
      const lines = [..._crWrap(`Konflikt: ${rules}`, 115),
                     ...(d.consequences || []).flatMap(c => _crWrap(`Folge: ${T(c, 300)}`, 115))];
      for (const line of lines) {
        ensureRoom(rowH);
        page.drawText(line, { x: MAR + 6, y: y - rowH + 5, size: 7, font, color: grey });
        y -= rowH;
      }
    }
  }
  return pages;
};
