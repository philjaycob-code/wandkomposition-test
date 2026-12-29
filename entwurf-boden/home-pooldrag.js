// ============================================================
// WANDKOMPOSITION — a picture of "Deine Bilder" dragged by finger (job 9)
// ============================================================
// The pool's own drag is the browser's drag and drop, which a finger on a phone does not
// start. Here a finger takes a picture when it moves sideways (towards the wall, on a phone
// on its side the pictures stand beside it) or after a short hold; moving up or down
// first scrolls the list as before. A copy of the picture follows the finger, the frame
// under it lights up; let go on a frame: the picture goes in (one undo step, the message
// offers "Rückgängig"); on the bare wall: it hangs there; anywhere else: nothing happens.
// Zuhause and Gratis, touch only. A tap stays a tap (job 4).
// `bind`: the same for the pictures on the floor (home-boden.js), whose row scrolls sideways: there a move up takes the picture.
// ============================================================

window.WandPoolDrag = window.WandPoolDrag || {};
WandPoolDrag.MOVE_PX = 12;        // sideways this far before the list could scroll: the finger takes the picture
WandPoolDrag.HOLD_MS = 350;       // or held this long without moving

(function initPoolDrag() {
  const pool = document.getElementById('image-strip');
  if (!pool || !(window.WandHome && WandHome.on())) return;
  let press = null, drag = null, held = null, from = pool;      // from: where the picture was taken

  const frameAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el && el.closest && el.closest('#wall-svg [data-frame-id]');
  };
  const onWall = (x, y) => { const el = document.elementFromPoint(x, y); return !!(el && el.closest && el.closest('#wall-svg')); };
  // The frame under the finger is lit; the plan is drawn anew now and then, so renderFrame asks for it too.
  const hover = g => {
    WandPoolDrag.over = g ? g.dataset.frameId : null;
    for (const el of document.querySelectorAll('.frame-drop-hover')) if (el !== g) el.classList.remove('frame-drop-hover');
    if (g) g.classList.add('frame-drop-hover');
  };

  function begin(p) {
    const card = p.card, img = card.querySelector('img');
    const ghost = document.createElement(img ? 'img' : 'div');
    ghost.className = 'pool-drag-ghost'; ghost.setAttribute('aria-hidden', 'true');
    if (img) { ghost.src = img.currentSrc || img.src; ghost.alt = ''; }
    document.body.append(ghost);
    drag = { id: card.dataset.assetId, ghost };
    document.body.classList.add('wand-asset-dragging');
    if (window.WandFeel) WandFeel.tick();
    move(p.x, p.y);
  }
  function move(x, y) {
    if (!drag) return;
    drag.ghost.style.transform = `translate(${Math.round(x - 36)}px, ${Math.round(y - 60)}px)`;      // above the finger, not under it
    hover(frameAt(x, y));
  }
  function end(x, y, cancel) {
    clearTimeout(press && press.timer);
    press = null;
    if (!drag) return;
    const d = drag; drag = null;
    d.ghost.remove(); hover(null);
    document.body.classList.remove('wand-asset-dragging');
    const src = from; src._wandSwallowClick = true; setTimeout(() => { src._wandSwallowClick = false; }, 0);
    if (cancel) return;
    const g = frameAt(x, y);
    if (g) {
      const f = getFrame(g.dataset.frameId);
      if (f && WandImagePool.applyAssetToFrame(d.id, f.id)) {
        if (WandHome._sheet === 'pictures') WandHome.tool(null);
        selectFrame(f.id); refreshUI();
        WandImagePool.showUndoToast(`Das Bild ist jetzt in ${WandChecks.called(f)}.`, () => undo(), 6000);
      }
    } else if (onWall(x, y) && window.WandHang) {
      const r = document.getElementById('wall-svg').getBoundingClientRect();
      WandHang.one(d.id, { at: toWall(x - r.left, y - r.top) });
    }
  }

  /** `sel`: what can be taken there; `across`: does the row scroll sideways now? */
  WandPoolDrag.bind = (root, sel, across = () => false) => {
  root.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || drag) return;
    const card = e.target.closest(sel);
    if (!card || e.target.closest('.image-asset-star, .image-asset-hang, button:not(.bo-pic)')) return;
    from = root;
    press = { card, across: across(), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId };
    card.draggable = false; held = card;                       // the browser's own drag would take the long press
    press.timer = setTimeout(() => { if (press && !drag) begin(press); }, WandPoolDrag.HOLD_MS);
  });
  // A drag that ended is no tap on the card (image-strip-click.js would choose or fill it).
  root.addEventListener('click', e => { if (root._wandSwallowClick) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  };
  WandPoolDrag.bind(pool, '.image-asset-card');
  addEventListener('pointermove', e => {
    if (!press || e.pointerId !== press.id) return;
    press.x = e.clientX; press.y = e.clientY;
    if (drag) { e.preventDefault(); move(e.clientX, e.clientY); return; }
    let dx = Math.abs(e.clientX - press.x0), dy = Math.abs(e.clientY - press.y0);
    if (press.across) [dx, dy] = [dy, dx];
    if (dy > WandPoolDrag.MOVE_PX && dy > dx) { clearTimeout(press.timer); press = null; return; }      // the list scrolls
    if (dx > WandPoolDrag.MOVE_PX && dx > dy) { clearTimeout(press.timer); begin(press); }
  }, { passive: false });
  // 8a: once the finger has the picture (after the hold), it may go any way. The card lets the browser pan up
  // and down (touch-action: pan-y), which would take a move up and cancel the drag; a stopped touchmove keeps it.
  addEventListener('touchmove', e => { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (held && e.pointerType === 'touch') { held.draggable = true; held = null; } });      // the card stays the same element: a mouse can drag it again
  addEventListener('pointerup', e => { if (press && e.pointerId === press.id) end(e.clientX, e.clientY, false); });
  addEventListener('pointercancel', e => { if (press && e.pointerId === press.id) end(e.clientX, e.clientY, true); });
})();
