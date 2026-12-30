window.WandRail = window.WandRail || {};
const _wrHome = document.documentElement.dataset.app === 'home';
let _wrSaid = null;               // how the pictures are called while the points or the sheet are made: by their number there, not by their size
const _wrCalled = f => (_wrSaid && _wrSaid.get(f.id)) || WandChecks.called(f);
const _wrAs = (names, make) => { _wrSaid = names; try { return make(); } finally { _wrSaid = null; } };
const _wrNames = (hooks, s) => [...new Map(hooks.map(h => [h.frameId, h.frameName])).entries()].map(([id, name]) => (_wrHome ? (q => (q ? _wrCalled(q) : WandChecks.called(name)))((s.frames || []).find(f => f.id === id)) : name)).filter((n, i, all) => all.indexOf(n) === i).join(', ');
WandRail.DEFAULT_RAIL_Y_CM = 3;
WandRail.SHARE_TOL_CM = 0.5;      // hooks closer than this hang on one cord
WandRail.METHODS = { drill: 'Bohren', rail: 'Galerieschiene' };
WandRail.sanitize = function (h, wall) {
const H = wall && Number.isFinite(wall.height) ? wall.height : 1000;
const method = h && h.method === 'rail' ? 'rail' : 'drill';
const y = Number(h && h.railYCm), sure = h ? h.railYConfirmed : null;
return { method, railYCm: Number.isFinite(y) ? Math.min(Math.max(0, y), H) : WandRail.DEFAULT_RAIL_Y_CM,
cordMaxKg: WandRail.kg(h && h.cordMaxKg), railMaxKgPerM: WandRail.kg(h && h.railMaxKgPerM),
...(typeof sure === 'number' && Number.isFinite(sure) && sure >= 0 ? { railYConfirmed: sure } : {}) };
};
WandRail.MAX_KG = 500;
WandRail.kg = function (v) {
if (v == null || v === '') return null;
const n = Number(v);
return Number.isFinite(n) && n > 0 && n <= WandRail.MAX_KG ? Math.round(n * 1000) / 1000 : null;
};
WandRail.frameWeightKg = function (f, s) {
s = s || window.state;
const own = WandRail.kg(f && f.weightKg);
if (own != null) return own;
if (!f || !f.frameTypeId) return null;
const ft = (window.WandFrameTypes && WandFrameTypes.findFrameType(f.frameTypeId, s))
|| (s.frameTypes || []).find(t => t.id === f.frameTypeId);
return ft ? WandRail.kg(ft.weightKg) : null;
};
WandRail.get = function (s) {
s = s || window.state;
return WandRail.sanitize(s && s.wall && s.wall.hanging, s && s.wall);
};
WandRail.kept = h => WandRail.sanitize(h, { height: 10000 });
WandRail.sure = s => { const h = WandRail.get(s); return h.railYConfirmed != null && Math.abs(h.railYConfirmed - h.railYCm) < 0.01; };
WandRail.isRail = function (s) {
return WandRail.get(s).method === 'rail';
};
WandRail.toScrew = function (s) {
if (!WandRail.isRail(s)) return s;
const glued = f => !!window.WandKind && WandKind.glued(f);      // a poster is glued beside the cords
if (!(window.WandLedge && WandLedge.list(s).length) && !s.frames.some(glued)) return null;
return Object.assign(Object.create(Object.getPrototypeOf(s)), s, { wall: { ...s.wall, hanging: { ...s.wall.hanging, method: 'drill' } }, frames: s.frames.filter(f => glued(f) || WandLedge.under(f, s)), allFrames: s.frames });      // a parked wall keeps its way to the project (room.js root)
};
WandRail.slope = function (s) {
const wall = (s || window.state).wall, k = window.WandShape ? WandShape.slope(wall) : null;
if (!k) return null;
const y = WandRail.get(s).railYCm, r = WandShape.runs(wall), cut = run => run * (1 - Math.min(1, y / k.drop));      // the slope is lower than the rail over this stretch from the end
return { floorCm: wall.height - y, from: r.left && cut(r.left) ? r.low + cut(r.left) : 0, to: r.right && cut(r.right) ? r.end - cut(r.right) : wall.width };
};
function _wrHooks(f, s) {
const mounts = typeof getFrameDrillMounts === 'function' ? getFrameDrillMounts(f, s) : [];
const status = window.WandHardware ? WandHardware.frameStatus(f, s) : 'measured';
return mounts.map((m, i) => ({ frameId: f.id, frameName: f.name, point: mounts.length > 1 ? i + 1 : null,
x: f.x + m.x, y: f.y + m.y, measured: status === 'measured' }));
}
WandRail.cords = function (s) {
s = s || window.state;
const railY = WandRail.get(s).railYCm;
const hooks = (s.frames || []).flatMap(f => {
const hs = _wrHooks(f, s), w = WandRail.frameWeightKg(f, s);
for (const h of hs) h.loadKg = w == null ? null : w / hs.length;
return hs;
}).sort((a, b) => a.x - b.x || a.y - b.y);
const cords = [];
for (const h of hooks) {
const c = cords.length ? cords[cords.length - 1] : null;
const hook = { ...h, fromRailCm: h.y - railY };
if (c && Math.abs(h.x - c.xCm) <= WandRail.SHARE_TOL_CM) c.hooks.push(hook);
else cords.push({ xCm: h.x, hooks: [hook] });
}
for (const c of cords) {
c.hooks.sort((a, b) => a.y - b.y);
c.lengthCm = Math.max(...c.hooks.map(h => h.fromRailCm));
c.loadKg = c.hooks.reduce((a, h) => a + (h.loadKg || 0), 0);
c.unknownWeight = c.hooks.some(h => h.loadKg == null);
}
return cords;
};
WandRail.load = function (s) {
s = s || window.state;
const h = WandRail.get(s), cords = WandRail.cords(s);
const frames = s.frames || [];
const near = (a, b) => WandUnits.num(a, 1, true) === WandUnits.num(b, 1, true), fmt = (n, by) => (by != null && near(n, by) ? WandUnits.num(n, 3) : WandUnits.num(n, 1, true));      // 2.54 of 2.5: a tenth would say they are the same
const overloads = [];
if (h.cordMaxKg != null) {
cords.forEach((c, i) => {
if (c.loadKg > h.cordMaxKg + 1e-9) {
const names = _wrNames(c.hooks, s);
overloads.push({ of: 'cord', frameIds: [...new Set(c.hooks.map(x => x.frameId))], residual: c.loadKg - h.cordMaxKg,
message: `Seil S${i + 1} (${names}) trägt ${fmt(c.loadKg, h.cordMaxKg)} kg, erlaubt sind ${fmt(h.cordMaxKg, c.loadKg)} kg. ` +
(_wrHome ? 'Mehr Aufhänger oder mehr Seile verteilen das Gewicht.' : 'Zweiten Aufhänger am Rahmen nutzen oder Bilder auf mehrere Seile verteilen.') });
}
});
}
const totalKg = cords.reduce((a, c) => a + c.loadKg, 0);
const slope = WandRail.slope(s), lenM = (slope ? Math.max(0, slope.to - slope.from) : s.wall && s.wall.width > 0 ? s.wall.width : 0) / 100;      // under a sloped ceiling the rail ends where the wall gets too low
const railKgPerM = lenM ? totalKg / lenM : 0;
if (h.railMaxKgPerM != null && railKgPerM > h.railMaxKgPerM + 1e-9) {
overloads.push({ of: 'rail', frameIds: [...new Set(cords.flatMap(c => c.hooks.map(q => q.frameId)))], residual: railKgPerM - h.railMaxKgPerM,
message: `Die Schiene trägt ${fmt(railKgPerM, h.railMaxKgPerM)} kg pro Meter (${fmt(totalKg)} kg auf ${fmt(lenM)} m), ` +
`erlaubt sind ${fmt(h.railMaxKgPerM, railKgPerM)} kg pro Meter.` });
}
const hung = frames.filter(f => _wrOnCord(f, s)), hooked = new Set(cords.flatMap(c => c.hooks.map(q => q.frameId)));
return { cordMaxKg: h.cordMaxKg, railMaxKgPerM: h.railMaxKgPerM, totalKg, railKgPerM,
unknownFrames: hung.filter(f => WandRail.frameWeightKg(f, s) == null).map(f => f.name), noWeight: hung.filter(f => WandRail.frameWeightKg(f, s) == null),
noHook: hung.filter(f => !hooked.has(f.id)), overloads };
};
const _wrOnCord = (f, s) => !(window.WandKind && WandKind.glued(f)) && !(window.WandLedge && WandLedge.under(f, s));
WandRail.loadGaps = function (s, load = WandRail.load(s)) {
if (load.cordMaxKg == null && load.railMaxKgPerM == null) return [];
const names = L => L.map(_wrCalled), list = L => { const n = names(L); return n.length < 2 ? n[0] : `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`; }, out = [];
if (load.noWeight.length) out.push({ type: 'rail-weight', ids: load.noWeight.map(f => f.id), message: `Die Last ist nicht ganz geprüft. Bei ${list(load.noWeight)} fehlt das Gewicht.` });
if (load.noHook.length) out.push({ type: 'rail-no-hook', ids: load.noHook.map(f => f.id), message: load.noHook.length === 1 ? `Die Last ist nicht ganz geprüft. ${list(load.noHook)} hat keinen Aufhänger und zählt nicht mit.` : `Die Last ist nicht ganz geprüft. ${list(load.noHook)} haben keinen Aufhänger und zählen nicht mit.` });
return out;
};
WandRail.points = (s, names) => _wrAs(new Map(names.map(([id, name]) => [id, WandChecks.called(name)])), () => {
const issues = WandRail.findIssues(s, 0.05), load = WandRail.load(s), num = v => +v.toFixed(2), nth = (q, n) => load.overloads.slice(0, n).filter(o => o.of === q.of && o.frameIds.join() === q.frameIds.join()).length, all = (type, list) => list.map(q => ({ type, ids: q.frameIds, message: q.message }));
return [...all('rail-none', issues.noRail), ...all('rail-above', issues.aboveRail), ...all('rail-crossing', issues.crossings),
...load.overloads.map((q, n) => ({ type: 'rail-load', sort: q.of, about: String(nth(q, n)), ids: q.frameIds, message: q.message, at: `last:${num(q.residual)},${load.cordMaxKg},${load.railMaxKgPerM}` })),
...WandRail.loadGaps(s, load).map(q => ({ ...q, at: `offen:${load.cordMaxKg},${load.railMaxKgPerM}` }))];
});
WandRail.says = function (s) {
const load = WandRail.load(s), bad = load.overloads[0], gap = WandRail.loadGaps(s, load)[0];
return bad || gap ? { alert: true, text: (bad || gap).message } : { alert: false, text: 'Such beide Zahlen auf der Packung oder im Datenblatt des Herstellers. Was offen ist, prüft die App nicht.' };
};
const _wrBeside = (slope, xCm, tol = 0) => { const by = slope ? Math.max(slope.from - xCm, xCm - slope.to) : 0; return by > Math.max(tol, 0.05) ? by : 0; };
WandRail.noRail = function (s, tol = 0) {
const slope = WandRail.slope(s);
return WandRail.cords(s).map(c => ({ c, by: _wrBeside(slope, c.xCm, tol) })).filter(q => q.by).map(({ c, by }) => ({ frameIds: [...new Set(c.hooks.map(h => h.frameId))], residual: by,
message: _wrHome ? `Für das Seil von ${_wrNames(c.hooks, s || window.state)} gibt es keine Schiene: ${WandUnits.formatLength(c.xCm, 1)} von links ist die Decke tiefer. Setz die Schiene tiefer oder verschieb das Bild.`
: `Für das Seil von ${_wrNames(c.hooks, s || window.state)} gibt es keine Schiene (Gleiter bei ${WandUnits.formatLength(c.xCm, 1)} ab links): Dort ist die Decke tiefer. Schiene tiefer setzen oder Bild verschieben.` }));
};
WandRail.findIssues = function (s, tol = 0) {
s = s || window.state;
const railY = WandRail.get(s).railYCm;
const frames = s.frames || [];
const aboveRail = [], crossings = [], noRail = WandRail.noRail(s, tol);
for (const f of frames) {
const over = _wrOnCord(f, s) ? railY - f.y : 0;
if (over > tol) aboveRail.push({ frameIds: [f.id], residual: over,
message: _wrHome ? `${_wrCalled(f)} liegt ${WandUnits.formatLength(over, 1)} höher als die Schiene.` : `${f.name} reicht ${WandUnits.formatLength(over, 1)} über die Schiene.` });
}
for (const c of WandRail.cords(s)) {
const on = new Set(c.hooks.map(h => h.frameId));
for (const f of frames) {
if (on.has(f.id)) continue;
const inside = Math.min(c.xCm - f.x, f.x + f.width - c.xCm);        // how far the cord is inside the frame's width
const behind = Math.min(c.hooks[c.hooks.length - 1].y, f.y + f.height) - Math.max(railY, f.y);
if (inside > tol && behind > tol) {
const names = _wrNames(c.hooks, s), at = WandUnits.formatLength(c.xCm, 1);
crossings.push({ frameIds: [f.id, ...on], residual: inside,
message: _wrHome ? `Das Seil von ${names} läuft hinter ${_wrCalled(f)} durch, ${at} von links. Setz die Aufhänger genau übereinander, dann teilen sie sich ein Seil.`
: `Das Seil von ${names} läuft hinter ${f.name} durch (bei ${at} ab links). ` +
`Aufhänger senkrecht übereinander setzen, dann tragen beide Bilder ein Seil.` });
}
}
}
return { aboveRail, crossings, noRail };
};
function _wrNum(cm, units) {
const v = units === 'imperial' ? cm / 2.54 : cm;
return WandUnits.num(v, 1, true);
}
function _wrKg(r) {
if (!(r.cordLoadKg > 0)) return '';
return (r.cordUnknownWeight ? '≥ ' : '') + WandUnits.num(r.cordLoadKg, 1, true);
}
WandRail.rows = function (s) {
return WandRail.cords(s).flatMap((c, ci) => c.hooks.map((h, hi) => ({
cord: ci + 1, firstOnCord: hi === 0, sliderCm: c.xCm, cordMinCm: c.lengthCm,
frameName: h.frameName, point: h.point, hookCm: h.fromRailCm, measured: h.measured,
cordLoadKg: c.loadKg, cordUnknownWeight: c.unknownWeight,
})));
};
WandRail.csv = function (s, opts = {}) {
s = WandMounting.asMeasured(s || window.state);
const units = opts.units === 'imperial' ? 'imperial' : 'metric';
const u = units === 'imperial' ? 'in' : 'cm';
const slope = WandRail.slope(s), rows = WandRail.rows(s), off = r => _wrBeside(slope, r.sliderCm) > 0, warn = rows.some(off);      // the note stands at the end, so no other column moves
const lines = [['Seil', 'Bild', WandHome.on() ? 'Aufhänger' : 'Punkt', `Gleiter ab links (${u})`, `Haken ab Schiene (${u})`, `Seil mind. (${u})`, 'Last am Seil (kg)', 'Status', ...(warn ? ['Hinweis'] : [])].map(WandWorks.csvCell).join(';')];
for (const r of rows) {
lines.push([r.cord, r.frameName, r.point || '', ...[_wrNum(r.sliderCm, units), _wrNum(r.hookCm, units), _wrNum(r.cordMinCm, units), _wrKg(r)].map(t => t.replace('.', ',')),      // a table file: German spreadsheets take 60.5 for a date
r.measured ? 'gemessen' : 'nicht gemessen', ...(warn ? [off(r) ? 'Hier gibt es keine Schiene, die Decke ist dort tiefer' : ''] : [])].map(WandWorks.csvCell).join(';'));
}
return '\ufeff' + lines.join('\r\n') + '\r\n';
};
WandRail.sheetHtml = (s, opts) => _wrAs(new Map(((s || window.state).frames || []).map(f => [f.id, WandChecks.called(f.name)])), () => _wrSheet(s, opts));      // what is wrong is said of the same names as in the table
function _wrSheet(s, opts = {}) {
s = WandMounting.asMeasured(s || window.state);                   // as long as the wall was measured, that is the rail, too
const units = opts.units === 'imperial' ? 'imperial' : 'metric';
const u = units === 'imperial' ? 'in' : 'cm';
const esc = window.escHtml || (t => String(t));
const r = WandRail.get(s), cords = WandRail.cords(s), rows = WandRail.rows(s);
const issues = WandRail.findIssues(s), load = WandRail.load(s);
const kg = n => WandUnits.num(n, 1, true);
const gaps = _wrHome ? WandRail.loadGaps(s, load) : [], warns = [...issues.noRail, ...issues.aboveRail, ...issues.crossings, ...load.overloads, ...gaps];
const limits = [load.cordMaxKg != null ? `Seil mit Haken bis ${kg(load.cordMaxKg)} kg` : null,
load.railMaxKgPerM != null ? `Schiene bis ${kg(load.railMaxKgPerM)} kg pro Meter` : null].filter(Boolean);
const unmeasured = rows.some(x => !x.measured);
const slope = WandRail.slope(s), where = slope ? `${_wrNum(slope.floorCm, units)} ${u} über dem Boden` : `${_wrNum(r.railYCm, units)} ${u} unter der Decke`;
const room = !slope ? '' : ` Die Decke ist schräg: Miss diese Höhe an beiden Enden der Schiene vom Boden aus.${slope.from < 0.05 && slope.to > s.wall.width - 0.05 ? ''
: slope.to - slope.from < 1 ? ' So hoch oben ist an dieser Wand kein Platz für die Schiene.' : ` So hoch ist die Wand nur von ${_wrNum(slope.from, units)} bis ${_wrNum(slope.to, units)} ${u} ab links.`}`;
const body = rows.map(x => `<tr>
      <td>${x.firstOnCord ? 'S' + x.cord : ''}</td><td>${esc(x.frameName)}${x.point ? ' #' + x.point : ''}</td>
      <td class="n">${x.firstOnCord ? _wrNum(x.sliderCm, units) : ''}</td><td class="n">${_wrNum(x.hookCm, units)}</td>
      <td class="n">${x.firstOnCord ? _wrNum(x.cordMinCm, units) : ''}</td><td class="n">${x.firstOnCord ? _wrKg(x) : ''}</td><td>${x.measured ? '' : 'nicht gemessen'}</td></tr>`).join('');
return `<div class="rail-sheet">
    <h2>${_wrHome ? 'Plan für die Schiene' : 'Montageblatt Galerieschiene'}</h2>${s.wall.plannedWidth ? `\n    <p class="rail-sheet-warn"><strong>${esc(WandMounting.widthText(`${_wrNum(s.wall.width, units)} ${u}`, `${_wrNum(s.wall.plannedWidth, units)} ${u}`))}</strong></p>` : ''}
    <p>Wand ${_wrNum(s.wall.width, units)} × ${_wrNum(s.wall.height, units)} ${u} · Schiene ${where} ·
       ${cords.length} Seil${cords.length === 1 ? '' : 'e'} · ${(n => `${n} Bild${n === 1 ? '' : 'er'}`)((s.frames || []).filter(f => !(window.WandKind && WandKind.glued(f)) && !(window.WandLedge && WandLedge.under(f, s))).length)}</p>
    ${_wrHome ? `<ol>
      <li>Montier die Schiene nach der Anleitung des Herstellers. Die Seile kommen ${where} aus der Schiene.${room}</li>
      <li>Setz die Gleiter ein und schieb jeden auf „Gleiter ab links“, gemessen von ganz links an der Wand.</li>
      <li>Stell jeden Haken auf „Haken ab Schiene“ ein, gemessen von der Schiene nach unten bis zum Haken.</li>
      <li>Jedes Seil ist mindestens so lang wie „Seil mind.“. Der Rest hängt hinter dem untersten Bild.</li>
      <li>Häng die Bilder ein, prüf sie mit einer Wasserwaage und stell die Haken nach.</li>
    </ol>` : `<ol>
      <li>Schiene montieren (Anleitung des Herstellers). Die Seile kommen ${where} aus der Schiene.${room}</li>
      <li>Gleiter einsetzen und auf „Gleiter ab links“ schieben — gemessen ab der linken Wandkante.</li>
      <li>Haken am Seil auf „Haken ab Schiene“ einstellen — gemessen von der Schiene nach unten bis zum Hakenpunkt.</li>
      <li>Seile mindestens so lang wie „Seil mind.“ wählen; der Rest hängt hinter dem untersten Bild.</li>
      <li>Bilder einhängen, mit der Wasserwaage prüfen, Haken nachstellen.</li>
    </ol>`}
    <table class="rail-sheet-table"><thead><tr><th>Seil</th><th>Bild</th><th>Gleiter ab links (${u})</th><th>Haken ab Schiene (${u})</th><th>Seil mind. (${u})</th><th>Last (kg)</th><th></th></tr></thead>
      <tbody>${body}</tbody></table>
    ${warns.length ? `<div class="rail-sheet-warn"><strong>Achtung:</strong><ul>${warns.map(i => `<li>${esc(i.message)}</li>`).join('')}</ul></div>` : ''}
    ${unmeasured ? `<p class="rail-sheet-warn">${_wrHome ? '„Nicht gemessen“ heisst: Die Lage des Aufhängers ist nur angenommen. Miss am Bild nach, bevor du den Haken einstellst.' : 'Bei „nicht gemessen“ ist die Position der Aufhängung am Rahmen geschätzt. Vor dem Einstellen am echten Rahmen nachmessen.'}</p>` : ''}
    ${_wrHome && !WandRail.sure(s) ? '<p class="rail-sheet-warn">Die Höhe der Schiene ist nur angenommen. Miss nach, bevor du die Haken einstellst.</p>' : ''}
    <p class="rail-sheet-note rail-sheet-load">${limits.length
? `Geprüft gegen deine Angaben: ${limits.join(', ')}. ${_wrHome && load.noWeight.length ? 'Bekanntes Gewicht' : 'Gesamtgewicht'} ${kg(load.totalKg)} kg.${!_wrHome || limits.length > 1 ? '' : load.cordMaxKg == null ? ' Die Seile sind nicht geprüft.' : ' Die Schiene selbst ist nicht geprüft.'}`
: _wrHome ? 'Tragkraft nicht geprüft: Für Seil und Schiene fehlt die Angabe. Halt dich an die Angaben des Herstellers.'
: 'Tragkraft nicht geprüft: Für Seil und Schiene ist keine Tragkraft eingetragen (Projekt → Wand → Aufhängung). Herstellerangaben beachten.'}
      ${load.unknownFrames.length && !gaps.length ? ` Ohne Gewicht und darum nicht mitgerechnet: ${esc(load.unknownFrames.join(', '))}.` : ''}
      ${_wrHome ? 'Auch die Befestigung der Schiene in der Wand muss das Gewicht tragen. Das prüft die App nicht.' : 'Auch die Befestigung der Schiene in der Wand muss das Gewicht tragen — das prüft die App nicht.'}</p>
  </div>`;
}
