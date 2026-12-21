// Draft: one sheet under the wall. Three heights (Apple's "detents"):
// low = the wall big, mid = as today, high = the sheet big, the wall small.
(function () {
  if (!matchMedia('(max-width: 760px)').matches) return;
  const H = { low: 66, mid: 44, high: 25 };                // wall height in dvh
  const body = document.body, app = document.querySelector('.app-body');
  const head = document.createElement('div');
  head.className = 'sheet-head';
  head.innerHTML = `<button type="button" class="sheet-grab" aria-label="Wand grösser oder kleiner"></button>
    <div class="sheet-seg" role="tablist" aria-label="Unter der Wand">
      <button type="button" role="tab" data-sheet="add">Hinzufügen</button>
      <button type="button" role="tab" data-sheet="ideas">Ideen</button>
      <button type="button" role="tab" data-sheet="pool">Bilder</button></div>`;
  app.insertBefore(head, document.getElementById('home-start'));
  let at = 'mid';
  const setH = (k) => { at = k; body.dataset.detent = k; document.documentElement.style.setProperty('--wall-h', H[k] + 'dvh'); head.querySelector('.sheet-grab').setAttribute('aria-label', k === 'high' ? 'Wand grösser' : 'Wand kleiner'); };
  const show = (k) => {
    body.dataset.sheet = k;
    head.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sheet === k)));
    if (k !== 'add') WandHome.act(k);
    // A short list needs no big sheet: the wall gets its room back.
    requestAnimationFrame(() => { const l = document.getElementById(k === 'add' ? 'home-start' : 'home-ideas'); const need = [...l.children].reduce((m, c) => c.checkVisibility() ? Math.max(m, c.getBoundingClientRect().bottom) : m, 0) - l.getBoundingClientRect().top; if (at === 'high' && need < innerHeight * .4) setH('mid'); });
  };
  head.addEventListener('click', e => {
    const t = e.target.closest('[data-sheet]'); if (t) show(t.dataset.sheet);
  });
  // Drag the head: the wall follows the finger, then it snaps to the nearest height.
  let y0 = null, h0 = 0;
  head.addEventListener('pointerdown', e => { if (e.target.closest('[role=tab]')) return; y0 = e.clientY; h0 = document.querySelector('.canvas-area').getBoundingClientRect().height; body.classList.add('is-dragging'); head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e => { if (y0 == null) return; const h = Math.max(innerHeight * .2, Math.min(innerHeight * .72, h0 + e.clientY - y0)); document.documentElement.style.setProperty('--wall-h', h + 'px'); });
  head.addEventListener('pointerup', e => {
    if (y0 == null) return; body.classList.remove('is-dragging');
    if (Math.abs(e.clientY - y0) < 6) { y0 = null; setH(at === 'high' ? 'mid' : 'high'); return; }      // a tap: big or back
    const dvh = document.querySelector('.canvas-area').getBoundingClientRect().height / innerHeight * 100;
    const k = Object.keys(H).reduce((a, b) => Math.abs(H[b] - dvh) < Math.abs(H[a] - dvh) ? b : a);
    y0 = null; setH(k);
  });
  // Scrolling the list up first makes the sheet big (one gesture, not two
  // scrolling boxes); pulling down at the top gives the wall its room back.
  for (const list of [document.getElementById('home-start'), document.getElementById('home-ideas')]) {
    let ty = null;
    list.addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
    list.addEventListener('touchmove', e => {
      if (ty == null) return; const dy = e.touches[0].clientY - ty;
      if (dy < -24 && at !== 'high' && list.scrollHeight > list.clientHeight) { setH('high'); ty = null; }
      else if (dy > 36 && list.scrollTop <= 0 && at === 'high') { setH('mid'); ty = null; }
    }, { passive: true });
  }
  setH('mid'); show('add');
})();
