// ============================================================
// WANDKOMPOSITION — "Ausprobieren": a tour by doing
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
  { text: 'Stell ein Möbel unter die Bilder.', target: () => { const e = document.querySelector('#blatt [data-home="tool:furniture"]'); return e && e.checkVisibility() ? e : document.querySelector('html[data-handy] #mn [data-mn="Dazu"]') || document.getElementById('btn-plus'); }, home: true,      // a radiator, fireplace or basin is part of the room
    mark: () => WandZones.list(state).filter(z => z.kind === 'furniture' && !WandZones.builtIn(z)).length,
    done: (now, before) => now > before },
  { text: 'Tipp auf «Messen» und gib der Wand eine Farbe.', target: () => document.querySelector(!WandRoomPage.on ? '#btn-step-room' : WandRoomPage.tab === 'farbe' ? '#room-pane-farbe .rp-scroll' : WandMenue.on() && !WandBlatt.level() ? '#mn [data-mn="Wände"]' : WandBlatt.level() !== 'page' ? '#room-tab-wand' : WandRoomPage.tab === 'wand' ? '#room-sub-wand-farbe' : `#room-pane-${WandRoomPage.tab} .bl-back`), home: true,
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

/** The sheet that is open, of whatever kind; null: none. A half one upright, else the column. */
WandTour._sheet = () => [...document.querySelectorAll('#blatt, #home-sheet, #room-page, .app-body > .panel-right')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()).find(r => r.height > 4 && r.width > 4) || null;

/** Beside the thing it talks about, and never on what is to be tapped: above an open sheet, or left of the column; under the wall for a picture. */
WandTour._place = function () {
  const el = document.getElementById('home-tour');
  if (!el) return;
  const s = WandTour.STEPS[WandTour.at], t = s && s.target(), r = t && t.getBoundingClientRect(), sheet = WandTour._sheet(), side = WandFull.sideways() || WandFull.wide() || (WandMenue.on() && WandMenue.geo.quer) || (WandRoomPage.on && WandRoomPage.column());
  const wall = document.getElementById('svg-wrapper').getBoundingClientRect(), bar = document.getElementById('home-dock').getBoundingClientRect(), low = window.WandBoden && WandBoden.low ? WandBoden.low() : null;
  const end = side ? wall.bottom : Math.min(sheet ? sheet.top : bar.top, low ?? bar.top);      // so far down is free
  const edge = side ? Math.min(sheet ? sheet.left : bar.left, (window.WandBoden && WandBoden.column()) ?? bar.left) : innerWidth;
  el.style.maxWidth = side ? `${Math.round(Math.min(384, edge - wall.left - 26))}px` : '';
  const w = el.offsetWidth, h = el.offsetHeight;
  let x = wall.left + (Math.min(edge, wall.right) - wall.left - w) / 2, y = wall.top + 64;
  if (r && r.width) {
    if (t.closest('#wall-svg')) {
      const under = toSvg(0, state.wall.height).y + wall.top + 10;
      x = r.left + r.width / 2 - w / 2; y = under + h + 8 <= end ? under : r.bottom + 14;
      if (side) x = Math.min(x, edge - w - 14);
    } else if (side) { x = edge - w - 14; y = t.closest('#home-dock') ? r.top + r.height / 2 - h / 2 : wall.bottom - h - 14; }      // for something in the column below the pictures, for the bar beside it
    else { x = r.left + r.width / 2 - w / 2; y = end - h - 8; }
    if (!side) y = Math.min(y, end - h - 8);
  }
  el.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, x))}px`;
  el.style.top = `${Math.max(12, Math.min(innerHeight - h - 12, y))}px`;
};
for (const [on, what] of [[document, 'blatt'], [window, 'resize']]) on.addEventListener(what, () => requestAnimationFrame(WandTour._place));
