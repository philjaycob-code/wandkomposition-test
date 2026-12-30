window.WandFloorPage = window.WandFloorPage || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const P = WandFloorPage, F = WandFloor, byId = id => document.getElementById(id), ic = (n, s) => WandIcons.svg(n, s);
let on = false;
P.on = () => on;
const room = () => { const w = WandWalls.active(state); return w && WandWalls.rooms(state).find(r => r.id === w.roomId); };
const now = () => F.of(state) || F.make('dielen');
const last = new Map(), mine = kind => `${(state.project && state.project.currentProjectId) || ''}|${(room() || {}).id || 'r1'}|${kind}`;      // the tone each kind had last, of this room
const toneOf = kind => (now().kind === kind ? now().color : last.get(mine(kind)) || F.kind(kind).tones[0].color);
P.say = () => { const f = now(), t = F.tone(f); return `${F.name(f)}, ${t ? t.name : 'eigene Farbe'}`; };
P.tabs = () => `<div class="fb-tabs" role="tablist" aria-label="Aussehen" style="--at:${on ? 1 : 0}"><i aria-hidden="true"></i><button type="button" role="tab" data-ort-face="wand" data-insight="floor-tab" aria-selected="${!on}" tabindex="${on ? -1 : 0}">${ic('roller', 18)}<span>Wand</span></button><button type="button" role="tab" data-ort-face="boden" data-insight="floor-tab" aria-selected="${on}" tabindex="${on ? 0 : -1}">${ic('layers', 18)}<span>Boden</span></button></div>`;
P.html = () => {
const f = now(), k = F.kind(f.kind), own = !F.tone(f);
return `<div class="fb-kinds" role="group" aria-label="Boden">${F.KINDS.map(q => { const c = toneOf(q.key), pic = F.small({ kind: q.key, color: c }); return `<button type="button" class="fb-kind" data-insight="floor-kind" data-ort-floor="${q.key}" aria-pressed="${q.key === f.kind}"><i style="${pic ? `background-image:url(${pic})` : `background-color:${c}`}"></i><span>${q.name}</span></button>`; }).join('')}</div>
      <div class="fb-tones" role="group" aria-label="Ton">${k.tones.map(t => `<button type="button" class="or-dot" data-ort-tone="${t.color}" data-insight="floor-tone" aria-label="${t.name}" title="${t.name}" aria-pressed="${t.color === f.color}"><i style="--c:${t.color}"></i></button>`).join('')}<button type="button" class="or-dot is-own" data-ort="tone-own" aria-label="Eigener Farbcode" title="Eigener Farbcode" aria-pressed="${own}"><i${own ? ` style="--c:${f.color}"` : ''}>${own ? '' : ic('plus', 20)}</i></button></div>
      <h3 class="or-h" role="status">${P.say()}</h3>`;
};
F.onOak = () => { if (on) WandOrt.draw(); };
function choose(kind, color) {
const f = F.make(kind, color), was = now();
if (f.kind !== was.kind || f.color !== was.color) {
last.set(mine(was.kind), was.color); last.set(mine(f.kind), f.color);
WandForm.setFloor(f);                                                     // one step; makes the room of a project that has none yet
}
if (!failed) see();
}
P.colour = () => now().color;
P.paint = hex => { P.tint(null); choose(now().kind, hex); };
P.tint = hex => { if (window.Wand3D && Wand3D.active && Wand3D.view) Wand3D.view.tintFloor(hex); };
let came = false, failed = false;                                             // came: 3D is there for this page only; failed: this device shows none, that was said once
function see() {
if (Wand3D.wanted()) return;
came = true;
WandFull.look('3d').then(() => { if (!Wand3D.wanted() && came) { came = false; failed = true; } });
}
function back() {
queueMicrotask(() => {                                                      // the sheet is still changing, and maybe the same page comes again
if (on || !came) return;
came = false;
if (Wand3D.wanted()) { Wand3D.setViewMode('2d'); WandFull.update(); }
});
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#btn-wall-3d')) came = failed = false; }, true);      // whoever takes 2D or 3D by its button stays there
function face(boden) {
if (boden === on) { if (on) { failed = false; see(); } return; }
on = boden; failed = false;
if (on) see(); else back();
WandOrt.draw();
}
P.show = function (boden) {
if (!WandOrt.page('farbe')) return false;
face(boden);
return true;
};
P.leave = () => { on = false; back(); };
document.addEventListener('click', e => {
const b = e.target.closest && e.target.closest('#ort-farbe :is([data-ort-face], [data-ort-floor], [data-ort-tone])');
if (!b) return;
const d = b.dataset;
if (d.ortFace) face(d.ortFace === 'boden'); else if (d.ortFloor) choose(d.ortFloor, toneOf(d.ortFloor)); else choose(now().kind, d.ortTone);
});
document.addEventListener('keydown', e => {
if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || !e.target.closest || !e.target.closest('#ort-farbe .fb-tabs')) return;
e.preventDefault(); e.stopPropagation();
face(e.key === 'End' || (e.key !== 'Home' && !on));
document.querySelector('#ort-farbe .fb-tabs [aria-selected="true"]').focus({ preventScroll: true });
}, true);
const stage = byId('wall3d-stage'), sheet = byId('blatt'), LEAST = 180, UNDER = 28;      // UNDER: so far the room goes on behind the round corners of the sheet
const FULL = { left: 0, width: null, height: null };
let at = FULL;
function place(box) {
const how = document.documentElement.dataset.handy;
if (!how || !Wand3D.wanted() || sheet.hidden || !sheet.offsetHeight) return FULL;
if (how === 'hoch') return { left: 0, width: null, height: Math.round(Math.max(LEAST, Math.min(box.height, sheet.offsetTop - box.top + UNDER))) };
const free = Math.round(sheet.offsetLeft - box.left);
return free < LEAST ? FULL : { left: -UNDER, width: free + 2 * UNDER, height: null };
}
P.lift = function () {
if (!stage || !sheet) return;
const box = byId('svg-wrapper').getBoundingClientRect(), shown = Wand3D.active, to = place(box), more = document.querySelector('#view-float .view-more'), px = v => (v == null ? '' : `${v}px`);
if (to !== FULL) stage._clear = { top: (more ? parseFloat(getComputedStyle(more).top) || 0 : 0) + 44 + 8 - box.top, bottom: to.height == null ? 0 : UNDER, open: () => { const side = to.height == null, all = side ? box.width : box.height, end = side ? to.width : to.height; return all === end ? 1 : Math.max(0, Math.min(1, (all - (side ? stage.clientWidth : stage.clientHeight)) / (all - end))); } };      // the pictures begin under "Umschauen" (Wall3D.resetView)
else if (!shown) stage._clear = null;
if (['left', 'width', 'height'].every(k => to[k] === at[k])) return;
const from = [stage.offsetLeft, stage.offsetWidth, stage.offsetHeight], end = [to.left, to.width == null ? Math.round(box.width) : to.width, to.height == null ? Math.round(box.height) : to.height];
at = to;
document.documentElement.style.setProperty('--room-mid', to.width == null ? '0px' : `${Math.round(box.left + (to.width - 2 * UNDER) / 2 - innerWidth / 2)}px`);      // the buttons over the view stand in the middle of what is free
const put = (l, w, h) => { stage.style.left = l ? px(l) : ''; stage.style.width = px(w); stage.style.height = px(h); };
const rest = () => { stage.classList.remove('is-moving'); if (at === FULL) stage._clear = null; put(at.left, at.width, at.height); };
stage.classList.remove('is-moving'); clearTimeout(P._rest);
if (!shown || (Wand3D.view && Wand3D.view._way && Wand3D.view._way.back) || from.every((v, i) => v === end[i]) || !WandFeel.gliding()) { rest(); return; }      // the view itself follows the size of the stage (wall3d.js)
put(...from); void stage.offsetHeight;
stage.classList.add('is-moving'); put(...end);
P._rest = setTimeout(rest, 300);
};
if (sheet) new ResizeObserver(P.lift).observe(sheet);
document.addEventListener('blatt', P.lift);
addEventListener('resize', P.lift);
if (window.visualViewport) visualViewport.addEventListener('resize', () => requestAnimationFrame(P.lift));
})();
