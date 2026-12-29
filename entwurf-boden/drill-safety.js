// ============================================================
// WANDKOMPOSITION — Safety check before drilling, per country
// ============================================================
// Where do cables usually run? Countries answer differently, and no rule
// says where they really are. So this file never says "safe": it lists
// holes that lie in a usual cable zone and what to do before drilling.
//
// Every country entry names its source and the day it was read
// (docs/ZONES.md). No source found = said so, and the German zones are used
// as a precaution. Strictly without guarantee: WandSafety.NOTICE.
//
// The country is projectSettings.country; without one, the region of the
// browser's language, else Switzerland. Nothing is sent anywhere.
// ============================================================

window.WandSafety = window.WandSafety || {};

WandSafety.NOTICE = 'Ohne Gewähr. Die Zonen sind Richtwerte aus den genannten Quellen. In Altbauten und nach Umbauten verlaufen Leitungen oft anders. Im Zweifel eine Fachperson fragen.';

// Zones in cm. top / bottom: strip below the ceiling / above the floor;
// corner, door, window: strip beside it; level: cables also leave outlets
// and switches sideways.
const _WS_DIN = { top: [15, 45], bottom: [15, 45], corner: [10, 30], door: [10, 30], window: [10, 30] };
const _WS_BAUNETZ = { name: 'Baunetz Wissen: Installationszonen nach DIN 18015-3', url: 'https://www.baunetzwissen.de/elektro/fachwissen/leitungen-verteiler/leitungsverlegung-und-installationszonen-153012' };

// Widths in the unit of the project; in inches the usual whole ones ("6 bis 18 Zoll"): the rules are no more exact.
const _wsLen = (a, b) => { const v = q => (WandUnits.isImperial() ? Math.round(q / 2.54) : q); return `${b == null ? v(a) : `${v(a)} bis ${v(b)}`} ${WandUnits.isImperial() ? 'Zoll' : 'cm'}`; };
// One distance, to the eighth of an inch.
const _wsAt = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm).replace(/″/g, ' Zoll') : `${cm} cm`);

WandSafety.COUNTRIES = {
  ch: { label: 'Schweiz', zones: _WS_DIN, level: true, found: false,
    get facts() { return ['Eine frei zugängliche Schweizer Regel mit Zonenmassen haben wir nicht gefunden.', 'Zur Vorsicht rechnen wir mit den deutschen Zonen und zusätzlich waagrecht neben Dosen und Schaltern.', 'Kabel werden häufig waagrecht oder senkrecht zu Steckdosen und Schaltern geführt.']; },
    sources: [{ name: 'schwyzticker.ch: Sicher bohren (2026)', url: 'https://schwyzticker.ch/2026/07/17/sicher-bohren-so-finden-sie-leitungen-in-der-wand-und-vermeiden-teure-schaeden/' }, _WS_BAUNETZ] },
  de: { label: 'Deutschland', zones: _WS_DIN, found: true,
    get facts() { return [`Waagrecht: ${_wsLen(15, 45)} unter der Decke und über dem Boden.`, `Senkrecht: ${_wsLen(10, 30)} neben Türen, Fenstern und Ecken.`, `In Küchen zusätzlich ${_wsLen(100, 130)} über dem Boden (hier nicht geprüft).`]; },
    sources: [_WS_BAUNETZ] },
  at: { label: 'Österreich', zones: { ..._WS_DIN, window: [30, 50] }, found: true,
    get facts() { return [`Waagrecht: ${_wsLen(15, 45)} unter der Decke und über dem Boden.`, `Senkrecht: ${_wsLen(10, 30)} neben Türen und Ecken, ${_wsLen(30, 50)} neben Fenstern.`, `In Küchen zusätzlich ${_wsLen(90, 120)} über dem Boden (hier nicht geprüft). Die Zonen sind eine Empfehlung (OVE E 8015).`]; },
    sources: [{ name: 'goconnecta.at: Vor dem Bohren Leitungen finden', url: 'https://goconnecta.at/ratgeber/vor-dem-bohren-leitungen-finden' }] },
  fr: { label: 'Frankreich', zones: { corner: [0, 50] }, level: true, found: true,
    get facts() { return ['Kabel laufen senkrecht oder waagrecht, nie schräg.', `Besonders zu meiden: über und unter Dosen und Schaltern und die ${_wsLen(50)} neben einer Ecke.`]; },
    sources: [{ name: 'jechange.fr: Percer un mur sans toucher un câble (2026)', url: 'https://www.jechange.fr/energie/electricite/news/percer-mur-sans-toucher-cable-detecteur-regles-norme-prises' }, { name: 'IZI by EDF: installation encastrée', url: 'https://izi-by-edf.fr/blog/regles-installation-electrique-encastree' }] },
  gb: { label: 'Grossbritannien', zones: { top: [0, 15], corner: [0, 15] }, level: true, found: true,
    get facts() { return [`„Safe zones“ für Kabel: ${_wsLen(15)} unter der Wandoberkante und ${_wsLen(15)} neben Ecken.`, 'Dazu senkrecht und waagrecht von jeder Dose und jedem Schalter, bei dünnen Wänden auch von der anderen Seite.']; },
    sources: [{ name: 'DIYWiki: Safe zones for electric cables', url: 'https://wiki.diyfaq.org.uk/index.php/Safe_zones_for_electric_cables' }, { name: 'HSE: Work near electricity', url: 'https://hse.gov.uk/electricity/nearelectric.htm' }] },
  other: { label: 'Anderes Land', zones: _WS_DIN, level: true, found: false,
    get facts() { return ['Für dieses Land haben wir keine Regel geprüft.', 'Zur Vorsicht rechnen wir mit den deutschen Zonen und zusätzlich waagrecht neben Dosen und Schaltern.']; },
    sources: [_WS_BAUNETZ] },
};
WandSafety.READ_ON = '19.12.2026';

