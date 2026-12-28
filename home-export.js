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
const models = workflow => {
const quiet = { onWarn() {}, onError() {} }, m = WandExport._allWalls() ? WandExport.roomWalls(state, workflow).walls.map(w => w.model) : [WandExport.createExportModelFromState(workflow ? WandExport.sheetWall(state, workflow) : state, quiet)];
return m.filter(Boolean);
};
const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;
WandWays.status = function (list) {
const all = list.flatMap(m => m.frames), size = all.filter(f => f.sizeAssumed).length, up = all.filter(f => f.hangs).length;
const hanger = all.filter(f => f.drillPoints.length && f.drillPoints.some(d => d.hardwareStatus !== 'measured')).length;
return { pictures: all.length, up, size, hanger, nails: list.flatMap(m => WandExport.printItems(m)).reduce((k, f) => k + WandExport.knownHoles(f).length, 0) };
};
const SAID = ['size-assumed', 'hardware-not-measured', 'hardware-estimated', 'hardware-edge-only', 'hardware-standing', 'hardware-invalid', 'no-frames', 'room-skipped', 'no-drill-said'];
const SOFT = ['frames-overlap', 'frame-near-furniture', 'frame-partly-outside-wall', 'frame-hung-over-zone', 'frame-hung-over-slope'];
const _yes = new Set();             // confirmed in this visit: every two pictures, by wall and idea (`pairs`, export-preflight.js)
WandWays.forget = () => _yes.clear();
WandWays.overlapOk = function (go = 'Trotzdem drucken', workflow) {
const pf = WandExport._runPreflightForModal(window.WandRail && WandRail.isRail(state) ? workflow : undefined);      // with a rail the chosen format can be another wall's half
const open_ = (pf ? pf.issues : []).filter(i => i.type === 'frames-overlap' && i.pairs.some(p => !_yes.has(p)));
if (!open_.length) return true;
const all = [...new Set(open_.map(i => i.message))], said = all.length > 4 ? [...all.slice(0, 3), WandChecks.MORE.over] : all;
return new Promise(done => WandDialogs.ask(`${said.join('\n')}\n\nDer Plan geht trotzdem. Er zeigt die Bilder so, wie sie jetzt liegen.`,
{ title: 'Bilder liegen übereinander', cancel: 'Zurück', buttons: [{ id: 'over', label: go, kind: 'primary' }] },
a => { if (a === 'over') for (const p of open_.flatMap(i => i.pairs)) _yes.add(p); done(a === 'over'); }));
};
WandWays.widthOpen = walls => walls.filter(w => !WandReady.widthSure(w.src) && [...w.src.frames, ...WandLedge.list(w.src)].some(i => !WandExport.hangs(i, w.src)));
WandWays.render = function () {
if (modal.dataset.view !== 'ways') return;
const rail = !!(window.WandRail && WandRail.isRail(state)), all = WandExport._allWalls(), list = models(), st = WandWays.status(list), ready = !st.size && !st.hanger;
const check = all ? WandExport.roomPreflight(WandExport.roomWalls(state), m => WandExport._preflightOf(m, 'plan', 'auto', NaN)) : WandExport._preflightOf(list[0] || null, 'plan', 'auto', NaN);
const issues = check.issues.filter(i => !SAID.includes(i.type)), stop = issues.filter(i => i.severity === 'critical'), notes = issues.filter(i => i.severity !== 'critical' && !SOFT.includes(i.type)), soft = [...new Set(issues.filter(i => SOFT.includes(i.type)).map(i => i.message))];
const walls = all ? WandExport.holeWalls(state).walls : null, open_ = s => { const t = WandExport.toDrill(s); return WandSafety.check(s, t.frames, t.ledges).findings; };
for (const q of walls ? walls.map(w => ({ s: w.src, pre: `Wand ${w.letter}, ` })) : [{ s: state, pre: '' }]) for (const f of open_(q.s)) if (!f.slope) notes.push({ severity: f.level === 'danger' ? 'danger' : 'warning', ...(f.measured ? { measured: f.measured, also: f.also, wallId: WandRoom.idOf(q.s) } : {}), message: `${q.pre}${f.name}: ${WandSafety.said([f])[0]}` });
const both = rail && !!WandExport.screwWall(state), drilled = both ? models('plan') : list, sd = both ? WandWays.status(drilled) : st, dw = both && all ? WandExport.roomWalls(state, 'plan') : null;
const railWalls = both && all ? WandExport.roomWalls(state).walls.map(w => w.wallId) : [];
const own = !both ? [] : (dw ? WandExport.roomPreflight(dw, m => WandExport._preflightOf(m, 'plan', 'auto', NaN)) : WandExport._preflightOf(drilled[0] || null, 'plan', 'auto', NaN)).issues.filter(i => !SAID.includes(i.type)), stopD = both ? own.filter(i => i.severity === 'critical') : stop;
for (const i of own) if (i.severity !== 'critical' && !SOFT.includes(i.type)) notes.push(i);
else if (i.severity !== 'critical' && i.wallId && !railWalls.includes(i.wallId) && !soft.includes(i.message)) soft.push(i.message);      // of the rail's own walls it is said already
const text = [...new Set(notes.filter(i => !['drill-point-near-cable', 'drill-point-near-flue'].includes(i.type)).map(i => i.message))];
const open = rail && !both ? [] : WandWays.widthOpen(both ? (dw ? dw.walls : [{ src: WandExport.screwWall(state), letter: '' }]) : walls || [{ src: state, letter: '' }]);
const empty = !st.pictures, lacks = q => [q.hanger ? n(q.hanger, 'Aufhänger ist nicht gemessen', 'Aufhänger sind nicht gemessen') : '', q.size ? n(q.size, 'Bildgrösse ist nur angenommen', 'Bildgrössen sind nur angenommen') : ''].filter(Boolean).join(', '), missing = lacks(st);
const hung = !sd.up ? '' : `<p>${sd.up === 1 ? '1 Bild hängt schon und braucht' : `${sd.up} Bilder hängen schon und brauchen`} kein Loch mehr.</p>`;
const names = drilled.flatMap(m => WandExport.noDrillNames(m).map(t => (all && m.room ? `Wand ${m.room.letter}, ${t}` : t))), off = names.length ? `<p class="ways-off">${esc(WandExport.noDrillNote(names))}</p>` : '';
const both_ = open.length === 1 ? WandMounting.otherWidth(open[0].src) : null, len = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm) : WandUnits.formatLength(cm));      // measured at the wall, but the plan has another width
const askWidth = both_ != null ? `<p class="ways-title">${esc(`${all ? `Wand ${open[0].letter}` : 'Die Wand'} ist anders breit als im Plan`)}</p><p>${esc(`Du hast ${len(both_)} gemessen, im Plan stehen ${len(open[0].src.wall.width)}. Von rechts zählt die gemessene Breite.`)}</p>` : `<p class="ways-title">${esc(`Die Breite ${!all ? 'der Wand' : open.length === 1 ? `von Wand ${open[0].letter}` : `der Wände ${open.slice(0, -1).map(w => w.letter).join(', ')} und ${open[open.length - 1]?.letter}`} ist noch nicht bestätigt`)}</p><p>Miss sie, bevor du bohrst. Alle Löcher sind ab dem Rand der Wand gemessen.</p>`, widthButton = '<button type="button" class="btn btn-secondary" id="ways-width">Breite bestätigen</button>', slopeButton = '<button type="button" class="btn btn-primary" id="ways-slope">Zeigen</button>', slope = q => (q.some(i => i.type === 'frame-above-slope') ? slopeButton : '');
const cords = list.reduce((k, m) => k + m.frames.filter(f => !both || !f.standsOn).length, 0);
const forLedge = !both ? '' : stopD.length ? stopD.filter(i => !stop.some(q => q.message === i.message)).map(i => `<p>${esc(i.message)}</p>`).join('') + (slope(stop) ? '' : slope(stopD)) : `<p>${sd.nails ? `Gebohrt wird trotzdem: ${n(sd.nails, 'Loch', 'Löcher')}.` : esc(WandLedge.SCREWS)}</p>${hung}${lacks(sd) ? `<p>${lacks(sd)}.</p><button type="button" class="btn btn-primary" id="ways-measure">Jetzt messen</button>` : open.length ? `${askWidth}${widthButton}` : ''}`;
const state_ = empty && both ? `<p class="ways-title">Noch kein Bild an der Galerieschiene</p>${forLedge}${off}`
: empty ? '<p class="ways-title">Noch ist kein Bild an der Wand</p><p>Platzier zuerst ein Bild. Dann bekommst du hier den Plan.</p>'
: stop.length ? `<p class="ways-title">So geht es noch nicht</p>${stop.map(i => `<p>${esc(i.message)}</p>`).join('')}${forLedge}${off}${slope(stop)}`
: rail ? `<p class="ways-title">${n(cords, 'Bild', 'Bilder')} an der Galerieschiene</p>${forLedge}${off}`
: ready && st.up === st.pictures && !st.nails ? `<p class="ways-title">Alle Bilder hängen schon</p><p>Auf dem Plan ist kein Bohrloch mehr offen.</p>`
: ready && open.length ? `${askWidth}${hung}${off}
        ${widthButton}`
