// ============================================================
// WANDKOMPOSITION — "Dein Raum": the room as a place of its own (job 32)
// ============================================================
// Zuhause and Gratis only; on every other page this file does nothing. "Raum" in the header leads here, and the page
// turns into a blueprint: header, bar and sheet are blue, the wall is a plan with what is built in; pictures and
// furniture are pale outlines and do not react. Under the "Farbe" of the walls their colours lie on the blueprint (`tinted`, job 56).
//
//   Einbauen tiles; one puts a window, an outlet … at the free place nearest to the middle and chooses it. A tap on the plan
//            chooses, too. Chosen: it glows yellow, is dragged and resized on the plan, and the sheet shows its figures
//            and the rest in at most three tabs in the head: its name (where it is, how large, how far from pictures), "Form", "Leitung" or
//            "Kaminzug", "Farbe". A niche has only the figures, an area its "Name". In the column the parts stand under each other. Under
//            its "Farbe" that thing stands on the blueprint as it looks, without lines and corners; the lock stays. The choice is the app's own (`state.ui.selectedZoneId`), so glow, focus, drag and
//            keys are the ones of the wall (zones-ui.js); it ends with the tab and with the room.
//            The rail ("Schiene", rail.js) is no zone: it is `wall.hanging`, goes over the whole wall and has one figure, "Ab Decke". So it is
//            chosen here (`railOn`) and not in `state.ui`; it goes only up and down (pulled, typed, by − and +, by the arrow keys), and "Entfernen" goes back to drilling.
//            The stairs ("Treppe", stairs-ui.js) are no zone either (`wall.type`, `wall.staircase`): chosen here as well (`stairsOn`), in three tabs: "Treppe" (its four
//            figures and what a step is then), "Richtung", "Podest" (and the handrail). Pulled, they go sideways. "Regel" leads to what is said about pictures above them.
//            The tile of a rail or of stairs that are there only chooses them; one wall has one of each.
//   Masse    the wall's width and height, with − and +, and what it is made of; cm or Zoll in the head. A figure counts when its field is left,
//            each is one step to undo. − and + here and at the rail: quick taps, or a finger that stays on it, are one step (`_rpSum`): so long
//            only the figure moves (and the line of the rail), the wall does not. It counts after a moment and before anything else is done.
//            Behind plasterboard are studs: the third tile leads to them, in four tabs in the head: "Wand" (what it is, wood or metal), "Suchen", "Gefunden",
//            "Abstand" (`WandRoomPage.page`; what is asked and saved is studs.js). Under "Suchen" a yellow line is pulled over the wall. It only looks:
//            pulled, typed, by − and + or by the arrow keys it is no step to undo and is not saved; "Hier ist einer" and "Doch keiner" are one each. "Unklar" leads to knocking.
//   Decke    four drawn tiles: straight, low on the left, low on the right, a gable. With a slope they are flatter and below them stand where it begins, how
//            high its low end is, its angle (reckoned; typed, it changes the low end) and how far pictures stay away. Nothing on the wall is moved: what sticks
//            into the slope now is named. "Gerade" takes only the slope away; a niche is a thing of its own and stays.
//   Wände    one place in the bar, two tabs in its head (job 56): "Anordnung", how they stand, and "Farbe". Inside they are two parts, 'wand' and 'farbe'.
//   · Farbe  "Alle", A, B … (`all`; only with joined walls, and only those of this room), warm white and twelve tones (`COLOURS`), one of one's own as a page (colour.js:
//            while the finger is on it only the wall on screen changes, let go is one step to undo). The name of what is in force stands in the head. Every
//            time it opens it is decided anew whom the next colour is for: all when they have one colour, else the open wall. What is in there is written once;
//            what is chosen is drawn into it (`_rpToneDraw`), so nothing is written anew under a finger. A wall without a colour has none chosen. Never locked.
//   · Anordnung  every wall of the row as a small picture in one scale, a "+" at both ends, the angle between two of them. A tap opens a wall, the room stays.
//            "+" adds a wall at once, or offers what else is possible: a wall that stands alone, closing the room. A wall with its own size, a corner
//            (angle, take a wall off) and pictures across it are pages in here (room-ui.js `_sheet`). Adding and those pictures go in the locked room, too.
//   Fokus    makes what is chosen large; under "Masse" also the line, under "Decke" the slope (`aim`). "Voriges" and "Nächstes" (#rp-walk) lead on (`_rpNext`).
//   figures  are typed, or pulled sideways in their field (figure-pull.js, `_rpPullBegin`): under "Einbauen" and "Decke". The wall's size and the studs have − and +.
//   bar      Einbauen, Masse, Decke, Wände (inside #home-dock, so the wall's room is counted as always)
//   sheet    #room-page. Upright one tab at a time, always 224 px: head 48, content 160 (it scrolls), edge 16.
//            On its side and on a computer a column with all four, one under the other; a tab leads to its part. What is chosen stays chosen while
//            the wall's size, its material and the ceiling are used below it (`_rpUse`): nothing moves under the finger. Also in a
//            low window with a mouse (WandRoomPage.LOW), where header, sheet and bar would leave nothing of the wall.
//   measured  There is no lock (job 107). A figure is typed or stepped and counts at once, with undo; a finger moves nothing that is
//            measured (`held`), only what was just put in, until it has a figure. Keys are deliberate, they always work.
//   guest    On a computer a click on something built in opens its page in "Gestalten", too (job 109): the wall stays the wall with its pictures and the
//            column stays pale. `on` goes on meaning "in Messen", and only that: the plan, the resting pictures, the blue, the bar. `guest()` says that a
//            built-in thing is chosen outside; `live()` is either of the two, for what is about the chosen thing itself (its figures, keys, undo, saving).
//            It is no state of its own but follows from the choice, so the two can never say something different.
//   out      "Gestalten", Escape, "Aufhängen", "•••", or the back gesture: one entry in the browser's history per visit
//
// What the tabs hold is written here and in room-ui.js. It is in the document only
// while the room is open, so no id stands twice. Nothing here is saved.
// ============================================================

window.WandRoomPage = window.WandRoomPage || {};

WandRoomPage.on = false;
WandRoomPage.tab = 'masse';
WandRoomPage.mark = null;                   // the side in "Wände" that a tap on the wall led here for
WandRoomPage.part = 'mass';                 // which part of the chosen thing: 'mass', 'form', 'lane', 'name', 'farbe'; of the stairs 'mass', 'way', 'landing', 'rule'
WandRoomPage.own = false;                   // "Eigene Farbe" of the chosen thing instead of the ready-made ones
WandRoomPage.tones = 'farben';              // under the "Farbe" of the walls: 'farben', the ready-made ones, or 'eigen', one of one's own (a page of its own; in the column both are there)
WandRoomPage.all = false;                   // there: is the next colour for all joined walls? Never saved; decided anew whenever "Farbe" opens (`_rpDecide`)
WandRoomPage.wide = false;                  // there, after a tap on "Alle": the whole row is in view (room-ui.js `whole`)
WandRoomPage.sub = 'wand';                  // which of the two parts of "Wände" has their one place in the column: 'wand' or 'farbe'
WandRoomPage.face = 'size';                 // phone and tablet (job 110): "Grösse" and "Material" are two places of the menu over the one tab 'masse': 'size' or 'material'
const _rpHandy = () => !!(window.WandMenue && WandMenue.on && WandMenue.on());
/** What the open page of the room is, as the places of the menu know it (WandBlatt.at). */
WandRoomPage.where = () => (WandRoomPage.tab === 'masse' && _rpHandy() ? WandRoomPage.face : WandRoomPage.tab);
/** Is the wall drawn as a blueprint? All of the room is one (job 56): the colours, too, are seen on it (`tinted`, `coloured`). */
WandRoomPage.plan = () => WandRoomPage.on;
/** Is the colour of the chosen thing in use? Then that thing stands in the drawing as it looks, in a glow, without lines and corners, and no key moves it. */
WandRoomPage.coloured = () => WandRoomPage.on && WandRoomPage.part === 'farbe' && (WandRoomPage.thing() || {}).id === _rpChosen;
/** Do the walls show their colours on the blueprint? Then nothing on them can be chosen, moved or measured; a tap on a wall means that wall. */
WandRoomPage.tinted = () => WandRoomPage.on && WandRoomPage.tab === 'farbe';
/** "Anordnung" shows the walls from above (job 55, room-ui.js `fromAbove`), all other tabs the open wall from the front. */
WandRoomPage.fromAbove = () => WandRoomPage.on && WandRoomPage.tab === 'wand';
const _rpHands = () => WandRoomPage.plan() && !WandRoomPage.tinted();

/** Can something built in be chosen on the wall of "Gestalten"? On a computer, where its page has the column; not in 3D. Elsewhere a message says where it is changed (zones-ui.js). */
WandRoomPage.hosts = () => !WandRoomPage.on && !!window.WandBlatt && !(window.Wand3D && (Wand3D.active || Wand3D.wanted()));
/** Is one chosen there now? */
WandRoomPage.guest = () => WandRoomPage.hosts() && !!WandRoomPage.thing();
/** Is this about something built in or the room: in "Messen", or a guest in "Gestalten"? */
WandRoomPage.live = () => WandRoomPage.on || WandRoomPage.guest();
/** The built-in thing that is chosen, in the room or as a guest, or null. */
WandRoomPage.thing = () => ((WandRoomPage.on || WandRoomPage.hosts()) && getEditMode() === 'zones' && WandZones.list(state).find(z => z.id === state.ui.selectedZoneId && WandZones.builtIn(z))) || null;
/** What is drawn first on the plan: furniture, then what is built in, the larger behind the smaller. */
WandRoomPage.order = zones => [...zones].sort((a, b) => WandZones.builtIn(a) - WandZones.builtIn(b) || b.width * b.height - a.width * a.height);

const _rpEl = id => document.getElementById(id);
/** A low window with a mouse (a computer zoomed to 200 %): the bar stays below, but the sheet stands beside the wall. The same line as in theme-home.css. */
WandRoomPage.LOW = 'not all';      // no window has it any more (job 110): everything that is no computer has the page above the menu
/** Are all four parts in a column beside the wall now? */
WandRoomPage.column = () => (!!window.WandFull && WandFull.sideways()) || matchMedia(WandRoomPage.LOW).matches;

// ---- Measured stays (job 107) ---------------------------------
// There is no lock: a figure is typed or stepped and counts at once, with undo. A finger moves nothing that is measured. What was just put
// in has no measure yet, so it can be pulled to its place until a figure of its place, or of its size, is given. Kept in memory only:
// after a reload everything counts as measured, for nothing in the plan says how a place came about.

const _rpFresh = { place: new Set(), size: new Set() };
const _rpHeldKey = id => (id === 'rail' || id === 'stairs' ? `${id}|${state.activeWallId}` : id);
/** Does it stay when a finger pulls? `id`: of a built-in thing, 'rail', 'stairs', or anything else that is only typed. `what`: 'place' or 'size'. */
WandRoomPage.held = (id, what = 'place') => WandRoomPage.live() && !_rpFresh[what].has(_rpHeldKey(id));
const _rpNew = id => { for (const q of Object.values(_rpFresh)) q.add(_rpHeldKey(id)); };
const _rpGiven = (id, what) => { _rpFresh[what].delete(_rpHeldKey(id)); };
/** Which of the two a figure of a built-in thing belongs to; null: neither, it may always be pulled. */
const _rpWhat = f => (['left', 'right', 'top', 'bottom'].includes(f) ? 'place' : ['width', 'height', 'depth'].includes(f) ? 'size' : null);

/** Somebody pulled at what is measured: say how it is changed, and let its first figure glow. */
WandRoomPage.no = function () {
  showRuleToast('Gemessen. Zum Ändern die Zahl antippen.');
  const i = document.querySelector('#room-page .rp-pane[data-on] .rp-fig-in input'), box = i && i.closest('.rp-fig-in');
  if (!box || !box.animate || !box.checkVisibility()) return;
  for (const a of box.getAnimations()) a.cancel();                            // once more from the start
  box.animate([{ boxShadow: '0 0 0 0 transparent' }, { boxShadow: '0 0 16px 3px var(--glow)', offset: 0.3 }, { boxShadow: '0 0 0 0 transparent' }], { duration: 900, easing: 'ease-out' });
};
/** What is measured is protected without a lock. Asked for by specs of before. */
WandRoomPage.setOpen = () => true;

// ---- "Einbauen" ----------------------------------------------

/** The tiles in three rows with a name (job 90): [what is added, its word, its sign]. A kind of zones.js, a model of furniture.js, the stairs, or the rail. */
WandRoomPage.TILE_ROWS = [
  ['Öffnungen', [['window', 'Fenster', 'window'], ['door', 'Tür', 'door'], ['niche', 'Nische', 'niche'], ['stairs', 'Treppe', 'stairs']]],
  ['Technik', [['outlet', 'Steckdose', 'outlet'], ['switch', 'Schalter', 'switch'], ['heizkoerper', 'Heizkörper', 'radiator'], ['lavabo', 'Lavabo', 'basin']]],
  ['Weiteres', [['cheminee', 'Cheminée', 'fireplace'], ['rail', 'Schiene', 'rail'], ['no-drill', 'Nicht bohren', 'no-drill'], ['custom', 'Frei halten', 'keep-free']]],
];

const _rpTile = ([k, name, icon]) =>
  `<button type="button" class="rp-tile" data-built-add="${k}" aria-label="${WandZones.isArea({ kind: k }) ? `Fläche „${name}“ einzeichnen` : (k === 'rail' && WandRail.isRail(state)) || (k === 'stairs' && WandStairs.on()) ? `${name} auswählen` : `${name} einbauen`}">${WandIcons.svg(icon, 22)}<span>${name}</span></button>`;
const _rpTiles = () => WandRoomPage.TILE_ROWS.map(([title, tiles]) => `<div class="rp-kind" aria-hidden="true">${title}</div><div class="rp-tiles" role="group" aria-label="${title}">${tiles.map(_rpTile).join('')}</div>`).join('');

const _RP_PLACE = ['left', 'right', 'top', 'bottom', 'width', 'height'];      // WandZones.place
const _rpUnit = () => (WandUnits.compact() && WandUnits.isImperial() ? '' : WandUnits.unitLabel());      // feet and inches carry their own signs
/** The attributes of a length's field in here: a text field in cm, too (what is no figure is answered, a number field would only be empty). Feet and inches need
 *  the full keyboard, the figure pad of a phone has no ′, ″ and /; `data-figure` says it is a figure all the same, as in WandUnits.figureAttrs. The studs write inches with a point and read both (WandStuds.kind). */
const _rpFigure = cm => `type="text" ${WandUnits.tape() ? 'inputmode="text" data-figure' : 'inputmode="decimal"'} autocomplete="off" value="${escHtml(WandUnits.formatInputValue(cm))}"`;
const _rpCm = (attr, label, cm) => `<label class="rp-fig"><span>${label}</span><span class="rp-fig-in"><input ${_rpFigure(cm)} ${attr}>${_rpUnit() ? `<i>${_rpUnit()}</i>` : ''}</span></label>`;

/** A limit is named, and a pulled figure written, rounded to an eighth of an inch or a tenth of a cm: as it stands there it is taken, and means the limit. */
const _rpNear = () => (WandUnits.tape() ? 0.17 : 0.051);
const _rpFit = (cm, [lo, hi]) => { const at = v => Math.abs(cm - v) <= _rpNear(); return at(lo) && (cm < lo || WandUnits.tape()) ? lo : at(hi) && (cm > hi || WandUnits.tape()) ? hi : cm; };

/**
 * The figures of the chosen thing: where it is above, how large it is below. Only x, y, width and height are saved; right, ceiling and floor are
 * reckoned (WandZones.sides). A door stands on the floor: no height above it, unless it does not stand there, or the wall has stairs (it may be on the landing).
 */
function _rpFigures(z) {
  const s = WandZones.sides(z, state.wall), f = (k, label, cm) => _rpCm(`data-built-f="${k}"`, label, cm);
  const niche = z.kind === 'niche', door = z.kind === 'door', stands = door && !WandStairs.on() && Math.abs(s.bottom) <= 0.05;
  const row = l => `<div class="rp-row is-${l.length}">${l.join('')}</div>`;
  const place = [f('left', 'Links', s.left), f('right', 'Rechts', s.right), ...(door ? [] : [f('top', s.slope ? 'Bis Schräge' : 'Bis Decke', s.top)]), ...(stands ? [] : [f('bottom', 'Bis Boden', s.bottom)])];
  const size = [f('width', 'Breite', z.width), f('height', 'Höhe', z.height), ...(niche ? [f('depth', 'Tiefe', z.niche.depthCm)] : z.furniture ? [f('depth', 'Tiefe', z.furniture.depthCm)] : [])];
  size.push(niche ? `<label class="rp-fig"><span>Bilder darin</span><span class="rp-fig-in is-yes"><input type="checkbox" data-built-f="pictures"${z.niche.pictures ? ' checked' : ''}><b>${z.niche.pictures ? 'Ja' : 'Nein'}</b></span></label>`
    : f('clearance', 'Bildabstand', z.clearanceCm || 0));
  return `<div class="rp-figs"${WandUnits.compact() && WandUnits.isImperial() ? ' data-tape' : ''} role="group" aria-label="Masse">${row(place)}${row(size)}</div>`;
}