WandSafety.CHECKLIST = [
  'Wand von beiden Seiten ansehen: Dosen, Schalter, Lampen, Wasser, Heizung.',
  'Mit dem Ortungsgerät langsam senkrecht und waagrecht über jede Bohrstelle fahren. Der Strom ist dabei an, sonst fehlen Kabel in der Anzeige.',
  'Meldet das Gerät etwas oder ist es unklar: Bohrstelle verschieben.',
  'Vor dem Bohren die Sicherung des Zimmers ausschalten und prüfen, ob wirklich kein Strom da ist.',
  'Älteres Haus: Putz oder Kleber können Asbest enthalten. Im Zweifel zuerst prüfen lassen.',
  'Leitung getroffen: nichts anfassen, Strom abschalten, Fachperson rufen.',
];

WandSafety.country = function (s) {
  const set = s && s.projectSettings && s.projectSettings.country;
  if (WandSafety.COUNTRIES[set]) return set;
  const region = (/-([a-z]{2})\b/i.exec(navigator.language || '') || [])[1];
  const id = region ? region.toLowerCase() : '';
  return id === 'other' ? 'ch' : WandSafety.COUNTRIES[id] ? id : 'ch';
};

/**
 * Usual cable zones of a country on this wall: rectangles (cm) with the reason, as a sentence (`why`) and as data:
 * reason 'cable' (with zoneId of the outlet, dir) | 'door' | 'window' (zoneId) | 'ceiling' | 'floor' | 'corner',
 * and 'flue' (zoneId of the fireplace): no cable zone, it stands beside all the others and is said on its own.
 */
