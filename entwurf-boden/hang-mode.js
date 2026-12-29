// ============================================================
// WANDKOMPOSITION — The screen of the mode "Aufhängen" (Zuhause, job 22)
// ============================================================
// Dark, one thing at a time, readable at arm's length: the wall on top (beside
// it on a wide screen), below it one question or the large figures (from the left, from the right, how high) and one main button. What
// comes next is decided in hang-guide.js; here are the sentences and the drawing.
// When everything hangs (data-done) the end is light: the wall in its own colour, no header,
// the sign and one sentence on a green sheet. The colours are in theme-home.css.
//
// Nothing can be moved here: the planner behind it is inert and gets no keys. The bar below (beside it on its side) and
// "Finden" stay: "Gestalten" and "Messen" lead out (job 107). "Plus", the place and undo rest.
// Every step is saved at once. The screen stays on where the browser allows it.
//
// The ways in: the step "Hängen" in the bar (home-ui.js) and "Jetzt aufhängen" on the card "Bereit zum Aufhängen".
// All call WandHangMode.enter(). Gratis shows them locked (plan.js).
// ============================================================

window.WandHangMode = window.WandHangMode || {};

/** The mode, not its picture that still fades after closing (`_hmFade`). */
const _hmRoot = () => document.querySelector('#hang-mode:not([data-gone])');
WandHangMode.on = () => !!_hmRoot();
WandHangMode.HOLD_MS = 400;        // a new screen takes no tap that long: the main button lies where the last one was
WandHangMode._until = 0;
WandHangMode._from = null;         // the button that opened it; the focus goes back there
WandHangMode._row = null;          // the row of the check whose two answers are open
WandHangMode._saved = true;
WandHangMode._stamp = null;        // the saved project as this window wrote it last

// ---- Figures and names -------------------------------------

const _hmNum = v => String(Math.round(v * 10) / 10).replace('.', ',');
/** "4,5 cm" or 1 3/4″ */
const _hmLen = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm) : `${_hmNum(cm)} cm`).replace(/ /g, '\u00a0');      // the number never without its unit
const _hmBig = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm) : `${_hmNum(cm)}<small>cm</small>`);
const _hmEven = d => Math.abs(d) < 0.05;
const _hmQuote = z => `„${escHtml(z.label || 'Möbel')}“`;
const _hmName = p => escHtml(p.name).replace(/^(Bild|Leiste) /, '$1&nbsp;');      // the number never alone on a line
/** A picture with several holes: everything is measured from hole 1 (the left one, of two above each other the upper one), so it is said. */
const _hmOne = function (p) {
  const h = (WandMounting.get(state).marks[p.id] || {}).holes || [];
  return h.length < 2 ? '' : ` für Loch 1 (${_hmEven(h[1].left - h[0].left) ? 'oben' : 'links'})`;
};
const _hmAdj = p => { const one = _hmOne(p); return !one ? '' : one.endsWith('(oben)') ? ' oberen' : ' linken'; };      // where only one picture is meant: "vom linken Kreuz"
const _hmVon = p => (p.alone ? ' der Leiste' : ` von ${_hmName(p)}`);
const _hmThe = (p, start) => (p.alone ? `${start ? 'Die' : 'die'} Leiste` : _hmName(p));
/** On a ledge the plan's upper edge is where the pictures stand; a lip in front may be higher. */
const _hmLip = p => (p.z ? 'Gemeint ist die Fläche, auf der die Bilder stehen, nicht ein Rand vorne.' : '');
const _hmOf = p => `${_hmOne(p)}${_hmVon(p)}`;      // "das Kreuz" + " von Bild 1" or " für Loch 1 (links) von Bild 1"
// Where a tape cannot be held as usual (hang-guide.js): under a slope, above the steps, in a niche.
const _hmFromLeft = height => (WandGuide.slopeInWay(height, 'left') ? 'von links, unten am Boden gemessen' : 'von links');
const _hmFromRight = height => (WandGuide.slopeInWay(height, 'right') ? 'von rechts, unten am Boden gemessen' : 'von rechts');
const _hmFromFloor = left => (WandGuide.foot(left) ? 'vom Boden am Fuss der Treppe' : 'vom Boden');
/** Does the thing hang in the niche its hole lies in? One that hangs in front of it has no nail at the back (HK-5: the hook reaches up into it, and that is said). */
const _hmDeep = (n, pic) => !!n && !(pic && (pic.x >= n.x + n.width || pic.x + pic.width <= n.x || pic.y >= n.y + n.height || pic.y + pic.height <= n.y));
/** What has to be said to it, as whole sentences. floor: is the height told from the floor? both: is it measured from the right as well? */
const _hmHold = (left, height, floor, both, pic) => [(WandGuide.slopeInWay(height, 'left') || (both && WandGuide.slopeInWay(height, 'right'))) && 'Übertrag die Stelle vom Boden senkrecht nach oben.',
  floor && WandGuide.foot(left) && 'Miss die Höhe am Fuss der Treppe, nicht ab einer Stufe, und übertrag sie waagrecht.',
  _hmDeep(WandGuide.niche(left, height), pic) && 'Die Stelle liegt in der Nische. Miss vorne an der Wand und übertrag sie gerade nach hinten.'].filter(Boolean);
/** Straight above the first cross: the ceiling or the slope. */
const _hmSloped = left => WandShape.ceilingY(state.wall, left) > 0.05;
/** What is known against the holes of an item (hang-holes.js), each sentence once: the dangers (stop) or everything else. */
const _hmKnown = (holes, stop) => WandSafety.said(holes.flatMap(h => h.findings).filter(q => (q.level === 'danger') === stop));
/** Closer to the sofa than usual: said beside the figures, once at every picture it is about. */
const _hmNear = s => WandChecks.nearTexts(s.near, () => s.item.name, _hmLen).map(t => `<p class="hm-caution">${escHtml(t).replace(/(Bild) (\d)/, '$1&nbsp;$2')}</p>`).join('');
const _hmTape = 'Zieh das alte Klebeband ab und zeichne neu an.';

/** From one hole to the next: "40 cm nach rechts von Loch 1, gleich hoch" */
const _hmSide = d => (_hmEven(d) ? 'genau senkrecht' : `${_hmLen(Math.abs(d))} nach ${d > 0 ? 'rechts' : 'links'}`);
const _hmHigh = d => (_hmEven(d) ? 'gleich hoch' : `${_hmLen(Math.abs(d))} ${d > 0 ? 'höher' : 'tiefer'}`);
const _hmMore = (holes, ledge) => ledge && holes.length > 2 ? [`Alle ${holes.length} Löcher liegen gleich hoch. Von Loch 1 nach rechts: ${holes.slice(1).map(h => _hmLen(h.left - holes[0].left)).join('; ')}.`]
  : holes.slice(1).map((h, i) => `Loch ${i + 2}: ${_hmEven(h.left - holes[0].left) ? 'genau senkrecht zu' : `${_hmSide(h.left - holes[0].left)} von`} Loch 1, ${_hmHigh(h.floor - holes[0].floor)}.`);

// ---- Saving ------------------------------------------------

const _HM_UNSAVED = {
  other: 'Nicht gesichert: Dieses Projekt wurde in einem anderen Fenster gespeichert. Lade die Seite neu.',
  newer: 'Nicht gesichert: Dieses Projekt wurde in einem anderen Fenster gespeichert. Verlass „Hängen“ und tipp auf „Nicht gespeichert“.',
  version: 'Nicht gesichert: Dieses Projekt stammt aus einer neueren Version der App. Verlass „Hängen“ und tipp auf „Nicht gespeichert“.',
  gone: 'Nicht gesichert: Dieses Projekt wurde in einem anderen Fenster gelöscht. Verlass „Hängen“ und tipp auf „Nicht gespeichert“.',
};

/** Written after every step. Another window may have saved the project meanwhile: then nothing is overwritten. */
WandHangMode.save = function () {
  const p = state.project;
  const why = WandAutosave.why();
  if (why) { WandHangMode._saved = why; WandProjects.markProjectDirty(); return false; }      // autosave.js asks when the mode is left
  try {
    const old = p.currentProjectId && WandProjects.loadProject(p.currentProjectId);
    if (old && !WandAutosave.on() && WandHangMode._stamp && old.updatedAt !== WandHangMode._stamp) { WandHangMode._saved = 'other'; return false; }
    if (!p.currentProjectId) { p.currentProjectId = WandProjects._generateId(); p.currentProjectName = p.currentProjectName || 'Unbenanntes Projekt'; p._createdAt = new Date().toISOString(); WandProjects.setLastProjectId(p.currentProjectId); }
    const project = WandProjects.serializeCurrentProject();
    project.id = p.currentProjectId; project.name = p.currentProjectName;
    WandProjects.saveProject(project);
    WandHangMode._stamp = WandProjects.loadProject(p.currentProjectId).updatedAt;
    p.isDirty = false; p.lastSavedAt = new Date().toISOString();
    WandProjects.updateProjectHeader();
    WandHangMode._saved = true;
  } catch (e) { console.error('Speichern fehlgeschlagen:', e); WandHangMode._saved = false; }
  return WandHangMode._saved === true;
};

// ---- The wall ----------------------------------------------

