// ============================================================
// NOKKOU — "Wand A" in the header, and what is behind it (job 107; Zuhause and Gratis)
// ============================================================
// The header is place, undo, redo, "Finden". The place says which wall and which idea is open; a tap on it opens the tiles of 'ort'
// in the one sheet (home-blatt.js): walls, ideas, projects, the whole room, saving, settings, help, the Pass. Each of them is a page
// of that sheet, made here; so are the pages of others: 'womit' and 'hoehe' of "Hängen", 'farbe' and 'linien' of the wall, 'ansicht' (what is shown on it) and 'staender' (the studs).
// Everything that stood in the menu "•••" is on one of these pages, a tile of another thing, or in the header.
//   WandOrt.open()       the tiles of 'ort'; false when "Messen" keeps one at a figure that can not be
//   WandOrt.page(name)   one page, see PAGES
//   WandOrt.pass(kind)   why something is locked in Gratis, over what is open; false: a window lies there, plan.js shows its own
//   WandOrt.projects(), types(), newType()   all projects with what can be done to each; the own frame types, and the form of a new one
//   WandOrt.draw()       the place and the page that is open say what is so now (WandHome.update calls it)
// Nothing here is a step to undo by being opened.
// ============================================================

window.WandOrt = window.WandOrt || {};

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const O = WandOrt, el = id => document.getElementById(id), blatt = () => WandBlatt;
  const LIST = el('project-manager-list'), FORM = el('frame-type-editor');      // lent to a page, and for a moment in no document

  // ---- The place in the header -------------------------------
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'btn-ort'; btn.className = 'btn-ort'; btn.title = 'Wand, Idee und Projekt';
  btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = `<i aria-hidden="true"></i><b></b><span></span>${WandIcons.svg('down', 16)}`;
  document.querySelector('.app-header h1').after(btn);
  // The two choices of the header before: their nodes and what they do stay, nobody sees them any more.
  el('header-secondary').append(el('home-wall-pick'), el('home-idea-pick'));

  /** One room for the pictures: to the wall, out of "Messen". False: a figure there can not be, and it says why. */
  const toWall = () => !WandRoomPage.on || WandRoomPage.leave() !== false;
  O.open = function () {
    if (WandRoomPage.on) { WandRoomPage.take(); if (!WandRoomPage.keep()) return false; }
    if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true);
    if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
    if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
    return blatt().show('ort');
  };
  const isOpen = () => blatt().route() === 'ort';
  btn.addEventListener('click', () => { if (isOpen()) { blatt().close(); btn.focus({ preventScroll: true }); } else O.open(); });

  // ---- The parts of a page -----------------------------------
  const row = (act, word, now = '', { bad, lock } = {}) => `<button type="button" class="hf-row" data-ort="${act}"${bad ? ' data-danger' : ''}><span>${word}</span>${now ? `<small>${escHtml(now)}</small>` : ''}${lock ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 16)}</i>` : ''}</button>`;
  /** A setting that is on or off: the whole row is the switch. */
  const turn = (act, word, on) => `<button type="button" class="hf-row" role="switch" aria-checked="${!!on}" data-ort="${act}"><span>${word}</span><i class="hf-switch" aria-hidden="true"></i></button>`;
  /** One of a few, in one line: [act, word, chosen]. */
  const picks = (name, list) => `<h3 class="or-h">${name}</h3><div class="studs-seg or-picks" role="group" aria-label="${name}">${list.map(([act, word, on]) => `<button type="button" class="studs-opt" data-ort="${act}" aria-pressed="${!!on}">${word}</button>`).join('')}</div>`;
  const rows = list => `<div class="or-rows">${list.filter(Boolean).join('')}</div>`;
  const free = () => WandPlan.isFree();
  const fresh = (act, name, lock) => _wiCard({ key: `+${act}`, cls: ' is-new', name, look: WandIcons.svg('plus', 24) + (lock ? `<b class="hs-tick is-lock">${WandIcons.svg('lock', 12)}</b>` : ''), attrs: `data-ort="${act}"${lock ? ` aria-label="${name}, mit Pass"` : ''}` });
  const wall = () => WandWalls.active(state), room = () => { const w = wall(); return w && WandWalls.rooms(state).find(r => r.id === w.roomId); };
  const ideaNow = () => { const l = WandVariants.list(state), i = l.findIndex(v => v.id === state.activeVariantId); return i < 0 ? 'Idee A' : WandHome.ideaName(l[i], i); };
  const projectName = () => (state.project && state.project.currentProjectName) || 'Unbenanntes Projekt', projectId = () => state.project && state.project.currentProjectId;
  const full = () => free() && WandProjects.getProjectIndex().length >= WandPlan.FREE.projects;      // plan.js says no to another one
  const savedText = () => WandProjects.savedText() || (WandAutosave.on() ? 'Dein Plan wird von selbst gespeichert.' : '');

  /** Light, dark or like the device (home-tone.js). The choice is the button; a partner has no tone. Written out one by one: the list of places reads the names from here. */
  const tone = () => {
    if (!window.WandTone || !WandTone.on()) return '';
    const now = WandTone.get();
    return `<div class="home-tone" role="group" aria-labelledby="home-tone-label"><span id="home-tone-label">Hell oder dunkel</span><div class="studs-seg">
      <button type="button" class="studs-opt" data-home="tone-light" aria-pressed="${now === 'light'}">Hell</button>
      <button type="button" class="studs-opt" data-home="tone-dark" aria-pressed="${now === 'dark'}">Dunkel</button>
      <button type="button" class="studs-opt" data-home="tone-device" aria-pressed="${now === 'device'}">Wie das Gerät</button></div></div>`;
  };
  const PASS = ['images', 'hang', 'export', 'walls', 'variants', 'projects', 'frames', 'wall'];

  /** name: [thing it belongs to, title, needs the wall with its pictures, { cards, html }] */
  O.PAGES = {
    waende: ['ort', 'Wände', false, {
      cards: () => {
        const list = WandHome.walls().map(q => q.wall), one = w => {
          const d = w ? WandRoom.stateOf(state, w.id) : state, name = w ? WandHome.wallName(w) : 'Wand A';
          return _wiCard({ key: `wall-${w ? w.id : ''}`, now: !w || w.id === state.activeWallId, name, look: _ruSmall(d, Math.min(100 / d.wall.width, 52 / d.wall.height)), attrs: `data-ort-wall="${w ? escHtml(w.id) : ''}" data-insight="wall-card" title="${escHtml(name)}"` });
        };
        return [...(list.length ? list.map(one) : [one(null)]), ...(WandRoomUI.canAdd() ? [fresh('wall-new', 'Neue Wand', free())] : [])];
      },
      html: () => {
        const n = WandWalls.list(state).length, all = WandWalls.rooms(state), r = room();
        return rows([row('wall-rename', 'Wand umbenennen'), r && row('room-rename', 'Raum umbenennen', r.name),
          all.length < WandWalls.MAX_ROOMS && n < WandWalls.MAX_WALLS && row('room-new', 'Neuer Raum', '', { lock: free() }),
          (state.frames.length || state.guides.length) && row('wall-clear', 'Wand leeren', '', { bad: true }), n > 1 && row('wall-delete', 'Wand löschen', '', { bad: true }), all.length > 1 && row('room-delete', 'Raum löschen', '', { bad: true })]);
      },
    }],
    ideen: ['ort', 'Ideen', true, {
      cards: () => {
        const list = WandVariants.list(state);
        return (list.length ? list : [{ id: '', name: 'Deine Wand' }]).map((v, i) => {
          const name = WandHome.ideaName(v, i);
          return _wiCard({ key: `idea-${v.id}`, now: !v.id || v.id === state.activeVariantId, name, look: variantLookSvg(WandVariants.layoutOf(state, v), `or-idea-${i}`, 124), attrs: `data-ort-idea="${escHtml(v.id)}" data-insight="idea-card" title="${escHtml(name)}"` });
        }).concat(fresh('idea-new', 'Neue Idee', free()));
      },
      html: () => { const n = WandVariants.list(state).length; return rows([n > 1 && row('idea-compare', 'Vergleichen', `${n} Ideen`), n && row('idea-rename', 'Umbenennen', ideaNow()), n > 1 && row('idea-delete', 'Idee löschen', '', { bad: true })]); },
      after: loadPictures,
    }],
    projekte: ['ort', 'Projekte', true, {
      before: () => WandAutosave.flush(),                          // the cards show, and a copy takes, the present state
      cards: () => {
        const now = projectId() || '', all = WandProjects.getProjectIndex().sort((a, b) => (b.id === now) - (a.id === now) || (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        const live = () => variantLookSvg(state, 'or-project', 124), card = p => {
          const name = p.id === now ? projectName() : p.name || 'Unbenannt';
          return _wiCard({ key: `project-${p.id}`, now: p.id === now, name, look: p.id === now ? live() : p.thumbnailDataUrl ? `<img src="${escHtml(p.thumbnailDataUrl)}" alt="">` : WandIcons.svg('plan', 24), attrs: `data-ort-project="${escHtml(p.id)}" data-insight="project-card" title="${escHtml(name)}"` });
        };
        return [...(all.some(p => p.id === now) ? [] : [card({ id: now, name: projectName() })]), ...all.map(card), fresh('project-new', 'Neues Projekt', full())];
      },
      html: () => rows([projectId() && row('project-rename', 'Umbenennen', projectName()), projectId() && row('project-copy', 'Kopie daneben', '', { lock: full() }), row('project-save-as', 'Als Kopie weiter', '', { lock: !!projectId() && full() }),
        row('project-list', 'Alle Projekte'), projectId() && row('project-delete', 'Projekt löschen', '', { bad: true })]),
      after: loadPictures,
    }],
    // The list itself is that of the project manager (project-storage.js): when each was changed, and what can be done to it without opening it.
    alle: ['ort', 'Alle Projekte', true, {
      html: () => '', node: () => LIST,
      after: () => {
        if (!LIST.isConnected) return;
        const key = JSON.stringify([projectId(), WandProjects.getProjectIndex().map(p => [p.id, p.name, p.updatedAt, p.frameCount])]);
        if (LIST._key !== key) { LIST._key = key; WandProjects.renderProjectManagerList(); }
      },
    }, true],
    sichern: ['ort', 'Sichern', false, {
      before: () => WandProjects.updateStorageInfo().then(() => O.draw()),
      html: () => `<p class="home-saved" id="home-saved">${escHtml(savedText())}</p>${rows([row('save-now', 'Jetzt speichern'), row('save-file', 'Als Datei sichern'), row('save-all', 'Mit allen Bildern sichern'), row('save-open', 'Datei öffnen'), row('save-tidy', 'Platz für Bilder', el('pm-storage-text').textContent.trim())])}`,
    }],
    einstellungen: ['ort', 'Einstellen', false, {
      html: () => `${tone()}${rows([row('nudge', 'Schritt der Pfeiltasten', WandUnits.screenLength(state.ui.nudge.smallCm)), row('tolerance', 'Prüftoleranz', `${el('tolerance-input').value} mm`), row('works', 'Werkliste'), window.WandInsight && turn('insight-on', 'Nutzung messen', WandInsight.allowed()), window.WandInsight && WandInsight.allowed() && row('insight', 'Bericht ansehen')])}
        ${window.WandInsight ? `<p class="or-say is-small">${escHtml(el('insight-switch').querySelector('p').textContent)}</p>` : ''}
        ${free() ? `<p class="home-local">${WandIcons.svg('lock', 14)} Alle Daten bleiben auf deinem Gerät. Nichts wird hochgeladen.</p>` : ''}`,
    }],
    hilfe: ['ort', 'Hilfe', true, {
      html: () => `${rows([!WandTour.running() && row('tour', 'Ausprobieren'), row('example', 'Beispiel laden')])}<p class="home-brand"><i aria-hidden="true"></i>${escHtml(WandBrand.name)}</p>`,
    }],
    pass: ['ort', 'Pass', false, {
      html: () => {
        const part = k => { const [t, s] = WandPlan.TEXT[k](); return `<h3 class="or-h">${escHtml(t)}</h3><p class="or-say">${escHtml(s)}</p>`; };
        return `${why ? part(why) : ''}<p class="or-say">${escHtml(document.querySelector('#pass-overlay .pass-terms').textContent)}</p>${PASS.filter(k => k !== why).map(part).join('')}`;      // what was just asked for comes first
      },
    }],
    // ---- The own frame types, over the sheet "Rahmen" ----
    eigene: ['plus', 'Eigene Rahmen', true, {
      html: () => {
        const own = _whTypes(), begun = typeUp() && editingTypeId === null && ['fte-name', 'fte-short', 'fte-long'].some(k => FORM.querySelector(`#${k}`).value);
        return `${own.length ? '' : '<p class="or-say">Ein Rahmen, den du öfter brauchst: einmal ausmessen, dann mit einem Tipp an die Wand.</p>'}${rows([row('type-new', 'Neuer Rahmentyp', begun ? 'Angefangen' : ''),
          ...own.map(t => `<button type="button" class="hf-row" data-ort-type="${escHtml(t.id)}"><span>${escHtml(t.name)}</span><small>${escHtml(WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide))}</small></button>`)])}`;
      },
    }, true],
    typ: ['plus', 'Rahmentyp', true, {
      html: () => (editingTypeId ? rows([row('type-copy', 'Kopie in dieses Projekt'), state.frameTypes.some(t => t.id === editingTypeId) && row('type-library', 'Kopie für alle Projekte')]) : ''),
      node: () => FORM,
    }, true],

    // Seen behind the pictures, so not in "Messen", where "Wände" has the same colours for whoever measures the room.
    farbe: ['wand', 'Farbe', true, {
      before: () => { all = _rpSame(); },
      html: () => {
        const now = state.wall.color || null, known = WandRoomPage.COLOURS.find(c => c[0] === now);
        if (BodenSeite.Q.reg === 'boden') return BodenSeite.reiter() + BodenSeite.html();
        return `${BodenSeite.reiter()}${_rpRow().length > 1 ? rows([row('tone-all', 'Für', toneAll() ? 'Alle Wände' : 'Diese Wand')]) : ''}<div class="or-dots" role="group" aria-label="Farbe">${WandRoomPage.COLOURS.map(([hex, name]) => `<button type="button" class="or-dot" data-ort-colour="${hex}" aria-label="${name}" title="${name}" aria-pressed="${hex === now}"><i style="--c:${hex}"></i></button>`).join('')}${blatt().handy() ? `<button type="button" class="or-dot is-own" data-ort="tone-own" aria-label="Eigener Farbcode" title="Eigener Farbcode" aria-pressed="${!!now && !known}"><i${now && !known ? ` style="--c:${now}"` : ''}>${now && !known ? '' : WandIcons.svg('plus', 20)}</i></button>` : ''}</div>
          <h3 class="or-h" role="status">${known ? known[1] : now ? 'Eigene Farbe' : 'Noch keine Farbe'}</h3>`;
      },
      after: () => module('farbe'),
    }],
    // Phone and tablet: the 14th point leads here, so the two rows of points are full and this has the page to itself.
    eigen: ['wand', 'Eigene Farbe', true, { html: () => '', after: () => module('eigen') }, true],
    linien: ['wand', 'Linien', true, {
      html: () => `<div class="hc-line"><label for="or-eye">${blatt().handy() ? 'Augenhöhe ab Boden' : 'Augenhöhe'}</label><span class="hc-value"><input id="or-eye" ${WandUnits.figureAttrs(WandCentreLine.get(state))} aria-label="Augenhöhe ab Boden, für alle Wände">${WandUnits.compact() && WandUnits.isImperial() ? '' : `<span>${WandUnits.unitLabel()}</span>`}</span></div>`,
      node: () => el('hc-lines'), after: () => WandCard._lined(),
    }],
    // What is shown besides the figures only shows with them, and a phone has its list of figures instead.
    ansicht: ['wand', 'Ansicht', true, { html: () => rows([turn('figures', 'Masse zeigen', WandHome._figures)]), node: () => el('view-menu') }],
    staender: ['messen', 'Ständer', true, { html: () => `${WandStuds.cardsHtml() || '<p class="or-say">Hier steht, woran deine Bilder hängen, sobald ein Ständer gefunden ist und ein Bild an der Wand ist.</p>'}${rows([row('stud-find', 'Ständer suchen')])}` }],

    // ---- "Hängen": with what, and how the height gets to the wall. Both are asked at the wall, too (hang-mode.js), and are the same answers. ----
    womit: ['haengen', 'Womit', true, {
      html: () => {
        const f = WandMounting.get(state).fastener, kind = f && f.kind;
        return `${picks('Befestigung', [['fast-nail', 'Nagel', kind === 'nail'], ['fast-screw', 'Schraube', kind === 'screw'], ['fast-hook', 'Bilderhaken', kind === 'hook']])}
          ${kind === 'hook' ? rows([row('hook-size', 'Mass des Hakens', WandUnits.formatLength(f.hookCm))]) : ''}<p class="or-say is-small">Beim Bilderhaken sitzt der Nagel höher als der Aufhänger. Das ist eingerechnet, sobald der Haken gemessen ist.</p>`;
      },
    }],
    hoehe: ['haengen', 'Höhe', true, {
      html: () => {
        const by = WandGuide.leveling();
        return `${picks('Höhe mit', [['by-level', 'Wasserwaage', by === 'level'], ['by-laser', 'Laser mit Linie', by === 'laser']])}
          ${WandFind.can(WandFind.rows().find(r => r.key === 'haengen/hoehe:Laserlinie')) ? rows([row('laser-line', 'Laserlinie einstellen')]) : ''}${blatt().handy() && WandFind.can(WandFind.rows().find(r => r.key === 'haengen:Gerade?')) ? rows([row('level', 'Gerade?')]) : ''}<p class="or-say is-small">Ein Laser-Distanzmesser zeigt keine Linie. Wähl dann „Wasserwaage“.</p>`;
      },
    }],
  };

  // ---- The colour of the wall --------------------------------
  let all = false;                                                 // the next colour is for all walls of the row
  const toneAll = O.toneAll = () => all && _rpRow().length > 1;
  /** Counts for the open wall or the whole row, one step to undo; walls that differed: said, with the way back (as in room-page.js). */
  function paint(hex) {
    const ids = toneAll() ? _rpRow() : [state.activeWallId], were = ids.map(_rpColour);
    if (were.every(c => c === hex)) return;
    Wand3D.setWallColor(hex, ids.length > 1 ? ids : false); refreshUI();
    if (new Set(were).size > 1) WandImagePool.showUndoToast('Alle Wände haben jetzt diese Farbe.', () => undo(), 7000);
  }
  /** Any colour by eye or by its code (colour.js), under the ready-made ones. It stays the same node, so a finger never loses it. */
  function module(name) {
    const n = nodes[name], now = BodenSeite.eigen.an() && name === 'eigen' ? BodenSeite.eigen.wert() : state.wall.color || WandHome.wallFill();
    if (name === 'farbe' && (blatt().handy() || BodenSeite.Q.reg === 'boden')) { n.querySelector('.or-colour')?.remove(); return; }
    let w = n.querySelector('.or-colour');
    if (!w) { w = document.createElement('div'); w.className = 'or-colour'; n.append(w); }
    if (w._now === now) return;
    w._now = now;
    const pull = hex => document.querySelector('#wall-svg .wall-board')?.setAttribute('fill', hex || WandHome.wallFill());      // while the finger is on it: only seen
    if (w._colour) w._colour.set(now); else WandColour.mount(w, { value: now, label: 'Farbe der Wand', onInput: hex => { if (!BodenSeite.eigen.an()) pull(hex); }, onDone: hex => { if (BodenSeite.eigen.an()) { w._now = hex; BodenSeite.eigen.setze(hex); return; } pull(null); w._now = hex; paint(hex); }, onBack: () => pull(null) });
  }

  // ---- The pages ---------------------------------------------
  const nodes = {};
  const node = name => {
    if (nodes[name]) return nodes[name];
    const n = nodes[name] = document.createElement('div'), p = O.PAGES[name][3];
    n.className = 'or-page'; n.id = `ort-${name}`;
    n.innerHTML = `${p.cards ? '<div class="hs-strip or-strip"></div>' : ''}<div class="or-body"></div>`;
    n.addEventListener('click', onTap);
    n.addEventListener('change', e => { if (e.target.id === 'or-eye') { if (!WandUnits.sayUnread(e.target)) setCentreLine(e.target.value); WandUnits.setInputValue(e.target, WandCentreLine.get(state)); } });
    return n;
  };
  const home = q => q && { data: ['Reg', 'Art', 'Ton'].map(k => q.dataset['boden' + k] && `[data-boden-${k.toLowerCase()}="${q.dataset['boden' + k]}"]`).find(Boolean) || q.dataset.ort && `[data-ort="${q.dataset.ort}"]`, home: q.dataset.home && `[data-home="${q.dataset.home}"]` };
  const box = document.createElement('template');
  /** Only the rows that say something else are exchanged: one under a finger stays the same node. */
  function swap(was, now) {
    if (was.children.length !== now.children.length) { was.replaceChildren(...now.childNodes); return; }
    const next = [...now.children];
    [...was.children].forEach((e, i) => { const n = next[i]; if (e.outerHTML === n.outerHTML) return; if (e.className === 'or-rows') swap(e, n); else e.replaceWith(n); });
  }
  function fill(name) {
    const n = node(name), p = O.PAGES[name][3], body = n.querySelector('.or-body'), html = p.html();
    if (p.cards) _wiFill(n.querySelector('.hs-strip'), p.cards());
    if (body._html !== html) {
      const at = body.contains(document.activeElement) ? home(document.activeElement) : null;
      box.innerHTML = body._html = html;
      swap(body, box.content);
      if (at) (body.querySelector(at.data || at.home || ':not(*)') || n.querySelector('button'))?.focus({ preventScroll: true });
    }
    const lent = p.node && p.node();
    if (lent && lent.parentElement !== n) { homes.set(lent, homes.get(lent) || lent.parentElement); n.append(lent); }
    p.after?.();
  }
  /** The content of a page for somebody else's page (a tab of "Mehr", home-menue.js). It follows the plan as long as it is seen. */
  O.lend = name => { fill(name); return node(name); };
  O.page = function (name) {
    const p = O.PAGES[name];
    if (!p || (name === 'pass' && !free()) || (p[2] && !toWall())) return false;
    if (name === 'pass') why = null;
    p[3].before?.();
    fill(name);
    if (!blatt().page(p[0], name === 'farbe' ? 'Aussehen' : p[1], node(name), { over: !!p[4] })) return false;
    fill(name);                                                    // what is only lent went back while the sheet changed
    const strip = node(name).querySelector('.hs-strip'), now = strip && strip.querySelector('.hs-card:has([aria-current])');
    if (now) { const r = now.getBoundingClientRect(), b = strip.getBoundingClientRect(); if (r.right > b.right - 16 || r.left < b.left) strip.scrollLeft += r.left - b.left - 16; }
    return true;
  };

  // ---- Pages that lie over another one, for what were windows ----
  const up = name => !!nodes[name] && nodes[name].isConnected && nodes[name].checkVisibility();
  /** Something lies over the sheet, a page there would not be seen. */
  const covered = O.covered = () => WandHangMode.on() || !!WandDialogs.top() || !!document.querySelector('#wand-ask, #home-first, dialog[open]') || ['wand-quicklook-overlay', 'nudge-modal-overlay'].some(k => el(k)?.checkVisibility());

  let why = null;                                                  // what was refused
  O.pass = function (kind) {
    if (!free() || covered()) return false;
    why = kind;
    fill('pass');
    if (!up('pass')) blatt().page(blatt().route(), 'Pass', node('pass'), { over: true, stays: true });      // about where one is: a chosen picture stays chosen, a figure being typed stays there
    return up('pass');
  };

  O.projects = function () {
    if (covered() || (!up('projekte') && !up('alle') && !O.page('projekte')) || !O.page('alle')) return false;
    WandAutosave.flush();                                          // the list shows, and a copy takes, the present state
    WandProjects.updateStorageInfo();
    O.draw();
    return true;
  };

  const typeUp = () => FORM.style.display === 'block';
  O.types = function () {
    if (up('eigene')) return true;
    if (WandHome._sheet !== 'frames' || WandHome._atRest) WandHome.tool('frames');
    return WandHome._sheet === 'frames' && O.page('eigene');
  };
  /** What was typed into the form of a new one stays: opened anew it would be empty. */
  O.newType = () => { if (typeUp() && editingTypeId === null) O.typeOpen(); else openNewTypeEditor(); };
  O.typeOpen = () => { if (up('typ')) fill('typ'); else if (!covered() && O.types()) O.page('typ'); };
  O.typeDone = () => {
    if (up('typ')) blatt().back();
    // The sheet "Rahmen" under the pages: its own frames as they are now. The rest of it stays, a size half typed there too.
    const kinds = document.querySelector('#home-sheet .hs-kinds');
    if (WandHome._sheet !== 'frames' || !kinds) return;
    const now = document.createElement('template'), was = kinds.parentElement.querySelector('.hs-types');
    now.innerHTML = _whSheet('frames');
    const types = now.content.querySelector('.hs-types');
    if (was) was.remove();
    if (types) kinds.before(types);
  };

  /** A node that is only lent to a page goes back when the sheet shows something else: other parts look for it in the document. */
  O.rest = function () {
    for (const [e, at] of homes) if (e.parentElement !== at && !(e.isConnected && e.parentElement.checkVisibility())) at.append(e);
  };
  const homes = new Map();

  O.draw = function () {
    O.rest();
    const name = `Wand ${WandRoom.letter(state, state.activeWallId) || 'A'}`, idea = ideaNow(), say = `${name}, ${idea}`, [i, b, s] = btn.children, colour = WandHome.wallFill();
    if (b.textContent !== name) b.textContent = name;
    if (s.textContent !== idea) s.textContent = idea;
    if (btn.getAttribute('aria-label') !== say) btn.setAttribute('aria-label', say);
    if (btn._colour !== colour) i.style.background = btn._colour = colour;
    if (state.drag) return;
    for (const [n, e] of Object.entries(nodes)) if (e.isConnected && e.checkVisibility()) fill(n);
  };

  /** Pictures of other ideas may not be loaded yet; once: a file that is gone would be asked for with every step. */
  let wanted = '';
  function loadPictures() {
    const ids = [...new Set(WandVariants.allFrames(state).map(_vcImageId).filter(Boolean))].filter(id => !WandLocalImages.getCachedObjectUrl(id)), key = ids.join('|');
    if (!key || wanted === key) return;
    wanted = key;
    WandLocalImages.preloadProjectImages(ids.map(imageId => ({ imageId }))).then(n => { if (n > 0) O.draw(); }).catch(err => console.warn('[Ort] Image preload failed:', err));
  }

  // ---- What a tap does ---------------------------------------
  const press = id => el(id).click();
  const away = f => () => { blatt().close(); f(); };               // it opens something of its own, or the wall has to be seen
  const fasten = kind => () => { const f = WandMounting.get(state).fastener; if (!f || f.kind !== kind) { WandGuide.fastener(kind); refreshUI(); } };
  const DO = {
    'fast-nail': fasten('nail'), 'fast-screw': fasten('screw'),
    'fast-hook': () => { if ((WandMounting.get(state).fastener || {}).kind !== 'hook') return WandFind.go('haengen/womit:Mass des Hakens'); },      // it counts once its length is measured: that form asks for it
    'hook-size': () => WandFind.go('haengen/womit:Mass des Hakens'), 'by-level': () => WandGuide.setLeveling('level'), 'by-laser': () => WandGuide.setLeveling('laser'), level: () => WandFind.go('haengen:Gerade?'), 'laser-line': () => WandFind.go('haengen/hoehe:Laserlinie'),
    'wall-new': () => { if (free()) WandPlan.allow('walls'); else away(() => WandRoomUI.addSide('right'))(); },
    'wall-rename': () => _ruRename('wall'), 'room-rename': () => _ruRename('room'),
    'room-new': () => createRoom(), 'wall-clear': () => press('btn-clear'),
    'wall-delete': () => deleteWall(state.activeWallId), 'room-delete': () => deleteRoom(room().id),
    'idea-new': () => createVariant(), 'idea-rename': () => _wiRename(state.activeVariantId), 'idea-delete': () => deleteVariant(state.activeVariantId),
    'idea-compare': () => WandHome.act('compare'),
    'project-new': () => WandProjects.confirmDiscardChanges('Erstellen', r => { if (r !== 'cancel') { WandProjects.createNewProject(); O.draw(); } }),
    'project-rename': () => WandProjects._pmRename(projectId()), 'project-copy': () => { WandAutosave.flush(); WandProjects._pmDuplicate(projectId()); },
    'project-save-as': () => WandProjects.saveCurrentProjectAs(), 'project-list': () => WandProjects.openProjectManagerModal(),
    'type-new': () => O.newType(), 'type-copy': () => { copyFrameTypeToProject(editingTypeId); WandProjects._showToast('Die Kopie ist in diesem Projekt.'); }, 'type-library': () => saveFrameTypeToUserLibrary(editingTypeId), 'project-delete': () => WandProjects._pmDelete(projectId()),
    'save-now': () => WandProjects.saveNow(), 'save-file': () => WandProjects.exportProjectFile(), 'save-all': () => WandProjects.exportBackup(), 'save-open': () => WandProjects.importProjectFile(), 'save-tidy': () => WandProjects.cleanupUnusedImages(),
    'insight-on': () => WandInsight.setConsent(!WandInsight.allowed()), insight: away(() => WandHome.act('part:insight')), nudge: () => openNudgeModal(),
    tolerance: away(() => WandFind.go('ort/einstellungen:Prüftoleranz')), works: away(() => WandFind.go('ort/einstellungen:Werkliste')),
    tour: away(() => WandHome.act('tour')), example: () => press('btn-load-example'),
    'stud-find': () => WandFind.go('messen/material:Ständer suchen'),
    'tone-all': () => { all = !toneAll(); }, 'tone-own': () => { BodenSeite.Q.eigen = false; O.page('eigen'); }, figures: () => { if (!WandFull.wide()) blatt().close(); WandHome.act('figures'); },
  };
  function onTap(e) {
    const b = e.target.closest('[data-ort], [data-ort-wall], [data-ort-idea], [data-ort-project], [data-ort-colour], [data-ort-type]');
    if (!b) return;
    const d = b.dataset;
    if ('ortColour' in d) paint(d.ortColour);
    else if ('ortType' in d) { if (typeUp() && editingTypeId === d.ortType) O.typeOpen(); else openTypeEditor(d.ortType); }      // half changed: goes on where it was
    else if ('ortWall' in d) { if (d.ortWall) WandRoomUI.go(d.ortWall); }
    else if ('ortIdea' in d) { if (d.ortIdea && d.ortIdea !== state.activeVariantId) switchVariant(d.ortIdea); }
    else if ('ortProject' in d) { if (d.ortProject && d.ortProject !== projectId()) WandProjects._pmOpen(d.ortProject); }
    else Promise.resolve(DO[d.ort]()).then(() => O.draw());      // some of it takes a moment: tidying, the answer to a question
    O.draw();
  }

  /** The tiles. The whole room is only there with more walls in a row, and not in 3D; the Pass only in Gratis. */
  Object.defineProperty(WandBlatt.TILES ||= {}, 'ort', { configurable: true, enumerable: true, get: () => [
    ['Wände', 'walls', () => O.page('waende')], ['Ideen', 'ideas', () => O.page('ideen')], ['Projekte', 'projects', () => O.page('projekte')],
    ...(WandRoom.row(state, state.activeWallId) && !(window.Wand3D && Wand3D.active) ? [[WandRoomUI.whole() ? 'Nur diese' : 'Raum', 'room', away(() => press('btn-room-view'))]] : []),
    ['Sichern', 'backup', () => O.page('sichern')], ['Einstellen', 'settings', () => O.page('einstellungen')], ['Hilfe', 'try', () => O.page('hilfe')],
    ...(free() ? [['Pass', 'unlock', () => O.page('pass')]] : []),
  ] });

  blatt().TITLE.ort = () => { const n = state.project && state.project.currentProjectName; return !n || n === 'Unbenanntes Projekt' ? 'Dein Projekt' : n; };      // the long word for "no name yet" does not fit a phone on its side
  for (const [name, p] of Object.entries(O.PAGES)) blatt().PAGES[`${p[0]}/${name}`] = () => O.page(name);

  // ---- Marks from other parts --------------------------------
  /** Marks the pressed tone in place: another window may have changed it. */
  WandHome.toneMark = () => { for (const b of document.querySelectorAll('.home-tone [data-home]')) b.setAttribute('aria-pressed', String(b.dataset.home === `tone-${WandTone.get()}`)); };
  /** Is my plan saved? The header has no room for these words, and there is no button "Speichern" (job 39). */
  WandHome.savedMark = () => { const p = el('home-saved'), now = p && savedText(); if (p && p.textContent !== now) p.textContent = now; };

  document.addEventListener('blatt', () => { O.draw(); btn.setAttribute('aria-expanded', String(isOpen())); });
  new ResizeObserver(() => requestAnimationFrame(() => WandHome.fitSign())).observe(btn);
  O.draw();
  blatt().sync();
})();
