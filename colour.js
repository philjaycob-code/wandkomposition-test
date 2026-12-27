window.WandColour = window.WandColour || {};
WandColour.KINDS = ['Hex', 'RGB', 'HSL', 'HLC'];
WandColour.kind = 'Hex';                                     // how the code is written; the choice stays while the page is open
WandColour.UNKNOWN = 'Diesen Farbcode kennt die App nicht.';
const _wcIn = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const _wcHex = rgb => '#' + rgb.map(v => Math.round(_wcIn(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const _wcRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
WandColour.toHex = ([h, s, v]) => _wcHex([5, 3, 1].map(n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }));
WandColour.toHsv = function (hex, hue = 0) {
const [r, g, b] = _wcRgb(hex).map(v => v / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
const h = d ? ((v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 : hue;
return [h, v ? d / v : 0, v];
};
function _wcToHsl(hex) {
const [h, s, v] = WandColour.toHsv(hex), l = v * (1 - s / 2);
return [Math.round(h) % 360, Math.round(l && l < 1 ? (v - l) / Math.min(l, 1 - l) * 100 : 0), Math.round(l * 100)];
}
function _wcFromHsl(h, s, l) {
const S = s / 100, L = l / 100, v = L + S * Math.min(L, 1 - L);
return WandColour.toHex([h % 360, v ? 2 * (1 - L / v) : 0, v]);
}
const _wcLin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), _wcGam = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function _wcLchRgb(H, L, C) {
const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180), y = (L + 16) / 116;
const f = t => (t > 6 / 29 ? t ** 3 : (t - 4 / 29) * 108 / 841), X = 0.9642957 * f(y + a / 500), Y = f(y), Z = 0.8251046 * f(y - b / 200);
return [3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z, -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z, 0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z];
}
function _wcFromHlc(H, L, C) {
let c = C;
while (c > 0 && _wcLchRgb(H, L, c).some(v => v < -0.0015 || v > 1.0015)) c -= 0.5;      // not on a screen: as much chroma as it can show
return _wcHex(_wcLchRgb(H, L, Math.max(0, c)).map(v => 255 * _wcGam(_wcIn(v, 0, 1))));
}
WandColour.lab = function (hex) {
const [r, g, b] = _wcRgb(hex).map(v => _wcLin(v / 255)), f = t => (t > 216 / 24389 ? Math.cbrt(t) : t * 841 / 108 + 4 / 29);
const X = f((0.4360747 * r + 0.3850649 * g + 0.1430804 * b) / 0.9642957), Y = f(0.2225045 * r + 0.7168786 * g + 0.0606169 * b), Z = f((0.0139322 * r + 0.0971045 * g + 0.7141733 * b) / 0.8251046);
return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
};
function _wcToHlc(hex) {
const [L, A, B] = WandColour.lab(hex), C = Math.round(Math.hypot(A, B));
return [C ? Math.round((Math.atan2(B, A) * 180 / Math.PI + 360) % 360) % 360 : 0, Math.round(L), C];
}
WandColour.code = function (hex, kind = WandColour.kind) {
if (kind === 'RGB') return _wcRgb(hex).join(' ');
if (kind === 'HSL') return _wcToHsl(hex).join(' ');
if (kind === 'HLC') return (([h, l, c]) => `H${h} L${l} C${c}`)(_wcToHlc(hex));
return hex;
};
WandColour._typed = null;
WandColour.shown = function (hex, kind = WandColour.kind) {
const t = WandColour._typed;
return t && t.hex === hex && t.kind === kind ? t.text : WandColour.code(hex, kind);
};
WandColour._keep = function (text, hex, chosen = WandColour.kind) {
const n = (text.match(/\d+/g) || []).map(Number), kind = /^\s*h\s*\d/i.test(text) ? 'HLC' : /^\s*hsl/i.test(text) ? 'HSL' : /^\s*\d+\s*%?[\s,]/.test(text) ? chosen : '';
WandColour._typed = null;
if (!['HLC', 'HSL'].includes(kind) || n.length !== 3) return;
const real = kind === 'HLC' ? _wcToHlc(hex) : _wcToHsl(hex), near = kind === 'HLC' ? Math.abs(real[1] - n[1]) <= 1 && Math.abs(real[2] - n[2]) <= 1 : true;
if (near) WandColour._typed = { hex, kind, text: kind === 'HLC' ? `H${n[0]} L${n[1]} C${n[2]}` : n.join(' ') };
};
WandColour.parse = function (text, kind = WandColour.kind) {
const t = String(text || '').trim().toLowerCase();
let m = /^#?([0-9a-f]{3})$/.exec(t);
if (m && kind !== 'Hex' && /^\d+$/.test(t)) return null;      // the first of three figures, not a colour
if (m) return '#' + m[1].replace(/./g, '$&$&');
m = /^#?([0-9a-f]{6})$/.exec(t);
if (m) return '#' + m[1];
m = /^h\s*(\d{1,3})[\s_,]*l\s*(\d{1,3})[\s_,]*c\s*(\d{1,3})$/.exec(t);
if (m) return +m[1] <= 360 && +m[2] <= 100 ? _wcFromHlc(+m[1], +m[2], +m[3]) : null;
m = /^(rgb|hsl)?\s*\(?\s*(\d{1,3})\s*%?[\s,]+(\d{1,3})\s*%?[\s,]+(\d{1,3})\s*%?\s*\)?$/.exec(t);
if (!m) return null;
const how = m[1] || (kind === 'Hex' ? 'rgb' : kind.toLowerCase()), n = [+m[2], +m[3], +m[4]];
if (how === 'rgb') return n.every(v => v <= 255) ? _wcHex(n) : null;
if (how === 'hsl') return n[0] <= 360 && n[1] <= 100 && n[2] <= 100 ? _wcFromHsl(...n) : null;
return n[0] <= 360 && n[1] <= 100 ? _wcFromHlc(...n) : null;
};
WandColour.mount = function (box, { value, label = 'Farbe', onInput = () => {}, onDone = () => {}, onBack = null }) {
let hex = value, hsv = WandColour.toHsv(hex), from = hex, start = hex, many = false, finger = null, drawn = false, pull = false, given = false;      // `pull`: the mouse is down on the hue; `given`: that pull was given back, and what still comes of it does not count
box.classList.add('wc');
box.innerHTML = `<div class="wc-field" tabindex="0" role="slider" aria-label="${escHtml(label)}: Sättigung und Helligkeit" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <div class="wc-code"><div class="wc-kinds" role="group" aria-label="Art des Farbcodes">${WandColour.KINDS.map(k => `<button type="button" data-colour-kind="${k}">${k}</button>`).join('')}</div><input type="text" aria-label="${escHtml(label)}: Farbcode" maxlength="28" spellcheck="false" autocomplete="off" autocapitalize="off"></div>
    <input type="range" class="wc-hue" min="0" max="359" step="1" aria-label="${escHtml(label)}: Farbton">`;
const field = box.querySelector('.wc-field'), dot = field.firstElementChild, code = box.querySelector('.wc-code input'), hue = box.querySelector('.wc-hue');
const EDGE = 12, GRIP = 11, ends = `${EDGE}px`, far = `calc(100% - ${EDGE}px)`;
const said = () => (many && !drawn ? '' : WandColour.shown(hex));      // the code of what is in force, or of what is being pulled
const show = () => {
field.style.background = `linear-gradient(transparent ${ends}, #000 ${far}), linear-gradient(90deg, #fff ${ends}, transparent ${far}), hsl(${hsv[0]} 100% 50%)`;
const inside = v => `calc(${ends} + ${v} * (100% - ${2 * EDGE}px))`;
dot.style.left = inside(hsv[1]); dot.style.top = inside(1 - hsv[2]); dot.style.background = hex;
field.setAttribute('aria-valuenow', String(Math.round(hsv[2] * 100)));
field.setAttribute('aria-valuetext', `Sättigung ${Math.round(hsv[1] * 100)} %, Helligkeit ${Math.round(hsv[2] * 100)} %`);
hue.value = String(Math.round(hsv[0]) % 360);
if (document.activeElement !== code) code.value = said();
for (const b of box.querySelectorAll('[data-colour-kind]')) b.setAttribute('aria-pressed', String(b.dataset.colourKind === WandColour.kind));
};
const go = next => { hsv = next; const c = WandColour.toHex(hsv), other = c !== hex; hex = c; drawn = drawn || other; show(); if (other) onInput(hex); };
const done = () => { const was = drawn; drawn = false; if (many && !was) return; if (many || hex !== from) { many = false; from = start = hex; onDone(hex); } else if (was) (onBack || onInput)(from); };      // who names no way back gets the colour of before to draw
let grip = [0, 0];
const at = (e, down) => {
const r = field.getBoundingClientRect(), w = r.width - 2 * EDGE, h = r.height - 2 * EDGE, x = e.clientX - r.left - EDGE, y = e.clientY - r.top - EDGE;
if (down) { grip = [x - hsv[1] * w, y - (1 - hsv[2]) * h]; if (Math.hypot(...grip) <= GRIP) return; grip = [0, 0]; }
go([hsv[0], _wcIn((x - grip[0]) / w, 0, 1), _wcIn(1 - (y - grip[1]) / h, 0, 1)]);
};
field.addEventListener('pointerdown', e => { if (e.button || finger !== null) return; e.preventDefault(); field.focus({ preventScroll: true }); finger = e.pointerId; field.setPointerCapture(finger); at(e, true); });
field.addEventListener('pointermove', e => { if (e.pointerId === finger) at(e); });
for (const t of ['pointerup', 'pointercancel']) field.addEventListener(t, e => { if (e.pointerId === finger) { finger = null; done(); } });
field.addEventListener('keydown', e => {
const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
if (!d) return;
e.preventDefault(); e.stopPropagation();                 // the arrows move the colour here, not the picture
const n = e.shiftKey ? 0.1 : 0.02;
go([hsv[0], _wcIn(hsv[1] + d[0] * n, 0, 1), _wcIn(hsv[2] + d[1] * n, 0, 1)]);
});
field.addEventListener('keyup', done);                    // a key held down is one step
field.addEventListener('blur', () => { if (!pull) done(); });      // the slider of the hue takes the focus after its first move: that is one pull, not two steps
hue.addEventListener('pointerdown', () => { pull = true; given = false; });
for (const t of ['pointerup', 'pointercancel', 'change']) hue.addEventListener(t, () => { pull = false; });
hue.addEventListener('input', () => given ? show() : go([Number(hue.value), hsv[1] < 0.02 ? 0.25 : hsv[1], hsv[2] < 0.1 ? 0.8 : hsv[2]]));
let held = false;
const letGo = () => { held = false; done(); };
hue.addEventListener('change', () => { if (!held) done(); });
hue.addEventListener('keydown', e => { if (e.key === 'Escape') return; e.stopPropagation(); given = false; if (/^(Arrow|Page|Home$|End$)/.test(e.key)) held = true; });      // the arrows move the hue, not the picture; Escape belongs to whoever opened the module
hue.addEventListener('keyup', letGo); hue.addEventListener('blur', letGo);
code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); take(); code.select(); } });      // the focus stays, so that Escape still leads one step back
code.addEventListener('change', take);
function take() {
if (code.value.trim() === said()) return;                // as shown: reading HLC again would round the colour
const c = WandColour.parse(code.value);
if (!c) { code.value = said(); showRuleToast(WandColour.UNKNOWN); return; }
WandColour._keep(code.value, c);
hsv = WandColour.toHsv(c, hsv[0]); hex = c; drawn = drawn || many; code.value = WandColour.shown(hex); show(); done();
}
box.addEventListener('click', e => { const b = e.target.closest('[data-colour-kind]'); if (b) { WandColour.kind = b.dataset.colourKind; code.blur(); code.value = said(); show(); } });
box._colour = {
set(c, more) {
if (finger !== null || (c === hex && !!more === many)) return;
const whole = code.value === said();                    // not half typed: the field follows, also while somebody is in it
hex = from = start = c; many = !!more; hsv = WandColour.toHsv(c, hsv[0]); drawn = false; show();
if (whole) code.value = said();
},
back() {
const half = finger !== null || drawn;
const was = drawn;
given = pull; finger = null; held = drawn = false; hex = start; hsv = WandColour.toHsv(hex, hsv[0]); show(); code.value = said();
if (was) (onBack || onInput)(from);                     // what was only drawn goes again
return half;
},
get busy() { return finger !== null; },
};
show();
};
