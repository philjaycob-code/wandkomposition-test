// ============================================================
// WANDKOMPOSITION — Saving by itself while planning (WandAutosave, job 39)
// ============================================================
// Zuhause and Gratis only. Every change (WandProjects.markProjectDirty) waits
// for a second of quiet, at most ten seconds, and is then written; also when
// the page goes to the background. No undo step, no message: "Mehr" says
// "Gespeichert: 14:05", and only a failure is told, once, in a dialog. As long
// as it lasts, the sign "Nicht gespeichert" stands in the header beside the idea
// (on a phone right under the header); a press on it asks again. There is no button "Speichern"
// (owner, 25.12.2026: "Weglassen"); Cmd/Ctrl+S stays (WandAutosave.now).
//
//   - The timer never writes while a finger or the mouse is down, or in the mode
//     "Aufhängen" (it saves each step itself). When the page goes away during a
//     drag, the last finished state is written, without the half drag (QS-1).
//     While pictures are being read in it waits, but ten seconds at most, and
//     not when the page goes to the background: a picture in the pool and not yet in its frame is a whole plan, too.
//   - A project saved or deleted in another window is never overwritten:
//     this window stops and asks (WandProjects.changedElsewhere).
//   - A project of a newer app version is not written by itself either: what
//     this version does not know would be lost (WandProjects._newerId).
//   - A question waits while somebody types in a field (its Enter would answer
//     unread) or has just touched the screen; it takes no tap at first
//     (dialogs.js, calm).
//   - A window that comes back without changes of its own shows the newer state
//     at once, unless something is half typed, on the wall and the idea it had
//     open; when the plan is the same, "Rückgängig" stays too (SF-2). A window
//     that is left writes at once (QT-4). A field left open counts for Cmd/Ctrl+S and on leaving, also
//     a figure that waits for its button (QS-2), as long as it stands on the screen (SV-1).
//   - A project without a name is saved as "Unbenanntes Projekt" from the
//     first change on. A first save is never refused, also in Gratis.
//
// ?test=1 switches it off, ?test=1&autosave=1 on. Loaded before app.js, whose
// first history entry already comes by here: this file needs no other at load.
// ============================================================

window.WandAutosave = window.WandAutosave || {};

WandAutosave.QUIET_MS = 1000;
WandAutosave.MAX_MS = 10000;
WandAutosave._timer = WandAutosave._say = 0;
WandAutosave._since = 0;          // the first change not written yet
WandAutosave._stopped = null;     // why nothing is written: 'newer' | 'gone' | 'version' | 'full' | 'blocked'
WandAutosave._told = null;        // the reason already told; both go as soon as all is saved (updateProjectHeader)
WandAutosave._holds = 0;
WandAutosave._down = new Set();   // pointers pressed
WandAutosave._typed = 0;          // the last key in a field, or when it was entered
WandAutosave._half = null;        // the field typed in and not taken over yet
WandAutosave._look = 0;

const _waTest = new URLSearchParams(location.search);
WandAutosave.on = () => document.documentElement.dataset.app === 'home' && (!_waTest.has('test') || _waTest.get('autosave') === '1');

/** Something changed (or was put back): write it soon. */
WandAutosave.touch = function () {
  if (!WandAutosave.on()) return;
  const now = Date.now();
  WandAutosave._since = WandAutosave._since || now;
  _waIn(Math.max(0, Math.min(WandAutosave.QUIET_MS, WandAutosave._since + WandAutosave.MAX_MS - now)));
};
function _waIn(ms) { clearTimeout(WandAutosave._timer); WandAutosave._timer = setTimeout(_waRun, ms); }

/** Something half done is on the screen: never now. */
const _waDrag = () => WandAutosave._down.size > 0 || !!(state.drag || state.zoneDrag || state._guideDrag);
const _waHeld = () => _waDrag() || WandHangMode.on();

/** While pictures are read in (+1 … -1) the timer waits; not for good: a picture that is never read would end all saving. */
const _waReading = () => WandAutosave._holds > 0 && !document.hidden && Date.now() - WandAutosave._since < WandAutosave.MAX_MS;
WandAutosave.hold = by => { WandAutosave._holds = Math.max(0, WandAutosave._holds + by); };

