window.WandProfiles = window.WandProfiles || {};
WandProfiles.DEFAULT = 'all';
WandProfiles.PROFILES = {
all: { label: 'Alles zeigen', hint: 'Alle Bereiche sind sichtbar.', hides: [] },
home: {
label: 'Zuhause',
hint: 'Bilderwand zu Hause: Vorlagen, Möbel, Rahmen-Katalog, 3D, Montage.',
hides: [
['#section-works', 'Werkliste'],
['#fe-work-section', 'Werkdaten'],
['#section-datums', 'Bezugslinien'],
['#settings-advanced', 'Erweitert'],
],
},
gallery: {
label: 'Galerie / Ausstellung',
hint: 'Ausstellung: Werkliste, Mittellinie, Schiene, Montage.',
hides: [
['#btn-ikea-catalog', 'IKEA-Katalog'],
['#btn-furniture-library', 'Möbel-Bibliothek'],
],
},
};
WandProfiles.clean = function (v) {
return typeof v === 'string' && Object.prototype.hasOwnProperty.call(WandProfiles.PROFILES, v) ? v : null;
};
WandProfiles.app = function () {
const v = WandProfiles.clean(document.documentElement.dataset.app);
return v && v !== WandProfiles.DEFAULT ? v : null;
};
WandProfiles.get = function (s) {
const app = WandProfiles.app();
if (app) return app;
s = s || window.state;
return WandProfiles.clean(s && s.projectSettings ? s.projectSettings.profile : null) || WandProfiles.DEFAULT;
};
WandProfiles.allSelectors = function () {
const out = new Set();
for (const p of Object.values(WandProfiles.PROFILES)) for (const h of p.hides) out.add(h[0]);
return [...out];
};
function setProfile(key) {
const k = WandProfiles.clean(key);
if (WandProfiles.app() || !k || k === WandProfiles.get(state)) { updateProfileUI(); return false; }
const next = { ...(state.projectSettings || { unitSystem: 'metric' }) };
if (k === WandProfiles.DEFAULT) delete next.profile; else next.profile = k;
state.projectSettings = next;
saveToHistory();
refreshUI();
return true;
}
function updateProfileUI() {
const key = WandProfiles.get(state);
const prof = WandProfiles.PROFILES[key];
const sel = document.getElementById('profile-select');
if (sel) {
if (!sel.options.length) {
for (const [k, p] of Object.entries(WandProfiles.PROFILES)) {
const o = document.createElement('option');
o.value = k; o.textContent = p.label;
sel.appendChild(o);
}
}
sel.value = key;
}
const hidden = new Set(prof.hides.map(h => h[0]));
for (const s of WandProfiles.allSelectors()) {
for (const el of document.querySelectorAll(s)) el.classList.toggle('profile-hidden', hidden.has(s));
}
if (document.body) document.body.dataset.profile = key;
const hint = document.getElementById('profile-hint');
const fixed = !!WandProfiles.app();
const row = document.getElementById('profile-row');
if (row) row.hidden = fixed;
if (hint) hint.hidden = fixed;
if (hint) {
const names = prof.hides.map(h => h[1]).filter(Boolean);
hint.textContent = prof.hint + (names.length ? ` Ausgeblendet: ${names.join(', ')}. Die Daten bleiben erhalten.` : '');
}
}
