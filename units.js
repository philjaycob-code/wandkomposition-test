// ============================================================
// WANDKOMPOSITION – Unit System (Metric / Imperial)
// ============================================================
// Centralized helpers for project-level measurement units.
// Internal app unit is ALWAYS centimeters. This module only
// affects display labels, input fields, and export annotations.
// ============================================================

window.WandUnits = window.WandUnits || {};

// ---------------------------------------------------------------------------
// CONSTANTS
// ---------------------------------------------------------------------------

var UNIT_CM_PER_INCH = 2.54;
var UNIT_INCH_PER_CM = 1 / 2.54;

// ---------------------------------------------------------------------------
// STATE ACCESS
// ---------------------------------------------------------------------------

/** Get the current project's unit system. Always returns 'metric' or 'imperial'. */
WandUnits.getSystem = function() {
  if (window.state && state.projectSettings && state.projectSettings.unitSystem) {
    return state.projectSettings.unitSystem;
  }
  return 'metric';
};

/** True if the current project uses imperial units. */
WandUnits.isImperial = function() {
  return WandUnits.getSystem() === 'imperial';
};

/** Set the project unit system. Caller is responsible for saveToHistory + refreshUI. */
WandUnits.setSystem = function(system) {
  if (system !== 'metric' && system !== 'imperial') return;
  if (!window.state) return;
  if (!state.projectSettings) state.projectSettings = {};
  state.projectSettings.unitSystem = system;
};

// ---------------------------------------------------------------------------
// CONVERSION: internal cm <-> display unit
// ---------------------------------------------------------------------------

/** Convert internal cm to display-unit value (cm or inches). */
WandUnits.cmToDisplay = function(cm) {
  return WandUnits.isImperial() ? cm * UNIT_INCH_PER_CM : cm;
};

/** Convert display-unit value back to internal cm. */
WandUnits.displayToCm = function(val) {
  return WandUnits.isImperial() ? val * UNIT_CM_PER_INCH : val;
};

/** Convert internal cm to mm (always metric, for exports). */
WandUnits.cmToMm = function(cm) { return cm * 10; };

/** Convert mm to internal cm. */
WandUnits.mmToCm = function(mm) { return mm / 10; };

// ---------------------------------------------------------------------------
// FORMATTING
// ---------------------------------------------------------------------------

/**
 * Format a cm value for display with unit label.
 * @param {number} cm - value in centimeters (internal unit)
 * @param {number} [decimals] - decimal places (default: 1 for metric, 2 for imperial)
 * @returns {string} e.g. "42.0 cm" or "16.54 in"
 */
WandUnits.formatLength = function(cm, decimals) {
  if (WandUnits.isImperial()) {
    const d = decimals !== undefined ? decimals : 2;
    return (cm * UNIT_INCH_PER_CM).toFixed(d) + ' in';
  }
  const d = decimals !== undefined ? decimals : 1;
  return cm.toFixed(d) + ' cm';
};

/**
 * Format a cm value for display WITHOUT unit label.
 * Useful for input field values and compact labels.
 */
WandUnits.formatValue = function(cm, decimals) {
  if (WandUnits.isImperial()) {
    const d = decimals !== undefined ? decimals : 2;
    return (cm * UNIT_INCH_PER_CM).toFixed(d);
  }
  const d = decimals !== undefined ? decimals : 1;
  return cm.toFixed(d);
};

/**
 * Format two cm dimensions as "W x H" with unit.
 * @param {number} wCm - width in cm
 * @param {number} hCm - height in cm
 * @returns {string} e.g. "40 x 50 cm" or "15.75 x 19.69 in"
 */
WandUnits.formatDimensions = function(wCm, hCm, decimals) {
  if (WandUnits.isImperial()) {
    const d = decimals !== undefined ? decimals : 2;
    return `${(wCm * UNIT_INCH_PER_CM).toFixed(d)}×${(hCm * UNIT_INCH_PER_CM).toFixed(d)} in`;
  }
  const d = decimals !== undefined ? decimals : 0;
  return `${wCm.toFixed(d)}×${hCm.toFixed(d)} cm`;
};

// ---------------------------------------------------------------------------
// INPUT PARSING
// ---------------------------------------------------------------------------

