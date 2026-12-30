WandI18n.page = function () {
const I = WandI18n, dict = I.lang + '/page', tidy = s => s.replace(/\s+/g, ' ').trim(), missing = [];
const letters = s => /[A-Za-zÄÖÜäöüß]{2}/.test(s);
const say = (german, el) => {
if (I.dress) return I.dress(german);
const at = el.closest('[id]'), v = (at && I.raw(`${german}@${at.id}`, dict)) || I.raw(german, dict);
if (v === undefined) missing.push(german);
return v;
};
for (const el of document.querySelectorAll('title, body, body *')) {
if (el.closest('script, style, noscript')) continue;
for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if (el.hasAttribute(a) && letters(el.getAttribute(a))) { const v = say(tidy(el.getAttribute(a)), el); if (v !== undefined) el.setAttribute(a, v); }
const texts = [...el.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim());
if (!texts.length || !texts.some(n => letters(n.nodeValue))) continue;
if (texts.length === 1) { const v = say(tidy(texts[0].nodeValue), el); if (v !== undefined) texts[0].nodeValue = texts[0].nodeValue.replace(/\S[^]*\S|\S/, () => v); continue; }      // the room around a word stays
const inside = [...el.childNodes].filter(n => n.nodeType === 1);
const v = say(tidy([...el.childNodes].map(n => (n.nodeType === 3 ? n.nodeValue : n.nodeType === 1 ? `{${inside.indexOf(n)}}` : '')).join('')), el);
if (v !== undefined) el.replaceChildren(...v.split(/(\{\d+\})/).filter(Boolean).map(p => (/^\{\d+\}$/.test(p) ? inside[Number(p.slice(1, -1))] : p)));
}
const about = document.querySelector('meta[name="description"]'), v = about && say(tidy(about.content), about);
if (about && v !== undefined) about.content = v;
I.pageMissing = [...new Set(missing)];
if (missing.length) console.warn(`WandI18n: ${I.pageMissing.length} Texte der Seite fehlen auf ${I.lang}`);
I.show();
};