/** A line drawing for a tile; `n`: the size of its grid. */
const _rpLine = (d, n = 24, size = 24) => `<svg viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${n / 16}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/** The forms of a window and a door (WandFurniture.OPENINGS): a word that fits a tile, and what it looks like. */
const _RP_FORMS = {
  window: { glatt: ['Glatt', 'M7 5h18v22H7zM16 5v22'], sprossen: ['Sprossen', 'M7 5h18v22H7zM16 5v22M7 12.3h18M7 19.6h18'], oberlicht: ['Oberlicht', 'M7 5h18v22H7zM7 12h18M16 12v15'], bogen: ['Bogen', 'M7 27V14a9 9 0 0 1 18 0v13zM16 5v22'] },
  door: { kassette: ['Füllung', 'M8 3h16v26H8zM12 7h8v7h-8zM12 18h8v7h-8z'], glatt: ['Glatt', 'M8 3h16v26H8zM20.5 16v1'], glas: ['Glas', 'M8 3h16v26H8zM12 7h8v12h-8z'], balkon: ['Balkon', 'M8 3h16v26H8zM11 6h10v20H11z'], schiebe: ['Schiebe', 'M4 5h24v23H4zM17 5v23M15 5v23M7 17h4M9 15l-2 2 2 2'] },
};
const _RP_LANES = { vertical: '<path d="M12 3v18" stroke-dasharray="3 2.5"/><rect x="9" y="9" width="6" height="6" rx="1"/>', both: '<path d="M12 3v18M3 12h18" stroke-dasharray="3 2.5"/><rect x="9" y="9" width="6" height="6" rx="1"/>', none: '<rect x="9" y="9" width="6" height="6" rx="1"/><path d="m5 19 14-14"/>' };

/** One choice as a tile: `field` and `v` as `updateZoneField` (zones-ui.js) takes them. */
const _rpPick = (field, v, on, html) => `<button type="button" class="rp-pick" data-built-set="${field}" data-v="${v}" aria-pressed="${on}">${html}</button>`;

/** "Form": model, sashes, glass (where there is any), and the side a single door is hinged on. */
function _rpForm(z, look) {
  const o = WandFurniture.OPENINGS[z.kind], [min, max] = WandFurniture.sashRange(z.kind, look.design), words = _RP_FORMS[z.kind];
  const few = (name, field, list, now) => `<div class="rp-few" role="group" aria-label="${name}" style="--n:${list.length}"><span aria-hidden="true">${name}</span><div>${list.map(([v, t]) => _rpPick(field, v, v === now, t)).join('')}</div></div>`;
  return `<div class="rp-form"><div class="rp-forms is-${o.designs.length}" role="group" aria-label="Modell">${o.designs.map(([id, long]) => _rpPick('look:design', id, id === look.design, `${_rpLine(`<path d="${words[id] ? words[id][1] : words.glatt[1]}"/>`, 32, 36)}<span>${words[id] ? words[id][0] : long}</span>`)).join('')}</div>
    <div class="rp-fews">${few('Flügel', 'look:sashes', Array.from({ length: max - min + 1 }, (_, i) => [min + i, min + i]), look.sashes)}${WandFurniture.hasGlass(z.kind, look.design) ? few('Glas', 'look:glass', [['klar', 'Klar'], ['matt', 'Matt']], look.glass) : ''}${z.kind === 'door' && look.sashes === 1
      ? few('Anschlag', 'look:hinge', [['left', 'Links'], ['right', 'Rechts']], look.hinge) : ''}</div></div>`;
}

/** "Leitung" or "Kaminzug": where the cable or the flue may run in the wall. */
function _rpLane(z) {
  const flue = WandZones.isFlue(z), now = flue && z.cables !== 'none' ? 'vertical' : z.cables || 'vertical';      // "both", said about a lamp before, means one flue
  const list = flue ? [['vertical', 'Bis zur Decke'], ['none', 'Keiner hier']] : [['vertical', 'Senkrecht'], ['both', 'Auch quer'], ['none', 'Keine hier']];
  return `<div class="rp-lane"><div class="rp-row is-${list.length}" role="group" aria-label="${flue ? 'Kaminzug in der Wand' : 'Leitung in der Wand'}">${list.map(([v, t]) => _rpPick('cables', v, v === now, `${_rpLine(_RP_LANES[v], 24, 30)}<span>${t}</span>`)).join('')}</div>
    <p>${flue ? 'Vermutung, kein Messwert: vor dem Bohren klären, wo er verläuft, am besten mit einer Fachperson.' : 'Vermutung, kein Messwert: vor dem Bohren mit einem Ortungsgerät prüfen.'}</p></div>`;
}

/** "Farbe": six ready-made ones, the same for all of them, and one of one's own. A colour that is none of the six (a wood of before, a form's first colour) is shown there and stays until another is tapped. */
function _rpTones(z) {
  const now = zoneColourOf(z), list = WandFurniture.coloursFor('window'), own = !list.some(c => c.hex === now);
  if (WandRoomPage.own) return `<div class="rp-own"><div class="rp-own-box"></div><button type="button" class="rp-sign" data-built-own="back" aria-label="Zurück zu den fertigen Farben" title="Zurück">${_rpLine('<path d="m14 6-6 6 6 6"/>')}</button></div>`;
  return `<div class="rp-tones" role="group" aria-label="Farbe">${list.map(c => `<button type="button" class="rp-pick" data-colour="${c.hex}" aria-pressed="${c.hex === now}"><i style="--c:${c.hex}"></i><span>${escHtml(c.label)}</span></button>`).join('')}<button type="button" class="rp-pick is-own" data-built-own="open" aria-pressed="${own}"><i${own ? ` style="--c:${now}"` : ' class="is-empty"'}>${own ? '' : _rpLine('<path d="M12 5v14M5 12h14"/>', 24, 18)}</i><span>Eigene Farbe</span></button></div>`;
}

/** What can be set about the chosen thing, in parts: [id, word, content]. The first is called like the thing. */
function _rpParts(z) {
  if (window.WandDinge && WandDinge.on()) return WandDinge.built(z);             // phone and tablet: lines as wide as the page (home-dinge.js)
  const look = WandFurniture.openingOf(z), out = [['mass', z.label, _rpFigures(z)]];
  if (look) out.push(['form', 'Form', _rpForm(z, look)]);
  if (WandZones.kindOf(z).cables) out.push(['lane', WandZones.isFlue(z) ? 'Kaminzug' : 'Leitung', _rpLane(z)]);
  if (WandZones.isArea(z)) out.push(['name', 'Name', `<label class="rp-name"><span>Name</span><input type="text" data-built-f="label" aria-label="Name" maxlength="60" autocomplete="off" value="${escHtml(z.label)}"></label><p class="rp-say">So nennt die App diese Fläche, zum Beispiel in Meldungen.</p>`]);
  if (zoneColourOf(z)) out.push(['farbe', 'Farbe', _rpTones(z)]);
  return out;
}

/** The signs in the head of what is chosen: take it away, and close. */
const _rpSigns = off => `<button type="button" class="rp-sign" ${off} aria-label="Entfernen" title="Entfernen">${WandIcons.svg('trash', 20)}</button>
    <button type="button" class="rp-sign" data-built-close aria-label="Schliessen" title="Schliessen">${WandIcons.svg('close', 18)}</button>`;

/** − and + beside a figure (`_RP_PM`). The one that leads no further says so. */
const _rpPm = (what, dir, label) => (`<button type="button" class="rp-pm" data-rp-step="${what}:${dir}"${_rpEnd(what, _RP_PM[what].at(), dir) ? ' aria-disabled="true"' : ''} aria-label="${label} ${dir < 0 ? 'kleiner' : 'grösser'}">${_rpLine(dir < 0 ? '<path d="M6 12h12"/>' : '<path d="M12 6v12M6 12h12"/>')}</button>`);

/**
 * The stairs in their tabs: the same figures, answers and sentences as in their sheet (stairs-ui.js), which the Galerie keeps. "Regel" is no tab, there are three already:
 * a button leads there and a sign back, in the column it stands below the others. Old stairs without a counted number of steps say that it is assumed.
 */
function _rpStairParts() {
  if (window.WandDinge && WandDinge.on()) return WandDinge.stairs();
  const f = WandStairs.figures(), says = WandStairs.says(f), way = (v, word, d) => _rpPick('stairs:right', v, (v === 'yes') === f.right, `${_rpLine(`<path d="${d}"/>`, 24, 30)}<span>${word}</span>`);
  const yes = (word, k, on) => `<div class="rp-few" role="group" aria-label="${word}" style="--n:2"><span aria-hidden="true">${word}</span><div>${_rpPick(`stairs:${k}`, 'yes', on, 'Ja')}${_rpPick(`stairs:${k}`, 'no', !on, 'Nein')}</div></div>`;
  const noted = 'Das Podest ist vermerkt. Auf dem Plan ist es noch nicht zu sehen.';      // beside the handrail, where there is one: under it nobody would see it
  const cm = (k, label, more) => _rpCm(`data-built-f="stairs:${k}" aria-description="${more}"`, label, f[k]);
  return [['mass', 'Treppe', `<div class="rp-figs"${WandUnits.compact() && WandUnits.isImperial() ? ' data-tape' : ''} role="group" aria-label="Masse"><div class="rp-row is-4">${cm('left', 'Ab links', 'Dort beginnt die Treppe')}${cm('length', 'Länge', 'Am Boden gemessen')}${cm('rise', 'Höhe', 'Vom Boden bis zur obersten Stufe. Die Stufen werden neu gezählt')}
      <label class="rp-fig"><span>Stufen</span><span class="rp-fig-in"><input type="text" inputmode="numeric" autocomplete="off" value="${f.steps}" data-built-f="stairs:steps" aria-description="So viele Stufen. Die Höhe bleibt"></span></label></div></div>
      <div class="rp-stair"><p class="rp-say">${says.step}.${state.wall.staircase.steps ? '' : ' Die Zahl der Stufen ist angenommen.'}${says.odd ? ` <b>${says.odd}</b>` : ''}</p><button type="button" class="rp-go" data-part-go="rule" aria-label="Regel für Bilder über der Treppe">Regel</button></div>`],
  ['way', 'Richtung', `<div class="rp-lane"><div class="rp-row is-2" role="group" aria-label="Wohin steigt sie?">${way('yes', 'Nach rechts', 'M3 20h4.5v-4.5H12V11h4.5V6.5H21')}${way('no', 'Nach links', 'M21 20h-4.5v-4.5H12V11H7.5V6.5H3')}</div><p>So steigt die Treppe, wenn du vor der Wand stehst.</p></div>`],
  ['landing', 'Podest', `<div class="rp-form"><div class="rp-fews">${yes('Podest', 'landing', f.landing)}${yes('Handlauf', 'handrail', f.handrail)}</div>${f.handrail ? `<div class="rp-figs"${WandUnits.compact() && WandUnits.isImperial() ? ' data-tape' : ''}><div class="rp-row is-2">${cm('handrailCm', 'Höhe Handlauf', 'Über den Stufen gemessen')}<p class="rp-say">${f.landing ? noted : `Über den Stufen gemessen. Üblich sind ${WandUnits.screenLength(WandStairs.HANDRAIL_CM)}.`}</p></div></div>` : ''}
      ${f.handrail ? '' : f.landing ? `<p class="rp-say">${noted}</p>` : '<p class="rp-say">Mit einem Handlauf an dieser Wand hängen Bilder höher.</p>'}</div>`],
  ['rule', '', `<div class="rp-rule" role="group" aria-labelledby="rp-rule-name"><div><button type="button" class="rp-sign" data-part-go="mass" aria-label="Zurück zur Treppe" title="Zurück">${_rpLine('<path d="m14 6-6 6 6 6"/>')}</button><div><h3 id="rp-rule-name" tabindex="-1">Bilder über der Treppe</h3><span>Faustregel, keine Norm</span></div></div>
    <p class="rp-say">${says.rules.join(' ')}</p><p class="rp-say">${says.tip}</p></div>`]];
}

/** What is chosen, in parts: [head, content, name]. `off`: what its bin does. A rule is no tab. */
function _rpWhole(parts, label, off) {
  const tabs = parts.filter(p => p[0] !== 'rule'), many = tabs.length > 1, tab = id => many && id !== 'rule';
  return [`${many ? `<div class="rp-parts" role="tablist" aria-label="${escHtml(label)}">${tabs.map(([id, word]) => `<button type="button" role="tab" id="room-part-${id}" data-built-part="${id}" aria-controls="room-part-${id}-box">${escHtml(word)}</button>`).join('')}</div>` : ''}
    ${_rpSigns(off)}`,
  parts.map(([id, word, html], i) => `<div class="rp-part" data-part="${id}" id="room-part-${id}-box"${tab(id) ? ` role="tabpanel" aria-labelledby="room-part-${id}"` : ''}>${i && word ? `<h3>${escHtml(word)}</h3>` : ''}${html}</div>`).join(''), label];
}

/** What is said below the height of the rail, in the measure of the field (DM-6). */
function _rpRailText() {
  const k = WandRail.slope(state), len = cm => (WandUnits.tape() ? WandUnits.feetInches(cm) : WandUnits.formatLength(cm, 1)), hang = 'Die Bilder hängen an Seilen und brauchen keine eigenen Löcher.';
  if (!k) return `Die Schiene geht über die ganze Wand. ${hang}`;
  const room = k.from < 0.05 && k.to > state.wall.width - 0.05 ? '' : k.to - k.from < 1 ? ' So hoch oben ist an dieser Wand kein Platz für die Schiene.' : ` So hoch ist die Wand nur von ${len(k.from)} bis ${len(k.to)} ab links.`;
  return `Gemessen ab der höchsten Stelle der Decke. Vom Boden sind es ${len(k.floorCm)}.${room} ${hang}`;
}

/** The parts of the chosen thing, in their order, whatever is drawn at the moment (home-blatt.js: they are its tiles). */
WandRoomPage.parts = () => { const z = WandRoomPage.thing(); return (z ? _rpParts(z) : WandRoomPage.stairsOn() ? _rpStairParts() : []).map(p => p[0]); };

function _rpEin() {
  const z = WandRoomPage.thing();
  if (WandRoomPage.railOn() && window.WandDinge && WandDinge.on()) return [_rpSigns('data-rail-off'), `<div class="rp-part" data-part="mass">${WandDinge.rail()}</div>`, 'Schiene'];
  if (WandRoomPage.railOn()) return [_rpSigns('data-rail-off'), `<div class="rp-part" data-part="mass"><div class="rp-figs"${WandUnits.compact() && WandUnits.isImperial() ? ' data-tape' : ''} role="group" aria-label="Masse"><div class="rp-step">${_rpPm('rail', -1, 'Ab Decke')}${_rpCm('data-built-f="rail"', 'Ab Decke', WandRail.get(state).railYCm)}${_rpPm('rail', 1, 'Ab Decke')}</div></div>
    <p class="rp-say is-under" data-rail-say>${_rpRailText()}</p></div>`, 'Schiene'];
  if (WandRoomPage.stairsOn()) return _rpWhole(_rpStairParts(), 'Treppe', 'data-stairs-off');
  if (!z) return ['', _rpTiles(), _rpHandy() ? 'Was kommt dazu?' : 'Einbauen'];
  return _rpWhole(_rpParts(z), z.label, `data-zone-delete="${escHtml(z.id)}"`);
}

/** Which part is the current one. Not in the HTML, so going to another writes nothing anew (a press in the column would lose its click). And the colour module shows what is in force. */
function _rpPartDraw() {
  const pane = _rpEl('room-pane-ein'), box = pane.querySelector('.rp-own-box'), z = WandRoomPage.thing();
  if (pane.querySelector('.rp-part') && !pane.querySelector(`.rp-part[data-part="${WandRoomPage.part}"]`)) WandRoomPage.part = 'mass';      // the computer has other parts than a phone
  for (const p of pane.querySelectorAll('.rp-part')) p.toggleAttribute('data-on', p.dataset.part === WandRoomPage.part);
  for (const b of pane.querySelectorAll('[data-built-part]')) { const on = b.dataset.builtPart === (WandRoomPage.part === 'rule' ? 'mass' : WandRoomPage.part); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  if (box && z) zoneOwnColour(box, z.id);                                      // zones-ui.js: it knows the thing, not the room
  const said = _rpEl('rp-said'), odd = WandRoomPage.stairsOn() ? WandStairs.says().odd : '';
  if (said && said.textContent !== odd) said.textContent = odd;               // for a screen reader: the sentence in the tab is written anew with it, so nothing would be spoken
}

/** To another part of the chosen thing. `quiet`: the finger or the focus is there already (the column). */
WandRoomPage.showPart = function (part, quiet) {
  if (!quiet && window.WandBlatt && WandRoomPage.picked()) WandBlatt.paged();
  if (!(WandRoomPage.thing() || WandRoomPage.stairsOn()) || (part === WandRoomPage.part && !(WandRoomPage.own && !quiet))) return;
  if (!quiet) { WandRoomPage.take(); WandRoomPage.own = false; }
  WandRoomPage.part = part;
  WandRoomPage.draw();
  if (quiet) return;
  _rpEl('room-pane-ein').querySelector('.rp-scroll').scrollTop = 0;
  WandRoomPage._more();
};

/** "Eigene Farbe" in the place of the ready-made ones, and back. */
WandRoomPage.showOwn = function (on) {
  WandRoomPage.take();
  WandRoomPage.own = on; WandRoomPage.part = 'farbe';
  WandRoomPage.draw();
  _rpEl('room-pane-ein').querySelector(on ? '.wc-field' : '[data-built-own="open"]')?.focus({ preventScroll: true });
};

/** What gets the focus when a thing was chosen: its first tab, in the column (no tabs there) and for a niche its name. */
const _rpHead = () => { const pane = _rpEl('room-pane-ein'), t = pane.querySelector('[data-built-part][aria-selected="true"]'); return t && t.checkVisibility() ? t : pane.querySelector('h2'); };

/** Put something in and choose it. One undo step, and it can be pulled until it has a figure (`held`). One wall has one rail and one flight of stairs: their tile chooses those that are there. */
WandRoomPage.add = kind => { if (WandRoomPage.on) _rpStays(() => { WandBlatt.paged(); _rpAdd(kind); }); };      // what is new is measured at once
/** Something is chosen or let go in here by the page itself: the page stays, its tiles do not come (home-blatt.js). */
let _rpStay = 0;
function _rpStays(f) { _rpStay++; try { return f(); } finally { _rpStay--; } }
function _rpAdd(kind) {
  if ((kind === 'rail' && WandRail.isRail(state)) || (kind === 'stairs' && WandStairs.on())) {
    WandRoomPage.take();
    if (kind === 'rail') WandRoomPage.chooseRail(); else WandRoomPage.chooseStairs();
    _rpHead().focus({ preventScroll: true });
    return;
  }
  WandRoomPage.take();
  if (kind === 'rail') {
    _rpUnpick();
    _rpPicked = { what: 'rail', wall: state.activeWallId };
    _rpNew('rail');
    _rpHang({ method: 'rail' });
    _rpRailSaid(null);
    _rpHead().focus({ preventScroll: true });
    return;
  }
  if (kind === 'stairs') {
    _rpUnpick();
    _rpPicked = { what: 'stairs', wall: state.activeWallId };
    _rpNew('stairs');
    WandStairs.fresh();
    _rpHead().focus({ preventScroll: true });
    return;
  }
  const model = WandZones.BUILT_IN_MODELS.includes(kind) ? kind : null;
  const z = addZone(model ? 'furniture' : kind, { model, free: true, label: { custom: 'Frei halten', switch: 'Schalter' }[kind] || null });      // the word of its tile, where the full app has another one
  _rpNew(z.id);
  WandRoomPage.draw(); render();                                              // now with its corners to pull
  WandRoomPage.said(z, null);
  _rpHead().focus({ preventScroll: true });
}

/** After a built-in thing came or moved: the pictures stay, and the app says which one is in its way now. `was`: its place and size before, null when it is new. True: it said something. */
WandRoomPage.said = function (z, was) {
  // Also what it lies over now, or that it sticks out into the slope: as after another size of the wall (DM-3, DM-5).
  const up = WandZones.sides(z, state.wall), before = was ? WandZones.sides(was, state.wall).top : 0, away = { x: -1e6, y: -1e6, width: 0, height: 0 };
  const slope = up.slope && up.top < -0.05 && up.top < before - 0.05 ? `${WandZones.names([z])} ragt jetzt in die Schräge.` : '';
  const text = [WandRoomPage.inTheWay(z, was), WandZones.meetingText(WandZones.meeting([z], WandZones.list(state), new Map([[z.id, was || away]]))), slope].filter(Boolean).join(' ');
  if (text) showRuleToast(text);
  return !!text;
};
/** What it is in the way of now and was not before: { over: pictures it lies behind, holes: those with a hole at it (`near`: only within its distance, `off`: the picture lies in the niche and its hole beside it) }. A hole goes by the limit
 *  of the drilling lock (an outlet with its distance), a picture by the thing itself. The screws of a picture ledge count, too. One that was near and is inside now is new.
 *  Each hole is asked for itself: from the left one of a picture onto its right one is new, too (MR-2). */
function _rpHits(z, was) {
  const ledges = window.WandLedge ? WandLedge.asFrames(state) : [], all = [...WandZones.framesForCheck(state.frames, state), ...ledges], drill = WandZones.kindOf(z).blocks === 'drill';
  const single = all.flatMap(f => (f.drillPoints || []).map((p, i) => ({ ...f, id: `${i}:${f.id}`, of: f, drillPoints: [p] })));      // a picture for each of its holes
  const at = (q, k, bare) => new Map(!q ? [] : WandZones.findIssues({ zones: [{ ...z, ...q, ...(drill && !bare ? {} : { clearanceCm: 0 }) }], frames: k === 'drillHits' ? single : all }, 0.05)[k].map(h => [h.frameIds[0], h.at]));
  const seen = at({}, 'frameHits'), saw = at(was, 'frameHits'), near = at({}, 'drillHits'), wasNear = at(was, 'drillHits'), inside = at({}, 'drillHits', true), wasInside = at(was, 'drillHits', true);
  const over = all.filter(f => seen.has(f.id) && !saw.has(f.id));
  const fresh = single.filter(h => !over.includes(h.of) && near.has(h.id) && (!wasNear.has(h.id) || (inside.has(h.id) && inside.get(h.id) !== wasInside.get(h.id))));
  const holes = [...new Set(fresh.map(h => h.of))].map(f => { const own = fresh.filter(h => h.of === f); return { ...f, near: !own.some(h => inside.has(h.id)), off: own.every(h => inside.get(h.id) === 'off') }; });
  return { over, holes, ledges };
}
/** That as a sentence, or ''. */
WandRoomPage.inTheWay = function (z, was) {
  const { over, holes, ledges } = _rpHits(z, was), edge = z.kind === 'niche' && z.niche.pictures;
  if (over.length) {
    return over.length === 1 ? `„${over[0].name}“ hängt jetzt ${edge ? 'über den Rand von' : 'vor'} „${z.label}“. Das Bild bleibt, wo es ist.`
      : `${over.length} Bilder hängen jetzt ${edge ? 'über den Rand von' : 'vor'} „${z.label}“. Sie bleiben, wo sie sind.`;
  }
  if (!holes.length) return '';
  const strip = holes.filter(f => ledges.some(l => l.id === f.id)).length, at = `${holes.every(f => f.near) ? 'zu nah an' : 'in'} „${z.label}“`;
  const off = holes.filter(f => f.off).length;
  if (off === 1 && holes.length === 1) return `Ein Loch von „${holes[0].name}“ liegt jetzt ausserhalb von „${z.label}“, das Bild darin. Das Bild bleibt, wo es ist.`;
  if (off) return `${off === holes.length ? `Löcher von ${off} Bildern liegen jetzt ausserhalb von „${z.label}“, die Bilder darin.` : `Bei „${z.label}“ liegen jetzt Löcher an der falschen Stelle.`} ${strip ? 'Bilder und Leisten bleiben, wo sie sind.' : 'Die Bilder bleiben, wo sie sind.'}`;
  if (holes.length === 1) return `Ein Loch von „${holes[0].name}“ liegt jetzt ${at}. ${strip ? 'Die Leiste bleibt, wo sie ist.' : 'Das Bild bleibt, wo es ist.'}`;
  return strip ? `Löcher von ${holes.length} ${strip === holes.length ? 'Leisten' : 'Bildern und Leisten'} liegen jetzt ${at}. Sie bleiben, wo sie sind.` : `Löcher von ${holes.length} Bildern liegen jetzt ${at}. Die Bilder bleiben, wo sie sind.`;
};
/** The same for several at once, [[thing, its place before]]: one sentence, also when more than one is in the way. */
WandRoomPage.allInTheWay = function (list) {
  const hit = list.map(([z, was]) => ({ z, was, ..._rpHits(z, was) })).filter(h => h.over.length || h.holes.length);
  if (hit.length < 2) return hit.length ? WandRoomPage.inTheWay(hit[0].z, hit[0].was) : '';
  const names = WandZones.names(hit.map(h => h.z), true), over = hit.some(h => h.over.length), holes = hit.some(h => h.holes.length);
  if (hit.some(h => h.holes.some(f => f.off))) return over ? `Bei ${names} liegen jetzt Bilder und Löcher falsch.` : `Bei ${names} liegen jetzt Löcher an der falschen Stelle.`;      // a hole beside its niche is not in the way of anything
  return over && holes ? `Bei ${names} sind jetzt Bilder und Löcher im Weg.` : over ? `Bei ${names} sind jetzt Bilder im Weg.` : `Bei ${names} sind jetzt Löcher im Weg.`;
};

// ---- The rail ------------------------------------------------
// `wall.hanging` (rail.js), drawn by renderRailSvg (rail-ui.js). The pictures stay where they are, whatever happens to it.

let _rpPicked = null;                        // { what, wall }: the rail ('rail') or the stairs ('stairs') of that wall are chosen; both are no zones
const _RP_RAIL = 'wall-rail';                // what its place in the order of Tab is called (render() finds the focus again by it)
/** Is the rail chosen? A thing that is chosen after it takes its place, and so does another wall. */
const _rpIs = what => WandRoomPage.on && !!_rpPicked && _rpPicked.what === what && _rpPicked.wall === state.activeWallId && !WandRoomPage.thing();
WandRoomPage.railOn = () => _rpIs('rail') && WandRail.isRail(state);
/** Is anything chosen: a thing, the rail or the stairs? */
WandRoomPage.picked = () => !!WandRoomPage.thing() || WandRoomPage.railOn() || WandRoomPage.stairsOn();
WandRoomPage.chooseRail = function () {
  if (!WandRoomPage.on || !WandRail.isRail(state)) return;
  _rpChoose('rail');
};
function _rpChoose(what) {
  _rpPicked = { what, wall: state.activeWallId };                             // first, so "Fokus" goes on to it and does not end in between
  if (getEditMode() === 'zones') setEditMode('frames');
  WandRoomPage.draw(); render();
}
/** Let go of what is chosen, a thing, the rail or the stairs. */
function _rpUnpick() {
  const own = !!_rpPicked;
  if (state.zoneDrag && (own || state.zoneDrag.pull)) cancelZoneDrag();
  _rpPicked = null;
  if (getEditMode() === 'zones') setEditMode('frames'); else if (own) { WandRoomPage.draw(); render(); }
}
WandRoomPage.unpick = _rpUnpick;

/** One step to undo. */
function _rpHang(to) { state.wall.hanging = { ...WandRail.kept(state.wall.hanging), ...to }; _commitZones(); }
/** How far down the rail may be: the same limit as in rail-ui.js. */
const _rpRailY = cm => Math.max(0, Math.min(state.wall.height - 10, Math.round(cm * 10) / 10));

/** A little up or down by a key: one step to undo; at the end of its way nothing happens. */
function _rpRailStep(by) {
  const was = WandRail.get(state).railYCm, y = _rpRailY(was + by);
  if (y !== was) { _rpHang({ railYCm: y }); _rpRailSaid(was); }
}

/** Which pictures reach higher than the rail now: they stay, and the app names them. `was`: where it was before (cm), null when it is new. The same question as WandRail.findIssues. */
/** One step from the menu of phone and tablet: 1 cm down, −1 up. It counts like a tap on − and + of its page. */
WandRoomPage.railBy = d => _rpStep('rail', d);
function _rpRailSaid(was) {
  const gone = at => new Set(WandRail.noRail(at === null ? state : { ...state, wall: { ...state.wall, hanging: { ...WandRail.get(state), railYCm: at } } }, 0.05).flatMap(q => q.frameIds)), before = was === null ? new Set() : gone(was), no = state.frames.filter(f => gone(null).has(f.id) && !before.has(f.id));
  if (no.length) { showRuleToast(no.length === 1 ? `Über „${no[0].name}“ ist die Decke tiefer als die Schiene. Dort kann kein Seil hängen.` : `Über ${no.length} Bildern ist die Decke tiefer als die Schiene. Dort kann kein Seil hängen.`); return; }
  const y = WandRail.get(state).railYCm, above = (f, r) => r - f.y > 0.05, list = state.frames.filter(f => above(f, y) && !(was !== null && above(f, was))).map(f => WandChecks.called(f)), n = list.length;
  if (!n) return;
  showRuleToast(n === 1 ? `${list[0]} hängt höher als die Schiene. Das Bild bleibt, wo es ist.` : n === 2 ? `${list[0]} und ${list[1]} hängen höher als die Schiene. Die Bilder bleiben, wo sie sind.`
    : `${list[0]}, ${list[1]} und ${n === 3 ? 'ein weiteres Bild' : `${n - 2} weitere Bilder`} hängen höher als die Schiene. Die Bilder bleiben, wo sie sind.`);
}

/** "Entfernen": back to drilling. The figure stays saved, so a rail that comes back hangs where it was. */
WandRoomPage.dropRail = function () {
  if (!WandRail.isRail(state)) return;
  _rpPicked = null;
  _rpHang({ method: 'drill' });
  WandImagePool.showUndoToast(state.frames.length ? 'Die Schiene ist weg. Die Bilder brauchen jetzt wieder Löcher in der Wand.' : 'Die Schiene ist weg.', () => undo(), 7000);
};

/** Does a press at `pt` (px on the wall) mean the rail? `z`: the thing found there (zones-ui.js). It comes first, or a small one at the ceiling could never be chosen;
 *  only when the rail is chosen already it goes before what is larger than a fingertip. One that hides it all along is no trap: the tile chooses it. */
WandRoomPage.railAt = function (pt, z) {
  if (!_rpHands() || !WandRail.isRail(state)) return false;
  const pad = _zoneFinger() ? 44 : 24, a = toSvg(0, WandRail.get(state).railYCm), w = scale(state.wall.width);
  if (Math.abs(pt.y - a.y) > pad / 2 || pt.x < a.x || pt.x > a.x + w) return false;
  return !z || (WandRoomPage.railOn() && Math.max(scale(z.width), scale(z.height)) >= pad);
};
/** The press itself. Chosen and not measured yet it goes along (`state.zoneDrag`, so a second finger, Escape and saving treat it like a thing); else a tap chooses it. */
WandRoomPage.railPress = function (e) {
  const pt = getSvgPoint(e), y = WandRail.get(state).railYCm;
  e.preventDefault();
  if (WandRoomPage.railOn() && !WandRoomPage.held('rail')) state.zoneDrag = { rail: true, start: toWall(pt.x, pt.y), orig: y, moved: false };
  else state.zonePress = { rail: true, held: WandRoomPage.railOn(), x: e.clientX, y: e.clientY };
  return true;
};
/** Only up and down. */
WandRoomPage.railMove = function (e) {
  const d = state.zoneDrag, pt = getSvgPoint(e), dy = toWall(pt.x, pt.y).y - d.start.y;
  if (!d.moved && Math.abs(scale(dy)) < 3) return true;
  d.moved = true;
  state.wall.hanging = { ...WandRail.get(state), railYCm: _rpRailY(d.orig + dy) };
  render(); WandRoomPage.draw();
  return true;
};
WandRoomPage.railUp = function () {
  const d = state.zoneDrag;
  state.zoneDrag = null;
  if (!d.moved) return true;
  if (WandRail.get(state).railYCm === d.orig) { render(); WandRoomPage.draw(); return true; }      // back where it was: no step
  _rpHang({});
  _rpRailSaid(d.orig);
  return true;
};

/** A dialog or a question is open: it handles its own keys. */
const _rpOver = () => (!!window.WandDialogs && WandDialogs.overWall()) || [...document.querySelectorAll('.print-overlay, .nudge-modal-overlay, .inline-edit-overlay')].some(o => getComputedStyle(o).display !== 'none');
/** The keys, when the rail or, with the rail chosen, the wall has the focus: as for a thing (zones-ui.js). True: the key is used. */
WandRoomPage.railKey = function (e) {
  const t = e.target, own = !!t && !!t.matches && t.matches(`.zone-key[data-key-for="${_RP_RAIL}"]`), del = e.key === 'Delete' || e.key === 'Backspace', arrow = e.key.startsWith('Arrow'), enter = e.key === 'Enter' || e.key === ' ';
  if (!_rpHands() || !WandRail.isRail(state) || e.metaKey || e.ctrlKey || !(del || arrow || (enter && own))) return false;
  if (!own && !(WandRoomPage.railOn() && (t === document.body || (t.matches && t.matches('#wall-svg'))))) return false;
  if (_rpOver()) return false;
  e.preventDefault(); e.stopImmediatePropagation();
  const fresh = !WandRoomPage.railOn();
  if (fresh) WandRoomPage.chooseRail();
  if (enter) return true;
  if (del) { if (!fresh) WandRoomPage.dropRail(); return true; }              // what goes must be seen to be chosen first
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') _rpRailStep((e.key === 'ArrowUp' ? -1 : 1) * (e.shiftKey ? 10 : 1));
  return true;
};

/** On the plan: its glow, its body for the pointer, and its place in the order of Tab. The line itself is drawn by renderRailSvg. */
WandRoomPage.railSvg = function () {
  if (!_rpHands() || !WandRail.isRail(state)) return '';
  const y = WandRail.get(state).railYCm, a = toSvg(0, y), w = scale(state.wall.width), on = WandRoomPage.railOn(), h = _zoneFinger() ? 44 : 24;
  return `${on && window.WandGlow ? WandGlow.thing({ x: a.x, y: a.y - 2, w, h: 4 }) : ''}${on || !WandRoomPage.thing() ? `<rect class="rail-tap${on ? ' is-picked' : ''}"${on ? ' data-rail' : ''} x="${a.x}" y="${a.y - h / 2}" width="${w}" height="${h}" fill="transparent"/>` : ''}` +
    `<rect class="zone-key" data-key-for="${_RP_RAIL}" tabindex="0" role="button" aria-pressed="${on}" x="${a.x}" y="${a.y - 4}" width="${w}" height="8" fill="none" pointer-events="none" aria-label="${escHtml(`Schiene, ${WandUnits.screenLength(y)} ab Decke`)}"/>`;
};

// ---- The stairs ----------------------------------------------
// `wall.type` and `wall.staircase` (stairs-ui.js, staircase.js), drawn by renderStaircaseLine. What they are is reckoned there; here they are chosen, pulled and asked about.

const _RP_STAIRS = 'wall-stairs';            // what their place in the order of Tab is called
WandRoomPage.stairsOn = () => _rpIs('stairs') && WandStairs.on();
WandRoomPage.chooseStairs = function () { if (WandRoomPage.on && WandStairs.on()) _rpChoose('stairs'); };

/** Their outline on the screen: the corners, and the box around them (px). */
function _rpStairsShape() {
  const s = WandStairs.shape(state.wall);
  if (!s) return null;
  const p = s.steps.map(([x, y]) => toSvg(x, y)), xs = p.map(q => q.x), ys = p.map(q => q.y), x = Math.min(...xs), y = Math.min(...ys);
  return { pts: p.map(q => `${_rpNum(q.x)},${_rpNum(q.y)}`).join(' '), x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
/** Does `pt` (px on the wall) lie on the steps, or so near to them that a finger means them? */
WandRoomPage.stairsAt = function (pt) {
  if (!_rpHands() || !WandStairs.on() || !WandStairs.shape(state.wall)) return false;
  const f = WandStairs.figures(), w = toWall(pt.x, pt.y), pad = (_zoneFinger() ? 14 : 4) / scale(1);
  if (w.x < f.left - pad || w.x > f.left + f.length + pad || w.y > state.wall.height + pad) return false;
  const part = Math.max(0, Math.min(1, (w.x - f.left) / f.length)), low = Math.max(state.wall.staircase.startYcm, state.wall.staircase.endYcm);
  return w.y >= low - f.rise * (f.right ? part : 1 - part) - pad;
};
/** The press: chosen and not measured yet they go along, else a tap chooses them. */
WandRoomPage.stairsPress = function (e) {
  const pt = getSvgPoint(e), { startXcm, endXcm } = state.wall.staircase;
  e.preventDefault();
  if (WandRoomPage.stairsOn() && !WandRoomPage.held('stairs')) state.zoneDrag = { stairs: true, start: toWall(pt.x, pt.y), orig: { startXcm, endXcm }, moved: false };
  else state.zonePress = { stairs: true, held: WandRoomPage.stairsOn(), x: e.clientX, y: e.clientY };
  return true;
};
/** Sideways by `by` cm from where they were, never out of the wall, and never further out where they reach over it already; their length stays. False: they are at its end. */
function _rpStairsShift(orig, by) {
  const left = Math.min(orig.startXcm, orig.endXcm), end = Math.max(0, left, state.wall.width - Math.abs(orig.endXcm - orig.startXcm)), to = Math.max(0, Math.min(end, Math.round((left + by) * 10) / 10));
  Object.assign(state.wall.staircase, { startXcm: orig.startXcm + to - left, endXcm: orig.endXcm + to - left });
  return Math.abs(to - left) > 1e-6;
}
WandRoomPage.stairsMove = function (e) {
  const d = state.zoneDrag, pt = getSvgPoint(e), dx = toWall(pt.x, pt.y).x - d.start.x;
  if (!d.moved && Math.abs(scale(dx)) < 3) return true;
  d.moved = true;
  _rpStairsShift(d.orig, dx);
  render(); WandRoomPage.draw();
  return true;
};
WandRoomPage.stairsUp = function () {
  const d = state.zoneDrag;
  state.zoneDrag = null;
  if (d.moved && state.wall.staircase.startXcm !== d.orig.startXcm) _commitZones(); else if (d.moved) { render(); WandRoomPage.draw(); }      // back where they were: no step
  return true;
};
/** The keys, as for the rail: Enter chooses, left and right move them, the delete key takes them away. True: the key is used. */
WandRoomPage.stairsKey = function (e) {
  const t = e.target, own = !!t && !!t.matches && t.matches(`.zone-key[data-key-for="${_RP_STAIRS}"]`), del = e.key === 'Delete' || e.key === 'Backspace', arrow = e.key.startsWith('Arrow'), enter = e.key === 'Enter' || e.key === ' ';
  if (!_rpHands() || !WandStairs.on() || e.metaKey || e.ctrlKey || !(del || arrow || (enter && own))) return false;
  if (!own && !(WandRoomPage.stairsOn() && (t === document.body || (t.matches && t.matches('#wall-svg'))))) return false;
  if (_rpOver()) return false;
  e.preventDefault(); e.stopImmediatePropagation();
  const fresh = !WandRoomPage.stairsOn();
  if (fresh) WandRoomPage.chooseStairs();
  if (enter) return true;
  if (del) { if (!fresh) WandRoomPage.dropStairs(); return true; }            // what goes must be seen to be chosen first
  const { startXcm, endXcm } = state.wall.staircase;
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && _rpStairsShift({ startXcm, endXcm }, (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1))) _commitZones();
  return true;
};
WandRoomPage.dropStairs = function () {
  if (!WandStairs.on()) return;
  _rpPicked = null;
  WandStairs.remove();
  WandImagePool.showUndoToast('Die Treppe ist weg.', () => undo(), 7000);
};
/** On the plan: their glow, their body for the pointer, and their place in the order of Tab. */
WandRoomPage.stairsSvg = function () {
  if (!_rpHands() || !WandStairs.on()) return '';
  const s = _rpStairsShape(), on = WandRoomPage.stairsOn(), f = WandStairs.figures();
  if (!s) return '';
  return `${on && window.WandGlow ? WandGlow.around('thing', [s]) : ''}${on ? `<polygon class="stairs-tap is-picked" data-stairs points="${s.pts}" fill="transparent"/>` : ''}` +
    `<rect class="zone-key" data-key-for="${_RP_STAIRS}" tabindex="0" role="button" aria-pressed="${on}" x="${_rpNum(s.x)}" y="${_rpNum(s.y)}" width="${_rpNum(s.w)}" height="${_rpNum(s.h)}" fill="none" pointer-events="none" aria-label="${escHtml(`Treppe, ${WandUnits.screenLength(f.length)} lang, ${WandUnits.screenLength(f.rise)} hoch`)}"/>`;
};
/** A typed figure of the stairs (`k` as in WandStairs.figures). False: it can not be; the app says what can, and the old one stands there again. */
function _rpTakeStairs(el, k, text) {
  const stood = el.defaultValue, count = k === 'steps';
  if (!WandStairs.on()) return true;
  const v = count ? (text.trim() ? Number(text.trim().replace(',', '.')) : NaN) : WandUnits.parseInput(text), [lo, hi] = WandStairs.range(k), near = count ? 0 : _rpNear();
  if (!(v >= lo - near && v <= hi + near)) {
    const unit = count || !_rpUnit() ? '' : ` ${_rpUnit()}`, say = q => `${count ? q : WandUnits.formatInputValue(q)}${unit}`;
    el.value = el.defaultValue = stood;
    showRuleToast(`Möglich ist hier ${say(lo)} bis ${say(hi)}. Es bleibt bei ${stood}${unit}.`);
    return false;
  }
  el.defaultValue = text;                                                     // said once, as in _rpTake
  _rpGiven('stairs', 'place');
  const to = count ? Math.round(v) : Math.round(Math.max(lo, Math.min(hi, v)) * 1e4) / 1e4;
  if (Math.abs(to - WandStairs.figures()[k]) > 1e-6) WandStairs.change(k, to);
  if (el.isConnected) el.value = el.defaultValue = stood;
  return true;
}

// ---- "Fokus": what is large, and the way on ---------------------
// home-focus.js makes the chosen thing large, and only what is chosen (owner, 26.12.2026). Here are the stairs, which are chosen and no zone, and the
// two buttons that lead to the thing before and after it. They only look: no step to undo.

/** The stairs, when they are chosen, for "Fokus": { id, box: from where is measured, dirs: which figures }; else null. The rail goes over the whole wall: there is nothing to enlarge. */
WandRoomPage.aim = function () {
  if (!WandRoomPage.stairsOn()) return null;
  const p = (WandStairs.shape(state.wall) || { steps: [] }).steps, xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
  return p.length ? { id: _RP_STAIRS, box: { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }, dirs: ['l', 'r'] } : null;
};

/** The one before (-1) or after (1) what is large: { name, go }, or null at the end of the row. */
function _rpNext(dir) {
  if (!WandRoomPage.on || !(WandRoomPage.thing() || WandRoomPage.stairsOn())) return null;
  const mid = q => q.x + q.width / 2, st = WandStairs.on() && WandStairs.figures(), now = (WandRoomPage.thing() || { id: _RP_STAIRS }).id;
  const row = [...WandZones.list(state).filter(WandZones.builtIn).map(z => ({ id: z.id, at: mid(z), y: z.y, name: z.label, go: () => selectZone(z.id) })),
    ...(st ? [{ id: _RP_STAIRS, at: st.left + st.length / 2, y: 0, name: 'Treppe', go: WandRoomPage.chooseStairs }] : [])].sort((a, b) => a.at - b.at || a.y - b.y);
  return row[row.findIndex(q => q.id === now) + dir] || null;
}
/** Where the wall is lower than this on the screen (px), the two are only signs in its upper corners, beside what is large; else they stand with their words in a strip of their own. */
const _RP_WALK_LOW = 240;
const _rpWalkLow = i => _rpEl('svg-wrapper').clientHeight - i.top - i.bottom < _RP_WALK_LOW;
/** The strip they take from the wall (px). */
WandRoomPage.walkRoom = function () {
  if (!WandRoomPage.on || !(_rpNext(-1) || _rpNext(1) || !WandFull.sideways())) return 0;      // upright "Ganz" stands in it, also without them (WandFull._float)
  return _rpWalkLow(WandFull.insets(true)) ? 0 : 52;
};
/** Put them where they belong, or away. Called by home-focus.js after every drawing. */
WandRoomPage.walk = function () {
  const box = _rpEl('rp-walk');
  if (!box) return;
  const to = WandRoomPage.on && WandFocus.on ? [_rpNext(-1), _rpNext(1)] : [null, null], had = [...box.children].indexOf(document.activeElement);
  box.hidden = !to[0] && !to[1];
  if (box.hidden) return;
  to.forEach((q, n) => {
    const b = box.children[n], word = n ? 'Nächstes' : 'Voriges';
    b.toggleAttribute('data-off', !q);                                        // its place stays, so the other one does not move under the finger
    if (q) b.setAttribute('aria-label', `${word}: ${q.name}`);
  });
  if (had >= 0 && !to[had]) box.children[1 - had].focus({ preventScroll: true });
  const i = WandFull.insets(true), r = _rpEl('svg-wrapper').getBoundingClientRect();
  box.toggleAttribute('data-low', _rpWalkLow(i));
  box.toggleAttribute('data-gap', !WandFull.sideways());                       // room for "Ganz" between them
  Object.assign(box.style, { left: `${Math.round(r.left + i.left)}px`, top: `${Math.round(r.top + i.top)}px`, width: `${Math.round(r.width - i.left - i.right)}px` });
};
/** Where what a message is about stands on the screen (image-strip-toast.js): what is chosen; under "Decke" with nothing chosen the slope (of a gable, both sides); null: nothing. */
WandRoomPage.chosenBox = function () {
  const w = state.wall, t = WandRoomPage.live() && (WandRoomPage.thing() || (WandRoomPage.aim() || {}).box), s = WandRoomPage.on && WandRoomPage.tab === 'decke' && WandShape.slope(w);
  const b = t || (WandRoomPage.railOn() && { x: 0, y: WandRail.get(state).railYCm, width: w.width, height: 0 })
    || (s && { x: s.gable || s.side === 'left' ? 0 : w.width - s.run, y: 0, width: s.gable ? w.width : s.run, height: s.drop });
  if (!b) return null;
  const o = _rpEl('svg-wrapper').getBoundingClientRect(), p = toSvg(b.x, b.y), q = toSvg(b.x + b.width, b.y + b.height);      // where it ends, not where the wall glides now
  return { left: o.left + p.x, top: o.top + p.y, right: o.left + q.x, bottom: o.top + q.y };
};
let _rpNoted = '';
/** A message that shows makes room when something else is chosen, "Fokus" begins or ends, or the two buttons come: "Rückgängig" must not lie on "Nächstes". After every drawing, not during a pull. */
WandRoomPage.noteStays = function () {
  if (!WandRoomPage.live() || !document.querySelector('.wand-pool-toast.show')) { _rpNoted = ''; return; }
  if (state.zoneDrag) return;
  const w = _rpEl('rp-walk'), t = WandFocus.thing(), now = [t ? t.id : WandRoomPage.railOn(), WandFocus.on && WandFocus._key, w.hidden || `${w.style.cssText}${[...w.children].map(b => b.hasAttribute('data-off'))}`].join('|');
  if (now === _rpNoted) return;
  _rpNoted = now;
  WandImagePool._toastPlace();
};

// ---- A figure is pulled -----------------------------------------
// The gesture is figure-pull.js. What is chosen moves on the wall with it, as when it is dragged there; every other figure only runs in its field and
// counts when it is let go (as with − and +). Either way it stops where the figure could not be typed any more, and is one step to undo.

const _RP_PULL = ':is(#room-pane-ein input[data-built-f][inputmode], #room-pane-decke input[data-ceil])';
/** The figure `n` steps on from `from`: first to the next whole one, then one by one (`u`: cm, a half inch, a degree, a step of the stairs). One that is beyond its limits already goes only back to them. */
const _rpPullTo = (from, [lo, hi], u) => n => (!n || (n > 0 && from > hi) || (n < 0 && from < lo) ? from
  : Math.round(Math.max(lo, Math.min(hi, ((n > 0 ? Math.floor(from / u + 1.001) : Math.ceil(from / u - 1.001)) + n - Math.sign(n)) * u)) * 1e4) / 1e4);
/** The four ways to the wall, the size and the distance of pictures: [now, from, to]. */
function _rpPullRange(z, k) {
  const W = state.wall.width, H = state.wall.height, s = WandZones.sides(z, state.wall), up = z.y - s.top;
  return { left: [s.left, 0, W - z.width], right: [s.right, 0, W - z.width], top: [s.top, 0, H - z.height - up], bottom: [s.bottom, 0, H - z.height],
    width: [z.width, 1, z.from && 'right' in z.from ? z.x + z.width : W - z.x], height: [z.height, 1, z.from && 'top' in z.from ? H - z.y : z.y + z.height], clearance: [z.clearanceCm || 0, 0, 200], depth: [z.kind === 'niche' ? z.niche.depthCm : (z.furniture || {}).depthCm, 1, z.kind === 'niche' ? 100 : 400] }[k];
}
/** A figure of something measured is typed, not pulled. The field gets the focus with the click that follows. */
function _rpPullHeld(el) {
  const f = el.dataset.builtF, z = WandRoomPage.thing();
  if (el.dataset.ceil) return true;
  if (f === 'rail') return WandRoomPage.held('rail');
  if (f && f.startsWith('stairs:')) return WandRoomPage.held('stairs');
  return !!z && !!_rpWhat(f) && WandRoomPage.held(z.id, _rpWhat(f));
}
function _rpPullBegin(el) {
  if (_rpPullHeld(el)) return null;
  const hook = _rpHook(el), pane = el.closest('.rp-pane'), a = document.activeElement;
  if (a && a !== document.body) a.blur();                                     // a figure half typed elsewhere is a step of its own
  WandRoomPage.take();
  if (pane.dataset.pane !== WandRoomPage.tab) _rpUse(el);                     // the column: what is used is the current one, as with a tap (`usePart`)
  else if (el.closest('.rp-part') && el.closest('.rp-part').dataset.part !== WandRoomPage.part) WandRoomPage.showPart(el.closest('.rp-part').dataset.part, true);
  if (!el.isConnected) el = hook && pane.querySelector(hook);                 // written anew by that
  if (!el || !el.matches(_RP_PULL)) return null;
  const k = el.dataset.ceil || el.dataset.builtF, z = WandRoomPage.thing(), cm = v => WandUnits.formatInputValue(v), stair = k.startsWith('stairs:') && k.slice(7), unit = WandUnits.isImperial() ? 1.27 : 1;
  let q;
  if (el.dataset.ceil) q = { from: k === 'angle' ? WandShape.slope(state.wall).angle : WandUnits.parseInput(el.value), range: _rpCeilRange(k), u: k === 'angle' ? 1 : unit, text: k === 'angle' ? _rpDegrees : cm };
  else if (k === 'rail') q = { from: WandRail.get(state).railYCm, range: [0, state.wall.height - 10], u: unit, text: cm };
  else if (stair) q = { from: WandStairs.figures()[stair], range: WandStairs.range(stair), u: stair === 'steps' ? 1 : unit, text: stair === 'steps' ? String : cm };
  else { const r = z && _rpPullRange(z, k); q = r && { from: r[0], range: [r[1], r[2]], u: unit, text: cm, z: k === 'depth' ? null : z }; }
  if (!q || !Number.isFinite(q.from)) return null;
  Object.assign(q, { el, k, to: _rpPullTo(q.from, q.range, q.u), stood: el.value });
  q.orig = q.z && { x: z.x, y: z.y, width: z.width, height: z.height, clearanceCm: z.clearanceCm, from: z.from };
  state.zoneDrag = { pull: true, moved: true };                               // nothing is saved and no other gesture begins meanwhile
  return q;
}
/** What moves with it: the other fields of the thing show it in place. */
function _rpPullShow(q) {
  for (const i of _rpEl('room-pane-ein').querySelectorAll('input[data-built-f][inputmode]')) { const r = i.dataset.builtF !== 'depth' && _rpPullRange(q.z, i.dataset.builtF); if (r) i.value = WandUnits.formatInputValue(r[0]); }
}
function _rpPullMove(q, v) {
  if (!q.z) { if (q.k === 'rail') _RP_PM.rail.show(v); else q.el.value = q.text(v); return; }
  Object.assign(q.z, q.orig);
  if (q.k === 'clearance') q.z.clearanceCm = v; else _rpPlace(q.z, q.k, v);
  render(); _rpPullShow(q);
}
function _rpPullBack(q) {
  state.zoneDrag = null;
  if (q.z) { Object.assign(q.z, q.orig); for (const i of _rpEl('room-pane-ein').querySelectorAll('input[data-built-f][inputmode]')) i.value = i.defaultValue; }
  q.el.value = q.stood;
  render();
}
function _rpPullEnd(q, v) {
  if (v === q.from) { _rpPullBack(q); return; }
  state.zoneDrag = null;
  if (q.z) { _commitZones(); WandRoomPage.said(q.z, q.orig); return; }
  q.el.value = q.text(v);
  if (q.el.dataset.ceil) _rpNoteCeil(q.el); else _rpNote(q.el);
  _rpTake();
}

// ---- "Farbe" of the wall ---------------------------------------
// `wall.color`, null: none of its own. Set by Wand3D.setWallColor, which makes the step to undo.

/** Warm white and the twelve tones (owner, 24.12.). No paint maker's card. */
WandRoomPage.COLOURS = [['#f8f5ee', 'Warmweiss'], ['#d3ab5b', 'Ocker'], ['#d9caab', 'Sand'], ['#debeb1', 'Puderrosa'], ['#a89a8b', 'Greige'], ['#a6b199', 'Salbei'], ['#b4cadb', 'Hellblau'],
  ['#5a4336', 'Schokobraun'], ['#b56852', 'Terrakotta'], ['#61404d', 'Aubergine'], ['#7b7b50', 'Olive'], ['#45594d', 'Waldgrün'], ['#384a62', 'Dunkelblau']];
/** The two tabs of "Wände": how they stand, and their colour. Both parts carry them in the same place of their head; `pane`: which of the two it is. */
WandRoomPage.SUBS = [['wand', 'Anordnung'], ['farbe', 'Farbe']];
WandRoomPage.subs = pane => `<div class="rp-parts rp-subs${_rpHandy() ? ' mn-tabs' : ''}"${_rpHandy() ? ` style="--n:2;--at:${pane === 'wand' ? 0 : 1}"` : ''} role="tablist" aria-label="Wände">${_rpHandy() ? '<i aria-hidden="true"></i>' : ''}${WandRoomPage.SUBS.map(([id, word]) => `<button type="button" role="tab" id="room-sub-${pane}-${id}" data-room-sub="${id}" aria-selected="${id === pane}" tabindex="${id === pane ? 0 : -1}" aria-controls="room-pane-${id}">${word}</button>`).join('')}</div>`;

/** The walls joined to the open one, itself included; none when it stands alone. */
const _rpRow = () => { const r = WandRoom.row(state, state.activeWallId); return r && r.wallIds.length > 1 ? r.wallIds : []; };
/** Is the next colour for all of them? Only this is kept: which wall is meant without it is always the open one, so a step back can not hit another. */
WandRoomPage.forAll = () => WandRoomPage.all && _rpRow().length > 1;
const _rpIds = () => (WandRoomPage.forAll() ? _rpRow() : [state.activeWallId]);
const _rpColour = id => (id == null || id === state.activeWallId ? state : WandRoom.stateOf(state, id)).wall.color || null;
const _rpSame = () => { const l = _rpRow().map(_rpColour); return l.length > 1 && l.every(c => c === l[0]); };
/** The colour in force for what is chosen, and whether the walls differ. */
const _rpNow = () => { const l = _rpIds().map(_rpColour), many = new Set(l).size > 1; return { now: many ? null : l[0], many }; };
const _rpToneName = c => (!c ? 'Noch keine Farbe' : (WandRoomPage.COLOURS.find(q => q[0] === c) || [0, 'Eigene Farbe'])[1]);

/** Nothing in here says which colour is in force: that comes with `_rpToneDraw`, so no change of colour writes the field under a finger anew. */
function _rpFarbe() {
  const ids = _rpRow(), page = WandRoomPage.tones === 'eigen' && !WandRoomPage.column(), letter = id => WandRoom.letter(state, id) || 'A';
  const who = !ids.length ? '' : `<div class="rp-who" role="group" aria-label="Welche Wand?"><button type="button" data-tone-wall="">Alle</button><div class="rp-whos"><div>${ids.map(id => `<button type="button" data-tone-wall="${escHtml(id)}"><i></i><span>${letter(id)}</span></button>`).join('')}</div></div></div>`;
  const inner = {
    farben: `${who}<div class="rp-dots${who ? '' : ' is-alone'}" role="group" aria-label="Farbe">${WandRoomPage.COLOURS.map(([hex, name]) => `<button type="button" class="rp-dot" data-wall-colour="${hex}" aria-label="${name}" title="${name}"><i style="--c:${hex}"></i></button>`).join('')}<button type="button" class="rp-dot" data-wall-own aria-label="Eigene Farbe" title="Eigene Farbe"><i>${_rpLine('<path d="M12 5v14M5 12h14"/>', 24, 18)}</i></button></div>`,
    eigen: '<h3>Eigene Farbe</h3><div class="rp-wall-own"></div>',
  };
  return [page ? `<button type="button" class="rp-sign" data-wall-back aria-label="Zurück zu den fertigen Farben" title="Zurück">${_rpLine('<path d="m14 6-6 6 6 6"/>')}</button>` : `${WandRoomPage.subs('farbe')}${_rpHandy() ? '' : '<b class="rp-tone-name" role="status"></b>'}`,
    Object.keys(inner).map(id => `<div class="rp-part" data-part="${id}">${inner[id]}${id === 'farben' && _rpHandy() ? '<b class="rp-tone-name" role="status"></b>' : ''}</div>`).join(''), !page ? 'Wände' : WandRoomPage.forAll() ? 'Alle Wände' : `Wand ${letter(state.activeWallId)}`];
}

/** Whom the next colour is for, which one is in force, and the same colour in the module. */
function _rpToneDraw() {
  const pane = _rpEl('room-pane-farbe'), { now, many } = _rpNow(), known = WandRoomPage.COLOURS.find(c => c[0] === now), own = pane.querySelector('[data-wall-own]'), box = pane.querySelector('.rp-wall-own'), name = pane.querySelector('.rp-tone-name');
  for (const p of pane.querySelectorAll('.rp-part')) p.toggleAttribute('data-on', p.dataset.part === WandRoomPage.tones);
  for (const b of pane.querySelectorAll('[data-tone-wall]')) {
    const id = b.dataset.toneWall, c = id && _rpColour(id), dot = b.querySelector('i');
    b.setAttribute('aria-pressed', String(id ? !WandRoomPage.forAll() && id === state.activeWallId : WandRoomPage.forAll()));
    if (!id) continue;
    dot.style.setProperty('--c', c || 'transparent'); dot.classList.toggle('is-empty', !c);
    b.setAttribute('aria-label', `Wand ${WandRoom.letter(state, id)}, ${_rpToneName(c)}`);
  }
  const strip = pane.querySelector('.rp-whos'), at = strip && strip.querySelector('[aria-pressed="true"]');
  if (strip && strip.clientWidth && strip._at !== (at ? at.dataset.toneWall : '')) {      // the chosen one is always in sight; else the strip stays where it was pulled to
    strip._at = at ? at.dataset.toneWall : '';
    if (at) { const r = at.getBoundingClientRect(), s = strip.getBoundingClientRect(); strip.scrollLeft += r.left < s.left + 30 ? r.left - s.left - 30 : r.right > s.right - 30 ? r.right - s.right + 30 : 0; }
  }
  for (const b of pane.querySelectorAll('[data-wall-colour]')) b.setAttribute('aria-pressed', String(b.dataset.wallColour === now));
  own.setAttribute('aria-pressed', String(!!now && !known));
  own.firstElementChild.style.setProperty('--c', now && !known ? now : 'transparent');
  own.firstElementChild.classList.toggle('is-empty', !now || !!known);
  const word = many ? 'Verschiedene' : _rpToneName(now);
  if (name && name.textContent !== word) name.textContent = word;
  const shown = now || WandHome.wallFill(), key = `${shown}|${many}|${_rpIds().join()}`, was = box._now;      // without a colour of its own: what is on the screen. Different walls begin at the open one
  box._now = key;
  if (box._colour) { if (was !== key) box._colour.set(shown, many); return; }      // the same as before: a colour that is being pulled now stays under the finger
  WandColour.mount(box, {
    value: shown, label: 'Farbe der Wand',
    onInput: _rpPull,                                                         // while the finger is on it: only seen
    onDone: hex => { _rpPull(null); _rpPaint(hex); },                        // let go: the one undo step
    onBack: () => _rpPull(null),
  });
  if (many) box._colour.set(shown, true);
}

/** A colour that is being pulled, on the walls it is for and only there; null: it is over, or it goes back. */
function _rpPull(hex) {
  for (const id of _rpIds()) {
    const g = document.querySelector(id == null || id === state.activeWallId ? '#wall-svg .rp-tint.is-open' : `#wall-svg .rp-tint[data-tint-wall="${CSS.escape(id)}"]`);
    if (!g) continue;
    const d = { wall: { color: hex || _rpColour(id) } };
    g.firstElementChild.setAttribute('fill', WandHome.wallFill(d)); g.classList.toggle('is-dark', _rpDark(d));
  }
}

