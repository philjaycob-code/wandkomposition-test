// ============================================================
// WANDKOMPOSITION — Gallery rail hanging (Galerieschiene)
// ============================================================
// Two ways to put pictures on a wall:
//   'drill'  every hanger gets a hole (the default, everything before)
//   'rail'   a rail runs along the wall near the ceiling; cords hang from
//            sliders in the rail, each picture hangs on a hook on a cord
//
//   state.wall.hanging = { method: 'drill' | 'rail', railYCm,     (schema 10)
//                          cordMaxKg, railMaxKgPerM }            (schema 11)
//
// cordMaxKg: what ONE cord with its hook may carry; railMaxKgPerM: what the
// rail may carry per metre. Both come from the maker of the rail system and
// are null until the user enters them — the app never assumes a load limit.
// A frame's weight is frame.weightKg, else its type's weightKg, else unknown.
//
// railYCm is where the cords leave the rail, measured DOWN from the top
// edge of the wall (the wall's own coordinate system). In rail mode the
// frame's hanger points are hook points: a cord runs straight down from
// the rail at the hook's x. Hooks with the same x (± SHARE_TOL_CM) share
// one cord — that is how pictures are stacked on a rail.
//
// Pure functions of state; no DOM. UI in rail-ui.js.
// ============================================================

window.WandRail = window.WandRail || {};

WandRail.DEFAULT_RAIL_Y_CM = 3;
WandRail.SHARE_TOL_CM = 0.5;      // hooks closer than this hang on one cord
WandRail.METHODS = { drill: 'Bohren', rail: 'Galerieschiene' };

/** Clean a loaded hanging object. */
WandRail.sanitize = function (h, wall) {
  const H = wall && Number.isFinite(wall.height) ? wall.height : 1000;
  const method = h && h.method === 'rail' ? 'rail' : 'drill';
  const y = Number(h && h.railYCm);
  return { method, railYCm: Number.isFinite(y) ? Math.min(Math.max(0, y), H) : WandRail.DEFAULT_RAIL_Y_CM,
           cordMaxKg: WandRail.kg(h && h.cordMaxKg), railMaxKgPerM: WandRail.kg(h && h.railMaxKgPerM) };
};

WandRail.MAX_KG = 500;
/** A weight / load limit in kg: a positive number up to MAX_KG, else null. */
WandRail.kg = function (v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= WandRail.MAX_KG ? Math.round(n * 1000) / 1000 : null;
};

/** Weight of a frame in kg: its own, else its type's, else null (unknown). */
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

/** As it was measured, also below the end of a wall that is too low just now: for loading, and to spread when something else about it is changed. */
WandRail.kept = h => WandRail.sanitize(h, { height: 10000 });

WandRail.isRail = function (s) {
  return WandRail.get(s).method === 'rail';
};

/**
 * What is screwed to the wall all the same on a wall with a rail: its picture ledges (owner, 2026-12-27). The same wall as if only they and the
 * pictures standing on them were there, and nothing on cords: "Aufhängen" and the sheets with holes work with it and need to know no rail.
 * allFrames keeps every picture, so each is called by the number it has in the app. A drilled wall is given back as it is; null: a rail, no ledge.
 */
WandRail.toScrew = function (s) {
  if (!WandRail.isRail(s)) return s;
  const glued = f => !!window.WandKind && WandKind.glued(f);      // a poster is glued beside the cords
  if (!(window.WandLedge && WandLedge.list(s).length) && !s.frames.some(glued)) return null;
  return Object.assign(Object.create(Object.getPrototypeOf(s)), s, { wall: { ...s.wall, hanging: { ...s.wall.hanging, method: 'drill' } }, frames: s.frames.filter(f => glued(f) || WandLedge.under(f, s)), allFrames: s.frames });      // a parked wall keeps its way to the project (room.js root)
};

/**
 * Under a sloped ceiling "120 cm below the ceiling" is right at one place only (MR-1): there the rail is measured from the floor.
 * Null with a flat ceiling, else { floorCm, from, to }: its height, and between which places (cm from the left) the wall is high enough for it.
 */
WandRail.slope = function (s) {
  const wall = (s || window.state).wall, k = window.WandShape ? WandShape.slope(wall) : null;
  if (!k) return null;
  const y = WandRail.get(s).railYCm, r = WandShape.runs(wall), cut = run => run * (1 - Math.min(1, y / k.drop));      // the slope is lower than the rail over this stretch from the end
  return { floorCm: wall.height - y, from: r.left ? cut(r.left) : 0, to: r.right && cut(r.right) ? r.end - cut(r.right) : wall.width };
};

// Hook points of a frame, absolute on the wall (cm). Uses the same hanger
// positions as the drill points; `measured` says whether they are real.
function _wrHooks(f, s) {
  const mounts = typeof getFrameDrillMounts === 'function' ? getFrameDrillMounts(f, s) : [];
  const status = window.WandHardware ? WandHardware.frameStatus(f, s) : 'measured';
  return mounts.map((m, i) => ({ frameId: f.id, frameName: f.name, point: mounts.length > 1 ? i + 1 : null,
    x: f.x + m.x, y: f.y + m.y, measured: status === 'measured' }));
}

