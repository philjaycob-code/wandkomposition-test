// ============================================================
// STAIRCASE UI — Wall type controls (Flat / Staircase)
// ============================================================
// Extracted from app.js. Depends on staircase.js for geometry
// functions and app.js for state, render, saveToHistory, etc.
// ============================================================

// ---------------------------------------------------------------------------
// WALL TYPE CONTROLS — Flat / Staircase (Treppe)
// ---------------------------------------------------------------------------

function setWallType(type) {
  if (type !== 'flat' && type !== 'staircase') return;
  state.wall.type = type;
  if (type === 'staircase') {
    if (!state.wall.staircase || state.wall.staircase.startXcm === undefined) {
      state.wall.staircase = createDefaultStaircaseConfig(state.wall.width, state.wall.height);
    }
  }
  if (type === 'flat') {
    releaseAllStaircaseLineLocks();
  }
  updateWallTypeUI();
  saveToHistory();
  render();
}

function setStaircaseDirection(dir) {
  if (dir !== 'ascending' && dir !== 'descending') return;
  const sc = state.wall.staircase;
  if (!sc) return;
  // Swap the endpoints to reverse direction while keeping geometry similar
  const oldDir = sc.direction;
  if (oldDir !== dir) {
    // Flip: swap the Y values while keeping X values
    const midY = (sc.startYcm + sc.endYcm) / 2;
    const halfDy = Math.abs(sc.endYcm - sc.startYcm) / 2;
    if (dir === 'ascending') {
      // Left low (high Y), right high (low Y)
      const leftX = Math.min(sc.startXcm, sc.endXcm);
      const rightX = Math.max(sc.startXcm, sc.endXcm);
      sc.startXcm = leftX; sc.startYcm = midY + halfDy;
      sc.endXcm = rightX; sc.endYcm = midY - halfDy;
    } else {
      // Left high (low Y), right low (high Y)
      const leftX = Math.min(sc.startXcm, sc.endXcm);
      const rightX = Math.max(sc.startXcm, sc.endXcm);
      sc.startXcm = leftX; sc.startYcm = midY - halfDy;
      sc.endXcm = rightX; sc.endYcm = midY + halfDy;
    }
    computeFullStaircaseState(sc);
  }
  enforceAllStaircaseLineLocks();
  updateWallTypeUI();
  saveToHistory();
  render();
}

function setStaircaseSlope(val) {
  const pct = Math.max(0.1, Math.min(200, parseFloat(val) || 30));
  const sc = state.wall.staircase;
  if (!sc) return;
  sc.risePercent = pct;
  recomputeStaircaseEndpoints(sc);
  enforceAllStaircaseLineLocks();
  updateWallTypeUI();
  saveToHistory();
  render();
}

/** A figure that is none is refused; it used to count as 0, or as the 20 cm of a new stair. */
const _scUnread = (...ids) => ids.some(id => WandUnits.sayUnread(document.getElementById(id))) && (updateWallTypeUI(), true);

function setStaircaseSafetyDistance(val) {
  if (_scUnread('staircase-safety-dist')) return;
  const dist = Math.max(0, Math.min(200, WandUnits.parseNumberInput(val) || 20));
  if (!state.wall.staircase) return;
  state.wall.staircase.safetyDistanceCm = dist;
  const el = document.getElementById('staircase-safety-dist');
  if (el) WandUnits.setInputValue(el, dist);
  enforceAllStaircaseLineLocks();
  saveToHistory();
  refreshUI();
}

function toggleStaircaseSafetyLine(checked) {
  if (!state.wall.staircase) return;
  state.wall.staircase.showSafetyLine = !!checked;
  saveToHistory();
  render();
}

function toggleStaircaseSafetyBand(checked) {
  if (!state.wall.staircase) return;
  state.wall.staircase.showSafetyBand = !!checked;
  saveToHistory();
  render();
}

function toggleStaircaseSafetySnap(checked) {
  if (!state.wall.staircase) return;
  state.wall.staircase.snapToSafetyLine = !!checked;
  // Also keep old field name for backward compat in snapshots
  state.wall.staircase.snapBottomCenterToSafetyLine = !!checked;
}

