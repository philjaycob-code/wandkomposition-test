window.WandInsight = window.WandInsight || {};
WandInsight.MODE = 'ask';                 // 'ask' = off until yes | 'notice' = on, with notice and switch
WandInsight.KEY = 'wandkomposition.insight.consent';        // 'yes' | 'no'
WandInsight.STORE = 'wandkomposition.insight.visits';
WandInsight.KEEP_DAYS = 30;
WandInsight.KEEP_VISITS = 60;
WandInsight.DEAD_MS = 700;
WandInsight.autoAsk = !new URLSearchParams(location.search).has('test');      // the automatic tests are not asked
WandInsight._get = k => { try { return localStorage.getItem(k); } catch { return null; } };
WandInsight._set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
WandInsight.signal = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
WandInsight.consent = () => { const v = WandInsight._get(WandInsight.KEY); return v === 'yes' || v === 'no' ? v : null; };
WandInsight.allowed = () => { const c = WandInsight.consent(); return c ? c === 'yes' : WandInsight.MODE === 'notice' && !WandInsight.signal(); };
const _IN_CONTROL = 'button, a[href], input, select, textarea, summary, label, [role="button"], [role="tab"], [contenteditable="true"]';
const _IN_REPEAT = /^(btn-undo|btn-redo|full-undo|full-redo|full-picture|full-view)$/;        // pressing these quickly is how they are meant
WandInsight.place = function (el) {
const P = window.WandInsightPlaces || {}, ok = n => n && Object.prototype.hasOwnProperty.call(P, n);
if (el.closest && el.closest('#wall-svg')) return el.closest('[data-frame-id]') ? 'plan.picture' : el.closest('[data-zone-id], [data-zone-handle]') ? 'plan.zone' : el.closest('[data-room-wall], [data-room-add], [data-room-seam], [data-room-strip]') ? 'plan.neighbour'
: el.closest('.gap-label-click') ? 'plan.label' : 'plan.wall';
if (el.closest && el.closest('.wall3d-canvas')) return '3d';
for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
const d = e.dataset || {};
if (ok(d.insight)) return d.insight;
if (ok(`home.${d.home}`)) return `home.${d.home}`;
if (e.type === 'radio' && ok(`${e.name}.${e.value}`)) return `${e.name}.${e.value}`;
if (e.tagName === 'LABEL' && e.control && e.control.type === 'radio' && ok(`${e.control.name}.${e.control.value}`)) return `${e.control.name}.${e.control.value}`;
if (ok(e.id)) return e.id;
}
return 'unnamed';
};
let _in = null;                           // listeners and timers of the running visit
const _inPlan = () => JSON.stringify([state.historyIndex, [...(state.selectedFrameIds || [])], state.ui && state.ui.selectedZoneId, state.activeWallId, document.querySelectorAll('.print-overlay[style*="flex"]').length]);
function _inClick(e) {
const el = e.target, now = performance.now(), press = _in.press;
if (!el.closest || el.closest('#insight-ask, #insight-view')) return;
const plan = !!(press && press.plan && el.closest('#svg-wrapper'));
if (plan ? (e.type === 'mouseup') === !!press.touch : e.type === 'mouseup') return;
if (!e.isTrusted && !(plan && press && press.touch && now - press.t < 1200)) return;
if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 && now - press.t < 5000 && (plan || e.detail)) return;      // it was a drag
if (el.matches('input') && el.closest('label') && _in.last && now - _in.last.t < 60) return;                // the browser repeats a label's click on its field
const place = plan ? press.place : WandInsight.place(el), control = plan ? null : el.closest(_IN_CONTROL);
WandEvents.track('click', { place });
const last = _in.last;
const near = last && now - last.t < 1000 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30;
_in.last = { t: now, x: e.clientX, y: e.clientY, n: near ? last.n + 1 : 1 };
if (_in.last.n === 3 && !_IN_REPEAT.test(place) && !(control && control.matches('input[type="number"], [data-step], [data-zoom]'))) WandEvents.track('click.rage', { place });
if (control || (window.getSelection && String(getSelection()))) return;
const before = plan ? press.state : null;
let changed = false;
const eye = plan ? null : new MutationObserver(list => { if (list.some(m => !(m.target.closest && m.target.closest('#insight-ask, #insight-view')))) changed = true; });
if (eye) eye.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
const timer = setTimeout(() => {
if (eye) eye.disconnect();
if (_in && !(plan ? before !== _inPlan() : changed)) WandEvents.track('click.dead', { place });
}, WandInsight.DEAD_MS);
_in.timers.add(timer);
}
function _inError(e) {
const err = e.reason || e.error;
if (!err) return;                                                   // a picture that did not load is no fault of the code
const name = err.name || 'Error', src = `${err.stack || ''} ${e.filename || ''}:${e.lineno || 0}`;
const at = src.match(/([a-z0-9-]+\.js)(?:\?[^:\s)]*)?:(\d+)/);
const known = WandEvents.SCHEMA.error.kind.values.includes(name);
WandEvents.track('error', { kind: known ? name : 'other', where: at ? `${at[1]}:${at[2]}` : null });
}
WandInsight.note = function (what, id) {
if (!_in) return;
const now = performance.now(), since = (list, ms) => { list.push(now); while (list.length && now - list[0] > ms) list.shift(); return list.length; };
if (what === 'undo' && since(_in.undos, 15000) === 4) { WandEvents.track('struggle', { kind: 'undo' }); _in.undos.length = 0; }
if (what === 'moved') {
if (_in.moved.id !== id) _in.moved = { id, list: [] };             // the id is only compared, never recorded
if (since(_in.moved.list, 60000) === 5) { WandEvents.track('struggle', { kind: 'move' }); _in.moved.list.length = 0; }
}
if (what === 'saved') {
const first = (k, yes) => { if (yes && !_in.first.has(k)) { _in.first.add(k); if (_in.ready) WandEvents.track('milestone', { what: k, after: (now - WandEvents.visit.from) / 1000 }); } };
first('first-picture', state.frames.length > 0);
first('first-image', state.frames.some(f => f.imageAssetId || f.imageId));
first('first-joined-wall', !!(window.WandRoom && WandRoom.row(state, state.activeWallId)));
}
};
WandInsight.dialog = function (id, open) {
if (!_in) return;
if (open) { _in.dialogs[id] = { t: performance.now(), used: false }; return; }
const d = _in.dialogs[id];
if (!d) return;
delete _in.dialogs[id];
WandEvents.track('dialog.closed', { dialog: id, used: d.used ? 'yes' : 'no', after: (performance.now() - d.t) / 1000 });
};
function _inDialogUse(e) {
const ov = e.target.closest && e.target.closest('.print-overlay'), d = ov && _in.dialogs[ov.id];
if (!d || d.used) return;
const c = e.target.closest(_IN_CONTROL), reg = WandDialogs.REGISTRY[ov.id];
if (c && c.id !== (reg && reg.close) && (e.type === 'change' ? false : c.matches('.btn-primary, [data-action], [data-home], [data-room-separate], [data-room-equal], a[href]'))) d.used = true;
}
WandInsight.start = function () {
if (_in || !WandInsight.allowed()) return false;
WandEvents.visit = { from: performance.now(), day: new Date().toISOString().slice(0, 10), events: [] };
_in = { last: null, undos: [], moved: { id: null, list: [] }, first: new Set(), dialogs: {}, timers: new Set(), press: null, ready: false };
const off = [], on = (t, type, fn) => { t.addEventListener(type, fn, true); off.push(() => t.removeEventListener(type, fn, true)); };
const press = e => {
const p = e.touches ? e.touches[0] : e;
if (!e.isTrusted || !p || !e.target.closest) return;
const plan = !!e.target.closest('#wall-svg');
_in.press = { t: performance.now(), x: p.clientX, y: p.clientY, touch: !!e.touches, plan, place: plan ? WandInsight.place(e.target) : null, state: plan ? _inPlan() : null };
};
on(document, 'mousedown', press);
on(document, 'touchstart', press);
on(document, 'click', e => { _inClick(e); _inDialogUse(e); });
on(document, 'mouseup', e => { if (!e.button) _inClick(e); });
on(window, 'error', _inError);
on(window, 'unhandledrejection', _inError);
on(window, 'pagehide', WandInsight.save);
on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') WandInsight.save(); });
_in.off = off;
const html = document.documentElement.dataset, coarse = matchMedia('(pointer: coarse)').matches;
WandEvents.track('visit.start', { page: html.plan === 'free' ? 'gratis' : html.app === 'home' ? 'home' : html.app === 'gallery' ? 'galerie' : 'all',
device: innerWidth <= 760 || innerHeight <= 500 ? 'phone' : coarse ? 'tablet' : 'computer', input: coarse ? 'touch' : 'mouse' });
WandInsight.note('saved');                                          // what is there already is no milestone of this visit
_in.ready = true;
return true;
};
WandInsight.stop = function () {
if (!_in) return;
_in.off.forEach(f => f()); _in.timers.forEach(clearTimeout);
_in = null; WandEvents.visit = null;
};
WandInsight.visits = function () {
try {
const list = JSON.parse(WandInsight._get(WandInsight.STORE) || '[]'), from = new Date(Date.now() - WandInsight.KEEP_DAYS * 864e5).toISOString().slice(0, 10);
return (Array.isArray(list) ? list : []).filter(v => v && Array.isArray(v.events) && v.day >= from).slice(-WandInsight.KEEP_VISITS);
} catch { return []; }
};
WandInsight.save = function () {
const v = WandEvents.visit;
if (!v || !v.events.length || WandInsight.consent() !== 'yes') return false;
const walls = window.WandWalls && window.state ? Math.max(1, WandWalls.list(state).length) : 1;
const end = { n: 'visit.end', s: Math.round((performance.now() - v.from) / 1000), ...WandEvents.clean('visit.end', { after: (performance.now() - v.from) / 1000, pictures: state.frames.length, walls }) };
v.slot = v.slot || Math.random();
const all = WandInsight.visits().filter(q => q.slot !== v.slot);
return WandInsight._set(WandInsight.STORE, JSON.stringify([...all, { slot: v.slot, day: v.day, events: [...v.events, end] }].slice(-WandInsight.KEEP_VISITS)));
};
WandInsight.report = function () {
WandInsight.save();
return { kind: 'insight-report', version: 1, visits: WandInsight.visits().map(({ day, events }) => ({ day, events })) };
};
WandInsight.setConsent = function (yes) {
WandInsight._set(WandInsight.KEY, yes ? 'yes' : 'no');
if (yes) WandInsight.start();
else { WandInsight.stop(); WandInsight._set(WandInsight.STORE, null); }
WandInsight.renderSwitch();
};
const _IN_ASK = `<h2>Hilfst du uns, besser zu werden?</h2>
    <p>Dann zählen wir, welche Knöpfe du brauchst und wo etwas klemmt. Nie Bilder, Namen oder Masse. Alles bleibt auf deinem Gerät, bis du uns selbst einen Bericht schickst.</p>
    <div><button type="button" class="btn btn-secondary" data-insight-yes="1">Ja, gern</button><button type="button" class="btn btn-secondary" data-insight-yes="0">Nein</button></div>`;