/**
 * The cords. One cord per distinct hook x, sorted left to right; hooks on
 * a cord sorted top to bottom.
 * @returns {{xCm, lengthCm, loadKg, unknownWeight, hooks:{frameId, frameName, point, x, y, fromRailCm, measured, loadKg}[]}[]}
 *   lengthCm = rail to the lowest hook (the cord must be at least this long)
 *   loadKg   = weight on the cord: a frame's weight is shared evenly by its
 *              hooks. Frames of unknown weight count 0 and set unknownWeight.
 */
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

/**
 * Load check against the limits the user entered (wall.hanging).
 * @returns {{cordMaxKg, railMaxKgPerM, totalKg, railKgPerM, unknownFrames:string[],
 *            overloads:object[]}}  overloads in the WandChecks failure shape.
 *   Frames of unknown weight are never counted as overload — they are
 *   listed in unknownFrames so the result can say what it does not cover.
 */
WandRail.load = function (s) {
  s = s || window.state;
  const h = WandRail.get(s), cords = WandRail.cords(s);
  const frames = s.frames || [];
  const fmt = n => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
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

// How far beside the rail a cord hangs under a sloped ceiling (cm). Half a millimetre is none: a cord just where the rail begins hangs on it.
const _wrBeside = (slope, xCm, tol = 0) => { const by = slope ? Math.max(slope.from - xCm, xCm - slope.to) : 0; return by > Math.max(tol, 0.05) ? by : 0; };

/** Cords for which there is no rail: under a sloped ceiling the wall is not everywhere as high as the rail hangs. */
WandRail.noRail = function (s, tol = 0) {
  const slope = WandRail.slope(s);
  return WandRail.cords(s).map(c => ({ c, by: _wrBeside(slope, c.xCm, tol) })).filter(q => q.by).map(({ c, by }) => ({ frameIds: [...new Set(c.hooks.map(h => h.frameId))], residual: by,
    message: `Für das Seil von ${[...new Set(c.hooks.map(h => h.frameName))].join(', ')} gibt es keine Schiene (Gleiter bei ${WandUnits.formatLength(c.xCm, 1)} ab links): Dort ist die Decke tiefer. Schiene tiefer setzen oder Bild verschieben.` }));
};

/**
 * Rail checks (only in rail mode):
 *   above-rail   a frame reaches above the rail, or a hook sits on / above it
 *   crossing     a cord runs behind a frame that does not hang on it
 *   no-rail      a cord at a place where the sloped ceiling is lower than the rail (DM-4)
 * @returns {{aboveRail:object[], crossings:object[], noRail:object[]}}  failures in the
 *   WandChecks shape {frameIds, residual, message}
 */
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

// ------------------------------------------------------------
// Rail mounting sheet and CSV (export modal, workflows 'rail' / 'railcsv')
// ------------------------------------------------------------

function _wrNum(cm, units) {
  const v = units === 'imperial' ? cm / 2.54 : cm;
  return (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
}

// Load on a cord for the tables: "3,2", "≥ 3,2" when a frame on it has no
// weight (the real load is higher), "" when nothing on it has a weight.
function _wrKg(r) {
  if (!(r.cordLoadKg > 0)) return '';
  return (r.cordUnknownWeight ? '≥ ' : '') + (Math.round(r.cordLoadKg * 10) / 10).toFixed(1).replace('.', ',');
}

/** One row per hook, cords left to right, hooks top to bottom. */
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
    lines.push([r.cord, r.frameName, r.point || '', _wrNum(r.sliderCm, units), _wrNum(r.hookCm, units), _wrNum(r.cordMinCm, units),
      _wrKg(r),
      r.measured ? 'gemessen' : 'nicht gemessen', ...(warn ? [off(r) ? 'Hier gibt es keine Schiene, die Decke ist dort tiefer' : ''] : [])].map(WandWorks.csvCell).join(';'));
  }
  return '\ufeff' + lines.join('\r\n') + '\r\n';
};

/** Printable HTML (shown in the print overlay, printed with the browser). */
WandRail.sheetHtml = function (s, opts = {}) {
  s = WandMounting.asMeasured(s || window.state);                   // as long as the wall was measured, that is the rail, too
  const units = opts.units === 'imperial' ? 'imperial' : 'metric';
  const u = units === 'imperial' ? 'in' : 'cm';
  const esc = window.escHtml || (t => String(t));
  const r = WandRail.get(s), cords = WandRail.cords(s), rows = WandRail.rows(s);
  const issues = WandRail.findIssues(s), load = WandRail.load(s);
  const kg = n => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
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
       ${cords.length} Seil${cords.length === 1 ? '' : 'e'} · ${(s.frames || []).length} Bilder</p>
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