/** The colour counts, for the open wall or for all of them: one undo step. When walls that differ are painted over, the app says so and offers the way back; it does not ask before. */
function _rpPaint(hex) {
  const ids = _rpIds(), were = ids.map(_rpColour);
  if (were.every(c => c === hex)) return;                                     // the chosen one again changes nothing
  Wand3D.setWallColor(hex, ids.length > 1 ? ids : false); refreshUI();
  if (new Set(were).size > 1) WandImagePool.showUndoToast('Alle Wände haben jetzt diese Farbe.', () => undo(), 7000);
}

/** "Alle" (no id), A, B … : whom the next colour is for. It changes no colour. */
WandRoomPage.pickWall = function (id) {
  WandRoomPage.colourTake();
  const wide = WandRoomPage.wide;
  WandRoomPage.all = !id;
  if (!id || id === state.activeWallId || !WandRoomUI.open(id)) WandRoomPage.draw();
  WandRoomPage.wide = !id;                                                    // after `open`: until then the walls stand where they are seen
  if (WandRoomPage.wide || wide) { state.view.userAdjusted = false; WandFull.settle(); }
};

/** The ready-made colours or one of one's own. `focus`: what gets the focus there. */
WandRoomPage.showTones = function (id, focus) {
  WandRoomPage.colourTake();
  WandRoomPage.tones = id;
  WandRoomPage.draw();
  const pane = _rpEl('room-pane-farbe'), to = focus && pane.querySelector(focus);
  if (!WandRoomPage.column()) pane.querySelector('.rp-scroll').scrollTop = 0;
  if (to) { to.focus({ preventScroll: true }); if (WandRoomPage.column()) to.scrollIntoView({ block: 'nearest' }); }
  WandRoomPage._more();
};

