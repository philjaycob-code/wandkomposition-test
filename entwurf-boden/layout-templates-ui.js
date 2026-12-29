// ============================================================
// WANDKOMPOSITION — Composition templates: dialog and apply
// ============================================================
// Engine in layout-templates.js, catalogue in layout-templates-data.js.
// The dialog shows the templates for a number of pictures (3–15) as small
// drawings; "Anwenden" puts that many NEW frames on the wall at the exact
// template positions — one undo step. Nothing is tied together: no rules,
// no group. The frames are ordinary frames afterwards and can be resized,
// retyped, moved and constrained like any other.
// ============================================================

window.WandTemplatesUI = window.WandTemplatesUI || {};

WandTemplatesUI._state = { count: 5, gap: null, where: null, replace: false, level: false };      // where: null = not chosen yet; level: up a stair in one row

/** TVs and windows: pictures can be hung around them. */
WandTemplatesUI.centres = () => WandZones.list(state).filter(z => z.kind === 'window' || (z.kind === 'furniture' && z.furniture && z.furniture.model === 'tv'));

/** A template around an object: placed like place(), with what stands in the way. Null when it cannot reach around it. */
function _wtAround(id, zone, gapCm) {
  const t = WandTemplates.find(id), hung = WandTemplates.around(id, zone, { gapCm: gapCm > 0 ? gapCm : t.gapCm, distCm: zone.clearanceCm });
  if (!hung) return null;
  const f = hung.frames, m = WandTemplates.RULES.wallMarginCm, W = state.wall.width, H = state.wall.height, notes = [];
  const x = Math.min(...f.map(q => q.x)), y = Math.min(...f.map(q => q.y)), w = Math.max(...f.map(q => q.x + q.width)) - x, h = Math.max(...f.map(q => q.y + q.height)) - y;
  if (x < m || y < m || x + w > W - m || y + h > H - m) notes.push(`Braucht mehr Platz: ${y < m ? 'bis zur Decke' : y + h > H - m ? 'bis zum Boden' : 'neben dem Rand'} fehlt Raum.`);
  const others = WandZones.list(state).filter(z => z.id !== zone.id);
  const hit = WandZones.findIssues({ zones: others, frames: f.map((q, i) => ({ id: String(i), name: '', ...q, drillPoints: [] })), wall: state.wall }, 0.05).frameHits[0];
  if (hit) notes.push(`„${others.find(z => z.id === hit.zoneId).label}“ ist im Weg.`);
  return { template: t, gap: hung.gap, around: zone, placed: { x, y, w, h, fits: !notes.length, notes, frames: f } };
}

/**
 * Up a stair (stairs-ui.js): n pictures along the line of the step edges, each middle WandStairs.CENTRE_CM above it,
 * lifted where a lower edge would come nearer than the rule allows. level: one row, as high as the highest needs.
 * Portrait 4:5, 20 to 50 cm wide, whole cm: the largest that fits, along as much of the stair as has room
 * below the ceiling (at the top of a stair a wall often ends). Null when they do not fit along the stair.
 */
WandTemplatesUI.STAIRS = [3, 4, 5, 6, 7];
function _wtStairs(n, gapCm, level) {
  const sc = state.wall.staircase, W = state.wall.width, m = WandTemplates.RULES.wallMarginCm;
  if (!(window.WandStairs && WandStairs.on()) || !WandTemplatesUI.STAIRS.includes(n)) return null;
  const x1 = Math.max(m, Math.min(sc.startXcm, sc.endXcm)), x2 = Math.min(W - m, Math.max(sc.startXcm, sc.endXcm)), gap = gapCm > 0 ? gapCm : 15;
  const lowLeft = getStaircaseYAtX(x1) >= getStaircaseYAtX(x2);              // where the stair begins
  const lay = (w, run) => {
    const h = Math.round(w * 1.25), from = lowLeft ? x1 : x2 - run, start = from + (run - (n * w + (n - 1) * gap)) / 2;
    let f = Array.from({ length: n }, (_, i) => { const x = Math.round(start + i * (w + gap)); return { x, y: Math.round(getStaircaseYAtX(x + w / 2) - WandStairs.CENTRE_CM - h / 2), width: w, height: h }; });
    f = f.map(q => ({ ...q, y: q.y + Math.min(0, Math.floor(getDeltaToMoveFrameToStaircaseSafetyLine(q))) }));      // only ever up
    if (level) { const top = Math.min(...f.map(q => q.y)); f = f.map(q => ({ ...q, y: top })); }
    return f;
  };
  let frames = null;
  for (let w = 50; w >= 20 && !frames; w -= 5)                                // the largest size that fits; the stair from its foot
    for (let run = x2 - x1; run >= n * w + (n - 1) * gap; run -= 5) { const f = lay(Math.min(w, Math.floor((run - (n - 1) * gap) / n)), run); if (f.every(q => q.y >= m)) { frames = f; break; } }
  if (!frames) return null;
  const x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y)), notes = [];
  const zones = WandZones.list(state), hit = WandZones.findIssues({ zones, frames: frames.map((q, i) => ({ id: String(i), name: '', ...q, drillPoints: [] })), wall: state.wall }, 0.05).frameHits[0];
  if (hit) notes.push(`„${zones.find(z => z.id === hit.zoneId).label}“ ist im Weg.`);
  return { template: { id: `stairs-${n}`, name: 'Die Treppe hinauf', short: 'Treppe', count: n }, gap, stairs: true, level: !!level,
    placed: { x, y, w: Math.max(...frames.map(f => f.x + f.width)) - x, h: Math.max(...frames.map(f => f.y + f.height)) - y, fits: !notes.length, notes, frames } };
}

