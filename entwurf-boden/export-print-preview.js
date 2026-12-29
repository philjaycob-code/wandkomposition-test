// ============================================================
// WANDKOMPOSITION — Export Modal "Schablonen-Vorschau"
// ============================================================
// Inline SVG miniature of the print plan rendered into
// #export-print-preview-body inside the export modal. Updates live
// whenever export-modal.js calls `_refreshModalEstimates` (workflow,
// format, custom roll width, selected-only —
// every option that changes the model or the
// chosen page format funnels through that single refresh path).
//
// Hard rule: this module NEVER computes geometry. It calls the shared
// `WandExport.calculatePrintBounds` + `WandExport.planPrintStrategies`
// helpers — the exact same functions the PDF renderer uses for the
// instruction page placement text. That way the miniature can't drift
// from what the PDF actually produces.
//
// Visual scope (V1):
//   • wall outline (solid)
//   • frame outlines (solid, no fill)
//   • print bounds rectangle (dashed) — what the printed page covers
//   • caption: Schablonenbereich W × H cm, Start: X / Y cm,
//     Empfohlen: <strategy label>, "Nicht skalieren — 100 %"
//
// What's out of V1 (cover in follow-up if needed):
//   • drill points / mounts
//   • per-strip seam visualisation
//   • dimension lines
//   • colour
//   • image thumbnails
//
// Owned-by separation:
//   • The DOM container + section title come from index.html.
//   • This module owns the SVG markup + caption text.
//   • Lifecycle (when to refresh) lives in export-modal.js.
// ============================================================

window.WandExport = window.WandExport || {};

// SVG viewport — fixed pixel height keeps the modal layout stable.
// The SVG itself preserves aspect ratio of the wall, so the actual
// drawing area within is letterboxed; we use a generous viewBox so
// the wall sits comfortably with breathing room.
const PREVIEW_HEIGHT_PX = 200;
const PREVIEW_WIDTH_PX  = 560;  // matches the modal column width at typical viewports
const PREVIEW_PAD_PX    = 12;