/** A code half typed or a key held down in the colour of the wall counts now, for the wall that is open. */
WandRoomPage.colourTake = () => { const a = document.activeElement; if (a && a.closest('#room-pane-farbe .wc')) a.blur(); };

// ---- "Decke" ---------------------------------------------------
// `wall.slope` (wall-shape.js). `side` is where the ceiling is low; where the slope begins is measured from the high side.

/** The tiles: [kind, word, the wall as it is then]. A sofa and a picture show how large that is. */
const _RP_CEILINGS = [['flat', 'Gerade', 'M3 8h58v48H3z'], ['left', 'Links', 'M3 56V34L36 8h25v48z'], ['right', 'Rechts', 'M61 56V34L28 8H3v48z'], ['gable', 'Giebel', 'M3 56V34L32 8l29 26v22z']];
const _RP_CEIL = '#room-pane-decke input[data-ceil]';      // its fields
const _rpDegrees = v => String(Math.round(v * 10) / 10);

/** "Decke": the four tiles, and with a slope its figures. A gable begins at both ends, so its first figure is the straight part in the middle. */
function _rpDecke() {
  const w = state.wall, s = WandShape.slope(w), now = WandShape.kind(w), tape = WandUnits.compact() && WandUnits.isImperial();
  const tiles = `<div class="rp-row is-4 rp-shapes"${s ? '' : ' data-tall'} role="group" aria-label="Wie ist die Decke?">${_RP_CEILINGS.map(([k, word, d]) => `<button type="button" class="rp-pick" data-room-shape="${k}" aria-pressed="${k === now}"${{ left: ' aria-description="Links ist sie tief"', right: ' aria-description="Rechts ist sie tief"', gable: ' aria-description="Auf beiden Seiten ist sie tief"' }[k] || ''}><svg viewBox="0 0 64 64" aria-hidden="true"><path d="${d}"/><path class="is-soft" d="M22 56v-9a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v9M26 30h12v9H26z"/></svg><span>${word}</span></button>`).join('')}</div>`;
  const handy = _rpHandy(), duo = handy ? _rpDuo('decke') : '';
  const title = handy ? 'Diese Wand' : 'Decke';
  if (!s) return [duo, tiles, title];
  const from = s.side === 'left' ? 'rechts' : 'links';
  return [duo || (s.gable ? '' : `<span>von ${from} gemessen</span>`), `<div class="rp-figs"${tape ? ' data-tape' : ''} role="group" aria-label="Masse">${tiles}<div class="rp-row is-4">${s.gable ? _rpCm('data-ceil="start" aria-description="So breit ist die Decke in der Mitte gerade"', 'Mitte flach', w.width - 2 * s.run) : _rpCm(`data-ceil="start" aria-description="Von ${from} gemessen, dort beginnt die Schräge"`, 'Gerade bis', w.width - s.run)}${_rpCm('data-ceil="low" aria-description="So hoch ist die Wand am tiefen Ende"', 'Endhöhe', s.low)}
    <label class="rp-fig"><span>Neigung</span><span class="rp-fig-in"><input type="text" inputmode="decimal" autocomplete="off" value="${_rpDegrees(s.angle)}" data-ceil="angle" aria-description="In Grad. Sie ändert die Endhöhe"><i class="is-deg">°</i></span></label>${_rpCm('data-ceil="gap" aria-description="So weit bleiben Bilder von der Schräge weg"', 'Bildabstand', s.gap)}</div></div>${handy && !s.gable ? `<p class="rp-say">Von ${from} gemessen.</p>` : ''}`, title];
}

// ---- "Mehr" on a phone and a tablet: "Decke" and "Einheit" side by side ----
WandRoomPage.DUO = [['decke', 'Decke', 'decke'], ['einheit', 'Einheit', 'ruler']];
/** The same tabs as in "Mehr" elsewhere (home-menue.js). They stand in the head of these two pages, whose fields are heard in here. */
const _rpDuo = now => `<div class="mn-tabs" role="tablist" aria-label="Mehr" style="--n:${WandRoomPage.DUO.length};--at:${WandRoomPage.DUO.findIndex(t => t[0] === now)}"><i aria-hidden="true"></i>${WandRoomPage.DUO.map(([id, word, sign]) => `<button type="button" role="tab" id="room-duo-${now}-${id}" data-room-duo="${id}" aria-selected="${id === now}" tabindex="${id === now ? 0 : -1}" aria-controls="room-pane-${id}">${WandIcons.svg(sign, 18)}<span>${word}</span></button>`).join('')}</div>`;
const _rpEinheit = () => (!_rpHandy() ? ['', ''] : [_rpDuo('einheit'), `${WandRoomUI.unitsHtml()}<p class="rp-say is-under">Gemessenes ändert sich nur, wenn du die Zahl antippst. Ziehen verschiebt es nicht.</p>`, 'Diese Wand']);

/** What sticks into the slope now: Map of a key and a name. "Nicht bohren" is only a note about the wall. */
function _rpInSlope() {
  const w = state.wall, s = WandShape.slope(w), out = new Map();
  if (!s) return out;
  for (const f of state.frames) if (WandShape.over(f, w).cm) out.set(`f:${f.id}`, WandChecks.title(f));
  for (const z of WandZones.list(state)) if (z.kind !== 'no-drill' && WandShape.over(z, w).cm) out.set(`z:${z.id}`, z.label);
  if (WandRail.isRail(state) && s.drop - WandRail.get(state).railYCm > 0.05) out.set('rail', 'Schiene');      // it goes over the whole wall, so it meets the low end
  return out;
}

/** Another slope: one step to undo, the same again is none. Nothing is moved; what sticks into it since then is named. */
function _rpCeilTo(slope) {
  const same = s => JSON.stringify(s ? WandShape.sanitize(s, state.wall) : null), had = _rpInSlope();
  if (same(slope) === same(state.wall.slope)) return;
  WandShape.set(slope);
  const names = [..._rpInSlope()].filter(([k]) => !had.has(k)).map(([, n]) => `„${n}“`), n = names.length;
  if (n) showRuleToast(`${n === 1 ? `${names[0]} ragt` : n === 2 ? `${names[0]} und ${names[1]} ragen` : `${names[0]}, ${names[1]} und ${n - 2} weitere ragen`} jetzt in die Schräge. Verschoben wird nichts.`);
}

/** A tile. What was typed about the slope stays for the other side and for a gable; a straight wall gets one over its half, down to 60 %. */
function _rpShapeTo(kind) {
  const w = state.wall, s = w.slope || { side: 'right', startCm: Math.round(w.width / 2), lowCm: Math.round(w.height * 0.6), gapCm: WandShape.GAP_CM };
  if (kind === 'flat') WandShape.flat(); else _rpCeilTo({ ...s, gable: kind === 'gable', side: kind === 'gable' ? s.side : kind });
}

/** A figure of the ceiling was typed and its field was left. */
function _rpNoteCeil(el) {
  if (_rpWriting || !el.isConnected || el.value === el.defaultValue) return;
  if (_rpTyped && _rpTyped.ceil !== el) _rpTake();
  _rpTyped = { ceil: el };
  if (!_rpHeld) _rpSoon();
}
/** From where to where a figure of the slope goes. */
function _rpCeilRange(what) {
  const w = state.wall, s = WandShape.slope(w), rad = Math.PI / 180;
  return { start: [0, w.width - (s.gable ? 20 : 10)], low: [WandShape.MIN_LOW_CM, w.height - 1], gap: [0, 40],
    angle: [Math.ceil(Math.atan(1 / s.run) / rad), Math.floor(Math.atan((w.height - WandShape.MIN_LOW_CM) / s.run) / rad)] }[what];
}
/** False: it can not be; the app says what can, and the old one stands there again. */
function _rpTakeCeil(el) {
  const w = state.wall, s = WandShape.slope(w), what = el.dataset.ceil, stood = el.defaultValue, deg = what === 'angle', rad = Math.PI / 180;
  if (!el.isConnected || !s) return true;
  const v = deg ? (el.value.trim() ? Number(el.value.trim().replace(',', '.').replace(/\s*°$/, '')) : NaN) : WandUnits.parseInput(el.value);
  const [lo, hi] = _rpCeilRange(what);
  const near = deg ? 1e-6 : _rpNear();
  if (!(v >= lo - near && v <= hi + near)) {
    const say = q => (deg ? `${q}°` : `${WandUnits.formatInputValue(q)}${_rpUnit() ? ` ${_rpUnit()}` : ''}`);
    el.value = stood;
    showRuleToast(`Möglich ist hier ${say(lo)} bis ${say(hi)}. Es bleibt bei ${deg ? `${stood}°` : `${stood}${_rpUnit() ? ` ${_rpUnit()}` : ''}`}.`);
    return false;
  }
  const cm = Math.round(Math.max(lo, Math.min(hi, v)) * 1e4) / 1e4;
  el.defaultValue = el.value;                                                 // said once, also when the browser reports the field again as it goes
  _rpCeilTo({ ...w.slope, ...(what === 'start' ? { startCm: s.gable ? (w.width + cm) / 2 : cm } : what === 'low' ? { lowCm: cm } : what === 'gap' ? { gapCm: cm }
    : { lowCm: Math.max(WandShape.MIN_LOW_CM, Math.min(w.height - 1, Math.round((w.height - Math.tan(v * rad) * s.run) * 10) / 10)) }) });
  if (el.isConnected) el.value = el.defaultValue = stood;                     // the same figure again: nothing was written anew
  return true;
}

// ---- "Grösse" --------------------------------------------------