/** The drawing of pictures up a stair, with the line of the step edges. */
function _wtStairsThumb(p) {
  const ep = getStaircaseLineEndpoints(), fr = p.placed.frames, W = 168, H = 104, pad = 6;
  const x0 = Math.min(ep.x1, ep.x2, p.placed.x), x1 = Math.max(ep.x1, ep.x2, p.placed.x + p.placed.w), y0 = Math.min(p.placed.y, ep.y1, ep.y2), y1 = Math.max(ep.y1, ep.y2);
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)), X = v => (W - (x1 - x0) * s) / 2 + (v - x0) * s, Y = v => (H - (y1 - y0) * s) / 2 + (v - y0) * s;
  return `<svg class="tpl-thumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path class="tpl-stair" d="M${X(ep.x1).toFixed(1)} ${Y(ep.y1).toFixed(1)}L${X(ep.x2).toFixed(1)} ${Y(ep.y2).toFixed(1)}"/>` +
    fr.map(f => `<rect x="${X(f.x).toFixed(1)}" y="${Y(f.y).toFixed(1)}" width="${(f.width * s).toFixed(1)}" height="${(f.height * s).toFixed(1)}"/>`).join('') + '</svg>';
}

function _wtFmt(v) { return (Math.round(v * 10) / 10).toString().replace('.', ','); }

/** Options → placement of a template on the current wall. */
WandTemplatesUI.preview = function (id, opts = {}) {
  if (opts.stairs) return _wtStairs(Number(String(id).replace('stairs-', '')), opts.gapCm, opts.level);
  const t = WandTemplates.find(id);
  if (!t) return null;
  if (opts.aroundZoneId) {
    const zone = WandTemplatesUI.centres().find(z => z.id === opts.aroundZoneId);
    return zone ? _wtAround(id, zone, opts.gapCm) : null;
  }
  const lay = WandTemplates.layoutOf(t, opts.gapCm);
  const gap = lay.gap;
  const zone = opts.aboveZoneId ? WandZones.list(state).find(z => z.id === opts.aboveZoneId) : null;
  const R = WandTemplates.RULES;
  return { template: t, gap, placed: _wtUnderSlope(WandTemplates.place(lay, state.wall, zone
    ? { above: zone, aboveGapCm: R.aboveFurnitureCm, marginCm: R.wallMarginCm }
    : { centreHeightCm: WandCentreLine.get(state), marginCm: R.wallMarginCm }), zone) };
};