/** @param {object} [ends] { left, right }: is there a known corner? (walls joined at corners, room.js). Without it both edges count, as always. */
WandSafety.lanes = function (zones, wall, country, ends) {
  const c = WandSafety.COUNTRIES[country] || WandSafety.COUNTRIES.ch, q = c.zones, W = wall.width, H = wall.height, out = [];
  const add = (is, why, x, y, width, height) => { const r = WandZones.clipToWall({ x, y, width, height }, wall); if (r) out.push({ ...is, why, ...r }); };
  const cm = ([a, b]) => (a ? _wsLen(a, b) : `bis ${_wsLen(b)}`);
  if (q.top) add({ reason: 'ceiling' }, `${cm(q.top)} unter der Decke`, 0, q.top[0], W, q.top[1] - q.top[0]);
  if (q.bottom) add({ reason: 'floor' }, `${cm(q.bottom)} über dem Boden`, 0, H - q.bottom[1], W, q.bottom[1] - q.bottom[0]);
  if (q.corner) for (const [x, known] of [[q.corner[0], !ends || ends.left], [W - q.corner[1], !ends || ends.right]]) add({ reason: 'corner' }, `${cm(q.corner)} neben der Ecke${known ? '' : ', falls hier eine Ecke ist'}`, x, 0, q.corner[1] - q.corner[0], H);
  for (const z of zones || []) {
    const flue = WandZones.flueLane(z, wall);
    if (flue) add({ reason: 'flue', zoneId: z.id }, `Kaminzug über „${z.label}“`, flue.x, flue.y, flue.width, flue.height);
    const side = z.kind === 'door' ? q.door : z.kind === 'window' ? q.window : null;
    if (side) for (const x of [z.x - side[1], z.x + z.width + side[0]]) add({ reason: z.kind, zoneId: z.id }, `${cm(side)} neben „${z.label}“`, x, 0, side[1] - side[0], H);
    if (!WandZones.kindOf(z).cables || z.cables === 'none') continue;
    for (const l of WandZones.cableLanes({ ...z, cables: c.level ? 'both' : z.cables }, wall)) add({ reason: 'cable', zoneId: z.id, dir: l.dir }, `${l.dir} bei „${z.label}“`, l.x, l.y, l.width, l.height);
  }
  return out;
};

/** The cable zone a point lies in (the narrowest reason first: outlets before strips), or null. Never a flue: WandZones.nearFlue. */
WandSafety.near = function (zones, wall, country, x, y, tol = WandZones.HOLE_TOL_CM, ends) {
  const hits = WandSafety.lanes(zones, wall, country, ends).filter(l => l.reason !== 'flue' && x > l.x + tol && x < l.x + l.width - tol && y > l.y + tol && y < l.y + l.height - tol);
  return hits.find(l => l.why.includes(' bei ')) || hits[0] || null;
};

/**
 * What a hole on this wall is checked against: zones, and for walls joined at corners (room.js) which edges are
 * real corners, cables coming round them and holes too near to them. Once per wall, then `atHole` per hole.
 */
WandSafety.ground = function (s) {
  s = WandMounting.asMeasured(s);                                   // its ends are where somebody measured them
  const country = WandSafety.country(s), id = window.WandRoom ? WandRoom.idOf(s) : null, row = id && WandRoom.row(WandRoom.root(s), id);
  const around = row ? WandRoom.neighbours(WandRoom.root(s), id) : null;
  const plan = s.wall.plannedWidth != null && Object.hasOwn(s, 'planned') ? s.planned : null, ends = around ? { left: !!around.left, right: !!around.right } : undefined;
  return { country, wall: s.wall, planLanes: plan && WandSafety.lanes(WandZones.list(plan), plan.wall, country, ends), frames: s.frames, guess: f => WandZones.guessed(f, s), zones: WandZones.list(s), ends,
    round: row ? WandRoom.neighbourLanes(s, id, !!WandSafety.COUNTRIES[country].level) : [], tight: row ? WandRoom.cornerFindings(s, id).drill : [] };
};

/**
 * Everything known against ONE hole (cm from the left, cm from the top). `measured`: so only on the wall as it was measured, WandSafety.said names it. `owner`: id of its picture or ledge.
 * @returns {{level:'danger'|'warn', reason, zoneId, text, …}[]} the dangers first. reason: 'blocked' (zoneId: the outlet or
 *   "Nicht bohren" it is too near to, or the lamp, radiator … it lies in; zone) | 'slope' (above the ceiling, sloped or flat: there is no wall) | those of `lanes` (dir; wallId when it comes round the corner from another
 *   wall; text about the flue when 'flue') | 'near-corner' (corner: true, wallId, dist, limit). zoneId is null where no zone is the reason.
 */
