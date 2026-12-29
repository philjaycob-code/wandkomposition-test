// ============================================================
// NOKKOU — the first start: the wall, once (job 107; Zuhause and Gratis)
// ============================================================
// With nothing saved the app begins in "Messen" with one sheet, "Wie gross ist deine Wand?": width, height, what the wall is made of,
// "Weiter". Behind it stands the wall itself and follows each figure. Then the floor under the empty wall asks "Womit fängst du an?"
// (home-boden.js), with a sign that leads back here. The sheet is a page of the one sheet (WandBlatt.page), so the bar and the header
// stay usable; whatever leads away from it is a way out, and what was typed counts there, too.
//   Typed counts when the field is left, as everywhere in "Messen": one undo step each (setWallSize). "Weiter" alone confirms nothing.
//   A figure nobody typed says so: "angenommen", where it is narrow "etwa", with a broken line. For the width the plan keeps it (WandReady.widthSure), for the
//   height only this visit knows.
//   While somebody types it is as high as its head and one row: both figures and "Weiter" (home-typing.js), about 116 px (another job writes on the same height).
//   `.first-acts` has room for a second button before "Weiter".
// Shown only while nothing was saved and it was not seen; ?test=1 skips it unless &first=1 (the smoke tests start from an empty wall).
//   WandFirst.open()    also later, from the floor     WandFirst.close()   as the cross: out, to the wall
//   WandFirst.waits     it is due and the app is not ready yet: the floor does not ask before it
//   WandFirst.again     it was there in this visit: the floor shows the way back
// ============================================================

window.WandFirst = window.WandFirst || {};
WandFirst.KEY = 'wandkomposition.ui.firstStart';
WandFirst.on = WandFirst.waits = WandFirst.again = false;