/** Under a sloped ceiling the whole group goes to the nearest place where nobody sticks out (SG-5), and not onto the furniture it hangs above. Where there is none it stays, and the message names them. */
function _wtUnderSlope(p, zone) {
  if (!p.fits || !window.WandShape || !WandShape.slope(state.wall)) return p;
  const roof = WandShape.both(), m = WandTemplates.RULES.wallMarginCm, lowest = (zone ? zone.y : roof.height) - m - p.h;
  const down = dx => Math.max(0, ...p.frames.map(f => Math.ceil((WandShape.needY({ ...f, x: f.x + dx }, roof) - f.y) * 10) / 10));
  if (!down(0) && p.x + p.w <= roof.width) return p;
  let best = null;
  for (let x = m; x <= roof.width - m - p.w + 1e-6; x += 1) {
    const dx = x - p.x, dy = down(dx), d = Math.hypot(dx, dy);
    if (p.y + dy <= lowest + 1e-6 && (!best || d < best.d)) best = { dx, dy, d };
  }
  if (!best) return p;
  const r = v => Math.round(v * 100) / 100;
  return { ...p, x: r(p.x + best.dx), y: r(p.y + best.dy), frames: p.frames.map(f => ({ ...f, x: r(f.x + best.dx), y: r(f.y + best.dy) })) };
}

/**
 * Put a template's frames on the wall. One undo step.
 * @param {string} id
 * @param {{gapCm?:number, aboveZoneId?:string, aroundZoneId?:string, replace?:boolean}} [opts]
 * @returns {object[]|null} the new frames, or null (unknown id / does not fit)
 */
WandTemplatesUI.apply = function (id, opts = {}) {
  const p = WandTemplatesUI.preview(id, opts);
  if (!p || !p.placed.fits) return null;
  if (!WandPlan.allowTemplate(id) || !WandPlan.allowFrames(p.placed.frames.length, opts.replace)) return null;
  const was = _framePlaces();
  if (opts.replace) {
    state.frames = [];
    state.constraints = [];
    state.groups = [];
  }
  const made = p.placed.frames.map((f, i) => {
    const fr = createFrame({
      name: `${p.template.short || p.template.name} ${i + 1}`,
      x: f.x, y: f.y, width: f.width, height: f.height,
      orientation: f.width > f.height ? 'landscape' : 'portrait',
      shape: f.width === f.height ? 'square' : 'rectangle',
      // A centred hanger a quarter down, at most 10 cm — a placeholder like any untyped frame's.
      mountOffset: Math.min(10, Math.round(f.height / 4)),
    });
    state.frames.push(fr);
    return fr;
  });
  state.selectedIds = made.map(f => f.id);
  if (typeof setEditMode === 'function') setEditMode('frames');
  applyAndCommit(made.map(f => f.id));                     // what they come to lie on is said with the button's message
  saveToHistory();
  refreshUI();
  _flyBack(was);
  return made;
};

function _wtThumb(t, gap) {
  const lay = WandTemplates.layoutOf(t, gap);
  const W = 168, H = 104, pad = 6, s = Math.min((W - 2 * pad) / lay.w, (H - 2 * pad) / lay.h);
  const ox = (W - lay.w * s) / 2, oy = (H - lay.h * s) / 2;
  return `<svg class="tpl-thumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">` +
    lay.frames.map(f => `<rect x="${(ox + f.x * s).toFixed(1)}" y="${(oy + f.y * s).toFixed(1)}" width="${(f.w * s).toFixed(1)}" height="${(f.h * s).toFixed(1)}"/>`).join('') +
    `</svg>`;
}

/** The drawing of a template around an object, with the object in it. */
function _wtAroundThumb(p) {
  const { x, y, w, h, frames } = p.placed, z = p.around, W = 168, H = 104, pad = 6, s = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h);
  const X = v => (W - w * s) / 2 + (v - x) * s, Y = v => (H - h * s) / 2 + (v - y) * s;
  return `<svg class="tpl-thumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><g class="tpl-object">${WandFurniture.frontSvg(z, X(z.x), Y(z.y), z.width * s, z.height * s)}</g>` +
    frames.map(f => `<rect x="${X(f.x).toFixed(1)}" y="${Y(f.y).toFixed(1)}" width="${(f.width * s).toFixed(1)}" height="${(f.height * s).toFixed(1)}"/>`).join('') + '</svg>';
}

/** "3× 40×30, 2× 30×30" */
function _wtSizes(frames) {
  const n = new Map();
  for (const f of frames) { const k = `${_wtFmt(f.width)}×${_wtFmt(f.height)}`; n.set(k, (n.get(k) || 0) + 1); }
  return [...n].map(([k, c]) => `${c}× ${k}`).join(', ');
}

/** The dialog's choice of place → options for preview() and apply(). */
function _wtPlace(where, level = WandTemplatesUI._state.level) {
  if (where === 'stairs') return { stairs: true, level };
  return where && where.startsWith('around:') ? { aroundZoneId: where.slice(7) } : { aboveZoneId: !where || where === 'wall' ? null : where };
}