/** A field is being typed in. Ten seconds without a key: no longer, or somebody who stays in it never learns that nothing is saved. */
const _waTyping = () => !!document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]') && Date.now() - WandAutosave._typed < WandAutosave.MAX_MS;

/** Why the open project must not be written without a question: 'newer' | 'gone' | 'version', or null. */
WandAutosave.why = () => WandProjects.changedElsewhere()
  || (WandAutosave.on() && WandProjects._newerId && WandProjects._newerId === state.project.currentProjectId ? 'version' : null);

function _waRun() {
  if (!WandProjects.hasUnsavedChanges()) { WandAutosave._since = 0; return; }
  if (_waHeld() || _waReading()) { _waIn(300); return; }
  WandAutosave._since = 0;
  _waSave();
}

/**
 * Write now what is not written yet (background, another project, "Aufhängen" opens), also while pictures are read in.
 * @param {'all'|'text'} [field]  the page goes away: what stands in an open field counts, too
 */
WandAutosave.flush = function (field) {
  if (!WandAutosave.on()) return;
  const half = _waDrag();
  if (field && !half) _waTake(field === 'all');
  if (WandProjects.hasUnsavedChanges()) _waSave(false, half);
};

/**
 * Figures that count only with the button beside them. Typed by hand and still on the screen, they are taken over like any other
 * field (WandAutosave.now, leaving). Put away without the button they are gone (WandHome.putAway). What stands in "Dein Raum" is
 * taken over by the room itself: WandRoomPage.settle.
 */
const _WA_FIGURES = '#home-size-all, #ready-width, #hc-drop, #hc-side, #studs-next, #hang-mode [data-hang-field]';
/**
 * ZS-1: "Dein Raum", "Aufhängen" or the print window lies over it. The browser still calls such a field visible; nobody sees it, so it
 * does not count until it is seen again. "Dein Raum" is no dialog: it takes the place of the whole page (`#room-page`).
 */
const _waCovered = i => (!!window.WandRoomPage && WandRoomPage.on && !i.closest('#room-page'))
  || [window.WandDialogs && WandDialogs.top(), document.querySelector('#hang-mode:not([data-gone])')].some(o => o && !o.contains(i) && WandDialogs.isOpen(o));
const _waOpenFigures = () => [...document.querySelectorAll(_WA_FIGURES)].filter(i => i._waTyped && (i.value || i.defaultValue) && i.checkVisibility() && !_waCovered(i));
/** The sheet of a corner that is there shows another angle than the plan has. A new wall ("Anfügen") waits for its button. In "Dein Raum" the corner is a page, and the room takes it over. */
const _waCorner = () => !!window.WandRoomUI && !(window.WandRoomPage && WandRoomPage.on) && WandRoomUI.pending();
const _WA_CODES = '.wc-code input';

/**
 * Take over the field somebody is in, as if it was left (only a changed one tells the app so: the browser sends `change`),
 * and the figures that wait for their button, as if it was pressed.
 * @param {boolean} all  false: only the tab is changed. Then nothing that may be half typed: "38" of "385" (home-ui.js, `away`), "#abc" of "#abcdef"
 * @returns {boolean} false: refused, the field or a message says why
 */
function _waTake(all) {
  const el = document.activeElement;
  if (el && el.matches('input, textarea') && (all || !el.matches(`[type="number"], [inputmode="decimal"], [inputmode="numeric"], [data-figure], ${_WA_CODES}`))) {
    if (el.closest('#inline-edit-overlay')) commitInlineGapEdit(true);
    else {
      const code = el.matches('.wc-code input') && el.value;
      el.blur();
      const back = el.isConnected ? el : el.id && document.getElementById(el.id);
      if (back) back.focus({ preventScroll: true });
      if (!zoneFigureNow()) return false;                                               // zones-ui.js: on a thing's card it counts a moment later
      if (back && back.getAttribute('aria-invalid') === 'true' && !back.matches('[data-hang-field]')) return false;      // in "Aufhängen" the mark stays until the form is sent again
      if (code !== false && !WandColour.parse(code)) return false;                      // colour.js has said so and put the old code back
    }
  }
  if (window.WandRoomPage && !WandRoomPage.settle(all)) return false;
  if (!all) return true;
  for (const form of new Set(_waOpenFigures().map(i => i.closest('form')))) {
    if (!form.isConnected) continue;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));       // not requestSubmit: the page may be on its way out
    if (form.isConnected) return false;                                                 // taken over, each of them goes or is drawn anew
  }
  if (_waCorner()) { WandRoomUI.apply(); return !_waCorner(); }                         // SV-2: refused, the sheet says why
  return true;
}

