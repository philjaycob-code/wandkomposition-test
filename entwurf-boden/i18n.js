// ============================================================
// WANDKOMPOSITION — Texts in four languages (WandI18n)
// ============================================================
// Our own small module instead of a library (docs/CONSTRAINTS.md, DECISIONS
// 2026-12-21). One file per language registers its texts:
//
//   lang/de.js   WandI18n.add('de', { 'export.title': 'Plan zum Aufhängen' })
//
// A key stands for a WHOLE sentence. Names and numbers go in as placeholders,
// never glued on: 'strip.left': 'Der Strich kommt {cm} cm von links'.
// A value can depend on a count: { one: 'Ein Bild', other: '{n} Bilder' },
// chosen by the browser's own Intl.PluralRules with vars.n (French says "one"
// for 0 and 1, German "other" for 0).
//
//   t(key, vars)  the text in WandI18n.lang; missing there → the German one;
//                 missing in German too → the key itself. Every miss is kept
//                 in WandI18n.missing ('fr:key'), so tests notice it.
//                 t() does NOT escape: callers use escHtml as before.
//   check(lang)   what differs from German: keys missing or extra, other
//                 placeholders, plural forms the language does not have.
//
// WandI18n.lang is always 'de' for now; the choice of language comes later
// (docs plan "Sprachversionen", steps 4 and 6). Runs first, needs nothing.
// ============================================================

window.WandI18n = (() => {
  const BASE = 'de';
  const dicts = Object.create(null);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isPlural = v => !!v && typeof v === 'object';
  const I = {
    lang: BASE,
    missing: new Set(),
  };

  // Registers (or adds to) the texts of one language. Keys are flat: 'export.strip.title'.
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

  // Job 11, the language guard: under ?test=1 every miss is also said as a console error, so the guard of every
  // test (tests/smoke/_guard.js) fails a test that meets a text no dictionary has. Visitors see nothing of it.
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

  // The placeholder names of a value, all plural forms together, sorted.
  I.placeholders = v => {
    const texts = isPlural(v) ? Object.values(v) : [v];
    const names = new Set();
    for (const s of texts) for (const m of String(s).matchAll(/\{(\w+)\}/g)) names.add(m[1]);
    return [...names].sort();
  };

  // What a language file does differently from German; [] when it fits.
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
