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

WandSafety.COUNTRIES = {
  ch: { label: 'Schweiz', zones: _WS_DIN, level: true, found: false,
    facts: ['Eine frei zugängliche Schweizer Regel mit Zonenmassen haben wir nicht gefunden.', 'Zur Vorsicht rechnen wir mit den deutschen Zonen und zusätzlich waagrecht neben Dosen und Schaltern.', 'Kabel werden häufig waagrecht oder senkrecht zu Steckdosen und Schaltern geführt.'],
    sources: [{ name: 'schwyzticker.ch: Sicher bohren (2026)', url: 'https://schwyzticker.ch/2026/07/17/sicher-bohren-so-finden-sie-leitungen-in-der-wand-und-vermeiden-teure-schaeden/' }, _WS_BAUNETZ] },
  de: { label: 'Deutschland', zones: _WS_DIN, found: true,
    facts: ['Waagrecht: 15 bis 45 cm unter der Decke und über dem Boden.', 'Senkrecht: 10 bis 30 cm neben Türen, Fenstern und Ecken.', 'In Küchen zusätzlich 100 bis 130 cm über dem Boden (hier nicht geprüft).'],
    sources: [_WS_BAUNETZ] },
  at: { label: 'Österreich', zones: { ..._WS_DIN, window: [30, 50] }, found: true,
    facts: ['Waagrecht: 15 bis 45 cm unter der Decke und über dem Boden.', 'Senkrecht: 10 bis 30 cm neben Türen und Ecken, 30 bis 50 cm neben Fenstern.', 'In Küchen zusätzlich 90 bis 120 cm über dem Boden (hier nicht geprüft). Die Zonen sind eine Empfehlung (OVE E 8015).'],
    sources: [{ name: 'goconnecta.at: Vor dem Bohren Leitungen finden', url: 'https://goconnecta.at/ratgeber/vor-dem-bohren-leitungen-finden' }] },
  fr: { label: 'Frankreich', zones: { corner: [0, 50] }, level: true, found: true,
    facts: ['Kabel laufen senkrecht oder waagrecht, nie schräg.', 'Besonders zu meiden: über und unter Dosen und Schaltern und die 50 cm neben einer Ecke.'],
    sources: [{ name: 'jechange.fr: Percer un mur sans toucher un câble (2026)', url: 'https://www.jechange.fr/energie/electricite/news/percer-mur-sans-toucher-cable-detecteur-regles-norme-prises' }, { name: 'IZI by EDF: installation encastrée', url: 'https://izi-by-edf.fr/blog/regles-installation-electrique-encastree' }] },
  gb: { label: 'Grossbritannien', zones: { top: [0, 15], corner: [0, 15] }, level: true, found: true,
    facts: ['„Safe zones“ für Kabel: 15 cm unter der Wandoberkante und 15 cm neben Ecken.', 'Dazu senkrecht und waagrecht von jeder Dose und jedem Schalter, bei dünnen Wänden auch von der anderen Seite.'],
    sources: [{ name: 'DIYWiki: Safe zones for electric cables', url: 'https://wiki.diyfaq.org.uk/index.php/Safe_zones_for_electric_cables' }, { name: 'HSE: Work near electricity', url: 'https://hse.gov.uk/electricity/nearelectric.htm' }] },
  other: { label: 'Anderes Land', zones: _WS_DIN, level: true, found: false,
    facts: ['Für dieses Land haben wir keine Regel geprüft.', 'Zur Vorsicht rechnen wir mit den deutschen Zonen und zusätzlich waagrecht neben Dosen und Schaltern.'],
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

/** Usual cable zones of a country on this wall: rectangles (cm) with the reason. */
/** @param {object} [ends] { left, right }: is there a known corner? (walls joined at corners, room.js). Without it both edges count, as always. */
WandSafety.lanes = function (zones, wall, country, ends) {
  const c = WandSafety.COUNTRIES[country] || WandSafety.COUNTRIES.ch, q = c.zones, W = wall.width, H = wall.height, out = [];
  const add = (why, x, y, width, height) => { const r = WandZones.clipToWall({ x, y, width, height }, wall); if (r) out.push({ why, ...r }); };
  const cm = ([a, b]) => (a ? `${a} bis ${b} cm` : `bis ${b} cm`);
  if (q.top) add(`${cm(q.top)} unter der Decke`, 0, q.top[0], W, q.top[1] - q.top[0]);
  if (q.bottom) add(`${cm(q.bottom)} über dem Boden`, 0, H - q.bottom[1], W, q.bottom[1] - q.bottom[0]);
  if (q.corner) for (const [x, known] of [[q.corner[0], !ends || ends.left], [W - q.corner[1], !ends || ends.right]]) add(`${cm(q.corner)} neben der Ecke${known ? '' : ', falls hier eine Ecke ist'}`, x, 0, q.corner[1] - q.corner[0], H);
  for (const z of zones || []) {
    const side = z.kind === 'door' ? q.door : z.kind === 'window' ? q.window : null;
    if (side) for (const x of [z.x - side[1], z.x + z.width + side[0]]) add(`${cm(side)} neben „${z.label}“`, x, 0, side[1] - side[0], H);
    if (!WandZones.kindOf(z).cables || z.cables === 'none') continue;
    for (const l of WandZones.cableLanes({ ...z, cables: c.level ? 'both' : z.cables }, wall)) add(`${l.dir} bei „${z.label}“`, l.x, l.y, l.width, l.height);
  }
  return out;
};

/** The zone a point lies in (the narrowest reason first: outlets before strips), or null. */
WandSafety.near = function (zones, wall, country, x, y, tol = 0.05, ends) {
  const hits = WandSafety.lanes(zones, wall, country, ends).filter(l => x > l.x + tol && x < l.x + l.width - tol && y > l.y + tol && y < l.y + l.height - tol);
  return hits.find(l => l.why.includes(' bei ')) || hits[0] || null;
};

/**
 * Check the holes of the given frames.
 * @returns {{country, findings:[{level:'danger'|'warn', frameId, name, text}], holes:number}}
 */
WandSafety.check = function (s, frames, ledges = true) {
  const country = WandSafety.country(s), out = { country, findings: [], holes: 0 };
  if (window.WandRail && WandRail.isRail(s)) return out;                 // nothing is drilled per picture
  const zones = WandZones.list(s), list = WandZones.framesForCheck(frames || s.frames, s);
  // With them the entered screw holes of the picture ledges: all, none (false) or those with the given ids.
  if (ledges && window.WandLedge) list.push(...WandLedge.asFrames(s, Array.isArray(ledges) ? z => ledges.includes(z.id) : null));
  const { drillHits } = WandZones.findIssues({ zones, frames: list });
  // Walls joined at corners (room.js): which edges are real corners, cables coming round them, holes too near to them.
  const id = window.WandRoom ? WandRoom.idOf(s) : null, row = id && WandRoom.row(WandRoom.root(s), id);
  const around = row ? WandRoom.neighbours(WandRoom.root(s), id) : null, ends = around ? { left: !!around.left, right: !!around.right } : undefined;
  const round = row ? WandRoom.neighbourLanes(s, id, !!WandSafety.COUNTRIES[country].level) : [];
  const tight = row ? WandRoom.cornerFindings(s, id).drill : [];
  for (const f of list) {
    out.holes += f.drillPoints.length;
    const hit = drillHits.find(h => h.frameIds[0] === f.id);
    if (hit) {
      out.findings.push({ level: 'danger', frameId: f.id, name: f.name, text: `Das Loch liegt zu nah an „${zones.find(z => z.id === hit.zoneId).label}“.` });
      continue;
    }
    for (const p of f.drillPoints) {
      const l = WandSafety.near(zones, s.wall, country, p.x, p.y, 0.05, ends) || round.find(r => p.x > r.x && p.x < r.x + r.width && p.y > r.y + 0.05 && p.y < r.y + r.height - 0.05);
      if (l) { out.findings.push({ level: 'warn', frameId: f.id, name: f.name, text: `Übliche Leitungszone: ${l.why}.` }); break; }
    }
  }
  for (const t of tight) {
    if (!list.some(f => f.id === t.mine.id) || out.findings.some(x => x.frameId === t.mine.id && x.corner)) continue;
    out.findings.push({ level: 'warn', frameId: t.mine.id, name: t.mine.name, corner: true,
      text: `Das Loch liegt ${t.dist} cm neben der Ecke zu Wand ${t.letter}. Unter ${t.limit} cm ${t.inside ? 'passt die Bohrmaschine oft nicht gerade an die Wand' : 'kann die Kante ausbrechen'} (Richtwert).` });
  }
  out.findings.sort((a, b) => (a.level === 'danger' ? 0 : 1) - (b.level === 'danger' ? 0 : 1));
  return out;
};

/** "Sicherheits-Check" in the export dialog. */
WandSafety.renderPanel = function () {
  const box = document.getElementById('export-safety');
  if (!box) return;
  box.hidden = !!(window.WandRail && WandRail.isRail(state));
  // All walls of the room chosen for the export: what is found on any of them, with its wall.
  const all = window.WandExport && WandExport._allWalls && WandExport._allWalls() ? WandExport.roomWalls(state).walls : null;
  const r = !all ? WandSafety.check(state) : all.map(w => ({ w, r: WandSafety.check(w.src) })).reduce((a, q) => ({ country: q.r.country, holes: a.holes + q.r.holes,
    findings: [...a.findings, ...q.r.findings.map(f => ({ ...f, name: `Wand ${q.w.letter}, ${f.name}:` }))] }), { country: WandSafety.country(state), holes: 0, findings: [] }), c = WandSafety.COUNTRIES[r.country];
  const item = f => `<li class="is-${f.level}">${WandIcons.svg('warning', 15)}<span><b>${escHtml(f.name)}</b> ${escHtml(f.text)}</span></li>`;
  box.innerHTML = `<div class="export-section-title">Sicherheits-Check</div>
    <label class="safety-country">Land <select id="safety-country" class="export-select">${Object.entries(WandSafety.COUNTRIES).map(([id, x]) =>
      `<option value="${id}"${id === r.country ? ' selected' : ''}>${x.label}</option>`).join('')}</select></label>
    ${r.findings.length ? `<ul class="safety-list">${r.findings.map(item).join('')}</ul>`
      : `<p class="safety-none">${r.holes ? 'Kein Bohrloch liegt in einer üblichen Leitungszone. Trotzdem vor jedem Loch mit einem Ortungsgerät prüfen.' : 'Noch keine Bohrlöcher.'}</p>`}
    ${window.WandLedge && (all ? all.map(w => w.src) : [state]).flatMap(s => WandLedge.list(s)).some(z => !WandLedge.screws(z).length) ? `<p class="safety-none">${WandLedge.SCREWS}</p>` : ''}
    <details class="safety-more"><summary>Was gilt: ${c.label}</summary><ul>${c.facts.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>
      <p>Quelle: ${c.sources.map(q => `<a href="${escHtml(q.url)}" target="_blank" rel="noopener noreferrer">${escHtml(q.name)}</a>`).join(', ')}. Gelesen am ${WandSafety.READ_ON}.</p></details>
    <p class="safety-notice">${WandSafety.NOTICE}</p>`;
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
