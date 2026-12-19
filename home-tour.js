// ============================================================
// WANDKOMPOSITION — "Kurz ausprobieren": a tour by doing
// ============================================================
// Zuhause app only. Research behind it: docs/DESIGN.md ("Learning").
//   - The user starts it; it never opens by itself.
//   - Three steps. Each asks for one real action and moves on when that
//     action happened — nothing to read and click away.
//   - Nothing is blocked or dimmed; it can be left at any time.
//   - On an empty wall it first hangs three pictures to practise with. A
//     wall with pictures is used as it is, nothing is replaced.
// What was done stays: the steps are ordinary edits with ordinary undo.
// ============================================================

window.WandTour = window.WandTour || {};

WandTour.STEPS = [
  { text: 'Zieh ein Bild an eine andere Stelle.', target: () => document.querySelector('#wall-svg [data-frame-id]'),
    mark: () => state.frames.map(f => `${f.id}:${f.x.toFixed(1)}:${f.y.toFixed(1)}`).join('|'),
    done: (now, before) => now !== before && !state.drag },
  { text: 'Stell ein Möbel unter die Bilder.', target: () => document.querySelector('[data-home="furniture"]'), home: true,
    mark: () => WandZones.list(state).filter(z => z.kind === 'furniture').length,
    done: (now, before) => now > before },
  { text: 'Gib der Wand eine Farbe.', target: () => document.getElementById('home-wall-color'), home: true,
    mark: () => (state.projectSettings && state.projectSettings.wallColor) || '',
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
  WandTour.at = i;
  const s = WandTour.STEPS[i];
  if (s && s.home) WandHome.act('start');
  WandTour._before = s ? s.mark() : null;
  WandTour._draw();
};

WandTour.stop = function () { WandTour.at = -1; WandTour._draw(); };

/** Called on every redraw: did the asked-for action happen? */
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

/** Beside the thing it talks about; under the toolbar when that is out of sight. */
WandTour._place = function () {
  const el = document.getElementById('home-tour');
  if (!el) return;
  const s = WandTour.STEPS[WandTour.at], t = s && s.target(), r = t && t.getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight, stage = document.querySelector('.canvas-area').getBoundingClientRect();
  let x = stage.left + (stage.width - w) / 2, y = stage.top + 64;
  if (r && r.width) {
    if (r.right < stage.left) { x = r.right + 14; y = r.top + r.height / 2 - h / 2; }
    else { x = r.left + r.width / 2 - w / 2; y = r.bottom + 14; }
  }
  el.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, x))}px`;
  el.style.top = `${Math.max(12, Math.min(innerHeight - h - 12, y))}px`;
};