WandSafety.atHole = function (g, x, y, owner) {
  const box = q => ({ x: q.x, y: q.y, width: q.width, height: q.height }), pic = (g.frames || []).find(f => f.id === owner), ledge = !pic && (g.zones || []).find(z => z.id === owner);
  const spot = [{ ...(pic ? { ...box(pic), guess: !!g.guess && g.guess(pic) } : ledge ? { ...box(ledge), width: 0, height: 0, ledge: box(ledge) } : { x, y, width: 0, height: 0 }), id: owner, name: '', drillPoints: [{ x, y }] }];      // in a niche it matters where the picture hangs, or its ledge
  const out = WandZones.findIssues({ zones: g.zones, frames: spot, holes: true }).drillHits.map(h => {
    const zone = g.zones.find(z => z.id === h.zoneId);
    return { level: 'danger', reason: 'blocked', zoneId: h.zoneId, zone, ...(h.measured ? { measured: h.measured } : {}), text: `Das Loch liegt ${WandZones.holeAt(h.at, zone.label)}.` };
  });
  if (window.WandShape && WandShape.ceilingY(g.wall, x) - y > 0.05) out.unshift({ level: 'danger', reason: 'slope', zoneId: null, text: `Das Loch liegt über der ${WandShape.ceilingY(g.wall, x) > 0.05 ? 'Schräge' : 'Decke'}. Dort ist keine Wand.` });
  // Every cable this hole may meet, one line per outlet or lamp, not again where it is already the danger. Without one: the narrowest strip of the country.
  const said = new Set(out.map(h => h.zoneId)), once = k => !said.has(k) && said.add(k);
  const tol = WandZones.HOLE_TOL_CM, on = l => x > l.x + tol && x < l.x + l.width - tol && y > l.y + tol && y < l.y + l.height - tol, inside = [...WandSafety.lanes(g.zones, g.wall, g.country, g.ends), ...g.round].filter(on);
  const inPlan = (g.planLanes || []).filter(on), why = l => (!g.planLanes || l.wallId || inPlan.some(q => q.why === l.why && q.zoneId === l.zoneId) ? {} : { measured: g.wall.width });
  const cables = inside.filter(l => l.reason === 'cable' && once(l.wallId ? `${l.wallId} ${l.zoneId}` : l.zoneId));
  for (const l of cables.length ? cables : inside.filter(q => q.reason !== 'cable' && q.reason !== 'flue').slice(0, 1)) out.push({ level: 'warn', reason: l.reason, zoneId: l.zoneId || null, dir: l.dir || null, wallId: l.wallId || null, ...why(l), text: `Übliche Leitungszone: ${l.why}.` });
  // A flue is something else than a cable: said beside whatever the cables say.
  for (const l of inside) if (l.reason === 'flue' && !said.has(l.zoneId)) out.push({ level: 'warn', reason: 'flue', zoneId: l.zoneId, ...why(l), text: WandZones.flueText(g.zones.find(z => z.id === l.zoneId).label) });
  // The distance to a corner is the same at every height: a hook may put the hole above the hanger.
  const t = g.tight.find(q => q.mine.id === owner && Math.abs(q.x - x) < 0.01);
  if (t) out.push({ level: 'warn', reason: 'near-corner', zoneId: null, wallId: t.wallId, dist: t.dist, limit: t.limit, corner: true, ...(t.side === 'right' && g.planLanes && g.wall.plannedWidth !== g.wall.width ? { measured: g.wall.width, ...(g.wall.plannedWidth - x < t.limit - 0.05 ? { also: true } : {}) } : {}),
    text: `Das Loch liegt ${_wsAt(t.dist)} neben der Ecke zu Wand ${t.letter}. Unter ${_wsAt(t.limit)} ${t.inside ? 'passt die Bohrmaschine oft nicht gerade an die Wand' : 'kann die Kante ausbrechen'} (Richtwert).` });
  return out;
};

