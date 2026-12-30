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
WandAutosave.touch = function () {
if (!WandAutosave.on()) return;
const now = Date.now();
WandAutosave._since = WandAutosave._since || now;
_waIn(Math.max(0, Math.min(WandAutosave.QUIET_MS, WandAutosave._since + WandAutosave.MAX_MS - now)));
};
function _waIn(ms) { clearTimeout(WandAutosave._timer); WandAutosave._timer = setTimeout(_waRun, ms); }
const _waDrag = () => WandAutosave._down.size > 0 || !!(state.drag || state.zoneDrag || state._guideDrag);
const _waHeld = () => _waDrag() || WandHangMode.on();
const _waReading = () => WandAutosave._holds > 0 && !document.hidden && Date.now() - WandAutosave._since < WandAutosave.MAX_MS;
WandAutosave.hold = by => { WandAutosave._holds = Math.max(0, WandAutosave._holds + by); };
const _waTyping = () => !!document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]') && Date.now() - WandAutosave._typed < WandAutosave.MAX_MS;
WandAutosave.why = () => WandProjects.changedElsewhere()
|| (WandAutosave.on() && WandProjects._newerId && WandProjects._newerId === state.project.currentProjectId ? 'version' : null);
function _waRun() {
if (!WandProjects.hasUnsavedChanges()) { WandAutosave._since = 0; return; }
if (_waHeld() || _waReading()) { _waIn(300); return; }
WandAutosave._since = 0;
_waSave();
}
WandAutosave.flush = function (field) {
if (!WandAutosave.on()) return;
const half = _waDrag();
if (field && !half) _waTake(field === 'all');
if (WandProjects.hasUnsavedChanges()) _waSave(false, half);
};
const _WA_FIGURES = '#home-size-all, #ready-width, #hc-drop, #hc-side, #studs-next, #hang-mode [data-hang-field]';
const _waCovered = i => (!!window.WandRoomPage && WandRoomPage.on && !i.closest('#room-page'))
|| [window.WandDialogs && WandDialogs.top(), document.querySelector('#hang-mode:not([data-gone])')].some(o => o && !o.contains(i) && WandDialogs.isOpen(o));
const _waOpenFigures = () => [...document.querySelectorAll(_WA_FIGURES)].filter(i => i._waTyped && (i.value || i.defaultValue) && i.checkVisibility() && !_waCovered(i));
const _waCorner = () => !!window.WandRoomUI && !(window.WandRoomPage && WandRoomPage.on) && WandRoomUI.pending();
const _WA_CODES = '.wc-code input';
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
WandAutosave.take = () => _waTake(true);
function _waFinished(project) {
const step = state.history[state.historyIndex], d = step && JSON.parse(step), s = project.state;
if (!d || (d.wallId && d.wallId !== state.activeWallId)) return;
for (const k of ['frames', 'constraints', 'frameTypes', 'guides', 'guideLocks', 'decisions', 'groups']) if (Array.isArray(d[k])) s[k] = d[k];
WandThumbs.back(s.frames);
for (const f of s.frames) delete f._top;                   // as in sanitizeStateForSave
s.wall = { ...d.wall, mounting: s.wall.mounting || null };
}
function _waSave(asked, half) {
const p = state.project;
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
if (half) { const plan = WandProjects._opened; setTimeout(() => { if (WandProjects._opened === plan) WandProjects.markProjectDirty(); }, 0); }
} catch (e) {
console.warn('[Speichern] nicht möglich:', e);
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
const _waBusy = () => document.hidden || _waHeld() || _waTyping() || !!document.querySelector('#wand-ask, #home-first') || !!(window.WandDialogs && WandDialogs.top()) || !!document.getElementById('ort-alle')?.checkVisibility();
WandAutosave.CALM_MS = 1200;
const _waTouched = () => !!window.WandDialogs && WandDialogs._press.down > 0 && performance.now() - Math.max(WandDialogs._press.down, WandDialogs._press.up) < WandAutosave.CALM_MS;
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
const _waHalf = () => (!!WandAutosave._half && WandAutosave._half === document.activeElement) || _waOpenFigures().length > 0 || _waCorner() || (!!window.WandRoomPage && WandRoomPage.half());
function _waFresh() {
clearTimeout(WandAutosave._look);
if (document.hidden || WandProjects.hasUnsavedChanges()) return;
if (!_waHeld() && WandProjects.changedElsewhere() === 'newer' && WandProjects.sameElsewhere(!_waTyping() && !_waHalf())) return;
if (_waBusy() || _waTouched() || _waHalf() || WandAutosave._holds || (window.WandTour && WandTour.running())) { WandAutosave._look = setTimeout(_waFresh, 1000); return; }
if (WandProjects.changedElsewhere() !== 'newer') return;
if (WandProjects.openProject(state.project.currentProjectId, { stay: true })) WandProjects._showToast('Du siehst jetzt den Stand aus dem anderen Fenster.');
}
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
WandAutosave.refuse = function () {
const why = WandAutosave.why();
if (!why) return false;
WandAutosave._stopped = why;
WandProjects.updateProjectHeader();
WandAutosave.ask(why);
return true;
};
const _WA_FILE = { cancel: 'Weiter planen', buttons: [{ id: 'backup', label: 'Mit Bildern sichern', kind: 'primary' }] };
const _WA_ASK = {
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
text: `Dieses Projekt ist nicht mehr gespeichert, du siehst es nur noch hier. ${WandProjects._blind ? 'Wenn du es wieder speicherst, können eigene Bilder darin fehlen.' : '„Wieder speichern“ holt es mit seinen Bildern zurück.'}`,
cancel: 'Später', buttons: [{ id: 'keep', label: 'Wieder speichern', kind: 'primary' }],
}),
version: () => (WandPlan.isFree() ? {
title: 'Aus einer neueren Version der App',
text: 'Dieses Projekt wurde mit einer neueren Version der App gespeichert. Damit nichts davon verloren geht, speichert dieses Fenster nicht von selbst.\n\n„Trotzdem speichern“ löscht, was diese Version noch nicht kennt.',
cancel: 'Später', buttons: [{ id: 'keep', label: 'Trotzdem speichern', kind: 'danger' }],
} : {
title: 'Aus einer neueren Version der App',
text: 'Dieses Projekt wurde mit einer neueren Version der App gespeichert. Damit nichts davon verloren geht, speichert dieses Fenster nicht von selbst.\n\n„Als Kopie speichern“ lässt das Projekt, wie es ist. „Trotzdem speichern“ löscht, was diese Version noch nicht kennt.',
cancel: 'Später', buttons: [{ id: 'copy', label: 'Als Kopie speichern', kind: 'primary' }, { id: 'keep', label: 'Trotzdem speichern', kind: 'danger' }],
}),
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
if (answer === 'copy') {
p.currentProjectId = WandProjects._generateId();
p.currentProjectName = `${p.currentProjectName || 'Unbenanntes Projekt'} Kopie`;
p._createdAt = new Date().toISOString();
} else {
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
for (const [type, fn] of [['pointerup', up], ['pointercancel', up], ['touchend', lifted], ['touchcancel', lifted]]) e.target.addEventListener(type, fn);
}, true);
addEventListener('pointerup', up, true);
addEventListener('pointercancel', up, true);
addEventListener('pointermove', e => { if (!e.buttons) up(e); }, true);      // let go outside the window
addEventListener('blur', e => { if (e.target !== window) return; down.clear(); if (!_waHeld() && !_waReading()) WandAutosave.flush(); });
addEventListener('input', e => { if (e.target.matches && e.target.matches('input, textarea')) { WandAutosave._half = e.target; e.target._waTyped = true; } }, true);
addEventListener('change', e => { if (e.target === WandAutosave._half) WandAutosave._half = null; }, true);
for (const type of ['keydown', 'input', 'focusin']) addEventListener(type, () => { WandAutosave._typed = Date.now(); }, true);
addEventListener('pagehide', () => WandAutosave.flush('all'));
document.addEventListener('visibilitychange', () => { if (document.hidden) WandAutosave.flush('text'); else { _waTell(); _waFresh(); } });
addEventListener('focus', e => { if (e.target === window) { _waFresh(); WandAutosave._look = setTimeout(_waFresh, 500); } });
})();
