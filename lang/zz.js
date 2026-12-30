{
const MARK = { a: 'å', c: 'ç', e: 'é', i: 'î', n: 'ñ', o: 'ø', u: 'û', y: 'ÿ', A: 'Å', C: 'Ç', E: 'É', I: 'Î', N: 'Ñ', O: 'Ø', U: 'Û' };
WandI18n.dress = t => {
const more = Math.max(2, Math.round(t.replace(/\{\w+\}|<[^>]*>/g, '').length * 0.35)), tail = more > 9 ? '~~~~ '.repeat(Math.round(more / 5)).trim() : '~'.repeat(more);
return `[${t.replace(/\{\w+\}|<[^>]*>|&\w+;|[A-Za-z]/g, m => MARK[m] || m)} ${tail}]`;
};
const ATTR = ['title', 'aria-label', 'aria-description', 'placeholder', 'alt'], ONE = 'button, [role="tab"], [role="button"], [role^="menuitem"], h1, h2, summary';
const names = () => {      // what somebody typed, longest first
const out = [], take = o => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' ? /^(name|label|displayName|fileName|note|notes|title)$/.test(k) && v.trim() : false) out.push(v); else if (k !== 'history' && k !== 'ui') take(v); } };
if (window.state) take({ ...state, history: null });
return [...new Set(out)].sort((a, b) => b.length - a.length);
};
const outside = t => { let deep = 0, s = ''; for (const c of t) { if (c === '[') deep++; else if (c === ']') deep = Math.max(0, deep - 1); else if (!deep) s += c; } return s; };
const german = (t, known) => { let s = outside(t); for (const n of known) s = s.split(n).join(' '); return /[A-Za-zÄÖÜäöü]{2,}/.test(s.replace(/(?<![A-Za-zÄÖÜäöü])(?:cm|mm|in|kg|px|dpi|PDF|CSV|PNG|JPG|Nokkou|IKEA|Zuhause|Galerie|Gratis|DIN|A\d)\b/g, '')); };
const plain = new Map(), tight = new Map();
const where = e => { const p = e.closest('[id]'); return p ? '#' + p.id : e.className || e.tagName; };
const look = () => {
const known = names();
for (const e of document.querySelectorAll('body *')) {
if (e.closest('script, style, noscript')) continue;
const said = ATTR.filter(a => e.hasAttribute(a) && german(e.getAttribute(a), known)).map(a => `${a}: ${e.getAttribute(a)}`);
if ([...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()) && german(e.textContent, known)) said.push(e.textContent.replace(/\s+/g, ' ').trim());
for (const t of said) plain.set(t, where(e));
e.toggleAttribute('data-zz-plain', said.length > 0);
if (!e.matches(ONE)) continue;
let bad = false;
if (e.checkVisibility() && e.textContent.trim()) {
const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), box = e.getBoundingClientRect(), tops = new Set(); let cut = false, n;
while ((n = walk.nextNode())) {
if (!n.nodeValue.trim() || !n.parentElement.checkVisibility()) continue;
const r = document.createRange(), p = n.parentElement; r.selectNodeContents(n);
for (const q of r.getClientRects()) if (q.width > 2 && q.height > 6) { tops.add(Math.round((q.top + q.height / 2) / 9)); if (q.left < box.left - 1 || q.right > box.right + 1) cut = true; }
if (p.scrollWidth > p.clientWidth + 1 && p.clientWidth && getComputedStyle(p).overflowX !== 'visible') cut = true;      // "Kontrollie…"
}
bad = cut || (e.matches('button, [role="tab"]') && tops.size > 1 && e.textContent.trim().length < 48 && !e.querySelector('small, br, p, div'));
}
if (bad) tight.set(e.textContent.replace(/\s+/g, ' ').trim(), where(e));
e.toggleAttribute('data-zz-tight', bad);
}
};
const css = document.createElement('style');
css.textContent = '[data-zz-plain] { background-color: Mark !important; color: MarkText !important } [data-zz-tight] { outline: 3px dashed LinkText !important; outline-offset: -3px }';
document.documentElement.append(css);
let soon = 0;
addEventListener('load', () => { look(); new MutationObserver(() => { clearTimeout(soon); soon = setTimeout(look, 150); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTR, 'class', 'hidden', 'open'] }); });
const list = m => [...m].map(([t, w]) => `${w}\t${t}`).sort();
window.WandZZ = { look, report: () => ({ plain: list(plain), tight: list(tight) }) };
}
