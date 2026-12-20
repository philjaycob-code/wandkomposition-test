// ============================================================
// WANDKOMPOSITION — Whose planner this is (docs/WHITELABEL_PLAN.md)
// ============================================================
// The ONE place that knows the name, the sign and the colours. Everything
// else asks here: pages through CSS variables, PDFs and drawings through
// WandBrand. A partner's planner differs only by tenant.js (window.WAND_TENANT),
// cleaned below: what is not listed here cannot be changed.
//
//   WandBrand.name / .title      as written small in the header / in titles
//   WandBrand.mark, .markSmall, .appIcon   pictures in brand/
//   WandBrand.colors             ink, shell, blue (the accent), red, yellow
//   WandBrand.catalogs           which of OUR catalogues are offered
//   WandBrand.poweredBy          show "Powered by" (off: owner, 2026-12-20)
//
// Loaded first on every page, also start.html. Nothing here is saved.
// ============================================================

(function () {
  const OURS = {
    id: 'wandkomposition', name: 'wandkomposition', title: 'Wandkomposition',
    mark: 'brand/mark.svg', markSmall: 'brand/mark-small.svg', appIcon: 'brand/app-icon-180.png',
    colors: { ink: '#0c0c0f', shell: '#e7e9ee', blue: '#2b2bff', red: '#ff5a36', yellow: '#ffc93c' },
    catalogs: { ikea: true, motifs: true },
    poweredBy: false,
  };
  const t = window.WAND_TENANT && typeof window.WAND_TENANT === 'object' ? window.WAND_TENANT : {};
  const text = (v, max, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);
  const file = (v, fallback) => (typeof v === 'string' && /^brand\/[\w.-]+\.(svg|png)$/.test(v) ? v : fallback);
  const B = window.WandBrand = {
    ours: !window.WAND_TENANT,
    id: /^[a-z0-9-]{1,40}$/.test(t.id || '') ? t.id : OURS.id,
    name: text(t.name, 40, OURS.name), title: text(t.title, 40, text(t.name, 40, OURS.title)),
    mark: file(t.mark, OURS.mark), markSmall: file(t.markSmall, file(t.mark, OURS.markSmall)), appIcon: file(t.appIcon, OURS.appIcon),
    colors: { ...OURS.colors }, catalogs: { ...OURS.catalogs }, poweredBy: t.poweredBy === true,
  };
  for (const k of Object.keys(OURS.colors)) if (t.colors && /^#[0-9a-fA-F]{6}$/.test(t.colors[k] || '')) B.colors[k] = t.colors[k].toLowerCase();
  for (const k of Object.keys(OURS.catalogs)) if (t.catalogs && t.catalogs[k] === false) B.catalogs[k] = false;

  /** Put name, sign and colours into the page. Ours: nothing to do, the files already say it. */
  B.apply = function () {
    const root = document.documentElement;
    if (!B.catalogs.ikea) root.dataset.noIkea = '';
    if (B.ours) return;
    for (const [k, v] of Object.entries(B.colors)) root.style.setProperty(`--${k}`, v);
    root.style.setProperty('--brand-mark', `url("${new URL(B.mark, document.baseURI).href}")`);
    const swap = s => s.replace(/Wandkomposition/g, B.title).replace(/wandkomposition/g, B.name);
    document.title = swap(document.title);
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = words.nextNode(); n; n = words.nextNode()) if (/wandkomposition/i.test(n.nodeValue) && !n.parentNode.closest('script, style')) n.nodeValue = swap(n.nodeValue);
    for (const el of document.querySelectorAll('[content*="andkomposition"], [title*="andkomposition"], [aria-label*="andkomposition"]')) for (const a of ['content', 'title', 'aria-label']) if (el.hasAttribute(a)) el.setAttribute(a, swap(el.getAttribute(a)));
    document.querySelector('link[rel="icon"]')?.setAttribute('href', B.markSmall);
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', B.appIcon);
    for (const img of document.querySelectorAll('img[src="brand/mark.svg"]')) img.src = B.mark;
  };
  B.apply();
})();
