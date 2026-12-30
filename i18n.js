window.WandI18n = (() => {
const BASE = 'de';
const dicts = Object.create(null);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlural = v => !!v && typeof v === 'object';
const root = typeof document !== 'undefined' ? document.documentElement : null, HOME = '@home';
const I = {
lang: BASE,
missing: new Set(),
asked: new Set(),
LANGS: ['de', 'en', 'fr', 'it'],
AREAS: ['hang', 'common', 'plan', 'export', 'room', 'things', 'menu', 'card', 'store', 'find', 'data', 'page'],
voice: root && root.dataset.app === 'home' ? 'home' : 'trade',
};
I.wanted = () => {
const q = typeof location !== 'undefined' ? location.search : '';
if (!/[?&]test=1\b/.test(q)) return BASE;
const l = (/[?&]lang=([a-z]{2})\b/.exec(q) || [])[1];
return l === 'zz' || I.LANGS.includes(l) ? l : BASE;
};
I.add = (lang, dict) => {
if (typeof lang !== 'string' || !lang || !dict || typeof dict !== 'object') throw new Error('WandI18n.add(lang, dict)');
const d = dicts[lang] || (dicts[lang] = Object.create(null));
for (const k of Object.keys(dict)) {
const v = dict[k];
if (typeof v !== 'string' && !(isPlural(v) && typeof v.other === 'string')) throw new Error(`WandI18n.add: ${lang}:${k} is neither a text nor { …, other }`);
d[k] = v;
}
};
const entry = (key, lang) => { const d = dicts[lang]; return !d ? '' : I.voice === 'home' && own(d, key + HOME) ? key + HOME : own(d, key) ? key : ''; };
I.has = (key, lang = I.lang) => !!entry(key, lang);
I.raw = (key, lang = BASE) => (dicts[lang] || {})[key];
I.keys = (lang = BASE) => Object.keys(dicts[lang] || {});
const watched = typeof location !== 'undefined' && /[?&]test=1\b/.test(location.search);
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (all, name) => {
if (vars && vars[name] !== undefined && vars[name] !== null) return String(vars[name]);
if (watched) console.error(`WandI18n: ${all} fehlt in «${text}»`);
return all;
});
const miss = id => { if (!I.missing.has(id) && watched) console.error(`WandI18n: Übersetzung fehlt: ${id}`); I.missing.add(id); };
const said = (v, lang, vars, bare) => {
if (isPlural(v)) {
const n = Number(vars && vars.n);
const form = Number.isFinite(n) ? new Intl.PluralRules(lang).select(n) : 'other';
v = typeof v[form] === 'string' ? v[form] : v.other;
}
return fill(I.dress && !bare ? I.dress(v) : v, vars);      // lang/zz.js dresses every text
};
I.t = (key, vars) => {
let lang = I.lang, k = entry(key, lang);
if (watched) I.asked.add(entry(key, BASE));
if (lang !== BASE && lang !== 'zz') { const g = entry(key, BASE); if (!k || (g && g !== k && g.endsWith(HOME))) miss(`${lang}:${g || key}`); }      // the other voice is still better than another language
if (!k) {
lang = BASE; k = entry(key, BASE);
if (!k) { miss(`${BASE}:${key}`); return key; }
}
return said(dicts[lang][k], lang, vars);
};
I.german = (key, vars) => { const k = entry(key, BASE); return k ? said(dicts[BASE][k], BASE, vars, true) : key; };
const forms = v => (isPlural(v) ? Object.values(v) : v ? [v] : []);
I.finds = (key, text, lang = I.lang) => {
if (!entry(key, lang)) { if (lang !== BASE) return I.finds(key, text, BASE); if (watched) console.error(`WandI18n: finds(${key}): kein solcher Schlüssel`); return null; }
for (const t of [key + HOME, key].flatMap(k => forms((dicts[lang] || {})[k]))) {
const names = [], re = (I.dress ? I.dress(t) : t).split(/(\{\w+\})/).map(p => { const m = /^\{(\w+)\}$/.exec(p); if (m) names.push(m[1]); return m ? '([^]+?)' : p.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'); }).join('');
const hit = new RegExp(/\{\w+\}$/.test(t) ? `${re}$` : re).exec(text);
if (hit) return Object.fromEntries(names.map((n, i) => [n, hit[i + 1]]));
}
return null;
};
I.from = (key, german, vars) => {
if (I.lang === BASE || I.lang === 'zz') return said(german, BASE, vars);
const k = entry(key, I.lang);
if (!k) miss(`${I.lang}:${key}`);
return k ? said(dicts[I.lang][k], I.lang, vars) : said(german, BASE, vars);
};
const spoken = () => (I.lang === 'zz' ? BASE : I.lang);
I.locale = (de = 'de-CH') => {
if (spoken() === BASE) return de;
const like = (navigator.languages || [navigator.language]).find(l => l && l.toLowerCase().startsWith(I.lang + '-'));
return like || { en: 'en-US' }[I.lang] || I.lang;
};
I.list = items => new Intl.ListFormat(spoken(), { style: 'long', type: 'conjunction' }).format(items);
I.date = (d, opts, de) => new Date(d).toLocaleString(I.locale(de), opts);
let mark;      // [language, its decimal sign]
I.figure = text => {
if (spoken() === BASE) return String(text);      // a point (owner, 28.12.2026)
if (!mark || mark[0] !== I.lang) mark = [I.lang, (new Intl.NumberFormat(I.lang).formatToParts(1.5).find(p => p.type === 'decimal') || { value: '.' }).value];
return String(text).replace(/(\d)\.(?=\d)/g, `$1${mark[1]}`);
};
I.table = () => (spoken() === 'en' ? { sep: ',', mark: '.' } : { sep: ';', mark: ',' });
I.placeholders = v => {
const texts = isPlural(v) ? Object.values(v) : [v];
const names = new Set();
for (const s of texts) for (const m of String(s).matchAll(/\{(\w+)\}/g)) names.add(m[1]);
return [...names].sort();
};
I.check = lang => {
const base = dicts[BASE] || {}, d = dicts[lang] || {};
const out = [];
for (const k of Object.keys(base)) {
if (!own(d, k)) { out.push(`${lang}: fehlt ${k}`); continue; }
const a = I.placeholders(base[k]).join(','), b = I.placeholders(d[k]).join(',');
if (a !== b) out.push(`${lang}: ${k} hat {${b}} statt {${a}}`);
}
for (const k of Object.keys(d)) {
if (!own(base, k)) out.push(`${lang}: ${k} gibt es auf Deutsch nicht`);
else if (isPlural(d[k])) {
const forms = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
for (const f of Object.keys(d[k])) if (!forms.includes(f)) out.push(`${lang}: ${k} hat die Form ${f}, die es nicht gibt`);
}
}
return out;
};
I.load = () => {
if (I.lang === BASE) return;
const files = I.lang === 'zz' ? ['lang/page.js', 'lang/zz.js'] : [...I.AREAS.map(a => `lang/${I.lang}/${a}.js`), 'lang/page.js'];
document.write(files.map(f => `<script src="${f}"><\/script>`).join(''));
};
I.lang = I.wanted();
if (root && I.lang !== BASE) {      // German is written in the page: it is not shown before it is translated
if (I.lang !== 'zz') root.lang = I.lang;
const hide = document.createElement('style');
hide.textContent = 'body { visibility: hidden }';
root.append(hide);
I.show = () => hide.remove();
addEventListener('load', I.show);      // whatever goes wrong, the page is not kept back
}
return I;
})();
window.WandT = window.WandI18n.t;
