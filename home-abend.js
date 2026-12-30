window.WandAbend = window.WandAbend || {};
(function () {
'use strict';
const A = window.WandAbend, MS = 620;                                      // the draft's tempo (owner, 30.12.2026)
const NOTE = 'Nur ein Eindruck, keine Lichtberechnung.';
let on = false, told = false, btn = null, lamp = null;
A.NONE = 'dazu';                                                           // owner, 30.12.2026
A.on = () => on;
const view = () => (window.Wand3D && Wand3D.view) || null;
const hush = () => { if (document.getElementById('look-tip')?.textContent === NOTE) Wand3D.say(''); };      // it goes with the room
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = () => {
if (!btn) return;
btn.innerHTML = `${WandIcons.svg(on ? 'day' : 'evening', 18)}<span>${on ? 'Tag' : 'Abend'}</span>`;
btn.setAttribute('aria-label', on ? 'Tag: das Licht wie am Tag' : 'Abend: Eindruck mit Lampenlicht');
};
A.set = function (to) {
if (!!to === on) return;
on = !!to; say();
const v = view();
if (v) { v.evening.set(on, WandFeel.wanted() ? (calm() ? WandFeel.ms('normal') : MS) : 0, calm()); if (!v._running) v.invalidate(); }
A.place();
if (on && !told && (A.NONE !== 'dazu' || A.lit())) { told = true; Wand3D.say(NOTE, 3500); }
};
A.lit = () => {
const has = d => WandZones.list(d).some(z => z.kind === 'furniture' && z.furniture && /^(steh|wand)lampe$/.test(z.furniture.model));
const row = WandRoom.row(state, state.activeWallId);
return has(state) || (!!row && WandRoom.plan(state, state.activeWallId).some(w => w.wallId !== state.activeWallId && has(WandRoom.stateOf(state, w.wallId))));
};
A.none = function (v) { A.NONE = v; if (view()) { view().evening.none = v; Wand3D.syncNow(); } A.place(); };
A.meet = v => { v.evening.none = A.NONE; v.evening.set(on, 0); };
A.place = function () {
if (!btn) return;
const here = !!(window.Wand3D && Wand3D.active);
if (btn.hidden === here) { btn.hidden = !here; if (!here) hush(); }
const offer = here && on && A.NONE === 'dazu' && !document.body.dataset.look && !A.lit();
if (lamp.hidden === offer) lamp.hidden = !offer;
};
(function init() {
if (!window.WandHome || !WandHome.on()) return;
const more = document.querySelector('#view-float .view-more'), back = document.getElementById('btn-view-back');
if (!more) return;
btn = document.createElement('button');
btn.type = 'button'; btn.id = 'btn-light'; btn.hidden = true;
btn.addEventListener('click', () => A.set(!on));
if (back) back.before(btn); else more.append(btn);
lamp = document.createElement('button');
lamp.type = 'button'; lamp.id = 'btn-light-lamp'; lamp.hidden = true;
lamp.innerHTML = `${WandIcons.svg('lamp', 18)}<span>Lampe dazustellen</span>`;
lamp.addEventListener('click', () => WandFurnitureUI.add(null, 'stehlampe'));      // as from "Modelle": the flat wall, with the lamp chosen, to put it where it belongs
more.parentElement.append(lamp);
say();
})();
})();
