// ============================================================
// WANDKOMPOSITION — Header that comes along (start.html, partner.html)
// ============================================================
// Works without this file: the header stays in place (CSS), the menu opens (popover).
// This file adds: the header takes the colour of what lies under it, its button steps
// back while the same button is on the screen, the menu closes after a choice.
// ============================================================
(function () {
  const bar = document.querySelector('.bar');
  if (!bar) return;
  const go = bar.querySelector('.btn'), menu = bar.querySelector('[popover]'), tint = document.querySelector('meta[name="theme-color"]');
  const dark = [...document.querySelectorAll('.dark-head, .partner-hero, .end')];
  const same = [...document.querySelectorAll('main a.btn')].filter(a => a.href === go.href);

  const word = bar.querySelector('.word');                              // ours only: a partner's name is text (brand.js) and takes the ink by itself
  if (word) { const ink = word.cloneNode(); ink.src = 'brand/word.svg'; ink.alt = ''; ink.classList.add('ink'); word.after(ink); }

  let was = '', due = 0;
  function look() {
    due = 0;
    const edge = bar.getBoundingClientRect().bottom;
    const onDark = edge <= 0 || dark.some(e => { const r = e.getBoundingClientRect(); return r.top <= edge + 0.5 && r.bottom > edge + 0.5; });
    const twice = same.some(a => { const r = a.getBoundingClientRect(); return r.height > 0 && r.bottom > edge && r.top < innerHeight; });      // any part of it on the screen
    const now = `${onDark}${twice}`;
    if (now === was) return;
    was = now;
    bar.classList.toggle('on-light', !onDark);
    bar.classList.toggle('twice', twice);
    tint?.setAttribute('content', getComputedStyle(bar).getPropertyValue(onDark ? '--blue' : '--bar-light').trim());      // the strip above the page on a phone
  }
  const soon = () => { due ||= requestAnimationFrame(look); };
  look();
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('ready')));                          // the first look stands at once, later ones glide
  for (const type of ['scroll', 'resize', 'load']) addEventListener(type, soon, { passive: true });

  if (!menu?.hidePopover) return;
  const close = () => { if (menu.matches(':popover-open')) menu.hidePopover(); };
  menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('a')) close(); });      // a link, or the dimmed page
  bar.addEventListener('focusout', e => { if (e.relatedTarget && !bar.contains(e.relatedTarget)) close(); });      // Tab past the last link: never behind the open menu
  matchMedia('(min-width: 681px)').addEventListener('change', close);
})();
