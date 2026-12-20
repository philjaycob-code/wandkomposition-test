window.WandUnits = window.WandUnits || {};
var UNIT_CM_PER_INCH = 2.54;
var UNIT_INCH_PER_CM = 1 / 2.54;
WandUnits.getSystem = function() {
if (window.state && state.projectSettings && state.projectSettings.unitSystem) {
return state.projectSettings.unitSystem;
}
return 'metric';
};
WandUnits.isImperial = function() {
return WandUnits.getSystem() === 'imperial';
};
WandUnits.setSystem = function(system) {
if (system !== 'metric' && system !== 'imperial') return;
if (!window.state) return;
if (!state.projectSettings) state.projectSettings = {};
state.projectSettings.unitSystem = system;
};
WandUnits.cmToDisplay = function(cm) {
return WandUnits.isImperial() ? cm * UNIT_INCH_PER_CM : cm;
};
WandUnits.displayToCm = function(val) {
return WandUnits.isImperial() ? val * UNIT_CM_PER_INCH : val;
};
WandUnits.cmToMm = function(cm) { return cm * 10; };
WandUnits.mmToCm = function(mm) { return mm / 10; };
WandUnits.formatLength = function(cm, decimals) {
if (WandUnits.isImperial()) {
const d = decimals !== undefined ? decimals : 2;
return (cm * UNIT_INCH_PER_CM).toFixed(d) + ' in';
}
const d = decimals !== undefined ? decimals : 1;
return cm.toFixed(d) + ' cm';
};
WandUnits.formatValue = function(cm, decimals) {
if (WandUnits.isImperial()) {
const d = decimals !== undefined ? decimals : 2;
return (cm * UNIT_INCH_PER_CM).toFixed(d);
}
const d = decimals !== undefined ? decimals : 1;
return cm.toFixed(d);
};
WandUnits.formatDimensions = function(wCm, hCm, decimals) {
if (WandUnits.isImperial()) {
const d = decimals !== undefined ? decimals : 2;
return `${(wCm * UNIT_INCH_PER_CM).toFixed(d)}×${(hCm * UNIT_INCH_PER_CM).toFixed(d)} in`;
}
const d = decimals !== undefined ? decimals : 0;
return `${wCm.toFixed(d)}×${hCm.toFixed(d)} cm`;
};
WandUnits.parseInput = function(raw) {
if (typeof raw === 'number') {
return WandUnits.displayToCm(raw);
}
if (typeof raw !== 'string') return NaN;
let s = raw.trim().toLowerCase().replace(',', '.');
if (!s) return NaN;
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
const num = parseFloat(s);
if (isNaN(num)) return NaN;
return WandUnits.displayToCm(num);
};
WandUnits.parseNumberInput = function(val) {
const n = parseFloat(val);
if (isNaN(n)) return NaN;
return WandUnits.displayToCm(n);
};
WandUnits.unitLabel = function() {
return WandUnits.isImperial() ? 'in' : 'cm';
};
WandUnits.unitLabelParen = function() {
return '(' + WandUnits.unitLabel() + ')';
};
WandUnits.unitNameLong = function() {
return WandUnits.isImperial() ? 'Zoll' : 'Zentimeter';
};
WandUnits.inputStep = function() {
return WandUnits.isImperial() ? '0.01' : '0.1';
};
WandUnits.inputStepLarge = function() {
return WandUnits.isImperial() ? '0.1' : '1';
};
WandUnits.updateAllLabels = function() {
const unit = WandUnits.unitLabel();
const unitParen = WandUnits.unitLabelParen();
document.querySelectorAll('[data-unit-label]').forEach(el => {
el.textContent = unitParen;
});
const inlineUnit = document.querySelector('.inline-edit-unit');
if (inlineUnit) inlineUnit.textContent = unit;
document.querySelectorAll('.nudge-unit').forEach(el => {
el.textContent = unit;
});
};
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
el._wandShown = { text, cm: cmValue };
el.step = WandUnits.inputStep();
};
WandUnits.getInputValueOr = function(el, currentCm) {
if (typeof el === 'string') el = document.getElementById(el);
if (!el) return currentCm;
const shown = el._wandShown;
if (shown && el.value === shown.text && Math.abs(shown.cm - currentCm) < 1e-9) return currentCm;
const v = WandUnits.getInputValue(el);
return Number.isFinite(v) ? v : currentCm;
};
WandUnits.getInputValue = function(el) {
if (typeof el === 'string') el = document.getElementById(el);
if (!el) return NaN;
return WandUnits.parseNumberInput(el.value);
};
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
WandUnits.formatExportCm = function(mm) {
if (WandUnits.isImperial()) {
return (mm / 25.4).toFixed(2) + '"';
}
return (mm / 10).toFixed(1) + ' cm';
};
WandUnits.ensureProjectSettings = function() {
if (!window.state) return;
if (!state.projectSettings) {
state.projectSettings = {};
}
if (!state.projectSettings.unitSystem) {
state.projectSettings.unitSystem = 'metric';
}
};
window.UNIT_CM_PER_INCH = UNIT_CM_PER_INCH;
window.UNIT_INCH_PER_CM = UNIT_INCH_PER_CM;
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
document.addEventListener('mousedown', e => { const el = document.activeElement; if (number(el) && !el.contains(e.target) && !(el.closest('label') || el).contains(e.target)) el.blur(); }, true);
})();
