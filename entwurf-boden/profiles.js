// ============================================================
// WANDKOMPOSITION — Profiles (who the project is for)
// ============================================================
// The app serves two kinds of users: someone planning a picture wall at
// home, and a gallery hanging an exhibition. Mounting (drill table, cord
// list, mounting sheet) belongs to BOTH and is never hidden.
// A profile is ONE optional project setting:
//
//   state.projectSettings.profile   ('home' | 'gallery';
//                                    absent = 'all', everything visible)
//
// A profile only HIDES parts of the interface (class `profile-hidden`).
// It never changes or deletes data, never changes checks or exports, and
// can be switched at any time. WandProfiles.PROFILES is the single list
// of what each profile hides. The two app pages (zuhause.html,
// galerie.html) fix the profile for the whole page — see WandProfiles.app. Different axis from user-mode.js
// (Simple / Pro, per browser, still unwired).
// ============================================================

window.WandProfiles = window.WandProfiles || {};

WandProfiles.DEFAULT = 'all';

/** hides: [CSS selector, German name shown in the hint]. Name null = part of the entry before it. */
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

/** A known profile key, or null. */
WandProfiles.clean = function (v) {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(WandProfiles.PROFILES, v) ? v : null;
};

/**
 * The app this page is, or null. zuhause.html and galerie.html (generated
 * from index.html by tools/build_apps.py) carry <html data-app="…">; the
 * app then IS the profile and the project's own setting is not used (it is
 * kept in the file untouched). index.html has no data-app: all profiles.
 */
WandProfiles.app = function () {
  const v = WandProfiles.clean(document.documentElement.dataset.app);
  return v && v !== WandProfiles.DEFAULT ? v : null;
};

/** The profile in effect: the app's, else the project's (cleaned on read; unknown or absent = 'all'). */
WandProfiles.get = function (s) {
  const app = WandProfiles.app();
  if (app) return app;
  s = s || window.state;
  return WandProfiles.clean(s && s.projectSettings ? s.projectSettings.profile : null) || WandProfiles.DEFAULT;
};

/** Every selector any profile can hide. */
WandProfiles.allSelectors = function () {
  const out = new Set();
  for (const p of Object.values(WandProfiles.PROFILES)) for (const h of p.hides) out.add(h[0]);
  return [...out];
};

// ------------------------------------------------------------
// Action (one undo step) and UI
// ------------------------------------------------------------

/** Switch the project's profile. Data stays untouched. */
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

/** Fill the select, hide what the profile hides, say what is hidden. */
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