/**
 * Parse a user input value (in display unit) and return cm.
 * Handles bare numbers and optional unit suffixes (cm, in, ", ″, zoll).
 * Returns NaN on failure.
 */
WandUnits.parseInput = function(raw) {
  if (typeof raw === 'number') {
    // Bare number: treat as current display unit
    return WandUnits.displayToCm(raw);
  }
  if (typeof raw !== 'string') return NaN;
  let s = raw.trim().toLowerCase().replace(',', '.');
  if (!s) return NaN;

  // Explicit unit suffix overrides current system
  if (s.endsWith('cm')) {
    return parseFloat(s);
  }
  if (s.endsWith('in') || s.endsWith('"') || s.endsWith('″') || s.endsWith('zoll')) {
    const num = parseFloat(s);
    return num * UNIT_CM_PER_INCH;
  }
  if (s.endsWith('mm')) {
    return parseFloat(s) / 10;
  }

  // No suffix: interpret in current display unit
  const num = parseFloat(s);
  if (isNaN(num)) return NaN;
  return WandUnits.displayToCm(num);
};

/**
 * Parse a numeric input field value as current display-unit, return cm.
 * For <input type="number"> which always gives a plain number string.
 */
WandUnits.parseNumberInput = function(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return NaN;
  return WandUnits.displayToCm(n);
};

// ---------------------------------------------------------------------------
// LABELS & UI HELPERS
// ---------------------------------------------------------------------------

/** Short unit label: "cm" or "in" */
WandUnits.unitLabel = function() {
  return WandUnits.isImperial() ? 'in' : 'cm';
};

/** Parenthesized unit label for form labels: "(cm)" or "(in)" */
WandUnits.unitLabelParen = function() {
  return '(' + WandUnits.unitLabel() + ')';
};

/** Long German unit name: "Zentimeter" or "Zoll" */
WandUnits.unitNameLong = function() {
  return WandUnits.isImperial() ? 'Zoll' : 'Zentimeter';
};

/** Appropriate step attribute for input[type=number] fields */
WandUnits.inputStep = function() {
  return WandUnits.isImperial() ? '0.01' : '0.1';
};

/** Appropriate step for integer-like fields (wall dims) */
WandUnits.inputStepLarge = function() {
  return WandUnits.isImperial() ? '0.1' : '1';
};

// ---------------------------------------------------------------------------
// DYNAMIC LABEL UPDATE
// ---------------------------------------------------------------------------

/**
 * Update all static "(cm)" / "(in)" labels in the DOM.
 * Call this after changing the unit system.
 * Targets elements with data-unit-label attribute or known label patterns.
 */
WandUnits.updateAllLabels = function() {
  const unit = WandUnits.unitLabel();
  const unitParen = WandUnits.unitLabelParen();

  // Update all elements marked with data-unit-label
  document.querySelectorAll('[data-unit-label]').forEach(el => {
    el.textContent = unitParen;
  });

  // Update inline edit overlay unit
  const inlineUnit = document.querySelector('.inline-edit-unit');
  if (inlineUnit) inlineUnit.textContent = unit;

  // Update nudge modal units
  document.querySelectorAll('.nudge-unit').forEach(el => {
    el.textContent = unit;
  });
};

// ---------------------------------------------------------------------------
// INPUT FIELD HELPERS
// ---------------------------------------------------------------------------

/**
 * Set an input field's value, converting from internal cm to display unit.
 * @param {string|HTMLElement} el - element or element ID
 * @param {number} cmValue - internal cm value
 * @param {number} [decimals] - decimal places
 */
/**
 * Text for an input field: the usual precision (metric 1 decimal, imperial
 * 2), but one decimal more when the value needs it — a frame nudged by
 * 0.1 mm must show as 189.01, not 189.0.
 */
WandUnits.formatInputValue = function(cm) {
  const imperial = WandUnits.isImperial();
  const v = imperial ? cm * UNIT_INCH_PER_CM : cm;
  const d = imperial ? 2 : 1;
  const k = Math.pow(10, d);
  const exact = Math.abs(v * k - Math.round(v * k)) < 1e-6;
  return v.toFixed(exact ? d : d + 1);
};