const _HM_SAY = { open: 'offen', marked: 'angezeichnet', checked: 'kontrolliert', hung: 'hängt', putOff: 'zurückgestellt' };
function _hmWall(s) {
  // The wall as it was measured, and on it whatever was measured from the right: there the warnings mean it, too (WB-4). Only while it is asked whether the furniture stands as in the plan, it does.
  const wall = WandMounting.asMeasured(state).wall, asked = ['place', 'placeForm'].includes(s.kind) && s.z ? s.z.id : null, things = WandZones.list({ wall }).map(z => (z.id === asked ? WandZones.inPlan(z) : z));
  const W = wall.width, H = wall.height, it = WandGuide.items(), bad = WandGuide.session().bad, marks = WandMounting.get(state).marks;
  // What sticks out past the wall gets room in the drawing, or it lies over the figures beside it. At most half a wall on each side, the rest is cut off.
  const all = [...it.all.map(p => p.f || p.z), ...things.filter(z => !WandLedge.is(z))], past = (cm, side) => Math.max(0, Math.min(cm > 0.05 ? cm + side * 0.015 : 0, side / 2));
  const l = past(Math.max(...all.map(q => -q.x)), W), r = past(Math.max(...all.map(q => q.x + q.width - W)), W), t = past(Math.max(...all.map(q => -q.y)), H), b = past(Math.max(...all.map(q => q.y + q.height - H)), H);
  const u = Math.max((W + l + r) / 400, (H + t + b) / 250), sticks = l + r + t + b > 0;
  const sel = s.item && s.item.id, ref = WandGuide.reference(), line = (d, c, w = 3) => `<path class="${c}" d="${d}" stroke-width="${w * u}"/>`;
  const slope = WandShape.slope(wall), runs = WandShape.runs(wall), stair = window.WandStairs && WandStairs.shape(wall), pts = list => list.map(([x, y]) => `${x},${y}`).join(' ');
  /** How far a level line at y reaches on either side: to the end of the wall or to the slope. */
  const ends = y => { const cut = slope && y < slope.drop ? 1 - y / slope.drop : 0; return [cut && runs.left ? runs.left * cut : 0, cut && runs.right ? runs.end - runs.right * cut : W]; };
  let out = `<polygon class="hm-wall" points="${pts(WandShape.outline(wall))}"/>`;
  for (const z of WandShape.niches(wall)) out += `<rect class="hm-niche" x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" stroke-width="${1.5 * u}"/>`;
  if (stair) out += `<polygon class="hm-zone" points="${pts(stair.steps)}"/>`;
  for (const z of things) if (!WandLedge.is(z) && ['furniture', 'window', 'door', 'outlet', 'switch', 'no-drill'].includes(z.kind)) out += `<rect class="${z.kind === 'no-drill' ? 'hm-no' : ['outlet', 'switch'].includes(z.kind) ? 'hm-outlet' : 'hm-zone'}" x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" rx="${2 * u}" stroke-width="${2 * u}"/>`;
  for (const p of it.all.filter(q => q.z)) {
    const z = p.z, st = WandGuide.stateOf(p), me = p.id === sel, cx = z.x + z.width / 2, cy = z.y + z.height / 2;
    out += `<g role="button" tabindex="0" data-hang-item="${escHtml(p.id)}" aria-label="${p.name}, ${_HM_SAY[st]}"${me ? ' aria-current="true"' : ''} class="hm-ledge${me ? ' is-on' : ''}"><rect class="hm-hit" x="${z.x}" y="${z.y - 8 * u}" width="${z.width}" height="${z.height + 16 * u}"/><rect class="hm-zone" x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" stroke-width="${2 * u}"/>`
      + (st === 'hung' && !me ? `<circle class="hm-tick" cx="${cx}" cy="${cy}" r="${10 * u}"/><path class="hm-tick-v" d="M${cx - 4.5 * u} ${cy}l${3 * u} ${3.4 * u} ${6 * u} ${-6.8 * u}" stroke-width="${2 * u}"/>` : '') + '</g>';
  }
  out += line(`M0 ${H}H${W}`, 'hm-floor', 2);
  for (const p of it.all.filter(q => q.f)) {
    const f = p.f, st = WandGuide.stateOf(p), me = p.id === sel, hung = st === 'hung', cx = f.x + f.width / 2, cy = f.y + f.height / 2, img = _vcImageId(f);
    const url = (img && window.WandLocalImages && WandLocalImages.getCachedObjectUrl(img)) || f.imageDataUrl || f.thumbnailDataUrl || null, round = f.shape === 'circle' || f.shape === 'oval', id = `hm-clip-${p.no}`;
    const mat = url && !round && window.WandCard && WandCard.board(f);          // job 37: a passepartout in its own colour
    const shape = a => (round ? `<ellipse cx="${cx}" cy="${cy}" rx="${f.width / 2}" ry="${f.height / 2}" ${a}/>` : `<rect x="${f.x}" y="${f.y}" width="${f.width}" height="${f.height}" ${a}/>`);
    out += `<g role="button" tabindex="0" data-hang-item="${escHtml(p.id)}" aria-label="${p.name}, ${_HM_SAY[st]}"${me ? ' aria-current="true"' : ''} class="hm-pic${hung ? ' is-hung' : ''}${me ? ' is-on' : ''}">`
      + (mat ? `${shape(`fill="${mat.colour}"`)}${WandCrop.svg(f, escHtml(url), f.x + mat.inset, f.y + mat.inset, f.width - 2 * mat.inset, f.height - 2 * mat.inset, { id })}`
        : url ? `<clipPath id="${id}">${shape('')}</clipPath>${WandCrop.svg(f, escHtml(url), f.x, f.y, f.width, f.height, { clip: id })}` : shape('class="hm-blank"'))
      + shape(`class="hm-edge" stroke-width="${(me ? 3 : 1.2) * u}"`);
    if (hung && !me) out += `<circle class="hm-tick" cx="${cx}" cy="${cy}" r="${10 * u}"/><path class="hm-tick-v" d="M${cx - 4.5 * u} ${cy}l${3 * u} ${3.4 * u} ${6 * u} ${-6.8 * u}" stroke-width="${2 * u}"/>`;
    else if (!me) { const y = Math.min(f.y + f.height - 11 * u, cy + 8 * u); out += `<circle class="hm-dot" cx="${cx}" cy="${y}" r="${9.5 * u}"/><text x="${cx}" y="${y + 4.2 * u}" font-size="${12.5 * u}">${p.no}</text>`; }
    out += '</g>';
  }
  if (s.kind === 'figures') {
    const h = s.holes[0], y = H - h.floor;
    const low = WandGuide.slopeInWay(h.floor, 'left'), foot = !s.ref && WandGuide.foot(h.left), dash = d => `<path class="hm-guide" d="${d}" stroke-width="${1.5 * u}" stroke-dasharray="${5 * u} ${4 * u}"/>`;
    out += line(`M0 ${low ? H - 3 * u : y}H${h.left}`, 'hm-h') + (low ? dash(`M${h.left} ${H - 3 * u}V${y}`) : '');
    const far = WandGuide.slopeInWay(h.floor, 'right');
    out += line(`M${W} ${far ? H - 3 * u : y}H${h.left}`, 'hm-h') + (far && !low ? dash(`M${h.left} ${H - 3 * u}V${y}`) : '');
    out += foot ? dash(`M${h.left} ${y}H${foot.x}`) + line(`M${foot.x} ${y}V${H}`, 'hm-v') : line(`M${h.left} ${y}V${s.ref ? H - s.ref.height : H}`, 'hm-v');
    if (s.ref && !s.line) out += `<path class="hm-guide" d="M${Math.min(s.ref.left, h.left)} ${H - s.ref.height}H${Math.max(s.ref.left, h.left)}" stroke-width="${1.5 * u}" stroke-dasharray="${5 * u} ${4 * u}"/>`;
    out += s.holes.map(q => `<circle class="hm-hole" cx="${q.left}" cy="${H - q.floor}" r="${6.5 * u}" stroke-width="${2.5 * u}"/>`).join('');
  }
  if (s.ref && (s.line || ['line', 'lineStill'].includes(s.kind))) out += `<path class="hm-guide is-laser" d="M${ends(H - s.ref.height)[0]} ${H - s.ref.height}H${ends(H - s.ref.height)[1]}" stroke-width="${1.5 * u}" stroke-dasharray="${5 * u} ${4 * u}"/>`;      // the laser line, right across
  if (['cross', 'crossForm'].includes(s.kind) && ref) { const y = H - ref.height; out += (s.right == null ? '' : line(`M${W} ${y}H${ref.left}`, 'hm-h')) + (s.ceiling == null ? '' : line(`M${ref.left} ${y}V${WandShape.ceilingY(wall, ref.left)}`, 'hm-v')); }
  if (['width', 'widthForm', 'widthDiff', 'widthSame'].includes(s.kind)) { const y = H - 14 * u; out += line(`M0 ${y}H${W}`, 'hm-h') + line(`M${1.5 * u} ${y - 7 * u}v${14 * u}M${W - 1.5 * u} ${y - 7 * u}v${14 * u}`, 'hm-end', 2.5); }      // low down, there a slope never cuts it short
  if (['place', 'placeForm'].includes(s.kind)) { const z = s.z, y = z.y + z.height * 0.35, b = z.y + z.height * 0.7; out += line(`M0 ${y}H${z.x}`, 'hm-h') + line(`M0 ${b}H${z.x + z.width}`, 'hm-h') + line(`M${z.x} ${y - 7 * u}v${14 * u}M${z.x + z.width} ${b - 7 * u}v${14 * u}`, 'hm-end', 2.5); }
  for (const p of it.pics) if (['marked', 'checked'].includes(WandGuide.stateOf(p))) for (const [i, h] of marks[p.id].holes.entries()) {
    const y = H - h.floor, on = ref && ref.kind === 'cross' && ref.item.id === p.id;
    out += `<g class="hm-cross${bad.has(p.id) ? ' is-bad' : ''}${on ? (i ? ' is-other' : ' is-ref') : ''}" pointer-events="none"><rect x="${h.left - 8 * u}" y="${y - 5.5 * u}" width="${16 * u}" height="${11 * u}"/><path d="M${h.left - 4 * u} ${y}h${8 * u}M${h.left} ${y - 4 * u}v${8 * u}" stroke-width="${1.7 * u}"/></g>`;
  }
  return `<svg class="hm-svg${sticks ? ' is-out' : ''}" viewBox="${-l} ${-t} ${W + l + r} ${H + t + b}" role="group" aria-label="Deine Wand">${out}</svg>`;
}

// ---- The sentences -----------------------------------------

const _hmBtn = (act, text, main) => `<button type="button" data-hang="${act}"${main ? ' class="is-main"' : ''}>${text}</button>`;
/** "Verschieben": one word, so the button keeps one line on every phone; where it leads is its description. */
const _hmMove = main => _hmBtn('plan-item', 'Verschieben', main).replace('<button ', '<button aria-description="Im Plan verschieben" ');
/** One small answer beside the main one stays on its line; two long ones stand below each other. */
const _hmFoot = (...b) => { const list = b.filter(Boolean); return `<div class="hm-foot${list.length === 2 && />(Später|Zurück|Nein|Gerade\?|So lassen|Weiter)</.test(list[0]) ? ' is-row' : ''}">${list.join('')}</div>`; };
const _hmLink = (act, text) => `<button type="button" class="hm-link" data-hang="${act}">${text}</button>`;
const _hmFig = (cls, big, what) => `<div class="hm-fig ${cls}"><b>${big}</b><span>${what}</span></div>`;
/** From both ends of the wall, side by side: they meet in one cross (job 36 e). --n: how wide the longer one is in letters' heights, they shrink to it. */
const _HM_WIDE = { ' ': 0.26, ',': 0.26, '/': 0.45, '\u2032': 0.3, '\u2033': 0.45, c: 0.7 }, _hmWide = t => [...t.replace('<small>cm</small>', 'c')].reduce((w, c) => w + (_HM_WIDE[c] || 0.6), 0);
const _hmBoth = function (left, height) {
  const a = _hmBig(left), b = _hmBig(WandGuide.width() - left), n = Math.max(_hmWide(a), _hmWide(b)).toFixed(2);
  return `<div class="hm-fig hm-is-h hm-both" style="--n:${n}"><div><b>${a}</b><span>${_hmFromLeft(height)}</span></div><div><b>${b}</b><span>${_hmFromRight(height)}</span></div></div>`;
};
const _hmHead = (p, right) => `<div class="hm-item"><b>${_hmName(p)}</b><span>${right != null ? right : p.f ? `${_hmNum(WandUnits.isImperial() ? p.f.width / 2.54 : p.f.width)} × ${_hmNum(WandUnits.isImperial() ? p.f.height / 2.54 : p.f.height)} ${WandUnits.unitLabel()}` : p.z && !/^(Bilder)?leiste$/i.test(p.z.label || 'Leiste') ? escHtml(p.z.label) : ''}</span></div>`;
/** Where it hangs by the plan: "Linke Kante 40 cm von links, Oberkante 190 cm vom Boden" */
const _hmEdges = p => { const q = p.f || p.z; const top = state.wall.height - q.y; return `Linke Kante ${_hmLen(q.x)} ${_hmFromLeft(top)}, Oberkante ${_hmLen(top)} ${_hmFromFloor(q.x)}`; };
/** The height of an edge without a cross (cm above the floor), told from what everything is measured from. */
const _hmTop = function (top, r, left) {
  if (!r) return `${_hmLen(top)} ${_hmFromFloor(left)}, nicht ab der Sockelleiste`;
  const d = top - r.height, by = _hmLen(Math.abs(d)), nm = _hmVon(r.item);
  return r.kind === 'hung' ? (_hmEven(d) ? `gleich hoch wie die Oberkante${nm}` : `${by} ${d > 0 ? 'über' : 'unter'} der Oberkante${nm}`)
    : _hmEven(d) ? `gleich hoch wie das Kreuz${_hmOf(r.item)}` : `${by} ${d > 0 ? 'höher' : 'tiefer'} als das Kreuz${_hmOf(r.item)}`;
};
const _hmField = (id, label, cm) => `<label for="hm-${id}">${label}, in ${WandUnits.unitLabel()}</label><input id="hm-${id}" data-hang-field="${id}" type="text" ${WandUnits.isImperial() ? 'inputmode="text" data-figure' : 'inputmode="decimal"'} autocomplete="off" enterkeyhint="next" value="${cm == null ? '' : WandUnits.isImperial() ? WandUnits.feetInches(cm) : _hmNum(cm)}"${cm == null ? '' : ` data-cm="${cm}"`}>`;
const _hmForm = (act, html, button, back) => `<form data-hang-form="${act}" novalidate>${html}<p class="hm-error" role="alert"></p><div class="hm-foot${back ? ' is-row' : ''}">${back ? _hmBtn('cancel', 'Zurück') : ''}<button type="submit" class="is-main">${button}</button></div></form>`;
/** Measured again, the other holes too: hole 1 carries everything else, another one only itself. */
const _hmAgain = function (s, hint) {      // every hole first, then the hint: on a low screen the end of the text lies under the buttons
  const holes = WandMounting.get(state).marks[s.item.id].holes, n = holes.length;
  return n < 2 ? `${hint}${_hmFoot(_hmBtn('cross-moved', 'Kreuz versetzt'), _hmBtn('again-ok', 'Stimmt', true))}`
    : `${_hmMore(holes, s.item.z).map(t => `<p class="hm-say">${t}</p>`).join('')}${hint}${_hmFoot(_hmBtn('cross-moved', 'Loch 1 versetzt'), _hmBtn('again-other', n === 2 ? 'Loch 2 versetzt' : 'Anderes Loch'), _hmBtn('again-ok', 'Stimmt', true))}`;
};
/** The two answers when the room or the plan differs: the main one is "go on" as soon as something hangs. */
const _hmPlanOr = (s, link = '') => (s.hung ? `${link}${_hmFoot(_hmBtn('plan-place', 'Im Plan ändern'), _hmBtn('go-on', 'Weiter nach diesem Plan', true))}` : `${link}${_hmFoot(_hmBtn('go-on', 'Weiter nach diesem Plan'), _hmBtn('plan-place', 'Im Plan ändern', true))}`);
const _hmHanging = n => (!n ? '' : n === 1 ? ' 1 Bild hängt schon nach diesem Plan.' : ` ${n} Bilder hängen schon nach diesem Plan.`);
const _hmRight = d => (d > 0 ? 'rechts' : 'links');

