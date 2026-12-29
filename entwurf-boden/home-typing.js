// ============================================================
// NOKKOU — typing a figure upright (job 107; Zuhause and Gratis)
// ============================================================
// While the keyboard of a phone is open, the sheet somebody types in stands on it and is only as high as its head and the row of the
// field. The wall stays where it is and is seen. The keyboard is told from `visualViewport`: it gets lower, the page does not. Without
// it, on its side, in a column and with a real keyboard nothing changes.
//   WandTyping.on       the sheet that is low now, null for none
//   WandTyping.place()  anew: the row has become higher (a message under the field)
// ============================================================

window.WandTyping = window.WandTyping || { on: null, place() {} };

(function () {
  const T = WandTyping, view = window.visualViewport;
  if (!view || !window.WandHome || !WandHome.on()) return;
  T.LEAST = 120;                 // less than this is a bar of the browser, no keyboard
  const SHEETS = '#blatt, #room-page, #home-sheet, .app-body > .panel-right', FIELDS = 'input:not([type="range"], [type="checkbox"], [type="radio"], [type="file"], [type="color"], [type="search"]), textarea';      // a search needs what it finds in sight: its sheet is pulled up instead
  const HEADS = ':scope :is(.bl-top, .rp-top, .rp-h, .home-sheet-head, .hc-title, .hc-subs, .home-back, .iez-title, .inspector-header, .mn-tabs)';
  let timer = 0;

  const keyboard = () => (Math.abs(view.scale - 1) > 0.02 ? 0 : innerHeight - view.height);      // pinched larger: the same figures say something else
  const field = () => { const a = document.activeElement; return a && a.matches(FIELDS) && !WandFull.wide() && !WandFull.sideways() ? a : null; };

  function off() {
    const s = T.on;
    if (!s) return;
    T.on = null;
    delete s.dataset.typing; delete document.body.dataset.typing;
    for (const p of ['--typing-low', '--typing-high']) s.style.removeProperty(p);
  }

  T.place = function () {
    const i = field(), s = i && i.closest(SHEETS), kb = keyboard();
    if (!s || kb < T.LEAST) { off(); return; }
    if (T.on !== s) { off(); T.on = s; s.dataset.typing = ''; document.body.dataset.typing = ''; }
    s.style.setProperty('--typing-low', `${Math.max(0, Math.round(innerHeight - view.offsetTop - view.height))}px`);
    s.style.setProperty('--typing-high', '224px');
    document.documentElement.style.setProperty('--typing-low', s.style.getPropertyValue('--typing-low'));      // the head of the page stands beside it (#blatt-kopf)
    if (view.offsetTop > 0 && scrollY > 0) scrollTo(0, 0);
    // The head: what stands at the top of the sheet, one below the other.
    const top = s.getBoundingClientRect().top;
    let end = top + s.clientTop;                                             // the head of today's pages lies over that border (home-menue.js)
    const heads = [...s.querySelectorAll(HEADS)];
    for (const h of heads) { const r = h.getBoundingClientRect(); if (h.checkVisibility() && r.height && r.top <= end + (end - top <= s.clientTop ? 40 : 6) && r.bottom > end) end = r.bottom; }      // above the first there may be the handle
    // The row: the field with its label and its neighbours, and the message under it.
    let row = i;
    for (let p = i.parentElement; p && p !== s && p.getBoundingClientRect().height <= 88 && !/auto|scroll/.test(getComputedStyle(p).overflowY); p = p.parentElement) row = p;
    const r = row.getBoundingClientRect(), m = [...s.querySelectorAll('.field-error')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()).find(q => q.top >= r.top && q.top < r.bottom + 16);
    if (heads.some(h => h.contains(i))) { s.style.setProperty('--typing-high', `${Math.ceil(end - top)}px`); document.documentElement.style.setProperty('--typing-high', s.style.getPropertyValue('--typing-high')); return; }      // the name in the head
    const low = Math.max(r.bottom, m ? m.bottom : 0);
    s.style.setProperty('--typing-high', `${Math.min(224, Math.ceil(end - top + low - r.top + 14))}px`);
    let list = row.parentElement;
    while (list && list !== s && !/auto|scroll/.test(getComputedStyle(list).overflowY)) list = list.parentElement;
    document.documentElement.style.setProperty('--typing-high', s.style.getPropertyValue('--typing-high'));
    if (list) list.scrollTop += row.getBoundingClientRect().top - s.getBoundingClientRect().top - (end - top) - 2;      // the sheet stands lower now than when it was measured
  };

  const soon = () => { clearTimeout(timer); requestAnimationFrame(T.place); };
  view.addEventListener('resize', soon);
  view.addEventListener('scroll', () => { if (T.on) soon(); });
  document.addEventListener('focusin', () => { if (T.on || keyboard() >= T.LEAST) soon(); });
  document.addEventListener('focusout', () => { if (T.on) { clearTimeout(timer); timer = setTimeout(T.place, 250); } });      // not at once: the button under the finger would move away
})();
