// ============================================================
// NOKKOU — furniture and what is built in, on phone and tablet (job 110; Zuhause and Gratis)
// ============================================================
// Every page is made of three things, all as wide as the page: a line (word, −, figure, +), a group of choices whose buttons share the
// line, and colours in rows that are full. The computer keeps its own card (zones-ui.js) and its own page (room-page.js).
//   WandDinge.on()              is this a phone or a tablet?
//   WandDinge.inspector(z, box) the card of furniture: only the page that is open (`homeZoneTab`: 'look', 'size', 'place', 'model')
//   WandDinge.built(z)          the pages of something built in for room-page.js: [[part, word, html], …]; stairs() and rail() the same
//   WandDinge.sheet(kind)       a tab of "Mehr" (home-menue.js REST): 'moebel', 'loch' (the screws of a picture ledge), 'einbau'; draw() follows the plan
//   WandDinge.open(z, page, q)  "Finden": opens that page of furniture and returns the selector there
// The figures go the same way as before: updateZoneField (zones-ui.js), and in "Messen" what is typed there (room-page.js `_rpNote`).
// ============================================================

window.WandDinge = window.WandDinge || { on: () => false };

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const D = WandDinge, B = WandBlatt, F = WandFurniture, body = document.body, byId = id => document.getElementById(id);
  D.on = () => !B.pc();

  // ---- What a page is made of ---------------------------------
  const unit = () => (WandUnits.compact() && WandUnits.isImperial() ? '' : WandUnits.unitLabel());
  const sign = d => _rpLine(d < 0 ? '<path d="M6 12h12"/>' : '<path d="M12 6v12M6 12h12"/>', 24, 22);
  /** One figure over the whole line. `step`: what − and + carry; `r`: [now, least, most]; `count`: no length but a number. */
  function line(word, attr, r, step, { count = false, more = '' } = {}) {
    const [now] = r, dead = d => stepped(r, d, count) === undefined;
    const pm = d => `<button type="button" class="dg-pm" ${step.replace('*', d)}${dead(d) ? ' disabled' : ''} aria-label="${word}: ${d > 0 ? 'mehr' : 'weniger'}">${sign(d)}</button>`;
    const field = count ? `type="text" inputmode="numeric" autocomplete="off" value="${now == null ? '' : now}"` : now == null ? _rpFigure(0).replace(/ value="[^"]*"/, ' value=""') : _rpFigure(now);
    return `<div class="dg-line"><span class="dg-word" aria-hidden="true">${word}</span><div class="dg-fig">${pm(-1)}<label class="dg-in"><span class="visually-hidden">${word}</span><input ${field} ${attr}${more}>${!count && unit() ? `<i>${unit()}</i>` : ''}</label>${pm(1)}</div></div>`;
  }
  /** Where one tap leads: the next whole one, up to the end; undefined: no further. One that was never entered begins at its least. */
  function stepped([now, lo, hi], d, count) {
    if (now == null) return d > 0 ? Math.max(lo, 1) : undefined;
    const to = Math.max(lo, Math.min(hi, count ? now + d : Math.round(WandFull.nextUnit(now, d) * 1e4) / 1e4));
    return (to - now) * d > 0.005 ? to : undefined;
  }
  /** A few to choose from; together they are as wide as the line. [value, word, picture, long word] */
  const group = (word, set, list, now, { bare = false } = {}) => `<div class="dg-group${list.some(q => q[2]) ? ' has-pic' : ''}">${bare ? '' : `<h3 aria-hidden="true">${word}</h3>`}<div class="dg-picks" role="group" aria-label="${word}" style="--n:${list.length}">${list.map(([v, t, pic, long]) =>
    `<button type="button" class="dg-pick" ${set} data-v="${escHtml(String(v))}" aria-pressed="${String(v) === String(now)}"${long && long !== t ? ` aria-label="${escHtml(long)}" title="${escHtml(long)}"` : ''}>${pic || ''}<span>${escHtml(String(t))}</span></button>`).join('')}</div></div>`;
  /** Colours in rows of four; one's own takes what is left of the last one, so every row is full. */
  const tones = (list, now, own) => {
    const mine = !!now && !list.some(c => c.hex === now), rest = 4 - (list.length % 4);
    return `<div class="dg-tones${list.length > 7 ? ' is-many' : ''}" role="group" aria-label="Farbe">${list.map(c => `<button type="button" class="dg-tone" data-colour="${c.hex}" aria-pressed="${c.hex === now}"><i style="--c:${c.hex}"></i><span>${escHtml(c.label)}</span></button>`).join('')}<button type="button" class="dg-tone" style="--w:${rest}" ${own} aria-pressed="${mine}"><i${mine ? ` style="--c:${now}"` : ' class="is-empty"'}>${mine ? '' : WandIcons.svg('plus', 18)}</i><span>${rest > 1 ? 'Eigene Farbe' : 'Eigene'}</span></button></div>`;
  };
  const turn = (word, attr, on) => `<button type="button" class="hf-row dg-turn" role="switch" aria-checked="${on}" ${attr}><span>${word}</span><i class="hf-switch" aria-hidden="true"></i></button>`;
  const say = text => (text ? `<p class="dg-say">${text}</p>` : '');

  // ---- The figures of a thing ---------------------------------
  D.zone = () => (WandRoomPage.live() ? WandRoomPage.thing() : getEditMode() === 'zones' ? WandZones.list(state).find(z => z.id === state.ui.selectedZoneId) : null) || null;
  const isCount = f => f === 'boards' || (f.startsWith('param:') && !f.endsWith('Cm'));
  /** [now, least, most] of a field of updateZoneField. */
  function range(z, f) {
    const P = (z.furniture && z.furniture.params) || {};
    if (f === 'boards') return [P.boards || 1, 1, 6];
    if (f.startsWith('screwAt:')) return [P.screwAt[Number(f.slice(8))], 0, z.width];
    if (f.startsWith('param:')) return [P[f.slice(6)], ...F.limits(f.slice(6))];
    if (f === 'depth' && z.kind === 'furniture' && !z.furniture) return [Wand3D.DEFAULTS.furnitureDepthCm, 1, 400];
    return _rpPullRange(z, f);
  }
  const fig = (z, word, f) => line(word, `data-f="${f}"`, range(z, f), `data-dg-step="${f}|*"`, { count: isCount(f) });
  const ways = z => { const s = WandZones.sides(z, state.wall); return [['left', 'Von links'], ['right', 'Von rechts'], ['top', s.slope ? 'Bis zur Schräge' : 'Bis zur Decke'], ['bottom', 'Bis zum Boden']]; };

  // ---- Furniture ----------------------------------------------
  const SHORT = { leicht: 'Schmal', lounge: 'Lounge', glatt: 'Glatt', offen: 'Offen', griff: 'Leisten', knopf: 'Knöpfe', kasten: 'Rückwand', gerade: 'Gerade', versetzt: 'Versetzt' };
  const PAGES = ['look', 'size', 'place', 'model'], SIZES = ['seats', 'seatHeightCm', 'headboardHeightCm'];
  const params = (z, size) => ((z.furniture && F.OPTIONS[z.furniture.model]) || []).filter(([p]) => !p.startsWith('screw') && SIZES.includes(p) === size);
  D.own = false;                                                // "Eigene Farbe" instead of the ready-made ones
  D.tab = () => (PAGES.includes(body.dataset.homeZoneTab) ? body.dataset.homeZoneTab : 'size');
  /** Has this piece something on that page? */
  D.has = (z, page) => !!z && (page === 'look' ? !!z.furniture && F.coloursFor(z.furniture.model).length > 0
    : page === 'model' ? !!z.furniture && (!!F.DESIGNS[z.furniture.model] || /tisch$/.test(z.furniture.model) || z.furniture.model === 'wandregal' || params(z, false).length > 0) : true);
  /** The piece itself in each of its styles. */
  const drawn = (z, more) => _fuDrawing(z.furniture.model, z.width, z.height, { ...z.furniture.params, ...more }, z.furniture.colorHex, { w: z.width, h: z.height });
  const CARD = {
    look: z => (D.own ? '<div class="dg-own"></div>' : tones(F.coloursFor(z.furniture.model), z.furniture.colorHex, 'data-dg-own')),
    size: z => {
      const tv = !!z.furniture && z.furniture.model === 'tv';
      return fig(z, 'Breite', 'width') + fig(z, 'Höhe', 'height') + params(z, true).map(([p, word]) => fig(z, word, `param:${p}`)).join('')
        + (!tv ? '' : group('Bildschirm in Zoll', 'data-dg-set="inch"', F.TV_INCHES.map(i => [i, i, '', `${i} Zoll`]), F.tvInch(z) || ''));
    },
    place: z => ways(z).map(([f, word]) => fig(z, word, f)).join('') + (WandLedge.is(z) ? say(_ledgeText(z)) : ''),
    model: z => {
      const m = z.furniture.model, P = z.furniture.params, styles = F.DESIGNS[m];
      return (styles ? group('Modell', 'data-dg-set="design"', styles.map(([id, long]) => [id, SHORT[id] || long, drawn(z, { design: id }), long]), P.design || styles[0][0], { bare: true }) : '')
        + (/tisch$/.test(m) ? group('Platte', 'data-dg-set="round"', [['', 'Eckig', drawn(z, { round: false })], ['1', 'Rund', drawn(z, { round: true })]], P.round ? '1' : '') : '')
        + (m === 'wandregal' ? group('Bretter', 'data-dg-set="boards"', [1, 2, 3, 4, 5, 6].map(i => [i, i]), P.boards || 1) : '')
        + params(z, false).map(([p, word]) => fig(z, word, `param:${p}`)).join('');
    },
  };
  const wrap = (z, html, page) => `<div class="dg" data-page="${page}" data-zone-card="${escHtml(z.id)}" data-furniture-zone="${escHtml(z.id)}">${html}</div>`;
  let whose = null;
  D.inspector = function (z, box) {
    if (whose !== z.id) { whose = z.id; D.own = false; }
    let page = D.tab();
    if (!D.has(z, page)) page = body.dataset.homeZoneTab = 'size';
    if (page !== 'look') D.own = false;
    put(box, _ledgeSlope(z) + wrap(z, CARD[page](z), D.own ? 'own' : page));
    const own = box.querySelector('.dg-own');
    if (own) zoneOwnColour(own, z.id);
  };
  D.showOwn = function (on) {
    if (WandRoomPage.live()) { WandRoomPage.showOwn(on); return; }
    D.own = on;
    renderZoneInspector(); B.sync();
    (on ? byId('inspector-empty-zone').querySelector('.wc-field') : byId('inspector-empty-zone').querySelector('[data-dg-own]'))?.focus({ preventScroll: true });
  };

  // ---- "Mehr" ---------------------------------------------------
  const lanes = z => {
    const flue = WandZones.isFlue(z), now = flue && z.cables !== 'none' ? 'vertical' : z.cables || 'vertical', pic = v => _rpLine(_RP_LANES[v], 24, 28);      // "both", said about a lamp before, means one flue
    return group(flue ? 'Kaminzug in der Wand' : 'Leitung in der Wand', 'data-dg-set="cables"', (flue ? [['vertical', 'Bis zur Decke'], ['none', 'Keiner hier']] : [['vertical', 'Senkrecht'], ['both', 'Auch quer'], ['none', 'Keine hier']]).map(([v, t]) => [v, t, pic(v)]), now)
      + say(flue ? 'Vermutung, kein Messwert: vor dem Bohren klären, wo er verläuft, am besten mit einer Fachperson.' : 'Vermutung, kein Messwert: vor dem Bohren mit einem Ortungsgerät prüfen.');
  };
  const MORE = {
    moebel: z => fig(z, 'Luft bis zum Bild', 'clearance') + (z.kind === 'furniture' ? fig(z, 'Tiefe', 'depth') : '') + (WandZones.kindOf(z).cables ? lanes(z) : ''),
    // Even distances need one number, uneven ones a number per hole (as on the computer, zones-ui.js _furnitureOptions).
    loch: z => {
      const P = z.furniture.params, n = P.screws;
      return fig(z, 'Schrauben', 'param:screws') + (n ? group('Lochabstände', 'data-dg-set="screwMode"', [['', n > 1 ? 'Gleichmässig' : 'In der Mitte'], ['own', 'Einzeln']], P.screwAt ? 'own' : '') : '')
        + (!n || (!P.screwAt && n > 1) ? fig(z, 'Loch ab Ende', 'param:screwEndCm') : '') + fig(z, 'Loch von oben', 'param:screwDownCm') + (P.screwAt || []).map((v, i) => fig(z, `Loch ${i + 1} von links`, `screwAt:${i}`)).join('') + say(_ledgeText(z));
    },
    einbau: z => (z.kind === 'niche' ? turn('Bilder darin', 'data-dg-turn="pictures"', !!z.niche.pictures) : fig(z, 'Luft bis zum Bild', 'clearance'))
      + `<div class="dg-line"><span class="dg-word" aria-hidden="true">Name</span><input type="text" class="dg-name" data-f="label" aria-label="Name" maxlength="60" autocomplete="off" value="${escHtml(z.label)}"></div>`
      + (WandZones.kindOf(z).cables ? lanes(z) : ''),
  };
  const sheets = {};
  D.sheet = function (kind) {
    const n = sheets[kind] || (sheets[kind] = bind(Object.assign(document.createElement('div'), { className: 'dg-sheet' })));
    n._html = null; draw(kind);
    return n;
  };
  function draw(kind) { const z = D.zone(), n = sheets[kind]; if (z && (kind !== 'loch' || WandLedge.is(z))) put(n, wrap(z, MORE[kind](z), kind)); }
  D.draw = () => { for (const k of Object.keys(sheets)) if (sheets[k].isConnected) draw(k); };

  // ---- Something built in: its pages in room-page.js ------------
  const room = (z, word, f) => line(word, `data-built-f="${f}"`, _rpPullRange(z, f), `data-dg-step="${f}|*"`);
  D.built = function (z) {
    const stands = z.kind === 'door' && !WandStairs.on() && Math.abs(WandZones.sides(z, state.wall).bottom) <= 0.05, look = F.openingOf(z);      // a door on the floor has no height above it
    const page = (id, html) => `<div class="dg" data-page="${id}">${html}</div>`, out = [
      ['mass', 'Grösse', page('size', room(z, 'Breite', 'width') + room(z, 'Höhe', 'height') + (z.kind === 'niche' || z.furniture ? room(z, 'Tiefe', 'depth') : ''))],
      ['lage', 'Lage', page('place', ways(z).filter(([f]) => (z.kind !== 'door' || f !== 'top') && (!stands || f !== 'bottom')).map(([f, word]) => room(z, word, f)).join(''))]];
    if (look) {
      const o = F.OPENINGS[z.kind], [min, max] = F.sashRange(z.kind, look.design), words = _RP_FORMS[z.kind], pick = (word, k, list, now, more) => group(word, `data-built-set="look:${k}"`, list, now, more);
      out.push(['form', 'Form', page('model', pick('Modell', 'design', o.designs.map(([id, long]) => [id, (words[id] || [long])[0], _rpLine(`<path d="${(words[id] || words.glatt)[1]}"/>`, 32, 40), long]), look.design, { bare: true })
        + `<div class="dg-pair">${pick('Flügel', 'sashes', Array.from({ length: max - min + 1 }, (_, i) => [min + i, min + i]), look.sashes)}${F.hasGlass(z.kind, look.design) ? pick('Glas', 'glass', [['klar', 'Klar'], ['matt', 'Matt']], look.glass) : ''}${z.kind === 'door' && look.sashes === 1 ? pick('Anschlag', 'hinge', [['left', 'Links'], ['right', 'Rechts']], look.hinge) : ''}</div>`)]);
    }
    if (zoneColourOf(z)) out.push(['farbe', 'Aussehen', page('look', WandRoomPage.own ? '<div class="rp-own-box"></div>' : tones(F.coloursFor('window'), zoneColourOf(z), 'data-built-own="open"'))]);
    return out;
  };
  D.stairs = function () {
    const f = WandStairs.figures(), says = WandStairs.says(f), page = (id, html) => `<div class="dg" data-page="${id}">${html}</div>`;
    const cm = (k, word, more) => line(word, `data-built-f="stairs:${k}" aria-description="${more}"`, [f[k], ...WandStairs.range(k)], `data-dg-step="stairs:${k}|*"`, { count: k === 'steps' });
    const yes = (word, k) => turn(word, `data-built-set="stairs:${k}" data-v="${f[k] ? 'no' : 'yes'}"`, !!f[k]), noted = f.landing ? 'Das Podest ist vermerkt. Auf dem Plan ist es noch nicht zu sehen.' : '';
    return [['mass', 'Grösse', page('size', cm('left', 'Von links', 'Dort beginnt die Treppe') + cm('length', 'Länge', 'Am Boden gemessen') + cm('rise', 'Höhe', 'Vom Boden bis zur obersten Stufe. Die Stufen werden neu gezählt') + cm('steps', 'Stufen', 'So viele Stufen. Die Höhe bleibt')
      + say(`${says.step}.${state.wall.staircase.steps ? '' : ' Die Zahl der Stufen ist angenommen.'}${says.odd ? ` <b>${says.odd}</b>` : ''}`))],
    ['way', 'Richtung', page('model', group('Wohin steigt sie?', 'data-built-set="stairs:right"', [['yes', 'Nach rechts', _rpLine('<path d="M3 20h4.5v-4.5H12V11h4.5V6.5H21"/>', 24, 44)], ['no', 'Nach links', _rpLine('<path d="M21 20h-4.5v-4.5H12V11H7.5V6.5H3"/>', 24, 44)]], f.right ? 'yes' : 'no', { bare: true }) + say('So steigt die Treppe, wenn du vor der Wand stehst.'))],
    ['landing', 'Podest', page('size', yes('Podest', 'landing') + yes('Handlauf', 'handrail') + (f.handrail ? cm('handrailCm', 'Höhe Handlauf', 'Über den Stufen gemessen') : '')
      + say([noted, f.handrail ? `Über den Stufen gemessen. Üblich sind ${WandUnits.screenLength(WandStairs.HANDRAIL_CM)}.` : 'Mit einem Handlauf an dieser Wand hängen Bilder höher.'].filter(Boolean).join(' ')))],
    ['rule', 'Regel', page('rule', `<h3 id="rp-rule-name" tabindex="-1">Bilder über der Treppe</h3>${say('Faustregel, keine Norm')}${say(says.rules.join(' '))}${say(says.tip)}`)]];
  };
  D.rail = () => `<div class="dg" data-page="size">${line('Ab Decke', 'data-built-f="rail"', [WandRail.get(state).railYCm, 0, state.wall.height - 10], 'data-rp-step="rail:*"')}<p class="dg-say" data-rail-say>${_rpRailText()}</p></div>`;

  // ---- What a tap and a figure do --------------------------------
  const hook = a => (!a || a === body ? null : a.dataset.f ? `[data-f="${a.dataset.f}"]` : a.dataset.dgStep ? `[data-dg-step="${a.dataset.dgStep}"]` : a.dataset.dgSet ? `[data-dg-set="${a.dataset.dgSet}"][data-v="${a.dataset.v}"]` : a.dataset.colour ? `[data-colour="${a.dataset.colour}"]` : 'dgOwn' in a.dataset ? '[data-dg-own]' : a.dataset.dgTurn ? `[data-dg-turn="${a.dataset.dgTurn}"]` : null);
  let forced = false;                                           // a figure was taken: what stands in its field goes
  /** Written anew only where something else is so; a figure that is being typed stays. */
  function put(box, html) {
    const a = document.activeElement, in_ = box.contains(a), typing = in_ && a.matches('input[type="text"]') && a.value !== a.defaultValue;
    if (typing && !forced) return;
    if (box._html === html && box.firstElementChild) { for (const i of box.querySelectorAll('input[type="text"]:not(.wc input)')) if (i.value !== i.defaultValue) i.value = i.defaultValue; return; }
    const key = in_ ? hook(a) : null;
    box.innerHTML = box._html = html;
    const to = key && box.querySelector(key);
    if (to && !to.disabled) { to.focus({ preventScroll: true }); if (to.select) to.select(); }
    else if (to) to.closest('.dg-line')?.querySelector('.dg-pm:enabled')?.focus({ preventScroll: true });      // the end was reached: the other sign
  }
  function change(z, f, raw) {
    const was = { x: z.x, y: z.y, width: z.width, height: z.height, clearanceCm: z.clearanceCm };
    forced = true;
    try {
      const ok = updateZoneField(z.id, f, raw);
      if (ok) _commitZones(); else renderZoneInspector();
      D.draw();
      if (ok && WandRoomPage.live() && z.kind !== 'niche') WandRoomPage.said(z, was);
      return ok;
    } finally { forced = false; }
  }
  /** A figure was typed: taken a moment later, when Tab has moved on (zones-ui.js zoneFigureNow). */
  function typed(el) {
    const card = el.closest('[data-zone-card]'), f = el.dataset.f;
    if (!card || !f) return;
    const id = card.dataset.zoneCard, lost = f !== 'label' && el.value.trim() !== '' && WandUnits.sayUnread(el), z = WandZones.list(state).find(q => q.id === id);
    zoneFigureNow();
    if (!z) return;
    const raw = f === 'label' && z.kind === 'custom' && !el.value.trim() ? 'Frei halten' : el.value;      // emptied: the word of its tile, not the one of the full app
    _zoneLate = () => { if (lost) el.value = el.defaultValue; else change(z, f, raw); return !lost; };
    setTimeout(zoneFigureNow, 0);
  }
  /** What is typed in another field counts before anything else is done. False: it was no figure. */
  function before(box) {
    const a = document.activeElement;
    if (box.contains(a) && a.matches('input[data-f]') && a.value !== a.defaultValue) typed(a);
    return zoneFigureNow();
  }
  function tap(box, e) {
    const at = q => e.target.closest(q), step = at('[data-dg-step]'), set = at('[data-dg-set]'), flip = at('[data-dg-turn]');
    if (at('[data-dg-own]')) { if (before(box)) D.showOwn(true); return; }
    if (!(step || set || flip) || !before(box)) return;
    const z = D.zone();
    if (!z) return;
    if (step) {
      const [f, d] = step.dataset.dgStep.split('|'), count = isCount(f), to = stepped(range(z, f), Number(d), count);
      if (to !== undefined) change(z, f, count ? String(to) : `${to} cm`);      // in cm: by way of inches, 1 cm came back as 0.9999…
    } else if (flip) change(z, flip.dataset.dgTurn, flip.getAttribute('aria-checked') !== 'true');
    else if (set.getAttribute('aria-pressed') !== 'true') change(z, set.dataset.dgSet, set.dataset.v);
  }
  function bind(box) {
    box.addEventListener('click', e => { if (D.on()) tap(box, e); });
    if (box.id !== 'inspector-empty-zone') box.addEventListener('change', e => typed(e.target));      // that one is heard in zones-ui.js
    box.addEventListener('mousedown', e => { if (D.on() && e.target.closest('.dg-pm')) e.preventDefault(); });      // the field keeps the focus and a phone its keyboard
    box.addEventListener('focusin', e => { if (D.on() && e.target.matches('.dg-in input')) e.target.select(); });      // a figure is typed over
    return box;
  }
  D.typed = typed;
  bind(byId('inspector-empty-zone'));

  // − and + in "Messen" and at what is built in: the figure goes the way of a typed one, so it is refused, kept and said as there.
  byId('room-page').addEventListener('click', e => {
    const b = e.target.closest('[data-dg-step]');
    if (!b || !_rpTake()) return;
    const [f, d] = b.dataset.dgStep.split('|'), stair = f.startsWith('stairs:') && f.slice(7), count = stair === 'steps', z = WandRoomPage.thing(), pane = byId('room-pane-ein');
    const r = stair ? [WandStairs.figures()[stair], ...WandStairs.range(stair)] : z && _rpPullRange(z, f), to = r && stepped(r, Number(d), count), el = pane.querySelector(`[data-built-f="${f}"]`);
    if (to === undefined || !el) return;
    el.value = count ? String(to) : WandUnits.formatInputValue(to);
    _rpNote(el); _rpTake();
  });

  // ---- "Finden" --------------------------------------------------
  const PLACE = { width: 'size', height: 'size', left: 'place', right: 'place', top: 'place', bottom: 'place', design: 'model', round: 'model', boards: 'model', inch: 'size', colour: 'look', clearance: 'moebel', depth: 'moebel', cables: 'moebel' };
  D.open = function (z, f) {
    const p = f.startsWith('param:') ? f.slice(6) : '', page = PLACE[f] || (f.startsWith('screw') || p.startsWith('screw') ? 'loch' : SIZES.includes(p) ? 'size' : 'model');
    if (page === 'moebel' || page === 'loch') { WandMenue.more('moebel', page === 'loch' ? 'Schrauben' : 'Möbel'); return `#mn-box :is([data-f="${f}"], [data-dg-set="${f}"][aria-pressed="true"])`; }
    D.own = false;
    WandFull.zoneTab(page);
    return `#inspector-empty-zone ${f === 'colour' ? '.dg-tone[aria-pressed="true"]' : `:is([data-f="${f}"], [data-dg-set="${f}"][aria-pressed="true"])`}`;
  };
  /** The same for something built in; null: room-page.js has it. */
  D.openBuilt = f => (['clearance', 'pictures', 'label', 'cables'].includes(f) && WandMenue.more('einbau') ? `#mn-box :is([data-f="${f}"], [data-dg-turn="${f}"], [data-dg-set="${f}"][aria-pressed="true"])` : null);

  // The window became a computer's or is none any more: the other card.
  matchMedia(B.PC).addEventListener('change', () => { D.own = false; byId('inspector-empty-zone')._html = null; if (getEditMode() === 'zones') renderZoneInspector(); if (WandRoomPage.live()) WandRoomPage.draw(); });
})();