: ready ? `<p class="ways-title">Alles gemessen: ${n(st.pictures, 'Bild', 'Bilder')}, ${n(st.nails, 'Nagel', 'Nägel')}</p>${hung}${off}`
: `<p class="ways-title">Noch nicht bereit zum Bohren</p><p>${missing}.</p>${hung}${off}<button type="button" class="btn btn-primary" id="ways-measure">Jetzt messen</button>`;
const no = empty ? 'Zuerst ein Bild platzieren' : stop.length ? 'Geht, sobald der Punkt oben gelöst ist' : '';
const noD = !both ? no : stopD.length ? 'Geht, sobald der Punkt oben gelöst ist' : '';
const go = all ? WandExport.roomSheets('strip', dw ? dw.walls : walls) : null, blocked = all && go.walls.length ? '' : WandExport.stripBlocked(drilled.find(m => m.frames.some(WandExport.nailGap)) || drilled[0]), sheets = drilled.reduce((k, m) => k + WandExport.stripSheetCount(m), 0);
const noStrip = !all || !go.walls.length || empty || stopD.some(i => !i.wallId || go.walls.some(w => w.wallId === i.wallId)) ? noD : '';
const files = !all ? '' : go.walls.length === 1 ? `, eine Datei für Wand ${go.walls[0].letter}` : ', eine Datei pro Wand', left = go && go.left.length ? `. ${WandExport.skippedText(go.left)}` : '';
const ways = [...(rail ? [{ id: 'rail', icon: 'plan', title: 'Plan für die Galerieschiene', text: no || 'Pro Seil: wo der Gleiter sitzt und wie lang das Seil ist', go: 'Öffnen', off: !!no }] : []),
...(rail && !both ? [] : [
{ id: 'plan', icon: 'plan', title: both ? 'Plan zum Bohren' : 'Plan mit allen Massen', text: noD || (all ? 'Alle Wände in einer Datei, A4 zum Mitnehmen' : 'A4 zum Mitnehmen: Ansicht, Masse und Sicherheits-Check'), go: (both ? !sd.size && !sd.hanger : ready) ? 'PDF laden' : 'PDF mit Lücken', off: !!noD, main: ready && !both },
{ id: 'strip', icon: 'strip', title: 'Bohrstreifen', text: noStrip || blocked || `${n(sheets, 'Blatt', 'Blätter')} A4 in Originalgrösse${files}. Ankleben und durch die Kreuze bohren${left}`, go: 'PDF laden', off: !!(noStrip || blocked), hide: !!(noStrip || blocked) },
{ id: 'screen', icon: 'screen', title: 'Ohne Drucker', text: noD || (phone.matches && !both ? 'Die Masse am Handy, Bild für Bild' : 'Die Masse am Bildschirm, Loch für Loch'), go: 'Öffnen', off: !!noD },
])];
const helps = i => i.measured && !i.also, byWidth = state_.includes('id="ways-width"') ? null : (stop.length || stopD.length ? [...stop, ...stopD] : [...issues, ...own, ...notes]).find(helps), toWidth = byWidth ? widthButton.replace('<button ', `<button data-wall="${esc(byWidth.wallId || '')}" `).replace('Breite bestätigen', 'Breite wählen') : '', inSoft = !!byWidth && soft.includes(byWidth.message);
const html = `<div class="ways-state ${ready && !empty && !stop.length && !open.length && !(both && (stopD.length || lacks(sd))) ? 'is-ready' : 'is-open'}" role="status">${state_}${inSoft ? '' : toWidth}</div>
      ${soft.length ? `<div class="ways-warn" role="note">${soft.map(t => `<p>${esc(t)}</p>`).join('')}${stop.length ? '' : '<p>Der Plan geht trotzdem.</p>'}${inSoft ? toWidth : ''}</div>` : ''}
      ${text.length ? `<details class="ways-notes"${notes.some(i => i.severity === 'danger') ? ' open' : ''}><summary>${n(text.length, 'Hinweis', 'Hinweise')} zu ${all ? 'deinen Wänden' : 'deiner Wand'}</summary><ul>${text.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}
      <ul class="ways-list">${ways.map(w => `<li class="way">${icon(w.icon)}<div class="way-text"><h2>${w.title}</h2><p id="way-${w.id}-text">${w.text}</p></div>
        ${w.hide ? '' : `<button type="button" class="btn ${w.main ? 'btn-primary' : 'btn-secondary'}" data-way="${w.id}" aria-label="${w.title}: ${w.go}" aria-describedby="way-${w.id}-text"${w.off ? ' disabled' : ''}>${w.go}</button>`}</li>`).join('')}</ul>
      <button type="button" class="home-link" id="ways-more">${rail && !both ? 'Weitere Formate' : 'Druckerei und weitere Formate'}</button>`;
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
WandExport._refreshScope();                              // it names other walls here than beside the formats
WandWays.render();
};
const back = document.createElement('button');
back.type = 'button'; back.id = 'ways-back'; back.className = 'home-link'; back.textContent = 'Zurück'; back.hidden = true;
modal.querySelector('.print-header').prepend(back);
WandWays.toWall = function () {
WandExport.closeExportModal();
return !(window.WandRoomPage && WandRoomPage.on) || WandRoomPage.leave();
};
WandWays.measure = function () {
if (!WandWays.toWall()) return;
const own = WandExport.screwWall(state) || state, open = WandList.order().find(f => own.frames.includes(f) && !WandExport.holeKnown(f, own));      // a cord needs no hole
const away = !open && WandExport._allWalls() ? WandExport.holeWalls(state).walls.find(w => WandExport.openFrames(w.model).length) : null;
if (away) { WandRoomUI.open(away.wallId); return; }
if (!open) return;
if (getEditMode() === 'zones') setEditMode('frames');
selectFrame(open.id);
const at = WandHang.assumed(open) ? document.querySelector('#hc-size button') : document.getElementById('hc-drop') || document.querySelector('#hc-nail [data-nail]');
if (at) { WandCard.reveal(at); at.scrollIntoView({ block: 'center' }); at.focus({ preventScroll: true }); }      // on its tab (home-card.js)
};
WandWays.width = function (wallId = null) {
if (!WandWays.toWall()) return;
const all = WandExport._allWalls(), away = all && wallId ? { wallId } : all ? WandWays.widthOpen(WandExport.roomWalls(state, 'plan').walls)[0] : null;
if (all ? !away : WandReady.widthSure(state)) return;                     // a width typed in the room counts on the way out: that was the answer
if (away && away.wallId !== state.activeWallId) WandRoomUI.open(away.wallId);
WandReady.ask();
};
WandWays.slope = function () {
const quiet = m => WandExport._preflightOf(m, 'plan', 'auto', NaN), rooms = WandExport._allWalls() ? [WandExport.roomWalls(state), WandExport.holeWalls(state)] : null;      // the cords, then what is drilled: one list on most walls
const i = (rooms ? rooms.map(r => WandExport.roomPreflight(r, quiet)) : [models(), models('plan')].map(m => quiet(m[0] || null))).flatMap(q => q.issues).find(q => q.type === 'frame-above-slope');
if (!WandWays.toWall() || !i) return;
if (i.wallId && i.wallId !== state.activeWallId) WandRoomUI.open(i.wallId);
if (i.ledge) { selectZone(i.frameId); WandReady.close(); WandCard.toSlope('#inspector-empty-zone'); return; }
if (getEditMode() === 'zones') setEditMode('frames');
selectFrame(i.frameId);
WandReady.close();                                       // it says the same, over the button this leads to
WandCard.toSlope();
};
box.addEventListener('click', async e => {
const b = e.target.closest('button');
if (!b) return;
if (b.id === 'ways-measure') WandWays.measure();
else if (b.id === 'ways-width') WandWays.width(b.dataset.wall || null);
else if (b.id === 'ways-slope') WandWays.slope();
else if (b.id === 'ways-more') { WandWays.show('more'); back.focus(); }
else if (b.dataset.way === 'screen' && phone.matches && !WandExport._allWalls() && !(window.WandRail && WandRail.isRail(state))) { const ok = WandWays.overlapOk('Trotzdem öffnen'); if (ok !== true && !(await ok)) return; if (!WandWays.toWall()) return; selectFrame(null); if (getEditMode() === 'zones') setEditMode('frames'); WandHome._figures = true; WandHome.update(); render(); }
else if (b.dataset.way) WandExport._doExport(b.dataset.way === 'screen' ? 'noprint' : b.dataset.way, b);
});
back.addEventListener('click', () => { WandWays.show('ways'); document.getElementById('ways-more').focus(); });
const open = WandExport.openExportModal, refresh = WandExport._refreshModalEstimates;
WandExport.openExportModal = function () { open(); if (document.getElementById('export-modal-overlay').style.display !== 'none') WandWays.show('ways'); };
WandExport._refreshModalEstimates = function () { refresh(); WandWays.render(); };
phone.addEventListener('change', () => WandWays.render());
modal.dataset.view = 'ways';
})();