/** Should the first start be shown now? */
WandFirst.due = function () {
  if (!(window.WandHome && WandHome.on())) return false;
  const q = new URLSearchParams(location.search);
  if (q.has('test') && !q.has('first')) return false;
  let seen = null;
  try { seen = localStorage.getItem(WandFirst.KEY); } catch { /* private mode: ask, as a first start */ }
  const saved = window.WandProjects && WandProjects.getProjectIndex ? WandProjects.getProjectIndex().length : 0;
  return !seen && !saved;
};

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const W = WandFirst, form = () => document.getElementById('home-first'), field = k => document.getElementById(`first-${k}`), KEYS = ['width', 'height'];
  const NAME = { width: 'Breite', height: 'Höhe' };
  let typed = {}, tall = null;                 // typed: in the field, not counted yet. tall: the height somebody typed in this visit
  const sure = k => (k === 'width' ? WandReady.widthSure(state) : tall !== null && Math.abs(tall - state.wall.height) < 0.01);

  /** One text for the whole page, so nothing half typed is ever written over; what changes is put in by `fill`. */
  const html = () => `<form id="home-first" novalidate>
    <div class="first-sizes">${KEYS.map(k => `<label class="first-field" data-of="${k}"><span>${NAME[k]}<i hidden><b>, angenommen</b><b>, etwa</b></i></span><input type="text" inputmode="${WandUnits.tape() ? 'text' : 'decimal'}" enterkeyhint="done" autocomplete="off" data-figure id="first-${k}"></label>`).join('')}<button type="button" class="first-unit" id="first-unit"></button></div>
    <div class="first-made"><p id="first-material-q">Woraus ist die Wand?</p><div class="first-seg" role="group" aria-labelledby="first-material-q">${WandStuds.MATERIALS.map(([v, t]) => `<button type="button" data-first-material="${v}">${t}</button>`).join('')}</div></div>
    <div class="first-acts"><button type="submit" class="btn btn-primary first-go">Weiter</button></div>
  </form>`;
  function fill() {
    if (!form()) return;
    for (const k of KEYS) {
      const i = field(k), box = i.closest('.first-field'), known = !!typed[k] || sure(k), unit = WandUnits.isImperial() ? 'Fuss und Zoll' : 'Zentimetern';
      if (!typed[k] && !i.hasAttribute('aria-invalid')) { const v = WandUnits.formatInputValue(state.wall[k]); if (i.value !== v) i.value = v; }
      box.toggleAttribute('data-assumed', !known);
      box.toggleAttribute('data-tape', WandUnits.tape());
      box.querySelector('i').hidden = known;
      i.setAttribute('aria-label', `${NAME[k]}${known ? '' : ', angenommen,'} in ${unit}`);
    }
    const u = document.getElementById('first-unit'), inch = WandUnits.isImperial(), made = WandStuds.of();
    u.textContent = inch ? 'Zoll' : 'cm';
    u.setAttribute('aria-label', inch ? 'Masse in Fuss und Zoll, zu Zentimetern wechseln' : 'Masse in Zentimetern, zu Fuss und Zoll wechseln');
    for (const b of form().querySelectorAll('[data-first-material]')) b.setAttribute('aria-pressed', String(!!made && made.material === b.dataset.firstMaterial));
  }

  /** What is typed counts now. False: it can not be; the field says why. `out`: on the way out a message says it, and the wall stays as it was. */
  function take(out) {
    if (!form() || !KEYS.some(k => typed[k])) return true;
    const v = Object.fromEntries(KEYS.map(k => [k, !typed[k] ? state.wall[k] : field(k).value.trim() === '' ? NaN : WandUnits.getInputValueOr(field(k), state.wall[k])]));
    const bad = wallSizeProblem(v.width, v.height);
    if (bad) {
      if (out) { showRuleToast(`${bad.text} Die Wand bleibt, wie sie war.`); typed = {}; return true; }
      WandHome.fieldError(field(bad.field), bad.text, '.first-sizes');
      return false;
    }
    const was = typed;
    typed = {};
    if (!setWallSize(v.width, v.height, !!was.width || v.width !== state.wall.width)) { if (!out) typed = was; fill(); return !!out; }      // larger than Gratis allows: its sheet says so, the figure stays to be corrected
    if (was.height) tall = v.height;
    fill();
    return true;
  }

  function over() {
    W.on = false;
    delete document.body.dataset.first;
    try { localStorage.setItem(W.KEY, '1'); } catch { /* private mode */ }
  }
  /** Out, to the wall with its question. `keyboard`: the focus goes there as well. */
  function leave(keyboard) {
    if (!W.on) return;
    over();
    WandHome.act('start');                     // the room closes, nothing lies over the wall
    WandBoden.update();
    const to = keyboard && document.querySelector('#blatt-stapel .bo-start');
    if (to) to.focus({ preventScroll: true });
  }
  W.close = function (keyboard) { if (!W.on) return; take(true); leave(keyboard); };

  W.open = function () {
    W.waits = false;
    if (W.on) return;
    if (WandHangMode.on()) return;
    typed = {};
    document.body.dataset.first = '';
    W.on = W.again = true;
    if (!WandBlatt.page('messen', 'Wie gross ist deine Wand?', () => { fill(); queueMicrotask(fill); return html(); })) { over(); return; }
    fill();
  };

  document.addEventListener('input', e => {
    const k = W.on && e.target.closest('#home-first') && KEYS.find(q => e.target.id === `first-${q}`);
    if (!k) return;
    typed[k] = true;
    WandHome.fieldError(e.target, '', '.first-sizes');
    fill();
  });
  document.addEventListener('focusout', e => { if (W.on && e.target.matches?.('#home-first input')) take(); });
  document.addEventListener('focusin', e => { if (W.on && e.target.matches?.('#home-first input')) e.target.select(); });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'home-first') return;
    e.preventDefault();
    const key = !!document.activeElement?.matches('#home-first input, .first-go:focus-visible');
    if (take()) leave(key); else { const i = form().querySelector('[aria-invalid]') || field('width'); i.focus(); i.select(); }
  });
  document.addEventListener('click', e => {
    if (!W.on || !e.target.closest) return;
    if (e.target.closest('#btn-blatt-close')) { e.stopPropagation(); W.close(!e.detail); return; }
    const m = e.target.closest('[data-first-material]');
    if (m) {
      const now = WandStuds.of();
      if (now && now.material === m.dataset.firstMaterial) return;
      state.wall.studs = WandStuds.sanitize({ ...(now || {}), material: m.dataset.firstMaterial });
      saveToHistory(); WandHome.update(); fill();
    } else if (e.target.closest('#first-unit') && take()) {
      handleUnitSystemChange(WandUnits.isImperial() ? 'metric' : 'imperial'); WandUnits.updateAllLabels(); WandHome.update(); fill();
      document.getElementById('first-unit').focus({ preventScroll: true });
    }
  }, true);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !W.on || WandDialogs.top() || document.getElementById('wand-ask') || !document.getElementById('blatt').checkVisibility()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    W.close(true);
  }, true);
  // Any other way out: the bar, the header, the back gesture, the sheet pulled down. What was typed counts; the room closes when nothing else was opened in it.
  document.addEventListener('blatt', () => queueMicrotask(() => {
    if (!W.on || (form() && form().checkVisibility())) return;
    take(true);
    if (WandRoomPage.on && !WandBlatt.level()) leave(); else over();
    WandBoden.update();
  }));

  W.waits = W.due();
  if (W.waits) document.addEventListener('DOMContentLoaded', () => W.open());      // the sheet, the floor and the dialogs come after this file
})();
