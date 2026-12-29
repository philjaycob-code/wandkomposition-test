// ============================================================
// NOKKOU — "Ausschnitt" (job 107; Zuhause and Gratis)
// ============================================================
// Moves and enlarges a photo inside its frame. A page of the one sheet (home-blatt.js), from "Tauschen" and from "Finden".
// What is drawn everywhere is crop.js; here only f.crop is written. The picture itself never changes its size or its place.
// Three ways to the same thing: pull the photo in the preview (two fingers enlarge), the slider with − and +, four arrows.
// One pull, one press, one stroke of the slider: one undo step. "Mitte" takes it all back.
//   WandCrop.open()   the page for the chosen picture; false: no picture with a photo is chosen
//   WandCrop.sync()   the page shows what is so now (WandCard.update: also after undo)
//   WandCrop.set(f, change)   { x?, y?, zoom? } within the edges of the photo; no undo step
// ============================================================

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const C = WandCrop, STEP = 0.06, GROW = 1.15, ic = (n, s = 20) => WandIcons.svg(n, s);

  /** The opening the photo lies in, as the wall draws it: without moulding and passepartout. */
  C.opening = function (f) {
    const round = f.shape === 'circle' || f.shape === 'oval', l = f.look && !round ? WandCard.look(f) : null, i = l ? l.bar + l.mat : 0;
    return { width: Math.max(0.1, f.width - 2 * i), height: Math.max(0.1, f.height - 2 * i), round };
  };

  let ratio = 0, of = '';                                                      // of the photo that is shown, read from the photo itself
  const now = f => C.clean(f.crop) || { x: 0.5, y: 0.5, zoom: 1, ratio };
  C.set = function (f, change) {
    const c = { ...now(f), ...change, ratio }, o = C.opening(f), r = n => Math.round(n * 1e4) / 1e4;
    c.zoom = Math.round(Math.max(1, Math.min(C.MOST, c.zoom)) * 100) / 100;
    const s = C.seen(c, o.width, o.height);
    c.x = r(s.x + s.width / 2); c.y = r(s.y + s.height / 2);
    if (c.zoom === 1 && Math.abs(c.x - 0.5) < 2e-4 && Math.abs(c.y - 0.5) < 2e-4) delete f.crop; else f.crop = { x: c.x, y: c.y, zoom: c.zoom, ratio: Math.round(ratio * 1e5) / 1e5 };
  };

  // ---- The page -------------------------------------------------
  const arrow = (to, word) => `<button type="button" class="cr-key is-${to}" data-crop="${to}" aria-label="Bild nach ${word} schieben" title="Nach ${word}">${ic('down')}</button>`;
  const page = document.createElement('div');
  page.className = 'cr'; page.id = 'blatt-ausschnitt';
  page.innerHTML = `<div class="cr-stage"><div class="cr-view"><img alt="" draggable="false"></div></div>
    <div class="cr-tools"><div class="cr-row"><button type="button" class="cr-key" data-crop="less" aria-label="Kleiner" title="Kleiner">${ic('minus')}</button><input type="range" id="cr-zoom" min="100" max="${C.MOST * 100}" step="1" aria-label="Grösse des Bildes im Ausschnitt"><button type="button" class="cr-key" data-crop="more" aria-label="Grösser" title="Grösser">${ic('plus')}</button></div>
      <div class="cr-row" role="group" aria-label="Verschieben">${arrow('left', 'links')}${arrow('right', 'rechts')}${arrow('up', 'oben')}${arrow('down', 'unten')}</div>
      <button type="button" class="cr-key cr-mid" data-crop="mid">Mitte</button></div>`;
  const stage = page.querySelector('.cr-stage'), view = page.querySelector('.cr-view'), img = view.querySelector('img'), slider = page.querySelector('#cr-zoom');
  const key = k => page.querySelector(`[data-crop="${k}"]`), off = (k, v) => { const b = key(k); if (b.getAttribute('aria-disabled') !== String(v)) b.setAttribute('aria-disabled', String(v)); };      // stays in the row of the keys, so the focus is not lost at the end

  img.addEventListener('load', () => { ratio = img.naturalWidth / img.naturalHeight || 0; draw(); });

  /** Preview, slider and keys as the picture is now. */
  function draw() {
    const f = WandCard.frame();
    if (!f || !page.isConnected) return;
    const o = C.opening(f), w = stage.clientWidth, h = stage.clientHeight, k = Math.min(w / o.width, h / o.height), ready = ratio > 0 && of === img.getAttribute('src');
    if (!w || !h) return;
    Object.assign(view.style, { width: `${o.width * k}px`, height: `${o.height * k}px` });
    view.classList.toggle('is-round', o.round);
    img.style.visibility = ready ? '' : 'hidden';
    if (!ready) return;
    const c = now(f), s = C.seen(c, o.width, o.height), box = C.box(c, 0, 0, o.width * k, o.height * k);
    Object.assign(img.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
    if (Math.round(c.zoom * 100) !== Number(slider.value)) slider.value = Math.round(c.zoom * 100);
    slider.setAttribute('aria-valuetext', `${Math.round(c.zoom * 100)} Prozent`);
    const e = 1e-3;
    off('right', s.x < e); off('left', s.x + s.width > 1 - e); off('down', s.y < e); off('up', s.y + s.height > 1 - e);
    off('less', c.zoom <= 1); off('more', c.zoom >= C.MOST); off('mid', !f.crop);
    view.classList.toggle('is-still', s.width > 1 - e && s.height > 1 - e);
  }
  new ResizeObserver(draw).observe(stage);

  /** The picture whose page is open, or null: a step back stays with it (app.js restoreSnapshot). */
  C.openFor = () => (page.isConnected && page.parentElement.checkVisibility() && WandCard.frame() ? WandCard.frame().id : null);

  C.sync = function () {
    if (!page.isConnected || !page.parentElement.checkVisibility()) return;
    const f = WandCard.frame();
    if (!f) return;                                                             // the sheet itself leaves then (home-blatt.js)
    if (!frameHasImage(f)) { WandBlatt.back(); return; }                        // undone: there is no photo any more
    const url = getFrameImageUrl(f);
    if (url && url !== of) { of = url; ratio = 0; img.src = url; }
    draw();
  };

  C.open = function () {
    const f = WandCard.frame();
    if (!f || !frameHasImage(f) || !WandBlatt.page('bild', 'Ausschnitt', page)) return false;
    C.sync();
    return true;
  };

  // ---- One step ---------------------------------------------------
  let was = null, frame = 0;                                                    // { f, crop }: how it was before this gesture
  const begin = f => { if (!was) was = { f, crop: f.crop }; };
  const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
  /** The wall follows while the hand is on it, once per picture of the screen. */
  const live = () => { draw(); if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(); }); };
  function done(back) {
    const w = was; was = null;
    if (!w) return;
    if (getFrame(w.f.id) !== w.f) return;                                      // undone or gone meanwhile
    if (back) { if (w.crop) w.f.crop = w.crop; else delete w.f.crop; }
    if (!same(w.f.crop, w.crop)) saveToHistory();
    refreshUI(); draw();
  }

  page.addEventListener('click', e => {
    const b = e.target.closest('[data-crop]'), f = WandCard.frame();
    if (!b || !f || !ratio || b.getAttribute('aria-disabled') === 'true') return;
    done();
    begin(f);
    const c = now(f), o = C.opening(f), s = C.seen(c, o.width, o.height), to = b.dataset.crop;
    if (to === 'mid') delete f.crop;
    else C.set(f, { left: { x: c.x + STEP * s.width }, right: { x: c.x - STEP * s.width }, up: { y: c.y + STEP * s.height }, down: { y: c.y - STEP * s.height }, less: { zoom: c.zoom / GROW }, more: { zoom: c.zoom * GROW } }[to]);
    done();
  });

  // The slider: one stroke is one step, also with an arrow key that is held down.
  let held = false;
  slider.addEventListener('input', () => { const f = WandCard.frame(); if (!f || !ratio) return; begin(f); C.set(f, { zoom: slider.value / 100 }); live(); });
  slider.addEventListener('change', () => { if (!held) done(); });
  slider.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); held = false; done(); WandBlatt.back(); } else held = true; });
  for (const t of ['keyup', 'blur']) slider.addEventListener(t, () => { held = false; done(); });

  // The preview: one finger pulls the photo, two enlarge it.
  const fingers = new Map();
  let start = null;
  const middle = () => { const p = [...fingers.values()]; return { x: p.reduce((n, q) => n + q[0], 0) / p.length, y: p.reduce((n, q) => n + q[1], 0) / p.length, wide: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }; };
  const mark = f => { start = fingers.size ? { ...middle(), c: now(f) } : null; };
  view.addEventListener('pointerdown', e => {
    const f = WandCard.frame();
    if (!f || !ratio || e.button || fingers.size > 1) return;
    e.preventDefault(); view.setPointerCapture(e.pointerId);
    if (!fingers.size) done();
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    begin(f); mark(f); view.classList.add('is-held');
  });
  view.addEventListener('pointermove', e => {
    const f = WandCard.frame();
    if (!fingers.has(e.pointerId) || !f || !start) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    const m = middle(), o = C.opening(f), r = view.getBoundingClientRect(), zoom = Math.max(1, Math.min(C.MOST, start.wide && m.wide ? start.c.zoom * m.wide / start.wide : start.c.zoom)), s = C.seen({ ...start.c, zoom }, o.width, o.height);
    C.set(f, { zoom, x: start.c.x - (m.x - start.x) / r.width * s.width, y: start.c.y - (m.y - start.y) / r.height * s.height });
    live();
  });
  const up = back => e => {
    if (!fingers.delete(e.pointerId)) return;
    const f = WandCard.frame();
    if (fingers.size && f) { mark(f); return; }
    fingers.clear(); start = null; view.classList.remove('is-held'); done(back);
  };
  view.addEventListener('pointerup', up(false));
  view.addEventListener('pointercancel', up(true));

  WandBlatt.PAGES['bild/ausschnitt'] = C.open;
})();