/** For saving by hand, where the app does not save by itself (WandProjects.saveNow). */
WandAutosave.take = () => _waTake(true);

/** A drag is under way: the project as it was before it, the last step of undo. What is no part of a step stays as it is. */
function _waFinished(project) {
  const step = state.history[state.historyIndex], d = step && JSON.parse(step), s = project.state;
  if (!d || (d.wallId && d.wallId !== state.activeWallId)) return;
  for (const k of ['frames', 'constraints', 'frameTypes', 'guides', 'guideLocks', 'decisions', 'groups']) if (Array.isArray(d[k])) s[k] = d[k];
  for (const f of s.frames) delete f._top;                   // as in sanitizeStateForSave
  s.wall = { ...d.wall, mounting: s.wall.mounting || null };
}

function _waSave(asked, half) {
  const p = state.project;
  // Undone back to the empty wall before anything was saved: that is no project, unless somebody asks for it.
  if (!asked && !p.currentProjectId && state.historyIndex <= 0 && !(state.walls || []).length && !(state.variants || []).length && !(state.imageAssets || []).length) { WandProjects.markProjectClean(); return; }
  const why = WandAutosave.why();
  if (why) { _waFail(why); return; }
  const known = WandProjects._stored;
  let fresh = false;                                         // not stored at all so far
  WandProjects._quiet = true;
  try {
    if (!p.currentProjectId) {
      p.currentProjectId = WandProjects._generateId();
      p.currentProjectName = p.currentProjectName || 'Unbenanntes Projekt';
      p._createdAt = new Date().toISOString();
    }
    const project = WandProjects.serializeCurrentProject();
    if (half) _waFinished(project);
    fresh = WandProjects._storedAt(project.id) === null;
    WandProjects.saveProject(project);
    if (WandProjects.getLastProjectId() !== project.id) WandProjects.setLastProjectId(project.id);
    p.lastSavedAt = project.updatedAt;
    WandProjects.markProjectClean();
    // The page may stay after all: what is on the screen is not what was written, so it is written once more when the hand is off.
    if (half) { const plan = WandProjects._opened; setTimeout(() => { if (WandProjects._opened === plan) WandProjects.markProjectDirty(); }, 0); }
  } catch (e) {
    console.warn('[Speichern] nicht möglich:', e);
    // Written, but no room for its line in the list: nobody would find it again, or could delete it (as in importBackup).
    if (fresh && WandProjects._stored !== known && !WandProjects.getProjectIndex().some(q => q.id === p.currentProjectId)) { localStorage.removeItem(_PK.PREFIX + p.currentProjectId); WandProjects._stored = known; }
    _waFail(e && e.name === 'QuotaExceededError' ? 'full' : 'blocked');
    _waIn(WandAutosave.MAX_MS);                              // room may be made without another change
  } finally { WandProjects._quiet = false; }
}

function _waFail(why) {
  WandAutosave._stopped = why;
  WandProjects.updateProjectHeader();
  _waTell();
}

/** No moment for a question or a new plan on the screen. */
const _waBusy = () => document.hidden || _waHeld() || _waTyping() || !!document.querySelector('#wand-ask, #home-first') || !!(window.WandDialogs && WandDialogs.top()) || !!document.getElementById('ort-alle')?.checkVisibility();

/** Just touched or clicked: the next tap is on its way (QB-1). */
WandAutosave.CALM_MS = 1200;
const _waTouched = () => !!window.WandDialogs && WandDialogs._press.down > 0 && performance.now() - Math.max(WandDialogs._press.down, WandDialogs._press.up) < WandAutosave.CALM_MS;