/**
 * Check the holes of the given frames and of the picture ledges. Every sentence once per picture: each outlet, lamp,
 * area or strip one of its holes meets, and one about a corner; the holes one by one: `atHole`. With a gallery rail
 * the pictures have no holes, only the ledges.
 * @returns {{country, findings:[{level:'danger'|'warn', frameId, name, text, zoneId, wallId}], holes:number, hit:number}}
 *   hit: how many of the holes have a finding
 */
WandSafety.check = function (s, frames, ledges = true) {
  const out = { country: WandSafety.country(s), findings: [], holes: 0, hit: 0 };
  const g = WandSafety.ground(s), list = WandZones.framesForCheck(frames || s.frames, s), corners = [];
  // With them the entered screw holes of the picture ledges: all, none (false) or those with the given ids.
  if (ledges && window.WandLedge) list.push(...WandLedge.asFrames(s, Array.isArray(ledges) ? z => ledges.includes(z.id) : null));
  for (const f of list) {
    out.holes += f.drillPoints.length;
    const each = f.drillPoints.map(p => WandSafety.atHole(g, p.x, p.y, f.id)), all = each.flat(), corner = all.find(h => h.corner), said = new Set();
    const say = h => ({ level: h.level, frameId: f.id, name: f.name, ...(h.corner ? { corner: true } : {}), ...(h.reason === 'flue' ? { flue: true } : {}), ...(h.reason === 'slope' ? { slope: true } : {}), text: h.text, zoneId: h.zoneId, wallId: h.wallId || null, ...(h.measured ? { measured: h.measured, ...(h.also ? { also: true } : {}) } : {}) });
    out.hit += each.filter(q => q.length).length;
    for (const h of [...all].sort((a, b) => !!a.measured - !!b.measured)) if (!h.corner && !said.has(h.text)) { said.add(h.text); out.findings.push(say(h)); }
    if (corner) corners.push(say(corner));
  }
  out.findings.push(...corners);
  out.findings.sort((a, b) => (a.level === 'danger' ? 0 : 1) - (b.level === 'danger' ? 0 : 1));
  return out;
};

/** Findings as sentences on a screen, each once. What is so only because of the measured width says it: on paper the line about it stands on every sheet. When all of them are, it is said once, after them. */
WandSafety.said = function (findings) {
  const list = findings.filter((h, i) => findings.findIndex(q => q.text === h.text && !!q.measured === !!h.measured) === i), one = list.length > 1 && list.every(h => h.measured);
  return one ? [...list.map(h => h.text), WandShape.widthWhy(WandChecks.byWidth(list)).trim()] : list.map(h => h.text + WandShape.widthWhy(h));
};

/**
 * The findings of `check` for a page with room for `max` lines: first every picture once and every corner, then what else
 * is known about a picture. A corner goes before a lane: the drill table marks a lane, but not a corner.
 * @returns {{shown:object[], more:number, corners:number}} shown in the order of `check`; more: left out, corners: how many of them are about a corner
 */
WandSafety.forPaper = function (findings, max) {
  const named = new Set(), rank = new Map();
  for (const f of findings) { rank.set(f, f.level === 'danger' ? 0 : f.corner ? 1 : named.has(f.frameId) ? 3 : 2); if (!f.corner) named.add(f.frameId); }
  const kept = new Set([...findings].sort((a, b) => rank.get(a) - rank.get(b)).slice(0, max)), left = findings.filter(f => !kept.has(f));
  return { shown: findings.filter(f => kept.has(f)), more: left.length, corners: left.filter(f => f.corner).length };
};

