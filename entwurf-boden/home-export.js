// ============================================================
// WANDKOMPOSITION — "Plan zum Aufhängen" (Zuhause, Gratis)
// ============================================================
// The export of Zuhause, a page of the one sheet (haengen/drucken, job 107):
// first what is still missing, with the way to it, then every format as a row
// of its own, one tap each, then which walls, which pictures and the country.
// Only "Schablone 1:1" has more to choose: its page is the dialog of
// export-modal.js (`#export-modal-overlay`), moved into the sheet as it is.
// What is read or printed from the screen (#print-overlay) is the sheet pulled
// up; closed, "Drucken" stands there again. The note about the detector stays.
//
// This file only asks and shows; the files are made by WandExport._doExport.
// ============================================================

window.WandWays = window.WandWays || {};

(function initWays() {
  const modal = document.querySelector('.export-modal');
  if (!modal || !window.WandHome || !WandHome.on()) return;
  const phone = matchMedia('(max-width: 760px)'), esc = s => escHtml(String(s));
  const ov = document.getElementById('export-modal-overlay'), print = document.getElementById('print-overlay'), box = document.createElement('div');
  box.id = 'export-ways';
  modal.querySelector('.print-header').after(box);

  modal.querySelector('[value="cards"]').closest('.export-workflow-card').querySelector('.ewc-desc').textContent = 'Eine A4-Seite pro Loch: wo das Bild hängt, wo das Loch hinkommt und die Masse gross.';

  /** The models the dialog is about: the open wall, or all of the room. workflow: as this format sees them, on a wall with a gallery rail (WandExport.sheetWall). */
  const models = workflow => {
    const quiet = { onWarn() {}, onError() {} }, m = WandExport._allWalls() ? WandExport.roomWalls(state, workflow).walls.map(w => w.model) : [WandExport.createExportModelFromState(workflow ? WandExport.sheetWall(state, workflow) : state, quiet)];
    return m.filter(Boolean);
  };
  const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;

  /** What is missing before anybody can drill. */
  WandWays.status = function (list) {
    const all = list.flatMap(m => m.frames), size = all.filter(f => f.sizeAssumed).length, up = all.filter(f => f.hangs).length;
    const hanger = all.filter(f => f.drillPoints.length && f.drillPoints.some(d => d.hardwareStatus !== 'measured')).length;
    return { pictures: all.length, up, size, hanger, nails: list.flatMap(m => WandExport.printItems(m)).reduce((k, f) => k + WandExport.knownHoles(f).length, 0) };
  };

  // Said in the status already, or about a format that is not chosen here.
  const SAID = ['size-assumed', 'hardware-not-measured', 'hardware-estimated', 'hardware-edge-only', 'hardware-standing', 'hardware-invalid', 'no-frames', 'room-skipped', 'no-drill-said'];

  // Said in a box of their own, open to see: the plan works all the same (layout-checks.js, "Only said").
  const SOFT = ['frames-overlap', 'frame-near-furniture', 'frame-partly-outside-wall', 'frame-hung-over-zone', 'frame-hung-over-slope', 'drill-behind-picture'];
  const _yes = new Set();             // confirmed in this visit: every two pictures, by wall and idea (`pairs`, export-preflight.js)
  /** Another project is opened or begun: its pictures count from 1 again (project-storage.js). */
  WandWays.forget = () => _yes.clear();

  /**
   * Pictures on top of each other: asked once before the first sheet or guide, then not again while the same ones do.
   * @param {string} go  the answer that goes on
   * @param {string} [workflow]  the format, on a wall with a gallery rail
   * @returns {true|Promise<boolean>} go on? Without a question at once, so nothing starts later than before
   */
  WandWays.overlapOk = function (go = 'Trotzdem drucken', workflow) {
    if (!WandExport._allWalls()) { const ok = WandWarn.gate(ov.closest('#blatt') ? again : undefined); if (ok !== true) return ok; } else WandMounting.fixNumbers(true);      // the open wall: every point that is still open, on one page (home-warn.js)
    const pf = WandExport._runPreflightForModal(window.WandRail && WandRail.isRail(state) ? workflow : undefined);      // with a rail the chosen format can be another wall's half
    const open_ = (pf ? pf.issues : []).filter(i => i.type === 'frames-overlap' && i.pairs.some(p => !_yes.has(p)));
    if (!open_.length) return true;
    const all = [...new Set(open_.map(i => i.message))], said = all.length > 4 ? [...all.slice(0, 3), WandChecks.MORE.over] : all;
    return new Promise(done => WandDialogs.ask(`${said.join('\n')}\n\nDer Plan geht trotzdem. Er zeigt die Bilder so, wie sie jetzt liegen.`,
      { title: 'Bilder liegen übereinander', cancel: 'Zurück', buttons: [{ id: 'over', label: go, kind: 'primary' }] },
      a => { if (a === 'over') for (const p of open_.flatMap(i => i.pairs)) _yes.add(p); done(a === 'over'); }));
  };

  /** The walls where something is still to be hung and nobody said how wide they are. */
  WandWays.widthOpen = walls => walls.filter(w => !WandReady.widthSure(w.src) && [...w.src.frames, ...WandLedge.list(w.src)].some(i => !WandExport.hangs(i, w.src)));

  WandWays.render = function () {
    if (modal.dataset.view !== 'ways') return;
    const rail = !!(window.WandRail && WandRail.isRail(state)), all = WandExport._allWalls(), list = models(), st = WandWays.status(list), ready = !st.size && !st.hanger;
    const check = all ? WandExport.roomPreflight(WandExport.roomWalls(state), m => WandExport._preflightOf(m, 'plan', 'auto', NaN)) : WandExport._preflightOf(list[0] || null, 'plan', 'auto', NaN);
    const issues = check.issues.filter(i => !SAID.includes(i.type)), stop = issues.filter(i => i.severity === 'critical'), notes = issues.filter(i => i.severity !== 'critical' && !SOFT.includes(i.type)), soft = [...new Set(issues.filter(i => SOFT.includes(i.type)).map(i => i.message))];
    const walls = all ? WandExport.holeWalls(state).walls : null, open_ = s => { const t = WandExport.toDrill(s); return WandSafety.check(s, t.frames, t.ledges).findings; };
    for (const q of walls ? walls.map(w => ({ s: w.src, pre: `Wand ${w.letter}, ` })) : [{ s: state, pre: '' }]) for (const f of open_(q.s)) if (!f.slope) notes.push({ severity: f.level === 'danger' ? 'danger' : 'warning', ...(f.measured ? { measured: f.measured, also: f.also, wallId: WandRoom.idOf(q.s) } : {}), message: `${q.pre}${f.name}: ${WandSafety.said([f])[0]}` });
    // A rail and a ledge that is screwed on: the sheets with holes are about the ledge only, and what is wrong at the rail does not lock them.
    const both = rail && !!WandExport.screwWall(state), drilled = both ? models('plan') : list, sd = both ? WandWays.status(drilled) : st, dw = both && all ? WandExport.roomWalls(state, 'plan') : null;
    const railWalls = both && all ? WandExport.roomWalls(state).walls.map(w => w.wallId) : [];
    const own = !both ? [] : (dw ? WandExport.roomPreflight(dw, m => WandExport._preflightOf(m, 'plan', 'auto', NaN)) : WandExport._preflightOf(drilled[0] || null, 'plan', 'auto', NaN)).issues.filter(i => !SAID.includes(i.type)), stopD = both ? own.filter(i => i.severity === 'critical') : stop;
    for (const i of own) if (i.severity !== 'critical' && !SOFT.includes(i.type)) notes.push(i);
      else if (i.severity !== 'critical' && i.wallId && !railWalls.includes(i.wallId) && !soft.includes(i.message)) soft.push(i.message);      // of the rail's own walls it is said already
    const text = [...new Set(notes.filter(i => !['drill-point-near-cable', 'drill-point-near-flue'].includes(i.type)).map(i => i.message))];

    // Every hole is told from the wall's end: as long as nobody said how wide a wall is, not everything is measured (home-ready.js). Locks nothing.
    const open = rail && !both ? [] : WandWays.widthOpen(both ? (dw ? dw.walls : [{ src: WandExport.screwWall(state), letter: '' }]) : walls || [{ src: state, letter: '' }]);
    const empty = !st.pictures, lacks = q => [q.hanger ? n(q.hanger, 'Aufhänger ist nicht gemessen', 'Aufhänger sind nicht gemessen') : '', q.size ? n(q.size, 'Bildgrösse ist nur angenommen', 'Bildgrössen sind nur angenommen') : ''].filter(Boolean).join(', '), missing = lacks(st);
    const hung = !sd.up ? '' : `<p>${sd.up === 1 ? '1 Bild hängt schon und braucht' : `${sd.up} Bilder hängen schon und brauchen`} kein Loch mehr.</p>`;
    const names = drilled.flatMap(m => WandExport.noDrillNames(m).map(t => (all && m.room ? `Wand ${m.room.letter}, ${t}` : t))), off = names.length ? `<p class="ways-off">${esc(WandExport.noDrillNote(names))}</p>` : '';
    // Measured at the wall, but the plan has another width: said with both figures. Only the others are still to be measured (WB-1).
    const len = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm) : WandUnits.formatLength(cm)), other = open.map(w => ({ ...w, cm: WandMounting.otherWidth(w.src) })).filter(w => w.cm != null), blank = open.filter(w => WandMounting.otherWidth(w.src) == null);
    const walls_ = q => (q.length === 1 ? `Wand ${q[0].letter}` : `Wände ${q.slice(0, -1).map(w => w.letter).join(', ')} und ${q[q.length - 1]?.letter}`), said = w => `${len(w.cm)} gemessen, im Plan ${other.length > 1 ? '' : 'stehen '}${len(w.src.wall.width)}.`;
    const askOther = !other.length ? '' : `<p class="ways-title">${esc(`${all ? walls_(other) : 'Die Wand'} ${other.length > 1 ? 'sind' : 'ist'} anders breit als im Plan`)}</p>${other.map(w => `<p>${esc(other.length > 1 ? `Wand ${w.letter}: ${said(w)}` : `Du hast ${said(w)} Von rechts zählt die gemessene Breite.`)}</p>`).join('')}${other.length > 1 ? '<p>Von rechts zählt die gemessene Breite.</p>' : ''}`;
    const askWidth = `${askOther}${other.length && !blank.length ? '' : `<p class="ways-title">${esc(`Die Breite ${!all ? 'der Wand' : blank.length === 1 ? `von ${walls_(blank)}` : `der ${walls_(blank)}`} ist noch nicht bestätigt`)}</p><p>Miss sie, bevor du bohrst. Alle Löcher sind ab dem Rand der Wand gemessen.</p>`}`, widthButton = '<button type="button" class="btn btn-secondary" id="ways-width">Breite bestätigen</button>', slopeButton = '<button type="button" class="btn btn-primary" id="ways-slope">Zeigen</button>', slope = q => (q.some(i => i.type === 'frame-above-slope') ? slopeButton : '');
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
    const ways = [...(rail ? [{ id: 'rail', title: 'Plan für die Galerieschiene', text: no || 'Pro Seil: wo der Gleiter sitzt und wie lang das Seil ist', go: 'Öffnen', off: !!no }] : []),
      ...(rail && !both ? [] : [
        { id: 'plan', title: both ? 'Plan zum Bohren' : 'Plan mit allen Massen', text: noD || (all ? 'Alle Wände in einer Datei, A4 zum Mitnehmen' : 'A4 zum Mitnehmen: Ansicht, Masse und Sicherheits-Check'), go: (both ? !sd.size && !sd.hanger : ready) ? 'PDF laden' : 'PDF mit Lücken', off: !!noD, main: ready && !both },
        { id: 'screen', title: 'Ohne Drucker', text: noD || (phone.matches && !both ? 'Die Masse am Handy, Bild für Bild' : 'Die Masse am Bildschirm, Loch für Loch'), go: 'Öffnen', off: !!noD },
        { id: 'cards', title: 'Bohrkarten', text: noD || 'Eine A4-Seite pro Loch', go: 'PDF', off: !!noD },
        { id: 'printshop', title: 'Schablone 1:1', text: noD || 'Für die Druckerei, in echter Grösse', go: 'Wählen', off: !!noD },
        { id: 'noprintpdf', title: 'Messanleitung', text: noD || 'Schritt für Schritt messen', go: 'PDF', off: !!noD },
        { id: 'csv', title: 'Tabelle', text: noD || 'Alle Löcher für Excel oder Numbers', go: 'CSV', off: !!noD },
      ]), ...(rail ? [{ id: 'railcsv', title: 'Liste der Seile', text: no || (all ? 'Nur diese Wand' : 'Für Excel oder Numbers'), go: 'CSV', off: !!no, note: all }] : [])];
    modal.toggleAttribute('data-picked', state.selectedFrameIds.size > 0 || document.getElementById('export-sel-only').checked);      // "Nur ausgewählte Bilder" is about something
    // Something is as it is only because a wall was measured otherwise: the way to that width, once, on the wall it is about (RS-1). Not where it is in the way at both widths (`also`); while something locks the sheets it is about that, not about a hint.
    const helps = i => i.measured && !i.also, byWidth = state_.includes('id="ways-width"') ? null : (stop.length || stopD.length ? [...stop, ...stopD] : [...issues, ...own, ...notes]).find(helps), toWidth = byWidth ? widthButton.replace('<button ', `<button data-wall="${esc(byWidth.wallId || '')}" `).replace('Breite bestätigen', 'Breite wählen') : '', inSoft = !!byWidth && soft.includes(byWidth.message);
    const danger = notes.some(i => i.severity === 'danger'), hints = text.length ? `<details class="ways-notes"${danger ? ' open' : ''}><summary>${n(text.length, 'Hinweis', 'Hinweise')} zu ${all ? 'deinen Wänden' : 'deiner Wand'}</summary><ul>${text.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : '';      // what is dangerous stands before the sheets
    const calm = !empty && !stop.length && !stopD.length ? ' is-calm' : '';      // nothing is locked: only said, the formats stand right below
    const html = `<div class="ways-state ${ready && !empty && !stop.length && !open.length && !(both && (stopD.length || lacks(sd))) ? 'is-ready' : `is-open${calm}`}" role="status">${state_}${inSoft ? '' : toWidth}</div>
      ${danger ? hints : ''}
      <ul class="ways-list">${ways.map(w => `<li class="way${w.note || w.off ? ' is-said' : ''}"><div class="way-text"><h2>${w.title}</h2><p id="way-${w.id}-text">${w.text}</p></div>
        <button type="button" class="btn ${w.main ? 'btn-primary' : 'btn-secondary'}"${w.id === 'printshop' ? ' id="ways-more"' : ''} data-way="${w.id}" aria-label="${w.title}: ${w.go}" aria-describedby="way-${w.id}-text"${w.off ? ' disabled' : ''}>${w.go}</button></li>`).join('')}</ul>
      ${soft.length ? `<div class="ways-warn" role="note">${soft.map(t => `<p>${esc(t)}</p>`).join('')}${stop.length ? '' : '<p>Der Plan geht trotzdem.</p>'}${inSoft ? toWidth : ''}</div>` : ''}
      ${danger ? '' : hints}`;
    if (box._html !== html) box.innerHTML = box._html = html;
  };

  /** The page as it was: after a question that took its place. */
  const again = () => WandWays.show(modal.dataset.view, 'printshop');
  const home = () => { ov.style.display = 'none'; print.before(ov); };
  /** Into the sheet, and out of it again to where it stands in the page. False: a typed figure in "Messen" holds one there. */
  function lay(view) {
    if (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return false;
    ov.style.display = 'flex';
    if (WandBlatt.page('haengen', view === 'more' ? 'Schablone 1:1' : 'Drucken', ov, {
      back: view === 'more' ? () => { WandWays.show('ways'); document.getElementById('ways-more')?.focus({ preventScroll: true }); } : null,
      gone: home, rests: home, again: () => { ov.style.display = 'flex'; WandWays.render(); },
    })) return true;
    ov.style.display = 'none';
    return false;
  }

  /** 'ways' = every format, one tap each; 'more' = one that has options of its own (`format`), with the button that makes it. */
  WandWays.show = function (view, format) {
    if (!lay(view)) return;
    modal.dataset.view = view;
    const chosen = document.querySelector('input[name="export-workflow"]:checked')?.value, rail = !!(window.WandRail && WandRail.isRail(state));
    const want = view === 'ways' ? (rail ? 'rail' : 'plan') : format && document.querySelector(`input[name="export-workflow"][value="${format}"]`).closest('.export-workflow-card').style.display !== 'none' ? format : ['plan', 'noprint', 'rail'].includes(chosen) ? (rail ? 'railcsv' : 'cards') : chosen;
    if (want !== chosen) { const r = document.querySelector(`input[name="export-workflow"][value="${want}"]`); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
    document.getElementById('export-rest').open = view === 'more';
    WandExport._refreshScope();                              // it names other walls here than beside the formats
    WandWays.render();
  };
  /** The plan changed while the page is open: undo, another idea (home-warn.js). */
  WandWays.follow = () => { if (ov.closest('#blatt')) WandExport._refreshModalEstimates(); };

  /** Out of the dialog to the wall with its pictures. In "Dein Raum" they are at rest, so the room is left first; false: a typed size holds one there, and "Grösse" says why. */
  WandWays.toWall = function () {
    WandExport.closeExportModal();
    return !(window.WandRoomPage && WandRoomPage.on) || WandRoomPage.leave();
  };

  /** To the first picture that is not ready, with its question open. */
  WandWays.measure = function () {
    if (!WandWays.toWall()) return;
    const own = WandExport.screwWall(state) || state, open = WandList.order().find(f => own.frames.includes(f) && !WandExport.holeKnown(f, own));      // a cord needs no hole
    const away = !open && WandExport._allWalls() ? WandExport.holeWalls(state).walls.find(w => WandExport.openFrames(w.model).length) : null;
    if (away) { WandRoomUI.open(away.wallId); return; }
    if (!open) return;
    if (getEditMode() === 'zones') setEditMode('frames');
    selectFrame(open.id);
    const at = WandHang.assumed(open) ? document.querySelector('#hc-size button') : document.getElementById('hc-drop') || document.querySelector('#hc-nail .hb-f:not([data-known]) input') || document.querySelector('#hc-nail [data-nail]');
    if (at) { WandCard.reveal(at); at.scrollIntoView({ block: 'center' }); at.focus({ preventScroll: true }); }      // on its tab (home-card.js)
  };

  /** To the question for the width, on the first wall where nobody answered it. */
  WandWays.width = function (wallId = null) {
    if (!WandWays.toWall()) return;
    const all = WandExport._allWalls(), away = all && wallId ? { wallId } : all ? WandWays.widthOpen(WandExport.roomWalls(state, 'plan').walls)[0] : null;
    if (all ? !away : WandReady.widthSure(state)) return;                     // a width typed in the room counts on the way out: that was the answer
    if (away && away.wallId !== state.activeWallId) WandRoomUI.open(away.wallId);
    WandReady.ask();
  };

  /** To the first picture or ledge above the sloped ceiling, on the card with "Unter die Schräge schieben". */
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
    else if (b.id === 'ways-more') WandWays.show('more', 'printshop');
    else if (b.dataset.way === 'screen' && phone.matches && !WandExport._allWalls() && !(window.WandRail && WandRail.isRail(state))) { const ok = WandWays.overlapOk('Trotzdem öffnen'); if (ok !== true && !(await ok)) return; if (!WandWays.toWall()) return; selectFrame(null); if (getEditMode() === 'zones') setEditMode('frames'); WandHome._figures = true; WandHome.update(); render(); }
    else if (b.dataset.way) {
      const w = b.dataset.way === 'screen' ? 'noprint' : b.dataset.way, warn = document.getElementById('export-warning');
      warn.classList.remove('is-error');
      // Asked before the row says that it is at work: the question takes the place of the page, and the row may be another one after it.
      if (!w.endsWith('csv')) { const ok = WandWays.overlapOk(['noprint', 'rail'].includes(w) ? 'Trotzdem öffnen' : 'Trotzdem drucken', w); if (ok !== true && !(await ok)) return; }
      await WandExport._doExport(w, box.querySelector(`[data-way="${b.dataset.way}"]`) || b);
      const pf = WandExport._runPreflightForModal(w);
      if (pf && pf.hasCritical) { WandExport._renderPreflight(pf); warn.classList.add('is-error'); }      // this format alone can not be made: said at once
    }
  });

  modal.addEventListener('pointerdown', () => { if (modal.dataset.view === 'ways' && WandExport._saved.length) WandExport._showSaved(WandExport._saved = []); });      // the next touch takes the message away
  /** The country as choices in one line where the page is wide enough (theme-home.css), else the list; the list stays what counts. */
  const panel = WandSafety.renderPanel, safety = document.getElementById('export-safety');
  WandSafety.renderPanel = function () {
    panel();
    const list = safety.querySelector('select');
    if (!list || safety.querySelector('.safety-picks')) return;
    list.closest('label').insertAdjacentHTML('afterend', `<div class="safety-picks" role="group" aria-label="Land">${[...list.options].map(o => `<button type="button" class="studs-opt" data-country="${esc(o.value)}" aria-pressed="${o.selected}">${esc(o.textContent)}</button>`).join('')}</div>`);
  };
  safety.addEventListener('click', e => {
    const b = e.target.closest('[data-country]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    WandSafety.setCountry(b.dataset.country);
    safety.querySelector('.safety-picks [aria-pressed="true"]')?.focus({ preventScroll: true });
  });
  const open = WandExport.openExportModal, close = WandExport.closeExportModal, refresh = WandExport._refreshModalEstimates;
  WandExport.openExportModal = function () { open(); if (ov.style.display !== 'none') WandWays.show('ways'); };
  WandExport.closeExportModal = function (over) { if (over === true) return; if (ov.closest('#blatt')) WandBlatt.rest(); else close(); };
  WandExport._refreshModalEstimates = function () { refresh(); WandWays.render(); };
  phone.addEventListener('change', () => WandWays.render());
  modal.dataset.view = 'ways';
})();