/** Furniture pictures can hang over; on a ledge they stand. */
const _wtUnder = () => WandZones.list(state).filter(z => z.kind === 'furniture' && !(window.WandLedge && WandLedge.is(z)));

/**
 * Where the pictures go, which templates there are for that place, for which numbers, and the number that is shown. The dialog and
 * the cards of the sheet "Ideen" (home-ideas.js) ask the same; nothing is changed here.
 * @param {{where:?string, gap:?number, count:number, level:boolean}} st  where: null = the obvious place
 */
WandTemplatesUI.choice = function (st) {
  const centres = WandTemplatesUI.centres(), zones = _wtUnder(), tv = centres.find(z => z.kind === 'furniture'), stair = !!(window.WandStairs && WandStairs.on());
  const where = st.where === 'wall' || (st.where === 'stairs' && stair) || zones.some(z => z.id === st.where) || centres.some(z => `around:${z.id}` === st.where) ? st.where : null;
  // Zuhause: where a sofa stands, the pictures go over it (the same piece the first view names).
  const over = !tv && window.WandHang && WandHang.on() ? zones.find(z => z === WandHang.over()) : null;
  const place = where || (stair ? 'stairs' : tv ? `around:${tv.id}` : over ? over.id : 'wall');       // a stair or a TV is the obvious centre
  const opts = { gapCm: st.gap, ..._wtPlace(place, st.level) };
  const usable = place === 'stairs' ? WandTemplatesUI.STAIRS.map(n => WandTemplatesUI.preview(`stairs-${n}`, opts)).filter(Boolean).map(p => p.template)
    : place.startsWith('around:') ? WandTemplates.LIST.filter(t => WandTemplates.AROUND[t.id] && WandTemplatesUI.preview(t.id, opts)) : WandTemplates.LIST;
  const available = [...new Set(usable.map(t => t.count))].sort((a, b) => a - b);
  return { where, place, opts, usable, available, count: available.length && !available.includes(st.count) ? available[0] : st.count };
};

/** Short names for the cards, one line of 108 px; the whole name is said too. */
WandTemplatesUI.SHORT = { 'row-3': 'Reihe', 'column-3': 'Säule', 'symmetric-3': 'Grosse Mitte', 'anchor-stack-3': 'Gross mit zwei', 'grid-2x2': 'Raster 2 × 2', 'axis-cross-4': 'Kreuz', 'pinwheel-4': 'Windmühle',
  'anchor-stack-4': 'Gross mit drei', 'centre-line-row-5': 'Gestaffelt', 'anchor-satellites-5': 'Mitte mit vier', 'stair-5': 'Aufsteigend', 'ledge-5': 'Bilderleiste', 'l-shape-5': 'L-Form', 'edge-top-5': 'Oben bündig',
  'grid-2x3': 'Raster 2 × 3', 'grid-3x2': 'Raster 3 × 2', 'pyramid-6': 'Pyramide', 'around-void-6': 'Links, rechts', 'edge-bottom-6': 'Unten bündig', 'salon-7': 'Raute', 'anchor-satellites-7': 'Mitte mit sechs',
  'row-7': 'Reihe', 'stair-7': 'Aufsteigend', 'ledge-7': 'Zwei Leisten', 'grid-2x4': 'Raster 2 × 4', 'axis-horizontal-8': 'Mittelachse', 'mosaic-8': 'Block', 'around-void-8': 'Ring', 'grid-3x3': 'Raster 3 × 3',
  'salon-9': 'Wolke', 'symmetric-centre-9': 'Grosse Mitte', 'grid-2x5': 'Raster 2 × 5', 'pyramid-10': 'Pyramide', 'mosaic-10': 'Mit Hauptbild', 'staggered-11': 'Versetzt', 'mosaic-11': 'Block', 'around-void-11': 'Bogen',
  'grid-3x4': 'Raster 3 × 4', 'grid-4x3': 'Raster 4 × 3', 'mosaic-12': 'Block', 'anchor-in-grid-13': 'Mit Hauptbild', 'salon-13': 'Oval', 'around-void-14': 'Ring', 'axis-horizontal-14': 'Mittelachse',
  'grid-3x5': 'Raster 3 × 5', 'mosaic-15': 'Block', 'salon-15': 'Linse' };

/**
 * The places there are templates for here, in short words: [[where, text], …]. More than one of a kind: each by its name.
 */
