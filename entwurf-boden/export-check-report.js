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

// Signs used in rule labels that our typefaces in the PDF do not have.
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
  const s = units === 'imperial' ? _ioWith(mm, units) : `${v.toFixed(1)} cm`;          // feet and inches (export-install.js)
  return signed && v > 0 ? '+' + s : s;
}

const _CR_STATUS = { pass: ['erfüllt', '#1f7a70'], fail: ['Fehler', '#c22a12'], invalid: ['ungültig', '#8a5a00'], soft: ['weich', '#8a5a00'], warn: ['Hinweis', '#8a5a00'] };

/**
 * @param {PDFDocument} pdfDoc
 * @param {object} model   export model with `checks`
 * @param {object} opts    { units: 'metric'|'imperial', selectedOnly?: boolean, kit? (shared: the caller finishes it) }
 * @returns {Promise<number>} number of pages appended (0 when no checks)
 */
WandExport.appendCheckReportPages = async function (pdfDoc, model, opts = {}) {
  const checks = model && model.checks;
  if (!checks) return 0;
  const kit = opts.kit || await WandExport.typeKit(pdfDoc), S = WandExport.SHEET, cw = S.w - 2 * S.m, T = WandExport.checkReportText;
  const units = opts.units === 'imperial' ? 'imperial' : 'metric', end = S.h - 44, at = { page: null, y: 0 };
  let pages = 0;
  const more = async () => { at.page = await WandExport.sheetPage(pdfDoc, kit, pages ? 'Prüf*bericht*, weiter' : 'Prüf*bericht*'); at.y = 116; pages++; };
  const room = async h => { if (at.y + h > end) await more(); };
  await more();

  // --- In one sentence ---
  const s = checks.summary, softFailed = checks.rules.filter(r => r.soft && !r.pass).length, hints = checks.implicit.filter(c => c.status === 'warn').reduce((n, c) => n + c.failures.length, 0);
  const onlySoft = !s.allPass && s.implicitPassed === s.implicit && softFailed === s.rules - s.rulesPassed;
  const tol = units === 'imperial' ? `${(checks.toleranceMm / 25.4).toFixed(3)} in` : `${String(checks.toleranceMm).replace('.', ',')} mm`;
  kit.box(at.page, S.m, at.y, cw, 58, s.allPass && !hints ? S.pale : s.allPass || onlySoft ? S.yellow : S.red, 14);
  kit.text(at.page, s.allPass ? (hints ? `Alles erfüllt, mit ${hints} ${hints === 1 ? 'Hinweis' : 'Hinweisen'}.` : 'Alles erfüllt.') : onlySoft ? 'Fast alles erfüllt.' : 'Es gibt Abweichungen.', S.m + 16, at.y + 25, { size: 16, track: -0.035 });
  kit.text(at.page, [`${s.rulesPassed} von ${s.rules} Regeln`, `${s.implicitPassed} von ${s.implicit} Grundprüfungen`, softFailed ? `${softFailed} weiche Regel${softFailed > 1 ? 'n' : ''} nicht ganz erfüllt` : '', `Toleranz ${tol}`].filter(Boolean).join('  ·  '), S.m + 16, at.y + 43, { size: 9.5 });
  at.y += 90;
  if (opts.selectedOnly) { kit.text(at.page, 'Der Export enthält nur ausgewählte Bilder. Geprüft wurde die ganze Wand.', S.m, at.y, { size: 9, color: S.quiet }); at.y += 18; }
  const heading = async t => { await room(60); kit.text(at.page, t, S.m, at.y, { size: 15, track: -0.035 }); at.y += 20; };

  // --- Basic checks ---
  await heading('Grundprüfungen');
  for (const c of checks.implicit) {
    await room(17);
    const [word, color] = _CR_STATUS[c.status] || _CR_STATUS.invalid;
    kit.text(at.page, word, S.m, at.y, { size: 9.5, font: 'bold', color }); kit.text(at.page, kit.fit(T(c.label, 120), cw - 60, { size: 9.5 }), S.m + 60, at.y, { size: 9.5 });
    at.y += 15;
    for (const f of c.failures) for (const l of kit.wrap(T(f.message, 300), cw - 60, { size: 8.8 })) { await room(13); kit.text(at.page, l, S.m + 60, at.y, { size: 8.8, color }); at.y += 12.5; }
    if (c.failures.length) at.y += 5;
  }
  at.y += 20;

  // --- Round the corner: facts, and what is nearly but not quite equal ---
  if (checks.corners && checks.corners.length) {
    await heading('Über Eck');
    const HEIGHT = { top: 'Oberkanten', middle: 'Mitten', bottom: 'Unterkanten' }, len = cm => _crLen(cm * 10, units);
    for (const c of checks.corners) {
      const near = c.gap === 'nearly' || (c.heights.some(h => h.state === 'nearly') && !c.heights.some(h => h.state === 'equal')), [word, color] = _CR_STATUS[near ? 'warn' : 'pass'];
      await room(17);
      kit.text(at.page, c.gap ? (near ? word : 'gemessen') : 'offen', S.m, at.y, { size: 9.5, font: 'bold', color: c.gap ? color : S.quiet });
      kit.text(at.page, `Ecke zu Wand ${c.letter}, ${String(c.angle).replace('.', ',')}°`, S.m + 60, at.y, { size: 9.5 }); at.y += 15;
      const same = c.heights.filter(h => h.state === 'equal').map(h => HEIGHT[h.what]), almost = c.heights.filter(h => h.state === 'nearly');
      const lines = !c.gap ? ['Auf einer der beiden Seiten hängt kein Bild.'] : [
        `Abstand zur Ecke: „${c.mine.name}“ ${len(c.mine.gap)}, „${c.theirs.name}“ an Wand ${c.letter} ${len(c.theirs.gap)}${c.gap === 'equal' ? ', gleich weit.' : c.gap === 'nearly' ? `. Fast gleich: ${len(Math.abs(c.mine.gap - c.theirs.gap))} Unterschied.` : '.'}`,
        same.length ? `${same.join(' und ')} auf gleicher Höhe.` : almost.length ? `${HEIGHT[almost[0].what]} fast auf gleicher Höhe: ${len(almost[0].diff)} Unterschied.` : 'Auf verschiedenen Höhen.'];
      for (const t of lines) for (const l of kit.wrap(T(t, 300), cw - 60, { size: 8.8 })) { await room(13); kit.text(at.page, l, S.m + 60, at.y, { size: 8.8, color: near && /ast (gleich|auf)/.test(t) ? color : S.quiet }); at.y += 12.5; }
      at.y += 5;
    }
    at.y += 20;
  }

  // --- Every rule: wanted, is, difference ---
  await heading('Regeln');
  const state = r => (r.soft && r.status === 'fail') ? 'soft' : r.status, num = k => r => (r.status === 'invalid' ? '–' : _crLen(r[k], units, k === 'residualMm'));
  if (checks.rules.length) await WandExport.sheetTable(kit, at, more, [
    { x: 0, label: 'Ergebnis', w: 56, get: r => { const [text, color] = _CR_STATUS[state(r)] || _CR_STATUS.invalid; return { text, color, font: 'bold' }; } },
    { x: 60, label: 'Regel', w: 170, get: r => T(r.label, 80) },
    { x: 238, label: 'Grösse', w: 108, get: r => ({ text: T(r.status === 'invalid' ? r.message || '' : r.quantity || '', 60), size: 8.5, color: S.quiet }) },
    { x: 400, label: 'Soll', right: true, get: num('targetMm') }, { x: 455, label: 'Ist', right: true, get: num('actualMm') }, { x: cw, label: 'Abweichung', right: true, get: num('residualMm') },
  ], checks.rules, { size: 9 });
  else { kit.text(at.page, 'Keine aktiven Regeln.', S.m, at.y, { size: 9.5, color: S.quiet }); at.y += 14; }

  // --- Decision log (conflict resolutions): archival record, never shortened ---
  const decisions = Array.isArray(model.decisions) ? model.decisions : [];
  if (decisions.length) {
    at.y += 28; await heading('Entscheidungen');
    for (const d of decisions) {
      await room(40);
      const when = new Date(d.at).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }), put = async (t, o) => { for (const l of kit.wrap(T(t, 600), cw, o)) { await room(13); kit.text(at.page, l, S.m, at.y, o); at.y += 12.5; } };
      await put(`${when}  ${d.chosen}`, { size: 9.5, font: 'bold' });
      await put('Konflikt: ' + (d.conflict || []).map(c => c.label).join(' / '), { size: 8.8, color: S.quiet });
      for (const c of d.consequences || []) await put('Folge: ' + c, { size: 8.8, color: S.quiet });
      at.y += 6;
    }
  }
  if (!opts.kit) kit.finish();
  return pages;
};