/** What a wall is made of, as a drawing: bricks, a board on studs, a question. */
const _RP_MADE = { solid: '<path d="M3 5h18v14H3zM3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19"/>', drywall: '<path d="M3 5h18v14H3zM8 5v14M16 5v14M12 9h.01M12 15h.01"/>', unknown: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.7a2.4 2.4 0 1 1 3.5 2.2c-.8.4-1.2.9-1.2 1.7M12 16.3h.01"/>' };
/** One answer about the wall or its studs as a tile; studs.js hears the tap. `more`: read out with it. */
const _rpAnswer = (key, on, word, icon = '', more = '') => `<button type="button" class="rp-pick" data-studs="${key}" aria-pressed="${on}"${more ? ` aria-description="${more}"` : ''}>${icon}<span>${word}</span></button>`;
/** What the wall is made of. Known only from knocking, it is a guess: that word has a question mark, and a tap on it makes it sure. */
const _rpMade = (st, list, icon) => list.map(([k, t]) => { const guess = st.guess && st.material === k; return _rpAnswer(`material:${k}`, st.material === k, guess ? `${t}?` : t, icon ? _rpLine(_RP_MADE[k]) : '', guess ? 'Wahrscheinlich, nach der Klopfprobe' : ''); }).join('');

/** "Grösse": width and height, and what the wall is made of. Behind plasterboard are studs: the third tile leads to them (R7), and "Unklar" stands in there under "Wand". */
function _rpMasse() {
  if (WandRoomPage.page) return _rpStuds();
  const st = WandStuds.of() || WandStuds.blank(), tape = WandUnits.isImperial(), n = st.found.length, board = st.material === 'drywall';
  const sure = WandReady.widthSure(state), other = WandMounting.otherWidth(state), len = cm => (tape ? WandUnits.feetInches(cm) : WandUnits.formatLength(cm));      // nobody measured it yet: it says so, as the studs do (BR-4)
  const fig = (k, label, said = label) => `<div class="rp-fig"><label for="room-wall-${k}">${said}</label><div class="rp-fig-in">${_rpPm(k, -1, label)}<input ${_rpFigure(state.wall[k])} id="room-wall-${k}" aria-label="${said}${said === label ? '' : ','} in ${tape ? 'Fuss und Zoll' : 'Zentimetern'}">${_rpPm(k, 1, label)}</div></div>`;
  const said = other != null ? `<div class="rp-wide-said"><p class="rp-say">Gemessen hast du ${len(other)}. Im Plan stehen ${len(state.wall.width)}.</p>${WandRoomPage.locked() ? '' : '<button type="button" class="btn btn-secondary" data-rp-measured>Übernehmen</button>'}</div>` : '', what = st.material ? '' : '<p class="rp-say">Massiv ist Beton oder Ziegel, auch verputzt. Klingt es hohl, ist es Gipskarton.</p>';
  // Phone and tablet: both places are written, one is seen (`_rpPageDraw`). A figure that is half typed under "Grösse" stays there.
  if (_rpHandy()) return ['', `<div class="rp-face home-wall is-open" data-of="size"><div class="rp-figs rp-size"${tape ? ' data-tape' : ''}>${fig('width', 'Breite', sure ? 'Breite' : other != null ? 'Breite im Plan' : 'Breite, angenommen')}${fig('height', 'Höhe')}</div>${said}</div>
    <div class="rp-face" data-of="material"><div class="rp-row is-3" role="group" aria-label="Woraus ist die Wand?">${_rpMade(st, WandStuds.MATERIALS, true)}</div>${what}${board ? `<div class="or-rows"><button type="button" class="hf-row" data-stud-page="suchen">${WandIcons.svg('search', 20)}<span>Ständer suchen</span><small>${n ? `${n} gefunden` : ''}</small></button>${WandStuds.cardsHtml() ? `<button type="button" class="hf-row" data-stud-cards>${WandIcons.svg('womit', 20)}<span>Halt der Bilder</span></button>` : ''}</div>
      <h3 class="or-h">Abstand der Ständer</h3>${_rpStudSpace(st)}${_rpStudKind(st, 'Art der Ständer')}` : ''}</div>`, WandRoomPage.face === 'material' ? 'Material' : 'Grösse'];
  return [WandRoomUI.unitsHtml(), `<div class="home-wall is-open"><div class="rp-figs rp-size"${tape ? ' data-tape' : ''}>${fig('width', 'Breite', sure ? 'Breite' : other != null ? tape ? 'Breite im Plan' : `Breite, gemessen ${WandUnits.formatInputValue(other)}` : 'Breite, angenommen')}${fig('height', 'Höhe')}</div>
    <div class="rp-row is-3" role="group" aria-label="Woraus ist die Wand?">${_rpMade(st, board ? WandStuds.MATERIALS.slice(0, 2) : WandStuds.MATERIALS, true)}${board
      ? `<button type="button" class="rp-pick" data-stud-page="suchen" aria-label="${n ? `${n} Ständer, ansehen und ändern` : 'Ständer suchen'}">${_rpLine('<path d="M8 4v16M16 4v16"/><circle cx="8" cy="12" r="2.2"/>')}<span>${n ? `${n} Ständer` : 'Ständer<i> suchen</i>'}</span></button>` : ''}</div>${said || what}</div>`, 'Grösse'];
}

// ---- The studs -----------------------------------------------
// The pages that take the place of the wall's size. studs.js hears them by the words `data-studs` and `data-stud-…`.

WandRoomPage.page = null;                    // null | 'wand' | 'suchen' | 'gefunden' | 'abstand' (tabs in the head) | 'hilfe' | 'klopfen' (pages of their own)
const _RP_STUD_TABS = [['wand', 'Wand'], ['suchen', 'Suchen'], ['gefunden', 'Gefunden'], ['abstand', 'Abstand']];
/** On a phone and a tablet what the wall is made of, the kind and the distance stand under "Material" itself: only the work with the line has tabs. */
const _rpStudTabs = () => (_rpHandy() ? _RP_STUD_TABS.filter(t => t[0] === 'suchen' || t[0] === 'gefunden') : _RP_STUD_TABS);
const _RP_STUD = '#room-pane-masse :is([data-stud-c], [data-stud-edge], [data-stud-width], input[data-seek])';      // its fields

const _rpFew = (label, count, tiles, name = label) => `<div class="rp-few" role="group" aria-label="${name}" style="--n:${count}"><span aria-hidden="true">${label}</span><div>${tiles}</div></div>`;
const _rpStudKind = (st, label = 'Holz oder Metall?') => _rpFew(label, 3, [['wood', 'Holz'], ['metal', 'Metall'], ['unknown', 'Unklar']].map(([k, t]) => _rpAnswer(`kind:${k}`, st.kind === k, t)).join(''));
/** How far apart they are: one of the usual distances, or what two found ones give. */
function _rpStudSpace(st) {
  const unit = WandStuds.unit(), n = st.found.length, m = WandStuds.measured(st), space = WandStuds.spacing(st), std = WandStuds.standard(m);
  return m == null
    ? `<div class="rp-row is-4" role="group" aria-label="Abstand der Ständer">${WandStuds.STANDARD.map(q => _rpAnswer(`spacing:${q.cm}`, st.spacing === q.cm, WandStuds.short(q.cm), '', WandStuds.note(q))).join('')}${_rpAnswer('spacing:0', st.spacing === 0, 'Unklar')}</div>
        <p class="rp-say is-under">${WandStuds.usual()} ${st.spacing === 0 ? 'Bei „Unklar“ zeichnet die App nur den gefundenen Ständer.' : n ? 'Mit einem zweiten Ständer misst die App den Abstand selbst.' : 'Die App rechnet damit, sobald ein Ständer eingetragen ist.'}</p>`
    : `${std && Math.abs(std.cm - m) >= 0.05 ? `<div class="rp-row is-2" role="group" aria-label="Abstand der Ständer">${_rpAnswer('snap:0', !st.snap, `Gemessen ${WandStuds.short(m)}`)}${_rpAnswer('snap:1', st.snap, `Üblich ${WandStuds.short(std.cm)}`, '', WandStuds.note(std))}</div>`
      : `<div class="rp-fig"><span>Von Mitte zu Mitte, in ${unit}</span><b class="rp-fixed">${WandStuds.figure(space)}</b></div>`}
        <p class="rp-say is-under">Abstand ${WandStuds.short(space)}${std && !WandUnits.isImperial() && Math.abs(std.cm - space) < 0.05 ? `, also ${std.note.replace(/^.*, /, '')}` : ''}. Die übrigen Ständer sind berechnet.${std && !st.snap && Math.abs(std.cm - m) >= 0.05 ? ` Üblich sind ${WandStuds.short(std.cm)} (${WandStuds.note(std)}).` : ''}</p>`;
}

/** The studs instead of the wall's size: [head, content, name]. What is drawn anew on every move of the line is not in here (`_rpPageDraw`). */
function _rpStuds() {
  const st = WandStuds.of(), page = WandRoomPage.page, unit = WandStuds.unit(), n = st.found.length;
  const sign = (to, word, icon) => `<button type="button" class="rp-sign" data-stud-page="${to}" aria-label="${word}" title="${word}">${icon}</button>`, back = to => sign(to, 'Zurück', _rpLine('<path d="m14 6-6 6 6 6"/>'));
  if (page === 'klopfen') return [back(''), `<div class="rp-row is-2" role="group" aria-label="Wie klingt die Wand?">${_rpAnswer('knock:drywall', false, 'Hohl', _rpLine(_RP_MADE.drywall))}${_rpAnswer('knock:solid', false, 'Dumpf', _rpLine(_RP_MADE.solid))}</div>
    <p class="rp-say is-under">Klopf an mehreren Stellen. Klingt es hohl und federt leicht, ist es wahrscheinlich Gipskarton. Klingt es dumpf und bleibt hart, ist es wahrscheinlich Beton oder Ziegel. Bist du unsicher, frag die Verwaltung oder eine Fachperson.</p>`, 'Klopfprobe'];
  if (page === 'hilfe') return [back('suchen'), `<ol class="studs-steps">${WandStuds.HELP().map(([b, t]) => `<li><b>${b}</b><span>${t}</span></li>`).join('')}</ol>
    <p class="rp-say is-under">Ein Magnet zeigt keine Leitungen. Prüf vor dem Bohren mit einem Ortungsgerät.</p>`, 'Ständer finden'];
  const few = _rpFew, space = WandStuds.spacing(st), tabs = _rpStudTabs();
  const pm = (dir, word) => (`<button type="button" class="rp-pm" data-rp-step="seek:${dir}" aria-label="Linie nach ${word}">${_rpLine(dir < 0 ? '<path d="M6 12h12"/>' : '<path d="M12 6v12M6 12h12"/>')}</button>`);
  const parts = {
    wand: few(st.guess ? 'Wahrscheinlich, nach der Klopfprobe' : 'Woraus ist die Wand?', 3, _rpMade(st, WandStuds.MATERIALS)) + _rpStudKind(st),
    suchen: `<div class="rp-row is-2"><div class="rp-fig rp-seek"><span>Von links, in ${unit}</span><div class="rp-fig-in">${pm(-1, 'links')}<input ${WandStuds.kind()} data-seek aria-label="Linie, in ${unit} von links">${pm(1, 'rechts')}</div></div><button type="button" class="rp-go" data-seek-set></button></div>
      <div class="rp-row is-2 rp-next"><p class="rp-say">${n ? (space ? `Abstand ${WandStuds.short(space)}. Gestrichelte sind berechnet.` : 'Such den nächsten, oder wähl den Abstand.') : 'Zieh die Linie auf der Wand dorthin, wo ein Ständer ist.'}</p><button type="button" class="rp-go" data-stud-page="hilfe">Wie finde ich einen?</button><button type="button" class="rp-go" data-seek-none hidden>Doch keiner</button></div>`,
    gefunden: _rpFound(st, few, unit),
    abstand: _rpStudSpace(st),
  };
  return [`<div class="rp-parts" role="tablist" aria-label="Ständer">${tabs.map(([id, word]) => `<button type="button" role="tab" id="room-stud-${id}" data-stud-page="${id}" aria-controls="room-stud-${id}-box">${word}</button>`).join('')}</div>${sign('', 'Schliessen', WandIcons.svg('close', 18))}`,
    `<div class="studs rp-finder">${tabs.map(([id, word]) => `<div class="rp-part" data-part="${id}" id="room-stud-${id}-box" role="tabpanel" aria-labelledby="room-stud-${id}"><h3>${word}</h3>${parts[id]}</div>`).join('')}</div>`, 'Ständer'];
}

/** "Gefunden": every stud with its place, by its middle or by both edges, each to be taken away; and how wide one is. The last field is for the next one. */
function _rpFound(st, few, unit) {
  const rows = [...st.found].sort((a, b) => a.c - b.c), edges = st.by === 'edges', wide = rows.find(q => q.w), F = WandStuds.figure;
  const field = (attr, label, v, hint = '') => `<input ${WandStuds.kind()} ${attr} value="${v === null ? '' : F(v)}" placeholder="${hint}" aria-label="${label} in ${unit} von links">`;
  const drop = q => (!q ? '' : `<button type="button" class="rp-sign" data-studs="drop:${q.c}" aria-label="Ständer bei ${WandStuds.short(q.c)} entfernen" title="Entfernen">${WandIcons.svg('close', 16)}</button>`);
  const all = rows.length >= 40 ? rows : [...rows, null];              // 40 are kept (WandStuds.sanitize)
  const list = !edges ? `<div class="rp-studs">${all.map((q, i) => `<div class="rp-fig-in">${field(`data-stud-c="${i}"`, `Ständer ${i + 1}, Mitte`, q ? q.c : null, 'Der nächste')}${drop(q)}</div>`).join('')}</div>`
    : `<div class="studs-edges-head" aria-hidden="true"><span>Linke Kante</span><span>Rechte Kante</span></div>${all.map((q, i) => {      // a stud of which only the middle is known says so instead of an edge
      const d = WandStuds.draft(i), l = d.l ?? (q && q.w ? q.c - q.w / 2 : null), r = d.r ?? (q && q.w ? q.c + q.w / 2 : null);
      return `<div class="studs-edges"><div class="rp-fig-in">${field(`data-stud-edge="${i}:l"`, `Ständer ${i + 1}, linke Kante`, l, q && !q.w ? `Mitte ${F(q.c)}` : q ? '' : 'Der nächste')}</div><div class="rp-fig-in">${field(`data-stud-edge="${i}:r"`, `Ständer ${i + 1}, rechte Kante`, r)}${drop(q)}</div></div>`;
    }).join('')}`;
  const width = !edges ? `<div class="rp-fig"><span>${st.width ? `Breite in ${unit}` : 'Breite, angenommen'}</span><div class="rp-fig-in"><input ${WandStuds.kind()} data-stud-width value="${F(st.width || WandStuds.usualWidth(st))}" aria-label="Breite eines Ständers in ${unit}"></div></div>`
    : wide ? `<div class="rp-fig"><span>Breite, gemessen</span><div class="rp-fig-in"><b class="rp-fixed">${F(wide.w)}</b></div></div>` : '';
  return `<div class="rp-measured">${few(`Von links, in ${unit}`, 2, _rpAnswer('by:center', !edges, 'Mitte') + _rpAnswer('by:edges', edges, 'Beide Kanten'), 'Was hast du gemessen?')}${width}</div>${list}`;
}

/** Which page is the current one, and where the line is. Not in the HTML: a button that is held down must not be written anew under the finger. */
function _rpPageDraw() {
  const pane = _rpEl('room-pane-masse'), face = _rpHandy() && !WandRoomPage.page ? WandRoomPage.face : '';
  for (const f of pane.querySelectorAll('.rp-face')) { const off = f.dataset.of !== face; if (f.hidden !== off) f.hidden = off; }
  const i = pane.querySelector('[data-seek]'), set = pane.querySelector('[data-seek-set]');
  for (const p of pane.querySelectorAll('.rp-part')) p.toggleAttribute('data-on', p.dataset.part === WandRoomPage.page);
  for (const b of pane.querySelectorAll('[role="tab"]')) { const on = b.dataset.studPage === WandRoomPage.page; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  if (!i) return;
  const cm = _rpSeekAt(), text = WandStuds.figure(cm), one = !!_rpSeekOn();
  if (!i.matches('input')) i.textContent = text;
  else if (document.activeElement !== i || i.value === i.defaultValue) { const all = document.activeElement === i; i.value = i.defaultValue = text; if (all) i.select(); }      // half typed, it stays
  set.textContent = one ? 'Doch keiner' : 'Hier ist einer'; set.toggleAttribute('data-new', !one);
  const guess = !!_rpSeekGuess();                                              // on a computed one: "Doch keiner" stands where the help was
  pane.querySelector('[data-seek-none]').hidden = !guess; pane.querySelector('.rp-next [data-stud-page]').hidden = guess;
  for (const b of pane.querySelectorAll('[data-rp-step]')) { const [what, dir] = b.dataset.rpStep.split(':'); if (_rpEnd(what, cm, Number(dir))) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
}

/** To another page of the studs; null or '': back to the wall's size. A figure that can not be keeps one where it stands. */
WandRoomPage.showPage = function (page) {
  page = page || null;
  if (_rpHandy()) { WandRoomPage.face = 'material'; if (page === 'wand' || page === 'abstand') page = null; }      // both stand there
  if (!WandRoomPage.on || page === WandRoomPage.page) return;
  _rpSumDone();
  if (!_rpTake()) return;
  const bad = _rpEl('room-pane-masse').querySelector('[aria-invalid="true"]'), was = WandRoomPage.page;
  if (bad) { bad.focus(); return; }
  WandRoomPage.page = page;
  WandRoomPage.show('masse');
  const pane = _rpEl('room-pane-masse'), t = pane.querySelector('[role="tab"][aria-selected="true"]'), tile = !page && pane.querySelector(was === 'klopfen' ? '[data-studs="material:unknown"]' : '[data-stud-page]');
  (tile || (t && t.checkVisibility() ? t : pane.querySelector('h2'))).focus({ preventScroll: true });
};

// The line: where one looks for a stud. It is not saved and no step to undo.
let _rpSeek = null, _rpLined = false;        // { wall, cm }; is it on the wall as it is drawn now
const _rpSeekAt = () => (_rpSeek && _rpSeek.wall === state.activeWallId && _rpSeek.cm <= state.wall.width ? _rpSeek.cm : Math.round(state.wall.width / 2));
const _rpSeekFit = cm => Math.max(0, Math.min(state.wall.width, Math.round(cm * 1e4) / 1e4));
/** The found stud the line is on (within 3 cm), or null. A computed one is none: nobody has looked there. */
const _rpSeekOn = () => { const st = WandStuds.of(), cm = _rpSeekAt(); return (st && st.found.filter(q => Math.abs(q.c - cm) <= 3).sort((a, b) => Math.abs(a.c - cm) - Math.abs(b.c - cm))[0]) || null; };
/** The computed stud the line is on, when no found one is there. */
const _rpSeekGuess = () => { const cm = _rpSeekAt(); return _rpSeekOn() ? null : WandStuds.list().filter(q => !q.found && Math.abs(q.c - cm) <= 3).sort((a, b) => Math.abs(a.c - cm) - Math.abs(b.c - cm))[0] || null; };
/** What the two buttons of the line speak about now: the middle of the found stud and of the computed one it is on, or null. */
const _rpSeekSays = () => { const on = _rpSeekOn(), guess = _rpSeekGuess(); return { on: on ? on.c : null, guess: guess ? guess.c : null }; };
let _rpSaid = null;                          // the same when the button was pressed: a figure typed before it moves the line in between
/** Is the line on the wall now? Upright under "Suchen", in the column with all four parts. Locked there is none, and a pull says so. */
WandRoomPage.seeking = () => WandRoomPage.on && WandRoomPage.tab === 'masse' && (WandRoomPage.page === 'suchen' || (WandRoomPage.column() && !WandBlatt.pc() && _RP_STUD_TABS.some(t => t[0] === WandRoomPage.page)));
function _rpSeekTo(cm) { _rpSeek = { wall: state.activeWallId, cm: _rpSeekFit(cm) }; render(); _rpPageDraw(); }

/**
 * "Hier ist einer" or "Doch keiner": this is the step to undo. `said`: what the button said when it was pressed (`_rpSeekSays`). It does that or nothing:
 * a figure typed right before it may have brought the line to another stud, and that one is not taken away. Where somebody said there is none, none is
 * computed any more (`missing`), until one is found there.
 */
function _rpSeekSet(said) {
  const { on } = _rpSeekSays(), cm = _rpSeekAt();
  if (said.on === null && on !== null) { showRuleToast(`Bei ${WandStuds.short(on)} ist schon ein Ständer eingetragen.`); return; }
  if (said.on !== null && on !== said.on) { showRuleToast('Dort ist kein Ständer eingetragen.'); return; }
  WandStuds.change(st => {
    if (on === null) { st.found.push({ c: cm, w: null }); st.missing = st.missing.filter(c => Math.abs(c - cm) >= 2); return; }
    st.found = st.found.filter(q => q.c !== on);
    delete WandStuds._draft[String(on)];
    st.missing.push(...WandStuds.list().filter(q => Math.abs(q.c - on) <= 3).map(q => q.c));      // the others would put one there again
  });
}
/** "Doch keiner" at a computed stud. */
function _rpSeekNone(said) {
  const { guess } = _rpSeekSays();
  if (guess === null || guess !== said.guess) return;                         // the line went on: the button speaks of another one now, or is gone
  WandStuds.change(st => st.missing.push(guess));
  _rpEl('room-pane-masse').querySelector('[data-seek-set]').focus({ preventScroll: true });      // the button that was pressed is gone
}

/** A press on the wall: the line comes to the finger and goes along. False: beside the wall. */
WandRoomPage.seekPress = function (e) {
  const pt = getSvgPoint(e), w = toWall(pt.x, pt.y);
  if (w.x < 0 || w.x > state.wall.width || w.y < 0 || w.y > state.wall.height) return false;
  e.preventDefault();
  if (WandRoomPage.page !== 'suchen') WandRoomPage.page = 'suchen';           // the column: all parts are there, this is the one in use
  state.zoneDrag = { seek: true, orig: _rpSeekAt(), moved: true };
  return WandRoomPage.seekMove(e);
};
/** To whole centimetres or half inches; on an enlarged wall to millimetres or eighths. Close to a found stud it goes to its middle, never to a computed one. */
WandRoomPage.seekMove = function (e) {
  const pt = getSvgPoint(e), x = toWall(pt.x, pt.y).x, near = ((WandStuds.of() || {}).found || []).filter(q => scale(Math.abs(q.c - x)) < 12).sort((a, b) => Math.abs(a.c - x) - Math.abs(b.c - x))[0];
  const fine = scale(1) >= 4, u = WandUnits.isImperial() ? (fine ? 0.3175 : 1.27) : fine ? 0.1 : 1;
  _rpSeekTo(near ? near.c : Math.round(x / u) * u);
  return true;
};
WandRoomPage.seekUp = function () { state.zoneDrag = null; render(); WandRoomPage.draw(); return true; };
/** Taken back: a second finger, Escape. */
WandRoomPage.seekBack = d => { _rpSeek = { wall: state.activeWallId, cm: _rpSeekFit(d.orig) }; };

const _RP_LINE = 'wall-seek';                // what its place in the order of Tab is called
/** The keys, when the line or the wall has the focus: left and right move it, Enter is "Hier ist einer". True: the key is used. */
WandRoomPage.seekKey = function (e) {
  const t = e.target, own = !!t && !!t.matches && t.matches(`.zone-key[data-key-for="${_RP_LINE}"]`), arrow = e.key.startsWith('Arrow'), enter = e.key === 'Enter' || e.key === ' ', del = e.key === 'Delete' || e.key === 'Backspace';
  if (!WandRoomPage.seeking() || e.metaKey || e.ctrlKey || !(arrow || ((enter || del) && own))) return false;
  if (!own && !(t === document.body || (t.matches && t.matches('#wall-svg')))) return false;
  if (_rpOver()) return false;
  e.preventDefault(); e.stopImmediatePropagation();
  if (enter) { if (!e.repeat) _rpSeekSet(_rpSeekSays()); }              // held down, it is one press
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const dir = e.key === 'ArrowLeft' ? -1 : 1; let cm = _rpSeekAt(); for (let i = e.shiftKey ? 10 : 1; i; i--) cm = WandFull.nextUnit(cm, dir); _rpSeekTo(cm); }      // ten steps, not the next ten: 101 goes to 91
  return true;
};

/** On the plan, over everything else there: the body for the pointer, the line from the ceiling to the floor, and beside a finger its figure. Called from render(). */
WandRoomPage.seekSvg = function () {
  _rpLined = WandRoomPage.seeking();
  if (!_rpLined) return '';
  const o = toSvg(0, 0), w = scale(state.wall.width), h = scale(state.wall.height), body = `<rect class="stud-seek is-open" data-stud-seek x="${o.x}" y="${o.y}" width="${w}" height="${h}" fill="transparent"/>`;
  const cm = _rpSeekAt(), x = toSvg(cm, 0).x, y = toSvg(0, WandShape.ceilingY(state.wall, cm)).y, end = o.y + h, text = WandStuds.short(cm), tw = text.length * 7.5 + 16, room = WandFocus.insets(), wide = _rpEl('svg-wrapper').clientWidth;
  const px = Math.max(room.left + tw / 2 + 4, Math.min(wide - room.right - tw / 2 - 4, x)), py = Math.max(room.top + 14, y - 16);
  return `${body}<g class="stud-line" pointer-events="none"><line class="is-soft" x1="${x}" x2="${x}" y1="${y}" y2="${end}"/><line x1="${x}" x2="${x}" y1="${y}" y2="${end}"/></g>${WandStuds.signs()}${state.zoneDrag && state.zoneDrag.seek
    ? `<g class="stud-line" pointer-events="none"><rect x="${px - tw / 2}" y="${py - 12}" width="${tw}" height="24" rx="8"/><text x="${px}" y="${py}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600">${text}</text></g>` : ''}`
    + `<rect class="zone-key" data-key-for="${_RP_LINE}" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${WandStuds.figure(state.wall.width)}" aria-valuenow="${WandStuds.figure(cm)}" aria-valuetext="${text} von links${_rpSeekOn() ? ', hier ist ein Ständer' : ''}" aria-label="Linie zum Suchen der Ständer" x="${x - 6}" y="${y}" width="12" height="${end - y}" fill="none" pointer-events="none"/>`;
};

const _rpSizeOpen = i => !!i.dataset.typed || i.value !== i.defaultValue;
/** Typed, and its field was left: it counts as soon as the press that left it is over. */
function _rpNoteSize(el) {
  if (!WandRoomPage.on || !el.isConnected || !_rpSizeOpen(el)) return;
  if (_rpTyped) _rpTake();
  _rpTyped = { size: el.id.replace('room-wall-', '') };
  if (!_rpHeld) _rpSoon();
}
let _rpSetting = false;                      // a size is being set: what is typed in the other field stays (`_rpPut`)
/** The wall gets this width or height (`k`), one step to undo. Only the width says how wide the wall is measured; a tap on − or + (`step`) does not when somebody measured another one. False: Gratis has said why not. */
function _rpSetSize(k, cm, step = false) {
  const i = _rpEl(`room-wall-${k}`);
  if (i) { WandHome.fieldError(i, null, '.rp-size'); i.value = i.defaultValue; delete i.dataset.typed; }      // what counts stands in the field, also after a no
  _rpSetting = true;
  try { return k === 'width' ? setWallSize(cm, state.wall.height, true, step) : setWallSize(state.wall.width, cm); } finally { _rpSetting = false; }
}
/** Take over what is typed for `k`. False: it can not be; then the reason stands at the field, or Gratis shows its notice. */
function _rpTakeSize(k) {
  const i = WandRoomPage.on && _rpEl(`room-wall-${k}`);
  if (!i || !i.matches('input') || !_rpSizeOpen(i)) return true;
  const w = state.wall, v = i.value === i.defaultValue ? w[k] : Math.round(WandUnits.parseInput(i.value) * 1e4) / 1e4;      // the same figure: the exact size stays
  const bad = k === 'width' ? wallSizeProblem(v, w.height) : wallSizeProblem(w.width, v);
  if (!bad) return _rpSetSize(k, v);
  WandHome.fieldError(i, bad.text, '.rp-size');
  return false;
}

// ---- − and + -------------------------------------------------
// Only 40 steps to undo are kept: 45 taps must not push everything before them out of it. And a wall that grows and shrinks under a finger would
// take its doors and lines with it. So quick taps are gathered: `_rpSum` is where they lead, and it is set once.

const _RP_WAIT = 700, _RP_HOLD = 450;        // ms: no further tap, then it counts; a finger this long on it, then it runs
let _rpSum = null, _rpSumTimer = 0;          // { what, wall, was, cm }
let _rpHold = null, _rpHeldOut = false;      // a finger is on − or +: { n: how far it ran, end: at the end }; it ran, so the click after it is none

const _rpSizePm = (k, free) => {
  const most = () => Math.max(WandPlan.FREE[free], state.wall[k]), bound = () => WandPlan.isFree() && most() < WALL_SIZE_CM[k][1];      // Gratis ends earlier, and says so in its own notice
  return {
    at: () => state.wall[k],
    next: (cm, dir, by) => { const [lo, hi] = WALL_SIZE_CM[k], to = Math.max(lo, Math.min(bound() ? most() : hi, Math.round(WandFull.nextUnit(cm, dir, by) * 1e4) / 1e4)); return (to - cm) * dir > 0 ? to : cm; },
    more: (cm, dir) => dir > 0 && bound(),                                    // + does not lead further, but it answers
    end: dir => { if (dir > 0 && bound()) { WandPlan.refuse('wall'); return; } const no = WALL_SIZE_CM[k][dir > 0 ? 1 : 0] + dir; showRuleToast((k === 'width' ? wallSizeProblem(no, state.wall.height) : wallSizeProblem(state.wall.width, no)).text); },
    show: cm => { const i = _rpEl(`room-wall-${k}`); WandHome.fieldError(i, null, '.rp-size'); delete i.dataset.typed; i.value = WandUnits.formatInputValue(cm); },
    done: cm => _rpSetSize(k, cm, true),
  };
};
/** What has − and +: where it is, where one tap leads (`by`: in steps of so many), what is seen meanwhile, how it counts. */
const _RP_PM = {
  width: _rpSizePm('width', 'wallWidthCm'), height: _rpSizePm('height', 'wallHeightCm'),
  seek: { at: () => _rpSeekAt(), next: (cm, dir, by) => _rpSeekFit(WandFull.nextUnit(cm, dir, by)), done: cm => _rpSeekTo(cm), free: true },      // the line only looks: every tap counts at once, and none is a step
  rail: {
    at: () => WandRail.get(state).railYCm,
    next: (cm, dir, by = 1) => _rpRailY(cm + dir * by),
    show: cm => {                                                             // the line runs along, what is saved does not
      const is = state.wall.hanging;
      const field = _rpEl('room-pane-ein').querySelector('[data-built-f="rail"]'); if (field) field.value = WandUnits.formatInputValue(cm);
      state.wall.hanging = { ...WandRail.get(state), railYCm: cm };
      const say = _rpEl('room-pane-ein').querySelector('[data-rail-say]'); if (say) say.textContent = _rpRailText();
      try { render(); } finally { state.wall.hanging = is; }
    },
    done: (cm, was) => { _rpGiven('rail', 'place'); _rpHang({ railYCm: cm }); _rpRailSaid(was); return true; },
  },
};
const _rpEnd = (what, cm, dir) => { const q = _RP_PM[what]; return q.next(cm, dir) === cm && !(q.more && q.more(cm, dir)); };

/** One tap on − or +, or one beat of a finger that stays on it (`by`: in steps of so many). False: it leads no further. */
function _rpStep(what, dir, by) {
  const q = _RP_PM[what];
  if (_rpSum && _rpSum.what !== what) _rpSumDone(true);
  if ((what === 'rail' && !WandRoomPage.railOn()) || (!_rpSum && !_rpTake())) return false;      // a figure half typed counts first; one that can not be has just said so
  const now = _rpSum ? _rpSum.cm : q.at(), to = q.next(now, dir, by);
  if (q.free) { if (to !== now) q.done(to); else if (_rpHold) _rpHold.end = true; return to !== now; }
  if (to === now) {
    if (_rpHold) _rpHold.end = true; else { _rpSumDone(); if (q.end) q.end(dir); }
    return false;
  }
  _rpSum = { what, wall: state.activeWallId, was: _rpSum ? _rpSum.was : now, cm: to };
  q.show(to);
  for (const d of [-1, 1]) { const b = _rpEl('room-page').querySelector(`[data-rp-step="${what}:${d}"]`); if (_rpEnd(what, to, d)) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
  _rpEl('btn-undo').disabled = false;                                         // there is something to take back
  _rpSumSoon();
  return true;
}
const _rpSumSoon = () => { clearTimeout(_rpSumTimer); if (_rpSum && !_rpHold) _rpSumTimer = setTimeout(_rpSumDone, _RP_WAIT); };
/** What − and + have gathered counts now, one step to undo. There and back again is none. `on`: the finger on it goes on. False: it can not be. */
function _rpSumDone(on) {
  const s = _rpSum;
  clearTimeout(_rpSumTimer);
  if (_rpHold && !on) { clearTimeout(_rpHold.timer); if (_rpHold.n) _rpNoClick(); _rpHold = null; }
  _rpSum = null;
  if (!s || !WandRoomPage.on || s.wall !== state.activeWallId || (s.what === 'rail' && !WandRail.isRail(state))) return true;
  if (s.cm !== s.was) return _RP_PM[s.what].done(s.cm, s.was);
  _RP_PM[s.what].show(s.was);
  updateUndoRedoButtons();
  return true;
}

/** It ran: the click that may follow is no tap. */
const _rpNoClick = () => { _rpHeldOut = true; setTimeout(() => { _rpHeldOut = false; }, 350); };
/** A finger comes down on − or +: a tap is the click after it; when it stays, the figure runs, after a while in fives. */
function _rpHoldStart(b) {
  const [what, dir] = b.dataset.rpStep.split(':'), h = _rpHold = { n: 0 };
  h.timer = setTimeout(function beat() {
    if (_rpHold !== h) return;
    if (what === 'seek' && !h.n) { _rpUse(b); _rpHold = h; }                  // the column: the line is on the wall while it runs, not only after the click (`_rpUse` ends what is gathered, and with it the hold)
    if (!_rpStep(what, Number(dir), h.n >= 20 ? 5 : 1)) { h.n++; if (h.end) h.last = [what, Number(dir)]; return; }
    h.n++;
    if (_rpHold === h) h.timer = setTimeout(beat, 80);
  }, _RP_HOLD);
}
/** It is lifted: what ran counts at once, and at the end the reason is said. */
function _rpHoldEnd() {
  const h = _rpHold;
  if (!h) return;
  clearTimeout(h.timer); _rpHold = null;
  if (!h.n) { _rpSumSoon(); return; }                                         // a tap: its click comes now
  _rpNoClick();
  _rpSumDone();
  if (h.last && _RP_PM[h.last[0]].end) _RP_PM[h.last[0]].end(h.last[1]);
}

/** What a figure typed there says about where the thing was measured from (zones.js `measured`). */
const _RP_FROM = { left: { right: false }, right: { right: true }, bottom: { top: false }, top: { top: true } };
/** Move or resize it to a typed figure (cm), never out of the wall. False: no such size. 'edge': it went only as far as the wall goes. */
function _rpPlace(z, what, cm) {
  if (!Number.isFinite(cm) || ((what === 'width' || what === 'height') && cm < 0.5)) return false;
  const W = state.wall.width, H = state.wall.height, b = { x: z.x, y: z.y, width: z.width, height: z.height, from: z.from }, round = v => Math.round(v * 1e4) / 1e4, was = { ...b };
  WandZones.place(b, what, cm, state.wall);
  const to = { width: Math.min(b.width, W), height: Math.min(b.height, H) };
  to.x = Math.max(0, Math.min(b.x, W - to.width)); to.y = Math.max(0, Math.min(b.y, H - to.height));
  const edge = ['x', 'y', 'width', 'height'].some(k => Math.abs(to[k] - b[k]) > 0.01);
  for (const k of ['x', 'y', 'width', 'height']) if (Math.abs(to[k] - z[k]) > 1e-6) z[k] = round(to[k]);
  // Pushed to the end of the wall by a width or a height that is too large: where it stood is kept, so the right figure brings it back (DM-2).
  const slip = what === 'width' && !(z.from && 'right' in z.from) && b.x - to.x > 0.01 ? { left: b.x } : what === 'height' && !(z.from && 'top' in z.from) && to.y - b.y > 0.01 ? { bottom: H - b.y - b.height } : {};
  if (z.from || what === 'right' || what === 'top' || Object.keys(slip).length) WandZones.measured(z, state.wall, { ..._RP_FROM[what], ...slip }, what === 'width' ? undefined : was);      // measured from there: it stays so when the wall gets another size
  return edge ? 'edge' : true;
}

// A figure counts when its field is left, when Enter is pressed, and before anything else is done with the room (`take`).
// It is taken a moment after the field: Tab has moved on by then, and the focus stays where the person went.
// While the mouse is pressed in the sheet it waits for the release: written anew between press and release, a checkbox or a colour would get no click.
let _rpTyped = null, _rpTypedTimer = 0, _rpHeld = false;
const _rpSoon = () => { clearTimeout(_rpTypedTimer); _rpTypedTimer = setTimeout(_rpTake, 0); };
function _rpLetGo() {
  if (!_rpHeld) return;
  _rpHeld = false;
  if (_rpTyped) _rpSoon();                                                    // the click comes first, then this
  _rpSumSoon();
}
function _rpNote(el) {
  const z = WandRoomPage.thing() || ('gast' in document.body.dataset && WandZones.list(state).find(q => q.id === _rpChosen)) || null;      // the window just became too small for a guest: the figure is still about it
  if (!(z || WandRoomPage.picked()) || !el.isConnected || (el.type === 'text' && el.value === el.defaultValue && !el.dataset.typed)) return;
  const typed = { id: z ? z.id : null, f: el.dataset.builtF || el.dataset.f, v: el.type === 'checkbox' ? el.checked : el.value, el, again: !!el.dataset.typed && el.value === el.defaultValue };      // `again`: the figure that stood there, typed: now it is a measured one
  if (_rpTyped && _rpTyped.el !== el) _rpTake();                    // the figure before it, still waiting: a step of its own
  _rpTyped = typed;
  if (!_rpHeld || el.type !== 'text') _rpSoon();                              // a choice list may swallow the release
}
WandRoomPage.take = function () {
  WandPull.done();                                                            // a figure that is being pulled counts as it stands
  _rpSumDone();
  const a = document.activeElement;
  if (a && a.closest('#room-pane-ein .wc')) a.blur();                         // a typed code or a key held down: the colour module takes it then
  _rpTake();
};
/** False: no such figure, and the app has said so. */
function _rpTake() {
  const a = document.activeElement;
  if (!_rpTyped && a && a.matches('#room-pane-ein input[type="text"][data-built-f]')) _rpNote(a);
  if (!_rpTyped && a && a.matches('#room-pane-masse .rp-size input')) _rpNoteSize(a);
  if (!_rpTyped && a && a.matches(_RP_STUD) && _rpStudTyped(a)) _rpTyped = { stud: a };
  if (!_rpTyped && a && a.matches(_RP_CEIL) && a.value !== a.defaultValue) _rpTyped = { ceil: a };
  const t = _rpTyped, z = t && WandZones.list(state).find(q => q.id === t.id);
  _rpTyped = null; clearTimeout(_rpTypedTimer);
  if (t && t.size) return _rpTakeSize(t.size);
  if (t && t.stud) return _rpTakeStud(t.stud);
  if (t && t.ceil) return _rpTakeCeil(t.ceil);
  if (t && t.f === 'rail') return _rpTakeRail(t.el, t.v);
  if (t && t.f && t.f.startsWith('stairs:')) return _rpTakeStairs(t.el, t.f.slice(7), t.v);
  if (!z) return true;
  if (t.f === 'label' && z.kind === 'custom' && !t.v.trim()) t.v = 'Frei halten';      // emptied: the word of its tile, not the one of the full app
  const text = t.el.type === 'text', stood = t.el.defaultValue, was = { x: z.x, y: z.y, width: z.width, height: z.height, clearanceCm: z.clearanceCm }, before = JSON.stringify(z);
  if (text) { t.el.defaultValue = t.v; delete t.el.dataset.typed; }           // said once, also when the browser reports the field again as it goes
  if (t.again) WandZones.measured(z, state.wall, _RP_FROM[t.f] || {});         // the exact place stays
  const typed = text && t.f !== 'label' ? WandUnits.parseInput(t.v) : null, cm = t.f === 'depth' ? _rpFit(typed, _rpPullRange(z, 'depth').slice(1)) : typed;
  const ok = t.again ? true : _RP_PLACE.includes(t.f) ? _rpPlace(z, t.f, cm) : updateZoneField(z.id, t.f, cm === null ? t.v : `${cm} cm`);      // in cm: by way of inches, 1 cm came back as 0.9999…
  if (ok) {
    if (_rpWhat(t.f)) _rpGiven(z.id, _rpWhat(t.f));                          // measured from now on
    if (JSON.stringify(z) !== before) _commitZones();                         // the same again is no step
    // The same figure again (clamped to what stood there): nothing is written anew, so the field gets its text back.
    if (text && t.el.isConnected) t.el.value = t.el.defaultValue = stood;
    if (!WandRoomPage.said(z, was) && ok === 'edge') showRuleToast(`„${z.label}“ steht jetzt am Rand der Wand, weiter geht es nicht.`);
    return true;
  }
  if (!text) { WandRoomPage.draw(); return true; }
  _rpNotThat(t.el, stood);
  return false;
}
/** No such size: the field has the old one again, and the app says so. */
function _rpNotThat(el, stood) {
  el.value = el.defaultValue = stood;
  showRuleToast(`Dieses Mass geht nicht, es bleibt bei ${stood}${_rpUnit() ? ` ${_rpUnit()}` : ''}.`);
}
/** Typed: also the same figure as the assumed width, which is a measured one then. */
const _rpStudTyped = el => !!el.dataset.typed || el.value !== el.defaultValue;
/** A figure about the studs, or where the line is. */
function _rpNoteStud(el) {
  if (_rpWriting || !_rpStudTyped(el)) return;
  if (_rpTyped && _rpTyped.stud !== el) _rpTake();
  _rpTyped = { stud: el };
  if (!_rpHeld) _rpSoon();
}
function _rpTakeStud(el) {
  if (!el.matches('[data-seek]')) {
    const ok = WandStuds.typed(el);
    delete el.dataset.typed;
    if (ok && el.isConnected) el.defaultValue = el.value;                     // one edge alone, waiting for the other: said once, and emptied later it is a new figure
    return ok;
  }
  const cm = WandUnits.parseInput(el.value), ok = Number.isFinite(cm) && cm >= 0 && cm <= state.wall.width;
  if (ok) { el.defaultValue = el.value; _rpSeekTo(cm); return true; }
  el.value = el.defaultValue;
  showRuleToast(`Die Linie bleibt auf der Wand, zwischen 0 und ${WandStuds.short(state.wall.width)}.`);
  return false;
}
/** "Ab Decke" of the rail. */
function _rpTakeRail(el, v) {
  const stood = el.defaultValue, was = WandRail.get(state).railYCm, cm = _rpFit(WandUnits.parseInput(v), [0, state.wall.height - 10]);
  if (!WandRail.isRail(state)) return true;
  if (!Number.isFinite(cm) || cm < 0 || cm > state.wall.height - 10) { _rpNotThat(el, stood); return false; }
  el.defaultValue = v;                                                        // said once, as in _rpTake
  _rpGiven('rail', 'place');
  if (Math.abs(cm - was) > 1e-6) _rpHang({ railYCm: Math.round(cm * 1e4) / 1e4 });
  if (el.isConnected) el.value = el.defaultValue = WandUnits.formatInputValue(WandRail.get(state).railYCm);
  _rpRailSaid(was);
  return true;
}

/** What stands in each tab now: [head beside the name, content, name when it changes]. */
const _rpHtml = {
  ein: _rpEin,
  masse: _rpMasse,
  decke: _rpDecke,
  einheit: _rpEinheit,
  farbe: _rpFarbe,
  wand: () => WandRoomUI.wallsHtml(WandRoomPage.mark),
};

/** Where the focus goes when there is nothing nearer: the tile, or the title of its page. "Farbe" is a part of "Wände". */
const _rpBar = tab => { const t = _rpEl(`room-tab-${tab === 'farbe' ? 'wand' : tab}`); return t && t.checkVisibility() ? t : _rpEl(`room-pane-${tab}`).querySelector('h2'); };

/** How to find the same control again after its tab was written anew. */
function _rpHook(el) {
  if (el.id) return `#${CSS.escape(el.id)}`;
  if (el.dataset.builtSet) return `[data-built-set="${CSS.escape(el.dataset.builtSet)}"][data-v="${CSS.escape(el.dataset.v)}"]`;
  for (const q of ['.wc-field', '.wc-hue', '.wc-code input']) if (el.matches(q)) return q;
  for (const n of ['data-studs', 'data-stud-page', 'data-seek', 'data-seek-set', 'data-seek-none', 'data-stud-c', 'data-stud-edge', 'data-stud-width', 'data-room-unit', 'data-room-shape', 'data-ceil', 'data-room-add-side', 'data-room-wall', 'data-room-corner', 'data-room-take', 'data-room-angle', 'data-room-side', 'data-room-separate', 'data-room-equal', 'data-room-back', 'data-built-f', 'data-f', 'data-built-add', 'data-built-own', 'data-built-close', 'data-colour', 'data-wall-colour', 'data-wall-own', 'data-wall-back', 'data-tone-wall', 'data-zone-delete', 'data-rail-off', 'data-stairs-off', 'data-part-go', 'data-rp-step', 'data-dg-step'])
    if (el.hasAttribute(n)) return `[${n}="${CSS.escape(el.getAttribute(n))}"]`;
  return null;
}

let _rpIn = null;                            // the part of the column that is used: it stays where it is when another one above it gets longer or shorter
/**
 * In the column all four stand under each other: the one in use is the current one, so a colour is seen on the wall there, too. What is chosen goes with
 * that, its fields close and all below them moves. The wall's size, its material and the ceiling do not need that: there it stays chosen and nothing moves.
 * The pages of the studs do, their line stands on the wall. `key`: the focus came by a key, so where it is must be seen, and a figure that was left counts by itself (`_rpSoon`).
 */
function _rpUse(el, key) {
  const p = el.closest('.rp-pane'), to = p && p.dataset.pane;
  if (!p || to === WandRoomPage.tab) return;
  if (WandRoomPage.column() && WandRoomPage.picked() && (to === 'decke' || (to === 'masse' && !WandRoomPage.page))) {
    const a = document.activeElement, own = !!a && a.closest('#room-pane-ein');
    if (WandFocus.on) WandFocus.stop();
    if (own && a.closest('.wc')) a.blur();
    if (!key && (own || (_rpTyped && _rpTyped.f))) _rpTake();                 // a figure of the chosen thing counts before what is clicked: 90 is still cm when "Zoll" comes. Not `take`: that would make a step of every tap on +
    if (WandRoomPage.part === 'farbe') WandRoomPage.showPart('mass', true);     // its colours were in use: sizes are set on the drawing
    return;
  }
  _rpIn = p;
  WandRoomPage.show(to, true);
  if (key && WandRoomPage.column() && el.isConnected) el.scrollIntoView({ block: 'nearest' });
}

let _rpWriting = false;
/** Write one tab, only when it changed. The focus, the place it is scrolled to and a half typed wall size, with what is wrong about it, stay. */
function _rpPut(id) {
  const pane = _rpEl(`room-pane-${id}`), tools = pane.querySelector('.rp-tools'), box = pane.querySelector('.rp-scroll'), h = pane.querySelector('h2'), said = _rpHtml[id](), [head, , title] = said;
  const html = said[1];
  if (title && h.textContent !== title) h.textContent = title;
  if (tools._html === head && box._html === html) { if (id === 'ein') _rpPartDraw(); if (id === 'masse') _rpPageDraw(); if (id === 'farbe') _rpToneDraw(); return; }
  const a = document.activeElement, hook = pane.contains(a) ? _rpHook(a) : null, top = box.scrollTop, walls = box.querySelector('.rp-walls'), along = walls && walls.scrollLeft;
  const of = [state.activeWallId, WandUnits.getSystem(), state.wall.width, state.wall.height].join('|');
  const wrong = i => i.hasAttribute('aria-invalid') && box.querySelector('.field-error').textContent;
  const typed = box._of === of || _rpSetting ? [...box.querySelectorAll('.rp-size input')].filter(_rpSizeOpen).map(i => [i.id, i.value, i.dataset.typed, wrong(i)]) : [];
  const low = _rpIn && _rpIn !== pane && WandRoomPage.column() ? _rpIn : null, stood = low && low.getBoundingClientRect().top;
  _rpWriting = true;                                                          // a field that goes with the old text was not left
  if (tools._html !== head) tools.innerHTML = tools._html = head;
  if (box._html !== html) {
    box.innerHTML = box._html = html; box._of = of; box.scrollTop = top;
    for (const [f, v, t, no] of typed) { const i = _rpEl(f); if (!i) continue; i.value = v; if (t) i.dataset.typed = t; if (no) WandHome.fieldError(i, no, '.rp-size'); }
  }
  _rpWriting = false;
  if (id === 'wand') WandRoomUI.drawn(box, along);
  if (id === 'ein') _rpPartDraw();
  if (id === 'farbe') _rpToneDraw();
  if (id === 'masse') _rpPageDraw();                                          // before the focus goes back: what is hidden takes none
  if (hook && !pane.contains(document.activeElement)) {
    const to = pane.querySelector(hook) || _rpBar(id);           // what had the focus is gone (removed, closed): the tab
    to.focus({ preventScroll: true });
    if (to.matches('input[inputmode]')) to.select();
  }
  if (low) _rpEl('room-page').scrollTop += low.getBoundingClientRect().top - stood;      // some browsers do that themselves, then it is nothing
}

/** Does the content go on below the edge? Then the edge fades (theme-home.css). */
WandRoomPage._more = function () {
  for (const e of [_rpEl('room-page'), ...document.querySelectorAll('.rp-scroll')]) e.toggleAttribute('data-more', e.scrollHeight - e.scrollTop - e.clientHeight > 4);
  for (const e of document.querySelectorAll('#room-pane-wand :is(.rp-walls, .rp-offer), #room-pane-farbe .rp-whos')) { e.toggleAttribute('data-left', e.scrollLeft > 4); e.toggleAttribute('data-right', e.scrollWidth - e.scrollLeft - e.clientWidth > 4); }      // walls go on to the side
  _rpClear();
};
/** The card of the open wall stands clear of the fade: there it is only as wide as the free strip beside the card. A card one pulls out of the strip is cut off, so it fades like the others. */
function _rpClear() {
  const strip = document.querySelector('#room-pane-wand .rp-walls'), on = strip && strip.querySelector('[aria-pressed="true"]');
  if (!on) return;
  const s = strip.getBoundingClientRect(), r = on.getBoundingClientRect();
  for (const [name, free] of [['--fade-l', r.left - s.left], ['--fade-r', s.right - r.right]]) strip.style.setProperty(name, `${free < -1 ? 28 : Math.min(28, Math.max(0, Math.floor(free)))}px`);
}

let _rpChosen = null, _rpProject = null, _rpOpened = 0;
/** The bar, the tabs and what is in them follow the state. Called from WandHome.update(), so after every change and every step back. */
WandRoomPage.draw = function () {
  if (!WandRoomPage.on) { _rpGuest(); return; }
  if (WandRoomPage.tab === 'einheit' && !_rpHandy()) _rpGo('masse');           // the window became a computer's: there the unit stands in the head of "Grösse"
  _rpWhose();
  const made = (WandStuds.of() || {}).material;                                // the pages belong to what the wall is made of: another answer, a step back or another wall ends them
  if (WandRoomPage.page && made !== (WandRoomPage.page === 'klopfen' ? 'unknown' : 'drywall')) WandRoomPage.page = null;
  const z = WandRoomPage.thing();
  if (!z && getEditMode() === 'zones' && state.ui.selectedZoneId) { setEditMode('frames'); return; }      // a step back took it away: only the choice ends. It comes here again.
  if (!WandRoomPage.railOn() && !WandRoomPage.stairsOn()) {                     // a thing was chosen after it, another wall is open, or a step back took it away
    _rpPicked = null;
    if (state.zoneDrag && (state.zoneDrag.rail || state.zoneDrag.stairs)) state.zoneDrag = null;      // and with it a pull: what is not there is not moved on
  }
  const it = z ? z.id : _rpPicked && { rail: _RP_RAIL, stairs: _RP_STAIRS }[_rpPicked.what];
  const shown = it && it !== _rpChosen && WandRoomPage.column();               // in the column its part may be below or above what is seen
  if (it !== _rpChosen) { const had = !!_rpChosen; _rpChosen = it; if (!_rpStay && window.WandBlatt) WandBlatt.chose(!!it, had); WandRoomPage.part = 'mass'; WandRoomPage.own = false; _rpEl('room-pane-ein').querySelector('.rp-scroll').scrollTop = 0; }
  if (it && WandRoomPage.tab !== 'ein') {                                       // chosen on the plan from another tab
    _rpGo('ein');
    if (WandRoomPage.column()) _rpIn = null;
  }
  if (WandRoomPage.tab === 'ein' && !WandRoomPage.column() && !_rpStudsOpen()) WandRoomPage.page = null;
  const seen = _rpRow().map(id => `${id} ${_rpColour(id)}`).join();
  if (WandRoomPage.tab !== 'farbe') _rpDecide();                              // in the column the buttons say so already before the first tap
  else if (WandRoomPage.all && seen !== _rpSeen && !_rpSame()) { WandRoomPage.all = false; _rpNarrow(); }      // a step back made the walls differ again: "Alle", chosen or not, was for what is gone
  _rpSeen = seen;
  const other = _rpGround();                                                  // to a "Farbe", or back
  if (state.zoneDrag && state.zoneDrag.moved) { if (!state.zoneDrag.pull) _rpPut('ein'); return; }       // the figures run along; the rest cannot change now. A field that is pulled is not written anew under the finger (`_rpPullShow`)
  for (const id of ['wand', 'farbe']) _rpEl(`room-pane-${id}`).toggleAttribute('data-away', id !== WandRoomPage.sub);      // in the column the two share one place. Both change before anything is written: with both away the column is short, and whoever measures then makes the browser scroll it
  for (const id of Object.keys(_rpHtml)) {
    const on = id === WandRoomPage.tab, pane = _rpEl(`room-pane-${id}`);
    pane.toggleAttribute('data-on', on);
    _rpPut(id);
  }
  if (shown) WandRoomPage.toTop('ein'); else WandRoomPage._more();
  if (window.WandBlatt && WandBlatt.named) WandBlatt.named();
  if (other || WandRoomPage.seeking() !== _rpLined) render();                  // the line of the studs comes and goes with their page
};

/** Another project was opened: all in it counts as measured. The first save, or "Als Kopie speichern" (autosave.js), only gives this one another id. */
function _rpWhose() {
  const project = (state.project && state.project.currentProjectId) || null;
  if (project && project === _rpProject) return;
  if (WandProjects._opened !== _rpOpened) for (const q of Object.values(_rpFresh)) q.clear();
  _rpProject = project; _rpOpened = WandProjects._opened;
}
/** The page of something built in that is chosen in "Gestalten": only this one part, and nothing of the plan. `data-gast` on the body: it is there (theme-home.css). */
function _rpGuest() {
  const z = WandRoomPage.thing(), b = document.body.dataset, pane = _rpEl('room-pane-ein');
  if (!pane) return;
  if (!z) {
    if (!('gast' in b)) return;
    delete b.gast;
    _rpWriting = true;                                                        // a field that goes with its thing was not left
    for (const e of pane.querySelectorAll('.rp-tools, .rp-scroll')) { e.textContent = ''; e._html = e._of = null; }
    _rpWriting = false;
    pane.removeAttribute('data-on');
    _rpEl('room-page').setAttribute('aria-label', 'Messen');
    _rpChosen = null; WandRoomPage.part = 'mass'; WandRoomPage.own = false;
    return;
  }
  _rpWhose();
  if (!('gast' in b)) { b.gast = ''; if (b.homeSettings) WandFull.settings(false); }      // the page of a sofa that was chosen before
  WandRoomPage.tab = 'ein'; _rpEl('room-page').setAttribute('aria-label', z.label);
  if (z.id !== _rpChosen) { const had = !!_rpChosen; _rpChosen = z.id; if (!_rpStay) WandBlatt.chose(true, had); WandRoomPage.part = 'mass'; WandRoomPage.own = false; _rpEl('room-page').scrollTop = 0; }
  if (state.zoneDrag && state.zoneDrag.moved) { if (!state.zoneDrag.pull) _rpPut('ein'); return; }
  for (const id of Object.keys(_rpHtml)) _rpEl(`room-pane-${id}`).toggleAttribute('data-on', id === 'ein');
  _rpPut('ein');
  WandRoomPage._more();
  if (WandBlatt.named) WandBlatt.named();
}

/** Is something typed about the studs that does not count yet? Then their page stays, and one finds it there again. */
const _rpStudsOpen = () => !!_rpEl('room-pane-masse').querySelector('.studs [aria-invalid]') || WandStuds.waiting();

/** "Farbe" opens: for all walls when they have one colour, else for the open one. So nothing is painted over by a choice of before. */
const _rpDecide = () => { WandRoomPage.all = _rpSame(); };      // the wall stays large where it is: the dots beside A, B … say that all are meant
let _rpSeen = '';                           // the joined walls and their colours when the room was last drawn
/** From the whole row, there for "Alle", back to the open wall. */
function _rpNarrow() {
  if (!WandRoomPage.wide) return;
  WandRoomPage.wide = false; state.view.userAdjusted = false; queueMicrotask(() => WandFull.settle());
}
/** The part that is the current one now. */
function _rpGo(tab) {
  const whole = WandRoomUI.whole();
  WandRoomPage.tab = tab;
  if (tab === 'wand' || tab === 'farbe') WandRoomPage.sub = tab;
  if (tab !== 'farbe') _rpNarrow();
  if (whole !== WandRoomUI.whole()) queueMicrotask(() => WandFull.settle());      // wide windows: under "Wände" the open wall alone, elsewhere the row
}
/** What the blueprint shows now, for theme-home.css: the colours of the walls, or the chosen thing in its colour. `late`: the blue wall is seen first, then its colour comes. True: something else than before. */
function _rpGround(late) {
  const b = document.body.dataset, now = () => `${b.room}|${'tint' in b}|${'rpLook' in b}|${'above' in b}`, was = now();
  b.room = 'plan';
  if (WandRoomPage.coloured()) b.rpLook = ''; else delete b.rpLook;      // not `data-look`: that is "Umschauen" in 3D, where "Ganz" is away
  if (WandRoomPage.fromAbove()) b.above = ''; else delete b.above;
  if (!WandRoomPage.tinted()) delete b.tint; else if (!('tint' in b)) b.tint = late ? 'late' : 'now';
  return was !== now();
}

/** From "Anordnung" to "Farbe" and back, by their tabs. In the column they change places where they stand: nothing scrolls. */
WandRoomPage.showSub = function (to) {
  WandRoomUI.leavePage(); WandRoomPage.mark = null; WandRoomUI._sheet = null;
  WandRoomPage.show(to, WandRoomPage.column());
  if (to === 'wand') WandRoomUI.showOpen();
  _rpEl(`room-sub-${to}-${to}`)?.focus({ preventScroll: true });              // the tab that was pressed is the other part's, which is away now
};

/** Go to a tab. `quiet`: the finger or the focus is there already (the column), nothing scrolls. */
WandRoomPage.show = (tab, quiet) => _rpStays(() => _rpShow(tab, quiet));
function _rpShow(tab, quiet) {
  if (!WandRoomPage.on || !_rpHtml[tab]) return;
  if (!quiet && window.WandBlatt) WandBlatt.paged();                          // somebody asked for this page: it stands in the place of the tiles
  if (tab !== WandRoomPage.tab && WandFocus.on) WandFocus.stop();              // what was large belongs to the tab that is left
  if (tab !== 'ein' && WandRoomPage.picked()) { const page = WandRoomPage.page; WandRoomPage.take(); _rpUnpick(); if (tab === 'masse') WandRoomPage.page = page; }      // what is chosen belongs to "Einbauen"; a page of the studs that was just asked for stays
  if (tab !== 'masse' && !quiet && !_rpStudsOpen()) WandRoomPage.page = null;      // in the column it stays as it is while another part is in use: nothing jumps
  if (tab !== 'wand' && !quiet) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; }                    // the pages of "Wände", the same
  if (tab !== 'farbe') { WandRoomPage.colourTake(); WandRoomPage.tones = 'farben'; }      // in the column, where both parts are there, it changes nothing to be seen
  if (tab === 'farbe' && (!quiet || WandRoomPage.tab !== 'farbe')) _rpDecide();
  if (tab !== WandRoomPage.tab && ((tab === 'farbe' && WandRoomPage.tab === 'wand') || (tab === 'wand' && WandRoomPage.tab === 'farbe'))) WandImagePool._toastDismiss();      // "Wand D angefügt" is about the part that is left
  const late = WandRoomPage.tab === 'wand';
  _rpGo(tab);
  const other = _rpGround(late);
  WandRoomPage.draw();
  if (!quiet) { WandRoomPage.toTop(tab); if (tab === 'wand') WandRoomUI.showOpen(); }
  if (other) render(); else WandFull.update();     // is there anything for "Fokus" in this tab
}
/** The beginning of a tab: in the column under its title, upright in its 160 px. */
WandRoomPage.toTop = function (tab) {
  const pane = _rpEl(`room-pane-${tab}`);
  if (WandRoomPage.column()) _rpEl('room-page').scrollTop = pane.offsetTop - document.querySelector('#room-page > .rp-top').offsetHeight; else pane.querySelector('.rp-scroll').scrollTop = 0;
  WandRoomPage._more();
};

/** The tab "Raum" opens with when nobody asked for one: with more than one wall "Wände", so another wall is two taps away (owner, 26.12.), else the first one, "Grösse" (job 90). */
WandRoomPage.first = () => (WandWalls.list(state).length > 1 ? 'wand' : 'masse');

/** Into the room, or to another tab of it. `mark`: the id of a built-in thing that is chosen then ('ein'), 'left' or 'right' ('wand'). */
WandRoomPage.enter = function (tab = 'ein', mark = null) {
  if (tab === 'masse') WandRoomPage.face = 'size';
  if (!window.WandHome || !WandHome.on() || !_rpEl('room-page')) return false;
  const first = !WandRoomPage.on, near = WandFull.where() === 'free';      // somebody went nearer: the room shows the same part of the wall
  if (first) {
    if (window.WandSelect && WandSelect.on) WandSelect.stop();
    if (window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');          // there is no 3D in the room, and none comes into it
    if (window.WandFocus && WandFocus.on) WandFocus.stop();
    WandHome._settings = null; WandHome._wall = false;                             // the form of the menu closes: studs.js finds its fields by the first match
    if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true);
    setEditMode('frames'); state.selectedGuideId = null;                     // the delete key would take it from in here
    if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
    WandHome.update();                                                       // the settings of what was chosen close
    WandFull._guard(null);                                                   // the small bar's place on the wall is not kept in here
    WandRoomPage.on = true; WandBlatt.paged(); _rpProject = null; _rpOpened = WandProjects._opened;
  }
  WandRoomUI.leavePage();
  WandRoomPage.mark = tab === 'ein' ? null : mark; WandRoomUI._sheet = null;
  _rpGo(_rpHtml[tab] ? tab : 'ein'); _rpDecide();
  _rpGround();
  WandHome.update();                                                         // the bar, the tabs
  WandHome.stepMark();
  if (first) WandFull.enter(_rpEl('room-page'));
  WandRoomPage.show(WandRoomPage.tab);
  if (first && !near) WandFull.glideTo(computeFitView()); else render();
  const thing = tab === 'ein' && mark && WandZones.list(state).find(z => z.id === mark && WandZones.builtIn(z));
  if (thing) _rpStays(() => selectZone(thing.id));
  (thing ? _rpHead() : document.querySelector('#room-page .is-marked') || _rpBar(WandRoomPage.tab)).focus({ preventScroll: true });
  return true;
};

/**
 * A wall size that is typed but not confirmed counts before one goes on: out of the room, or to another wall. The same for the studs (WandStuds.unsettled). A width dropped
 * without a word would make a plan with holes in the wrong places. False: it can not be; "Grösse" says why, and one stays.
 * `back`: the back gesture always leads out; a figure that can not be is named in a message. Staying would mean a new history
 * entry without a tap, and a browser may skip such entries: the next gesture would then leave the app.
 */
WandRoomPage.keep = function (back) {
  if (WandRoomPage.guest()) { WandRoomPage.take(); return true; }              // a figure of the thing is taken, or refused with a word
  if (back) { _rpSumDone(); _rpKeepSize(true); _rpKeepStuds(true); return true; }      // the size first: what the studs draw anew would drop it
  return _rpSumDone() && _rpKeepStuds() && _rpKeepSize();
};
function _rpKeepStuds(back) {
  if (!WandRoomPage.on) return true;
  const open = WandStuds.unsettled(_rpEl('room-pane-masse'));
  if (!open) return true;
  const [field, text, box] = open;
  if (back) { WandStuds._draft = {}; showRuleToast(`${text} Die Ständer bleiben, wie sie waren.`); const b = _rpEl('room-pane-masse').querySelector('.rp-scroll'); b._html = null; WandRoomPage.draw(); return true; }
  WandRoomPage.page = 'gefunden'; WandRoomPage.face = 'material';            // where the fields are
  WandRoomPage.show('masse');
  const pane = _rpEl('room-pane-masse'), i = pane.querySelector(field), page = WandRoomPage.column() ? _rpEl('room-page') : pane.querySelector('.rp-scroll');
  WandHome.fieldError(i, text, box);
  i.focus(); i.select();
  const under = i.closest(box).nextElementSibling.getBoundingClientRect().bottom + 8 - page.getBoundingClientRect().bottom;
  if (under > 0) page.scrollTop += under;                                    // what is wrong is read, too, in 160 px
  return false;
}
function _rpKeepSize(back) {
  for (const k of ['width', 'height']) {
    if (_rpTakeSize(k)) continue;
    const i = _rpEl(`room-wall-${k}`);
    if (!i.hasAttribute('aria-invalid')) return !!back;                       // Gratis said no in its own notice; what counts stands in the field, so the way out is free again
    if (back) { showRuleToast(`${document.querySelector('#room-pane-masse .rp-size + .field-error').textContent} Die Wand bleibt, wie sie war.`); WandHome.fieldError(i, null, '.rp-size'); i.value = i.defaultValue; delete i.dataset.typed; continue; }
    WandRoomPage.face = 'size';
    WandRoomPage.show('masse');
    _rpEl(`room-wall-${k}`).select();
    return false;
  }
  return true;
}

// ---- Saving by itself (autosave.js) ----------------------------

/** Something is typed in here that does not count yet: then nothing newer from another window takes its place. A figure in the field with the focus is known to autosave.js. */
WandRoomPage.half = () => WandRoomPage.live() && (WandRoomUI.half() || _rpHalf());
const _rpHalf = () => (!!_rpTyped || !!_rpSum || [..._rpEl('room-page').querySelectorAll('.rp-size input')].some(_rpSizeOpen)
  || WandStuds.waiting() || !!_rpEl('room-page').querySelector('[aria-invalid="true"], [data-stud-width][data-typed]'));
/**
 * The page goes away or saving was asked for: what is typed in here counts now, as on every way out of the room, and not a moment
 * later (`_rpSoon`), when it would come too late. `all`: false when only the tab is changed; then no figure that may be half typed.
 * False: it can not be, and the room says why.
 */
WandRoomPage.settle = function (all) {
  if (!WandRoomPage.live()) return true;
  if (!_rpSumDone()) return false;
  const a = document.activeElement, open = !_rpTyped && !!a && a.matches('#room-page [inputmode]');
  if ((all || !open) && !_rpTake()) return false;
  if (!all || !WandRoomPage.on) return true;
  if (!WandRoomPage.keep()) return false;
  if (WandRoomUI.takeAngle() !== false) return true;                          // the page stays, so what waits for its button is not named
  WandRoomUI.apply();                                                         // it is no angle: the page says so, as the sheet of the full app does (SV-2)
  return false;
};

/** Back to the wall with its pictures; false when a typed size holds one here (`keep`), then whoever wanted to go on stops. `popped`: the back gesture (home-zurueck.js), which always leads out. */
WandRoomPage.leave = function (popped) {
  if (!WandRoomPage.on) return false;
  const near = WandFull.where() === 'free';
  WandRoomPage.take(); WandRoomPage.colourTake();
  if (!WandRoomPage.keep(popped)) return false;
  WandRoomUI.leavePage();
  WandRoomUI._sheet = null;
  cancelZoneDrag();
  if (window.WandFocus && WandFocus.on) WandFocus.stop();
  WandRoomPage.on = false; WandRoomPage.mark = null;     // first, so whoever asks finds the room closed
  delete document.body.dataset.room; delete document.body.dataset.tint; delete document.body.dataset.rpLook; delete document.body.dataset.above;
  for (const e of document.querySelectorAll('#room-page :is(.rp-tools, .rp-scroll)')) { e.textContent = ''; e._html = e._of = null; }
  setEditMode('frames');                                                     // what was chosen in the room is not chosen on the wall
  _rpChosen = _rpPicked = _rpSeek = WandRoomPage.page = null; WandRoomPage.part = 'mass'; WandRoomPage.own = false; WandRoomPage.tones = 'farben'; WandRoomPage.all = WandRoomPage.wide = false; WandRoomPage.sub = 'wand';
  WandHome.update();
  WandHome.stepMark();
  WandReady.back();                                                          // the card "Bereit" may have come while the room was open
  if (near) render(); else WandFull.glideTo(computeFitView());
  _rpEl('btn-step-room').focus({ preventScroll: true });
  return true;
};

(function initRoomPage() {
  if (!window.WandHome || !WandHome.on() || !_rpEl('home-dock')) return;

  const page = document.createElement('section');
  page.id = 'room-page'; page.className = 'room-page'; page.setAttribute('aria-label', 'Messen');
  page.innerHTML = '<div class="rp-top"><span aria-hidden="true">Messen</span></div>' + [['masse', 'Grösse'], ['ein', 'Einbauen'], ['decke', 'Decke'], ['einheit', 'Einheit'], ['wand', 'Wände'], ['farbe', 'Wände']]
    .map(([id, name]) => `<div class="rp-pane" id="room-pane-${id}" data-pane="${id}" role="group" aria-label="${id === 'farbe' ? 'Farbe der Wände' : name}"><div class="rp-h"><h2 tabindex="-1">${name}</h2><div class="rp-tools"></div></div><div class="rp-scroll"></div></div>`).join('');
  document.querySelector('.app-body').append(page);
  WandRoomUI.bind(_rpEl('room-pane-wand'));
  WandPull.mount(page, _RP_PULL, { begin: _rpPullBegin, move: _rpPullMove, end: _rpPullEnd, back: _rpPullBack });
  const walk = document.createElement('div');                                 // not in the header and not in the switch: job 51 rebuilds both
  walk.id = 'rp-walk'; walk.hidden = true; walk.setAttribute('role', 'group'); walk.setAttribute('aria-label', 'Weiter im Zoom');
  walk.innerHTML = `<button type="button" data-rp-walk="-1">${_rpLine('<path d="M15 5l-7 7 7 7"/>', 24, 22)}<span>Voriges</span></button><button type="button" data-rp-walk="1"><span>Nächstes</span>${_rpLine('<path d="M9 5l7 7-7 7"/>', 24, 22)}</button>`;
  const said = document.createElement('p');                                   // what is unusual about the stairs, spoken (`_rpPartDraw`)
  said.id = 'rp-said'; said.className = 'visually-hidden'; said.setAttribute('role', 'status');
  page.after(walk, said);
  walk.addEventListener('click', e => {
    const b = e.target.closest('[data-rp-walk]');
    if (!b) return;
    WandRoomPage.take();
    const q = _rpNext(Number(b.dataset.rpWalk));
    if (q) q.go();
  });

  const arrows = e => {
    const tab = e.target.closest('[role="tab"]'), all = tab ? [...tab.parentElement.children] : [], i = all.indexOf(tab), n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (i < 0 || n === undefined) return;
    e.preventDefault(); e.stopPropagation();
    const to = all[(n + all.length) % all.length];
    to.click(); to.focus({ preventScroll: true });
  };
  page.addEventListener('keydown', arrows);      // the two of "Wände", and the parts of the chosen thing

  page.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('.wc')) WandRoomPage.colourTake(); }, true);      // not in every browser does a button take the focus away
  // The parts of the chosen thing: at its colours the wall is the real one, at its figures the blueprint.
  const usePart = e => { const p = e.target.closest('#room-pane-ein .rp-part'); if (p && p.dataset.part !== WandRoomPage.part) WandRoomPage.showPart(p.dataset.part, true); };
  page.addEventListener('focusin', usePart); page.addEventListener('click', usePart);
  // A press waits for its click (`_rpUse`): what is chosen above it closes only then, else the column would move under the finger and the click would miss. A finger that
  // scrolls changes nothing. A press without a click (a finger that stayed on the field) counts a moment later. The two that are pulled to a colour do not wait: it is seen on the wall meanwhile.
  let pressed = false, waits = null, soon = 0;
  const calm = () => { const el = waits; clearTimeout(soon); pressed = false; waits = null; if (el && el === document.activeElement) _rpUse(el); };
  window.addEventListener('pointerdown', e => { clearTimeout(soon); waits = null; pressed = e.target instanceof Node && page.contains(e.target); _rpIn = pressed ? e.target.closest('.rp-pane') : null; if (pressed && e.button === 0 && e.isPrimary && e.target.closest('#room-pane-farbe .wc-field')) _rpUse(e.target); }, true);
  page.addEventListener('input', e => { if (e.target.matches('#room-pane-farbe .wc-hue')) _rpUse(e.target); }, true);      // at its first move, a finger may as well scroll; before the module draws the colour
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { if (pressed) { clearTimeout(soon); soon = setTimeout(calm, 500); } }, true);
  window.addEventListener('keydown', calm, true);
  page.addEventListener('focusin', e => { _rpIn = e.target.closest('.rp-pane'); if (pressed) waits = e.target; else _rpUse(e.target, true); });
  page.addEventListener('click', e => { waits = null; calm(); _rpUse(e.target); });
  page.addEventListener('click', e => { if (e.target.closest('[data-rp-measured]')) { const cm = WandMounting.otherWidth(state); if (cm != null) _rpSetSize('width', cm); } });      // the width that was measured at the wall (KW-2)
  page.addEventListener('click', e => { if (e.target.closest('[data-room-add-side], [data-room-wall]')) WandRoomPage.mark = null; WandRoomUI.roomClick(e); });
  page.addEventListener('click', e => {
    const at = q => e.target.closest(q), add = at('[data-built-add]'), z = WandRoomPage.thing(), colour = at('#room-pane-ein [data-colour]'), set = at('[data-built-set]'), part = at('[data-built-part]'), own = at('[data-built-own]');
    const dot = at('[data-wall-colour]'), sub = at('[data-room-sub]'), who = at('[data-tone-wall]');
    if (add) WandRoomPage.add(add.dataset.builtAdd);
    else if (dot) _rpPaint(dot.dataset.wallColour);
    else if (at('[data-wall-own]')) WandRoomPage.showTones('eigen', e.detail ? '.wc-field' : '.wc-code input');      // by a key to the code; after a finger the keyboard of a phone would cover the wall
    else if (at('[data-wall-back]')) WandRoomPage.showTones('farben', '[data-wall-own]');
    else if (sub) WandRoomPage.showSub(sub.dataset.roomSub);
    else if (at('[data-room-duo]')) { const to = at('[data-room-duo]').dataset.roomDuo; WandRoomPage.show(to); _rpEl(`room-duo-${to}-${to}`)?.focus({ preventScroll: true }); }
    else if (at('[data-stud-cards]')) WandOrt.page('staender');
    else if (who) WandRoomPage.pickWall(who.dataset.toneWall);
    else if (at('[data-room-shape]')) _rpShapeTo(at('[data-room-shape]').dataset.roomShape);
    else if (part) WandRoomPage.showPart(part.dataset.builtPart);
    else if (own) WandRoomPage.showOwn(own.dataset.builtOwn === 'open');
    else if (at('[data-part-go]')) {                                          // to the rule and back: the button that led there is not to be seen any more
      WandRoomPage.showPart(at('[data-part-go]').dataset.partGo);
      _rpEl('room-pane-ein').querySelector(WandRoomPage.part === 'rule' ? '#rp-rule-name' : '[data-part-go="rule"]')?.focus({ preventScroll: true });
    }
    else if (set && WandRoomPage.stairsOn()) { if (set.getAttribute('aria-pressed') === 'true') return; WandRoomPage.take(); WandStairs.change(set.dataset.builtSet.slice(7), set.dataset.v === 'yes'); }
    else if (set && z) { if (set.getAttribute('aria-pressed') === 'true') return; WandRoomPage.take(); if (updateZoneField(z.id, set.dataset.builtSet, set.dataset.v)) _commitZones(); }      // the chosen one again changes nothing
    else if (at('[data-stud-page]')) WandRoomPage.showPage(at('[data-stud-page]').dataset.studPage);
    else if (at('[data-seek-set], [data-seek-none]')) { const said = _rpSaid || _rpSeekSays(); _rpSaid = null; if (at('[data-seek-set]')) _rpSeekSet(said); else _rpSeekNone(said); }
    else if (at('[data-built-close]')) { WandRoomPage.take(); _rpUnpick(); }
    else if (at('[data-rail-off]')) WandRoomPage.dropRail();
    else if (at('[data-stairs-off]')) WandRoomPage.dropStairs();
    else if (at('[data-rp-step]')) { const [what, dir] = at('[data-rp-step]').dataset.rpStep.split(':'); if (_rpHeldOut) _rpHeldOut = false; else _rpStep(what, Number(dir)); }
    else if (colour && z) { WandRoomPage.take(); if (updateZoneField(z.id, 'colour', colour.dataset.colour)) _commitZones(); }
  });
  page.addEventListener('focusin', e => { if (e.target.matches(`#room-pane-ein input[inputmode], ${_RP_STUD}, ${_RP_CEIL}`)) e.target.select(); });      // a figure is typed over
  page.addEventListener('change', e => { if (e.target.matches('#room-pane-ein :is([data-built-f], [data-f])')) _rpNote(e.target); else if (e.target.matches(_RP_STUD)) _rpNoteStud(e.target); else if (e.target.matches(_RP_CEIL)) _rpNoteCeil(e.target); });
  // "Unklar": how one finds out. Heard after studs.js, which writes the answer down; the button was written anew by then, so its way up is asked, not the page.
  document.addEventListener('click', e => { if (WandRoomPage.on && e.composedPath().includes(page) && e.target.closest('[data-studs="material:unknown"]') && (WandStuds.of() || {}).material === 'unknown') WandRoomPage.showPage('klopfen'); });
  page.addEventListener('focusout', e => { if (!_rpWriting && e.target.matches('.rp-size input') && document.activeElement !== e.target) _rpNoteSize(e.target); });      // still the active one: only the window was left, and the figure may be half typed
  page.addEventListener('focusout', e => { if (!_rpWriting && e.target.matches('#room-pane-ein [data-built-f]') && e.target.dataset.typed && e.target.value === e.target.defaultValue && document.activeElement !== e.target) _rpNote(e.target); });      // the same figure again is no change for the browser
  page.addEventListener('focusout', e => { if (e.target.matches('#room-pane-masse [data-stud-width]') && document.activeElement !== e.target) _rpNoteStud(e.target); });      // the same figure again is no change for the browser
  page.addEventListener('pointerdown', e => {
    _rpHeld = true; _rpHeldOut = false;
    _rpSaid = e.target.closest('[data-seek-set], [data-seek-none]') ? _rpSeekSays() : null;
    clearTimeout(_rpSumTimer);                                                // not between a press and its click
    const pm = e.button === 0 && e.target.closest('[data-rp-step]');
    if (pm) { if (_rpHold) _rpSumDone(); _rpHoldStart(pm); }
  }, true);
  page.addEventListener('contextmenu', e => { if (e.target.closest('.rp-pm')) e.preventDefault(); });      // a finger that stays on it
  for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, e => { if (t !== 'blur' || e.target === window) _rpHoldEnd(); }, true);
  // What − and + have gathered, and a wall size whose field was left, count before anything else that is done, wherever.
  window.addEventListener('click', e => {
    if (!WandRoomPage.live() || !e.target.closest || e.target.closest('[data-rp-step]')) return;
    WandPull.done();                                                          // another finger on "Rückgängig"
    _rpSumDone();
    const f = _rpTyped && _rpTyped.stud, box = f && f.closest('.studs-edges, .rp-fig-in'), about = e.target.closest('[data-studs], [data-seek-set], [data-seek-none], [data-stud-page]');
    if (!_rpSaid || !e.detail) _rpSaid = about && about.matches('[data-seek-set], [data-seek-none]') ? _rpSeekSays() : null;      // by a key; a press has said it already
    if (f && about && about.matches('[data-studs^="drop:"]') && box.contains(about)) { _rpTyped = null; return; }      // the stud goes, and with it what was just typed about it
    if (f || (about && document.activeElement && document.activeElement.matches(_RP_STUD))) {
      if (!_rpTake() && about) { e.preventDefault(); e.stopImmediatePropagation(); }      // it can not be: that is read first
      return;
    }
    const a = document.activeElement, ceil = _rpTyped ? _rpTyped.ceil : a && a.matches(_RP_CEIL) && !a.closest('.rp-fig').contains(e.target) && a;
    if (ceil) { if (!_rpTake() && e.target.closest('#room-pane-decke')) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const size = _rpTyped ? _rpTyped.size : a && a.matches('.rp-size input') && !a.closest('.rp-fig').contains(e.target) && a.id.replace('room-wall-', '');      // a button takes the focus away in most browsers, not in all
    if (!size || _rpTake() || _rpEl(`room-wall-${size}`).hasAttribute('aria-invalid')) return;
    e.preventDefault(); e.stopImmediatePropagation();                         // Gratis shows its notice: that is read first
  }, true);
  window.addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key) && !((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-rp-step]'))) _rpSumDone(); }, true);
  for (const t of ['pointerup', 'pointercancel', 'keydown']) window.addEventListener(t, _rpLetGo, true);
  window.addEventListener('blur', _rpLetGo);                                     // the window's own: a field that is left does not come here
  window.addEventListener('pointermove', e => { if (!e.buttons) { _rpHoldEnd(); _rpLetGo(); } }, { passive: true, capture: true });      // released where the page did not hear it
  page.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.repeat && e.target.matches('[data-seek-set], [data-seek-none]')) e.preventDefault();      // held down, it is one press
    if (e.key === 'Enter' && e.target.matches('.rp-size input')) { const id = e.target.id; e.preventDefault(); _rpTake(); _rpEl(id).select(); }      // the next one is typed over it
    if (e.key === 'Enter' && e.target.matches(_RP_PULL)) { const own = _rpHook(e.target), pane = e.target.closest('.rp-pane'); e.preventDefault(); _rpTake(); pane.querySelector(own)?.select(); }      // also when it was refused or is the same: 90 after 80 is 90, not 8090
    if (e.key === 'Enter' && e.target.matches(_RP_STUD)) {                    // it counts, and the next field is there
      const { studC: c, studEdge: edge } = e.target.dataset, [i, side] = edge ? edge.split(':') : [], own = _rpHook(e.target);
      e.preventDefault();
      if (!_rpTake()) { if (e.target.isConnected) e.target.select(); return; }
      const pane = _rpEl('room-pane-masse'), to = pane.querySelector(c ? `[data-stud-c="${+c + 1}"]` : !edge ? own : side === 'l' ? `[data-stud-edge="${i}:r"]` : `[data-stud-edge="${+i + 1}:l"]`) || pane.querySelector(own);
      if (to) { to.focus({ preventScroll: true }); to.select(); to.scrollIntoView({ block: 'nearest' }); }
    }
  });
  page.addEventListener('scroll', WandRoomPage._more, { passive: true, capture: true });      // the sheet and each tab's content
  // The window became too small for a guest: what is typed counts, and the thing is let go of.
  matchMedia('(min-width: 1000px) and (orientation: landscape)').addEventListener('change', () => { if (!('gast' in document.body.dataset) || WandRoomPage.guest()) return; WandRoomPage.take(); if (!WandRoomPage.on && getEditMode() === 'zones') setEditMode('frames'); else WandRoomPage.draw(); });
  let beside = WandRoomPage.column();
  addEventListener('resize', () => { if (!WandRoomPage.on) return; if (beside !== WandRoomPage.column()) { beside = !beside; WandRoomPage.draw(); } WandRoomPage._more(); });      // turned: "Eigene Farbe" is a page upright and stands below the others in the column

  // What was typed in a field since which step: while no step came of it, a step back there is the browser's.
  // `_undone`: the browser has taken all of it back, the figure from before the typing (`_stood`) is there again: nothing is half typed, so the next step back is one of the app (GB-X1).
  page.addEventListener('input', e => {
    const i = e.target, now = state.history[state.historyIndex];
    if (!i.matches('input[type="text"]')) return;
    if (i._since !== now) i._stood = i.defaultValue;
    i._since = now; i._undone = e.inputType === 'historyUndo' && i.value === i._stood;
  });
  page.addEventListener('focusout', e => { delete e.target._since; delete e.target._undone; });

  // The pictures are at rest in the room: no menu, no double click of theirs (home-focus.js hears its own), and the keys that choose, copy, paste, group or lock them do nothing.
  const wall = _rpEl('svg-wrapper');
  for (const t of ['dblclick', 'contextmenu']) wall.addEventListener(t, e => { if (WandRoomPage.on) { e.preventDefault(); e.stopPropagation(); } }, true);
  const asked = () => !!(window.WandDialogs && WandDialogs.top && WandDialogs.top()) || !!_rpEl('wand-ask');
  window.addEventListener('keydown', e => {
    if (!WandRoomPage.live() || asked()) return;
    const field = e.target.matches && e.target.matches('input, textarea, select');
    if (WandRoomPage.on && (e.ctrlKey || e.metaKey) && !field && 'avxcdgl2'.includes(e.key.toLowerCase())) { if (/^[dgl]$/i.test(e.key)) e.preventDefault(); e.stopImmediatePropagation(); return; }      // nor do these become a bookmark, a search or the address bar of the browser (KW-8)
    if ((e.ctrlKey || e.metaKey) && state.zoneDrag && 'zy'.includes(e.key.toLowerCase())) { e.preventDefault(); e.stopImmediatePropagation(); cancelZoneDrag(); return; }      // a step back in the middle of a pull: the pull is what goes back
    const i = e.target, again = e.shiftKey || e.key.toLowerCase() !== 'z', own = field && ((i._since !== undefined && i._since === state.history[state.historyIndex] && (again || !i._undone || i.defaultValue !== i._stood)) || (i.matches('[data-stud-edge]') && WandStuds.waiting()));      // typed, and no step came of it: the line of the studs, one edge alone, a figure that can not be
    const back = (e.ctrlKey || e.metaKey) && !e.altKey && { z: e.shiftKey ? redo : undo, y: redo }[e.key.toLowerCase()];
    if (back && field && !own && i.matches('#room-page input[type="text"]') && !i.closest('.wc') && !i.dataset.typed && i.value === i.defaultValue) { e.preventDefault(); e.stopImmediatePropagation(); delete i._since; delete i._undone; back(); return; }      // after Enter the field has the focus and nothing is half typed: the step goes back; else the browser takes back what is typed
    if (e.key !== 'Escape' || (!WandRoomPage.on && document.querySelector('.ctx-menu')) || (_rpHandy() && document.getElementById('room-wall-menu'))) return;      // an open menu closes first, and hears it itself
    // One thing at a time: a colour being pulled, a colour of one's own, what is half typed and its field, a drag, what is chosen, then the room.
    e.preventDefault(); e.stopImmediatePropagation();
    if ([..._rpEl('room-page').querySelectorAll('.wc')].some(m => m._colour.back())) return;      // a colour in the middle of a pull goes back first, and the module stays; a code half typed is as it was
    if (WandRoomPage.own && e.target.closest && e.target.closest('.rp-own')) {
      WandRoomPage.showOwn(false);
    } else if (WandRoomPage.tab === 'farbe' && WandRoomPage.on && ((WandRoomPage.tones === 'eigen' && !WandRoomPage.column()) || (e.target.closest && e.target.closest('#room-pane-farbe .wc')))) {      // from "Eigene Farbe" back to the ready-made ones; in the column, where both are there, out of the field
      if (WandRoomPage.column()) _rpEl('room-pane-farbe').querySelector('[data-wall-own]').focus({ preventScroll: true }); else WandRoomPage.showTones('farben', '[data-wall-own]');
    } else if (field && _rpEl('room-page').contains(e.target)) {
      if (e.target.matches('.rp-size input')) WandHome.fieldError(e.target, null, '.rp-size');
      const [i, side] = (e.target.dataset.studEdge || '').split(':');
      if (e.target.matches(_RP_STUD) && !e.target.matches('[data-seek]')) WandHome.fieldError(e.target, null, i ? '.studs-edges' : '.rp-fig-in');
      if (i && side in WandStuds.draft(i)) { delete WandStuds.draft(i)[side]; const box = _rpEl('room-pane-masse').querySelector('.rp-scroll'); box._html = null; WandRoomPage.draw(); }       // half typed: as it was saved
      if ('defaultValue' in e.target && (e.target.value !== e.target.defaultValue || e.target.dataset.typed)) { e.target.value = e.target.defaultValue; delete e.target.dataset.typed; if (WandRoomUI._sheet) WandRoomUI._sheetChanged(e.target.id); }
      _rpBar(WandRoomPage.tab).focus({ preventScroll: true });
    } else if (state.zoneDrag) cancelZoneDrag();
    else if (WandRoomPage.part === 'rule' && !WandRoomPage.column()) { WandRoomPage.showPart('mass'); _rpEl('room-pane-ein').querySelector('[data-part-go="rule"]')?.focus({ preventScroll: true }); }
    else if (WandRoomPage.picked() && WandBlatt.level() === 'page') WandBlatt.back();
    else if (WandRoomPage.guest()) { _rpUnpick(); _rpEl('btn-step-design').focus({ preventScroll: true }); }
    else if (WandRoomPage.picked()) { _rpUnpick(); (_rpEl('room-tab-ein').checkVisibility() ? _rpEl('room-tab-ein') : _rpEl('btn-step-room')).focus({ preventScroll: true }); }
    else if (WandRoomPage.page && WandRoomPage.tab === 'masse') WandRoomPage.showPage(WandRoomPage.page === 'hilfe' ? 'suchen' : null);
    else if (WandRoomPage.tab === 'wand' && WandRoomUI.page()) WandRoomUI.back();
    else if (WandBlatt.level() === 'page') WandBlatt.back();
    else WandRoomPage.leave();
  }, true);
})();