/** "Sicherheits-Check" in the export dialog. */
WandSafety.renderPanel = function () {
  const box = document.getElementById('export-safety');
  if (!box) return;
  // All walls of the room chosen for the export: what is found on any of them, with its wall.
  const all = window.WandExport && WandExport._allWalls && WandExport._allWalls() ? WandExport.holeWalls(state).walls : null;
  const srcs = all ? all.map(w => w.src) : [WandExport.screwWall(state) || state], rail = srcs.every(s => window.WandRail && WandRail.isRail(s));      // with a ledge to screw on a wall is seen without its cords
  box.hidden = rail && !(window.WandLedge && srcs.some(s => WandLedge.list(s).length));                          // on a rail only the screws of a ledge are drilled
  // What hangs already is not checked again (WandExport.toDrill).
  const checked = s => { const t = WandExport.toDrill(s); return WandSafety.check(s, t.frames, t.ledges); }, unknown = rail ? [] : srcs.flatMap(s => WandExport.toDrill(s).unknown), up = srcs.some(s => [...s.frames, ...(window.WandLedge ? WandLedge.list(s) : [])].some(i => WandExport.hangs(i, s)));
  const r = !all ? checked(state) : all.map(w => ({ w, r: checked(w.src) })).reduce((a, q) => ({ country: q.r.country, holes: a.holes + q.r.holes,
    findings: [...a.findings, ...q.r.findings.map(f => ({ ...f, name: `Wand ${q.w.letter}, ${f.name}:` }))] }), { country: WandSafety.country(state), holes: 0, findings: [] }), c = WandSafety.COUNTRIES[r.country];
  const off = srcs.flatMap((s, i) => [...(window.WandLedge ? WandLedge.list(s) : []), ...s.frames].filter(q => WandExport.noDrill(q, s)).map(q => `${all ? `Wand ${all[i].letter}, ` : ''}${q.label || q.name}`));
  const item = f => `<li class="is-${f.level}">${WandIcons.svg('warning', 15)}<span><b>${escHtml(f.name)}</b> ${escHtml(WandSafety.said([f])[0])}</span></li>`;
  const html = `<div class="export-section-title">Sicherheits-Check</div>
    <label class="safety-country">Land <select id="safety-country" class="export-select">${Object.entries(WandSafety.COUNTRIES).map(([id, x]) =>
      `<option value="${id}"${id === r.country ? ' selected' : ''}>${x.label}</option>`).join('')}</select></label>
    ${unknown.length ? `<p class="safety-none">${escHtml(WandExport.unknownText(unknown))}</p>` : ''}
    ${off.length ? `<p class="safety-none"><b>${escHtml(WandExport.noDrillNote(off))}</b></p>` : ''}
    ${!r.holes && unknown.length ? '' : r.findings.length ? `<ul class="safety-list">${r.findings.map(item).join('')}</ul>`
      : `<p class="safety-none">${r.holes ? 'Kein Bohrloch liegt in einer üblichen Leitungszone. Trotzdem vor jedem Loch mit einem Ortungsgerät prüfen.' : up ? 'Hier ist kein Bohrloch mehr offen, was gebohrt werden muss, hängt schon.' : 'Noch keine Bohrlöcher.'}</p>`}
    ${window.WandLedge && srcs.some(s => WandLedge.list(s).some(z => !WandLedge.screws(z).length && !WandExport.hangs(z, s))) ? `<p class="safety-none">${WandLedge.SCREWS}</p>` : ''}
    <details class="safety-more"><summary>Was gilt: ${c.label}</summary><ul>${c.facts.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>
      <p>Quelle: ${c.sources.map(q => `<a href="${escHtml(q.url)}" target="_blank" rel="noopener noreferrer">${escHtml(q.name)}</a>`).join(', ')}. Gelesen am ${WandSafety.READ_ON}.</p></details>
    <p class="safety-notice">${WandSafety.NOTICE}</p>`;
  if (box._html !== html) box.innerHTML = box._html = html;                    // asked again with every choice in the dialog: "Was gilt" stays open
};

WandSafety.setCountry = function (id) {
  if (!WandSafety.COUNTRIES[id]) return false;
  WandUnits.ensureProjectSettings();
  state.projectSettings.country = id;
  if (typeof saveToHistory === 'function') saveToHistory();
  if (window.WandProjects) WandProjects.markProjectDirty();
  if (typeof refreshUI === 'function') refreshUI();
  WandSafety.renderPanel();
  return true;
};

document.getElementById('export-safety')?.addEventListener('change', e => { if (e.target.id === 'safety-country') WandSafety.setCountry(e.target.value); });