WandExport.renderPrintPreview = function (input) {
  // input: { wallMm: {widthMm, heightMm}, frames: model.frames[],
  //          printBounds, strategy, paper (area on the wall), chosen (label of a format picked by hand) }
  if (!input || !input.wallMm || !Array.isArray(input.frames)) {
    return { svg: '', caption: 'Keine Komposition vorhanden.' };
  }
  const W = input.wallMm.widthMm;
  const H = input.wallMm.heightMm;
  if (!(W > 0) || !(H > 0)) {
    return { svg: '', caption: 'Wandgrösse ungültig.' };
  }

  // Scale the wall to fit inside the SVG viewport with padding.
  const availW = PREVIEW_WIDTH_PX  - 2 * PREVIEW_PAD_PX;
  const availH = PREVIEW_HEIGHT_PX - 2 * PREVIEW_PAD_PX;
  const sx = availW / W;
  const sy = availH / H;
  const s  = Math.min(sx, sy);
  const drawnW = W * s;
  const drawnH = H * s;
  // Centre horizontally; keep the wall anchored to top of the available
  // strip so the caption can hug the bottom of the section.
  const ox = (PREVIEW_WIDTH_PX  - drawnW) / 2;
  const oy = PREVIEW_PAD_PX;

  // Translate a world-mm point into the SVG coordinate system.
  const toX = (mm) => ox + mm * s;
  const toY = (mm) => oy + mm * s;

  function rect(xMm, yMm, wMm, hMm, attrs) {
    return `<rect x="${toX(xMm).toFixed(2)}" y="${toY(yMm).toFixed(2)}" ` +
           `width="${(wMm * s).toFixed(2)}" height="${(hMm * s).toFixed(2)}" ${attrs}/>`;
  }

  let body = '';
  // Wall outline.
  body += rect(0, 0, W, H, 'fill="#fff" stroke="#cfd6df" stroke-width="1"');
  // Keep-clear zones (schematic, behind frames).
  for (const z of (input.zones || [])) {
    const col = z.blocks === 'drill' ? '#e53935' : '#8d6e63';
    body += rect(z.xMm, z.yMm, z.widthMm, z.heightMm,
      `fill="${z.blocks === 'drill' ? 'rgba(229,57,53,0.12)' : 'rgba(141,110,99,0.14)'}" stroke="${col}" stroke-width="0.8"`);
  }
  // Frames.
  for (const f of input.frames) {
    body += rect(f.xMm, f.yMm, f.widthMm, f.heightMm,
      'fill="rgba(67,97,238,0.10)" stroke="#4361ee" stroke-width="1"');
  }
  // The paper on the wall (dashed): the PDF page as far as the wall goes, or what has to be on it.
  if (input.paper || input.printBounds) {
    const pb = input.paper || input.printBounds;
    body += rect(pb.minX, pb.minY, pb.widthMm, pb.heightMm,
      'fill="none" stroke="#e63946" stroke-width="1.4" stroke-dasharray="6 3"');
  }

  // Multi-strip markers: when the chosen strategy splits the template
  // into vertical strips, draw a faint tinted band + "Bahn N" label per
  // strip and a dashed seam line at each boundary. Purely schematic —
  // the authoritative geometry is the shared strip layout, reused here.
  if (input.strategy && input.strategy.kind === 'multi-strip-vertical' &&
      Array.isArray(input.strategy.strips)) {
    for (const strip of input.strategy.strips) {
      // Tinted band for the whole strip column (within the print bounds).
      body += rect(strip.minX, strip.minY, strip.widthMm, strip.heightMm,
        'fill="rgba(230,57,70,0.05)" stroke="none"');
      // Seam line at the strip's right edge (except the last strip).
      if (strip.index < strip.count) {
        const xMm = strip.maxX;
        body += `<line x1="${toX(xMm).toFixed(2)}" y1="${toY(strip.minY).toFixed(2)}" ` +
                `x2="${toX(xMm).toFixed(2)}" y2="${toY(strip.maxY).toFixed(2)}" ` +
                `stroke="#e63946" stroke-width="0.8" stroke-dasharray="3 2"/>`;
      }
      // "Bahn N" label centred in the strip column, near the top.
      const cxMm = strip.minX + strip.widthMm / 2;
      const lyMm = strip.minY + Math.min(strip.heightMm * 0.12, 80);
      body += `<text x="${toX(cxMm).toFixed(2)}" y="${toY(lyMm).toFixed(2)}" ` +
              `font-size="9" fill="#e63946" text-anchor="middle" ` +
              `font-family="sans-serif">Bahn ${strip.index}</text>`;
    }
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `viewBox="0 0 ${PREVIEW_WIDTH_PX} ${PREVIEW_HEIGHT_PX}" ` +
    `width="100%" height="${PREVIEW_HEIGHT_PX}" ` +
    `preserveAspectRatio="xMidYMid meet" ` +
    `class="export-print-preview-svg">` +
    body +
    '</svg>';

  // Caption: print area + placement + recommended strategy.
  let caption = '';
  if (input.printBounds) {
    const pb = input.printBounds;
    const wCm = (pb.widthMm  / 10).toFixed(1);
    const hCm = (pb.heightMm / 10).toFixed(1);
    const xCm = (pb.minX / 10).toFixed(1);
    const yCm = (pb.minY / 10).toFixed(1);
    caption  = `<span class="ep-row"><b>Schablonenbereich:</b> ${wCm} × ${hCm} cm</span>`;
    caption += `<span class="ep-row"><b>Start:</b> ${xCm} cm von links · ${yCm} cm von oben</span>`;
  }
  if (input.chosen) caption += `<span class="ep-row"><b>Gewählt:</b> ${_escape(input.chosen)}</span>`;
  if (input.strategy && input.strategy.label) {
    caption += `<span class="ep-row"><b>Empfohlen:</b> ${_escape(input.strategy.label)}</span>`;
  }
  caption += `<span class="ep-row ep-do-not-scale">Nicht skalieren — 100 % drucken.</span>`;

  return { svg, caption };
};

// Tiny HTML escape for safe insertion of strategy labels.
function _escape(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
