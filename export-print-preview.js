window.WandExport = window.WandExport || {};
const PREVIEW_HEIGHT_PX = 200;
const PREVIEW_WIDTH_PX  = 560;  // matches the modal column width at typical viewports
const PREVIEW_PAD_PX    = 12;
WandExport.renderPrintPreview = function (input) {
if (!input || !input.wallMm || !Array.isArray(input.frames)) {
return { svg: '', caption: WandExport.say('Kein Bild an der Wand. Platzier zuerst eins.', 'Keine Komposition vorhanden.') };
}
const W = input.wallMm.widthMm;
const H = input.wallMm.heightMm;
if (!(W > 0) || !(H > 0)) {
return { svg: '', caption: 'Wandgrösse ungültig.' };
}
const availW = PREVIEW_WIDTH_PX  - 2 * PREVIEW_PAD_PX;
const availH = PREVIEW_HEIGHT_PX - 2 * PREVIEW_PAD_PX;
const sx = availW / W;
const sy = availH / H;
const s  = Math.min(sx, sy);
const drawnW = W * s;
const drawnH = H * s;
const ox = (PREVIEW_WIDTH_PX  - drawnW) / 2;
const oy = PREVIEW_PAD_PX;
const toX = (mm) => ox + mm * s;
const toY = (mm) => oy + mm * s;
function rect(xMm, yMm, wMm, hMm, attrs) {
return `<rect x="${toX(xMm).toFixed(2)}" y="${toY(yMm).toFixed(2)}" ` +
`width="${(wMm * s).toFixed(2)}" height="${(hMm * s).toFixed(2)}" ${attrs}/>`;
}
let body = '';
body += rect(0, 0, W, H, 'fill="#fff" stroke="#cfd6df" stroke-width="1"');
for (const z of (input.zones || [])) {
const col = z.blocks === 'drill' ? '#e53935' : '#8d6e63';
body += rect(z.xMm, z.yMm, z.widthMm, z.heightMm,
`fill="${z.blocks === 'drill' ? 'rgba(229,57,53,0.12)' : 'rgba(141,110,99,0.14)'}" stroke="${col}" stroke-width="0.8"`);
}
for (const f of input.frames) {
body += rect(f.xMm, f.yMm, f.widthMm, f.heightMm,
'fill="rgba(67,97,238,0.10)" stroke="#4361ee" stroke-width="1"');
}
if (input.paper || input.printBounds) {
const pb = input.paper || input.printBounds;
body += rect(pb.minX, pb.minY, pb.widthMm, pb.heightMm,
'fill="none" stroke="#e63946" stroke-width="1.4" stroke-dasharray="6 3"');
}
if (input.strategy && input.strategy.kind === 'multi-strip-vertical' &&
Array.isArray(input.strategy.strips)) {
for (const strip of input.strategy.strips) {
body += rect(strip.minX, strip.minY, strip.widthMm, strip.heightMm,
'fill="rgba(230,57,70,0.05)" stroke="none"');
if (strip.index < strip.count) {
const xMm = strip.maxX;
body += `<line x1="${toX(xMm).toFixed(2)}" y1="${toY(strip.minY).toFixed(2)}" ` +
`x2="${toX(xMm).toFixed(2)}" y2="${toY(strip.maxY).toFixed(2)}" ` +
`stroke="#e63946" stroke-width="0.8" stroke-dasharray="3 2"/>`;
}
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
let caption = '';
if (input.printBounds) {
const pb = input.printBounds;
const wCm = (pb.widthMm  / 10).toFixed(1);
const hCm = (pb.heightMm / 10).toFixed(1);
const xCm = (pb.minX / 10).toFixed(1);
const yCm = (pb.minY / 10).toFixed(1);
const inch = window.WandUnits && WandUnits.isImperial(), len = (mm, cm) => (inch ? WandUnits.screenLength(mm / 10) : `${cm} cm`);
caption  = WandExport.say(`<span class="ep-row"><b>Grösse:</b> ${inch ? len(pb.widthMm) : wCm} × ${len(pb.heightMm, hCm)}</span>`, `<span class="ep-row"><b>Schablonenbereich:</b> ${wCm} × ${hCm} cm</span>`);
caption += WandExport.say(`<span class="ep-row"><b>Obere linke Ecke:</b> ${len(pb.minX, xCm)} von links, ${len(pb.minY, yCm)} von oben</span>`, `<span class="ep-row"><b>Start:</b> ${xCm} cm von links · ${yCm} cm von oben</span>`);
}
if (input.chosen) caption += `<span class="ep-row"><b>Gewählt:</b> ${_escape(input.chosen)}</span>`;
if (input.strategy && input.strategy.label) {
caption += `<span class="ep-row"><b>Empfohlen:</b> ${_escape(input.strategy.label)}</span>`;
}
caption += `<span class="ep-row ep-do-not-scale">${WandExport.say('Mit 100 % drucken, nicht „An Seite anpassen“.', 'Nicht skalieren — 100 % drucken.')}</span>`;
return { svg, caption };
};
function _escape(s) {
return String(s).replace(/[&<>"']/g, c =>
({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
