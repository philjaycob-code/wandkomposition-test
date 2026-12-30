window.WandDinge = window.WandDinge || { on: () => false };
(function () {
if (!window.WandHome || !WandHome.on()) return;
const D = WandDinge, B = WandBlatt, F = WandFurniture, body = document.body, byId = id => document.getElementById(id);
D.on = () => true;
const unit = () => (WandUnits.compact() && WandUnits.isImperial() ? '' : WandUnits.unitLabel());
const sign = d => _rpLine(d < 0 ? '<path d="M6 12h12"/>' : '<path d="M12 6v12M6 12h12"/>', 24, 22);
function line(word, attr, r, step, { count = false, more = '', mark = '', help = '', guess = false, kg = false } = {}) {
const [now] = r, dead = d => (kg ? (d > 0 ? now === r[2] : now == null) : stepped(r, d, count) === undefined);
const pm = d => `<button type="button" class="dg-pm" ${step.replace('*', d)}${dead(d) ? ' disabled' : ''} aria-label="${word}: ${d > 0 ? 'mehr' : 'weniger'}">${sign(d)}</button>`;
const field = kg ? `type="text" inputmode="decimal" autocomplete="off" placeholder="Offen" value="${now == null ? '' : now}"` : count ? `type="text" inputmode="numeric" autocomplete="off" value="${now == null ? '' : now}"` : now == null ? _rpFigure(0).replace(/ value="[^"]*"/, ' value=""') : _rpFigure(now);
return `<div class="dg-line"${guess ? ' data-assumed' : ''}>${mark && !B.pc() ? WandIcons.svg(mark, 20) : ''}<span class="dg-word" aria-hidden="true">${word}${help ? `<small>${help}</small>` : ''}</span><div class="dg-fig">${pm(-1)}<label class="dg-in"><span class="visually-hidden">${word}</span><input ${field} ${attr}${more}>${kg ? '<i>kg</i>' : !count && unit() ? `<i>${unit()}</i>` : ''}</label>${pm(1)}</div></div>`;
}
function stepped([now, lo, hi], d, count) {
if (now == null) return d > 0 ? Math.max(lo, 1) : undefined;
const to = Math.max(lo, Math.min(hi, count ? now + d : Math.round(WandFull.nextUnit(now, d) * 1e4) / 1e4));
return (to - now) * d > 0.005 ? to : undefined;
}
const group = (word, set, list, now, { bare = false, mark = '' } = {}) => `<div class="dg-group">${bare ? '' : `<h3 aria-hidden="true">${mark && !B.pc() ? WandIcons.svg(mark, 20) : ''}${word}</h3>`}<div class="dg-picks" role="group" aria-label="${word}" style="--n:${list.length}">${list.map(([v, t, long]) =>
`<button type="button" class="dg-pick" ${set} data-v="${escHtml(String(v))}" aria-pressed="${String(v) === String(now)}"${long && long !== t ? ` aria-label="${escHtml(long)}" title="${escHtml(long)}"` : ''}><span>${escHtml(String(t))}</span></button>`).join('')}</div></div>`;
const dot = (c, now, w) => `<button type="button" class="dg-tone" data-colour="${c.hex}"${w > 1 ? ` style="--w:${w}"` : ''} aria-pressed="${c.hex === now}"${c.long ? ` aria-label="${escHtml(c.long)}" title="${escHtml(c.long)}"` : ''}><i style="--c:${c.hex}"></i><span>${escHtml(c.label)}</span></button>`;
const also = (used, now) => (!used.length ? '' : `<div class="dg-group"><h3 aria-hidden="true">Schon im Plan</h3><div class="dg-tones" role="group" aria-label="Schon im Plan">${used.map((c, i) => dot(c, now, i === used.length - 1 ? 2 - (i % 2) : 1)).join('')}</div></div>`);
D.tones = (list, now, used = []) => `<div class="dg-group"><div class="dg-tones" role="group" aria-label="Farbe">${list.map((c, i) => dot(c, now, i === list.length - 1 ? 2 - (i % 2) : 1)).join('')}</div></div>${also(used, now)}`;
D.used = function (list, not) {
const out = [], take = (hex, label, long) => { hex = (hex || '').toLowerCase(); if (/^#[0-9a-f]{6}$/.test(hex) && out.length < 4 && ![...list, ...out].some(c => c.hex === hex)) out.push({ hex, label, long: `Farbe wie ${long || label}` }); };
const walls = [state, ...(window.WandWalls && WandWalls.list ? WandWalls.list(state) : []).filter(w => w.id !== state.activeWallId).map(w => WandRoom.stateOf(state, w.id))].filter(d => d && d.wall);
for (const d of walls) take(d.wall.color, 'Wand');
for (const d of walls) for (const z of WandZones.list(d)) if (z.id !== not) take(zoneColourOf(z), z.furniture ? F.MODELS[z.furniture.model].label : z.label.length < 15 ? z.label : WandZones.kindOf(z).label);
for (const d of walls) for (const f of d.frames || []) { take(f.mouldingHex, 'Rahmen'); take(f.matHex, 'Passepartout'); }
return out;
};
const tones = (list, now, own, used = []) => {
const mine = !!now && ![...list, ...used].some(c => c.hex === now), rest = 2 - (list.length % 2);
return `<div class="dg-group">${B.pc() ? '' : '<h3 aria-hidden="true">Farbe</h3>'}<div class="dg-tones" role="group" aria-label="Farbe">${list.map(c => dot(c, now, 1)).join('')}<button type="button" class="dg-tone" style="--w:${rest}" ${own} aria-pressed="${mine}"><i${mine ? ` style="--c:${now}"` : ''}></i><span>${rest > 1 ? 'Eigene Farbe' : 'Eigene'}</span></button></div></div>${also(used, now)}`;
};
const turn = (word, attr, on, mark = '') => `<button type="button" class="hf-row dg-turn" role="switch" aria-checked="${on}" ${attr}>${mark && !B.pc() ? WandIcons.svg(mark, 20) : ''}<span>${word}</span><i class="hf-switch" aria-hidden="true"></i></button>`;
const say = text => (text ? `<p class="dg-say">${text}</p>` : '');
D.zone = () => (WandRoomPage.live() ? WandRoomPage.thing() : getEditMode() === 'zones' ? WandZones.list(state).find(z => z.id === state.ui.selectedZoneId) : null) || null;
const isCount = f => f === 'boards' || (f.startsWith('param:') && !f.endsWith('Cm'));
function range(z, f) {
const P = (z.furniture && z.furniture.params) || {};
if (f === 'boards') return [P.boards || 1, 1, 6];
if (f.startsWith('screwAt:')) return [P.screwAt[Number(f.slice(8))], 0, z.width];
if (f.startsWith('param:')) return [P[f.slice(6)], ...F.limits(f.slice(6))];
if (f === 'depth' && z.kind === 'furniture' && !z.furniture) return [Wand3D.DEFAULTS.furnitureDepthCm, 1, 400];
return _rpPullRange(z, f);
}
const fig = (z, word, f, mark) => line(word, `data-f="${f}"`, range(z, f), `data-dg-step="${f}|*"`, { count: isCount(f), mark });
const ways = z => { const s = WandZones.sides(z, state.wall); return [['left', 'Von links'], ['right', 'Von rechts'], ['top', s.slope ? 'Bis zur Schräge' : 'Bis zur Decke'], ['bottom', 'Bis zum Boden']]; };
const SHORT = { leicht: 'Leicht', lounge: 'Lounge', glatt: 'Glatt', offen: 'Offen', griff: 'Leisten', knopf: 'Knöpfe', kasten: 'Rückwand', gerade: 'Gerade', versetzt: 'Versetzt' };
const PAGES = ['look', 'size', 'place', 'model'], SIZES = ['seats', 'seatHeightCm', 'headboardHeightCm'];
const params = (z, size) => ((z.furniture && F.OPTIONS[z.furniture.model]) || []).filter(([p]) => !p.startsWith('screw') && SIZES.includes(p) === size);
D.own = false;                                                // "Eigene Farbe" instead of the ready-made ones
D.tab = () => (PAGES.includes(body.dataset.homeZoneTab) ? body.dataset.homeZoneTab : 'size');
D.has = (z, page) => !!z && (page === 'look' ? !!z.furniture && F.palette(z.furniture.model).length > 0
: page === 'model' ? !!z.furniture && ((B.pc() && WandLedge.is(z)) || !!F.DESIGNS[z.furniture.model] || /tisch$/.test(z.furniture.model) || z.furniture.model === 'wandregal' || params(z, false).length > 0) : true);
const coloured = (z, model, own) => { const list = F.palette(model); return tones(list, zoneColourOf(z), own, D.used(list, z.id)); };
const CARD = {
look: z => (D.own ? '<div class="dg-own"></div>' : coloured(z, z.furniture.model, 'data-dg-own')),
size: z => {
const tv = !!z.furniture && z.furniture.model === 'tv';
return fig(z, 'Breite', 'width') + fig(z, 'Höhe', 'height') + (B.pc() && z.kind === 'furniture' ? fig(z, 'Tiefe', 'depth') : '') + params(z, true).map(([p, word]) => fig(z, word, `param:${p}`)).join('')
+ (!tv ? '' : group('Bildschirm in Zoll', 'data-dg-set="inch"', F.TV_INCHES.map(i => [i, i, `${i} Zoll`]), F.tvInch(z) || ''));
},
place: z => ways(z).map(([f, word]) => fig(z, word, f)).join('') + (B.pc() ? fig(z, 'Luft bis zum Bild', 'clearance') + (WandZones.kindOf(z).cables ? lanes(z) : '') : '') + (WandLedge.is(z) ? say(_ledgeText(z)) : ''),
model: z => {
const m = z.furniture.model, P = z.furniture.params, styles = F.DESIGNS[m];
return (styles ? group('Modell', 'data-dg-set="design"', styles.map(([id, long]) => [id, SHORT[id] || long, long]), P.design || styles[0][0], { bare: true }) : '')
+ (/tisch$/.test(m) ? group('Platte', 'data-dg-set="round"', [['', 'Eckig'], ['1', 'Rund']], P.round ? '1' : '') : '')
+ (m === 'wandregal' ? group('Bretter', 'data-dg-set="boards"', [1, 2, 3, 4, 5, 6].map(i => [i, i]), P.boards || 1) : '')
+ params(z, false).map(([p, word]) => fig(z, word, `param:${p}`)).join('') + (B.pc() && WandLedge.is(z) ? MORE.loch(z) : '');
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
if (!on && [...byId('inspector-empty-zone').querySelectorAll('.wc')].some(m => m._colour.back())) return;      // in the middle of a pull it goes back first, and the module stays (as in room-page.js)
D.own = on;
renderZoneInspector(); B.sync();
(on ? byId('inspector-empty-zone').querySelector('.wc-field') : byId('inspector-empty-zone').querySelector('[data-dg-own]'))?.focus({ preventScroll: true });
};
const lanes = (z, set = 'data-dg-set="cables"') => {
const flue = WandZones.isFlue(z), now = flue && z.cables !== 'none' ? 'vertical' : z.cables || 'vertical';      // "both", said about a lamp before, means one flue
return group(flue ? 'Kaminzug in der Wand' : 'Leitung in der Wand', set, (flue ? [['vertical', 'Bis zur Decke'], ['none', 'Keiner hier']] : [['vertical', 'Senkrecht'], ['both', 'Auch quer'], ['none', 'Keine hier']]), now, { mark: flue ? 'fireplace' : 'outlet' })
+ say(flue ? 'Vermutung, kein Messwert: vor dem Bohren klären, wo er verläuft, am besten mit einer Fachperson.' : 'Vermutung, kein Messwert: vor dem Bohren mit einem Ortungsgerät prüfen.');
};
const MORE = {
moebel: z => fig(z, 'Luft bis zum Bild', 'clearance', 'spacing') + (z.kind === 'furniture' ? fig(z, 'Tiefe', 'depth', 'leinwand') : '') + (WandZones.kindOf(z).cables ? lanes(z) : ''),
loch: z => {
const P = z.furniture.params, n = P.screws;
return fig(z, 'Schrauben', 'param:screws', 'womit') + (n ? group(n > 1 ? 'Lage der Löcher' : 'Lage des Lochs', 'data-dg-set="screwMode"', [['', n > 1 ? 'Gleichmässig' : 'In der Mitte'], ['own', 'Einzeln']], P.screwAt ? 'own' : '') : '')
+ (!n || (!P.screwAt && n > 1) ? fig(z, 'Loch ab Ende', 'param:screwEndCm') : '') + fig(z, 'Loch von oben', 'param:screwDownCm') + (P.screwAt || []).map((v, i) => fig(z, `Loch ${i + 1} von links`, `screwAt:${i}`)).join('') + say(_ledgeText(z));
},
einbau: z => (z.kind === 'niche' ? turn('Bilder darin', 'data-dg-turn="pictures"', !!z.niche.pictures, 'photo') : fig(z, 'Luft bis zum Bild', 'clearance', 'spacing'))
+ `<div class="dg-line">${WandIcons.svg('edit', 20)}<span class="dg-word" aria-hidden="true">Name</span><input type="text" class="dg-name" data-f="label" aria-label="Name" maxlength="60" autocomplete="off" value="${escHtml(z.label)}"></div>`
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
const bare = z => turn('Bilder darin', 'data-dg-turn="pictures"', !!z.niche.pictures);
const room = (z, word, f) => line(word, `data-built-f="${f}"`, _rpPullRange(z, f), `data-dg-step="${f}|*"`);
D.built = function (z) {
const stands = z.kind === 'door' && !WandStairs.on() && Math.abs(WandZones.sides(z, state.wall).bottom) <= 0.05, look = F.openingOf(z);      // a door on the floor has no height above it
const page = (id, html) => `<div class="dg" data-page="${id}">${html}</div>`, out = [
['mass', 'Grösse', page('size', room(z, 'Breite', 'width') + room(z, 'Höhe', 'height') + (z.kind === 'niche' || z.furniture ? room(z, 'Tiefe', 'depth') : ''))],
['lage', 'Lage', page('place', ways(z).filter(([f]) => (z.kind !== 'door' || f !== 'top') && (!stands || f !== 'bottom')).map(([f, word]) => room(z, word, f)).join('') + (!B.pc() ? '' : z.kind === 'niche' ? bare(z) : room(z, 'Luft bis zum Bild', 'clearance')))]];
if (B.pc() && WandZones.kindOf(z).cables) out.push(['lane', WandZones.isFlue(z) ? 'Kaminzug' : 'Leitung', page('model', lanes(z, 'data-built-set="cables"'))]);
if (B.pc() && WandZones.isArea(z)) out.push(['name', 'Name', page('name', `<div class="dg-line"><span class="dg-word" aria-hidden="true">Name</span><input type="text" class="dg-name" data-built-f="label" aria-label="Name" maxlength="60" autocomplete="off" value="${escHtml(z.label)}"></div>${say('So nennt die App diese Fläche, zum Beispiel in Meldungen.')}`)]);
if (look) {
const o = F.OPENINGS[z.kind], [min, max] = F.sashRange(z.kind, look.design), words = _RP_FORMS[z.kind], pick = (word, k, list, now, more) => group(word, `data-built-set="look:${k}"`, list, now, more);
out.push(['form', 'Form', page('model', pick('Modell', 'design', o.designs.map(([id, long]) => [id, (words[id] || [long])[0], long]), look.design, { bare: true })
+ `<div class="dg-pair">${pick('Flügel', 'sashes', Array.from({ length: max - min + 1 }, (_, i) => [min + i, min + i]), look.sashes)}${F.hasGlass(z.kind, look.design) ? pick('Glas', 'glass', [['klar', 'Klar'], ['matt', 'Matt']], look.glass) : ''}${z.kind === 'door' && look.sashes === 1 ? pick('Scharnier', 'hinge', [['left', 'Links'], ['right', 'Rechts']], look.hinge) : ''}</div>`)]);
}
if (zoneColourOf(z)) out.push(['farbe', 'Aussehen', page('look', WandRoomPage.own ? '<div class="rp-own-box"></div>' : coloured(z, z.furniture ? z.furniture.model : 'window', 'data-built-own="open"'))]);
return out;
};
D.stairs = function () {
const f = WandStairs.figures(), says = WandStairs.says(f), page = (id, html) => `<div class="dg" data-page="${id}">${html}</div>`, count = k => k === 'steps' || k === 'landingStep', open = k => f.guessed.includes(k === 'out' ? 'left' : k);
const cm = (k, word, help, more = help) => line(word, `data-built-f="stairs:${k}" aria-description="${open(k) ? `Angenommen. ${more}` : more}"`, [f[k], ...WandStairs.range(k)], `data-dg-step="stairs:${k}|*"`, { count: count(k), help, guess: open(k) });
const yes = (word, k) => turn(word, `data-built-set="stairs:${k}" data-v="${f[k] ? 'no' : 'yes'}"`, !!f[k]), what = (word, k, list, now) => group(word, `data-built-set="stairs:${k}"`, list, now);
const guess = (...keys) => (keys.some(k => f.guessed.includes(k)) ? `${say('Gestrichelt ist angenommen. Miss nach.')}<button type="button" class="dg-pick dg-ok" data-built-set="stairs:confirm" data-v="${keys.join()}" aria-label="Stimmt, so wie es hier steht"><span>Stimmt</span></button>` : '');
const wrong = says.advice || says.odd, off = f.left < 0, known = f.landingStep != null && f.landingCm != null, noRoom = f.landing && known && !WandStairs.geo(state.wall).landing;
return [['mass', 'Grösse', page('size', cm('length', 'Ganze Länge', 'Waagrecht', 'Waagrecht gemessen, auch der Teil neben der Wand') + cm('rise', 'Höhe', 'Boden zu Boden', 'Vom unteren bis zum oberen Boden') + cm('steps', 'Stufen', 'Auch die oberste', 'Jeder Schritt nach oben, der letzte zählt mit')
+ say(`${says.step}.${wrong ? ` <b>${wrong}</b>` : ''}${says.seen ? ` ${says.seen}` : ''}`) + guess('length', 'rise', 'steps'))],
['way', 'Lage', page('place', what('Sie steigt', 'right', [['yes', 'Nach rechts'], ['no', 'Nach links']], f.right ? 'yes' : 'no') + what('Ihr linkes Ende', 'beside', [['no', 'An der Wand'], ['yes', 'Links daneben']], off ? 'yes' : 'no')
+ (off ? cm('out', 'Neben der Wand', 'Zum linken Ende', 'So weit geht die Treppe links neben der Wand weiter') : cm('left', 'Von links', 'Zum linken Ende', 'Von der linken Wandkante bis zum linken Ende der Treppe')) + say(says.seen) + guess('left'))],
['landing', 'Podest', page('size', yes('Podest', 'landing') + (f.landing ? cm('landingStep', 'Stufe Nr.', 'Von unten', 'Die wievielte Stufe das Podest ist, von unten gezählt') + cm('landingCm', 'Länge Podest', 'Waagrecht') : '')
+ say(!f.landing ? 'Ein ebenes Stück mitten in der Treppe.' : !known || noRoom ? `<b>${says.advice}</b>` : 'Das Podest zählt als eine Stufe.') + guess(...(f.landing ? ['landingStep', 'landingCm'] : [])))],
['rule', 'Handlauf', page('rule', yes('Handlauf an dieser Wand', 'handrail') + (f.handrail ? cm('handrailCm', 'Höhe Handlauf', 'Ab Vorderkante', 'Ab der Vorderkante der Stufe gemessen') + guess('handrailCm') : '')
+ `<h3 id="rp-rule-name" tabindex="-1">Bilder über der Treppe</h3>${say(`${says.rules.join(' ')} Faustregel, keine Norm.`)}${say(says.tip)}`)]];
};
D.rail = () => {
const h = WandRail.get(state), sure = WandRail.sure(state), says = WandRail.says(state), load = (k, word, help, long) => line(word, `data-built-f="${k}" aria-description="${long}"`, [h[k], 0, WandRail.MAX_KG], `data-rp-step="${k}:*"`, { kg: true, help });
return `<div class="dg" data-page="size">${line('Ab Decke', 'data-built-f="rail"', [h.railYCm, 0, state.wall.height - 10], 'data-rp-step="rail:*"', { guess: !sure })}`
+ load('cordMaxKg', 'Seil trägt', 'Mit Haken', 'In Kilogramm, was ein Seil mit seinem Haken trägt') + load('railMaxKgPerM', 'Schiene trägt', 'Pro Meter', 'In Kilogramm pro Meter Schiene') + `<p class="dg-say" data-rail-load>${says.alert ? `<b>${escHtml(says.text)}</b>` : says.text}</p>`
+ (sure ? '' : `${say('Gestrichelt ist die Höhe nur angenommen. Miss nach.')}<button type="button" class="dg-pick dg-ok" data-built-set="rail:confirm" data-v="yes" aria-label="Die Höhe stimmt, so wie sie hier steht"><span>Höhe stimmt</span></button>`) + `<p class="dg-say" data-rail-say>${_rpRailText()}</p></div>`;
};
const hook = a => (!a || a === body ? null : a.dataset.f ? `[data-f="${a.dataset.f}"]` : a.dataset.dgStep ? `[data-dg-step="${a.dataset.dgStep}"]` : a.dataset.dgSet ? `[data-dg-set="${a.dataset.dgSet}"][data-v="${a.dataset.v}"]` : a.dataset.colour ? `[data-colour="${a.dataset.colour}"]` : 'dgOwn' in a.dataset ? '[data-dg-own]' : a.dataset.dgTurn ? `[data-dg-turn="${a.dataset.dgTurn}"]` : null);
let forced = false;                                           // a figure was taken: what stands in its field goes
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
const both = window.WandDoors ? WandDoors.change(z.id, f, raw) : null, ok = both === null ? updateZoneField(z.id, f, raw) : both;      // a door between two rooms: saved and drawn on both sides
if (ok && both === null) _commitZones(); else renderZoneInspector();
D.draw();
if (ok && WandRoomPage.live() && z.kind !== 'niche') WandRoomPage.said(z, was);
return ok;
} finally { forced = false; }
}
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
byId('room-page').addEventListener('click', e => {
const b = e.target.closest('[data-dg-step]'), flip = e.target.closest('[data-dg-turn]');
if (flip && _rpTake() && D.zone()) { change(D.zone(), flip.dataset.dgTurn, flip.getAttribute('aria-checked') !== 'true'); WandRoomPage.draw(); return; }
if (!b || !_rpTake()) return;
const [f, d] = b.dataset.dgStep.split('|'), stair = f.startsWith('stairs:') && f.slice(7), count = stair === 'steps' || stair === 'landingStep', z = WandRoomPage.thing(), pane = byId('room-pane-ein');
const r = stair ? [WandStairs.figures()[stair], ...WandStairs.range(stair)] : z && _rpPullRange(z, f), to = r && stepped(r, Number(d), count), el = pane.querySelector(`[data-built-f="${f}"]`);
if (to === undefined || !el) return;
el.value = count ? String(to) : WandUnits.formatInputValue(to);
_rpNote(el); _rpTake();
});
const PLACE = { width: 'size', height: 'size', left: 'place', right: 'place', top: 'place', bottom: 'place', design: 'model', round: 'model', boards: 'model', inch: 'size', colour: 'look', clearance: 'moebel', depth: 'moebel', cables: 'moebel' };
D.open = function (z, f) {
const p = f.startsWith('param:') ? f.slice(6) : '', screw = f.startsWith('screw') || p.startsWith('screw');
const page = B.pc() && screw ? 'model' : B.pc() && PLACE[f] === 'moebel' ? (f === 'depth' ? 'size' : 'place') : PLACE[f] || (screw ? 'loch' : SIZES.includes(p) ? 'size' : 'model');
if (page === 'moebel' || page === 'loch') { WandMenue.more('moebel', page === 'loch' ? 'Schrauben' : 'Möbel'); return `#mn-box :is([data-f="${f}"], [data-dg-set="${f}"][aria-pressed="true"])`; }
D.own = false;
WandFull.zoneTab(page);
return `#inspector-empty-zone ${f === 'colour' ? '.dg-tone[aria-pressed="true"]' : `:is([data-f="${f}"], [data-dg-set="${f}"][aria-pressed="true"])`}`;
};
D.openBuilt = f => (!B.pc() && ['clearance', 'pictures', 'label', 'cables'].includes(f) && WandMenue.more('einbau') ? `#mn-box :is([data-f="${f}"], [data-dg-turn="${f}"], [data-dg-set="${f}"][aria-pressed="true"])` : null);
matchMedia(B.PC).addEventListener('change', () => { D.own = false; byId('inspector-empty-zone')._html = null; if (getEditMode() === 'zones') renderZoneInspector(); if (WandRoomPage.live()) WandRoomPage.draw(); });
})();