function setStaircaseInputMode(mode) {
  if (!['points', 'diagonal', 'runRise', 'percent'].includes(mode)) return;
  const sc = state.wall.staircase;
  if (!sc) return;
  sc.inputMode = mode;
  // When switching modes, recompute from current endpoints to populate mode-specific fields
  computeFullStaircaseState(sc);
  updateWallTypeUI();
}

function handleStaircaseStartPointInput() {
  const sc = state.wall.staircase;
  if (!sc) return;
  const mode = sc.inputMode || 'points';
  if (mode === 'points') handleStaircasePointsInput();
  else if (mode === 'runRise') handleStaircaseRunRiseInput();
  else if (mode === 'diagonal') handleStaircaseDiagonalInput();
  else if (mode === 'percent') handleStaircasePercentInput();
}

function handleStaircasePointsInput() {
  const sc = state.wall.staircase;
  if (!sc) return;
  if (_scUnread('sc-start-x', 'sc-start-y', 'sc-end-x', 'sc-end-y')) return;
  sc.startXcm = WandUnits.getInputValue('sc-start-x') || 0;
  sc.startYcm = WandUnits.getInputValue('sc-start-y') || 0;
  sc.endXcm = WandUnits.getInputValue('sc-end-x') || 0;
  sc.endYcm = WandUnits.getInputValue('sc-end-y') || 0;
  computeFullStaircaseState(sc);
  enforceAllStaircaseLineLocks();
  updateWallTypeUI();
  saveToHistory();
  render();
}

function handleStaircaseRunRiseInput() {
  const sc = state.wall.staircase;
  if (!sc) return;
  if (_scUnread('sc-start-x', 'sc-start-y', 'sc-run', 'sc-rise')) return;
  sc.startXcm = WandUnits.getInputValue('sc-start-x') || 0;
  sc.startYcm = WandUnits.getInputValue('sc-start-y') || 0;
  sc.runCm = Math.max(0.1, WandUnits.getInputValue('sc-run') || sc.runCm || state.wall.width);
  sc.riseCm = Math.max(0, WandUnits.getInputValue('sc-rise') || 0);
  recomputeStaircaseEndpoints(sc);
  enforceAllStaircaseLineLocks();
  updateWallTypeUI();
  saveToHistory();
  render();
}

function handleStaircaseDiagonalInput() {
  const sc = state.wall.staircase;
  if (!sc) return;
  if (_scUnread('sc-start-x', 'sc-start-y', 'sc-diagonal', 'sc-diag-rise')) return;
  sc.startXcm = WandUnits.getInputValue('sc-start-x') || 0;
  sc.startYcm = WandUnits.getInputValue('sc-start-y') || 0;
  sc.diagonalLengthCm = Math.max(0.1, WandUnits.getInputValue('sc-diagonal') || sc.diagonalLengthCm || state.wall.width);
  sc.riseCm = Math.max(0, WandUnits.getInputValue('sc-diag-rise') || 0);
  if (sc.riseCm >= sc.diagonalLengthCm) sc.riseCm = sc.diagonalLengthCm * 0.9;
  recomputeStaircaseEndpoints(sc);
  enforceAllStaircaseLineLocks();
  updateWallTypeUI();
  saveToHistory();
  render();
}

function handleStaircasePercentInput() {
  const sc = state.wall.staircase;
  if (!sc) return;
  if (_scUnread('sc-start-x', 'sc-start-y', 'sc-pct-run', 'sc-pct-slope')) return;
  sc.startXcm = WandUnits.getInputValue('sc-start-x') || 0;
  sc.startYcm = WandUnits.getInputValue('sc-start-y') || 0;
  sc.runCm = Math.max(0.1, WandUnits.getInputValue('sc-pct-run') || sc.runCm || state.wall.width);
  sc.risePercent = Math.max(0, parseFloat(document.getElementById('sc-pct-slope')?.value) || 30); // percent is not a length
  recomputeStaircaseEndpoints(sc);
  enforceAllStaircaseLineLocks();
  updateWallTypeUI();
  saveToHistory();
  render();
}