WandTemplatesUI.places = function () {
  const under = _wtUnder(), centres = WandTemplatesUI.centres(), tvs = centres.filter(z => z.kind === 'furniture'), panes = centres.filter(z => z.kind === 'window');
  const some = w => WandTemplatesUI.choice({ ...WandTemplatesUI._state, where: w }).usable.length > 0, round = (list, one) => list.map(z => [`around:${z.id}`, list.length > 1 ? `Um „${z.label}“` : one]).filter(([w]) => some(w));
  return [['wall', 'Freie Wand'], ...(window.WandStairs && WandStairs.on() && some('stairs') ? [['stairs', 'Treppe hinauf']] : []),
    ...under.map(z => [z.id, under.length > 1 ? `Über „${z.label}“` : 'Über dem Möbel']), ...round(tvs, 'Um den Fernseher'), ...round(panes, 'Um das Fenster')];
};

/**
 * The templates as cards: place, gap and number as the page and the dialog have them; nothing chosen = the obvious place and each
 * template's own gap. Has the place no template (a stair too short), the free wall is taken.
 */
WandTemplatesUI.cards = function () {
  const st = WandTemplatesUI._state, ask = where => WandTemplatesUI.choice({ where, gap: st.gap, level: false, count: st.count });
  let c = ask(st.where);
  if (!c.usable.length) c = ask('wall');
  const list = c.usable.filter(t => t.count === c.count).map(t => {
    const p = WandTemplatesUI.preview(t.id, c.opts), { fits, notes } = p.placed, up = c.place === 'stairs';
    return { id: t.id, name: up ? 'Treppe hinauf' : WandTemplatesUI.SHORT[t.id] || t.name, full: t.name, fits, locked: !WandPlan.hasTemplate(t.id), notes: notes.join(' '),
      why: fits ? '' : c.place !== 'wall' && notes.some(n => n.endsWith('im Weg.')) ? 'Etwas im Weg' : p.around ? 'Zu wenig Platz' : 'Wand zu klein',
      look: up ? _wtStairsThumb(p) : p.around ? _wtAroundThumb(p) : _wtThumb(t, p.gap) };
  });
  return { list, count: c.count, available: c.available, place: c.place };
};

/** Another number of pictures, in the dialog and on the cards: the next one there are templates for. */
WandTemplatesUI.step = function (by) {
  const { count, available } = WandTemplatesUI.cards(), to = available[available.indexOf(count) + by];
  if (to) WandTemplatesUI._state.count = to;
  return !!to;
};

/** A tap on a card: new frames, one step back. It never replaces what hangs there: that is chosen in the dialog alone. */
WandTemplatesUI.hang = function (id) {
  const { place } = WandTemplatesUI.cards(), made = WandTemplatesUI.apply(id, { gapCm: WandTemplatesUI._state.gap, ..._wtPlace(place, false), replace: false });
  if (made) _wtSaid(made, 0);
  return made;
};
const _wtSaid = (made, old) => WandImagePool.showUndoToast((old ? (old === 1 ? 'Die Vorlage ersetzt das bisherige Bild.' : `Die Vorlage ersetzt die ${old} bisherigen Bilder.`) : `Vorlage mit ${made.length} Bildern gesetzt.`) + (_tooHigh(made) && ` ${_tooHigh(made)}`), () => undo(), 9000);

