window.WandSchieber = (function () {
'use strict';
const START = 56, NEAR = 36;                                   // % on the left; px beside the line where it is taken without a jump
let x = START, hold = null, edge = [22, 78];
function look(layout, prefix, k) {
const W = state.wall.width, H = state.wall.height, frames = layout.frames || [], lent = { view: { ...state.view, pxPerCm: k, zoom: 1, panX: 0, panY: 0 }, frames, selectedFrameIds: new Set(), selectedFrameId: null, drag: null, showImages: true };
const was = Object.fromEntries(Object.keys(lent).map(q => [q, state[q]])), figures = WandHome._figures, copies = window.WandWallPhoto;
let out = '';
try {
Object.assign(state, lent); WandHome._figures = false; window.WandWallPhoto = null;      // the copies for the wall come and go with the wall: the originals here
const clips = frames.filter(f => frameHasImage(f)).map(f => {
const p = toSvg(f.x, f.y), w = scale(f.width), h = scale(f.height), round = f.shape === 'circle' || f.shape === 'oval';
return `<clipPath id="clip-${escHtml(f.id)}">${round ? `<ellipse cx="${p.x + w / 2}" cy="${p.y + h / 2}" rx="${w / 2}" ry="${h / 2}"/>` : `<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}"/>`}</clipPath>`;
}).join('');
out = `<defs>${clips}</defs><rect width="${W * k}" height="${H * k}" fill="${WandHome.wallFill()}"/>${WandShape.svg()}${renderStaircaseLine()}`
+ WandHome.roomSvg(z => { const p = toSvg(z.x, z.y); return [p.x, p.y, scale(z.width), scale(z.height)]; })
+ `${window.renderRailSvg ? renderRailSvg() : ''}${drawOrder(frames).map(f => renderFrame(f)).join('')}`;
} finally { Object.assign(state, was); WandHome._figures = figures; window.WandWallPhoto = copies; }
out = out.replace(/ data-frame-id="/g, ' data-was-frame="').replace(/ id="/g, ` id="${prefix}-`).replace(/url\((["']?)#/g, `url($1#${prefix}-`);
return `<svg class="sv-look" viewBox="0 0 ${W * k} ${H * k}" style="--dm:${10 * k}px" aria-hidden="true">${out}</svg>`;
}
function put(box, to) {
const sv = box.querySelector('.sv'), input = sv.querySelector('input'), [a, b] = [...sv.querySelectorAll('.sv-id')];
x = Math.max(0, Math.min(100, to));
sv.style.setProperty('--x', x);
a.toggleAttribute('data-off', x < edge[0]); b.toggleAttribute('data-off', x > edge[1]);
input.value = x;
const n = Math.round(x);
input.setAttribute('aria-valuetext', n <= 0 ? `Nur ${b.textContent}` : n >= 100 ? `Nur ${a.textContent}` : `${a.textContent} ${n} %, ${b.textContent} ${100 - n} %`);
}
function measure(box) {
const sv = box.querySelector('.sv'), w = sv && sv.clientWidth;
if (!w) return;
const [a, b] = [...sv.querySelectorAll('.sv-id')], most = 30;
edge = [Math.min(most, (a.offsetLeft + a.offsetWidth + 8) / w * 100), Math.max(100 - most, (b.offsetLeft - 8) / w * 100)];
put(box, x);
}
function bind(box) {
const sv = box.querySelector('.sv'), input = sv.querySelector('input'), at = e => { const r = sv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
sv.addEventListener('pointerdown', e => {
if (e.button || hold) return;
const p = at(e);
hold = { id: e.pointerId, by: Math.abs(p - x) * sv.clientWidth / 100 < NEAR ? p - x : 0 };
sv.setPointerCapture(e.pointerId); sv.toggleAttribute('data-pull', true); sv.toggleAttribute('data-finger', true); input.focus({ preventScroll: true });
e.preventDefault();                                        // the focus stays at the slider: the arrow keys go on from here
put(box, p - hold.by);
});
sv.addEventListener('pointermove', e => { if (hold && e.pointerId === hold.id) put(box, at(e) - hold.by); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) sv.addEventListener(t, e => { if (hold && e.pointerId === hold.id) { hold = null; sv.toggleAttribute('data-pull', false); } });
input.addEventListener('input', () => put(box, +input.value));
input.addEventListener('keydown', e => { sv.toggleAttribute('data-finger', false); if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });      // the arrows would move a picture
new ResizeObserver(() => measure(box)).observe(sv);
}
function show(box, a, b) {
const W = state.wall.width, key = JSON.stringify([a.id, b.id, state.activeVariantId, _vcLabel(a), _vcLabel(b)]), k = Math.max(320, Math.min(box.clientWidth || 700, 1200)) / W;
if (box._sv !== key || !box.querySelector('.sv')) {
if (!box.querySelector('.sv')) x = START;
box._sv = key; hold = null;
const side = v => (v.id === state.activeVariantId ? `<span class="sv-now">${WandIcons.svg('check', 16)}Auf der Wand</span>` : `<button type="button" class="btn btn-primary" data-variant-open="${escHtml(v.id)}" aria-label="${escHtml(_vcLabel(v))} öffnen">Öffnen</button>`);
box.style.setProperty('--r', W / state.wall.height);      // the picture and the two buttons under it are equally wide
box.innerHTML = `<div class="sv"><div class="sv-under"></div><div class="sv-over"></div><span class="sv-id" aria-hidden="true">${escHtml(_vcLabel(a))}</span><span class="sv-id is-right" aria-hidden="true">${escHtml(_vcLabel(b))}</span>
        <div class="sv-line" aria-hidden="true"><i><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg></i></div>
        <input type="range" min="0" max="100" step="1" aria-label="${escHtml(`${_vcLabel(a)} und ${_vcLabel(b)} vergleichen`)}"></div><div class="sv-do">${side(a)}${side(b)}</div>`;
bind(box);
put(box, x); measure(box);
}
box.querySelector('.sv-over').innerHTML = look(WandVariants.layoutOf(state, a), 'sv-a', k);
box.querySelector('.sv-under').innerHTML = look(WandVariants.layoutOf(state, b), 'sv-b', k);
}
const row = document.querySelector('#variant-compare-overlay .vc-switch');
if (window.WandHome && WandHome.on() && row) {
row.insertAdjacentHTML('afterbegin', '<button type="button" class="furniture-tab" data-vc-view="slide" aria-pressed="false">Schieber</button>');
row.firstElementChild.addEventListener('click', () => setVariantCompareView('slide'));
}
return { show, look };
})();