// ---- The blueprint -------------------------------------------
// Drawn for `x, y, w, h` in any unit: the lines keep their width (theme-home.css, vector-effect).

const _rpNum = v => +(+v).toFixed(2);
const _rpRect = (x, y, w, h) => `<rect x="${_rpNum(x)}" y="${_rpNum(y)}" width="${_rpNum(w)}" height="${_rpNum(h)}"/>`;

/** A picture: a pale dashed outline. */
WandRoomPage.frameSvg = (f, x, y, w, h) => `<g class="rp-pale">${f.shape === 'circle' || f.shape === 'oval' ? `<ellipse cx="${_rpNum(x + w / 2)}" cy="${_rpNum(y + h / 2)}" rx="${_rpNum(w / 2)}" ry="${_rpNum(h / 2)}"/>` : _rpRect(x, y, w, h)}</g>`;

/** The lines inside a radiator (ribs), a fireplace (mantel and opening) and a basin (its bowl), as one path. */
const _RP_DRAW = {
  heizkoerper: (x, y, w, h) => { const k = Math.max(3, Math.min(14, Math.round(w / h * 6))); return Array.from({ length: k - 1 }, (_, i) => `M${_rpNum(x + w * (i + 1) / k)} ${_rpNum(y)}v${_rpNum(h)}`).join(''); },
  cheminee: (x, y, w, h) => `M${_rpNum(x)} ${_rpNum(y + h * 0.1)}h${_rpNum(w)}M${_rpNum(x + w * 0.32)} ${_rpNum(y + h)}v${_rpNum(-h * 0.46)}h${_rpNum(w * 0.36)}v${_rpNum(h * 0.46)}`,
  lavabo: (x, y, w, h) => `M${_rpNum(x + w * 0.1)} ${_rpNum(y + h * 0.22)}h${_rpNum(w * 0.8)}q0 ${_rpNum(h * 0.56)} ${_rpNum(-w * 0.24)} ${_rpNum(h * 0.56)}h${_rpNum(-w * 0.32)}q${_rpNum(-w * 0.24)} 0 ${_rpNum(-w * 0.24)} ${_rpNum(-h * 0.56)}`,
};
/** Slanting lines across a box ("Nicht bohren"), at most nine. */
function _rpHatch(x, y, w, h) {
  const n = 9, out = [];
  for (let i = 1; i < n; i++) {
    const t = (w + h) * i / n, a = [x + Math.min(t, w), y + Math.max(0, t - w)], b = [x + Math.max(0, t - h), y + Math.min(t, h)];
    out.push(`M${_rpNum(a[0])} ${_rpNum(a[1])}L${_rpNum(b[0])} ${_rpNum(b[1])}`);
  }
  return out.join('');
}

