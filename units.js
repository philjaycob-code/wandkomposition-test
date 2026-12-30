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
return WandI18n.figure((cm * UNIT_INCH_PER_CM).toFixed(d)) + ' in';
}
const d = decimals !== undefined ? decimals : 1;
return WandI18n.figure(cm.toFixed(d)) + ' cm';
};
WandUnits.formatValue = function(cm, decimals) {
if (WandUnits.isImperial()) {
const d = decimals !== undefined ? decimals : 2;
return (cm * UNIT_INCH_PER_CM).toFixed(d);
}
const d = decimals !== undefined ? decimals : 1;
return cm.toFixed(d);
};
WandUnits.num = (v, digits = 1, always = false) => WandI18n.figure(always ? (Math.round(v * 10 ** digits) / 10 ** digits).toFixed(digits) : Math.round(v * 10 ** digits) / 10 ** digits);
WandUnits.formatDimensions = function(wCm, hCm, decimals) {
if (decimals === undefined && WandUnits.compact() && WandUnits.isImperial()) return `${WandUnits.feetInches(wCm)} × ${WandUnits.feetInches(hCm)}`;
if (WandUnits.isImperial()) {
const d = decimals !== undefined ? decimals : 2;
return WandI18n.figure(`${(wCm * UNIT_INCH_PER_CM).toFixed(d)}×${(hCm * UNIT_INCH_PER_CM).toFixed(d)} in`);
}
const d = decimals !== undefined ? decimals : 0;
return WandI18n.figure(`${wCm.toFixed(d)}×${hCm.toFixed(d)} cm`);
};
const _WU_PART = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
const _WU_NUM = '\\d+(?:\\.\\d*)?|\\.\\d+';
const _WU_PLAIN = new RegExp(`^(-?)(${_WU_NUM}) ?(cm|mm)?$`);
const _WU_FEET = new RegExp(`^(-?)(?:(${_WU_NUM}) ?'(?: ?-? ?(?=[\\d.]))?)?(?:(${_WU_NUM})|(?:(\\d+)[ -])?(\\d+) ?/ ?(\\d+))? ?("?)$`);
function _wuTidy(raw) {
return String(raw).toLowerCase().replace(/[‐‑‒–−]/g, '-').replace(/⁄/g, '/').replace(/,/g, '.')
.replace(/\s+/g, ' ')                                                                                 // first: with thousands of spaces the next line would look at each of them from each of them
.replace(/ ?([½⅓⅔¼¾⅛⅜⅝⅞])/g, (_, c, at, all) => `${/\d/.test(all[at - 1] || '') ? ' ' : ''}${_WU_PART[c]} `)
.replace(/[’‘‚‹›′ʹ`´]/g, "'").replace(/''/g, '"').replace(/[”“„‟«»″ʺ]/g, '"').replace(/[cz]enti(?:meter|metre)(?![a-zäöüß])/g, 'cm').replace(/milli(?:meter|metre)(?![a-zäöüß])/g, 'mm')
.replace(/(?:feet|foot|ft|fuss|fuß)(?![a-zäöüß])\.?/g, "'").replace(/(?:inches|inch|in|zoll)(?![a-zäöüß])\.?/g, '"')
.replace(/\s+/g, ' ').trim();
}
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
WandUnits.feetInches = function (cm) {
const n = Math.round(cm / UNIT_CM_PER_INCH * 8), neg = n < 0 ? '−' : '', a = Math.abs(n);
const ft = Math.floor(a / 96), rest = a - ft * 96, whole = Math.floor(rest / 8), e = rest % 8;
const gcd = (x, y) => (y ? gcd(y, x % y) : x), g = e ? gcd(e, 8) : 1, frac = e ? `${e / g}/${8 / g}` : '';
const inch = whole || !frac ? `${whole}${frac ? ' ' + frac : ''}″` : `${frac}″`;
return neg + (ft ? (rest ? `${ft}′ ${inch}` : `${ft}′`) : inch);
};
WandUnits.parseNumberInput = val => WandUnits.parseInput(typeof val === 'number' ? val : String(val));
WandUnits.unitLabel = function() {
return WandUnits.isImperial() ? 'in' : 'cm';
};
WandUnits.unitLabelParen = function() {
return '(' + WandUnits.unitLabel() + ')';
};
WandUnits.unitNameLong = function() {
return WandT(WandUnits.isImperial() ? 'common.unit.inch' : 'common.unit.cm');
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
WandUnits.compact = () => document.documentElement.dataset.app === 'home';
WandUnits.screen = function (cm) {
if (WandUnits.compact() && WandUnits.isImperial()) return WandUnits.feetInches(cm);
if (!WandUnits.compact()) return WandUnits.formatValue(cm);
const r = Math.round(cm * 10) / 10;
return Number.isInteger(r) ? String(r) : r.toFixed(1);
};
WandUnits.tape = () => WandUnits.compact() && WandUnits.isImperial();
WandUnits.fieldUnit = () => (WandUnits.compact() && WandUnits.isImperial() ? '″' : WandUnits.unitLabel());
WandUnits.screenLength = cm => (WandUnits.compact() && WandUnits.isImperial() ? WandUnits.feetInches(cm) : `${WandI18n.figure(WandUnits.screen(cm))} ${WandUnits.unitLabel()}`);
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
if (WandUnits.tape() && (el.type === 'number' || 'figure' in el.dataset)) { el.type = 'text'; el.inputMode = 'text'; el.dataset.figure = ''; el.autocomplete = 'off'; }
else if ('figure' in el.dataset) el.inputMode = 'decimal';
el.value = text;
el._wandShown = cmValue == null ? null : { text, cm: cmValue };
el.step = WandUnits.inputStep();
};
WandUnits.getInputValueOr = function(el, currentCm) {
if (typeof el === 'string') el = document.getElementById(el);
if (!el) return currentCm;
const shown = el._wandShown || (el.dataset.cm ? { text: el.defaultValue, cm: Number(el.dataset.cm) } : null);
if (shown && el.value === shown.text && Math.abs(shown.cm - currentCm) < 1e-9) return currentCm;
if (WandUnits.unread(el)) return NaN;
const v = WandUnits.getInputValue(el);
return Number.isFinite(v) ? v : currentCm;
};
WandUnits.unread = function (el) {
if (!el || !(el.type === 'number' || (el.dataset && 'figure' in el.dataset))) return false;
if (el.validity && el.validity.badInput) return true;
return el.value.trim() !== '' && !Number.isFinite(WandUnits.parseInput(el.value));
};
WandUnits.unreadText = () => WandT('common.figure.unclear', { example: WandUnits.tape() ? '4′ 9 3/8″' : WandI18n.figure(WandUnits.isImperial() ? '57.5' : '60.5') });
WandUnits.sayUnread = function (el) {
if (!WandUnits.unread(el)) return false;
showRuleToast(WandUnits.unreadText());
return true;
};
WandUnits.getInputValue = function(el) {
if (typeof el === 'string') el = document.getElementById(el);
if (!el) return NaN;
return WandUnits.parseInput(String(el.value));                    // a number, "60,5", "60 cm", 4' 9 3/8"
};
WandUnits.figureAttrs = function (cm, step = '0.1') {
const kind = WandUnits.tape() ? 'type="text" inputmode="text" data-figure autocomplete="off"' : `type="number" step="${step}" inputmode="decimal"`;
return `${kind} ${Number.isFinite(cm) ? `value="${WandUnits.formatInputValue(cm)}" data-cm="${cm}"` : 'value=""'}`;
};
WandUnits.readFigure = el => (el.dataset.cm && el.value === el.defaultValue ? Number(el.dataset.cm) : WandUnits.getInputValue(el));
WandUnits.formatExportMm = function(mm, precision) {
if (WandUnits.isImperial()) {
const inches = mm / 25.4;
return WandI18n.figure(inches.toFixed(2)) + '"';
}
if (precision === 'cm') {
return WandI18n.figure((mm / 10).toFixed(1)) + ' cm';
}
return WandI18n.figure(mm.toFixed(1)) + ' mm';
};
WandUnits.formatExportCm = function(mm) {
if (WandUnits.isImperial()) {
return WandI18n.figure((mm / 25.4).toFixed(2)) + '"';
}
return WandI18n.figure((mm / 10).toFixed(1)) + ' cm';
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
const figure = el => number(el) || (el instanceof HTMLInputElement && 'figure' in el.dataset);      // feet and inches, too
const point = () => { const el = waiting; waiting = null; if (el && el === document.activeElement) document.execCommand('insertText', false, '.'); };
document.addEventListener('beforeinput', e => {
if (e.data !== ',' || !number(e.target)) return;
waiting = e.target;
setTimeout(point, 0);
}, true);
document.addEventListener('input', () => { waiting = null; }, true);      // taken
document.addEventListener('keydown', point, true);     // the next key can be faster than the timer
document.addEventListener('mousedown', e => { const el = document.activeElement; if (figure(el) && !el.contains(e.target) && !(el.closest('label') || el).contains(e.target)) el.blur(); }, true);
})();
