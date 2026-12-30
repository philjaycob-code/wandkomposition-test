window.WandRail = window.WandRail || {};
WandRail.DEFAULT_RAIL_Y_CM = 3;
WandRail.SHARE_TOL_CM = 0.5;      // hooks closer than this hang on one cord
WandRail.METHODS = { drill: 'Bohren', rail: 'Galerieschiene' };
WandRail.sanitize = function (h, wall) {
const H = wall && Number.isFinite(wall.height) ? wall.height : 1000;
const method = h && h.method === 'rail' ? 'rail' : 'drill';
const y = Number(h && h.railYCm);
return { method, railYCm: Number.isFinite(y) ? Math.min(Math.max(0, y), H) : WandRail.DEFAULT_RAIL_Y_CM,
cordMaxKg: WandRail.kg(h && h.cordMaxKg), railMaxKgPerM: WandRail.kg(h && h.railMaxKgPerM) };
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
const fmt = n => WandUnits.num(n, 1, true);
const overloads = [];
if (h.cordMaxKg != null) {
cords.forEach((c, i) => {
if (c.loadKg > h.cordMaxKg + 1e-9) {
const names = [...new Set(c.hooks.map(x => x.frameName))].join(', ');
overloads.push({ frameIds: [...new Set(c.hooks.map(x => x.frameId))], residual: c.loadKg - h.cordMaxKg,
message: `Seil S${i + 1} (${names}) trägt ${fmt(c.loadKg)} kg, erlaubt sind ${fmt(h.cordMaxKg)} kg. ` +
`Zweiten Aufhänger am Rahmen nutzen oder Bilder auf mehrere Seile verteilen.` });
}
});
}
const totalKg = cords.reduce((a, c) => a + c.loadKg, 0);
const lenM = s.wall && s.wall.width > 0 ? s.wall.width / 100 : 0;
const railKgPerM = lenM ? totalKg / lenM : 0;
if (h.railMaxKgPerM != null && railKgPerM > h.railMaxKgPerM + 1e-9) {
overloads.push({ frameIds: frames.map(f => f.id), residual: railKgPerM - h.railMaxKgPerM,
message: `Die Schiene trägt ${fmt(railKgPerM)} kg pro Meter (${fmt(totalKg)} kg auf ${fmt(lenM)} m), ` +
`erlaubt sind ${fmt(h.railMaxKgPerM)} kg pro Meter.` });
}
return { cordMaxKg: h.cordMaxKg, railMaxKgPerM: h.railMaxKgPerM, totalKg, railKgPerM,
unknownFrames: frames.filter(f => !(window.WandKind && WandKind.glued(f)) && WandRail.frameWeightKg(f, s) == null).map(f => f.name), overloads };
};
const _wrBeside = (slope, xCm, tol = 0) => { const by = slope ? Math.max(slope.from - xCm, xCm - slope.to) : 0; return by > Math.max(tol, 0.05) ? by : 0; };
WandRail.noRail = function (s, tol = 0) {
const slope = WandRail.slope(s);
return WandRail.cords(s).map(c => ({ c, by: _wrBeside(slope, c.xCm, tol) })).filter(q => q.by).map(({ c, by }) => ({ frameIds: [...new Set(c.hooks.map(h => h.frameId))], residual: by,
message: `Für das Seil von ${[...new Set(c.hooks.map(h => h.frameName))].join(', ')} gibt es keine Schiene (Gleiter bei ${WandUnits.formatLength(c.xCm, 1)} ab links): Dort ist die Decke tiefer. Schiene tiefer setzen oder Bild verschieben.` }));
};
WandRail.findIssues = function (s, tol = 0) {
s = s || window.state;
const railY = WandRail.get(s).railYCm;
const frames = s.frames || [];
const aboveRail = [], crossings = [], noRail = WandRail.noRail(s, tol);
for (const f of frames) {
const over = railY - f.y;
if (over > tol) aboveRail.push({ frameIds: [f.id], residual: over,
message: `${f.name} reicht ${over.toFixed(1)} cm über die Schiene.` });
}
for (const c of WandRail.cords(s)) {
const on = new Set(c.hooks.map(h => h.frameId));
for (const f of frames) {
if (on.has(f.id)) continue;
const inside = Math.min(c.xCm - f.x, f.x + f.width - c.xCm);        // how far the cord is inside the frame's width
const behind = Math.min(c.hooks[c.hooks.length - 1].y, f.y + f.height) - Math.max(railY, f.y);
if (inside > tol && behind > tol) {
const names = [...new Set(c.hooks.map(h => h.frameName))].join(', ');
crossings.push({ frameIds: [f.id, ...on], residual: inside,
message: `Das Seil von ${names} läuft hinter ${f.name} durch (bei ${c.xCm.toFixed(1)} cm ab links). ` +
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
const lines = [['Seil', 'Bild', 'Punkt', `Gleiter ab links (${u})`, `Haken ab Schiene (${u})`, `Seil mind. (${u})`, 'Last am Seil (kg)', 'Status', ...(warn ? ['Hinweis'] : [])].map(WandWorks.csvCell).join(';')];
for (const r of rows) {
lines.push([r.cord, r.frameName, r.point || '', ...[_wrNum(r.sliderCm, units), _wrNum(r.hookCm, units), _wrNum(r.cordMinCm, units), _wrKg(r)].map(t => t.replace('.', ',')),      // a table file: German spreadsheets take 60.5 for a date
r.measured ? 'gemessen' : 'nicht gemessen', ...(warn ? [off(r) ? 'Hier gibt es keine Schiene, die Decke ist dort tiefer' : ''] : [])].map(WandWorks.csvCell).join(';'));
}
return '\ufeff' + lines.join('\r\n') + '\r\n';
};
WandRail.sheetHtml = function (s, opts = {}) {
s = WandMounting.asMeasured(s || window.state);                   // as long as the wall was measured, that is the rail, too
const units = opts.units === 'imperial' ? 'imperial' : 'metric';
const u = units === 'imperial' ? 'in' : 'cm';
const esc = window.escHtml || (t => String(t));
const r = WandRail.get(s), cords = WandRail.cords(s), rows = WandRail.rows(s);
const issues = WandRail.findIssues(s), load = WandRail.load(s);
const kg = n => WandUnits.num(n, 1, true);
const warns = [...issues.noRail, ...issues.aboveRail, ...issues.crossings, ...load.overloads];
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
    <h2>Montageblatt Galerieschiene</h2>${s.wall.plannedWidth ? `\n    <p class="rail-sheet-warn"><strong>${esc(WandMounting.widthText(`${_wrNum(s.wall.width, units)} ${u}`, `${_wrNum(s.wall.plannedWidth, units)} ${u}`))}</strong></p>` : ''}
    <p>Wand ${_wrNum(s.wall.width, units)} × ${_wrNum(s.wall.height, units)} ${u} · Schiene ${where} ·
       ${cords.length} Seil${cords.length === 1 ? '' : 'e'} · ${(n => `${n} Bild${n === 1 ? '' : 'er'}`)((s.frames || []).filter(f => !(window.WandKind && WandKind.glued(f)) && !(window.WandLedge && WandLedge.under(f, s))).length)}</p>
    <ol>
      <li>Schiene montieren (Anleitung des Herstellers). Die Seile kommen ${where} aus der Schiene.${room}</li>
      <li>Gleiter einsetzen und auf „Gleiter ab links“ schieben — gemessen ab der linken Wandkante.</li>
      <li>Haken am Seil auf „Haken ab Schiene“ einstellen — gemessen von der Schiene nach unten bis zum Hakenpunkt.</li>
      <li>Seile mindestens so lang wie „Seil mind.“ wählen; der Rest hängt hinter dem untersten Bild.</li>
      <li>Bilder einhängen, mit der Wasserwaage prüfen, Haken nachstellen.</li>
    </ol>
    <table class="rail-sheet-table"><thead><tr><th>Seil</th><th>Bild</th><th>Gleiter ab links (${u})</th><th>Haken ab Schiene (${u})</th><th>Seil mind. (${u})</th><th>Last (kg)</th><th></th></tr></thead>
      <tbody>${body}</tbody></table>
    ${warns.length ? `<div class="rail-sheet-warn"><strong>Achtung:</strong><ul>${warns.map(i => `<li>${esc(i.message)}</li>`).join('')}</ul></div>` : ''}
    ${unmeasured ? '<p class="rail-sheet-warn">Bei „nicht gemessen“ ist die Position der Aufhängung am Rahmen geschätzt. Vor dem Einstellen am echten Rahmen nachmessen.</p>' : ''}
    <p class="rail-sheet-note rail-sheet-load">${limits.length
? `Geprüft gegen deine Angaben: ${limits.join(', ')}. Gesamtgewicht ${kg(load.totalKg)} kg.`
: 'Tragkraft nicht geprüft: Für Seil und Schiene ist keine Tragkraft eingetragen (Projekt → Wand → Aufhängung). Herstellerangaben beachten.'}
      ${load.unknownFrames.length ? ` Ohne Gewicht und darum nicht mitgerechnet: ${esc(load.unknownFrames.join(', '))}.` : ''}
      Auch die Befestigung der Schiene in der Wand muss das Gewicht tragen — das prüft die App nicht.</p>
  </div>`;
};