/** A thing on the wall: furniture as pale as a picture, what is built in as a white drawing. */
WandRoomPage.thingSvg = function (z, x, y, w, h) {
  if (!WandZones.builtIn(z)) return `<g class="rp-pale">${_rpRect(x, y, w, h)}</g>`;
  return `<g class="rp-built${z.kind === 'niche' ? ' is-niche' : WandZones.isArea(z) ? ' is-area' : ''}${z === WandRoomPage.thing() ? ' is-picked' : ''}" data-rp-thing="${escHtml(z.id)}">${_rpShape(z, x, y, w, h)}</g>`;
};
/**
 * A window or a door as it was chosen under "Form" (WandFurniture.openingOf, job 89): the shapes of `_wfFront` (furniture.js) as lines, close to the little pictures on the
 * tiles. Every form, every number of sashes and either side of the hinges has a drawing of its own; clear or frosted glass has none. Bars are finer than what parts two sashes.
 */
function _rpOpening(z, look, x, y, w, h) {
  const n = _rpNum, kx = w / z.width, ky = h / z.height, s = look.sashes, pw = w / s, all = draw => Array.from({ length: s }, (_, i) => draw(x + pw * i, i)).join('');
  const line = (d, cls = '') => (d ? `<path${cls && ` class="${cls}"`} d="${d}"/>` : ''), box = (a, b, c, d) => `M${n(a)} ${n(b)}h${n(c)}v${n(d)}h${n(-c)}z`;
  const parts = top => Array.from({ length: s - 1 }, (_, i) => { const a = x + pw * (i + 1), t = top(a); return `M${n(a)} ${n(t)}V${n(y + h)}`; }).join('');
  if (z.kind === 'window') {
    if (look.design === 'bogen') {
      const r = WandFurniture.archOf(z.width, z.height) * ky, top = a => y + r - r * Math.sqrt(Math.max(0, 1 - ((a - x - w / 2) / (w / 2)) ** 2));
      return line(`M${n(x)} ${n(y + h)}V${n(y + r)}A${n(w / 2)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h)}z`, 'is-body') + line(`M${n(x)} ${n(y + r)}h${n(w)}${parts(top)}`);
    }
    const over = look.design === 'oberlicht' ? y + h * 0.27 : y, q = WandFurniture.barsOf(z.width / s, z.height);
    return _rpRect(x, y, w, h) + line((over > y ? `M${n(x)} ${n(over)}h${n(w)}` : '') + parts(() => over))
      + (look.design === 'sprossen' ? line(all(a => Array.from({ length: q.v }, (_, i) => `M${n(a + pw * (i + 1) / (q.v + 1))} ${n(y)}v${n(h)}`).join(''))
        + Array.from({ length: q.h }, (_, i) => `M${n(x)} ${n(y + h * (i + 1) / (q.h + 1))}h${n(w)}`).join(''), 'is-fine') : '');
  }
  const e = Math.min(pw * 0.15, 12 * kx), slide = look.design === 'schiebe', grip = y + h - Math.min(105 * ky, h * 0.5);
  const inner = a => ({
    kassette: () => box(a + e, y + e, pw - 2 * e, h * 0.42) + box(a + e, y + e * 1.8 + h * 0.42, pw - 2 * e, h * 0.58 - e * 2.8),
    glas: () => box(a + e, y + e, pw - 2 * e, h * 0.52),                          // as on its tile: glass above, a plain leaf below
    balkon: () => box(a + e * 0.7, y + e * 0.7, pw - e * 1.4, h - e * 2.4),
    schiebe: () => box(a + e, y + e, pw - 2 * e, h - 2 * e),
  }[look.design] || (() => ''))();
  const lap = Math.min(pw * 0.08, 7 * kx);                                        // one leaf before the other
  return _rpRect(x, y, w, h) + line(all(inner) + parts(() => y) + (slide ? all((a, i) => (i ? `M${n(a - lap)} ${n(y)}v${n(h)}` : '')) + `M${n(x + e / 2)} ${n(grip - 14 * ky)}v${n(28 * ky)}` : ''))
    + (slide ? '' : all((a, i) => `<circle cx="${n(a + pw * ((s === 2 ? i === 1 : look.hinge === 'right') ? 0.08 : 0.92))}" cy="${n(grip)}" r="${n(Math.min(pw, h) * 0.03)}"/>`));
}