/** Say it once, when somebody is looking and no other question is open. */
function _waTell() {
  clearTimeout(WandAutosave._say);
  const why = WandAutosave._stopped;
  if (!why || WandAutosave._told === why) return;
  if (_waBusy() || _waTouched()) {
    WandAutosave._say = setTimeout(_waTell, 1000);
    return;
  }
  WandAutosave.ask(why);
}

/** Something is typed and not taken over: not after ten seconds either, it would be gone with the old plan. */
const _waHalf = () => (!!WandAutosave._half && WandAutosave._half === document.activeElement) || _waOpenFigures().length > 0 || _waCorner() || (!!window.WandRoomPage && WandRoomPage.half());

/** The window comes back, has nothing of its own to save, and another one saved the project meanwhile: show that state (QT-4), as soon as nothing is half done here. */
function _waFresh() {
  clearTimeout(WandAutosave._look);
  if (document.hidden || WandProjects.hasUnsavedChanges()) return;
  // Only looked at, or something hung: nothing here changes place, so it needs no quiet moment, and the next change finds no question.
  if (!_waHeld() && WandProjects.changedElsewhere() === 'newer' && WandProjects.sameElsewhere(!_waTyping() && !_waHalf())) return;
  if (_waBusy() || _waTouched() || _waHalf() || WandAutosave._holds || (window.WandTour && WandTour.running())) { WandAutosave._look = setTimeout(_waFresh, 1000); return; }
  if (WandProjects.changedElsewhere() !== 'newer') return;
  if (WandProjects.openProject(state.project.currentProjectId, { stay: true })) WandProjects._showToast('Du siehst jetzt den Stand aus dem anderen Fenster.');
}

/**
 * Cmd/Ctrl+S, "Speichern" in the project list and the sign "Nicht gespeichert": written at once, or the open question is
 * asked again. No name is asked for. False: not saved (yet).
 */
WandAutosave.now = function () {
  if (document.querySelector('#wand-ask, #home-first')) return false;            // that is answered first
  WandAutosave._told = null;
  if (_waHeld()) { _waIn(300); return false; }                                   // something half done: as soon as it ends
  const gap = WandRoomUI.gap();
  if (!_waTake(true)) return false;
  if (WandAutosave.refuse()) return false;
  if (WandProjects.hasUnsavedChanges() || !state.project.currentProjectId) _waSave(true);
  if (WandProjects.hasUnsavedChanges()) {
    if (!WandAutosave._told && WandAutosave._stopped) WandAutosave.ask(WandAutosave._stopped);      // asked for: an answer now, also from within a field or the open list
    return false;
  }
  WandProjects._showToast(WandRoomUI.savedText(gap));
  return true;
};

/** The sign "Nicht gespeichert" is there exactly while saving does not work (updateProjectHeader); said once to a screen reader. */
WandAutosave.sign = function (failed) {
  const b = document.getElementById('save-state');
  if (!b || b.hidden === !failed) return;
  const had = document.activeElement === b;
  b.hidden = !failed;
  document.getElementById('save-state-say').textContent = failed ? 'Deine letzten Änderungen sind nicht gespeichert.' : '';
  if (had) document.getElementById(document.getElementById('btn-ort') ? 'btn-ort' : 'btn-header-more').focus({ preventScroll: true });
  WandProjects.updateStorageInfo();                                              // the open list says "Voll" exactly as long
  if (window.WandHome && WandHome.fitSign) WandHome.fitSign();                     // beside the idea, or under the header where that is too narrow
  if (window.WandFull) WandFull.task();                                          // the small bar and a message keep clear of it
  if (document.querySelector('.wand-pool-toast.show')) WandImagePool._toastPlace();
};

/** Saving was asked for in another way: true when that needs an answer first (another window, a newer version), and the question is asked again. */
WandAutosave.refuse = function () {
  const why = WandAutosave.why();
  if (!why) return false;
  WandAutosave._stopped = why;
  WandProjects.updateProjectHeader();
  WandAutosave.ask(why);
  return true;
};