WandUnits.setInputValue = function(el, cmValue, decimals) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return;
  const text = decimals !== undefined ? WandUnits.formatValue(cmValue, decimals) : WandUnits.formatInputValue(cmValue);
  el.value = text;
  // What the field showed for which exact value — see getInputValueOr.
  el._wandShown = { text, cm: cmValue };
  el.step = WandUnits.inputStep();
};

/**
 * Read a field, but keep the exact stored value while the user has not
 * changed its text. Fields show rounded numbers (and inches are converted);
 * reading them back unchanged used to overwrite the real value with the
 * rounded one — renaming a frame moved it from 89.83 to 89.8 cm and, in
 * imperial projects, changed 52 cm to 51.99 cm.
 */
WandUnits.getInputValueOr = function(el, currentCm) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return currentCm;
  const shown = el._wandShown;
  if (shown && el.value === shown.text && Math.abs(shown.cm - currentCm) < 1e-9) return currentCm;
  const v = WandUnits.getInputValue(el);
  return Number.isFinite(v) ? v : currentCm;
};

/**
 * Read an input field's value, converting from display unit to internal cm.
 * @param {string|HTMLElement} el - element or element ID
 * @returns {number} value in cm, or NaN
 */
WandUnits.getInputValue = function(el) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return NaN;
  return WandUnits.parseNumberInput(el.value);
};

// ---------------------------------------------------------------------------
// EXPORT HELPERS
// ---------------------------------------------------------------------------

/**
 * Format a mm value for export labels, respecting project unit.
 * @param {number} mm - value in millimeters
 * @param {string} [precision] - 'mm' or 'cm' (metric only)
 * @returns {string} formatted measurement string
 */
WandUnits.formatExportMm = function(mm, precision) {
  if (WandUnits.isImperial()) {
    const inches = mm / 25.4;
    return inches.toFixed(2) + '"';
  }
  if (precision === 'cm') {
    return (mm / 10).toFixed(1) + ' cm';
  }
  return mm.toFixed(1) + ' mm';
};

/**
 * Format a mm value for export labels, cm version.
 * Always shows cm for metric, inches for imperial.
 */
WandUnits.formatExportCm = function(mm) {
  if (WandUnits.isImperial()) {
    return (mm / 25.4).toFixed(2) + '"';
  }
  return (mm / 10).toFixed(1) + ' cm';
};

// ---------------------------------------------------------------------------
// PROJECT SETTINGS ENSURE
// ---------------------------------------------------------------------------

/** Ensure projectSettings exists on state with defaults. */
WandUnits.ensureProjectSettings = function() {
  if (!window.state) return;
  if (!state.projectSettings) {
    state.projectSettings = {};
  }
  if (!state.projectSettings.unitSystem) {
    state.projectSettings.unitSystem = 'metric';
  }
};

// ---------------------------------------------------------------------------
// Expose constants on window for cross-file access
// ---------------------------------------------------------------------------
window.UNIT_CM_PER_INCH = UNIT_CM_PER_INCH;
window.UNIT_INCH_PER_CM = UNIT_INCH_PER_CM;

// ---------------------------------------------------------------------------
// TYPING A FIGURE
// ---------------------------------------------------------------------------
// The browser decides by its own language whether a number field takes a comma. Where it does not, it
// drops it without a word and "50,5" became 505 cm. Then the point is put in its place.
(function initCommaKey() {
  let waiting = null;                                    // the field whose comma the browser has not taken (yet)
  const number = el => el instanceof HTMLInputElement && el.type === 'number';
  const point = () => { const el = waiting; waiting = null; if (el && el === document.activeElement) document.execCommand('insertText', false, '.'); };
  document.addEventListener('beforeinput', e => {
    if (e.data !== ',' || !number(e.target)) return;
    waiting = e.target;
    setTimeout(point, 0);
  }, true);
  document.addEventListener('input', () => { waiting = null; }, true);      // taken
  document.addEventListener('keydown', point, true);     // the next key can be faster than the timer
  // Pressing on the wall or another picture must finish the figure first, for the picture it was typed for.
  // (mousedown, not pointerdown: the wall is drawn anew, and the press must still find its picture.)
  document.addEventListener('mousedown', e => { const el = document.activeElement; if (number(el) && !el.contains(e.target) && !(el.closest('label') || el).contains(e.target)) el.blur(); }, true);
})();
