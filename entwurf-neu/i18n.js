window.WandI18n = (() => {
const BASE = 'de';
const dicts = Object.create(null);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlural = v => !!v && typeof v === 'object';
const I = {
lang: BASE,
missing: new Set(),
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
I.has = (key, lang = I.lang) => !!dicts[lang] && own(dicts[lang], key);
I.keys = (lang = BASE) => Object.keys(dicts[lang] || {});
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (all, name) =>
vars && vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : all);
const watched = typeof location !== 'undefined' && /[?&]test=1\b/.test(location.search);
const miss = id => { if (!I.missing.has(id) && watched) console.error(`WandI18n: Übersetzung fehlt: ${id}`); I.missing.add(id); };
I.t = (key, vars) => {
let lang = I.lang;
if (!I.has(key, lang)) {
miss(`${lang}:${key}`);
if (lang === BASE || !I.has(key, BASE)) {
if (lang !== BASE) miss(`${BASE}:${key}`);
return key;
}
lang = BASE;
}
let v = dicts[lang][key];
if (isPlural(v)) {
const n = Number(vars && vars.n);
const form = Number.isFinite(n) ? new Intl.PluralRules(lang).select(n) : 'other';
v = typeof v[form] === 'string' ? v[form] : v.other;
}
return fill(v, vars);
};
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
return I;
})();