// The file with the pictures, not "Dieses Projekt als Datei" in the list: that one has no photos (QT-1).
const _WA_FILE = { cancel: 'Weiter planen', buttons: [{ id: 'backup', label: 'Mit Bildern sichern', kind: 'primary' }] };
const _WA_ASK = {
  // Gratis has one project, so there is no copy: one of the two states stays. Both answers lose something, so both are red.
  newer: () => (WandPlan.isFree() ? {
    title: 'In einem anderen Fenster gespeichert',
    text: 'Dieses Projekt wurde inzwischen in einem anderen Fenster geändert. Damit dort nichts verloren geht, speichert dieses Fenster nicht mehr.\n\n„Neueren Stand öffnen“ verwirft die letzten Änderungen in diesem Fenster. „Diesen Stand behalten“ überschreibt die Änderungen aus dem anderen Fenster.',
    cancel: 'Später', buttons: [{ id: 'open', label: 'Neueren Stand öffnen', kind: 'danger' }, { id: 'keep', label: 'Diesen Stand behalten', kind: 'danger' }],
  } : {
    title: 'In einem anderen Fenster gespeichert',
    text: 'Dieses Projekt wurde inzwischen in einem anderen Fenster geändert. Damit dort nichts verloren geht, speichert dieses Fenster nicht mehr.\n\n„Als Kopie speichern“ behält beides. „Neueren Stand öffnen“ verwirft die letzten Änderungen in diesem Fenster.',
    cancel: 'Später', buttons: [{ id: 'copy', label: 'Als Kopie speichern', kind: 'primary' }, { id: 'open', label: 'Neueren Stand öffnen', kind: 'danger' }],
  }),
  gone: () => ({
    title: 'In einem anderen Fenster gelöscht',
    // The files of the pictures wait as long as this window is open (deleteProject), unless the browser cannot tell that it is.
    text: `Dieses Projekt ist nicht mehr gespeichert, du siehst es nur noch hier. ${WandProjects._blind ? 'Wenn du es wieder speicherst, können eigene Bilder darin fehlen.' : '„Wieder speichern“ holt es mit seinen Bildern zurück.'}`,
    cancel: 'Später', buttons: [{ id: 'keep', label: 'Wieder speichern', kind: 'primary' }],
  }),
  version: () => (WandPlan.isFree() ? {
    title: 'Aus einer neueren Version der App',
    text: 'Dieses Projekt wurde mit einer neueren Version der App gespeichert. Damit nichts davon verloren geht, speichert dieses Fenster nicht von selbst.\n\n„Trotzdem speichern“ entfernt, was diese Version noch nicht kennt.',
    cancel: 'Später', buttons: [{ id: 'keep', label: 'Trotzdem speichern', kind: 'danger' }],
  } : {
    title: 'Aus einer neueren Version der App',
    text: 'Dieses Projekt wurde mit einer neueren Version der App gespeichert. Damit nichts davon verloren geht, speichert dieses Fenster nicht von selbst.\n\n„Als Kopie speichern“ lässt das Projekt, wie es ist. „Trotzdem speichern“ entfernt, was diese Version noch nicht kennt.',
    cancel: 'Später', buttons: [{ id: 'copy', label: 'Als Kopie speichern', kind: 'primary' }, { id: 'keep', label: 'Trotzdem speichern', kind: 'danger' }],
  }),
  // Gratis has only this one project: nothing there to delete.
  full: () => (WandPlan.isFree() ? {
    title: 'Der Speicher ist voll',
    text: 'Deine letzten Änderungen sind noch nicht gespeichert. Sichere dein Projekt mit seinen Bildern als Datei, bevor du das Fenster schliesst.', ..._WA_FILE,
  } : {
    title: 'Der Speicher ist voll',
    text: 'Deine letzten Änderungen sind noch nicht gespeichert. Sichere dein Projekt mit seinen Bildern als Datei. Platz gibt es wieder, wenn du unter „Projekte“ eines löschst, das du nicht mehr brauchst.',
    cancel: _WA_FILE.cancel, buttons: [..._WA_FILE.buttons, { id: 'projects', label: 'Projekte öffnen' }],
  }),
  blocked: () => ({
    title: 'Speichern geht gerade nicht',
    text: 'Der Browser lässt hier nichts speichern. Sichere dein Projekt mit seinen Bildern als Datei, bevor du das Fenster schliesst.', ..._WA_FILE,
  }),
};

