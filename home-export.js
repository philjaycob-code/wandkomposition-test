window.WandWays = window.WandWays || {};
(function initWays() {
const modal = document.querySelector('.export-modal');
if (!modal || !window.WandHome || !WandHome.on()) return;
const phone = matchMedia('(max-width: 760px)'), esc = s => escHtml(String(s));
const head = modal.querySelector('.print-header h1'), box = document.createElement('div');
box.id = 'export-ways';
modal.querySelector('.print-header').after(box);
const ICON = {
plan: '<rect x="13" y="4" width="22" height="30" rx="1.5"/><path d="M17 15v-5h4v5zM22.500 15v-7h4v7zM28 15v-5h3v5zM17 20h14M17 24h14M17 28h8"/>',
strip: '<rect x="3" y="12" width="42" height="14"/><path stroke-dasharray="2 2" d="M17 12v14M31 12v14"/><path class="hole" d="M10 15.500v7M6.500 19h7M24 15.500v7M20.500 19h7M38 15.500v7M34.500 19h7"/>',
screen: '<rect x="15" y="4" width="18" height="30" rx="3"/><path d="M19 12h1M23 12h6M19 19h1M23 19h6M19 26h1M23 26h6"/>',
};
const icon = n => `<svg class="way-icon" viewBox="0 0 48 38" width="48" height="38" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</g></svg>`;
modal.querySelector('[value="cards"]').closest('.export-workflow-card').querySelector('.ewc-desc').textContent = 'Eine A4-Seite pro Bild: wo es hängt, wo das Loch hinkommt und die Masse gross.';
const models = () => {
const quiet = { onWarn() {}, onError() {} }, m = WandExport._allWalls() ? WandExport.roomWalls(state).walls.map(w => w.model) : [WandExport.createExportModelFromState(state, quiet)];
return m.filter(Boolean);
};
const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;
WandWays.status = function (list) {
const all = list.flatMap(m => m.frames), size = all.filter(f => f.sizeAssumed).length, up = all.filter(f => f.hangs).length;
const hanger = all.filter(f => f.drillPoints.length && f.drillPoints.some(d => d.hardwareStatus !== 'measured')).length;
return { pictures: all.length, up, size, hanger, nails: list.flatMap(m => WandExport.printItems(m)).reduce((k, f) => k + WandExport.knownHoles(f).length, 0) };
};
const SAID = ['size-assumed', 'hardware-not-measured', 'hardware-estimated', 'hardware-edge-only', 'hardware-standing', 'hardware-invalid', 'no-frames', 'room-skipped'];
WandWays.widthOpen = walls => walls.filter(w => !WandReady.widthSure(w.src) && [...w.src.frames, ...WandLedge.list(w.src)].some(i => !WandExport.hangs(i, w.src)));
WandWays.render = function () {
if (modal.dataset.view !== 'ways') return;
const rail = !!(window.WandRail && WandRail.isRail(state)), all = WandExport._allWalls(), list = models(), st = WandWays.status(list), ready = !st.size && !st.hanger;
const check = all ? WandExport.roomPreflight(WandExport.roomWalls(state), m => WandExport._preflightOf(m, 'plan', 'auto', NaN)) : WandExport._preflightOf(list[0] || null, 'plan', 'auto', NaN);
const issues = check.issues.filter(i => !SAID.includes(i.type)), stop = issues.filter(i => i.severity === 'critical'), notes = issues.filter(i => i.severity !== 'critical');
const walls = all ? WandExport.roomWalls(state).walls : null, open_ = s => { const t = WandExport.toDrill(s); return WandSafety.check(s, t.frames, t.ledges).findings; };
for (const q of walls ? walls.map(w => ({ s: w.src, pre: `Wand ${w.letter}, ` })) : [{ s: state, pre: '' }]) for (const f of open_(q.s)) notes.push({ severity: f.level === 'danger' ? 'danger' : 'warning', message: `${q.pre}${f.name}: ${f.text}` });
const text = [...new Set(notes.filter(i => !['drill-point-near-cable', 'drill-point-near-flue'].includes(i.type)).map(i => i.message))];
const open = WandWays.widthOpen(walls || [{ src: state, letter: '' }]);
const empty = !st.pictures, missing = [st.hanger ? n(st.hanger, 'Aufhänger ist nicht gemessen', 'Aufhänger sind nicht gemessen') : '', st.size ? n(st.size, 'Bildgrösse ist nur angenommen', 'Bildgrössen sind nur angenommen') : ''].filter(Boolean).join(', ');
const hung = !st.up ? '' : `<p>${st.up === 1 ? '1 Bild hängt schon und braucht' : `${st.up} Bilder hängen schon und brauchen`} kein Loch mehr.</p>`;
const state_ = empty ? '<p class="ways-title">Noch ist kein Bild an der Wand</p><p>Platzier zuerst ein Bild. Dann bekommst du hier den Plan.</p>'
: stop.length ? `<p class="ways-title">So geht es noch nicht</p>${stop.map(i => `<p>${esc(i.message)}</p>`).join('')}`
: rail ? `<p class="ways-title">${n(st.pictures, 'Bild', 'Bilder')} an der Galerieschiene</p>`
: ready && st.up === st.pictures && !st.nails ? `<p class="ways-title">Alle Bilder hängen schon</p><p>Auf dem Plan ist kein Bohrloch mehr offen.</p>`
: ready && open.length ? `<p class="ways-title">${esc(`Die Breite ${!all ? 'der Wand' : open.length === 1 ? `von Wand ${open[0].letter}` : `der Wände ${open.slice(0, -1).map(w => w.letter).join(', ')} und ${open[open.length - 1].letter}`} ist noch nicht bestätigt`)}</p><p>Miss sie, bevor du bohrst. Alle Löcher sind ab dem Rand der Wand gemessen.</p>${hung}
        <button type="button" class="btn btn-secondary" id="ways-width">Breite bestätigen</button>`
: ready ? `<p class="ways-title">Alles gemessen: ${n(st.pictures, 'Bild', 'Bilder')}, ${n(st.nails, 'Nagel', 'Nägel')}</p>${hung}`
: `<p class="ways-title">Noch nicht bereit zum Bohren</p><p>${missing}.</p>${hung}<button type="button" class="btn btn-primary" id="ways-measure">Jetzt messen</button>`;
const no = empty ? 'Zuerst ein Bild platzieren' : stop.length ? 'Geht, sobald der Punkt oben gelöst ist' : '';
const strips = list.map(WandExport.stripBlocked).filter(Boolean), sheets = list.reduce((k, m) => k + WandExport.stripSheetCount(m), 0);
const ways = rail ? [{ id: 'rail', icon: 'plan', title: 'Plan für die Galerieschiene', text: no || 'Pro Seil: wo der Gleiter sitzt und wie lang das Seil ist', go: 'Öffnen', off: !!no }]
: [
{ id: 'plan', icon: 'plan', title: 'Plan mit allen Massen', text: no || (all ? 'Alle Wände in einer Datei, A4 zum Mitnehmen' : 'A4 zum Mitnehmen: Ansicht, Masse und Sicherheits-Check'), go: ready ? 'PDF laden' : 'PDF mit Lücken', off: !!no, main: ready },
{ id: 'strip', icon: 'strip', title: 'Bohrstreifen', text: no || strips[0] || `${n(sheets, 'Blatt', 'Blätter')} A4 in Originalgrösse${all ? ', eine Datei pro Wand' : ''}. Ankleben und durch die Kreuze bohren`, go: 'PDF laden', off: !!(no || strips[0]), hide: !!(no || strips[0]) },
{ id: 'screen', icon: 'screen', title: 'Ohne Drucker', text: no || (phone.matches ? 'Die Masse am Handy, Bild für Bild' : 'Die Masse am Bildschirm, Loch für Loch'), go: 'Öffnen', off: !!no },
];
const html = `<div class="ways-state ${ready && !empty && !stop.length && (rail || !open.length) ? 'is-ready' : 'is-open'}" role="status">${state_}</div>
      ${text.length ? `<details class="ways-notes"${notes.some(i => i.severity === 'danger') ? ' open' : ''}><summary>${n(text.length, 'Hinweis', 'Hinweise')} zu ${all ? 'deinen Wänden' : 'deiner Wand'}</summary><ul>${text.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}
      <ul class="ways-list">${ways.map(w => `<li class="way">${icon(w.icon)}<div class="way-text"><h2>${w.title}</h2><p id="way-${w.id}-text">${w.text}</p></div>
        ${w.hide ? '' : `<button type="button" class="btn ${w.main ? 'btn-primary' : 'btn-secondary'}" data-way="${w.id}" aria-label="${w.title}: ${w.go}" aria-describedby="way-${w.id}-text"${w.off ? ' disabled' : ''}>${w.go}</button>`}</li>`).join('')}</ul>
      <button type="button" class="home-link" id="ways-more">${rail ? 'Weitere Formate' : 'Druckerei und weitere Formate'}</button>`;
if (box._html !== html) box.innerHTML = box._html = html;
};
WandWays.show = function (view) {
modal.dataset.view = view;
head.innerHTML = view === 'ways' ? 'Plan zum <i>Aufhängen</i>' : 'Druckerei und weitere Formate';
back.hidden = view === 'ways';
const chosen = document.querySelector('input[name="export-workflow"]:checked')?.value, rail = !!(window.WandRail && WandRail.isRail(state));
const want = view === 'ways' ? (rail ? 'rail' : 'plan') : ['plan', 'noprint', 'rail'].includes(chosen) ? (rail ? 'railcsv' : 'cards') : chosen;
if (want !== chosen) { const r = document.querySelector(`input[name="export-workflow"][value="${want}"]`); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
document.getElementById('export-rest').open = view === 'more';
modal.scrollTop = 0;
WandWays.render();
};
const back = document.createElement('button');
back.type = 'button'; back.id = 'ways-back'; back.className = 'home-link'; back.textContent = 'Zurück'; back.hidden = true;
modal.querySelector('.print-header').prepend(back);
WandWays.measure = function () {
const open = WandList.order().find(f => !WandExport.holeKnown(f, state));
const away = !open && WandExport._allWalls() ? WandExport.roomWalls(state).walls.find(w => WandExport.openFrames(w.model).length) : null;
WandExport.closeExportModal();
if (away) { WandRoomUI.open(away.wallId); return; }
if (!open) return;
if (getEditMode() === 'zones') setEditMode('frames');
selectFrame(open.id);
const at = WandHang.assumed(open) ? document.querySelector('#hc-size button') : document.getElementById('hc-drop') || document.querySelector('#hc-nail [data-nail]');
if (at) { WandCard.reveal(at); at.scrollIntoView({ block: 'center' }); at.focus({ preventScroll: true }); }      // on its tab (home-card.js)
};
WandWays.width = function () {
const away = WandExport._allWalls() ? WandWays.widthOpen(WandExport.roomWalls(state).walls)[0] : null;
WandExport.closeExportModal();
if (away && away.wallId !== state.activeWallId) WandRoomUI.open(away.wallId);
WandReady.ask();
};
box.addEventListener('click', e => {
const b = e.target.closest('button');
if (!b) return;
if (b.id === 'ways-measure') WandWays.measure();
else if (b.id === 'ways-width') WandWays.width();
else if (b.id === 'ways-more') { WandWays.show('more'); back.focus(); }
else if (b.dataset.way === 'screen' && phone.matches && !WandExport._allWalls()) { WandExport.closeExportModal(); selectFrame(null); if (getEditMode() === 'zones') setEditMode('frames'); WandHome._figures = true; WandHome.update(); render(); }
else if (b.dataset.way) WandExport._doExport(b.dataset.way === 'screen' ? 'noprint' : b.dataset.way, b);
});
back.addEventListener('click', () => { WandWays.show('ways'); document.getElementById('ways-more').focus(); });
const open = WandExport.openExportModal, refresh = WandExport._refreshModalEstimates;
WandExport.openExportModal = function () { open(); if (document.getElementById('export-modal-overlay').style.display !== 'none') WandWays.show('ways'); };
WandExport._refreshModalEstimates = function () { refresh(); WandWays.render(); };
phone.addEventListener('change', () => WandWays.render());
modal.dataset.view = 'ways';
})();