WandTemplatesUI._render = function () {
  const st = WandTemplatesUI._state;
  const counts = document.getElementById('tpl-counts'), list = document.getElementById('tpl-list');
  if (!counts || !list) return;
  const centres = WandTemplatesUI.centres(), zones = _wtUnder(), stair = !!(window.WandStairs && WandStairs.on());
  const { where: chosen, place, usable, available, count } = WandTemplatesUI.choice(st), around = place.startsWith('around:'), up = place === 'stairs';
  st.where = chosen; st.count = count;
  WandTemplatesUI._place = place;
  counts.innerHTML = available.map(n => `<option value="${n}">${n} Bilder</option>`).join('');
  counts.value = String(st.count);

  const where = document.getElementById('tpl-where');
  where.innerHTML = (stair ? `<option value="stairs">Die Treppe hinauf · Mitte ${WandStairs.CENTRE_CM} cm über den Stufen</option>` : '') + centres.map(z => `<option value="around:${escHtml(z.id)}">Rund um „${escHtml(z.label)}“ · mindestens ${_wtFmt(z.clearanceCm)} cm Abstand</option>`).join('') +
    `<option value="wall">Freie Wand · Mitte der Gruppe auf ${WandUnits.formatLength(WandCentreLine.get(state), 0)}</option>` +
    zones.map(z => `<option value="${escHtml(z.id)}">Über „${escHtml(z.label)}“ · ${WandTemplates.RULES.aboveFurnitureCm} cm darüber</option>`).join('');
  where.value = place;
  const rep = document.getElementById('tpl-replace');
  rep.checked = st.replace;
  rep.closest('label').style.display = state.frames.length ? '' : 'none';
  const lvl = document.getElementById('tpl-level');
  if (lvl) { lvl.checked = st.level; lvl.closest('label').hidden = !up; }
  const gapIn = document.getElementById('tpl-gap');
  // In the unit it is read in: 5.1 (cm) in the field of a project in inches came back as 13 cm.
  gapIn.dataset.figure = ''; gapIn.inputMode = WandUnits.tape() ? 'text' : 'decimal';
  gapIn.closest('label').querySelector('span').textContent = `Abstand (${WandUnits.fieldUnit()})`;
  if (WandUnits.isImperial() && st.gap) WandUnits.setInputValue(gapIn, st.gap); else gapIn.value = st.gap ? _wtFmt(st.gap) : '';

  if (up) {                                                                   // up a stair: one drawing for the chosen number
    const p = usable.length ? WandTemplatesUI.preview(`stairs-${st.count}`, { gapCm: st.gap, ..._wtPlace(place) }) : null, pl = p && p.placed;
    list.innerHTML = !p ? '<li class="zone-empty">Die Treppe ist zu kurz für drei Bilder. Wähle „Freie Wand“.</li>' : `<li class="tpl-item" data-template-id="${p.template.id}">
      ${_wtStairsThumb(p)}
      <div class="tpl-body">
        <div class="ikea-name">Die Treppe hinauf</div>
        <div class="ikea-meta">${st.count}× ${_wtFmt(pl.frames[0].width)} × ${_wtFmt(pl.frames[0].height)} cm · ${p.level ? 'in einer Reihe' : 'stufenweise mit der Treppe'}</div>
        ${pl.notes.length ? `<div class="tpl-note${pl.fits ? '' : ' is-bad'}">${escHtml(pl.notes.join(' '))}</div>` : ''}
        <details class="tpl-more"><summary>Mehr dazu</summary>
          <p>Jede Bildmitte etwa ${WandStairs.CENTRE_CM} cm über der Stufe darunter; wo eine Unterkante zu nah käme, hängt das Bild höher. Faustregel, keine Norm.</p>
          <p>Abstand ${_wtFmt(p.gap)} cm. Waagrecht in einer Reihe wirkt ruhiger, braucht aber mehr Höhe.</p>
        </details>
      </div>
      <button type="button" class="btn btn-small btn-secondary" data-action="apply"${pl.fits ? '' : ' disabled'}>Anwenden</button>
    </li>`;
    return;
  }
  list.innerHTML = !usable.length ? '<li class="zone-empty">Dafür reicht keine Vorlage. Wähle „Freie Wand“.</li>' : usable.filter(t => t.count === st.count).map(t => {
    const has = WandPlan.hasTemplate(t.id);
    const p = WandTemplatesUI.preview(t.id, { gapCm: st.gap, ..._wtPlace(place) });
    const pl = p.placed;
    return `<li class="tpl-item${has ? '' : ' is-locked'}" data-template-id="${escHtml(t.id)}">
      ${around ? _wtAroundThumb(p) : _wtThumb(t, p.gap)}
      <div class="tpl-body">
        <div class="ikea-name">${escHtml(t.name)}</div>
        <div class="ikea-meta">${_wtFmt(pl.w)} × ${_wtFmt(pl.h)} cm · ${escHtml(t.character)}</div>
        ${pl.notes.length ? `<div class="tpl-note${pl.fits ? '' : ' is-bad'}">${escHtml(pl.notes.join(' '))}</div>` : ''}
        <details class="tpl-more"><summary>Mehr dazu</summary>
          <p>${around ? `Berechnet für „${escHtml(p.around.label)}“ (${_wtFmt(p.around.width)} × ${_wtFmt(p.around.height)} cm), mit üblichen Bildformaten.` : escHtml(t.description)}</p>
          <p>${around ? _wtSizes(pl.frames) : escHtml(t.sizes)}, Abstand ${_wtFmt(p.gap)} cm${around || t.gapAdjustable ? '' : ' (fest)'}</p>
          <p>${around ? 'Eigene Berechnung, keine Regel aus der Galeriepraxis' : `Passt: ${escHtml(t.suits)} · ${escHtml(t.evidence)}`}</p>
        </details>
      </div>
      <button type="button" class="btn btn-small btn-secondary" data-action="apply"${pl.fits || !has ? '' : ' disabled'}>${has ? 'Anwenden' : 'Mit Pass'}</button>
    </li>`;
  }).join('');
};

