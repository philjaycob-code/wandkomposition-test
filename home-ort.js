window.WandOrt = window.WandOrt || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const O = WandOrt, el = id => document.getElementById(id), blatt = () => WandBlatt;
const LIST = el('project-manager-list'), FORM = el('frame-type-editor');      // lent to a page, and for a moment in no document
const btn = document.createElement('button');
btn.type = 'button'; btn.id = 'btn-ort'; btn.className = 'btn-ort'; btn.title = 'Wand, Idee und Projekt';
btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
btn.innerHTML = `<i aria-hidden="true"></i><em></em><b></b><span></span>${WandIcons.svg('down', 16)}`;
document.querySelector('.app-header h1').after(btn);
el('header-secondary').append(el('home-wall-pick'), el('home-idea-pick'));
const toWall = () => !WandRoomPage.on || WandRoomPage.leave() !== false;
O.open = function () {
if (WandRoomPage.on) { WandRoomPage.take(); if (!WandRoomPage.keep()) return false; }
if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true);
if (window.setEditMode && (getEditMode() === 'zones' || WandRoomPage.guest())) setEditMode('frames');
if (!isOpen()) hanging = blatt().route() === 'haengen';
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
return blatt().show('ort');
};
const isOpen = () => blatt().route() === 'ort';
let hanging = false;                                             // opened out of "Hängen": each letter says how many pictures hang there
btn.addEventListener('click', () => { if (isOpen()) { blatt().close(); btn.focus({ preventScroll: true }); } else O.open(); });
const row = (act, word, now = '', { bad, lock, icon, hold } = {}) => `<button type="button" class="hf-row" data-ort="${act}"${bad ? ' data-danger' : ''}>${icon && blatt().handy() ? WandIcons.svg(icon, 20) : ''}<span>${word}</span>${now ? `<small>${escHtml(now)}</small>` : ''}${hold ? '<small aria-hidden="true">Halten</small>' : ''}${lock ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 16)}</i>` : ''}</button>`;
const eyeStep = d => `<button type="button" class="hc-pm" data-ort="${d < 0 ? 'eye-less' : 'eye-more'}" aria-label="Augenhöhe ${d < 0 ? 'kleiner' : 'grösser'}">${WandIcons.svg(d < 0 ? 'minus' : 'plus', 18)}</button>`;
const turn = (act, word, on) => `<button type="button" class="hf-row" role="switch" aria-checked="${!!on}" data-ort="${act}"><span>${word}</span><i class="hf-switch" aria-hidden="true"></i></button>`;
const picks = (name, list) => `<h3 class="or-h">${name}</h3><div class="studs-seg or-picks" role="group" aria-label="${name}">${list.map(([act, word, on]) => `<button type="button" class="studs-opt" data-ort="${act}" aria-pressed="${!!on}">${word}</button>`).join('')}</div>`;
const rows = list => `<div class="or-rows">${list.filter(Boolean).join('')}</div>`;
const free = () => WandPlan.isFree();
const fresh = (act, name, lock) => _wiCard({ key: `+${act}`, cls: ' is-new', name, look: WandIcons.svg('plus', 24) + (lock ? `<b class="hs-tick is-lock">${WandIcons.svg('lock', 12)}</b>` : ''), attrs: `data-ort="${act}"${lock ? ` aria-label="${name}, mit Pass"` : ''}` });
const wall = () => WandWalls.active(state), room = () => { const w = wall(); return w && WandWalls.rooms(state).find(r => r.id === w.roomId); };
const wide = () => { const R = WandRoomPage.fromAbove() && WandRoomUI.sheet(); return !!R && !!R.wide; };
const lasts = new Map(), lastOf = id => { const at = WandWalls.wallsOf(state, id), r = WandWalls.rooms(state).find(q => q.id === id), ids = (r && r.row && r.row.wallIds) || []; return at.find(w => w.id === state.activeWallId) || at.find(w => w.id === lasts.get(id)) || at.find(w => w.id === ids[0]) || at[0]; };
O.lastOf = lastOf;
const hungOn = w => { const d = WandRoom.stateOf(state, w.id), m = WandMounting.get(d), all = d.frames || []; return all.length ? `${all.filter(f => m.hung[f.id] && !(m.hung[f.id].plan && m.hung[f.id].plan.left === WandMounting.OFF_WALL)).length} von ${all.length}` : ''; };
const ideaNow = () => { const l = WandVariants.list(state), i = l.findIndex(v => v.id === state.activeVariantId); return i < 0 ? 'Idee A' : WandHome.ideaName(l[i], i); };
const projectName = () => (state.project && state.project.currentProjectName) || 'Unbenanntes Projekt', projectId = () => state.project && state.project.currentProjectId;
const full = () => free() && WandProjects.getProjectIndex().length >= WandPlan.FREE.projects;      // plan.js says no to another one
const savedText = () => WandProjects.savedText() || (WandAutosave.on() ? 'Dein Plan wird von selbst gespeichert.' : '');
const tone = () => {
if (!window.WandTone || !WandTone.on()) return '';
const now = WandTone.get();
return `<div class="home-tone" role="group" aria-labelledby="home-tone-label"><span id="home-tone-label">Hell oder dunkel</span><div class="studs-seg">
      <button type="button" class="studs-opt" data-home="tone-light" aria-pressed="${now === 'light'}">Hell</button>
      <button type="button" class="studs-opt" data-home="tone-dark" aria-pressed="${now === 'dark'}">Dunkel</button>
      <button type="button" class="studs-opt" data-home="tone-device" aria-pressed="${now === 'device'}">Wie das Gerät</button></div></div>`;
};
const PASS = ['images', 'hang', 'export', 'walls', 'variants', 'projects', 'frames', 'wall'];
O.PAGES = {
waende: ['ort', 'Wände', false, {
cards: () => {
const all = WandWalls.rooms(state), V = WandRoomUI.drawing(), now = wide() ? null : room(), one = q => {
const w = q && lastOf(q.id), d = w ? WandRoom.stateOf(state, w.id) : state, name = q ? q.name : 'Raum 1';
return _wiCard({ key: `room-${q ? q.id : ''}`, now: !wide() && q === now, name, look: V ? V.small(q ? q.id : null, 132, 78) : _ruSmall(d, Math.min(100 / d.wall.width, 52 / d.wall.height)), attrs: `data-ort-room="${q ? escHtml(q.id) : ''}" data-insight="room-card" title="${escHtml(name)}"` });
};
const whole = V && all.length > 1 ? [_wiCard({ key: 'flat', now: wide(), name: 'Wohnung', look: V.smallFlat ? V.smallFlat(132, 78) : '', attrs: 'data-ort="flat" data-insight="flat-card"' })] : [];      // all rooms as they lie (job 69)
return [...whole, ...(all.length ? all.map(one) : [one(null)]), ...(all.length < WandWalls.MAX_ROOMS && WandWalls.list(state).length < WandWalls.MAX_WALLS ? [fresh('room-new', 'Neuer Raum', free())] : [])];
},
html: () => {
if (wide()) return '';                                       // no room is open there, so no wall is
const n = WandWalls.list(state).length, all = WandWalls.rooms(state), r = room(), here = WandHome.walls().filter(q => ['row', 'loose'].includes(q.part)), add = WandRoomUI.canAdd();
const cell = ({ wall: w, part }) => {
const letter = WandRoom.letter(state, w.id) || (here.length === 1 ? 'A' : ''), name = WandHome.wallName(w), hung = hanging ? hungOn(w) : null;
return `<button type="button" class="or-letter" data-ort-wall="${escHtml(w.id)}" data-insight="wall-letter" aria-label="${escHtml(name)}${hung ? `, ${hung} hängen` : ''}" title="${escHtml(name)}"${w.id === state.activeWallId ? ' aria-current="true"' : ''}><span>${escHtml(part === 'row' ? letter : letter || w.name)}</span>${hung ? `<small>${hung}</small>` : ''}</button>`;
};
const row1 = here.length ? here.filter(q => q.part === 'row') : [], alone = here.filter(q => q.part !== 'row'), only = !row1.length && alone.length < 2;      // one wall: it is "A"
const plus = add ? `<button type="button" class="or-letter is-new" data-ort="wall-new" aria-label="Neue Wand${free() ? ', mit Pass' : ''}" title="Neue Wand">${WandIcons.svg('plus', 20)}${free() ? `<b class="hs-tick is-lock">${WandIcons.svg('lock', 12)}</b>` : ''}</button>` : '';
const first = only ? [here.length ? cell(alone[0]) : `<button type="button" class="or-letter" data-ort-wall="" aria-label="Wand A" aria-current="true"><span>A</span></button>`] : row1.map(cell);
const lines = (list, most, per = Math.ceil(list.length / Math.ceil(list.length / most)) || 1) => (list.length ? `<div class="or-letters" role="group" aria-label="${most === 4 ? 'Wände' : 'Einzelne Wände'}" style="--per:${per};--rest:${per - ((list.length - 1) % per)}">${list.join('')}</div>` : '');
return `${lines([...first, ...(alone.length && !only ? [] : [plus])].filter(Boolean), 4)}${only ? '' : lines([...alone.map(cell), ...(alone.length ? [plus] : [])].filter(Boolean), 2)}`
+ rows([row('wall-rename', 'Wand umbenennen'), r && row('room-rename', 'Raum umbenennen', r.name),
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
html: () => { const n = WandVariants.list(state).length; return rows([n > 1 && row('idea-compare', 'Vergleichen', `${n} Ideen`), n && row('idea-rename', 'Umbenennen', ideaNow()), n > 1 && row('idea-delete', 'Idee löschen', '', { bad: true, hold: true })]); },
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
row('project-list', 'Alle Projekte'), projectId() && row('project-delete', 'Projekt löschen', '', { bad: true, hold: true })]),
after: loadPictures,
}],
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
html: () => `${tone()}${rows([row('nudge', 'Schritt der Pfeiltasten', WandUnits.screenLength(state.ui.nudge.smallCm)), row('tolerance', 'Prüftoleranz', `${el('tolerance-input').value} mm`), row('works', 'Werkliste'), turn('sound', 'Ton bei fertigem Plan', WandSpiel.sound()), window.WandInsight && turn('insight-on', 'Nutzung messen', WandInsight.allowed()), window.WandInsight && WandInsight.allowed() && row('insight', 'Bericht ansehen')])}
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
eigene: ['plus', 'Eigene Rahmen', true, {
html: () => {
const own = _whTypes(), begun = typeUp() && editingTypeId === null && ['fte-name', 'fte-short', 'fte-long'].some(k => FORM.querySelector(`#${k}`).value);
return `${own.length ? '' : '<p class="or-say">Ein Rahmen, den du öfter brauchst: einmal ausmessen, dann mit einem Tipp an die Wand.</p>'}${rows([row('type-new', 'Neuer Rahmentyp', begun ? 'Angefangen' : ''), row('list', 'Rahmenliste einlesen'),
...own.map(t => `<button type="button" class="hf-row" data-ort-type="${escHtml(t.id)}"><span>${escHtml(t.name)}</span><small>${escHtml(WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide))}</small></button>`)])}`;
},
}, true],
liste: ['plus', 'Rahmenliste', true, { html: () => WandFrameList.html(), gone: () => WandFrameList.leave() }, true],      // home-liste.js
typ: ['plus', 'Rahmentyp', true, {
html: () => (editingTypeId ? rows([row('type-copy', 'Kopie in dieses Projekt'), state.frameTypes.some(t => t.id === editingTypeId) && row('type-library', 'Kopie für alle Projekte')]) : ''),
node: () => FORM,
}, true],
farbe: ['wand', 'Aussehen', true, {
before: () => { all = _rpSame(); },
html: () => {
if (WandFloorPage.on()) return WandFloorPage.tabs() + WandFloorPage.html();
const now = state.wall.color || null, known = WandRoomPage.COLOURS.find(c => c[0] === now);
return `${WandFloorPage.tabs()}${blatt().handy() && _rpRow().length > 1 ? rows([row('tone-all', 'Für', toneAll() ? 'Alle Wände' : 'Diese Wand')]) : ''}<div class="or-dots" role="group" aria-label="Farbe">${WandRoomPage.COLOURS.map(([hex, name]) => `<button type="button" class="or-dot" data-ort-colour="${hex}" aria-label="${name}" title="${name}" aria-pressed="${hex === now}"><i style="--c:${hex}"></i></button>`).join('')}<button type="button" class="or-dot is-own" data-ort="tone-own" aria-label="Eigener Farbcode" title="Eigener Farbcode" aria-pressed="${!!now && !known}"><i${now && !known ? ` style="--c:${now}"` : ''}>${now && !known ? '' : WandIcons.svg('plus', 20)}</i></button></div>
          <h3 class="or-h" role="status">${known ? known[1] : now ? 'Eigene Farbe' : 'Noch keine Farbe'}</h3>${blatt().handy() ? '' : rows([row('tone-own', 'Farbcode', now ? WandColour.code(now) : '')]) + (_rpRow().length > 1 ? picks('Für', [['tone-here', 'Diese Wand', !toneAll()], ['tone-row', 'Alle Wände', toneAll()]]) : '')}`;
},
after: () => module('farbe'), gone: () => WandFloorPage.leave(),
}],
eigen: ['wand', 'Eigene Farbe', true, { html: () => '', after: () => module('eigen') }, true],
linien: ['wand', 'Linien', true, {
html: () => `<div class="hc-line"><label for="or-eye">${blatt().handy() ? `${WandIcons.svg('augenhoehe', 20)}Ab Boden` : 'Augenhöhe'}</label><span class="hc-value">${eyeStep(-1)}<input id="or-eye" ${WandUnits.figureAttrs(WandCentreLine.get(state))} aria-label="Augenhöhe ab Boden, für alle Wände">${WandUnits.compact() && WandUnits.isImperial() ? '' : `<span>${WandUnits.unitLabel()}</span>`}${eyeStep(1)}</span></div>`,
node: () => el('hc-lines'), after: () => WandCard._lined(),
}],
ansicht: ['wand', 'Ansicht', true, { html: () => rows([...[['images', 'Bilder'], ['drills', 'Bohrpunkte'], ['smart-spacing', 'Hilfen beim Schieben'], ['guides', 'Linien']].map(([id, word]) => turn(`see-${id}`, word, WandHome.sees(id))), turn('figures', 'Masse zeigen', WandHome._figures)]), node: () => el('view-menu') }],
staender: ['messen', 'Ständer', true, { html: () => `${WandStuds.cardsHtml() || '<p class="or-say">Hier steht, woran deine Bilder hängen, sobald ein Ständer gefunden ist und ein Bild an der Wand ist.</p>'}${rows([row('stud-find', 'Ständer suchen')])}` }],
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
          ${WandFind.can(WandFind.rows().find(r => r.key === 'haengen/hoehe:Laserlinie')) ? rows([row('laser-line', 'Laserlinie einstellen', '', { icon: 'linien' })]) : ''}${blatt().handy() && WandFind.can(WandFind.rows().find(r => r.key === 'haengen:Gerade?')) ? rows([row('level', 'Gerade?', '', { icon: 'gerade' })]) : ''}<p class="or-say is-small">Ein Laser-Distanzmesser zeigt keine Linie. Wähl dann „Wasserwaage“.</p>`;
},
}],
};
let all = false;                                                 // the next colour is for all walls of the row
const toneAll = O.toneAll = () => all && _rpRow().length > 1;
function paint(hex) {
const ids = toneAll() ? _rpRow() : [state.activeWallId], were = ids.map(_rpColour);
if (were.every(c => c === hex)) return;
if (window.WandFluss) WandFluss.next();                       // it flows from the field that was tapped (home-fluss.js)
Wand3D.setWallColor(hex, ids.length > 1 ? ids : false); refreshUI();
if (new Set(were).size > 1) WandImagePool.showUndoToast('Alle Wände haben jetzt diese Farbe.', () => undo(), 7000);
}
function module(name) {
const n = nodes[name], floor = WandFloorPage.on(), now = floor ? WandFloorPage.colour() : state.wall.color || WandHome.wallFill();
if (name === 'farbe') return;                                  // the code has a page of its own on every screen
let w = n.querySelector('.or-colour');
if (w && w._floor !== floor) { w.remove(); w = null; }
if (!w) { w = document.createElement('div'); w.className = 'or-colour'; w._floor = floor; n.append(w); }
if (w._now === now) return;
w._now = now;
const pull = floor ? WandFloorPage.tint : hex => { if (window.WandFluss) WandFluss.pull(hex); document.querySelector('#wall-svg .wall-board')?.setAttribute('fill', hex || WandHome.wallFill()); };      // while the finger is on it: only seen
if (w._colour) w._colour.set(now); else WandColour.mount(w, { value: now, label: floor ? 'Farbe des Bodens' : 'Farbe der Wand', onInput: pull, onDone: hex => { pull(null); w._now = hex; (floor ? WandFloorPage.paint : paint)(hex); }, onBack: () => pull(null) });
}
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
const home = q => { const a = [...q.attributes].find(x => /^data-(ort|home)/.test(x.name)); return a && `[${a.name}="${CSS.escape(a.value)}"]`; };
const box = document.createElement('template');
function swap(was, now) {
if (was.children.length !== now.children.length) { was.replaceChildren(...now.childNodes); return; }
const next = [...now.children];
[...was.children].forEach((e, i) => { const n = next[i]; if (e.outerHTML === n.outerHTML) return; if (e.className === 'or-rows' && n.className === 'or-rows') swap(e, n); else e.replaceWith(n); });
}
function fill(name) {
const n = node(name), p = O.PAGES[name][3], body = n.querySelector('.or-body'), html = p.html();
if (p.cards) _wiFill(n.querySelector('.hs-strip'), p.cards());
if (body._html !== html) {
const at = body.contains(document.activeElement) ? home(document.activeElement) : null;
box.innerHTML = body._html = html;
swap(body, box.content);
if (at) body.querySelector(at)?.focus({ preventScroll: true });
}
const lent = p.node && p.node();
if (lent && lent.parentElement !== n) { homes.set(lent, homes.get(lent) || lent.parentElement); n.append(lent); }
p.after?.();
}
O.lend = name => { fill(name); return node(name); };
O.page = function (name) {
const p = O.PAGES[name];
if (!p || (name === 'pass' && !free()) || (p[2] && !toWall())) return false;
if (name === 'pass') why = null;
if (p[0] === 'ort' && !isOpen() && WandRoomPage.fromAbove() && !O.open()) return false;      // led here from the room from above ("Räume"): that stays under it
p[3].before?.();
fill(name);
if (!blatt().page(p[0], p[1], node(name), { over: !!p[4], gone: p[3].gone || null, shown: name === 'farbe' && !blatt().handy() ? () => (WandFloorPage.on() ? 'Boden' : 'Farbe') : null })) return false;
fill(name);                                                    // what is only lent went back while the sheet changed
const strip = node(name).querySelector('.hs-strip'), now = strip && strip.querySelector('.hs-card:has([aria-current])');
if (now) { const r = now.getBoundingClientRect(), b = strip.getBoundingClientRect(); if (r.right > b.right - 16 || r.left < b.left) strip.scrollLeft += r.left - b.left - 16; }
return true;
};
const up = name => !!nodes[name] && nodes[name].isConnected && nodes[name].checkVisibility();
const covered = O.covered = () => WandHangMode.on() || !!WandDialogs.top() || !!document.querySelector('#wand-ask, #home-first, dialog[open]') || ['wand-quicklook-overlay', 'nudge-modal-overlay'].some(k => el(k)?.checkVisibility());
let why = null;                                                  // what was refused
O.pass = function (kind) {
const first = !!el('home-first')?.checkVisibility() && !WandHangMode.on() && !WandDialogs.top() && !el('wand-ask');      // the first start is a page of the same sheet: this one lies over it, and back leads there
if (!free() || (!first && covered())) return false;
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
O.newType = () => { if (typeUp() && editingTypeId === null) O.typeOpen(); else openNewTypeEditor(); };
O.typeOpen = () => { if (up('typ')) fill('typ'); else if (!covered() && O.types()) O.page('typ'); };
O.typeDone = () => {
if (up('typ')) blatt().back();
O.typesNew();
};
O.list = () => up('liste') || (!covered() && O.types() && O.page('liste'));
O.listDone = () => { if (up('liste')) blatt().back(); O.typesNew(); O.draw(); };
O.typesNew = () => {
const kinds = document.querySelector('#home-sheet .hs-kinds');
if (WandHome._sheet !== 'frames' || !kinds) return;
const now = document.createElement('template'), was = kinds.parentElement.querySelector('.hs-types');
now.innerHTML = _whSheet('frames');
const types = now.content.querySelector('.hs-types');
if (was) was.remove();
if (types) kinds.before(types);
};
O.rest = function () {
for (const [e, at] of homes) if (e.parentElement !== at && !(e.isConnected && e.parentElement.checkVisibility())) at.append(e);
};
const homes = new Map();
O.draw = function () {
O.rest();
const at = wall(), many = WandWalls.rooms(state).length > 1, up = WandRoomPage.fromAbove(), here = wide() ? 'Wohnung' : (room() || { name: 'Raum 1' }).name, letter = WandRoom.letter(state, state.activeWallId) || 'A';
if (at) lasts.set(at.roomId, at.id);
const name = up ? '' : many ? `, ${letter}` : `Wand ${letter}`, before = up || many ? here : '', idea = up ? '' : ideaNow(), say = [before, up ? 'von oben' : `Wand ${letter}`, idea].filter(Boolean).join(', '), [i, m, b, s] = btn.children, colour = WandHome.wallFill();
btn.toggleAttribute('data-wide', wide());
if (m.textContent !== before) m.textContent = before;
if (b.textContent !== name) b.textContent = name;
if (s.textContent !== idea) s.textContent = idea;
if (btn.getAttribute('aria-label') !== say) btn.setAttribute('aria-label', say);
if (btn._colour !== colour) i.style.background = btn._colour = colour;
if (state.drag) return;
for (const [n, e] of Object.entries(nodes)) if (e.isConnected && e.checkVisibility()) fill(n);
};
let wanted = '';
function loadPictures() {
const ids = [...new Set(WandVariants.allFrames(state).map(_vcImageId).filter(Boolean))].filter(id => !WandLocalImages.getCachedObjectUrl(id)), key = ids.join('|');
if (!key || wanted === key) return;
wanted = key;
WandLocalImages.preloadProjectImages(ids.map(imageId => ({ imageId }))).then(n => { if (n > 0) O.draw(); }).catch(err => console.warn('[Ort] Image preload failed:', err));
}
const press = id => el(id).click();
const away = f => () => { blatt().close(); f(); };               // it opens something of its own, or the wall has to be seen
const fasten = kind => () => { const f = WandMounting.get(state).fastener; if (!f || f.kind !== kind) { WandGuide.fastener(kind); refreshUI(); } };
const above = () => { if (blatt().below()) blatt().close(); else blatt().PAGES['messen/waende'](); };
const DO = {
'fast-nail': fasten('nail'), 'fast-screw': fasten('screw'),
'fast-hook': () => { if ((WandMounting.get(state).fastener || {}).kind !== 'hook') return WandFind.go('haengen/womit:Mass des Hakens'); },      // it counts once its length is measured: that form asks for it
'hook-size': () => WandFind.go('haengen/womit:Mass des Hakens'), 'by-level': () => WandGuide.setLeveling('level'), 'by-laser': () => WandGuide.setLeveling('laser'), level: () => WandFind.go('haengen:Gerade?'), 'laser-line': () => WandFind.go('haengen/hoehe:Laserlinie'),
'wall-new': () => { if (free()) WandPlan.allow('walls'); else away(() => WandRoomUI.addSide('right'))(); },
'wall-rename': () => _ruRename('wall'), 'room-rename': () => _ruRename('room'),
'room-new': () => {
if (WandRoomPage.on && !WandRoomPage.keep()) return;
const R = WandRoomUI.sheet();
if (R && R.behind) { if (free()) { WandPlan.allow('walls'); return; } above(); R.behind(); return; }      // from above it is asked behind which wall; only the full app puts a single wall somewhere
WandRoomPage.unchoose();
const made = createRoom();
if (!made || !WandRoomUI.sheet()) return;
blatt().PAGES['messen/waende']();
WandProjects._showToast(`${made.room.name} ist da.`);
}, flat: () => { above(); const R = WandRoomUI.sheet(); if (R) R.flat(); }, 'wall-clear': () => press('btn-clear'),
'wall-delete': () => deleteWall(state.activeWallId), 'room-delete': () => deleteRoom(room().id),
'idea-new': () => createVariant(), 'idea-rename': () => _wiRename(state.activeVariantId), 'idea-delete': () => deleteVariant(state.activeVariantId),
'idea-compare': () => WandHome.act('compare'),
'project-new': () => WandProjects.confirmDiscardChanges('Erstellen', r => { if (r !== 'cancel') { WandProjects.createNewProject(); O.draw(); } }),
'project-rename': () => WandProjects._pmRename(projectId()), 'project-copy': () => { WandAutosave.flush(); WandProjects._pmDuplicate(projectId()); },
'project-save-as': () => WandProjects.saveCurrentProjectAs(), 'project-list': () => WandProjects.openProjectManagerModal(),
'type-new': () => O.newType(), list: () => { O.list(); }, 'list-file': () => WandFrameList.pick(), 'list-example': () => WandFrameList.sample(), 'list-take': () => WandFrameList.take(), 'type-copy': () => { copyFrameTypeToProject(editingTypeId); WandProjects._showToast('Die Kopie ist in diesem Projekt.'); }, 'type-library': () => saveFrameTypeToUserLibrary(editingTypeId), 'project-delete': () => WandProjects._pmDelete(projectId()),
'save-now': () => WandProjects.saveNow(), 'save-file': () => WandProjects.exportProjectFile(), 'save-all': () => WandProjects.exportBackup(), 'save-open': () => WandProjects.importProjectFile(), 'save-tidy': () => WandProjects.cleanupUnusedImages(),
sound: () => WandSpiel.sound(!WandSpiel.sound()), 'insight-on': () => WandInsight.setConsent(!WandInsight.allowed()), insight: away(() => WandHome.act('part:insight')), nudge: () => openNudgeModal(),
tolerance: away(() => WandFind.go('ort/einstellungen:Prüftoleranz')), works: away(() => WandFind.go('ort/einstellungen:Werkliste')),
tour: away(() => WandHome.act('tour')), example: () => press('btn-load-example'),
'stud-find': () => WandFind.go('messen/material:Ständer suchen'),
'eye-less': () => setCentreLine(WandCentreLine.get(state) - 1, { cm: true }), 'eye-more': () => setCentreLine(WandCentreLine.get(state) + 1, { cm: true }),
...Object.fromEntries(['images', 'drills', 'smart-spacing', 'guides'].map(id => [`see-${id}`, () => WandHome.see(id)])),
'tone-all': () => { all = !toneAll(); }, 'tone-here': () => { all = false; }, 'tone-row': () => { all = true; }, 'tone-own': () => O.page('eigen'), figures: () => { if (!WandFull.wide()) blatt().close(); WandHome.act('figures'); },
};
function onTap(e) {
const b = e.target.closest('[data-ort], [data-ort-wall], [data-ort-room], [data-ort-idea], [data-ort-project], [data-ort-colour], [data-ort-type]');
if (!b) return;
const d = b.dataset;
if ('ortColour' in d) paint(d.ortColour);
else if ('ortType' in d) { if (typeUp() && editingTypeId === d.ortType) O.typeOpen(); else openTypeEditor(d.ortType); }      // half changed: goes on where it was
else if ('ortRoom' in d && blatt().below() && WandRoomUI.sheet() && WandRoomUI.sheet().visit) { if (!d.ortRoom || WandRoomUI.sheet().visit(d.ortRoom) !== false) blatt().close(); return; }      // from above the view goes there
else if ('ortRoom' in d) { const w = d.ortRoom && lastOf(d.ortRoom); if (w && w.id !== state.activeWallId) { WandRoomPage.unchoose(); WandRoomUI.go(w.id, true); } }      // without a word: the card, the letters and the header say it
else if ('ortWall' in d) {
const R = blatt().below() && WandRoomUI.sheet();             // from above: there it is chosen, and to be seen
if (R) { if (R.choose({ wall: d.ortWall || R.plan().walls[0].id }) !== false) blatt().close(); return; }
if (d.ortWall) WandRoomUI.go(d.ortWall);
}
else if ('ortIdea' in d) { if (d.ortIdea && d.ortIdea !== state.activeVariantId) switchVariant(d.ortIdea); }
else if ('ortProject' in d) { if (d.ortProject && d.ortProject !== projectId()) WandProjects._pmOpen(d.ortProject); }
else Promise.resolve(DO[d.ort]()).then(() => O.draw());      // some of it takes a moment: tidying, the answer to a question
O.draw();
}
Object.defineProperty(WandBlatt.TILES ||= {}, 'ort', { configurable: true, enumerable: true, get: () => [
['Wände', 'walls', () => O.page('waende')], ['Ideen', 'ideas', () => O.page('ideen')], ['Projekte', 'projects', () => O.page('projekte')],
...(WandRoom.row(state, state.activeWallId) && !(window.Wand3D && Wand3D.active) ? [[WandRoomUI.whole() ? 'Nur diese' : 'Raum', 'room', away(() => press('btn-room-view'))]] : []),
['Sichern', 'backup', () => O.page('sichern')], ['Einstellen', 'settings', () => O.page('einstellungen')], ['Hilfe', 'hilfe', () => O.page('hilfe')],
...(free() ? [['Pass', 'unlock', () => O.page('pass')]] : []),
] });
blatt().TITLE.ort = () => { const n = state.project && state.project.currentProjectName; return !n || n === 'Unbenanntes Projekt' ? 'Dein Projekt' : n; };      // the long word for "no name yet" does not fit a phone on its side
for (const [name, p] of Object.entries(O.PAGES)) blatt().PAGES[`${p[0]}/${name}`] = () => O.page(name);
blatt().PAGES['wand/boden'] = () => WandFloorPage.show(true);
WandHome.toneMark = () => { for (const b of document.querySelectorAll('.home-tone [data-home]')) b.setAttribute('aria-pressed', String(b.dataset.home === `tone-${WandTone.get()}`)); };
WandHome.savedMark = () => { const p = el('home-saved'), now = p && savedText(); if (p && p.textContent !== now) p.textContent = now; };
document.addEventListener('blatt', () => { O.draw(); btn.setAttribute('aria-expanded', String(isOpen())); });
new ResizeObserver(() => requestAnimationFrame(() => WandHome.fitSign())).observe(btn);
O.draw();
blatt().sync();
})();
