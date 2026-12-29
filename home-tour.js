window.WandTour = window.WandTour || {};
WandTour.STEPS = [
{ text: 'Zieh ein Bild an eine andere Stelle.', target: () => document.querySelector('#wall-svg [data-frame-id]'),
mark: () => state.frames.map(f => `${f.id}:${f.x.toFixed(1)}:${f.y.toFixed(1)}`).join('|'),
done: (now, before) => now !== before && !state.drag },
{ text: 'Stell ein Möbel unter die Bilder.', target: () => document.querySelector('#btn-plus') || document.querySelector('[data-home="tool:furniture"]'), home: true,      // a radiator, fireplace or basin is part of the room
mark: () => WandZones.list(state).filter(z => z.kind === 'furniture' && !WandZones.builtIn(z)).length,
done: (now, before) => now > before },
{ text: 'Tipp auf «Messen» und gib der Wand eine Farbe.', target: () => document.querySelector(!WandRoomPage.on ? '#btn-step-room' : WandRoomPage.tab === 'farbe' ? '#room-pane-farbe .rp-scroll' : WandBlatt.level() !== 'page' ? '#room-tab-wand' : WandRoomPage.tab === 'wand' ? '#room-sub-wand-farbe' : `#room-pane-${WandRoomPage.tab} .bl-back`), home: true,
mark: () => state.wall.color || '',
done: (now, before) => now !== before },
];
WandTour.at = -1;            // step shown, -1 = not running
WandTour._before = null;
WandTour.running = () => WandTour.at >= 0;
WandTour.start = async function () {
if (!state.frames.length) {
const made = WandTemplatesUI.apply('row-3');
if (made) await WandMotifs.fillEmpty('blumen');
if (state.ui) state.ui.imageStripExpanded = false;
WandImagePool.renderStrip();
}
selectFrame(null);
WandTour._go(0);
};
WandTour._go = function (i) {
const s = WandTour.STEPS[i];
if (s && s.home) WandHome.act('start');              // this asks `check` as well: still about the step before, else it compares the new step with the old mark (KW-6)
WandTour.at = i;
WandTour._before = s ? s.mark() : null;
WandTour._draw();
};
WandTour.stop = function () { WandTour.at = -1; WandTour._draw(); };
WandTour.check = function () {
const s = WandTour.STEPS[WandTour.at];
if (!s) return;
if (!s.done(s.mark(), WandTour._before)) { WandTour._place(); return; }
const i = WandTour.at;
clearTimeout(WandTour._timer);
WandTour._timer = setTimeout(() => { if (WandTour.at === i) WandTour._go(i + 1); }, 350);
};
WandTour._draw = function () {
let el = document.getElementById('home-tour');
WandHome.update();                                   // the offer hides while it runs
if (!WandTour.running()) { el?.remove(); return; }
if (!el) {
el = document.createElement('div');
el.id = 'home-tour'; el.className = 'home-tour';
el.setAttribute('role', 'status');
document.body.append(el);
el.addEventListener('click', e => { if (e.target.closest('button')) WandTour.stop(); });
}
const s = WandTour.STEPS[WandTour.at], n = WandTour.STEPS.length;
el.innerHTML = s
? `<b>${s.text}</b><span>${WandTour.at + 1} von ${n}</span><button type="button">Beenden</button>`
: '<b>Das war schon alles.</b><span>Wenn dir etwas nicht gefällt: Rückgängig holt es zurück.</span><button type="button">Weiter planen</button>';
WandTour._place();
};
WandTour._place = function () {
const el = document.getElementById('home-tour');
if (!el) return;
const s = WandTour.STEPS[WandTour.at], t = s && s.target(), r = t && t.getBoundingClientRect();
const w = el.offsetWidth, h = el.offsetHeight, stage = document.querySelector('.canvas-area').getBoundingClientRect();
let x = stage.left + (stage.width - w) / 2, y = stage.top + 64;
if (r && r.width) {
if (r.right < stage.left) { x = r.right + 14; y = r.top + r.height / 2 - h / 2; }
else { x = r.left + r.width / 2 - w / 2; y = r.bottom + 14; }
if (t.closest('#home-dock')) {                       // a place in the bar: beside it, or above it and above what stands on the floor
const bar = document.getElementById('home-dock').getBoundingClientRect(), low = window.WandBoden && WandBoden.low ? WandBoden.low() : null;
if (WandFull.sideways()) { x = (WandBoden.column() ?? bar.left) - w - 14; y = r.top + r.height / 2 - h / 2; } else y = (low ?? bar.top) - h - 8;
}
const page = WandRoomPage.on ? [document.getElementById('room-page'), document.getElementById('blatt')].map(e => e.getBoundingClientRect()).find(q => q.width) : null;
if (page && page.width) { if (WandRoomPage.column()) { x = page.left - w - 14; y = page.top + 14; } else y = page.top - h - 14; }
}
el.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, x))}px`;
el.style.top = `${Math.max(12, Math.min(innerHeight - h - 12, y))}px`;
};