/** Everything hangs, and where the plan has it: the light end (theme-home.css, [data-done]). */
const _hmAll = s => s.kind === 'end' && !s.open.length && !s.off.length && !s.moved.length;

/** Where the width is measured, when not everywhere. */
const _hmLow = () => (WandShape.slope(state.wall) ? ' Miss unten am Boden, dort ist sie ganz.' : state.wall.type === 'staircase' ? ' Miss waagrecht, nicht der Treppe entlang.' : '');
/** start: the list opens a sentence. */
const _hmList = (list, start) => { const n = list.map((p, i) => _hmThe(p, start && !i).replace('&nbsp;', '\u00a0')); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`; };
/** For the sentences of layout-checks.js: a picture is called here by its number from the left. */
const _hmCall = hits => i => { const h = hits.find(q => q.i === i); return h ? h.p.name : ''; };

const _HM = {
  fastener: s => `<h1>Womit hängst du auf?</h1><p>Beim Bilderhaken sitzt der Nagel höher als der Aufhänger. Wir rechnen das ein.</p>
    <div class="hm-choices">${_hmBtn('nail', 'Nagel')}${_hmBtn('screw', 'Schraube')}${_hmBtn('hook', 'Bilderhaken')}</div>${s.again ? _hmFoot(_hmBtn('cancel', 'Zurück')) : s.later ? _hmFoot(_hmBtn('fastener-later', 'Später')) : ''}`,
  leveling: s => `<h1>Womit überträgst du die Höhe?</h1><div class="hm-choices">${_hmBtn('level-tool', 'Wasserwaage')}${_hmBtn('laser-tool', 'Laser mit Linie')}</div>
    <p class="hm-small">Ein Laser-Distanzmesser zeigt keine Linie. Wähl dann „Wasserwaage“.</p>${_hmFoot(s.again ? _hmBtn('cancel', 'Zurück') : _hmBtn('leveling-later', 'Später'))}`,
  line: s => `${_hmHead(s.ref.item)}<h1>Stell den Laser ein.</h1><p>${s.ref.kind === 'hung' ? `Stell ihn so hoch, dass die waagrechte Linie genau auf der Oberkante${_hmVon(s.ref.item)} liegt` : `Stell ihn so hoch, dass die waagrechte Linie genau durch das Kreuz${_hmOf(s.ref.item)} geht`}, zum Beispiel auf ein Stativ oder ein Regal. Kipp ihn nicht, er richtet sich selbst gerade aus. Lass ihn so stehen.</p>${s.ref.kind === 'hung' && s.ref.item.z ? `<p>${_hmLip(s.ref.item)}</p>` : ''}
    <p class="hm-small">Blinkt die Linie, steht er zu schief.</p>${_hmFoot(_hmBtn('line-level', 'Mit der Wasserwaage'), _hmBtn('line-set', 'Linie steht', true))}`,
  lineStill: s => `${_hmHead(s.ref.item)}<h1>${s.ref.kind === 'hung' ? `Liegt die Linie noch genau auf der Oberkante${_hmVon(s.ref.item)}?` : `Geht die Linie noch genau durch das Kreuz${_hmOf(s.ref.item)}?`}</h1>${s.ref.kind === 'hung' && s.ref.item.z ? `<p>${_hmLip(s.ref.item)}</p>` : ''}${_hmFoot(_hmBtn('line-again', 'Nein, neu einstellen'), _hmBtn('line-ok', 'Ja', true))}`,
  hook: () => _hmForm('hook', `<h1>Miss den Bilderhaken.</h1>${_hmField('hook', 'Vom Nagel bis zur Mulde, in der das Bild hängt', (WandMounting.get(state).fastener || {}).hookCm || null)}`, 'Weiter', true),
  place: s => `<h1>Steht ${_hmQuote(s.z)} wie im Plan?</h1><p>Miss von der linken Wand bis zum linken und bis zum rechten Ende.</p>
    <div class="hm-fig hm-is-h hm-pair"><b>${_hmBig(s.z.x)}</b><span>und</span><b>${_hmBig(s.z.x + s.z.width)}</b></div>${_hmFoot(_hmBtn('place-form', 'Anders'), _hmBtn('place-later', 'Später'), _hmBtn('place-ok', 'Stimmt', true))}`,
  placeForm: s => _hmForm('place', `<h1>Was hast du gemessen?</h1><p>Beides von der linken Wand aus.</p>${_hmField('left', 'Bis zum linken Ende')}${_hmField('right', 'Bis zum rechten Ende')}`, 'Vergleichen', true),
  shift: s => `<div class="hm-warn"><h1>${_hmQuote(s.z)}: Die Mitte liegt ${_hmLen(Math.abs(s.d))} weiter ${_hmRight(s.d)} als im Plan.</h1><p>${s.hung ? _hmHanging(s.hung).trim() : 'Rück es zurecht und tipp auf „Nochmals messen“, oder ändere den Plan.'}</p></div>${_hmPlanOr(s, `<p><button type="button" class="hm-link" data-hang="place-form">Nochmals messen</button></p>`)}`,
  off: s => `<div class="hm-warn"><h1>Die Bilder sitzen ${_hmLen(Math.abs(s.d))} ${_hmRight(s.d)} von der Mitte von ${_hmQuote(s.z)}.</h1>${s.hung ? `<p>${_hmHanging(s.hung).trim()}</p>` : ''}</div>${_hmPlanOr(s)}`,
  nothing: () => `<h1>Steht unter den Bildern ein Möbel, zum Beispiel ein Sofa?</h1><p>Im Plan ist dort nichts.</p>${_hmFoot(_hmBtn('place-later', 'Später'), _hmBtn('place-other', 'Ja'), _hmBtn('place-nothing', 'Nein, nichts', true))}`,
  missing: s => `<div class="hm-warn"><h1>Das Möbel fehlt im Plan.</h1><p>${s.hung ? _hmHanging(s.hung).trim() : 'Zeichne es im Plan ein und richte die Bilder danach neu aus.'}</p></div>${_hmPlanOr(s)}`,

  width: () => `<h1>Ist die Wand ${_hmLen(state.wall.width)} breit?</h1><p>Miss sie einmal ganz, von links nach rechts.${_hmLow()}</p>${_hmFoot(_hmBtn('width-form', 'Anders'), _hmBtn('width-later', 'Später'), _hmBtn('width-ok', 'Stimmt', true))}`,
  widthForm: s => _hmForm('width', `${s.item ? _hmHead(s.item) : ''}<h1>${s.meet ? 'Miss die Wand einmal ganz.' : 'Was hast du gemessen?'}</h1><p>${s.meet ? 'Treffen sich die zwei Masse nicht, ist sie meist anders breit als im Plan.' : 'Von ganz links bis ganz rechts.'}${_hmLow()}</p>${_hmField('width', 'Breite der Wand')}`, 'Vergleichen', true),
  widthSame: s => `${_hmHead(s.item)}${Math.abs(s.by) < 0.01 ? '<h1>Die Breite stimmt.</h1><p>Miss das Kreuz nochmals von links und von rechts, waagrecht und nicht schräg.</p>'
    : `<h1>${_hmLen(Math.abs(s.by))} Unterschied ist normal.</h1><p>Liegen die zwei Kreuze nicht weiter auseinander, zählt das von links. Sonst miss nochmals, waagrecht und nicht schräg.</p>`}${_hmFoot(_hmBtn('cancel', 'Masse zeigen', true))}`,
  widthDiff: s => {
    const open = s.out.filter(h => !h.up), up = s.out.filter(h => h.up), ledges = s.moved.filter(p => p.z), ruled = s.moved.filter(p => p.f && !s.on.includes(p)), all = s.moved.filter(p => p.f).length, n = ledges.length + s.things.length;
    const taped = s.moved.filter(p => WandMounting.get(state).marks[p.id] && !['hung', 'putOff'].includes(WandGuide.stateOf(p))), hung = s.moved.filter(p => WandGuide.stateOf(p) === 'hung');
    const things = [ledges.length && _hmList(ledges, true), s.things.length && escHtml(WandZones.names(s.things))].filter(Boolean).join(' und ');
    const with_ = [n && `${things} ${n === 1 ? 'ist von rechts gemessen und rückt mit' : 'sind von rechts gemessen und rücken mit'}.`, s.on.length && `${_hmList(s.on, true)} ${s.on.length === 1 ? 'steht' : 'stehen'} auf ${ledges.length > 1 ? 'den Leisten' : ledges[0].alone ? 'der Leiste' : _hmName(ledges[0])} und ${s.on.length === 1 ? 'geht' : 'gehen'} mit.`,
      ruled.length && `${_hmList(ruled, true)} ${ruled.length === 1 ? 'rückt' : 'rücken'} dabei mit${{ fixed: ', so verlangt es eine feste Regel', soft: ', so verlangt es eine Regel' }[s.rule] || ''}.`,
      all < WandGuide.items().all.filter(p => p.f).length && `${all ? 'Alle anderen' : 'Alle'} Bilder behalten ihren Abstand von links.`,
      taped.length && `${taped.length === 1 ? 'Dieses Kreuz zeichnest' : 'Diese Kreuze zeichnest'} du danach neu an: ${_hmList(taped)}.`, hung.length && `${_hmList(hung, true)} ${hung.length === 1 ? 'hängt' : 'hängen'} schon, im Plan danach aber anders.`].filter(Boolean).join(' ');
    const say = [WandChecks.outsideText(open, _hmLen, _hmCall(s.out)), WandChecks.hungOutsideText(up, _hmLen, _hmCall(s.out)), s.besides].filter(Boolean);
    return `<h1>Die Wand ist ${_hmLen(Math.abs(s.by))} ${s.by > 0 ? 'breiter' : 'schmaler'} als im Plan.</h1><p>${s.again ? `Du hast ${_hmLen(s.measured)} gemessen, im Plan stehen ${_hmLen(state.wall.width)}. ` : ''}Soll der Plan ${_hmLen(s.measured)} übernehmen? ${with_}</p>${say.length ? `<p class="hm-caution">Danach: ${say.map(escHtml).join(' ')}</p>` : ''}
      <p><button type="button" class="hm-link" data-hang="width-form">Nochmals messen</button></p>${_hmFoot(_hmBtn('width-keep', 'So lassen'), _hmBtn('width-take', 'Übernehmen', true))}`;
  },
  widthDone: s => {
    const open = s.out.filter(h => !h.up), up = s.out.filter(h => h.up), hung = s.moved.filter(p => WandGuide.stateOf(p) === 'hung'), rest = s.moved.filter(p => !hung.includes(p));
    const say = [rest.length && `${_hmList(rest, true)} ${rest.length === 1 ? 'ist' : 'sind'} im Plan mitgerückt. Ein Kreuz, das schon an der Wand ist, zeichnest du neu an.`, hung.length && `${_hmList(hung, true)} ${hung.length === 1 ? 'hängt' : 'hängen'} schon, im Plan jetzt aber anders.`,
      WandChecks.outsideText(open, _hmLen, _hmCall(s.out)), WandChecks.hungOutsideText(up, _hmLen, _hmCall(s.out)), s.rules && 'Feste Regeln passen nicht mehr zusammen. Im Plan wählst du, welche bleibt.', ...s.says].filter(Boolean);
    const go = _hmBtn(s.item ? 'plan-item' : 'close', 'Im Plan ändern', s.out.length > 0 || s.rules);
    return `<h1>Der Plan ist jetzt ${_hmLen(state.wall.width)} breit.</h1>${say.map(t => `<p class="hm-say">${escHtml(t)}</p>`).join('')}${s.out.length || s.rules ? _hmFoot(_hmBtn('cancel', 'Weiter'), go) : _hmFoot(_hmBtn('cancel', 'Weiter', true))}`;
  },

  size: s => `${_hmHead(s.item)}<h1>Stimmt die Grösse?</h1><p>${WandKind.bare(s.item.f) ? 'Miss das Bild' : 'Miss das Bild mit dem Rahmen'}: Breite ${_hmLen(s.item.f.width)}, Höhe ${_hmLen(s.item.f.height)}.</p>${_hmAlready(s)}${_hmFoot(_hmBtn('plan-item', 'Nein, im Plan ändern'), _hmBtn('later', 'Später'), _hmBtn('size-ok', 'Ja, stimmt', true))}`,
  hanger: s => {
    if (s.ask) {
      const q = WandNail.question(s.item.f, _hmLen);
      return `${_hmHead(s.item)}<h1>${q.title}</h1><p>${q.text}</p>${WandNail.said(s.item.f, _hmLen).map(t => `<p>${t}</p>`).join('')}${_hmAlready(s)}${_hmFoot(_hmBtn('hanger-new', 'Nein, neu messen'), _hmBtn('later', 'Später'), _hmBtn('hanger-still', q.yes, true))}`;
    }
    const f = s.item.f, two = s.points > 1, cord = WandHardware.above(f), how = cord ? WandNail.CORD : s.how === 'wire' ? 'Zieh den Draht nach oben, so wie das Bild hängt, und miss von der Oberkante bis zum Draht.' : s.how === 'outside' ? 'Der Aufhänger liegt nach der letzten Änderung ausserhalb des Bildes. Miss ihn neu.' : two ? 'Dreh das Bild um. Miss auf der Rückseite jeden Aufhänger von links und von oben.' : s.side ? 'Dreh das Bild um. Miss auf der Rückseite von links und von oben bis zum Aufhänger.' : 'Er sitzt in der Mitte des Bildes. Miss von der Oberkante bis zum Aufhänger.';
    const fields = two ? Array.from({ length: s.points }, (_, i) => _hmField(`x${i}`, `Aufhänger ${i + 1}: von der linken Kante`) + _hmField(`y${i}`, `Aufhänger ${i + 1}: von der Oberkante`)).join('') : (s.side ? _hmField('x0', 'Von der linken Kante') : '') + _hmField('y0', 'Von der Oberkante') + (s.side ? '<p><button type="button" class="hm-link" data-hang="hanger-middle">Genau in der Mitte</button></p>' : '');
    return `${_hmHead(s.item)}<h1>${two ? `Miss die ${s.points} Aufhänger.` : cord ? 'Miss die Schnur.' : 'Miss den Aufhänger.'}</h1>${_hmForm('hanger', `<p>${how}</p>${fields}${_hmAlready(s)}`, 'Loch zeigen').replace('<div class="hm-foot">', `<div class="hm-foot">${_hmBtn('plan-item', 'Im Plan ändern')}${_hmBtn('later', 'Später')}`)}`;
  },
  over: s => `${_hmHead(s.item)}<h1 class="hm-caution">${WandChecks.overlapTexts(s.others.map(q => [s.item, q]), _hmName)[0]}</h1><p>So sind sie im Plan. Soll es so bleiben?</p>${s.later ? `<div class="hm-pair">${s.already ? '<button type="button" class="hm-link" data-hang="already">Hängt schon</button>' : ''}<button type="button" class="hm-link" data-hang="later">Später</button></div>` : ''}${_hmFoot(_hmMove(), _hmBtn('over-ok', 'Trotzdem aufhängen', true))}`,
  danger: s => `${_hmHead(s.item)}<div class="hm-warn"><h1>${WandHoles.noWall(s.findings) ? 'So kann es nicht hängen.' : s.findings.every(q => q.reason === 'outside') ? 'Es hat hier nicht ganz Platz.' : 'Hier nicht bohren.'}</h1>${WandSafety.said(s.findings).map(t => `<p>${escHtml(t)}</p>`).join('')}</div>${_hmAlready(s)}${_hmFoot(WandHoles.noWall(s.findings) ? '' : _hmBtn('show', 'Masse zeigen'), _hmBtn('later', 'Auslassen'), _hmMove(true))}`,
  figures: s => {
    const h = s.holes[0], r = s.ref, d = r && h.floor - r.height, nm = r && _hmVon(r.item), edge = r && r.kind === 'hung', abs = r && _hmLen(Math.abs(d));
    const high = !r ? _hmFig('hm-is-v', _hmBig(h.floor), _hmFromFloor(h.left))
      : s.line ? _hmFig('hm-is-v', _hmEven(d) ? '0' : _hmBig(Math.abs(d)), _hmEven(d) ? 'auf der Linie' : d > 0 ? 'über der Linie' : 'unter der Linie')
      : edge ? _hmFig('hm-is-v', _hmEven(d) ? '0' : _hmBig(Math.abs(d)), _hmEven(d) ? `gleich hoch wie die Oberkante${nm}` : `${d > 0 ? 'über' : 'unter'} der Oberkante${nm}`)
      : _hmFig('hm-is-v', _hmEven(d) ? '0' : _hmBig(Math.abs(d)), _hmEven(d) ? `gleich hoch wie das Kreuz${_hmOf(r.item)}` : `${d > 0 ? 'höher' : 'tiefer'} als das Kreuz${_hmOf(r.item)}`);
    const deep = r && WandGuide.niche(r.left, r.height), back = deep && deep !== WandGuide.niche(h.left, h.floor);      // what the height is carried over from lies further back
    const plumb = s.plumb ? `Senkrecht ${WandMounting.get(state).marks[s.plumb.id].holes[0].floor > h.floor ? 'unter' : 'über'} dem Kreuz${_hmOf(s.plumb)}.` : '';
    const how = !r ? '<p>Miss nicht ab der Sockelleiste. Kleb ein Stück Klebeband hin und zeichne darauf ein Kreuz, genau auf dem Mass.</p>'
      : s.line ? `${_hmEven(d) ? '' : `<p>Miss von der Linie ${abs} nach ${d > 0 ? 'oben' : 'unten'}.</p>`}${plumb ? `<p>${plumb} Mit einem Kreuzlinienlaser: Dreh ihn, bis die senkrechte Linie durch dieses Kreuz geht. Heb ihn nicht an.</p>` : ''}`
      : `<p>${plumb ? `${plumb} ` : ''}${back ? `${edge ? `Die Oberkante${nm}` : `Das Kreuz${_hmOf(r.item)}`} liegt in der Nische. Übertrag die Höhe zuerst gerade nach vorne an die Wand, von dort mit einer Wasserwaage, nicht mit dem Handy.` : `Übertrag zuerst die Höhe ${edge ? `der Oberkante${nm}` : `des Kreuzes${_hmOf(r.item)}`} mit einer Wasserwaage, nicht mit dem Handy.`}${edge && r.item.z ? ` ${_hmLip(r.item)}` : ''}${_hmEven(d) ? '' : ` Dann miss ${abs} nach ${d > 0 ? 'oben' : 'unten'}.`}</p>`;
    const again = { plan: `Plan seither anders. ${_hmTape}`, fastener: `Aufhängung geändert. ${_hmTape}`, again: _hmTape }[s.changed];
    return `${_hmHead(s.item)}${again ? `<p class="hm-say">${again}</p>` : ''}${WandSafety.said(s.warnings).map(t => `<p class="hm-caution">${escHtml(t)}</p>`).join('')}${_hmNear(s)}
      ${_hmBoth(h.left, h.floor)}${high}${[..._hmMore(s.holes, s.item.z), ..._hmHold(h.left, h.floor, !r, true, s.item.f)].map(t => `<p class="hm-say">${t}</p>`).join('')}${r ? '' : '<p>Von links und von rechts muss es dasselbe Kreuz sein.</p>'}${how}<div class="hm-pair">${_hmLink('already', 'Hängt schon')}${_hmLink('meet-not', 'Sie treffen sich nicht')}</div>
      ${_hmFoot(_hmBtn('later', 'Später'), WandGuide.items().pics.some(p => WandGuide.stateOf(p) === 'marked') ? _hmBtn('check', 'Kontrollieren') : '', _hmBtn('marked', 'Angezeichnet', true))}`;
  },
  already: s => `${_hmHead(s.item)}<h1>${s.item.z ? `Hängt ${_hmThe(s.item)}` : 'Hängt es'} genau wie im Plan?</h1><p>${_hmEdges(s.item)}.${s.item.z ? ` ${_hmLip(s.item)}` : ''}</p>${_hmFoot(_hmBtn('cancel', 'Zurück'), _hmBtn('already-no', 'Nein'), _hmBtn('already-yes', 'Ja', true))}`,
  hung: s => `${_hmHead(s.item)}<h1>${_hmThe(s.item, true)} hängt.</h1>${s.changed ? '<p>Plan seither anders.</p>' : ''}${_hmFoot(_hmBtn('unhang', 'Hängt doch nicht'), _hmBtn('next', 'Weiter', true))}`,
  putOff: s => `${_hmHead(s.item)}<h1>Zurückgestellt.</h1><p>Hier wolltest du nicht bohren. Verschieb ${s.item.z ? _hmThe(s.item) : 'das Bild'} zuerst im Plan.</p>${_hmFoot(_hmBtn('remark', 'Neu anzeichnen'), _hmMove(), _hmBtn('next', 'Weiter', true))}`,

  cross: s => `${_hmHead(s.item, 'Gegenprobe')}<p>Miss vom${_hmAdj(s.item)} Kreuz ${s.right == null ? 'senkrecht nach oben' : s.ceiling == null ? 'waagrecht nach rechts' : 'waagrecht nach rechts und senkrecht nach oben'}.</p>${s.right == null ? '' : _hmFig('hm-is-h', _hmBig(s.right), 'bis zum rechten Ende')}${s.ceiling == null ? '' : _hmFig('hm-is-v', _hmBig(s.ceiling), _hmSloped(WandGuide.reference().left) ? 'bis zur Schräge' : 'bis zur Decke')}
    <p class="hm-small">Mit einem Distanzmesser: Halte die Hinterkante ans Kreuz.</p>${_hmFoot(_hmBtn('cross-form', 'Anders'), _hmBtn('cross-later', 'Später'), _hmBtn('cross-ok', 'Stimmt', true))}`,
  crossForm: s => `${_hmHead(s.item, 'Gegenprobe')}<h1>Was hast du gemessen?</h1>${_hmForm('cross', `${s.right == null ? '' : _hmField('right', `Vom${_hmAdj(s.item)} Kreuz bis zum rechten Ende`, s.right)}${s.ceiling == null ? '' : _hmField('ceiling', `Vom${_hmAdj(s.item)} Kreuz bis zur ${_hmSloped(WandGuide.reference().left) ? 'Schräge' : 'Decke'}`, s.ceiling)}`, 'Vergleichen', true)}`,
  crossDiff: s => {
    const [what, d] = s.diffs[s.at], by = _hmLen(Math.abs(d)), more = d > 0, slope = what === 'ceiling' && _hmSloped(s.left);
    const low = WandGuide.slopeInWay(s.floor, 'left') ? `Miss nochmals unten am Boden von links bis senkrecht unter das${_hmAdj(s.item).replace(/n$/, '')} Kreuz` : '';      // a slope between the wall's left end and the cross
    return `${_hmHead(s.item, 'Gegenprobe')}<div class="hm-warn"><h1>${s.at ? 'Auch die Höhe weicht ab. ' : ''}${what === 'right' ? `Nach rechts sind es ${by} ${more ? 'mehr' : 'weniger'} als im Plan.` : `Bis zur ${slope ? 'Schräge' : 'Decke'} sind es ${by} ${more ? 'mehr' : 'weniger'} als im Plan.`}</h1><p>${what === 'right'
      ? `${low || `Miss nochmals von links bis zum${_hmAdj(s.item)} Kreuz`}. Sind es ${_hmLen(s.left)}, sitzt es richtig und die Wand ist ${more ? 'breiter' : 'schmaler'} als im Plan. Sonst versetz das Kreuz.`
      : slope ? `${low ? `${low}, dann vom Boden bis zum Kreuz` : `Miss nochmals von links und vom Boden bis zum${_hmAdj(s.item)} Kreuz`}, nicht ab der Sockelleiste. Sind es ${_hmLen(s.left)} von links und ${_hmLen(s.floor)} vom Boden, sitzt es richtig und die Schräge ist anders als im Plan. Sonst versetz das Kreuz.`
      : `Miss nochmals vom Boden bis zum${_hmAdj(s.item)} Kreuz, nicht ab der Sockelleiste. Sind es ${_hmLen(s.floor)}, sitzt es richtig und die Wand ist ${more ? 'höher' : 'niedriger'} als im Plan. Sonst versetz das Kreuz.`}</p></div>${_hmFoot(_hmBtn('cross-moved', 'Kreuz versetzt'), _hmBtn('cross-right', 'Kreuz sitzt richtig', true))}`;
  },

  check: s => {
    const r = s.ref, nm = r && _hmVon(r.item), some = s.bad.size > 0;
    const rows = s.rows.map(q => {
      const h = q.holes[0], b = s.bad.get(q.item.id), text = q.ref ? 'von hier aus messen.' : r.kind === 'hung' ? `Loch ${_hmSide(h.left - r.left)}, ${_hmEven(h.floor - r.height) ? 'gleich hoch wie die Oberkante' : `${_hmLen(Math.abs(h.floor - r.height))} ${h.floor > r.height ? 'über' : 'unter'} der Oberkante`}.` : `${_hmSide(h.left - r.left)}, ${_hmHigh(h.floor - r.height)}.`;
      const open = WandHangMode._row === q.item.id;
      return `<li><button type="button" class="hm-row${b ? ' is-bad' : ''}" data-hang-row="${escHtml(q.item.id)}" aria-expanded="${open}"><span><b>${_hmName(q.item)}:</b> ${text} ${_hmMore(q.holes, q.item.z).join(' ')}</span><i>${b === 'wrong' ? 'stimmt nicht' : b === 'stop' ? 'nicht bohren' : ''}</i></button>${open ? `<div class="hm-two">${_hmBtn('row-wrong', 'Stimmt nicht')}${_hmBtn('row-stop', 'Hier nicht bohren')}</div>` : ''}${[..._hmKnown(q.item.holes.holes, true).map(t => `Hier nicht bohren. ${t}`), ..._hmKnown(q.item.holes.holes, false)].map(t => `<p class="hm-caution">${escHtml(t)}</p>`).join('')}</li>`;
    }).join('');
    return `<h1>Kontrollier, bevor du bohrst.</h1>
      <p>${r.kind === 'hung' ? `Miss alles ab der linken Kante und der Oberkante${nm}, waagrecht und senkrecht, nie schräg.${r.item.z ? ` ${_hmLip(r.item)}` : ''}` : `Miss alles ab dem Kreuz${_hmOf(r.item)}, waagrecht und senkrecht, nie schräg.`}${s.rows.some(q => WandGuide.niche(q.holes[0].left, q.holes[0].floor) !== WandGuide.niche(r.left, r.height)) ? ' Was in der Nische liegt, misst du vorne an der Wand.' : ''}</p><ul class="hm-rows">${rows}</ul>
      <p>Schau einmal von der Tür. Prüf jedes Kreuz mit dem Ortungsgerät. Meldet es etwas, bohr dort nicht und tipp die Zeile an.</p>
      ${_hmFoot(some ? '' : _hmBtn('check-later', 'Später'), s.more && !some ? _hmBtn('mark-on', 'Weiter anzeichnen') : '', _hmBtn('checked', some ? 'Weiter' : 'Alles stimmt', true))}`;
  },
  again: s => `${_hmHead(s.item)}<h1>Miss zuerst ${_hmThe(s.item)} nochmals.</h1>${_hmBoth(s.left, s.floor)}${_hmFig('hm-is-v', _hmBig(s.floor), _hmFromFloor(s.left))}${_hmHold(s.left, s.floor, true, true).map(t => `<p class="hm-say">${t}</p>`).join('')}${_hmAgain(s, `<p>Alles andere geht vom${_hmAdj(s.item)} Kreuz aus. Miss nicht ab der Sockelleiste.</p>`)}`,
  hungRight: s => `${_hmHead(s.item)}<h1>Hängt ${_hmThe(s.item)} genau nach Plan?</h1><p>${_hmEdges(s.item)}, nicht ab der Sockelleiste.${s.item.z ? ` ${_hmLip(s.item)}` : ''}</p>${_hmFoot(_hmBtn('hung-no', 'Nein'), _hmBtn('hung-yes', 'Ja', true))}`,

  // The plan may have changed since the cross was made ("Nicht bohren" entered later): the last word before the drill says it, too.
  drill: s => { const stop = _hmKnown(s.holes, true); return `${_hmHead(s.item)}${stop.length ? `<div class="hm-warn"><h1>Hier nicht bohren.</h1>${stop.map(t => `<p>${escHtml(t)}</p>`).join('')}</div>`
    : s.item.z ? `<h1>${s.holes.length > 1 ? 'Löcher bei den Kreuzen.' : 'Loch beim Kreuz.'}</h1><p>Zieh danach das Klebeband ab und schraub ${_hmThe(s.item)} an.</p>` : '<h1>Loch beim Kreuz.</h1><p>Zieh danach das Klebeband ab und häng das Bild auf.</p>'}${_hmKnown(s.holes, false).map(t => `<p class="hm-caution">${escHtml(t)}</p>`).join('')}${s.unchecked ? '<p class="hm-caution">Dieses Kreuz ist nicht kontrolliert.</p>' : ''}
    <p class="hm-small">${_hmLen(s.holes[0].left)} ${_hmFromLeft(s.holes[0].floor)}, ${_hmLen(s.holes[0].right)} ${_hmFromRight(s.holes[0].floor)}, ${_hmLen(s.holes[0].floor)} ${_hmFromFloor(s.holes[0].left)}. ${s.item.z ? `Das Loch liegt ${_hmLen(s.holes[0].drop)} unter der Fläche, auf der die Bilder stehen` : s.holes[0].drop < 0 ? `Die Schnur reicht ${_hmLen(-s.holes[0].drop)} über die Oberkante` : `Der Aufhänger liegt ${_hmLen(s.holes[0].drop)} unter der Oberkante`}.</p>${_hmMore(s.holes, s.item.z).map(t => `<p class="hm-small">${t}</p>`).join('')}
    ${_hmFoot(_hmLevel(), stop.length ? _hmMove() : _hmBtn('remark', 'Neu anzeichnen'), _hmBtn('hung', 'Hängt', true))}`; },
  // A poster (job 30): two corners, the second one level with the first and not measured from the floor again.
  glue: s => { const f = s.item.f, top = state.wall.height - f.y; return `${_hmHead(s.item)}<h1>Zeichne die Ecken an.</h1>${_hmNear(s)}<p class="hm-say">Linke obere Ecke: ${_hmLen(f.x)} ${_hmFromLeft(top)}, ${_hmTop(top, s.ref, f.x)}.</p><p class="hm-say">Rechte obere Ecke: ${_hmLen(f.width)} weiter rechts, gleich hoch. Nimm die Wasserwaage, nicht den Boden.</p>${_hmHold(f.x + 0.1, top - 0.1, !s.ref).map(t => `<p class="hm-say">${t}</p>`).join('')}<p class="hm-small">Kleb die Streifen nach der Packung auf. Zeichne fein, mit Bleistift.</p>${_hmFoot(_hmLevel(), _hmBtn('later', 'Später'), _hmBtn('hung', 'Klebt', true))}`; },
  plain: s => s.how !== 'standing' && WandKind.glued(s.item.f) ? _HM.glue(s) : `${_hmHead(s.item)}<h1>${s.how === 'standing' ? `${_hmName(s.item)} steht auf ${s.on && !s.on.alone ? _hmName(s.on) : 'der Leiste'}.` : `${_hmName(s.item)} hat keinen Aufhänger.`}</h1>${_hmNear(s)}${s.how === 'standing' ? `<p>Es braucht kein eigenes Loch. Linke Kante ${_hmLen(s.item.f.x)} ${_hmFromLeft(state.wall.height - s.item.f.y)}.</p>`
    : `<p class="hm-say">Oberkante: ${_hmTop(state.wall.height - s.item.f.y, s.ref, s.item.f.x)}.</p><p class="hm-say">Linke Kante: ${_hmLen(s.item.f.x)} ${_hmFromLeft(state.wall.height - s.item.f.y)}.</p>${_hmHold(s.item.f.x + 0.1, state.wall.height - s.item.f.y - 0.1, !s.ref).map(t => `<p class="hm-say">${t}</p>`).join('')}<p>Es zählt die Bildkante.${s.ref && s.ref.kind === 'hung' && s.ref.item.z ? ` ${_hmLip(s.ref.item)}` : ''}</p>`}${_hmFoot(_hmLevel(), _hmBtn('later', 'Später'), _hmBtn('hung', s.how === 'standing' ? 'Steht' : 'Hängt', true))}`,
  ledge: s => {
    const z = s.item.z, top = state.wall.height - z.y, high = _hmTop(top, s.ref, z.x);
    return `${_hmHead(s.item)}<h1>Montier zuerst ${_hmThe(s.item)}.</h1><p class="hm-say">Oberkante: ${high}.</p><p class="hm-say">Linkes Ende: ${_hmLen(z.x)} ${_hmFromLeft(top)}.</p>${_hmHold(z.x + 0.1, top - 0.1, !s.ref).map(t => `<p class="hm-say">${t}</p>`).join('')}<p>${_hmLip(s.item)}</p><p>Löcher nach der Anleitung der Leiste, vorher mit dem Ortungsgerät prüfen.</p>${_hmFoot(_hmLevel(), _hmBtn('later', 'Später'), _hmBtn('hung', 'Hängt', true))}`;
  },
  end: s => {
    if (_hmAll(s)) return `${WandBrand.ours ? `<img class="hm-sign" src="${escHtml(WandBrand.mark)}" alt="" width="44" height="44">` : ''}${WandGuide.wall().frames.length < state.frames.length ? '<h1 class="hm-all">Hier ist alles fertig.</h1><p>Was noch fehlt, kommt an die Galerieschiene.</p>' : '<h1 class="hm-all">Alles hängt.</h1><p>Schau nochmals aus zwei Metern Abstand.</p>'}${_hmFoot(_hmLevel(), _hmBtn('close', 'Fertig', true))}`;
    const list = a => a.map(_hmName).join(', ');
    return `<h1>${s.hung === 1 ? '1 hängt.' : `${s.hung} hängen.`}</h1>${s.open.length ? `<p>Noch offen: ${list(s.open)}.</p>` : ''}${s.off.length ? `<p>Zurückgestellt: ${list(s.off)}.</p>` : ''}${s.moved.length ? `<p>Plan seither anders: ${list(s.moved)}.</p><p>Tipp in der Zeichnung darauf, um neu ${s.crosses ? 'anzuzeichnen' : 'aufzuhängen'}.</p>` : ''}
      ${_hmFoot(_hmLevel(), s.open.length ? _hmBtn('all', 'Weiter anzeichnen') : '', _hmBtn('close', 'Fertig', true))}`;
  },
  blocked: s => `<h1>Hier geht es nicht.</h1><p>${s.why}</p>${_hmFoot(_hmBtn('close', 'Zurück zum Plan', true))}`,
};
const _hmLevel = () => (window.WandLevel && WandLevel.available() ? _hmBtn('level', 'Gerade?') : '');
const _hmAlready = s => `<p><button type="button" class="hm-link" data-hang="already">Hängt schon</button></p>`;

function _hmNote(n) {
  const text = n.what === 'width' ? `Wand ${_hmLen(Math.abs(n.by))} ${n.by > 0 ? 'breiter' : 'schmaler'} als im Plan` : n.what === 'later' ? (n.id === 'width' ? 'Breite nicht geprüft' : n.id === 'place' ? (n.z ? `${_hmQuote(n.z)} nicht geprüft` : 'Möbel unter den Bildern nicht geprüft') : 'Erstes Kreuz nicht geprüft')
    : n.what === 'shift' ? `${_hmQuote(n.z)} steht ${_hmLen(Math.abs(n.d))} weiter ${_hmRight(n.d)} als im Plan` : n.what === 'missing' ? 'Ein Möbel fehlt im Plan' : _hmRoom(n);
  return `<button type="button" class="hm-link" data-hang="note" data-note="${n.id}">${text}</button>`;
}
function _hmRoom(n) {
  const by = (a, b) => (a == null || b == null ? 0 : a - b), t = WandGuide.tol(), w = by(n.right, n.plan.right), h = by(n.ceiling, n.plan.ceiling), off = [Math.abs(w) > t, Math.abs(h) > t];
  const wide = `${_hmLen(Math.abs(w))} ${w > 0 ? 'breiter' : 'schmaler'}`, high = `${_hmLen(Math.abs(h))} ${h > 0 ? 'höher' : 'niedriger'}`;
  if (off[1] && _hmSloped(WandGuide.reference().left)) return off[0] ? `Wand ${wide} als im Plan, Schräge anders` : 'Schräge anders als im Plan';
  return off[0] && off[1] ? `Wand ${wide} und ${high} als im Plan` : off[0] ? `Wand ${wide} als im Plan` : off[1] ? `Wand ${high} als im Plan` : 'Gegenprobe gemacht';
}

/**
 * What the plan's own check calls critical (WandExport.wallCheck), said at every step while something is still to be
 * hung. Only said: whoever stands at the wall with the drill decides. Not a hole in "Nicht bohren": every step that
 * leads to that hole says it itself (danger, figures, check, drill), at the place of the nail, hook included. Nor on its own screen the picture above the slope. '' while the plan's scripts load; the notice comes when they are there.
 */
WandHangMode.planNotice = function (kind = (WandHangMode._screen || {}).kind) {
  const here = ['danger', 'drill'].includes(kind) && (WandHangMode._screen || {}).item;
  const wall = WandGuide.wall(), hangs = f => WandExport.hangs(f, state), called = f => (WandGuide.items().all.find(p => p.id === f.id) || f).name, left = q => WandMounting.status(q).state !== 'hung';
  if (!window.WandExport || !(wall.frames.some(left) || (wall !== state && WandLedge.list(state).some(z => WandLedge.screws(z).length && left(z))))) return '';      // no picture, or all of them hang; with a gallery rail the ledges count, too
  if (!WandExport.ready) {
    WandExport.load().then(() => { const root = _hmRoot(); if (root && !root.querySelector('input') && WandHangMode.planNotice()) WandHangMode.render('.is-main'); }, () => {});
    return '';
  }
  const check = WandExport.wallCheck(wall), high = check.issues.filter(i => i.type === 'frame-hung-over-slope').map(i => i.message);
  const width = ['widthDiff', 'widthDone'].includes(kind);
  const list = check.critical.filter(i => i.type !== 'drill-point-in-no-drill-zone' && !(width && ['frame-outside-wall', 'drill-point-outside-wall'].includes(i.type)) && !(['frame-above-slope', 'frame-outside-wall', 'drill-point-outside-wall'].includes(i.type) && here && i.frameId === here.id)).map(i => i.message);
  // What hangs already and lies on a window or above the slope in the plan holds nothing up. Said where the figures are, which are told from the same wall.
  // Across the rim of a niche at only one of its two heights: no lock, so it is said of the picture at hand, before its hole or its edge is put on the wall.
  const at = (WandHangMode._screen || {}).item, zones = WandZones.list(WandMounting.asMeasured(state)), rim = ['figures', 'plain', 'drill', 'danger'].includes(kind) ? WandChecks.nearRim(at ? wall.frames.filter(f => f.id === at.id) : wall.frames, zones, hangs, called).map(h => h.text) : [];
  if (!list.length) return (kind === 'figures' ? WandChecks.hungOverTexts(WandChecks.hungOver(wall.frames, zones, hangs), called).concat(high) : []).concat(rim).join(' ');
  const rest = list.length - 1;
  return `Der Plan geht so noch nicht auf: ${list[0]}${rest ? ` Dazu ${rest === 1 ? 'kommt 1 weiterer Punkt' : `kommen ${rest} weitere Punkte`}, alle stehen im Fenster „Plan zum Aufhängen“.` : ''}${rim.map(t => ` ${t}`).join('')}`;
};

// ---- The screen --------------------------------------------

/**
 * The wall stands where it stands in the plan (WandFull.fit): sideways always, upright while the first questions are asked and until the work on a
 * picture begins; then it glides up and gives the large figures its room (owner, 28.12.).
 * A picture that sticks out past the wall needs a wider drawing (is-out): that one would lie over the figures, so it is fitted into its own place.
 */
WandHangMode.START = ['fastener', 'hook', 'hookForm', 'leveling', 'nothing', 'missing', 'width', 'place'];
const _hmUpright = () => matchMedia('(orientation: portrait)').matches;      // a low, narrow window with a mouse is neither upright nor "sideways": there the mode keeps its own layout
function _hmPlace(root) {
  const svg = root.querySelector('.hm-svg'), side = WandFull.sideways() || (!!window.WandMenue && WandMenue.on() && !_hmUpright()), still = !!svg && !svg.classList.contains('is-out') && (side || (_hmUpright() && (WandHangMode._waits || WandHangMode.START.includes(root.dataset.screen))));
  if (still) root.dataset.still = side ? 'side' : 'up'; else delete root.dataset.still;
  if (!still) { if (svg) svg.removeAttribute('style'); return; }
  const v = WandFull.fit({ x: 0, y: 0, width: state.wall.width, height: state.wall.height }), k = v.pxPerCm, vb = svg.viewBox.baseVal, w = document.getElementById('svg-wrapper').getBoundingClientRect(), o = root.getBoundingClientRect();
  Object.assign(svg.style, { position: 'absolute', maxHeight: 'none', left: `${w.left + v.panX + vb.x * k - o.left}px`, top: `${w.top + v.panY + vb.y * k - o.top}px`, width: `${vb.width * k}px`, height: `${vb.height * k}px` });
  root.style.setProperty('--hm-under', `${Math.round(w.top + v.panY + state.wall.height * k - o.top + 14)}px`);
  root.style.setProperty('--hm-col', `${Math.round(o.right - w.left - v.panX - state.wall.width * k - 14)}px`);
}
const _hmPlaced = () => { const root = _hmRoot(); if (root) { _hmPlace(root); _hmDraw(root); } };

WandHangMode.render = function (focus) {
  const root = _hmRoot();
  if (!root) return;
  const before = root._key && root.querySelector('.hm-wall'), from = before && before.getBoundingClientRect();
  const why = WandGuide.blocked(), s = why ? { kind: 'blocked', why } : WandGuide.screen(), key = JSON.stringify([s.kind, s.item && s.item.id, s.at]), same = root._key === key;
  if (root._key && !same) WandHangMode._until = performance.now() + WandHangMode.HOLD_MS;
  WandHangMode._screen = s; root._key = key; root.dataset.screen = s.kind;
  root.toggleAttribute('data-tape', WandUnits.isImperial());      // feet and inches: longer figures, set a little smaller
  const done = _hmAll(s);
  root.toggleAttribute('data-arrive', done && !same);      // the end comes in softly once, not again when the same screen is drawn anew (the spirit level closing)
  root.toggleAttribute('data-done', done);
  if (done) root.style.setProperty('--hm-wall', WandHome.wallFill()); else root.style.removeProperty('--hm-wall');      // the wall in its own colour, only there
  root.toggleAttribute('data-wall-dark', done && WandHome.wallLum() < WandHome.WALL_DARK);      // a dark wall: light edges, or the pictures' edges and the focus mark are lost on it
  const fastener = WandMounting.get(state).fastener, step = WandGuide.step();
  // The three parts as tabs over the sheet (job 94). One that cannot be yet is pale: nothing is drilled before it is marked, and no question is skipped.
  const can = why ? [] : WandGuide.tabs();
  const steps = `<div class="hm-steps" role="group" aria-label="Schritte">${['Anzeichnen', 'Kontrollieren', 'Bohren'].map((t, i) => `<button type="button" data-hang="tab" data-note="${i}"${i === step ? ' aria-current="step"' : can[i] ? '' : ' disabled'}>${t}</button>`).join('')}</div>`;
  const name = fastener && (WandGuide.wall() === state || WandGuide.wall().frames.length) && (fastener.kind === 'hook' ? `Bilderhaken, ${_hmLen(fastener.hookCm)}` : WandMounting.FASTENERS[fastener.kind]);
  const inStep = ['figures', 'size', 'hanger', 'over', 'danger', 'check', 'drill', 'cross', 'hung', 'putOff', 'line', 'lineStill'].includes(s.kind), tool = { level: 'Wasserwaage', laser: 'Laser' }[WandGuide.leveling()];
  const link = (act, t) => (t ? `<button type="button" class="hm-link" data-hang="${act}">${t}</button>` : '');
  const row = (list, cls) => (inStep && list.length ? `<div class="hm-links ${cls}">${list.join('')}</div>` : '');
  const saved = WandHangMode._saved === true ? '' : `<p class="hm-caution" role="alert">${_HM_UNSAVED[WandHangMode._saved] || 'Nicht gesichert: Der Speicher ist voll oder gesperrt.'}</p>`;
  const put = WandGuide.session().put, off = put.length ? `<p class="hm-say">Zieh das Klebeband ab. ${put.map(escHtml).join(', ')} ${put.length === 1 ? 'ist' : 'sind'} zurückgestellt.</p>` : '';
  const top = same ? root.querySelector('.hm-body').scrollTop : 0;
  const plan = why || s.kind === 'end' ? '' : WandHangMode.planNotice(), notice = plan ? `<p class="hm-plan">${escHtml(plan)}</p>` : '', low = s.kind === 'figures';      // below the figures, never between them and the buttons
  const place = WandHangMode.where(), where = place ? `<p class="hm-where">${escHtml(place)}</p>` : '';      // twice, the stylesheet shows one; the light end has only the second
  const waits = WandHangMode._waits, it = s.item;
  const go = waits && `<h1>${it ? `Weiter mit ${_hmName(it)}.` : 'Weiter, wo du warst.'}</h1>${_hmFoot(_hmBtn('go-on', 'Weiter', true))}`;
  root.innerHTML = `${done ? '' : `<header class="hm-top">${steps}${where}</header>`}<div class="hm-view">${why ? '' : _hmWall(s)}</div><section class="hm-body" aria-live="polite">${where}${saved}${off}${go || `${row([link('fastener', name), link('leveling', tool)].filter(Boolean), 'is-fastener')}${low ? '' : notice}${_HM[s.kind](s)}${low ? notice : ''}${row(s.kind === 'hanger' ? [] : WandGuide.notes().map(_hmNote), 'is-notes')}`}</section>`;
  _hmSeat(root);
  _hmPlace(root);
  _hmDraw(root);
  _hmRoomy(root);
  _hmCramped(root);
  const svg = root.querySelector('.hm-svg');
  if (svg && from && from.width && WandFeel.gliding()) {      // from the plan's place to the one for the work, and back
    const now = svg.querySelector('.hm-wall').getBoundingClientRect(), o = svg.getBoundingClientRect(), z = from.width / now.width;
    if (Math.abs(z - 1) > 0.01 || Math.abs(from.top - now.top) > 1 || Math.abs(from.left - now.left) > 1) { svg.style.transformOrigin = '0 0'; svg.animate([{ transform: `translate(${from.left - o.left - z * (now.left - o.left)}px, ${from.top - o.top - z * (now.top - o.top)}px) scale(${z})` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.3, .7, .2, 1)' }); }
  }
  const body = root.querySelector('.hm-body');
  body.scrollTop = top;
  const two = body.querySelector('.hm-two'), under = two && two.getBoundingClientRect().bottom + 8 - body.querySelector('.hm-low').getBoundingClientRect().top;
  if (under > 0) body.scrollTop += under;                                    // the two answers of a tapped row, not under the buttons
  body.addEventListener('scroll', _hmMoreBelow, { passive: true }); _hmMoreBelow();
  const field = body.querySelector('input');
  if (field && !same) { field.focus({ preventScroll: true }); _hmSeen(field); }
  else if (focus) (root.querySelector(focus) || body.querySelector('.is-main') || root.querySelector('button')).focus({ preventScroll: true });
};

/** Every small answer stands with the buttons at the foot, always in sight: only what is read scrolls (job 107). "Genau in der Mitte" stays with its field. */
function _hmSeat(root) {
  const body = root.querySelector('.hm-body'), foot = body.querySelector('.hm-foot'), all = q => foot.parentElement.querySelectorAll(q);
  if (!foot) return;
  const low = document.createElement('div');
  low.className = 'hm-low';
  foot.before(low);
  low.append(...[...all(':scope > .hm-pair:not(.hm-fig), :scope > p:has(> .hm-link:not([data-hang="hanger-middle"])), :scope > .hm-error'), foot, body.querySelector(':scope > .is-notes')].filter(Boolean));
}
/** Upright the drawing is as large as the text below it lets it be, and never smaller than one can still find a picture in it; at a question with a field the field comes first. */
function _hmDraw(root) {
  root.style.removeProperty('--hm-draw');
  const svg = root.querySelector('.hm-svg'), body = root.querySelector('.hm-body'), over = body.scrollHeight - body.clientHeight;
  const asks = !!body.querySelector('input');
  if (!svg || over <= 0 || (innerHeight > 800 && !asks)) return;
  const high = svg.getBoundingClientRect().height - over;
  root.style.setProperty('--hm-draw', `${Math.round(asks ? Math.max(84, high) : high >= 150 ? high : innerHeight * 0.28 - 40)}px`);      // a long list scrolls all the same: it does not take more than that
}
/** A field, with what is said about it, is never under the buttons. */
function _hmSeen(field) {
  const low = field.closest('.hm-body')?.querySelector('.hm-low'), under = low ? field.getBoundingClientRect().bottom + 8 - low.getBoundingClientRect().top : 0;
  if (under > 0) field.closest('.hm-body').scrollTop += under;
}
/** The figures come before the notes: on a low screen those stand under the wall, below nail and tool (which stand there or beside it, or with the buttons as soon as something scrolls); where they have no room at all they scroll with the text. */
function _hmRoomy(root) {
  const low = root.querySelector('.hm-low'), notes = low && low.querySelector('.is-notes'), tools = root.querySelector('.is-fastener'), where = root.querySelector('.hm-top .hm-where'), top = e => e.getBoundingClientRect().top;
  const last = [...root.querySelectorAll('.hm-body > :is(.hm-item, .hm-fig, h1)')].pop(), over = () => low.offsetHeight > low.parentElement.clientHeight / 2 || (last && last.getBoundingClientRect().bottom > top(low) + 1);
  if (tools && low && tools.offsetHeight && getComputedStyle(tools).position !== 'absolute' && low.parentElement.scrollHeight > low.parentElement.clientHeight) {
    const at = tools.nextSibling;
    low.prepend(tools);
    if (over()) low.parentElement.insertBefore(tools, at);
  }
  if (!notes) return;
  if (tools && root.dataset.still === 'side' && getComputedStyle(tools).position === 'absolute') {
    low.after(notes); notes.classList.add('is-aside');
    if (notes.getBoundingClientRect().bottom <= Math.min(root.getBoundingClientRect().bottom - 4, where && top(where) > top(tools) ? top(where) + 2 : Infinity)) return;
    notes.classList.remove('is-aside'); low.append(notes);
  }
  if (over()) low.after(notes);
}
/** A figure would lie under the buttons: then what is only said comes after the figures. A warning stays above them. */
function _hmCramped(root) {
  const body = root.querySelector('.hm-body'), low = body.querySelector(':scope > .hm-low'), last = [...body.querySelectorAll(':scope > .hm-fig')].pop();
  if (low && last && last.getBoundingClientRect().bottom > low.getBoundingClientRect().top + 1) body.classList.add('is-cramped');
}
/** A fade above the buttons while there is more to read below. */
function _hmMoreBelow() { const b = document.querySelector('#hang-mode .hm-body'); if (b) b.classList.toggle('is-more', b.scrollHeight - b.clientHeight - b.scrollTop > 4); }
const _hmHeld = () => performance.now() < WandHangMode._until;

/** Back to the plan: the focus on the button that led here, or on "Mehr" when that is gone. */
function _hmLeave() {
  const from = WandHangMode._from;
  WandHangMode.close();
  WandHangMode._from = null;
  (from && from.isConnected && from.checkVisibility() ? from : document.getElementById('btn-step-hang') || document.getElementById('btn-header-more'))?.focus({ preventScroll: true });
}

/** Out of "Aufhängen", to where a thing is changed: what is built in in "Dein Raum", furniture (a picture ledge, too) on the wall. */
function _hmZone(z) { if (!(WandZones.builtIn(z) && WandRoomPage.enter('ein', z.id))) selectZone(z.id); }

/** What a button does. true: something was noted on the wall or in the plan. */
const _hmDo = {
  nail: () => WandGuide.fastener('nail'), screw: () => WandGuide.fastener('screw'), hook: WandGuide.askHook, 'fastener-later': WandGuide.fastenerLater, fastener: WandGuide.fastenerAgain, cancel: WandGuide.cancel,
  'place-ok': WandGuide.placeOk, 'place-later': WandGuide.placeLater, 'place-form': WandGuide.placeForm, 'place-nothing': WandGuide.placeNothing, 'place-other': WandGuide.placeOther, 'go-on': WandGuide.goOn,
  'plan-place': s => { WandGuide.leaveForPlace(); WandHangMode.close(); if (s.z) _hmZone(s.z); },
  'plan-item': s => { WandHangMode.close(); if (s.item.z) { _hmZone(s.item.z); return; } setEditMode('frames'); selectFrame(s.item.id); },
  'width-ok': WandGuide.widthOk, 'width-later': WandGuide.widthLater, 'width-form': WandGuide.widthForm, 'width-keep': WandGuide.widthKeep, 'meet-not': s => WandGuide.meetNot(s.item.id),
  'width-take': () => { WandGuide.widthTake(); if ((WandGuide.session().sub || {}).rules) WandHangMode.conflict = true; WandImagePool._toastDismiss(); },      // what the planner's message says stands on the next screen
  'over-ok': s => WandGuide.overOk(s.item.id),
  'size-ok': s => WandGuide.sizeOk(s.item.f), later: s => WandGuide.later(s.item.id), show: s => WandGuide.showAnyway(s.item.id), marked: s => WandGuide.marked(s.item.id), remark: s => WandGuide.remark(s.item.id),
  already: s => WandGuide.askAlready(s.item.id), 'already-yes': () => WandGuide.already(true), 'already-no': () => WandGuide.already(false),
  'cross-ok': WandGuide.crossOk, 'cross-later': WandGuide.crossLater, 'cross-form': WandGuide.crossForm, 'cross-right': WandGuide.crossRight, 'cross-moved': WandGuide.crossMoved,
  check: WandGuide.checkNow, 'check-later': WandGuide.checkLater, 'mark-on': WandGuide.markOn, checked: WandGuide.checked, 'again-ok': WandGuide.againOk, 'again-other': WandGuide.againOther, 'hung-yes': WandGuide.hungYes, 'hung-no': WandGuide.hungNo,
  'row-wrong': () => { WandGuide.row(WandHangMode._row, 'wrong'); WandHangMode._row = null; }, 'row-stop': () => { WandGuide.row(WandHangMode._row, 'stop'); WandHangMode._row = null; },
  hung: s => WandGuide.hung(s.item.id), unhang: s => { WandGuide.cancel(); WandGuide.unhang(s.item.id); }, next: WandGuide.next, all: WandGuide.all,
  'hanger-still': s => WandGuide.hangerStill(s.item.f), 'hanger-new': s => WandGuide.hangerNew(s.item.id), 'hanger-middle': s => WandGuide.hangerMiddle(s.item.id),
  'level-tool': () => WandGuide.setLeveling('level'), 'laser-tool': () => WandGuide.setLeveling('laser'), 'leveling-later': WandGuide.levelingLater, leveling: WandGuide.levelingAgain,
  'line-set': WandGuide.lineSet, 'line-level': WandGuide.lineByLevel, 'line-ok': WandGuide.lineOk, 'line-again': WandGuide.lineAgain,
  level: () => WandLevel.open(), close: _hmLeave,
};

function _hmAct(act, note) {
  const s = WandHangMode._screen, waited = WandHangMode._waits;
  WandHangMode._waits = false;
  if (act === 'tab') { if (Number(note) === WandGuide.step()) { if (waited) WandHangMode.render('.hm-steps [aria-current]'); return; } WandGuide.toTab(Number(note)); }      // where one is already nothing begins anew
  else if (waited && act === 'go-on') { /* only on with the work: whether a changed plan counts is asked by its own button of that name */ }
  else if (act === 'note') WandGuide.reopen(note); else _hmDo[act](s);
  if (act !== 'checked') WandGuide.session().put = [];                      // said once, right after the check
  if (!WandHangMode.on() || act === 'level') return;
  WandHangMode.save();
  WandHangMode.render(act.startsWith('row-') ? '.hm-rows button' : act === 'tab' ? '.hm-steps [aria-current]' : '.is-main');
}

function _hmSubmit(form) {
  const s = WandHangMode._screen, val = {}, wrong = (input, text) => { form.querySelector('.hm-error').textContent = text; input.setAttribute('aria-invalid', 'true'); input.focus(); _hmSeen(input); return false; };
  const f = s.item && s.item.f, max = { hook: WandMounting.MAX_HOOK_CM, width: 5000, left: 5000, right: 5000, ceiling: 5000 };
  for (const i of form.querySelectorAll('input')) i.removeAttribute('aria-invalid');
  for (const i of form.querySelectorAll('input')) {
    const id = i.dataset.hangField, hi = id in max ? max[id] : id[0] === 'x' ? f.width : f.height, cm = WandUnits.readFigure(i);
    if (!(cm < hi && (cm > 0 || (cm === 0 && ['left', 'right', 'ceiling'].includes(id))))) return wrong(i, `Bitte eine Zahl zwischen 0 und ${_hmLen(hi)} eingeben.`);
    val[id] = cm;
  }
  const act = form.dataset.hangForm;
  if (act === 'hook') WandGuide.fastener('hook', val.hook);
  if (act === 'place') { if (val.right <= val.left) return wrong(form.querySelector('[data-hang-field="right"]'), 'Das rechte Ende liegt weiter weg als das linke.'); WandGuide.placeMeasured(val.left, val.right); }
  if (act === 'width') { const bad = wallSizeProblem(val.width, state.wall.height); if (bad) return wrong(form.querySelector('input'), bad.text); WandGuide.widthMeasured(val.width); }
  if (act === 'cross') WandGuide.crossMeasured(val.right, val.ceiling);
  if (act === 'hanger') WandGuide.hangers(f, Object.keys(val).filter(k => k[0] === 'y').map(k => ({ x: val['x' + k.slice(1)] == null ? null : WandBack.seen(f, val['x' + k.slice(1)]), y: val[k] })));
  WandHangMode.save(); WandHangMode.render('.is-main');
}

// The planner behind it gets no keys; what lies above the mode (the spirit level, "Finden") keeps its own.
function _hmKeys(e) {
  const root = _hmRoot(), find = document.getElementById('find-overlay');
  if (!root || document.getElementById('home-level') || (find && find.style.display !== 'none')) return;
  e.stopImmediatePropagation();
  const g = e.type === 'keydown' && e.target.closest && e.target.closest('g[data-hang-item]');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!_hmHeld()) _hmPick(g.dataset.hangItem); }
}
function _hmPick(id) { WandHangMode._waits = false; if (WandGuide.pick(id)) { WandHangMode._row = null; WandHangMode.render('.is-main'); } }

async function _hmAwake() {
  try { if (WandHangMode.on() && document.visibilityState === 'visible' && navigator.wakeLock) WandHangMode._lock = await navigator.wakeLock.request('screen'); } catch { /* refused, or the battery is low: every step is saved anyway */ }
}

/** What is open, as far as there are several: "Wohnzimmer, Wand B, Idee A". '' when there is only one of each. */
WandHangMode.where = function () {
  const rooms = WandWalls.rooms(state), walls = WandWalls.list(state), ideas = WandVariants.list(state), wall = WandWalls.active(state), parts = [];
  if (rooms.length > 1 && wall) parts.push((rooms.find(r => r.id === wall.roomId) || {}).name);
  if (walls.length > 1 && wall) { const letter = window.WandRoom ? WandRoom.letter(state, wall.id) : ''; parts.push(letter ? `Wand ${letter}` : wall.name); }
  if (ideas.length > 1) { const i = ideas.findIndex(v => v.id === state.activeVariantId); if (i >= 0) parts.push(WandHome.ideaName(ideas[i], i)); }
  return parts.filter(Boolean).join(', ');
};

/**
 * No jump between the plan and the mode: the wall begins where it stands in the plan and goes to its place here, the colours fade over, the sheet
 * comes up; on the way back the same the other way round. With "Bewegung reduzieren" only the fading.
 */
function _hmTint() {                                                       // the header's colours go over with it: said before they change
  const html = document.documentElement;
  if (!WandFeel.gliding()) return;
  html.classList.add('is-hang-fade'); void document.getElementById('home-steps').offsetWidth;
  clearTimeout(_hmTint.t); _hmTint.t = setTimeout(() => html.classList.remove('is-hang-fade'), 400);
}
function _hmFade(root, come) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, end = () => { if (!come) root.remove(); };
  if (!root.animate || !(WandFeel.gliding() || (calm && WandFeel.wanted()))) { end(); return; }
  const opts = { duration: calm ? 160 : 340, easing: 'cubic-bezier(.3, .7, .2, 1)', direction: come ? 'normal' : 'reverse', fill: 'both' };
  const a = root.animate([{ opacity: 0 }, { opacity: 1 }], opts);
  a.onfinish = () => { a.cancel(); end(); };
  setTimeout(end, opts.duration + 400);                                       // a page in the background finishes nothing
  if (calm) return;
  const svg = root.querySelector('.hm-svg'), here = svg && svg.querySelector('.hm-wall').getBoundingClientRect(), v = state.view, k = v.pxPerCm * v.zoom, p = document.getElementById('wall-svg').getBoundingClientRect();
  if (here && here.width && k > 0) {
    const z = state.wall.width * k / here.width, o = svg.getBoundingClientRect();
    svg.style.transformOrigin = '0 0';
    svg.animate([{ transform: `translate(${p.left + v.panX - o.left - z * (here.left - o.left)}px, ${p.top + v.panY - o.top - z * (here.top - o.top)}px) scale(${z})` }, { transform: 'none' }], { ...opts, fill: come ? 'none' : 'both' });
  }
  for (const e of root.querySelectorAll('.hm-top, .hm-body')) e.animate([{ transform: 'translateY(48px)' }, { transform: 'none' }], { ...opts, fill: come ? 'none' : 'both' });
}

/** The way in for every button. `from`: the button, or null when it is gone afterwards. */
WandHangMode.enter = function (from) {
  if (!WandPlan.canHang()) { WandPlan.refuse('hang'); return false; }
  if (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return false;      // also from inside "Dein Raum"; a typed size that can not be holds one there
  const go = window.WandWarn ? WandWarn.gate() : true;                          // what is still open is settled first (job 38); then here again
  if (go !== true) { go.then(yes => { if (yes) WandHangMode.enter(from); }); return false; }
  if (!WandHangMode.open()) return false;
  WandHangMode._from = from || null;
  WandHangMode._until = performance.now() + WandHangMode.HOLD_MS;             // the second half of a double tap answers nothing
  return true;
};

/** Opens on the wall that is open. false: not here (Gratis, Galerie). */
WandHangMode.open = function () {
  if (WandHangMode.on() || !window.WandHome || !WandHome.on() || !WandPlan.canHang()) return false;
  if (window.Wand3D && Wand3D.loading()) Wand3D.setViewMode('2d');            // 3D that is shown stays behind it, 3D on its way does not come
  if (window.WandReady) WandReady.close();
  if (window.WandTour && WandTour.running()) WandTour.stop();                 // its bubble would lie above the mode
  selectFrame(null);
  const root = document.createElement('main');
  root.id = 'hang-mode'; root.setAttribute('aria-label', 'Hängen');
  document.querySelector('#hang-mode[data-gone]')?.remove();
  // Everything rests but the three words and "Finden": one tap leads back (jobs 94 and 107). They are inside the page, so its other parts are laid to rest one by one.
  const stay = ['home-steps', 'btn-find', 'find-overlay'].map(id => document.getElementById(id)).filter(Boolean), rest = el => [...el.children].flatMap(q => (stay.includes(q) ? [] : stay.some(k => q.contains(k)) ? rest(q) : [q]));
  WandHangMode._behind = rest(document.body).filter(el => !el.inert && !['SCRIPT', 'STYLE'].includes(el.tagName));
  for (const el of WandHangMode._behind) el.inert = true;
  document.body.append(root);
  _hmTint();
  document.documentElement.classList.add('is-hanging');
  WandHome.stepMark();
  root.addEventListener('click', e => {
    if (_hmHeld()) { e.preventDefault(); return; }                          // the second half of a double tap
    const b = e.target.closest('[data-hang]'), row = e.target.closest('[data-hang-row]'), g = e.target.closest('[data-hang-item]');
    if (b) { _hmAct(b.dataset.hang, b.dataset.note); return; }
    if (row) { const id = row.dataset.hangRow; if (WandGuide.session().bad.has(id)) { WandGuide.row(id, null); WandHangMode._row = null; } else WandHangMode._row = WandHangMode._row === id ? null : id; WandHangMode.render(`[data-hang-row="${CSS.escape(id)}"]`); return; }
    if (g) _hmPick(g.dataset.hangItem);
  });
  root.addEventListener('submit', e => { e.preventDefault(); if (!e.isTrusted || !_hmHeld()) _hmSubmit(e.target); });      // the hold is for a double tap, not for what autosave.js takes over on leaving
  for (const t of ['keydown', 'keyup', 'keypress']) addEventListener(t, _hmKeys, true);
  document.addEventListener('visibilitychange', _hmAwake); addEventListener('resize', _hmPlaced); addEventListener('resize', _hmMoreBelow);
  WandHangMode._until = 0; WandHangMode.conflict = false; WandHangMode._row = null; WandHangMode._screen = null;
  const id = state.project && state.project.currentProjectId, old = id && WandProjects.loadProject(id);
  WandHangMode._stamp = old ? old.updatedAt : null;
  WandGuide.start();
  if (!WandGuide.blocked()) WandHangMode.save();
  else WandAutosave.flush();                                                  // a change of the last second is not written by any step
  const first = WandGuide.blocked() ? null : WandGuide.screen();
  WandHangMode._waits = !!first && _hmUpright() && !WandFull.sideways() && !WandHangMode.START.includes(first.kind) && !_hmAll(first);      // back in the middle of the work: the wall stands still until "Weiter"
  WandHangMode.render('.is-main');
  _hmFade(root, true);
  _hmAwake();
  return true;
};

WandHangMode.close = function () {
  const root = _hmRoot();
  if (!root) return;
  root.dataset.gone = ''; root.inert = true;                                  // from here on the mode is over; only its picture still fades
  _hmTint();
  document.documentElement.classList.remove('is-hanging');
  for (const el of WandHangMode._behind || []) el.inert = false;
  for (const t of ['keydown', 'keyup', 'keypress']) removeEventListener(t, _hmKeys, true);
  document.removeEventListener('visibilitychange', _hmAwake); removeEventListener('resize', _hmPlaced); removeEventListener('resize', _hmMoreBelow);
  if (WandHangMode._lock) { WandHangMode._lock.release().catch(() => {}); WandHangMode._lock = null; }
  WandHome.stepMark();
  refreshUI();
  _hmFade(root, false);
  if (WandHangMode.conflict) { WandHangMode.conflict = false; openConflictDialog(); }      // another width left fixed rules that do not go together
};

// The two buttons exist only in Zuhause and Gratis (home-ui.js).
for (const id of ['btn-hang-mode', 'btn-hang-menu']) document.getElementById(id)?.addEventListener('click', e => WandHangMode.enter(e.currentTarget));
