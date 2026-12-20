// ============================================================
// WANDKOMPOSITION – Export Modal
// ============================================================

window.WandExport = window.WandExport || {};

// ---------------------------------------------------------------------------
// CALIBRATION STATE
// ---------------------------------------------------------------------------

WandExport._calibration = {
  done:  false,
  corrX: 1,
  corrY: 1,
  accuracy: null,
};

// ---------------------------------------------------------------------------
// UTILITIES
// ---------------------------------------------------------------------------

WandExport._downloadPdf = function(bytes, filename) {
  WandExport._downloadBlob(new Blob([bytes], { type: 'application/pdf' }), filename);
};

WandExport._downloadBlob = function(blob, filename) {
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

WandExport._warn = function(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
};

// ---------------------------------------------------------------------------
// PREFLIGHT RENDERING
// ---------------------------------------------------------------------------

// Render a structured issue list into the export-warning area.
// Replaces the old `'|'`-joined string with a real, severity-ranked list.
// If any issue is critical, returns true so the caller can disable Export.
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

  // Order: critical → warning → info, preserve insertion order within each.
  const order = { critical: 0, warning: 1, info: 2 };
  const sorted = [...result.issues].sort((a, b) =>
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
    <div class="export-preflight-header" data-testid="export-preflight-summary">${escape(result.summary)}</div>
    <ul class="export-preflight-list" data-testid="export-preflight-list">${items}</ul>
    ${result.hasCritical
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
    btn.title = result.hasCritical
      ? 'Export ist wegen kritischer Probleme deaktiviert.'
      : '';
  }
  return !!result.hasCritical;
};

// Run preflight against the current state + modal selection.
// Pure read; safe to call repeatedly (modal estimates / radio change / etc.).
// Read the custom-roll-width input as a number. Returns NaN when the
// field is missing or empty so callers can treat "no value" and "bad
// value" the same way (invalid → critical preflight issue).
WandExport._readCustomRollWidthMm = function() {
  const el = document.getElementById('export-ps-custom-roll-width');
  if (!el) return NaN;
  const raw = el.value;
  if (raw === '' || raw == null) return NaN;
  return Number(raw);
};

// ---------------------------------------------------------------------------
// PRINTSHOP OPTION PERSISTENCE (localStorage)
// ---------------------------------------------------------------------------
//
// Saves `{ formatId, customRollWidthMm }` so the next modal open restores
// the user's chosen printshop format + roll width. Device-local, not
// project data — never written to project-storage.js, never serialized
// into the project JSON.
//
// Restore happens once per `openExportModal()` BEFORE the first preflight
// run, so the banner + Export gate reflect the restored values.
//
// Save happens on every meaningful change:
//   • format select `change`
//   • width input `input` / `change`
//   • `_doExport('printshop')` start  (final confirmation)
//
// Everything is wrapped in try/catch — corrupted JSON, blocked
// storage (private window quota, disabled cookies), missing DOM, or
// unknown format ids all fall back silently to defaults. A persistence
// failure must never crash the modal.

const _PS_LS_KEY = (window.WandConstants && WandConstants.LS_KEYS &&
                    WandConstants.LS_KEYS.UI_EXPORT_PRINTSHOP_OPTIONS) ||
                   'wandkomposition.export.printshopOptions';

// General export options key. Sibling of _PS_LS_KEY — stores the
// workflow / tiled orientation / only-selected / calibration toggle
// preferences. Kept in a separate slot so a future refactor that drops
// one set doesn't disturb the other.
const _OPTS_LS_KEY = (window.WandConstants && WandConstants.LS_KEYS &&
                      WandConstants.LS_KEYS.UI_EXPORT_OPTIONS) ||
                     'wandkomposition.export.options';

// Whitelists for validation. Kept here (not parsed out of the DOM like
// the printshop format list) because these values are wired into
// `_doExport` semantics — if a future workflow id is added we want to
// fail-closed on stale stored values rather than restoring "noprintpdf"
// when it no longer exists.
const _KNOWN_WORKFLOWS = ['cards', 'tiled', 'printshop', 'noprint', 'noprintpdf', 'csv', 'bohrtabelle', 'rail', 'railcsv'];
const _KNOWN_ORIENTATIONS = ['auto', 'portrait', 'landscape'];

// Known printshop format ids are derived from the live `<select>` options
// so the modal stays the single source of truth — if the dropdown gains
// or loses an option, validation tracks automatically without a manual
// update here.
function _knownPrintShopFormatIds() {
  const sel = document.getElementById('export-ps-format');
  if (!sel) return [];
  return Array.from(sel.options).map(o => o.value);
}

/** Returns `{ formatId, customRollWidthMm }` from localStorage, or `{}` on
 *  any error / missing / corrupted entry. Never throws. */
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

/** Persist the current modal state. Skips when DOM is missing (e.g. modal
 *  not yet rendered). Silent on storage errors. */
WandExport._savePrintShopOptions = function() {
  try {
    const fmtEl = document.getElementById('export-ps-format');
    if (!fmtEl) return;
    const payload = { formatId: fmtEl.value };
    // Persist the raw input even if it's currently invalid — the user may
    // be mid-edit; `isValidCustomRollWidthMm` gates RESTORE, not save.
    // This way a user who flips ROLL_CUSTOM → A0 → ROLL_CUSTOM doesn't
    // lose the width they typed earlier.
    const widthRaw = WandExport._readCustomRollWidthMm();
    if (Number.isFinite(widthRaw)) payload.customRollWidthMm = widthRaw;
    localStorage.setItem(_PS_LS_KEY, JSON.stringify(payload));
  } catch (_) { /* swallow */ }
};

/** Apply a stored payload to the modal DOM. Validates each field
 *  independently; ignores unknown ids and out-of-range widths. */
WandExport._restorePrintShopOptionsToDom = function() {
  const data = WandExport._loadPrintShopOptions();
  const fmtEl = document.getElementById('export-ps-format');
  if (!fmtEl) return;

  // Format restore — only if the stored id is still a known option.
  if (data.formatId && _knownPrintShopFormatIds().includes(data.formatId)) {
    fmtEl.value = data.formatId;
  }

  // Width restore — only when the value is in the valid range. Otherwise
  // the input keeps its HTML default (914) and the user can re-enter.
  const widthEl = document.getElementById('export-ps-custom-roll-width');
  if (widthEl &&
      typeof WandExport.isValidCustomRollWidthMm === 'function' &&
      WandExport.isValidCustomRollWidthMm(data.customRollWidthMm)) {
    widthEl.value = String(data.customRollWidthMm);
  }

  // Reveal / hide the custom-roll row to match the (possibly restored)
  // format selection. Mirrors the format-select change handler logic so
  // restore lands the modal in the same visual state as a manual pick.
  const row  = document.getElementById('export-ps-custom-roll-row');
  const hint = document.getElementById('export-ps-custom-roll-hint');
  const isCustom = fmtEl.value === 'ROLL_CUSTOM';
  if (row)  row.style.display  = isCustom ? 'grid'  : 'none';
  if (hint) hint.style.display = isCustom ? 'block' : 'none';
};

// ---------------------------------------------------------------------------
// GENERAL EXPORT OPTION PERSISTENCE (workflow / orientation / checkboxes)
// ---------------------------------------------------------------------------
//
// Mirrors the printshop trio exactly: load / save / restore-to-DOM, each
// wrapped in try/catch. Stored shape:
//   { workflow, tiledOrientation, selectedOnly, includeCalibration }
// All fields optional. Persistence failures are silent — a missing or
// corrupt entry is indistinguishable from "first open".
//
// Why a SEPARATE LS key from the printshop one: the printshop slot has
// a very narrow contract (format id + roll width). Stuffing all four
// general options in there would muddy the validation rules and make
// schema evolution painful. Two small slots are easier to reason about
// and easier to delete independently if either feature is dropped.

/** Returns the raw stored payload, or `{}` on any error / missing / corrupt
 *  entry. Never throws. */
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

/** Persist the current modal state. Silent on storage errors. */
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

/**
 * Apply a stored payload to the modal DOM. Validates each field
 * independently; ignores unknown values. Runs the same side-effects the
 * change handlers would (toggling `#export-opts-tiled` /
 * `#export-opts-printshop` visibility) because programmatic
 * `radio.checked = true` does NOT fire `change` automatically.
 */
WandExport._restoreExportOptionsToDom = function() {
  const data = WandExport._loadExportOptions();

  // Defensive: always normalise panel visibility based on the CURRENTLY
  // checked workflow radio, regardless of whether the stored value
  // validates. This way a corrupted / unknown workflow still leaves the
  // modal in a consistent state (panels track the radio that's actually
  // selected). Mirrors the change-handler's unconditional hide-then-show
  // pattern in initExportModal.
  const tiledPanel    = document.getElementById('export-opts-tiled');
  const printshopPanel = document.getElementById('export-opts-printshop');
  function _syncPanels() {
    const active = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
    if (tiledPanel)     tiledPanel.style.display     = active === 'tiled'    ? 'block' : 'none';
    if (printshopPanel) printshopPanel.style.display = active === 'printshop' ? 'block' : 'none';
  }

  // Workflow restore — only if the stored value is in the known whitelist
  // AND a matching radio actually exists in the DOM.
  if (typeof data.workflow === 'string' && _KNOWN_WORKFLOWS.includes(data.workflow)) {
    const radio = document.querySelector(`input[name="export-workflow"][value="${data.workflow}"]`);
    if (radio) radio.checked = true;
  }
  // Always normalise panel visibility after attempting the radio restore,
  // even when validation failed or no radio was found.
  _syncPanels();

  // Tiled orientation — strict whitelist + DOM presence.
  if (typeof data.tiledOrientation === 'string' &&
      _KNOWN_ORIENTATIONS.includes(data.tiledOrientation)) {
    const orientEl = document.getElementById('export-orientation');
    if (orientEl) orientEl.value = data.tiledOrientation;
  }

  // Install order — whitelist (export-install.js).
  if (typeof data.installOrder === 'string' && (WandExport.INSTALL_ORDERS || []).includes(data.installOrder)) {
    const el = document.getElementById('export-install-order');
    if (el) el.value = data.installOrder;
  }

  // Selected-only — strict boolean. Distinguishes "not set yet" from
  // "explicit false" so we don't accidentally toggle a checked-by-default
  // box (none of the booleans default to true here, but the strict-type
  // guard is the same pattern used by includeCalibration below where it
  // matters).
  if (typeof data.selectedOnly === 'boolean') {
    const el = document.getElementById('export-sel-only');
    if (el) el.checked = data.selectedOnly;
  }

  // Include-calibration — strict boolean check is critical here: the
  // markup defaults `#export-incl-calib` to checked, and _doExport reads
  // `inclCalib !== false`. A naive truthy-check on a missing field would
  // coerce undefined → false and silently disable calibration. Only
  // honour the stored value when it's a real boolean.
  if (typeof data.includeCalibration === 'boolean') {
    const el = document.getElementById('export-incl-calib');
    if (el) el.checked = data.includeCalibration;
  }
};

WandExport._runPreflightForModal = function() {
  if (typeof WandExport.runPreflight !== 'function') return null;
  try {
    const workflow    = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
    const selectedOnly = document.getElementById('export-sel-only')?.checked || false;
    const formatId    = document.getElementById('export-ps-format')?.value || 'auto';
    const customRollWidthMm = WandExport._readCustomRollWidthMm();
    if (WandExport._allWalls()) return WandExport.roomPreflight(WandExport.roomWalls(state), m => WandExport._preflightOf(m, workflow, formatId, customRollWidthMm));
    const model = WandExport.createExportModelFromState(window.state, {
      selectedOnly,
      onWarn: () => {},   // preflight subsumes these; collect via WandExport.runPreflight
      onError: () => {},
    });
    return WandExport._preflightOf(model, workflow, formatId, customRollWidthMm);
  } catch (e) {
    // Defensive: never let preflight failure block the existing UI flow.
    console.error('[WandExport] preflight failed', e);
    return null;
  }
};

/** Preflight of one wall's model for the chosen workflow. */
WandExport._preflightOf = function (model, workflow, formatId, customRollWidthMm) {
    let tiledEstimate = null;
    if (workflow === 'tiled' && model && model.frames.length > 0 &&
        typeof WandExport.calculatePrintBounds === 'function' &&
        typeof WandExport.estimateA4PageCount === 'function') {
      // wallMm: null — the legacy calculateTemplateBounds call here
      // did not pass a wall, and the displayed Hochformat/Querformat
      // page count would change in corner cases if we wall-clamped.
      // Preserve that behaviour.
      const pb = WandExport.calculatePrintBounds(WandExport.printItems(model), {
        paddingMm: WandExport.TILED_PADDING_MM,
        wallMm: null,
      });
      if (pb) tiledEstimate = WandExport.estimateA4PageCount(pb.print);
    }
    return WandExport.runPreflight(model, { workflow, formatId, tiledEstimate, customRollWidthMm });
};

/** "Alle Wände im Raum" chosen, and possible for the chosen workflow. */
WandExport._allWalls = () => !document.getElementById('export-scope').hidden && document.querySelector('input[name="export-scope"]:checked')?.value === 'all';

/** Show the choice of walls for a wall in a row, and say what it will give. */
WandExport._refreshScope = function () {
  const box = document.getElementById('export-scope'), workflow = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
  const room = WandExport.roomWalls(window.state);
  box.hidden = !room || !WandExport.ROOM_WORKFLOWS.includes(workflow);
  const all = WandExport._allWalls(), only = document.getElementById('export-sel-only');
  if (only) only.disabled = all;                                  // a selection belongs to the open wall
  if (box.hidden) return;
  const letters = room.walls.map(w => w.letter), me = WandRoom.letter(state, state.activeWallId);
  document.getElementById('export-scope-one').textContent = `Diese Wand (${me})`;
  document.getElementById('export-scope-all').textContent = `Alle Wände im Raum (${letters.join(', ') || 'keine mit Bildern'})`;
  const files = ['tiled', 'printshop'].includes(workflow);
  document.getElementById('export-scope-note').textContent = !all ? '' : [files ? `${letters.length} Dateien, eine pro Wand. Der Browser fragt vielleicht, ob er mehrere Dateien laden darf. Vorschau und Seitenzahl unten gelten für Wand ${me}.`
    : ['plan', 'cards', 'noprintpdf'].includes(workflow) ? 'Eine Datei: vorne der ganze Raum, danach Wand für Wand.' : 'Wand für Wand, nacheinander.', WandExport.skippedText(room.skipped)].filter(Boolean).join(' ');
};

WandExport._getExportModel = function(options) {
  const warnings = [];
  const model = WandExport.createExportModelFromState(window.state, {
    selectedOnly: options.selectedOnly,
    onWarn: (m) => warnings.push(m),
    onError: (m) => { throw new Error(m); },
  });
  return { model, warnings };
};

// ---------------------------------------------------------------------------
// CALIBRATION DIALOG
// ---------------------------------------------------------------------------

WandExport.showCalibrationDialog = function(onComplete) {
  const overlay = document.getElementById('export-calib-overlay');
  overlay.style.display = 'flex';
  document.getElementById('export-calib-measured-h').value = '';
  document.getElementById('export-calib-measured-v').value = '';
  document.getElementById('export-calib-result').textContent = '';
  document.getElementById('export-calib-result').style.display = 'none';

  document.getElementById('btn-calib-generate').onclick = async function() {
    // Generate and download calibration PDF
    try { await WandExport.ensurePdfLib(); } catch { alert('pdf-lib ist nicht geladen.'); return; } // pre-flight failure — not tracked
    if (window.WandEvents) try { WandEvents.track('export.started', { format: 'calibration' }); } catch {}
    try {
      const { PDFDocument } = PDFLib;
      const pdfDoc = await PDFDocument.create();
      await WandExport.drawCalibrationPage(pdfDoc, PDFLib, 'metric');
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
    const unit = document.getElementById('export-calib-unit').value;
    const { cmToMm, inchToMm, calculateScaleCorrection, classifyCalibrationAccuracy, detectPrinterDistortion } = WandExport;

    if (isNaN(hVal) || isNaN(vVal) || hVal <= 0 || vVal <= 0) {
      WandExport._warn(document.getElementById('export-calib-result'), 'Bitte gültige Messwerte eingeben.');
      return;
    }
    const measHmm = unit === 'cm' ? cmToMm(hVal) : unit === 'inch' ? inchToMm(hVal) : hVal;
    const measVmm = unit === 'cm' ? cmToMm(vVal) : unit === 'inch' ? inchToMm(vVal) : vVal;
    const expectedMm = 100;
    const corr = calculateScaleCorrection(expectedMm, measHmm, measVmm);
    const accH = classifyCalibrationAccuracy(expectedMm, measHmm);
    const accV = classifyCalibrationAccuracy(expectedMm, measVmm);
    const dist = detectPrinterDistortion(corr.x, corr.y);

    WandExport._calibration = { done: true, corrX: corr.x, corrY: corr.y, accuracy: { accH, accV } };

    const resEl = document.getElementById('export-calib-result');
    resEl.style.display = 'block';
    const worst = accH.safe && accV.safe ? (accH.level === 'excellent' && accV.level === 'excellent' ? 'excellent' : 'ok') : 'unsafe';
    resEl.style.background = worst === 'unsafe' ? '#ffe0e0' : worst === 'excellent' ? '#e0f5f0' : '#fff8e0';
    resEl.innerHTML = `
      <b>Horizontal:</b> ${accH.label} (Messung: ${measHmm.toFixed(1)} mm, Erwartet: ${expectedMm} mm)<br>
      <b>Vertikal:</b> ${accV.label} (Messung: ${measVmm.toFixed(1)} mm, Erwartet: ${expectedMm} mm)<br>
      ${dist.isDistorted ? `<b style="color:#e63946">Druckerverzerrung erkannt: ${dist.differencePercent}% Unterschied zwischen H und V</b><br>` : ''}
      ${worst === 'unsafe' ? `<b style="color:#b3261e">${WandIcons.svg('warning', 14)} Unsicher – Korrektur zu gross. Bitte Druckeinstellungen prüfen.</b>` : `<b style="color:#1f7a70">${WandIcons.svg('check', 13)} Kalibrierung gespeichert.</b>`}
    `;
  };

  document.getElementById('btn-calib-close').onclick = function() {
    overlay.style.display = 'none';
    if (typeof onComplete === 'function') onComplete(WandExport._calibration);
  };
};

// ---------------------------------------------------------------------------
// MODAL OPEN / CLOSE
// ---------------------------------------------------------------------------

WandExport.openExportModal = function() {
  if (!WandPlan.allow('export')) return;
  document.getElementById('export-modal-overlay').style.display = 'flex';
  // Restore order matters:
  //   1. General options FIRST — workflow restore drives panel
  //      visibility (`#export-opts-tiled`, `#export-opts-printshop`).
  //   2. Printshop options SECOND — the format/width restore expects
  //      the printshop panel to already be visible to land its
  //      custom-roll row reveal correctly.
  //   3. Refresh estimates LAST — preflight + the format-too-small
  //      check read the now-restored values.
  if (typeof WandExport._restoreExportOptionsToDom === 'function') {
    WandExport._restoreExportOptionsToDom();
  }
  if (typeof WandExport._restorePrintShopOptionsToDom === 'function') {
    WandExport._restorePrintShopOptionsToDom();
  }
  const one = document.querySelector('input[name="export-scope"][value="one"]');
  if (one) one.checked = true;                                     // never remembered: most people drill one wall at a time
  WandExport._applyHangingToWorkflows();
  WandSafety.renderPanel();
  WandExport._refreshModalEstimates();
};

// Gallery rail (rail.js): drill templates make no sense there, the rail
// sheet makes no sense on a drilled wall. Show the right set and move the
// choice into it.
WandExport._applyHangingToWorkflows = function () {
  const rail = !!(window.WandRail && WandRail.isRail(state));
  const railFlows = ['rail', 'railcsv'];
  document.querySelectorAll('input[name="export-workflow"]').forEach(inp => {
    const card = inp.closest('.export-workflow-card');
    if (card) card.style.display = railFlows.includes(inp.value) === rail ? '' : 'none';
  });
  const checked = document.querySelector('input[name="export-workflow"]:checked');
  if (!checked || railFlows.includes(checked.value) !== rail) {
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
  // Page count estimator for tiled mode. Uses the shared
  // calculatePrintBounds + TILED_PADDING_MM so the page-count number
  // shown in the modal matches what the A4 tiled exporter will
  // actually generate.
  //
  // wallMm: null — preserves the legacy estimate behaviour. The old
  // calculateTemplateBounds call here did not pass a wall, so
  // wall-clamping never applied to the displayed page count. Adding
  // it now would silently change the number shown in corner cases.
  try {
    const { createExportModelFromState, calculatePrintBounds,
            estimateA4PageCount } = WandExport;
    const model = createExportModelFromState(window.state, { onWarn: () => {}, onError: () => {} });
    if (model && model.frames.length) {
      const pb = calculatePrintBounds(WandExport.printItems(model), {
        paddingMm: WandExport.TILED_PADDING_MM,
        wallMm: null,
      });
      if (!pb) return;
      const bounds = pb.print;   // legacy shape consumed by estimateA4PageCount + recommendPrintShopFormat
      const est    = estimateA4PageCount(bounds);
      const infoEl = document.getElementById('export-tiled-pagecount');
      if (infoEl) {
        infoEl.textContent = `Geschätzte Seitenanzahl: Hochformat ${est.portrait.total} Seiten (${est.portrait.cols}×${est.portrait.rows}), Querformat ${est.landscape.total} Seiten (${est.landscape.cols}×${est.landscape.rows})`;
        infoEl.style.color = (est.portrait.total > 24 || est.landscape.total > 24) ? '#e63946' : '#6c757d';
      }
      const recFmt = WandExport.recommendPrintShopFormat(bounds.widthMm, bounds.heightMm);
      const fmtEl  = document.getElementById('export-ps-format-rec');
      if (fmtEl) fmtEl.textContent = `Empfohlen: ${recFmt.id}${recFmt.landscape ? ' Querformat' : ' Hochformat'}  (${bounds.widthMm.toFixed(0)} × ${bounds.heightMm.toFixed(0)} mm inkl. Rand)`;
    }
  } catch(e) { /* silent */ }

  // Run preflight every time the modal is refreshed. This drives both the
  // visible issue list AND the Export button's disabled state.
  if (typeof WandExport._runPreflightForModal === 'function' &&
      typeof WandExport._renderPreflight === 'function') {
    const result = WandExport._runPreflightForModal();
    WandExport._renderPreflight(result);
  }

  // Schablonen-Vorschau — live miniature reflecting the chosen format
  // and roll width. Uses the SAME bounds + strategy helpers the PDF
  // renderer uses so the preview can't drift from the actual export.
  if (typeof WandExport._refreshPrintPreview === 'function') {
    WandExport._refreshPrintPreview();
  }
};

// Live preview update. Reads current modal state, recomputes print
// bounds + strategy via the shared helpers, then writes SVG + caption
// into the preview section. Hidden when there's no usable model
// (no frames / invalid wall).
WandExport._refreshPrintPreview = function () {
  const section = document.getElementById('export-print-preview');
  const body    = document.getElementById('export-print-preview-body');
  const cap     = document.getElementById('export-print-preview-caption');
  if (!section || !body || !cap) return;

  // Skip the preview when the export model can't be built or has no
  // geometry — keeps the modal compact and avoids a confusing empty
  // SVG when the user has no frames yet.
  let model;
  try {
    model = WandExport.createExportModelFromState(window.state, {
      selectedOnly: document.getElementById('export-sel-only')?.checked || false,
      onWarn: () => {}, onError: () => {},
    });
  } catch (_) { model = null; }
  if (!model || !model.frames || model.frames.length === 0) {
    section.style.display = 'none';
    return;
  }

  // Which padding to use? Tiled and printshop workflows have
  // intentionally different bleeds. Match the active workflow.
  const workflow = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
  const paddingMm = workflow === 'tiled'
    ? WandExport.TILED_PADDING_MM
    : WandExport.PRINTSHOP_PADDING_MM;

  let pb = null;
  try {
    pb = WandExport.calculatePrintBounds(WandExport.printItems(model), {
      paddingMm,
      wallMm: model.wall ? { widthMm: model.wall.widthMm, heightMm: model.wall.heightMm } : null,
    });
  } catch (_) { /* invalid options — skip preview */ }
  if (!pb) {
    section.style.display = 'none';
    return;
  }

  // Strategy: use the user's selected format if printshop, otherwise
  // let the planner pick whatever fits best.
  const customRollWidthMm = WandExport._readCustomRollWidthMm
    ? WandExport._readCustomRollWidthMm() : NaN;
  let plan = null;
  try {
    plan = WandExport.planPrintStrategies(pb.print, {
      customRollWidthMm,
      workflow,
    });
  } catch (_) { /* swallow */ }

  // When the user has explicitly picked a roll format, the preview must
  // reflect THAT roll (which may split into strips), not the planner's
  // cheapest recommendation. Resolve the selected roll width and pick
  // the matching strategy so the preview matches the generated PDF.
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
      // Mirror the renderer exactly: upright single page if the width
      // fits, otherwise vertical strips. The renderer never rotates, so
      // a rotated single-roll strategy must not be shown here.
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

// ---------------------------------------------------------------------------
// EXPORT ACTIONS
// ---------------------------------------------------------------------------

// What is counted about an export is its kind, by the name it has here (events.js).
const _WORKFLOW_FORMAT = Object.fromEntries(['plan', 'cards', 'tiled', 'printshop', 'noprint', 'noprintpdf', 'csv', 'rail', 'railcsv', 'bohrtabelle'].map(w => [w, w]));

function _trackEvent(name, payload) {
  if (window.WandEvents && typeof WandEvents.track === 'function') {
    try { WandEvents.track(name, payload); } catch (e) { /* analytics is local-only and best-effort */ }
  }
}

WandExport._doExport = async function() {
  const workflow    = document.querySelector('input[name="export-workflow"]:checked')?.value || 'plan';
  const all = WandExport._allWalls();
  const selectedOnly = !all && (document.getElementById('export-sel-only')?.checked || false);
  const inclCalib   = document.getElementById('export-incl-calib')?.checked !== false;
  const units       = window.WandUnits ? WandUnits.getSystem() : 'metric';
  const installOrder = document.getElementById('export-install-order')?.value || 'center-out';
  const warnEl      = document.getElementById('export-warning');
  const btnExport   = document.getElementById('btn-export-go');

  // Final-confirmation persistence — covers the corner case where the
  // user toggles a checkbox and immediately clicks Export without a
  // blur fire. Mirrors the printshop pattern.
  if (typeof WandExport._saveExportOptions === 'function') {
    WandExport._saveExportOptions();
  }

  // Preflight gate: refresh the issue list and block on critical issues.
  // Workflows that don't generate a template PDF (`bohrtabelle`, `noprint`)
  // skip the gate — they have their own UI surface.
  const gatedWorkflows = ['cards', 'tiled', 'printshop', 'noprintpdf'];
  if (gatedWorkflows.includes(workflow) &&
      typeof WandExport._runPreflightForModal === 'function') {
    const pf = WandExport._runPreflightForModal();
    if (pf && pf.hasCritical) {
      WandExport._renderPreflight(pf);
      // Don't toggle btnExport text — _renderPreflight already disabled it.
      return;
    }
  }

  btnExport.disabled = true;
  btnExport.textContent = 'Generiere PDF…';

  // Resolved analytics format (null if the workflow is not on the allowlist).
  const format = _WORKFLOW_FORMAT[workflow] || null;
  let trackedStart = false;

  try {
    // Legacy: Bohrtabelle (browser print dialog) — intentionally not tracked.
    if (workflow === 'bohrtabelle') {
      WandExport.closeExportModal();
      document.getElementById('btn-print').click();
      return;
    }

    // Gallery rail (rail.js): mounting sheet in the print overlay, or CSV.
    if (workflow === 'rail') {
      document.getElementById('print-body').innerHTML = all ? WandExport.roomWalls(state).walls.map(w => `<h2 class="print-wall">${escHtml(WandExport.sides(w.model).foot)}</h2>${WandRail.sheetHtml(w.src, { units })}`).join('') : WandRail.sheetHtml(state, { units });
      // The shared print overlay says "Bohrpositionen" — not on a rail.
      if (typeof _setPrintTitle === 'function') _setPrintTitle(`${WandBrand.title} – Galerieschiene`);
      WandExport.closeExportModal();
      document.getElementById('print-overlay').style.display = 'flex';
      return;
    }
    if (workflow === 'railcsv') {
      WandExport._downloadBlob(new Blob([WandRail.csv(state, { units })], { type: 'text/csv;charset=utf-8' }), 'seilliste.csv');
      _trackEvent('export.started', { format }); _trackEvent('export.completed', { format });
      return;
    }

    // Drill table as CSV (export-install.js) — data download, no gate.
    if (workflow === 'csv') {
      const model = all ? true : WandExport._getExportModel({ selectedOnly }).model;
      if (!model) return;
      const o = { units, order: installOrder, country: WandSafety.country(state) }, csv = all ? WandExport.roomCsv(o) : WandExport.drillTableCsv(model, o);
      WandExport._downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'bohrtabelle.csv');
      _trackEvent('export.started', { format }); _trackEvent('export.completed', { format });
      return;
    }

    // No Print Guide (HTML in overlay)
    if (workflow === 'noprint') {
      _trackEvent('export.started', { format }); trackedStart = true;
      const { model, warnings } = all ? { model: true, warnings: [] } : WandExport._getExportModel({ selectedOnly });
      if (!model) return; // user-facing error already surfaced; no completion event
      if (warnings.length) WandExport._warn(warnEl, warnings.join(' | '));
      const go = { installOrder, country: WandSafety.country(state) };
      const html = all ? WandExport.roomWalls(state).walls.map(w => `<h2 class="print-wall">${escHtml(WandExport.sides(w.model).foot)}</h2>${WandExport.renderNoPrintGuideHtml(w.model, go)}`).join('') : WandExport.renderNoPrintGuideHtml(model, go);
      document.getElementById('print-body').innerHTML = html;
      if (typeof _setPrintTitle === 'function') _setPrintTitle(`${WandBrand.title} – Bohrpositionen`);
      WandExport.closeExportModal();
      document.getElementById('print-overlay').style.display = 'flex';
      _trackEvent('export.completed', { format });
      return;
    }

    // Calibration check for template workflows
    const needsCalib = workflow === 'tiled';      // the only one the user prints 1:1 at home
    if (needsCalib && inclCalib && !WandExport._calibration.done) {
      const proceed = confirm('Keine Kalibrierung durchgeführt. Trotzdem exportieren?\n\nFür präzise Ergebnisse empfehlen wir zuerst die Kalibrierungsseite zu drucken und zu messen.');
      if (!proceed) {
        WandExport.showCalibrationDialog(() => {});
        return; // user opted into calibration first — no started/completed events for this attempt
      }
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

    const { model, warnings } = WandExport._getExportModel({ selectedOnly });
    if (!model) return;
    // Note: `warnings` (frame outside wall / mount outside frame) are also
    // surfaced by preflight in structured form. Don't overwrite the
    // preflight HTML with a plaintext join — leave the structured banner
    // in place. `warnings` stays available for logs/analytics in future.

    const { corrX, corrY } = WandExport._calibration;
    const baseOpts = { includeCalibration: inclCalib, units, corrX, corrY, installOrder, country: WandSafety.country(state) };

    let bytes, filename;

    if (workflow === 'plan') {
      bytes    = await WandExport.renderMountingPlanPdf(model, baseOpts);
      filename = 'montageplan.pdf';

    } else if (workflow === 'cards') {
      bytes    = await WandExport.renderSmartDrillCardsPdf(model, baseOpts);
      filename = 'bohrkarten.pdf';

    } else if (workflow === 'tiled') {
      const orient = document.getElementById('export-orientation')?.value || 'auto';
      bytes    = await WandExport.renderA4TiledWallTemplatePdf(model, { ...baseOpts, orientation: orient });
      filename = 'a4-schablone.pdf';

    } else if (workflow === 'printshop') {
      const fmtSel = document.getElementById('export-ps-format')?.value || 'auto';
      const customRollWidthMm = WandExport._readCustomRollWidthMm();
      // Final-confirmation persistence — covers the corner case where
      // the user types a width and immediately clicks Export without
      // firing a change event (e.g. Enter inside the input).
      WandExport._savePrintShopOptions();
      bytes    = await WandExport.renderPrintShopPdf(model, {
        ...baseOpts,
        formatId: fmtSel,
        customRollWidthMm,
        includeInstructionPage: true,
        includeCheckReport: true,
        includeInstallSheet: true,
        selectedOnly,
      });
      filename = 'druckerei-schablone.pdf';

    } else if (workflow === 'noprintpdf') {
      bytes    = await WandExport.renderNoPrintGuidePdf(model, { ...baseOpts, includeCheckReport: true, includeInstallSheet: true, selectedOnly });
      filename = 'messanleitung.pdf';
    }

    if (bytes) {
      WandExport._downloadPdf(bytes, filename);
      if (format) _trackEvent('export.completed', { format });
    }

  } catch (err) {
    WandExport._warn(warnEl, `Fehler: ${err.message}`);
    console.error(err);
    if (trackedStart && format) _trackEvent('export.failed', { format, result: 'error' });
  } finally {
    btnExport.disabled = false;
    btnExport.textContent = 'Exportieren';
    // Re-render the preflight banner so the modal stays informative if the
    // user fires another export from the same session.
    if (typeof WandExport._runPreflightForModal === 'function' &&
        typeof WandExport._renderPreflight === 'function') {
      WandExport._renderPreflight(WandExport._runPreflightForModal());
    }
  }
};

// ---------------------------------------------------------------------------
// BIND MODAL EVENTS (called from init)
// ---------------------------------------------------------------------------

WandExport.initExportModal = function() {
  // Open export modal via "Export / Drucken" button
  document.getElementById('btn-export-open').addEventListener('click', WandExport.openExportModal);
  document.getElementById('btn-export-close').addEventListener('click', WandExport.closeExportModal);
  document.getElementById('btn-export-go').addEventListener('click', WandExport._doExport);
  document.getElementById('btn-export-calibrate').addEventListener('click', () => WandExport.showCalibrationDialog(() => {}));

  // Workflow radio change → show/hide relevant options + re-run preflight
  // (the workflow influences "too many tile pages" and "printshop format
  // too small" checks).
  document.querySelectorAll('input[name="export-workflow"]').forEach(radio => {
    radio.addEventListener('change', () => {
      const w = radio.value;
      document.getElementById('export-opts-tiled').style.display    = w === 'tiled'    ? 'block' : 'none';
      document.getElementById('export-opts-printshop').style.display = w === 'printshop' ? 'block' : 'none';
      WandExport._saveExportOptions();
      WandExport._refreshModalEstimates();
    });
  });

  // Other inputs that affect preflight: re-run on change + persist where
  // appropriate. Guarded so the module stays inert if the markup is
  // missing in a future refactor.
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
      // Reveal / hide the custom-roll-width input + hint based on the
      // active format. We toggle two adjacent rows so they always
      // appear together.
      const isCustom = fmtSel.value === 'ROLL_CUSTOM';
      const row  = document.getElementById('export-ps-custom-roll-row');
      const hint = document.getElementById('export-ps-custom-roll-hint');
      if (row)  row.style.display  = isCustom ? 'grid'  : 'none';
      if (hint) hint.style.display = isCustom ? 'block' : 'none';
      WandExport._savePrintShopOptions();
      WandExport._refreshModalEstimates();
    });
  }
  document.querySelectorAll('input[name="export-scope"]').forEach(r => r.addEventListener('change', () => { WandExport._refreshModalEstimates(); WandSafety.renderPanel(); }));
  document.getElementById('export-warning').addEventListener('click', e => {
    const b = e.target.closest('[data-open-wall]');
    if (b) { WandExport.closeExportModal(); WandRoomUI.open(b.dataset.openWall); }
  });
  const customWidth = document.getElementById('export-ps-custom-roll-width');
  // `input` covers typing; `change` covers paste/blur. Both refresh
  // preflight and persist the value so a reload survives.
  if (customWidth) {
    const onWidthChange = () => {
      WandExport._savePrintShopOptions();
      WandExport._refreshModalEstimates();
    };
    customWidth.addEventListener('input',  onWidthChange);
    customWidth.addEventListener('change', onWidthChange);
  }

  // Close on backdrop click
  document.getElementById('export-modal-overlay').addEventListener('click', function(e) {
    if (e.target === this) WandExport.closeExportModal();
  });
  document.getElementById('export-calib-overlay').addEventListener('click', function(e) {
    if (e.target === this) this.style.display = 'none';
  });
};
