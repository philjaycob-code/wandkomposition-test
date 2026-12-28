window.WandExport = window.WandExport || {};
WandExport._calibration = {
done:  false,
corrX: 1,
corrY: 1,
accuracy: null,
};
WandExport._downloadPdf = function(bytes, filename) {
WandExport._downloadBlob(new Blob([bytes], { type: 'application/pdf' }), filename);
};
WandExport._saved = [];                                   // files of the running export, for _showSaved
WandExport._showSaved = function (names) {
const p = document.getElementById('export-saved'), go = document.getElementById('btn-export-go'), done = names.length > 0;
p.hidden = !done;
p.textContent = !done ? '' : names.length === 1 ? `„${names[0]}“ ist gespeichert. Du findest die Datei bei deinen Downloads.` : `${names.length} Dateien sind gespeichert: ${names.join(', ')}. Du findest sie bei deinen Downloads.`;
document.getElementById('btn-export-close2').hidden = done;
document.getElementById('btn-export-done').hidden = !done;
go.className = `btn ${done ? 'btn-secondary' : 'btn-primary'}`;
go.textContent = done ? 'Nochmals exportieren' : 'Exportieren';
};
WandExport._downloadBlob = function(blob, filename) {
const url  = URL.createObjectURL(blob);
const a    = document.createElement('a');
a.href = url; a.download = filename; a.click();
WandExport._saved.push(filename);
setTimeout(() => URL.revokeObjectURL(url), 10000);
};
WandExport._warn = function(el, msg) {
if (!el) return;
el.textContent = msg;
el.style.display = msg ? 'block' : 'none';
};
WandExport._renderPreflight = function(result) {
const warnEl = document.getElementById('export-warning');
const btn    = document.getElementById('btn-export-go');
if (!warnEl) return false;
if (!result || result.issues.length === 0) {
warnEl.innerHTML = '';
warnEl.style.display = 'none';
warnEl.classList.remove('export-warning-critical', 'export-warning-warning', 'export-warning-info');
if (btn) { btn.disabled = false; btn.title = ''; }
return false;
}
const order = { critical: 0, warning: 1, info: 2 };
const sorted = (result.nothing ? result.issues.filter(i => i.type === 'nothing-to-drill') : [...result.issues]).sort((a, b) =>
(order[a.severity] ?? 99) - (order[b.severity] ?? 99));
const escape = (s) => String(s).replace(/[&<>"']/g, c =>
({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const iconFor = (sev) => sev === 'critical' ? WandIcons.svg('close', 13) : sev === 'warning' ? WandIcons.svg('warning', 14) : 'i';
const items = sorted.map(i => `
    <li class="export-preflight-item export-preflight-${escape(i.severity)}" data-issue-type="${escape(i.type)}"${i.frameId ? ` data-frame-id="${escape(i.frameId)}"` : ''}>
      <span class="export-preflight-icon" aria-hidden="true">${iconFor(i.severity)}</span>
      <span class="export-preflight-msg">${escape(i.message)}${i.wallId && i.wallId !== state.activeWallId ? ` <button type="button" class="export-open-wall" data-open-wall="${escape(i.wallId)}">Wand ${escape(i.letter)} öffnen</button>` : ''}</span>
    </li>`).join('');
warnEl.innerHTML = `
    ${result.nothing ? '' : `<div class="export-preflight-header" data-testid="export-preflight-summary">${escape(result.summary)}</div>`}
    <ul class="export-preflight-list" data-testid="export-preflight-list">${items}</ul>
    ${result.hasCritical && !result.nothing
? '<div class="export-preflight-blocker" data-testid="export-preflight-blocker">Export blockiert — bitte zuerst kritische Punkte beheben.</div>'
: ''}
  `;
warnEl.style.display = 'block';
warnEl.classList.remove('export-warning-critical', 'export-warning-warning', 'export-warning-info');
warnEl.classList.add(
result.hasCritical ? 'export-warning-critical' :
result.hasWarning  ? 'export-warning-warning'  :
'export-warning-info');
if (btn) {
btn.disabled = !!result.hasCritical;
btn.title = result.nothing ? result.nothing : result.hasCritical
? 'Export ist wegen kritischer Probleme deaktiviert.'
: '';
}
return !!result.hasCritical;
};
WandExport._readCustomRollWidthMm = function() {
const el = document.getElementById('export-ps-custom-roll-width');
if (!el) return NaN;
const raw = el.value;
if (raw === '' || raw == null) return NaN;
return Number(raw);
};
const _PS_LS_KEY = (window.WandConstants && WandConstants.LS_KEYS &&
WandConstants.LS_KEYS.UI_EXPORT_PRINTSHOP_OPTIONS) ||
'wandkomposition.export.printshopOptions';
const _OPTS_LS_KEY = (window.WandConstants && WandConstants.LS_KEYS &&
WandConstants.LS_KEYS.UI_EXPORT_OPTIONS) ||
'wandkomposition.export.options';
const _KNOWN_WORKFLOWS = ['cards', 'tiled', 'printshop', 'noprint', 'noprintpdf', 'csv', 'rail', 'railcsv'];
const _KNOWN_ORIENTATIONS = ['auto', 'portrait', 'landscape'];
function _knownPrintShopFormatIds() {
const sel = document.getElementById('export-ps-format');
if (!sel) return [];
return Array.from(sel.options).map(o => o.value);
}
WandExport._loadPrintShopOptions = function() {
try {
const raw = localStorage.getItem(_PS_LS_KEY);
if (!raw) return {};
const parsed = JSON.parse(raw);
if (!parsed || typeof parsed !== 'object') return {};
return parsed;
} catch (_) {
return {};
}
};
WandExport._savePrintShopOptions = function() {
try {
const fmtEl = document.getElementById('export-ps-format');
if (!fmtEl) return;
const payload = { formatId: fmtEl.value };
const widthRaw = WandExport._readCustomRollWidthMm();
if (Number.isFinite(widthRaw)) payload.customRollWidthMm = widthRaw;
localStorage.setItem(_PS_LS_KEY, JSON.stringify(payload));
} catch (_) { /* swallow */ }
};
WandExport._restorePrintShopOptionsToDom = function() {
const data = WandExport._loadPrintShopOptions();
const fmtEl = document.getElementById('export-ps-format');
if (!fmtEl) return;
if (data.formatId && _knownPrintShopFormatIds().includes(data.formatId)) {
fmtEl.value = data.formatId;
}
const widthEl = document.getElementById('export-ps-custom-roll-width');
if (widthEl &&
typeof WandExport.isValidCustomRollWidthMm === 'function' &&
WandExport.isValidCustomRollWidthMm(data.customRollWidthMm)) {
widthEl.value = String(data.customRollWidthMm);
}
const row  = document.getElementById('export-ps-custom-roll-row');
const hint = document.getElementById('export-ps-custom-roll-hint');
const isCustom = fmtEl.value === 'ROLL_CUSTOM';
if (row)  row.style.display  = isCustom ? 'grid'  : 'none';
if (hint) hint.style.display = isCustom ? 'block' : 'none';
};
WandExport._loadExportOptions = function() {
try {
const raw = localStorage.getItem(_OPTS_LS_KEY);
if (!raw) return {};
const parsed = JSON.parse(raw);
if (!parsed || typeof parsed !== 'object') return {};
return parsed;
} catch (_) {
return {};
}
};
WandExport._saveExportOptions = function() {
try {
const workflowEl  = document.querySelector('input[name="export-workflow"]:checked');
const orientEl    = document.getElementById('export-orientation');
const selOnlyEl   = document.getElementById('export-sel-only');
const inclCalibEl = document.getElementById('export-incl-calib');
if (!workflowEl && !orientEl && !selOnlyEl && !inclCalibEl) return;
const payload = {};
if (workflowEl)  payload.workflow = workflowEl.value;
if (orientEl)    payload.tiledOrientation = orientEl.value;
if (selOnlyEl)   payload.selectedOnly = !!selOnlyEl.checked;
if (inclCalibEl) payload.includeCalibration = !!inclCalibEl.checked;
const orderEl = document.getElementById('export-install-order');
if (orderEl) payload.installOrder = orderEl.value;
localStorage.setItem(_OPTS_LS_KEY, JSON.stringify(payload));
} catch (_) { /* swallow */ }
};
WandExport._restoreExportOptionsToDom = function() {
const data = WandExport._loadExportOptions();
const tiledPanel    = document.getElementById('export-opts-tiled');
const printshopPanel = document.getElementById('export-opts-printshop');
function _syncPanels() {
const active = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
if (tiledPanel)     tiledPanel.style.display     = active === 'tiled'    ? 'block' : 'none';
if (printshopPanel) printshopPanel.style.display = active === 'printshop' ? 'block' : 'none';
}
if (typeof data.workflow === 'string' && _KNOWN_WORKFLOWS.includes(data.workflow)) {
const radio = document.querySelector(`input[name="export-workflow"][value="${data.workflow}"]`);
if (radio) radio.checked = true;
}
_syncPanels();
if (typeof data.tiledOrientation === 'string' &&
_KNOWN_ORIENTATIONS.includes(data.tiledOrientation)) {
const orientEl = document.getElementById('export-orientation');
if (orientEl) orientEl.value = data.tiledOrientation;
}
if (typeof data.installOrder === 'string' && (WandExport.INSTALL_ORDERS || []).includes(data.installOrder)) {
const el = document.getElementById('export-install-order');
if (el) el.value = data.installOrder;
}
if (typeof data.selectedOnly === 'boolean') {
const el = document.getElementById('export-sel-only');
if (el) el.checked = data.selectedOnly;
}
if (typeof data.includeCalibration === 'boolean') {
const el = document.getElementById('export-incl-calib');
if (el) el.checked = data.includeCalibration;
}
};
WandExport._runPreflightForModal = function(want) {
if (typeof WandExport.runPreflight !== 'function') return null;
try {
const workflow    = want || document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
const selectedOnly = document.getElementById('export-sel-only')?.checked || false;
const formatId    = document.getElementById('export-ps-format')?.value || 'auto';
const customRollWidthMm = WandExport._readCustomRollWidthMm();
const room = WandExport._allWalls() ? WandExport.roomWalls(state, workflow) : null, go = room && WandExport.roomSheets(workflow, room.walls).walls;
if (room) {
const pf = WandExport.roomPreflight(go.length ? { ...room, walls: go } : room, m => WandExport._preflightOf(m, workflow, formatId, customRollWidthMm));
if (room.walls.length && !go.length) {                      // every wall is left out: the button would only end in an error (MZ-4)
pf.nothing = WandExport.nothingText(workflow, room.walls); pf.hasCritical = true;
pf.issues.push({ severity: 'critical', type: 'nothing-to-drill', message: pf.nothing });
}
return pf;
}
const model = WandExport.createExportModelFromState(WandExport.sheetWall(window.state, workflow), {
selectedOnly,
onWarn: () => {},   // preflight subsumes these; collect via WandExport.runPreflight
onError: () => {},
});
const pf = WandExport._preflightOf(model, workflow, formatId, customRollWidthMm), only = selectedOnly && WandExport.onlyCords(window.state, workflow);
if (only) for (const i of pf.issues) if (i.type === 'no-frames') i.message = only;
return pf;
} catch (e) {
console.error('[WandExport] preflight failed', e);
return null;
}
};
WandExport.onlyCords = function (s, workflow) {
const own = WandExport.sheetWall(s, workflow), picked = own.allFrames && s.selectedFrameIds ? own.allFrames.filter(f => s.selectedFrameIds.has(f.id)) : [];
if (!picked.length || picked.some(f => own.frames.includes(f))) return '';
return picked.length === 1 ? 'Das ausgewählte Bild hängt an der Galerieschiene und braucht kein Loch.' : 'Die ausgewählten Bilder hängen an der Galerieschiene und brauchen kein Loch.';
};
WandExport._preflightOf = function (model, workflow, formatId, customRollWidthMm) {
let tiledEstimate = null;
if (workflow === 'tiled' && model && WandExport.printItems(model).length > 0 &&
typeof WandExport.calculatePrintBounds === 'function' &&
typeof WandExport.estimateA4PageCount === 'function') {
const pb = WandExport.calculatePrintBounds(WandExport.printBoxes(model), {
paddingMm: WandExport.TILED_PADDING_MM,
wallMm: null,
});
if (pb) tiledEstimate = WandExport.estimateA4PageCount(pb.print);
}
return WandExport.runPreflight(model, { workflow, formatId, tiledEstimate, customRollWidthMm });
};
WandExport._allWalls = () => !document.getElementById('export-scope').hidden && document.querySelector('input[name="export-scope"]:checked')?.value === 'all';
WandExport._previewWall = function (workflow) {
const room = ['tiled', 'printshop'].includes(workflow) && WandExport._allWalls() ? WandExport.roomWalls(window.state, workflow) : null;
const walls = room ? WandExport.roomSheets(workflow, room.walls).walls : [];
return walls.some(w => w.wallId === state.activeWallId) ? null : walls[0] || null;
};
WandExport._refreshScope = function () {
const box = document.getElementById('export-scope'), chosen = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan', both = chosen === 'rail' && document.querySelector('.export-modal').dataset.view === 'ways' && !!WandExport.screwWall(state), workflow = both ? 'plan' : chosen;
const room = WandExport.roomWalls(window.state, workflow);
box.hidden = !room || !WandExport.ROOM_WORKFLOWS.includes(workflow);
const all = WandExport._allWalls(), only = document.getElementById('export-sel-only');
if (only) only.disabled = all;                                  // a selection belongs to the open wall
if (box.hidden) return;
const go = WandExport.roomSheets(workflow, room.walls), letters = (go.walls.length ? go.walls : room.walls).map(w => w.letter), me = WandRoom.letter(state, state.activeWallId), shown = WandExport._previewWall(workflow);
document.getElementById('export-scope-one').textContent = `Diese Wand (${me})`;
document.getElementById('export-scope-all').textContent = `Alle Wände im Raum (${letters.join(', ') || 'keine mit Bildern'})`;
const cords = () => { const on = WandExport.roomWalls(window.state, 'rail').walls.map(w => w.letter); return on.length && on.length < letters.length ? `Der Plan für die Galerieschiene ist nur für Wand ${on.join(', ')}.` : ''; };
const files = ['tiled', 'printshop'].includes(workflow);            // the drill strip says it itself (home-export.js)
document.getElementById('export-scope-note').textContent = !all || (room.walls.length && !go.walls.length) ? '' : [files ? `${letters.length === 1 ? 'Eine Datei.' : `${letters.length} Dateien, eine pro Wand. Der Browser fragt vielleicht, ob er mehrere Dateien laden darf.`} Vorschau und Seitenzahl unten gelten für Wand ${shown ? shown.letter : me}.`
: ['plan', 'cards', 'noprintpdf'].includes(workflow) ? 'Eine Datei: vorne der ganze Raum, danach Wand für Wand.' : 'Wand für Wand, nacheinander.', both ? cords() : '', WandExport.skippedText([...room.skipped, ...go.left])].filter(Boolean).join(' ');
};
WandExport._getExportModel = function(options) {
const warnings = [];
const model = WandExport.createExportModelFromState(WandExport.sheetWall(window.state, options.workflow), {
selectedOnly: options.selectedOnly,
onWarn: (m) => warnings.push(m),
onError: (m) => { throw new Error(m); },
});
return { model, warnings };
};
WandExport._showCalibStatus = function () {
const el = document.getElementById('export-calib-status'), c = WandExport._calibration, by = k => `${k >= 1 ? '+' : '−'}${(Math.abs(k - 1) * 100).toFixed(1)} %`;
if (el) el.textContent = c.done ? `Kalibriert: waagrecht ${by(c.corrX)}, senkrecht ${by(c.corrY)}` : c.accuracy ? 'Messung nicht verwendbar, keine Korrektur' : 'Noch nicht kalibriert';
};
WandExport.showCalibrationDialog = function(onComplete) {
const overlay = document.getElementById('export-calib-overlay');
overlay.style.display = 'flex';
document.getElementById('export-calib-measured-h').value = '';
document.getElementById('export-calib-measured-v').value = '';
document.getElementById('export-calib-result').textContent = '';
document.getElementById('export-calib-result').style.display = 'none';
const sheet = document.getElementById('export-calib-sheet'), unitEl = document.getElementById('export-calib-unit');
const inches = WandExport.calibrationMode() === 'imperial' || (window.WandUnits && WandUnits.isImperial());
document.querySelectorAll('.calib-sheet').forEach(el => { el.hidden = !inches; });
const name = () => {
const c = WandExport.calibrationLines(sheet.value), inch = sheet.value === 'imperial';
document.getElementById('export-calib-name-h').textContent = `„${c.horzLabel} waagrecht“`;
document.getElementById('export-calib-name-v').textContent = `„${c.vertLabel} senkrecht“`;
document.getElementById('export-calib-expected').textContent = inch ? '4 in, das sind 101.6 mm' : '100 mm';
const near = f => (unitEl.value === 'inch' ? (c.horzMm * f / 25.4).toFixed(2) : unitEl.value === 'cm' ? (c.horzMm * f / 10).toFixed(2) : (c.horzMm * f).toFixed(1));
document.getElementById('export-calib-measured-h').placeholder = `z.B. ${near(0.995)}`;
document.getElementById('export-calib-measured-v').placeholder = `z.B. ${near(1.002)}`;
document.getElementById('export-calib-result').style.display = 'none';      // it was about the other page
};
sheet.value = WandExport.calibrationMode(); unitEl.value = sheet.value === 'imperial' ? 'inch' : 'mm';
sheet.onchange = unitEl.onchange = name;
name();
document.getElementById('btn-calib-generate').onclick = async function() {
try { await WandExport.ensurePdfLib(); } catch { alert('pdf-lib ist nicht geladen.'); return; } // pre-flight failure — not tracked
if (window.WandEvents) try { WandEvents.track('export.started', { format: 'calibration' }); } catch {}
try {
const { PDFDocument } = PDFLib;
const pdfDoc = await PDFDocument.create();
await WandExport.drawCalibrationPage(pdfDoc, PDFLib, sheet.value);
const bytes = await pdfDoc.save();
WandExport._downloadPdf(bytes, 'kalibrierung.pdf');
if (window.WandEvents) try { WandEvents.track('export.completed', { format: 'calibration' }); } catch {}
} catch (err) {
if (window.WandEvents) try { WandEvents.track('export.failed', { format: 'calibration', result: 'error' }); } catch {}
throw err;
}
};
document.getElementById('btn-calib-calc').onclick = function() {
const hVal = parseFloat(document.getElementById('export-calib-measured-h').value);
const vVal = parseFloat(document.getElementById('export-calib-measured-v').value);
const { cmToMm, inchToMm, detectPrinterDistortion } = WandExport, unit = unitEl.value;
if (isNaN(hVal) || isNaN(vVal) || hVal <= 0 || vVal <= 0) {
WandExport._warn(document.getElementById('export-calib-result'), 'Bitte gültige Messwerte eingeben.');
return;
}
const measHmm = unit === 'cm' ? cmToMm(hVal) : unit === 'inch' ? inchToMm(hVal) : hVal;
const measVmm = unit === 'cm' ? cmToMm(vVal) : unit === 'inch' ? inchToMm(vVal) : vVal;
const lines = WandExport.calibrationLines(sheet.value), r = WandExport.readCalibration(sheet.value, measHmm, measVmm), { accH, accV } = r.accuracy;
WandExport._calibration = { done: r.usable, corrX: r.corrX, corrY: r.corrY, accuracy: r.accuracy };
WandExport._showCalibStatus();
const resEl = document.getElementById('export-calib-result');
resEl.style.display = 'block';
const worst = r.usable ? (accH.level === 'excellent' && accV.level === 'excellent' ? 'excellent' : 'ok') : 'unsafe', dist = detectPrinterDistortion(lines.horzMm / measHmm, lines.vertMm / measVmm);
const slip = [measHmm / lines.horzMm, measVmm / lines.vertMm].some(q => q < 0.8 || q > 1.25);      // no printer is off by that much
resEl.style.background = worst === 'unsafe' ? '#ffe0e0' : worst === 'excellent' ? '#e0f5f0' : '#fff8e0';
resEl.innerHTML = `
      <b>Horizontal:</b> ${accH.label} (Messung: ${measHmm.toFixed(1)} mm, Erwartet: ${lines.horzMm} mm)<br>
      <b>Vertikal:</b> ${accV.label} (Messung: ${measVmm.toFixed(1)} mm, Erwartet: ${lines.vertMm} mm)<br>
      ${dist.isDistorted && !slip ? `<b style="color:#e63946">Druckerverzerrung erkannt: ${dist.differencePercent}% Unterschied zwischen H und V</b><br>` : ''}
      ${worst === 'unsafe' ? `<b style="color:#b3261e">${WandIcons.svg('warning', 14)} Unsicher – Korrektur zu gross. ${slip ? 'Bitte Zahl und Einheit prüfen.' : 'Bitte Druckeinstellungen prüfen.'}</b> Diese Messung wird nicht verwendet, die Schablone wird nicht korrigiert.` : `<b style="color:#1f7a70">${WandIcons.svg('check', 13)} Kalibrierung gespeichert.</b>`}
    `;
};
document.getElementById('btn-calib-close').onclick = function() {
overlay.style.display = 'none';
if (typeof onComplete === 'function') onComplete(WandExport._calibration);
};
};
WandExport.openExportModal = function() {
WandExport._showSaved([]); document.getElementById('export-warning').classList.remove('is-error');
if (!WandPlan.allow('export')) return;
document.getElementById('export-modal-overlay').style.display = 'flex';
if (typeof WandExport._restoreExportOptionsToDom === 'function') {
WandExport._restoreExportOptionsToDom();
}
if (typeof WandExport._restorePrintShopOptionsToDom === 'function') {
WandExport._restorePrintShopOptionsToDom();
}
const one = document.querySelector('input[name="export-scope"][value="one"]');
if (one) one.checked = true;                                     // never remembered: most people drill one wall at a time
WandExport._applyHangingToWorkflows();
WandExport._showCalibStatus();
WandExport._refreshModalEstimates();
};
WandExport._applyHangingToWorkflows = function () {
const rail = !!(window.WandRail && WandRail.isRail(state));
const fits = v => (WandExport.isRailFlow(v) ? rail : !rail || !!WandExport.screwWall(state));
document.querySelectorAll('input[name="export-workflow"]').forEach(inp => {
const card = inp.closest('.export-workflow-card');
if (card) card.style.display = fits(inp.value) ? '' : 'none';
});
const checked = document.querySelector('input[name="export-workflow"]:checked');
if (!checked || !fits(checked.value) || (rail && !WandExport.isRailFlow(checked.value))) {      // with a rail its own sheet comes first, as ever
const first = document.querySelector(`input[name="export-workflow"][value="${rail ? 'rail' : 'plan'}"]`);
if (first) { first.checked = true; first.dispatchEvent(new Event('change', { bubbles: true })); }
}
const rest = document.getElementById('export-rest');      // never hide the choice that is made
if (rest) rest.open = !!rest.querySelector('input:checked');
};
WandExport.closeExportModal = function() {
document.getElementById('export-modal-overlay').style.display = 'none';
};
WandExport._refreshModalEstimates = function() {
WandExport._refreshScope();
WandSafety.renderPanel();                                       // a format can change which walls it is about
try {
const { createExportModelFromState, calculatePrintBounds,
estimateA4PageCount } = WandExport;
const chosen = document.querySelector('input[name="export-workflow"]:checked')?.value, other = WandExport._previewWall(chosen);
const model = other ? other.model : createExportModelFromState(WandExport.sheetWall(window.state, chosen), { onWarn: () => {}, onError: () => {} });
if (model && WandExport.printItems(model).length) {
const pb = calculatePrintBounds(WandExport.printBoxes(model), {
paddingMm: WandExport.TILED_PADDING_MM,
wallMm: null,
});
if (!pb) return;
const bounds = pb.print;   // legacy shape consumed by estimateA4PageCount + recommendPrintShopFormat
const est    = estimateA4PageCount(bounds);
const infoEl = document.getElementById('export-tiled-pagecount');
if (infoEl) {
infoEl.textContent = `Geschätzte Seitenanzahl: Hochformat ${est.portrait.total} Seiten (${est.portrait.cols}×${est.portrait.rows}), Querformat ${est.landscape.total} Seiten (${est.landscape.cols}×${est.landscape.rows})`;
const many = est.portrait.total > 24 || est.landscape.total > 24;
infoEl.style.color = many ? '#e63946' : '#6c757d';
infoEl.classList.toggle('is-many', many);                                        // the dark tone of Zuhause asks this, the colour above is inline
}
const recFmt = WandExport.recommendPrintShopFormat(bounds.widthMm, bounds.heightMm);
const fmtEl  = document.getElementById('export-ps-format-rec');
if (fmtEl) fmtEl.textContent = `Empfohlen: ${recFmt.id}${recFmt.landscape ? ' Querformat' : ' Hochformat'}  (${bounds.widthMm.toFixed(0)} × ${bounds.heightMm.toFixed(0)} mm inkl. Rand)`;
}
} catch(e) { /* silent */ }
if (typeof WandExport._runPreflightForModal === 'function' &&
typeof WandExport._renderPreflight === 'function') {
const result = WandExport._runPreflightForModal();
WandExport._renderPreflight(result);
}
if (typeof WandExport._refreshPrintPreview === 'function') {
WandExport._refreshPrintPreview();
}
};
WandExport._refreshPrintPreview = function () {
const section = document.getElementById('export-print-preview');
const body    = document.getElementById('export-print-preview-body');
const cap     = document.getElementById('export-print-preview-caption');
if (!section || !body || !cap) return;
let model;
try {
const chosen = document.querySelector('input[name="export-workflow"]:checked')?.value, other = WandExport._previewWall(chosen);
model = other ? other.model : WandExport.createExportModelFromState(WandExport.sheetWall(window.state, chosen), {
selectedOnly: document.getElementById('export-sel-only')?.checked || false,
onWarn: () => {}, onError: () => {},
});
} catch (_) { model = null; }
if (!model || !model.frames || WandExport.printItems(model).length === 0) {
section.style.display = 'none';
return;
}
const workflow = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
const paddingMm = workflow === 'tiled'
? WandExport.TILED_PADDING_MM
: WandExport.PRINTSHOP_PADDING_MM;
let pb = null;
try {
pb = WandExport.calculatePrintBounds(WandExport.printBoxes(model), {
paddingMm,
wallMm: model.wall ? { widthMm: model.wall.widthMm, heightMm: model.wall.heightMm } : null,
});
} catch (_) { /* invalid options — skip preview */ }
if (!pb) {
section.style.display = 'none';
return;
}
const customRollWidthMm = WandExport._readCustomRollWidthMm
? WandExport._readCustomRollWidthMm() : NaN;
let plan = null;
try {
plan = WandExport.planPrintStrategies(pb.print, {
customRollWidthMm,
workflow,
});
} catch (_) { /* swallow */ }
let strategy = plan ? plan.recommended : null;
if (plan && workflow === 'printshop') {
const fmtId = document.getElementById('export-ps-format')?.value || 'auto';
let selectedRollW = null;
if (fmtId === 'ROLL_914')  selectedRollW = 914;
else if (fmtId === 'ROLL_1067') selectedRollW = 1067;
else if (fmtId === 'ROLL_CUSTOM' &&
typeof WandExport.isValidCustomRollWidthMm === 'function' &&
WandExport.isValidCustomRollWidthMm(customRollWidthMm)) {
selectedRollW = customRollWidthMm;
}
if (selectedRollW != null) {
const wantKind = pb.print.widthMm <= selectedRollW ? 'single-roll' : 'multi-strip-vertical';
const match = plan.strategies.find(s =>
s.rollWidthMm === selectedRollW && s.kind === wantKind);
if (match) strategy = match;
}
}
const rendered = WandExport.renderPrintPreview({
wallMm:      { widthMm: model.wall.widthMm, heightMm: model.wall.heightMm },
zones:       model.zones || [],
frames:      model.frames,
printBounds: pb.print,
strategy,
});
body.innerHTML = rendered.svg;
cap.innerHTML  = rendered.caption;
section.style.display = 'block';
};
const _WORKFLOW_FORMAT = Object.fromEntries(['plan', 'cards', 'tiled', 'strip', 'printshop', 'noprint', 'noprintpdf', 'csv', 'rail', 'railcsv'].map(w => [w, w]));
function _trackEvent(name, payload) {
if (window.WandEvents && typeof WandEvents.track === 'function') {
try { WandEvents.track(name, payload); } catch (e) { /* analytics is local-only and best-effort */ }
}
}
WandExport._doExport = async function(want, button) {
const workflow    = typeof want === 'string' ? want : document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
const all = WandExport._allWalls();
const selectedOnly = !all && (document.getElementById('export-sel-only')?.checked || false);
const inclCalib   = document.getElementById('export-incl-calib')?.checked !== false;
const units       = window.WandUnits ? WandUnits.getSystem() : 'metric';
const installOrder = document.getElementById('export-install-order')?.value || 'center-out';
const warnEl      = document.getElementById('export-warning');
const btnExport   = typeof want === 'string' && button ? button : document.getElementById('btn-export-go'), said = btnExport.textContent;
let failed = '';
if (typeof WandExport._saveExportOptions === 'function') {
WandExport._saveExportOptions();
}
if (typeof WandExport._runPreflightForModal === 'function') {
const pf = WandExport._runPreflightForModal(workflow);
if (pf && pf.hasCritical) {
WandExport._renderPreflight(pf);
if (window.WandWays && WandExport.fillIn()) WandWays.render();
return;
}
}
if (WandExport.fillIn() && !['csv', 'railcsv'].includes(workflow)) {
const ok = WandWays.overlapOk(['noprint', 'rail'].includes(workflow) ? 'Trotzdem öffnen' : 'Trotzdem drucken', workflow);
if (ok !== true && !(await ok)) return;
}
WandExport._showSaved([]); WandExport._saved = [];
btnExport.disabled = true;
btnExport.textContent = 'Wird erstellt…';
const format = _WORKFLOW_FORMAT[workflow] || null;
let trackedStart = false;
try {
if (workflow === 'rail') {
document.getElementById('print-body').innerHTML = all ? WandExport.roomWalls(state, workflow).walls.map(w => `<h2 class="print-wall">${escHtml(WandExport.sides(w.model).foot)}</h2>${WandRail.sheetHtml(w.src, { units })}`).join('') : WandRail.sheetHtml(state, { units });
if (typeof _setPrintTitle === 'function') _setPrintTitle(`${WandBrand.title} – Galerieschiene`);
WandExport.closeExportModal();
document.getElementById('btn-print-go').hidden = false;
document.getElementById('print-overlay').style.display = 'flex';
return;
}
if (workflow === 'railcsv') {
WandExport._downloadBlob(new Blob([WandRail.csv(state, { units })], { type: 'text/csv;charset=utf-8' }), 'seilliste.csv');
_trackEvent('export.started', { format }); _trackEvent('export.completed', { format });
return;
}
if (workflow === 'csv') {
const model = all ? true : WandExport._getExportModel({ selectedOnly, workflow }).model;
if (!model) return;
const o = { units, order: installOrder, country: WandSafety.country(state) }, csv = all ? WandExport.roomCsv(o) : WandExport.drillTableCsv(model, o);
WandExport._downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'bohrtabelle.csv');
_trackEvent('export.started', { format }); _trackEvent('export.completed', { format });
return;
}
if (workflow === 'noprint') {
_trackEvent('export.started', { format }); trackedStart = true;
const { model, warnings } = all ? { model: true, warnings: [] } : WandExport._getExportModel({ selectedOnly, workflow });
if (!model) return; // user-facing error already surfaced; no completion event
if (warnings.length) WandExport._warn(warnEl, warnings.join(' | '));
const go = { installOrder, country: WandSafety.country(state) };
const html = all ? WandExport.roomWalls(state, workflow).walls.map(w => `<h2 class="print-wall">${escHtml(WandExport.sides(w.model).foot)}</h2>${WandExport.renderNoPrintGuideHtml(w.model, go)}`).join('') : WandExport.renderNoPrintGuideHtml(model, go);
document.getElementById('print-body').innerHTML = html;
if (typeof _setPrintTitle === 'function') _setPrintTitle(`${WandBrand.title} – Bohrpositionen`);
WandExport.closeExportModal();
document.getElementById('btn-print-go').hidden = true;      // made for working without a printer
document.getElementById('print-overlay').style.display = 'flex';
_trackEvent('export.completed', { format });
return;
}
const needsCalib = workflow === 'tiled';      // the only one the user prints 1:1 at home
if (needsCalib && inclCalib && !WandExport._calibration.done) {
const answer = await new Promise(done => WandDialogs.ask('Für genaue Masse druckst du zuerst die Kalibrierseite und misst sie nach.',
{ title: 'Noch nicht kalibriert', buttons: [{ id: 'go', label: 'Trotzdem exportieren', kind: 'primary' }, { id: 'calib', label: 'Erst kalibrieren' }] }, done));
if (answer === 'calib') WandExport.showCalibrationDialog(() => {});
if (answer !== 'go') return; // calibration first, or not now — no started/completed events for this attempt
}
if (format) { _trackEvent('export.started', { format }); trackedStart = true; }
if (all) {
const { corrX, corrY } = WandExport._calibration;
const out = await WandExport.exportRoom(workflow, { includeCalibration: inclCalib, units, corrX, corrY, installOrder, country: WandSafety.country(state),
orientation: document.getElementById('export-orientation')?.value || 'auto', formatId: document.getElementById('export-ps-format')?.value || 'auto', customRollWidthMm: WandExport._readCustomRollWidthMm() });
for (const [i, f] of out.files.entries()) { if (i) await new Promise(r => setTimeout(r, 300)); WandExport._downloadPdf(f.bytes, f.name); }      // browsers drop downloads started at the same moment
if (format) _trackEvent('export.completed', { format });
if (out.skipped.length) showRuleToast(WandExport.skippedText(out.skipped));
return;
}
const { model, warnings } = WandExport._getExportModel({ selectedOnly, workflow });
if (!model) return;
const { corrX, corrY } = WandExport._calibration;
const baseOpts = { includeCalibration: inclCalib, units, corrX, corrY, installOrder, country: WandSafety.country(state) };
let bytes, filename;
if (workflow === 'strip') {
bytes    = await WandExport.renderDrillStripPdf(model, baseOpts);
filename = 'bohrstreifen.pdf';
} else if (workflow === 'plan') {
bytes    = await WandExport.renderMountingPlanPdf(model, baseOpts);
filename = 'montageplan.pdf';
} else if (workflow === 'cards') {
bytes    = await WandExport.renderSmartDrillCardsPdf(model, { ...baseOpts, includeCalibration: inclCalib && !WandExport.fillIn() });      // nothing on a card is 1:1
filename = 'bohrkarten.pdf';
} else if (workflow === 'tiled') {
const orient = document.getElementById('export-orientation')?.value || 'auto';
bytes    = await WandExport.renderA4TiledWallTemplatePdf(model, { ...baseOpts, orientation: orient });
filename = 'a4-schablone.pdf';
} else if (workflow === 'printshop') {
const fmtSel = document.getElementById('export-ps-format')?.value || 'auto';
const customRollWidthMm = WandExport._readCustomRollWidthMm();
WandExport._savePrintShopOptions();
bytes    = await WandExport.renderPrintShopPdf(model, {
...baseOpts,
formatId: fmtSel,
customRollWidthMm,
includeInstructionPage: true,
includeCheckReport: !WandExport.fillIn(),
includeInstallSheet: true,
selectedOnly,
});
filename = 'druckerei-schablone.pdf';
} else if (workflow === 'noprintpdf') {
bytes    = await WandExport.renderNoPrintGuidePdf(model, { ...baseOpts, includeCheckReport: !WandExport.fillIn(), includeInstallSheet: true, selectedOnly });
filename = 'messanleitung.pdf';
}
if (bytes) {
WandExport._downloadPdf(bytes, filename);
if (format) _trackEvent('export.completed', { format });
}
} catch (err) {
failed = `Fehler: ${err.message}`;
console.error(err);
if (trackedStart && format) _trackEvent('export.failed', { format, result: 'error' });
} finally {
btnExport.disabled = false; btnExport.textContent = said;
WandExport._showSaved(WandExport._saved);
if (typeof WandExport._runPreflightForModal === 'function' &&
typeof WandExport._renderPreflight === 'function') {
WandExport._renderPreflight(WandExport._runPreflightForModal());
}
if (failed) WandExport._warn(warnEl, failed);                          // last: the pre-check writes to the same place
warnEl.classList.toggle('is-error', !!failed);
}
};
WandExport.initExportModal = function() {
document.getElementById('btn-export-open').addEventListener('click', () => WandExport.openExportModal());
document.getElementById('btn-export-close').addEventListener('click', WandExport.closeExportModal);
document.getElementById('btn-export-go').addEventListener('click', WandExport._doExport);
document.getElementById('btn-export-done').addEventListener('click', WandExport.closeExportModal);
document.querySelector('.export-modal').addEventListener('change', () => WandExport._showSaved([]));
document.getElementById('btn-export-calibrate').addEventListener('click', () => WandExport.showCalibrationDialog(() => {}));
document.querySelectorAll('input[name="export-workflow"]').forEach(radio => {
radio.addEventListener('change', () => {
const w = radio.value;
document.getElementById('export-opts-tiled').style.display    = w === 'tiled'    ? 'block' : 'none';
document.getElementById('export-opts-printshop').style.display = w === 'printshop' ? 'block' : 'none';
WandExport._saveExportOptions();
WandExport._refreshModalEstimates();
});
});
const selOnly = document.getElementById('export-sel-only');
if (selOnly) selOnly.addEventListener('change', () => {
WandExport._saveExportOptions();
WandExport._refreshModalEstimates();
});
const inclCalib = document.getElementById('export-incl-calib');
if (inclCalib) inclCalib.addEventListener('change', () => {
WandExport._saveExportOptions();
WandExport._refreshModalEstimates();
});
const orientation = document.getElementById('export-orientation');
if (orientation) orientation.addEventListener('change', () => {
WandExport._saveExportOptions();
WandExport._refreshModalEstimates();
});
const fmtSel = document.getElementById('export-ps-format');
if (fmtSel) {
fmtSel.addEventListener('change', () => {
const isCustom = fmtSel.value === 'ROLL_CUSTOM';
const row  = document.getElementById('export-ps-custom-roll-row');
const hint = document.getElementById('export-ps-custom-roll-hint');
if (row)  row.style.display  = isCustom ? 'grid'  : 'none';
if (hint) hint.style.display = isCustom ? 'block' : 'none';
WandExport._savePrintShopOptions();
WandExport._refreshModalEstimates();
});
}
document.querySelectorAll('input[name="export-scope"]').forEach(r => r.addEventListener('change', () => WandExport._refreshModalEstimates()));
document.getElementById('export-warning').addEventListener('click', e => {
const b = e.target.closest('[data-open-wall]');
if (!b) return;
WandExport.closeExportModal();
if (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return;      // what stops the plan there is about pictures: in "Dein Raum" they are at rest
WandRoomUI.open(b.dataset.openWall);
});
const customWidth = document.getElementById('export-ps-custom-roll-width');
if (customWidth) {
const onWidthChange = () => {
WandExport._savePrintShopOptions();
WandExport._refreshModalEstimates();
};
customWidth.addEventListener('input',  onWidthChange);
customWidth.addEventListener('change', onWidthChange);
}
document.getElementById('export-modal-overlay').addEventListener('click', function(e) {
if (e.target === this) WandExport.closeExportModal();
});
document.getElementById('export-calib-overlay').addEventListener('click', function(e) {
if (e.target === this) this.style.display = 'none';
});
};
