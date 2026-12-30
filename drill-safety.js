window.WandSafety = window.WandSafety || {};
const _wsHome = document.documentElement.dataset.app === 'home', _wsSay = (trade, home) => (_wsHome ? home : trade);
WandSafety.NOTICE = 'Ohne Gewähr. Die Zonen sind Richtwerte aus den genannten Quellen. In Altbauten und nach Umbauten verlaufen Leitungen oft anders. ' + _wsSay('Im Zweifel eine Fachperson fragen.', 'Frag im Zweifel eine Fachperson.');
const _WS_DIN = { top: [15, 45], bottom: [15, 45], corner: [10, 30], door: [10, 30], window: [10, 30] };
const _WS_BAUNETZ = { name: 'Baunetz Wissen: Installationszonen nach DIN 18015-3', url: 'https://www.baunetzwissen.de/elektro/fachwissen/leitungen-verteiler/leitungsverlegung-und-installationszonen-153012' };
const _wsLen = (a, b) => { const v = q => (WandUnits.isImperial() ? Math.round(q / 2.54) : q); return `${b == null ? v(a) : `${v(a)} bis ${v(b)}`} ${WandUnits.isImperial() ? 'Zoll' : 'cm'}`; };
const _wsAt = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm).replace(/″/g, ' Zoll') : `${cm} cm`);
WandSafety.COUNTRIES = {
ch: { label: 'Schweiz', zones: _WS_DIN, level: true, found: false,
get facts() { return [_wsSay('Eine frei zugängliche Schweizer Regel mit Zonenmassen haben wir nicht gefunden.', 'Für die Schweiz haben wir keine frei zugängliche Regel mit Massen gefunden.'), 'Zur Vorsicht rechnen wir mit den deutschen Zonen und zusätzlich waagrecht neben Dosen und Schaltern.', 'Kabel werden häufig waagrecht oder senkrecht zu Steckdosen und Schaltern geführt.']; },
sources: [{ name: 'schwyzticker.ch: Sicher bohren (2026)', url: 'https://schwyzticker.ch/2026/07/17/sicher-bohren-so-finden-sie-leitungen-in-der-wand-und-vermeiden-teure-schaeden/' }, _WS_BAUNETZ] },
de: { label: 'Deutschland', zones: _WS_DIN, found: true,
get facts() { return [`${_wsSay('Waagrecht', 'Waagrechte Kabel')}: ${_wsLen(15, 45)} unter der Decke und über dem Boden.`, `${_wsSay('Senkrecht', 'Senkrechte Kabel')}: ${_wsLen(10, 30)} neben Türen, Fenstern und Ecken.`, `In Küchen zusätzlich ${_wsLen(100, 130)} über dem Boden (hier nicht geprüft).`]; },
sources: [_WS_BAUNETZ] },
at: { label: 'Österreich', zones: { ..._WS_DIN, window: [30, 50] }, found: true,
get facts() { return [`${_wsSay('Waagrecht', 'Waagrechte Kabel')}: ${_wsLen(15, 45)} unter der Decke und über dem Boden.`, `${_wsSay('Senkrecht', 'Senkrechte Kabel')}: ${_wsLen(10, 30)} neben Türen und Ecken, ${_wsLen(30, 50)} neben Fenstern.`, `In Küchen zusätzlich ${_wsLen(90, 120)} über dem Boden (hier nicht geprüft). Die Zonen sind eine Empfehlung (OVE E 8015).`]; },
sources: [{ name: 'goconnecta.at: Vor dem Bohren Leitungen finden', url: 'https://goconnecta.at/ratgeber/vor-dem-bohren-leitungen-finden' }] },
fr: { label: 'Frankreich', zones: { corner: [0, 50] }, level: true, found: true,
get facts() { return ['Kabel laufen senkrecht oder waagrecht, nie schräg.', `Besonders zu meiden: über und unter Dosen und Schaltern und die ${_wsLen(50)} neben einer Ecke.`]; },
sources: [{ name: 'jechange.fr: Percer un mur sans toucher un câble (2026)', url: 'https://www.jechange.fr/energie/electricite/news/percer-mur-sans-toucher-cable-detecteur-regles-norme-prises' }, { name: 'IZI by EDF: installation encastrée', url: 'https://izi-by-edf.fr/blog/regles-installation-electrique-encastree' }] },
gb: { label: 'Grossbritannien', zones: { top: [0, 15], corner: [0, 15] }, level: true, found: true,
get facts() { return [_wsSay(`„Safe zones“ für Kabel: ${_wsLen(15)} unter der Wandoberkante und ${_wsLen(15)} neben Ecken.`, `Kabel laufen meist in den obersten ${_wsLen(15)} der Wand und bis ${_wsLen(15)} neben Ecken („safe zones“).`), 'Dazu senkrecht und waagrecht von jeder Dose und jedem Schalter' + _wsSay('', ' weg') + ', bei dünnen Wänden auch von der anderen Seite.']; },
sources: [{ name: 'DIYWiki: Safe zones for electric cables', url: 'https://wiki.diyfaq.org.uk/index.php/Safe_zones_for_electric_cables' }, { name: 'HSE: Work near electricity', url: 'https://hse.gov.uk/electricity/nearelectric.htm' }] },
other: { label: 'Anderes Land', zones: _WS_DIN, level: true, found: false,
get facts() { return ['Für dieses Land haben wir keine Regel geprüft.', 'Zur Vorsicht rechnen wir mit den deutschen Zonen und zusätzlich waagrecht neben Dosen und Schaltern.']; },
sources: [_WS_BAUNETZ] },
};
WandSafety.READ_ON = '19.12.2026';
WandSafety.CHECKLIST = [
'Wand von beiden Seiten ansehen: Dosen, Schalter, Lampen, Wasser, Heizung.',
_wsSay('Mit dem Ortungsgerät langsam senkrecht und waagrecht über jede Bohrstelle fahren.', 'Mit einem Ortungsgerät langsam senkrecht und waagrecht über jedes geplante Loch fahren.') + ' Der Strom ist dabei an, sonst fehlen Kabel in der Anzeige.',
_wsSay('Meldet das Gerät etwas oder ist es unklar: Bohrstelle verschieben.', 'Meldet das Gerät etwas oder ist es unklar: nicht bohren, Loch verschieben.'),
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
WandSafety.near = function (zones, wall, country, x, y, tol = WandZones.HOLE_TOL_CM, ends) {
const hits = WandSafety.lanes(zones, wall, country, ends).filter(l => l.reason !== 'flue' && x > l.x + tol && x < l.x + l.width - tol && y > l.y + tol && y < l.y + l.height - tol);
return hits.find(l => l.why.includes(' bei ')) || hits[0] || null;
};
WandSafety.ground = function (s) {
s = WandMounting.asMeasured(s);                                   // its ends are where somebody measured them
const country = WandSafety.country(s), id = window.WandRoom ? WandRoom.idOf(s) : null, row = id && WandRoom.chain(WandRoom.root(s), id);
const around = row ? WandRoom.neighbours(WandRoom.root(s), id) : null;
const plan = s.wall.plannedWidth != null && Object.hasOwn(s, 'planned') ? s.planned : null, ends = around ? { left: !!around.left, right: !!around.right } : undefined;
return { country, wall: s.wall, planLanes: plan && WandSafety.lanes(WandZones.list(plan), plan.wall, country, ends), frames: s.frames, guess: f => WandZones.guessed(f, s), zones: WandZones.list(s), ends,
round: row ? WandRoom.neighbourLanes(s, id, !!WandSafety.COUNTRIES[country].level) : [], tight: row ? WandRoom.cornerFindings(s, id).drill : [] };
};
WandSafety.atHole = function (g, x, y, owner) {
const box = q => ({ x: q.x, y: q.y, width: q.width, height: q.height }), pic = (g.frames || []).find(f => f.id === owner), ledge = !pic && (g.zones || []).find(z => z.id === owner);
const spot = [{ ...(pic ? { ...box(pic), guess: !!g.guess && g.guess(pic) } : ledge ? { ...box(ledge), width: 0, height: 0, ledge: box(ledge) } : { x, y, width: 0, height: 0 }), id: owner, name: '', drillPoints: [{ x, y }] }];      // in a niche it matters where the picture hangs, or its ledge
const out = WandZones.findIssues({ zones: g.zones, frames: spot, holes: true }).drillHits.map(h => {
const zone = g.zones.find(z => z.id === h.zoneId);
return { level: 'danger', reason: 'blocked', zoneId: h.zoneId, zone, ...(h.measured ? { measured: h.measured } : {}), text: `Das Loch liegt ${WandZones.holeAt(h.at, zone.label)}.` };
});
if (window.WandShape && WandShape.ceilingY(g.wall, x) - y > 0.05) out.unshift({ level: 'danger', reason: 'slope', zoneId: null, text: `Das Loch liegt über der ${WandShape.ceilingY(g.wall, x) > 0.05 ? 'Schräge' : 'Decke'}. Dort ist keine Wand.` });
const said = new Set(out.map(h => h.zoneId)), once = k => !said.has(k) && said.add(k);
const tol = WandZones.HOLE_TOL_CM, on = l => x > l.x + tol && x < l.x + l.width - tol && y > l.y + tol && y < l.y + l.height - tol, inside = [...WandSafety.lanes(g.zones, g.wall, g.country, g.ends), ...g.round].filter(on);
const inPlan = (g.planLanes || []).filter(on), why = l => (!g.planLanes || l.wallId || inPlan.some(q => q.why === l.why && q.zoneId === l.zoneId) ? {} : { measured: g.wall.width });
const cables = inside.filter(l => l.reason === 'cable' && once(l.wallId ? `${l.wallId} ${l.zoneId}` : l.zoneId));
for (const l of cables.length ? cables : inside.filter(q => q.reason !== 'cable' && q.reason !== 'flue').slice(0, 1)) out.push({ level: 'warn', reason: l.reason, zoneId: l.zoneId || null, dir: l.dir || null, wallId: l.wallId || null, ...why(l), text: _wsSay(`Übliche Leitungszone: ${l.why}.`, `Hier kann eine Leitung liegen (${l.why}).`) });
for (const l of inside) if (l.reason === 'flue' && !said.has(l.zoneId)) out.push({ level: 'warn', reason: 'flue', zoneId: l.zoneId, ...why(l), text: WandZones.flueText(g.zones.find(z => z.id === l.zoneId).label) });
const t = g.tight.find(q => q.mine.id === owner && Math.abs(q.x - x) < 0.01);
if (t) out.push({ level: 'warn', reason: 'near-corner', zoneId: null, wallId: t.wallId, dist: t.dist, limit: t.limit, corner: true, ...(t.side === 'right' && g.planLanes && g.wall.plannedWidth !== g.wall.width ? { measured: g.wall.width, ...(g.wall.plannedWidth - x < t.limit - 0.05 ? { also: true } : {}) } : {}),
text: `Das Loch liegt ${_wsAt(t.dist)} neben der Ecke zu Wand ${t.letter}. Unter ${_wsAt(t.limit)} ${t.inside ? 'passt die Bohrmaschine oft nicht gerade an die Wand' : 'kann die Kante ausbrechen'} (Richtwert).` });
return out;
};
WandSafety.check = function (s, frames, ledges = true) {
const out = { country: WandSafety.country(s), findings: [], holes: 0, hit: 0 };
const g = WandSafety.ground(s), list = WandZones.framesForCheck(frames || s.frames, s), corners = [];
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
WandSafety.said = function (findings) {
const list = findings.filter((h, i) => findings.findIndex(q => q.text === h.text && !!q.measured === !!h.measured) === i), one = list.length > 1 && list.every(h => h.measured);
return one ? [...list.map(h => h.text), WandShape.widthWhy(WandChecks.byWidth(list)).trim()] : list.map(h => h.text + WandShape.widthWhy(h));
};
WandSafety.forPaper = function (findings, max) {
const named = new Set(), rank = new Map();
for (const f of findings) { rank.set(f, f.level === 'danger' ? 0 : f.corner ? 1 : named.has(f.frameId) ? 3 : 2); if (!f.corner) named.add(f.frameId); }
const kept = new Set([...findings].sort((a, b) => rank.get(a) - rank.get(b)).slice(0, max)), left = findings.filter(f => !kept.has(f));
return { shown: findings.filter(f => kept.has(f)), more: left.length, corners: left.filter(f => f.corner).length };
};
WandSafety.renderPanel = function () {
const box = document.getElementById('export-safety');
if (!box) return;
const all = window.WandExport && WandExport._allWalls && WandExport._allWalls() ? WandExport.holeWalls(state).walls : null;
const srcs = all ? all.map(w => w.src) : [WandExport.screwWall(state) || state], rail = srcs.every(s => window.WandRail && WandRail.isRail(s));      // with a ledge to screw on a wall is seen without its cords
box.hidden = rail && !(window.WandLedge && srcs.some(s => WandLedge.list(s).length));                          // on a rail only the screws of a ledge are drilled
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
: `<p class="safety-none">${r.holes ? _wsSay('Kein Bohrloch liegt in einer üblichen Leitungszone. Trotzdem vor jedem Loch mit einem Ortungsgerät prüfen.', r.holes === 1 ? 'Das Loch liegt in keiner üblichen Leitungszone. Sicher ist das nicht: Prüf die Stelle mit einem Ortungsgerät.' : 'Kein Loch liegt in einer üblichen Leitungszone. Sicher ist das nicht: Prüf jedes mit einem Ortungsgerät.') : up ? _wsSay('Hier ist kein Bohrloch mehr offen, was gebohrt werden muss, hängt schon.', 'Von den eingetragenen Löchern ist keines mehr offen.') : _wsSay('Noch keine Bohrlöcher.', 'Keine Löcher.')}</p>`}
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