WandAutosave.ask = function (why) {
  WandAutosave._told = why;
  const { text, ...opts } = _WA_ASK[why](), p = state.project, id = p.currentProjectId, at = WandProjects._storedAt(id);
  WandDialogs.ask(text, { ...opts, calm: true }, answer => {
    if (answer === 'backup') { WandProjects.exportBackup({ plain: true }); return; }
    if (answer === 'projects') { WandProjects.openProjectManagerModal(); return; }
    if (p.currentProjectId !== id) return;                   // another project was opened meanwhile
    if (answer === 'open') WandProjects.openProject(id, { stay: true });
    else if (answer === 'copy' || answer === 'keep') {
      // Only what was asked is answered: the other reason, if there is one, asks for itself.
      if (answer === 'copy') {
        p.currentProjectId = WandProjects._generateId();
        p.currentProjectName = `${p.currentProjectName || 'Unbenanntes Projekt'} Kopie`;
        p._createdAt = new Date().toISOString();
      } else {
        // This very state may be written over, no later one: saved there once more, also after a full storage here, it is asked again.
        if (why !== 'version') WandProjects._stored = { id, at };
        if (why !== 'newer') WandProjects._newerId = null;
      }
      WandAutosave._told = null;
      _waSave(true);                                         // the quiet way: a full storage is told by the app, not by the browser
      if (!WandProjects.hasUnsavedChanges()) WandProjects._showToast('Projekt gespeichert.');
      else if (WandAutosave._stopped && !WandAutosave._told) WandAutosave.ask(WandAutosave._stopped);      // answered just now: the reason at once
    }
  });
};

(function initAutosave() {
  if (!WandAutosave.on()) return;
  const sign = document.createElement('button'), say = document.createElement('p');
  sign.type = 'button'; sign.id = 'save-state'; sign.hidden = true; sign.textContent = 'Nicht gespeichert';
  sign.setAttribute('aria-description', 'Zeigt, warum, und was du tun kannst');
  sign.addEventListener('click', () => WandAutosave.now());
  say.id = 'save-state-say'; say.className = 'visually-hidden'; say.setAttribute('role', 'status');
  document.querySelector('.header-left').append(sign);          // the last one there, after wall and idea (home-ui.js puts those behind the title); upright this box has no width and the sign hangs under the header
  document.body.append(say);                                // not in the header: while "Dein Raum" is open that one is inert and would say nothing
  const down = WandAutosave._down, up = e => down.delete(e.pointerId);
  const lifted = e => { if (!e.touches.length) down.clear(); };
  addEventListener('pointerdown', e => {
    if (e.isPrimary) down.clear();                          // a first finger: whatever is still noted is long gone
    down.add(e.pointerId);
    // render() replaces the picture under the finger; what then happens to the removed element never comes by the window
    // (touch.js, follow). The same functions every time: an element gets each only once.
    for (const [type, fn] of [['pointerup', up], ['pointercancel', up], ['touchend', lifted], ['touchcancel', lifted]]) e.target.addEventListener(type, fn);
  }, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
  addEventListener('pointermove', e => { if (!e.buttons) up(e); }, true);      // let go outside the window
  // Another window may be next: it shall find what was changed here (QT-4), not only after the second of quiet.
  addEventListener('blur', e => { if (e.target !== window) return; down.clear(); if (!_waHeld() && !_waReading()) WandAutosave.flush(); });
  addEventListener('input', e => { if (e.target.matches && e.target.matches('input, textarea')) { WandAutosave._half = e.target; e.target._waTyped = true; } }, true);
  addEventListener('change', e => { if (e.target === WandAutosave._half) WandAutosave._half = null; }, true);
  for (const type of ['keydown', 'input', 'focusin']) addEventListener(type, () => { WandAutosave._typed = Date.now(); }, true);
  addEventListener('pagehide', () => WandAutosave.flush('all'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) WandAutosave.flush('text'); else { _waTell(); _waFresh(); } });
  // Once more a little later: the other window writes when it is left, and browsers pass that on with a delay.
  addEventListener('focus', e => { if (e.target === window) { _waFresh(); WandAutosave._look = setTimeout(_waFresh, 500); } });
})();
