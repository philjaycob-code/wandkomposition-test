window.WandFirst = window.WandFirst || {};
WandFirst.KEY = 'wandkomposition.ui.firstStart';
WandFirst.MATERIALS = WandStuds.MATERIALS;      // the same words as in the wall box and in "Dein Raum" (studs.js)
WandFirst.STARTS = [['frames', 'is-ink', 'Rahmen'], ['pictures', 'is-red', 'Bilder'], ['templates', 'is-blue', 'Vorlage'], ['furniture', 'is-yellow', 'Möbel']];
WandFirst.due = function () {
if (!(window.WandHome && WandHome.on())) return false;
const q = new URLSearchParams(location.search);
if (q.has('test') && !q.has('first')) return false;
let seen = null;
try { seen = localStorage.getItem(WandFirst.KEY); } catch { /* private mode: ask, as a first start */ }
const saved = window.WandProjects && WandProjects.getProjectIndex ? WandProjects.getProjectIndex().length : 0;
return !seen && !saved;
};
WandFirst._seen = function () { try { localStorage.setItem(WandFirst.KEY, '1'); } catch { /* private mode */ } };
WandFirst._drawing = function (w, h) {
const W = 300, H = 170, k = Math.min((W - 70) / Math.max(w, 1), (H - 50) / Math.max(h, 1)), rw = w * k, rh = h * k, x = (W - 40 - rw) / 2, y = 12;
return `<svg viewBox="0 0 ${W} ${H}" class="first-drawing" role="img" aria-label="${escHtml(`Wand ${WandUnits.formatDimensions(w, h)}`)}">
    <rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="#f9f8f3" stroke="#333" stroke-width="2"/>
    <path d="M${x} ${y + rh + 14}H${x + rw}M${x + rw + 14} ${y}V${y + rh}" stroke="var(--blue, #2b3bff)" stroke-width="2" fill="none"/>
    <text x="${x + rw / 2}" y="${y + rh + 32}" text-anchor="middle">Breite</text>
    <text x="${x + rw + 22}" y="${y + rh / 2 + 4}">Höhe</text></svg>`;
};
WandFirst._read = function () {
const v = (id, now) => { const t = document.getElementById(id); return t.value.trim() === '' ? NaN : WandUnits.getInputValueOr(t, now); };
return { w: v('first-width', state.wall.width), h: v('first-height', state.wall.height) };
};
WandFirst._keep = function () {
const { w, h } = WandFirst._read(), bad = wallSizeProblem(w, h);
if (bad) {
const i = document.getElementById(`first-${bad.field}`);
WandHome.fieldError(i, bad.text, '.first-sizes'); i.select();
return false;
}
const m = document.querySelector('#home-first [data-first-material][aria-pressed="true"]');
const before = state.historyIndex;
if (m && window.WandStuds) state.wall.studs = WandStuds.sanitize({ ...(state.wall.studs || {}), material: m.dataset.firstMaterial });
if (!setWallSize(w, h, WandFirst._typed || w !== state.wall.width)) return false;      // typed in: that is its width, also when it is the one that stood there. "Weiter" alone confirms nothing (home-ready.js asks)
if (m && state.historyIndex === before) saveToHistory();                 // the size stayed: the material is its own step
return true;
};
WandFirst.close = function () {
const ov = document.getElementById('home-first');
if (ov) ov.remove();
for (const el of WandFirst._locked || []) el.inert = false;
WandFirst._locked = [];
document.body.classList.remove('has-first');
WandFirst._seen();
};
WandFirst.open = function () {
if (document.getElementById('home-first')) return;
const u = WandUnits.fieldUnit(), w = state.wall.width, h = state.wall.height;
const field = (id, label, cm) => `<label class="first-field"><span>${label}</span><span class="first-value"><input type="number" inputmode="decimal" step="1" id="${id}" value="${WandUnits.formatInputValue(cm)}"><span>${u}</span></span></label>`;
const ov = document.createElement('div');
ov.id = 'home-first'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'first-title');
ov.innerHTML = `<form class="first-page" novalidate>
    <div class="first-a">
    <p class="first-eyebrow">Neue Wand</p>
    <h1 id="first-title" tabindex="-1">Wie gross ist deine Wand?</h1>
    <div class="first-picture" id="first-picture">${WandFirst._drawing(w, h)}</div>
    </div><div class="first-b">
    <div class="first-sizes">${field('first-width', 'Breite', w)}${field('first-height', 'Höhe', h)}</div>
    <h2 id="first-material-q">Woraus ist die Wand?</h2>
    <div class="first-seg" role="group" aria-labelledby="first-material-q">${WandFirst.MATERIALS.map(([v, t]) => `<button type="button" data-first-material="${v}" aria-pressed="false">${t}</button>`).join('')}</div>
    <p class="first-hint">Bestimmt, welche Dübel und wo gebohrt werden darf.</p>
    <h2 id="first-start-q">Womit willst du anfangen?</h2>
    <div class="first-starts" role="group" aria-labelledby="first-start-q">${WandFirst.STARTS.map(([k, c, t]) => `<button type="button" class="${c}" data-first-start="${k}">${t}</button>`).join('')}</div>
    <p class="first-hint">Alles geht später auch, die Reihenfolge ist frei.</p>
    <button type="submit" class="btn btn-primary first-go">Weiter</button>
    <button type="button" class="home-link first-later" id="first-later">Masse später eingeben</button>
    </div>
  </form>`;
document.body.append(ov);
document.body.classList.add('has-first');
WandFirst._locked = [...document.body.children].filter(el => el !== ov && el.id !== 'pass-overlay' && !el.inert && el.tagName !== 'SCRIPT');
for (const el of WandFirst._locked) el.inert = true;
const form = ov.querySelector('form');
WandFirst._typed = false;
document.getElementById('first-width').addEventListener('input', () => { WandFirst._typed = true; });
const fit = i => { i.style.width = `${Math.max(2, String(i.value).length) + 0.6}ch`; };
for (const i of form.querySelectorAll('.first-value input')) { fit(i); i.addEventListener('input', () => fit(i)); }
form.addEventListener('input', () => { const { w: nw, h: nh } = WandFirst._read(); if (nw > 0 && nh > 0) document.getElementById('first-picture').innerHTML = WandFirst._drawing(nw, nh); });
form.addEventListener('submit', e => { e.preventDefault(); if (WandFirst._keep()) WandFirst.close(); });
ov.addEventListener('click', e => {
const m = e.target.closest('[data-first-material]');
if (m) { for (const b of ov.querySelectorAll('[data-first-material]')) b.setAttribute('aria-pressed', String(b === m)); return; }
const s = e.target.closest('[data-first-start]');
if (s && WandFirst._keep()) { WandFirst.close(); WandHome.act(`tool:${s.dataset.firstStart}`); return; }
if (e.target.closest('#first-later')) WandFirst.close();
});
ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandFirst.close(); } });
document.getElementById('first-title').focus({ preventScroll: true });      // no keyboard popping up on a phone before anyone asked
};
(function initFirst() {
if (WandFirst.due()) WandFirst.open();
})();
