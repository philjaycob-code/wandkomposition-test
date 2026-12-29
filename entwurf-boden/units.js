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
  if (decimals === undefined && WandUnits.compact() && WandUnits.isImperial()) return `${WandUnits.feetInches(wCm)} × ${WandUnits.feetInches(hCm)}`;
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

// A figure is understood as a WHOLE or not at all (MZ-1, audit of 5440): parseFloat read "2-1/2" as 2 and "3½" as 3, and
// the hole was drilled there. Nothing here guesses; the field says its sentence instead.
const _WU_PART = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
const _WU_NUM = '\\d+(?:\\.\\d*)?|\\.\\d+';
const _WU_PLAIN = new RegExp(`^(-?)(${_WU_NUM}) ?(cm|mm)?$`);
//                            sign     feet                              inches: 9.5   or  9 3/8, 9-3/8, 3/8              mark
const _WU_FEET = new RegExp(`^(-?)(?:(${_WU_NUM}) ?'(?: ?-? ?(?=[\\d.]))?)?(?:(${_WU_NUM})|(?:(\\d+)[ -])?(\\d+) ?/ ?(\\d+))? ?("?)$`);

/** One way to write it: ' for feet, " for inches, a point, one space. A phone turns ' and " into the quotes of its language (‹ › and « » in Switzerland), a book writes ′ and ″. */
function _wuTidy(raw) {
  return String(raw).toLowerCase().replace(/[‐‑‒–−]/g, '-').replace(/⁄/g, '/').replace(/,/g, '.')
    .replace(/\s*([½⅓⅔¼¾⅛⅜⅝⅞])/g, (_, c, at, all) => `${/\d/.test(all[at - 1] || '') ? ' ' : ''}${_WU_PART[c]} `)
    .replace(/[’‘‚‹›′ʹ`´]/g, "'").replace(/''/g, '"').replace(/[”“„‟«»″ʺ]/g, '"').replace(/[cz]enti(?:meter|metre)(?![a-zäöüß])/g, 'cm').replace(/milli(?:meter|metre)(?![a-zäöüß])/g, 'mm')
    .replace(/(?:feet|foot|ft|fuss|fuß)(?![a-zäöüß])\.?/g, "'").replace(/(?:inches|inch|in|zoll)(?![a-zäöüß])\.?/g, '"')
    .replace(/\s+/g, ' ').trim();
}

/**
 * Parse what stands in a field and return cm: 60, 60,5, 60 cm, 605 mm, 57 3/8", 2-1/2, 3½, 4' 9 3/8", 12'-6", 1'6''.
 * A figure without a unit is in the display unit. NaN for everything that is not one whole figure, and for what can be
 * read in two ways: 31/2 (a space is missing), 2.5 1/2, 4' 13", 1'000 (a thousand in Switzerland), a fraction without a
 * mark in a project in cm.
 * @param {string} [system]  'metric' | 'imperial': the unit of a bare figure, when it is not the project's
 */
WandUnits.parseInput = function (raw, system = WandUnits.getSystem()) {
  const inch = system === 'imperial';
  if (typeof raw === 'number') return !Number.isFinite(raw) ? NaN : inch ? raw * UNIT_CM_PER_INCH : raw;
  if (typeof raw !== 'string') return NaN;
  const s = _wuTidy(raw), plain = s.match(_WU_PLAIN);
  if (plain) {
    const v = Number(plain[2]) * (plain[1] ? -1 : 1);
    return plain[3] === 'cm' ? v : plain[3] === 'mm' ? v / 10 : inch ? v * UNIT_CM_PER_INCH : v;
  }
  const m = s.match(_WU_FEET);
  if (!m) return NaN;
  const [, sign, feet, dec, whole, num, den, mark] = m, hasFeet = feet != null, hasInch = dec != null || num != null;
  if (!hasInch && (!hasFeet || mark)) return NaN;                         // only a sign or a mark
  if (num != null && !(+num > 0 && +num < +den)) return NaN;              // 31/2 is more likely 3 1/2 than 15.5
  if (!hasFeet && !mark && !inch) return NaN;                             // 2 1/2 in a project in cm: of what?
  if (hasFeet && /^\d{3}/.test(dec || whole || '')) return NaN;            // 1'000 is a thousand, not one foot
  const inches = dec != null ? Number(dec) : num != null ? Number(whole || 0) + num / den : 0;
  if (hasFeet && hasInch && (feet.includes('.') || inches >= 12)) return NaN;      // 4' 95" is a slip, not 11' 11"
  return (Number(feet || 0) * 12 + inches) * UNIT_CM_PER_INCH * (sign ? -1 : 1);
};

/** cm as feet and inches to the eighth, as on a tape: 4′ 9 3/8″; under a foot only inches: 9 3/8″. */
WandUnits.feetInches = function (cm) {
  const n = Math.round(cm / UNIT_CM_PER_INCH * 8), neg = n < 0 ? '−' : '', a = Math.abs(n);
  const ft = Math.floor(a / 96), rest = a - ft * 96, whole = Math.floor(rest / 8), e = rest % 8;
  const gcd = (x, y) => (y ? gcd(y, x % y) : x), g = e ? gcd(e, 8) : 1, frac = e ? `${e / g}/${8 / g}` : '';
  const inch = whole || !frac ? `${whole}${frac ? ' ' + frac : ''}″` : `${frac}″`;
  return neg + (ft ? (rest ? `${ft}′ ${inch}` : `${ft}′`) : inch);
};

/**
 * Parse a numeric input field value as current display-unit, return cm.
 * A number field gives a plain number; the text field of a project in feet and inches gives 4' 9 3/8", too.
 */
WandUnits.parseNumberInput = val => WandUnits.parseInput(typeof val === 'number' ? val : String(val));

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
 * @param {number|null} cmValue - internal cm value; null empties the field, which stays one that takes 3 1/2 all the same
 * @param {number} [decimals] - decimal places
 */
/**
 * Text for an input field: the usual precision (metric 1 decimal, imperial
 * 2), but one decimal more when the value needs it — a frame nudged by
 * 0.1 mm must show as 189.01, not 189.0.
 */
/** Zuhause and Gratis show whole figures on screen (owner, 21.12.2026: "ganze cm"); the editor and print keep theirs. */
WandUnits.compact = () => document.documentElement.dataset.app === 'home';

/**
 * A figure for the screen, without unit: in Zuhause and Gratis whole cm unless a tenth was set
 * ("21", "151", "60.5"); else as formatValue. Nothing is lost: a field keeps the exact value it showed.
 */
WandUnits.screen = function (cm) {
  if (WandUnits.compact() && WandUnits.isImperial()) return WandUnits.feetInches(cm);
  if (!WandUnits.compact()) return WandUnits.formatValue(cm);
  const r = Math.round(cm * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};
/** Feet and inches in a field: a text field with the full keyboard. The figure pad of a phone has no ′, ″, / and no space. */
WandUnits.tape = () => WandUnits.compact() && WandUnits.isImperial();
/** The unit beside a field: in Zuhause and Gratis with feet and inches the inch sign (the value carries ′ itself). */
WandUnits.fieldUnit = () => (WandUnits.compact() && WandUnits.isImperial() ? '″' : WandUnits.unitLabel());
/** The same, with its unit: "21 cm". */
WandUnits.screenLength = cm => (WandUnits.compact() && WandUnits.isImperial() ? WandUnits.feetInches(cm) : `${WandUnits.screen(cm)} ${WandUnits.unitLabel()}`);

WandUnits.formatInputValue = function(cm) {
  if (WandUnits.compact()) return WandUnits.screen(cm);                     // Zuhause, Gratis: 151 or 4′ 11 1/2″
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
  const text = cmValue == null ? '' : decimals !== undefined ? WandUnits.formatValue(cmValue, decimals) : WandUnits.formatInputValue(cmValue);
  // Feet and inches need a text field: a number field cannot show 4′ 9″ (it would stay empty).
  // data-figure marks it as a figure all the same (home-ui.js, autosave.js); back in cm it gets the figure pad again.
  if (WandUnits.tape() && (el.type === 'number' || 'figure' in el.dataset)) { el.type = 'text'; el.inputMode = 'text'; el.dataset.figure = ''; el.autocomplete = 'off'; }
  else if ('figure' in el.dataset) el.inputMode = 'decimal';
  el.value = text;
  // What the field showed for which exact value — see getInputValueOr.
  el._wandShown = cmValue == null ? null : { text, cm: cmValue };
  el.step = WandUnits.inputStep();
};

/**
 * Read a field, but keep the exact stored value while the user has not
 * changed its text. Fields show rounded numbers (and inches are converted);
 * reading them back unchanged used to overwrite the real value with the
 * rounded one — renaming a frame moved it from 89.83 to 89.8 cm and, in
 * imperial projects, changed 52 cm to 51.99 cm.
 * An emptied field keeps the value, too. Something typed that is no figure is NaN: the caller says so, it is
 * never taken for the old value (a wall "confirmed" with "12 1/" was the old wall).
 */
WandUnits.getInputValueOr = function(el, currentCm) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return currentCm;
  const shown = el._wandShown || (el.dataset.cm ? { text: el.defaultValue, cm: Number(el.dataset.cm) } : null);
  if (shown && el.value === shown.text && Math.abs(shown.cm - currentCm) < 1e-9) return currentCm;
  if (WandUnits.unread(el)) return NaN;
  const v = WandUnits.getInputValue(el);
  return Number.isFinite(v) ? v : currentCm;
};

/** Something stands in this figure's field, but it is no figure. A number field keeps its text to itself and only says "bad input". */
WandUnits.unread = function (el) {
  if (!el || !(el.type === 'number' || (el.dataset && 'figure' in el.dataset))) return false;
  if (el.validity && el.validity.badInput) return true;
  return el.value.trim() !== '' && !Number.isFinite(WandUnits.parseInput(el.value));
};
/** The sentence for a field that has none of its own. */
WandUnits.unreadText = () => (WandUnits.tape() ? 'Dieses Mass ist nicht klar. Schreib es zum Beispiel so: 4′ 9 3/8″.'
  : WandUnits.isImperial() ? 'Dieses Mass ist nicht klar. Schreib es zum Beispiel so: 57.5.' : 'Dieses Mass ist nicht klar. Schreib es zum Beispiel so: 60.5.');
/** Says it, when it is so. @returns {boolean} the field is not to be read */
WandUnits.sayUnread = function (el) {
  if (!WandUnits.unread(el)) return false;
  showRuleToast(WandUnits.unreadText());
  return true;
};

/**
 * Read an input field's value, converting from display unit to internal cm.
 * @param {string|HTMLElement} el - element or element ID
 * @returns {number} value in cm, or NaN
 */
WandUnits.getInputValue = function(el) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return NaN;
  return WandUnits.parseInput(String(el.value));                    // a number, "60,5", "60 cm", 4' 9 3/8"
};

/**
 * The attributes of a figure's field that is written as HTML. As setInputValue does for a field that is there: feet and inches
 * need a text field, a number field with 4′ 9″ stays empty and gives nothing back. data-cm is the exact value behind the text.
 * @param {number|null} cm  null: the field is empty
 */
WandUnits.figureAttrs = function (cm, step = '0.1') {
  const kind = WandUnits.tape() ? 'type="text" inputmode="text" data-figure autocomplete="off"' : `type="number" step="${step}" inputmode="decimal"`;
  return `${kind} ${Number.isFinite(cm) ? `value="${WandUnits.formatInputValue(cm)}" data-cm="${cm}"` : 'value=""'}`;
};
/** What stands in such a field, in cm: untouched it is the exact value, not the rounded one it shows. NaN when it is no figure. */
WandUnits.readFigure = el => (el.dataset.cm && el.value === el.defaultValue ? Number(el.dataset.cm) : WandUnits.getInputValue(el));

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
  const figure = el => number(el) || (el instanceof HTMLInputElement && 'figure' in el.dataset);      // feet and inches, too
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
  document.addEventListener('mousedown', e => { const el = document.activeElement; if (figure(el) && !el.contains(e.target) && !(el.closest('label') || el).contains(e.target)) el.blur(); }, true);
})();