WandInsight.card = () => WandInsight._open ? `<section id="insight-ask" aria-label="Nutzung messen">${_IN_ASK}</section>` : '';
WandInsight.calm = function () {
const b = document.body.dataset;
if (window.WandSelect && WandSelect.on) return false;
const column = window.WandFull && WandFull.wide() && b.homeSheet === 'pictures';                    // the computer's column at rest: the question stands under the pictures
if (b.homeView === 'picture' || (b.homeSheet && b.homeSheet !== 'none' && !column)) return false;
if (document.getElementById('home-first') || document.getElementById('home-size-all')) return false;      // nor over a question that is open
if (!column && window.WandBlatt && WandBlatt.level && WandBlatt.level()) return false;
return ![...document.querySelectorAll('.print-overlay, [role="dialog"]')].some(e => e.checkVisibility && e.checkVisibility());
};
WandInsight.ask = function (over) {
if (WandInsight.consent() || WandInsight.signal() || document.getElementById('insight-ask')) return false;
if (!over && !WandInsight.calm()) { setTimeout(() => WandInsight.ask(), 3000); return false; }      // later, when nothing is open
if (!over && window.WandHome && WandHome.on()) { WandInsight._open = true; WandHome.update(); return true; }
const el = document.createElement('section');
el.id = 'insight-ask'; el.setAttribute('aria-label', 'Nutzung messen');
el.innerHTML = _IN_ASK;
document.body.append(el);
return true;
};
WandInsight.renderSwitch = function () {
const box = document.getElementById('insight-switch');
if (!box) return;
const n = WandInsight.allowed() ? WandInsight.visits().length : 0;
box.innerHTML = `<label class="toggle-label"><input type="checkbox" id="toggle-insight"${WandInsight.allowed() ? ' checked' : ''}>${WandWords.or(' Mitzählen', ' Nutzung messen')}</label>
    <p class="text-muted">Gezählt werden Knöpfe und Stellen, an denen etwas klemmt. Nie Bilder, Namen oder Masse. Nichts wird gesendet. Nach 30 Tagen wird es gelöscht. Ausschalten löscht alles sofort.</p>
    ${WandInsight.allowed() ? `<div class="insight-acts"><button type="button" class="btn btn-small btn-secondary" id="btn-insight-view">Ansehen</button><button type="button" class="btn btn-small btn-secondary" id="btn-insight-save">Bericht speichern</button></div>` : ''}`;
};
WandInsight.view = function () {
document.getElementById('insight-view')?.remove();
const r = WandInsight.report(), P = window.WandInsightPlaces || {}, el = document.createElement('section');
const word = e => Object.entries(e).filter(([k]) => k !== 'n' && k !== 's').map(([k, v]) => (k === 'place' && P[v] ? `${v} (${P[v]})` : v)).join(', ');
el.id = 'insight-view'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Was gemessen wurde');
el.innerHTML = `<header><h2>Was gemessen wurde</h2><button type="button" class="btn btn-secondary" id="btn-insight-close">Schliessen</button></header>
    <div class="insight-list">${r.visits.slice().reverse().map(v => `<h3>Besuch am ${escHtml(v.day.split('-').reverse().join('.'))}</h3><table>${v.events.map(e => `<tr><td>${e.s} s</td><td>${escHtml(e.n)}</td><td>${escHtml(word(e))}</td></tr>`).join('')}</table>`).join('') || '<p>Noch nichts.</p>'}</div>`;
document.body.append(el);
document.getElementById('btn-insight-close').focus();
};
WandInsight.download = function () {
const url = URL.createObjectURL(new Blob([JSON.stringify(WandInsight.report())], { type: 'application/json' })), a = document.createElement('a');
a.href = url; a.download = `nutzungsbericht-${new Date().toISOString().slice(0, 10)}.json`; a.click();
setTimeout(() => URL.revokeObjectURL(url), 10000);
};
WandInsight.saved = function () {
if (_in) WandInsight.note('saved');
else if (WandInsight.autoAsk && WandInsight.MODE === 'ask' && !WandInsight.consent() && !WandInsight._asked && WandInsight._ready && state.frames.length) { WandInsight._asked = true; setTimeout(() => WandInsight.ask(), 2500); }
};
(function initInsight() {
const home = document.getElementById('section-project-info');
if (home) {
const s = document.createElement('section');
s.className = 'panel-section'; s.innerHTML = '<h2 class="section-title">Nutzung messen</h2><div id="insight-switch"></div>';
home.parentElement.append(s);
s.addEventListener('change', e => { if (e.target.id === 'toggle-insight') WandInsight.setConsent(e.target.checked); });
s.addEventListener('click', e => { if (e.target.id === 'btn-insight-view') WandInsight.view(); if (e.target.id === 'btn-insight-save') WandInsight.download(); });
}
document.addEventListener('click', e => {
const b = e.target.closest('[data-insight-yes]');
if (!b) return;
WandInsight._open = false;
document.getElementById('insight-ask').remove();
WandInsight.setConsent(b.dataset.insightYes === '1');
if (window.WandHome) WandHome.update();
});
document.addEventListener('click', e => { if (e.target.id === 'btn-insight-close') document.getElementById('insight-view').remove(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('insight-view')?.remove(); });
for (const k of ['wandkomposition.localStats', 'wandkomposition.analytics.remoteEnabled', 'wandkomposition.analytics.localEnabled']) WandInsight._set(k, null);
WandInsight.renderSwitch();
addEventListener('load', () => {
WandInsight._ready = true;
WandInsight.start();
const q = new URLSearchParams(location.search);
if (q.get('tester') === '1') WandInsight.ask(true);
if (q.get('insight') === '1' && WandInsight.allowed()) WandInsight.view();
});
})();