WandTemplatesUI.open = function () {
  const ov = document.getElementById('templates-overlay');
  if (!ov) return;
  document.getElementById('btn-tpl-band').hidden = !(window.WandRoom && WandRoom.row(state, state.activeWallId));      // room-ui.js
  WandTemplatesUI._render();
  ov.style.display = 'flex';
};

WandTemplatesUI.close = function () {
  const ov = document.getElementById('templates-overlay');
  if (ov) ov.style.display = 'none';
  if (window.WandIdeas) WandIdeas.draw();                       // the cards behind it follow the number chosen here
};

(function initTemplatesUI() {
  const btn = document.getElementById('btn-templates');
  if (!btn) return;
  const st = WandTemplatesUI._state;
  btn.addEventListener('click', () => WandTemplatesUI.open());
  document.getElementById('btn-templates-close').addEventListener('click', () => WandTemplatesUI.close());
  document.getElementById('btn-tpl-band').addEventListener('click', () => { WandTemplatesUI.close(); WandRoomUI.openSheet({ mode: 'band' }); });
  document.getElementById('tpl-counts').addEventListener('change', e => { st.count = Number(e.target.value); WandTemplatesUI._render(); });
  document.getElementById('tpl-where').addEventListener('change', e => { st.where = e.target.value; WandTemplatesUI._render(); });
  document.getElementById('tpl-replace').addEventListener('change', e => { st.replace = e.target.checked; });
  document.getElementById('tpl-level')?.addEventListener('change', e => { st.level = e.target.checked; WandTemplatesUI._render(); });
  document.getElementById('tpl-gap').addEventListener('change', e => {
    const v = WandUnits.parseNumberInput(e.target.value), typed = e.target.value.trim() !== '';
    if (typed && !(v >= 0.95 && v <= 30)) {                              // said; it used to be each template's own gap without a word
      showRuleToast(`Der Abstand muss zwischen ${WandUnits.screenLength(1)} und ${WandUnits.screenLength(30)} liegen.`);
      e.target.value = !st.gap ? '' : WandUnits.isImperial() ? WandUnits.formatInputValue(st.gap) : _wtFmt(st.gap);
      return;
    }
    const gap = typed ? v : null;                                       // empty = each template's own gap
    // Unchanged (the field only lost focus): do not rebuild the list — a
    // rebuild between mouse-down and mouse-up would swallow the click on "Anwenden".
    if (gap === st.gap) return;
    st.gap = gap;
    WandTemplatesUI._render();
  });
  document.getElementById('tpl-list').addEventListener('click', e => {
    const li = e.target.closest('.tpl-item');
    if (!li || !e.target.closest('[data-action="apply"]')) return;
    if (!WandPlan.allowTemplate(li.dataset.templateId)) return;   // before the question below
    const home = !!(window.WandHome && WandHome.on()), old = st.replace ? state.frames.length : 0;
    if (old && !home) { WandDialogs.confirm(`Alle ${state.frames.length} bestehenden Bilder und ihre Regeln durch die Vorlage ersetzen?`, { ok: 'Vorlage anwenden' }, () => _wtApplyNow(li, home, old)); return; }
    _wtApplyNow(li, home, old);
  });
  function _wtApplyNow(li, home, old) {
    const made = WandTemplatesUI.apply(li.dataset.templateId,
      { gapCm: st.gap, ..._wtPlace(WandTemplatesUI._place), replace: st.replace });
    if (!made) return;
    WandTemplatesUI.close();
    if (home) _wtSaid(made, old);
    else showRuleToast(`${made.length} Bilder nach Vorlage gesetzt. Grössen und Positionen sind frei änderbar; Rückgängig nimmt alles zurück.`);
  }
})();