/** What is built in as lines: its box, and what tells it from the others. */
function _rpShape(z, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, s = Math.min(w, h), path = d => `<path d="${d}"/>`, n = _rpNum;
  const look = WandFurniture.openingOf(z), own = z.furniture && _RP_DRAW[z.furniture.model];
  if (look) return _rpOpening(z, look, x, y, w, h);
  const more = own ? path(own(x, y, w, h))
    : z.kind === 'custom' ? path(`M${n(x)} ${n(y)}L${n(x + w)} ${n(y + h)}M${n(x + w)} ${n(y)}L${n(x)} ${n(y + h)}`)
    : z.kind === 'no-drill' ? path(_rpHatch(x, y, w, h))
    : z.kind === 'outlet' ? `<circle cx="${_rpNum(cx)}" cy="${_rpNum(cy)}" r="${_rpNum(s * 0.2)}"/>`
    : z.kind === 'switch' ? path(`M${_rpNum(x)} ${_rpNum(cy)}H${_rpNum(x + w)}`) : '';
  return _rpRect(x, y, w, h) + more;
}

/** Another wall beside the open one, in its own centimetres (room-ui.js). `d`: that wall's data. */
WandRoomPage.wallSvg = (u, d) => `<g class="rp-next"><rect class="rp-board" width="${u.width}" height="${u.height}"/>`
  + WandZones.list(d).filter(z => z.kind === 'furniture' || WandZones.builtIn(z)).map(z => WandRoomPage.thingSvg(z, z.x, z.y, z.width, z.height)).join('')
  + d.frames.map(f => WandRoomPage.frameSvg(f, f.x, f.y, f.width, f.height)).join('') + '</g>';

/** Lines on a wall this dark are white, on a lighter one dark blue: at this lightness both read equally well (3.4 : 1, before they are made quiet). */
const _RP_DARK = 0.26, _rpDark = d => WandHome.wallLum(d) < _RP_DARK;
/**
 * The colour of a wall over its drawing (job 56), in its own centimetres: its outline, also under a slope, and of what stands on it only window, door and stairs, as quiet
 * lines the colour runs through. Always there on the blueprint; how much of it is seen is the one number --rp-tint on #wall-svg, so it goes on softly while render() writes all this
 * anew. `d`: another wall's data. `k`: px per cm. `head`: px that are free above the wall.
 */
WandRoomPage.tintSvg = function (id, letter, d, k, head) {
  const wall = d.wall, pts = l => l.map(([x, y]) => `${_rpNum(x)},${_rpNum(y)}`).join(' '), steps = WandStairs.shape(wall), open = d === state, above = head >= 26, inset = Math.max(1, Math.min(10, (wall.width * k - 12) / 2));      // in a narrow wall the letter stands in its middle, never beside it
  return `<g class="rp-tint${open ? ' is-open' : ''}${_rpDark(d) ? ' is-dark' : ''}" data-tint-wall="${escHtml(id || '')}"><polygon class="rp-tint-wall" points="${pts(WandShape.outline(wall))}" fill="${WandHome.wallFill(d)}"/>`
    + (steps ? `<clipPath id="rp-tint-${letter || 0}"><rect width="${wall.width}" height="${wall.height}"/></clipPath><polygon class="rp-tint-line" clip-path="url(#rp-tint-${letter || 0})" points="${pts(steps.steps)}"/>` : '')
    + WandRoomPage.order(WandZones.list(d).filter(z => z.kind === 'window' || z.kind === 'door')).map(z => `<g class="rp-tint-line">${_rpShape(z, z.x, z.y, z.width, z.height)}</g>`).join('')
    + (letter ? `<text class="${above ? 'is-above' : 'is-in'}" x="${above ? 0 : _rpNum(inset / k)}" y="${_rpNum((above ? -9 : 24) / k)}" font-size="${_rpNum(16 / k)}">${letter}</text>` : '') + '</g>';
};
/** The same for the open wall, after everything that stands on it. Called from render(). */
WandRoomPage.tint = function () {
  if (!WandRoomPage.plan()) return '';
  const o = toSvg(0, 0), k = state.view.pxPerCm * state.view.zoom;
  return `<g class="rp-tint-open" transform="translate(${_rpNum(o.x)} ${_rpNum(o.y)}) scale(${k})">${WandRoomPage.tintSvg(state.activeWallId, WandRoom.letter(state, state.activeWallId) || '', state, k, WandRoomPage.above(o.y))}</g>`;
};
/** How many px are free over `y` (px on the wall's area), below the header. */
WandRoomPage.above = y => y + _rpEl('svg-wrapper').getBoundingClientRect().top - WandFull.headEnd();

/** The room from above, over the wall's area and not in it: no finger there may move a picture, pull or enlarge the wall behind it. Written anew only when something of it changed. */
function _rpAbove() {
  let host = _rpEl('room-above');
  if (!WandRoomPage.fromAbove()) { if (host && host._html) { host.textContent = ''; host._html = null; } return; }
  if (!host) {
    host = document.createElement('div'); host.id = 'room-above'; document.querySelector('.canvas-area').append(host);
    host.addEventListener('click', e => { const r = host.getBoundingClientRect(); WandRoomUI.choose(WandRoomUI.aboveAt(host, e.clientX - r.left, e.clientY - r.top)); });
    host.addEventListener('keydown', e => { const g = (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-above-wall]'); if (g) { e.preventDefault(); WandRoomUI.choose(g.dataset.aboveWall); } });
  }
  const i = WandFull.insets(true), w = _rpEl('svg-wrapper').getBoundingClientRect(), r = host.getBoundingClientRect(), x = w.left - r.left + i.left, y = w.top - r.top + i.top;
  const d = WandRoomUI.fromAbove({ x, y, width: w.width - i.left - i.right, height: w.height - i.top - i.bottom });
  if (host._html === d.svg) return;
  const set = (n, v) => host.style.setProperty(n, `${_rpNum(v)}px`);
  set('--rp-x', d.at[0]); set('--rp-y', d.at[1]); set('--rp-coarse', 50 * d.k); set('--rp-fine', (d.k < 0.5 ? 50 : 10) * d.k);
  const on = document.activeElement && host.contains(document.activeElement) && document.activeElement.dataset.aboveWall;
  host.innerHTML = host._html = d.svg;
  if (on != null && on !== false) host.querySelector(`[data-above-wall="${CSS.escape(on)}"]`)?.focus({ preventScroll: true });
}

/** The squares behind the wall: 50 cm, and 10 cm where they are not too close. They lie on the wall's corner. Called from render(). */
WandRoomPage.grid = function () {
  if (!WandRoomPage.plan()) return;
  _rpAbove();
  const o = toSvg(0, 0), k = state.view.pxPerCm * state.view.zoom, st = _rpEl('wall-svg').style, set = (n, v) => st.setProperty(n, `${_rpNum(v)}px`);
  const coarse = 50 * k, fine = (k < 0.5 ? 50 : 10) * k;
  set('--rp-x', o.x); set('--rp-y', o.y); set('--rp-coarse', coarse); set('--rp-fine', fine);
  // The wall glides: the same squares as far as the eye passes, drawn for the way (WandFull._beyond). They go with it.
  _rpEl('wall-svg').querySelector('.rp-far')?.remove();
  const far = WandFull._out;
  if (!far) return;
  const lines = step => {
    if ((far.w + far.h) / step > 1200) return '';                    // a whole house far away: squares nobody could tell apart
    let d = '';
    for (let x = far.x + ((o.x - far.x) % step + step) % step; x < far.x + far.w; x += step) d += `M${_rpNum(x + 0.5)} ${_rpNum(far.y)}v${_rpNum(far.h)}`;
    for (let y = far.y + ((o.y - far.y) % step + step) % step; y < far.y + far.h; y += step) d += `M${_rpNum(far.x)} ${_rpNum(y + 0.5)}h${_rpNum(far.w)}`;
    return d;
  };
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', 'rp-far'); g.innerHTML = `<path class="is-fine" d="${lines(fine)}"/><path d="${lines(coarse)}"/>`;
  _rpEl('wall-svg').prepend(g);
};
