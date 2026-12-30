(function () {
const end = document.documentElement.dataset.app === 'gallery' ? '-galerie' : '';
const OURS = {
id: 'nokkou', name: 'Nokkou', title: 'Nokkou',
mark: `brand/mark${end}.svg`, markSmall: `brand/mark-small${end}.svg`, appIcon: `brand/app-icon${end}-180.png`, word: `brand/word${end}.svg`,
colors: { ink: '#0c0c0f', shell: '#e7e9ee', blue: '#2b2bff', red: '#ff5a36', yellow: '#ffc93c' },
catalogs: { ikea: true, motifs: true },
sign: { ground: '#12472f', round: 67, corner: 5, pictures: [[42, 42, 118, 128, '#f3eee1'], [180, 42, 78, 78, '#f25232'], [42, 190, 118, 68, '#f08bb4'], [180, 140, 78, 118, '#f3eee1']] },
poweredBy: false,
contact: '',          // job 15: the address for partners' enquiries on partner.html; empty until the owner sets it
};
const studio = !window.WAND_TENANT && document.documentElement.dataset.app === 'home';
if (studio) OURS.colors.blue = '#12472f';                            // the accent of theme-home.css; the warning colours stay
const t = window.WAND_TENANT && typeof window.WAND_TENANT === 'object' ? window.WAND_TENANT : {};
const text = (v, max, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);
const file = (v, fallback) => (typeof v === 'string' && /^brand\/[\w.-]+\.(svg|png)$/.test(v) ? v : fallback);
const B = window.WandBrand = {
ours: !window.WAND_TENANT,
id: /^[a-z0-9-]{1,40}$/.test(t.id || '') ? t.id : OURS.id,
name: text(t.name, 40, OURS.name), title: text(t.title, 40, text(t.name, 40, OURS.title)),
mark: file(t.mark, OURS.mark), markSmall: file(t.markSmall, file(t.mark, OURS.markSmall)), appIcon: file(t.appIcon, window.WAND_TENANT ? file(t.mark, OURS.appIcon) : OURS.appIcon),      // 13a: a partner without an app icon: its sign
word: window.WAND_TENANT ? '' : OURS.word, sign: window.WAND_TENANT || end ? undefined : OURS.sign,
colors: { ...OURS.colors }, catalogs: { ...OURS.catalogs }, poweredBy: t.poweredBy === true, contact: OURS.contact,
studio: () => studio, pdfFonts: () => (studio ? 'pdf-fonts-home.js' : 'pdf-fonts.js'),
};
for (const k of Object.keys(OURS.colors)) if (t.colors && /^#[0-9a-fA-F]{6}$/.test(t.colors[k] || '')) B.colors[k] = t.colors[k].toLowerCase();
for (const k of Object.keys(OURS.catalogs)) if (t.catalogs && t.catalogs[k] === false) B.catalogs[k] = false;
B.apply = function () {
const root = document.documentElement;
if (!B.catalogs.ikea) root.dataset.noIkea = '';
if (B.ours) return;
root.dataset.partner = '';                                         // the name as text, not our wordmark
delete root.dataset.tone;                                          // a partner's colours are light: no dark tone
for (const [k, v] of Object.entries(B.colors)) root.style.setProperty(`--${k}`, v);
root.style.setProperty('--brand-mark', `url("${new URL(B.mark, document.baseURI).href}")`);
const swap = s => s.replace(/Nokkou/g, () => B.title);
document.title = swap(document.title);
const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for (let n = words.nextNode(); n; n = words.nextNode()) if (n.nodeValue.includes('Nokkou') && !n.parentNode.closest('script, style')) n.nodeValue = swap(n.nodeValue);
for (const el of document.querySelectorAll('[content*="Nokkou"], [title*="Nokkou"], [aria-label*="Nokkou"], [alt*="Nokkou"]')) for (const a of ['content', 'title', 'aria-label', 'alt']) if (el.hasAttribute(a)) el.setAttribute(a, swap(el.getAttribute(a)));
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', B.colors.shell);      // 13: the browser's bar in the partner's colour
document.querySelector('link[rel="icon"]')?.setAttribute('href', B.markSmall);
document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', B.appIcon);
for (const img of document.querySelectorAll('img[src="brand/mark.svg"]')) img.src = B.mark;
for (const img of document.querySelectorAll('img[src^="brand/word"]')) img.replaceWith(B.title);
};
B.apply();
})();