function updateWallTypeUI() {
  const type = state.wall.type || 'flat';
  // Update wall type segmented control
  const toggle = document.getElementById('wall-type-toggle');
  if (toggle) {
    toggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === type);
    });
  }
  // Show/hide staircase options
  const opts = document.getElementById('staircase-options');
  if (opts) opts.style.display = type === 'staircase' ? '' : 'none';

  if (type !== 'staircase' || !state.wall.staircase) return;
  const sc = state.wall.staircase;

  // Input mode segmented control
  const modeToggle = document.getElementById('sc-input-mode');
  if (modeToggle) {
    modeToggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === (sc.inputMode || 'points'));
    });
  }

  // Show correct mode fields
  const modes = ['points', 'diagonal', 'runRise', 'percent'];
  for (const m of modes) {
    const el = document.getElementById('sc-mode-' + m);
    if (el) el.style.display = m === (sc.inputMode || 'points') ? '' : 'none';
  }

  // Direction
  const dirEl = document.getElementById('staircase-direction');
  if (dirEl) dirEl.value = sc.direction || 'ascending';

  // Start point (shared across all modes)
  const startXEl = document.getElementById('sc-start-x');
  if (startXEl) WandUnits.setInputValue(startXEl, sc.startXcm || 0);
  const startYEl = document.getElementById('sc-start-y');
  if (startYEl) WandUnits.setInputValue(startYEl, sc.startYcm || 0);

  // Points mode
  const endXEl = document.getElementById('sc-end-x');
  if (endXEl) WandUnits.setInputValue(endXEl, sc.endXcm || 0);
  const endYEl = document.getElementById('sc-end-y');
  if (endYEl) WandUnits.setInputValue(endYEl, sc.endYcm || 0);

  // RunRise mode
  const runEl = document.getElementById('sc-run');
  if (runEl) WandUnits.setInputValue(runEl, sc.runCm || 0);
  const riseEl = document.getElementById('sc-rise');
  if (riseEl) WandUnits.setInputValue(riseEl, sc.riseCm || 0);

  // Diagonal mode
  const diagEl = document.getElementById('sc-diagonal');
  if (diagEl) WandUnits.setInputValue(diagEl, sc.diagonalLengthCm || 0);
  const diagRiseEl = document.getElementById('sc-diag-rise');
  if (diagRiseEl) WandUnits.setInputValue(diagRiseEl, sc.riseCm || 0);

  // Percent mode
  const pctRunEl = document.getElementById('sc-pct-run');
  if (pctRunEl) WandUnits.setInputValue(pctRunEl, sc.runCm || 0);
  const pctSlopeEl = document.getElementById('sc-pct-slope');
  if (pctSlopeEl) pctSlopeEl.value = Math.round((sc.risePercent || 0) * 10) / 10; // percent is not a length

  // Computed readouts
  const readouts = document.getElementById('sc-readouts');
  if (readouts) {
    let rhtml = '';
    const mode = sc.inputMode || 'points';
    const _fl = (v) => v != null ? WandUnits.formatLength(v) : '–';
    const _fv = (v) => v != null ? WandUnits.formatValue(v) : '–';
    if (mode === 'points') {
      rhtml += `<span class="staircase-info-label">Treppenlänge:</span><span class="staircase-info-val">${_fl(sc.diagonalLengthCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Horizontaler Lauf:</span><span class="staircase-info-val">${_fl(sc.runCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Höhenunterschied:</span><span class="staircase-info-val">${_fl(sc.riseCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Steigung:</span><span class="staircase-info-val">${sc.risePercent?.toFixed(1) || '–'}%</span>`;
      rhtml += `<span class="staircase-info-label">Richtung:</span><span class="staircase-info-val">${sc.direction === 'ascending' ? 'Aufsteigend' : 'Absteigend'}</span>`;
    } else if (mode === 'diagonal') {
      rhtml += `<span class="staircase-info-label">Horizontaler Lauf:</span><span class="staircase-info-val">${_fl(sc.runCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Steigung:</span><span class="staircase-info-val">${sc.risePercent?.toFixed(1) || '–'}%</span>`;
      rhtml += `<span class="staircase-info-label">Endpunkt:</span><span class="staircase-info-val">${_fv(sc.endXcm)} / ${_fv(sc.endYcm)}</span>`;
    } else if (mode === 'runRise') {
      rhtml += `<span class="staircase-info-label">Treppenlänge:</span><span class="staircase-info-val">${_fl(sc.diagonalLengthCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Steigung:</span><span class="staircase-info-val">${sc.risePercent?.toFixed(1) || '–'}%</span>`;
      rhtml += `<span class="staircase-info-label">Endpunkt:</span><span class="staircase-info-val">${_fv(sc.endXcm)} / ${_fv(sc.endYcm)}</span>`;
    } else if (mode === 'percent') {
      rhtml += `<span class="staircase-info-label">Höhenunterschied:</span><span class="staircase-info-val">${_fl(sc.riseCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Treppenlänge:</span><span class="staircase-info-val">${_fl(sc.diagonalLengthCm)}</span>`;
      rhtml += `<span class="staircase-info-label">Endpunkt:</span><span class="staircase-info-val">${_fv(sc.endXcm)} / ${_fv(sc.endYcm)}</span>`;
    }

    // Validation warnings
    if (sc.runCm < 0.1) {
      rhtml += `<span class="staircase-info-label" style="grid-column:1/-1;color:#ef4444;margin-top:4px">Start- und Endpunkt dürfen nicht senkrecht übereinander liegen.</span>`;
    }
    const ep = getStaircaseLineEndpoints();
    if (ep.x1 < -0.1 || ep.y1 < -0.1 || ep.x2 > state.wall.width + 0.1 || ep.y2 > state.wall.height + 0.1 ||
        ep.x1 > state.wall.width + 0.1 || ep.y1 > state.wall.height + 0.1 || ep.x2 < -0.1 || ep.y2 < -0.1) {
      rhtml += `<span class="staircase-info-label" style="grid-column:1/-1;color:#d97706;margin-top:2px">Die Treppenlinie liegt teilweise ausserhalb der Wand.</span>`;
    }

    readouts.innerHTML = rhtml;
  }

  // Safety section
  const safeDistEl = document.getElementById('staircase-safety-dist');
  if (safeDistEl) safeDistEl.value = sc.safetyDistanceCm ?? 20;
  const showLineEl = document.getElementById('staircase-show-safety-line');
  if (showLineEl) showLineEl.checked = sc.showSafetyLine !== false;
  const showBandEl = document.getElementById('staircase-show-safety-band');
  if (showBandEl) showBandEl.checked = sc.showSafetyBand !== false;
  const snapSafetyEl = document.getElementById('staircase-snap-safety');
  if (snapSafetyEl) snapSafetyEl.checked = (sc.snapToSafetyLine !== false && sc.snapBottomCenterToSafetyLine !== false);
}

// ---------------------------------------------------------------------------
// Expose on window for HTML onclick and cross-module access
// ---------------------------------------------------------------------------
window.setWallType                      = setWallType;
window.setStaircaseDirection            = setStaircaseDirection;
window.setStaircaseSlope                = setStaircaseSlope;
window.updateWallTypeUI                 = updateWallTypeUI;
window.setStaircaseSafetyDistance       = setStaircaseSafetyDistance;
window.toggleStaircaseSafetyLine        = toggleStaircaseSafetyLine;
window.toggleStaircaseSafetyBand        = toggleStaircaseSafetyBand;
window.toggleStaircaseSafetySnap        = toggleStaircaseSafetySnap;
window.setStaircaseInputMode            = setStaircaseInputMode;
window.handleStaircaseStartPointInput   = handleStaircaseStartPointInput;
window.handleStaircasePointsInput       = handleStaircasePointsInput;
window.handleStaircaseRunRiseInput      = handleStaircaseRunRiseInput;
window.handleStaircaseDiagonalInput     = handleStaircaseDiagonalInput;
window.handleStaircasePercentInput      = handleStaircasePercentInput;
