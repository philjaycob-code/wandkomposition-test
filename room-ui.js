// ============================================================
// WANDKOMPOSITION — Walls around the corner: what one sees and taps
// ============================================================
// (room.js holds the data and the geometry; docs/ROOM_PLAN.md the reasons.)
//
// In the plan:   the neighbours of the open wall lie beside it at the same
//                scale, paler; a tap opens one. Between two walls a seam
//                with the corner's angle. On a free side of the open wall a
//                "+" to join another wall.
// Beside it:     "Ganzer Raum" / "Diese Wand" and a small floor plan of the
//                room (walls, furniture, pictures) to see where one is.
// One sheet:     join a wall (width, height, corner) or change a corner.
//                Nobody has a protractor: the angle comes from one length.
//
// The open wall is drawn by render() as always; this file adds to it and
// never draws it. Joining and separating are not undo steps yet (R5).
// ============================================================

window.WandRoomUI = window.WandRoomUI || {};

WandRoomUI._whole = null;          // null: decide by the window's width
WandRoomUI._sheet = null;          // what the sheet is doing: { mode: 'join'|'corner', side, wallId }

/** Show all walls of the row (true) or fit the open one. */
WandRoomUI.whole = () => (WandRoomUI._whole == null ? innerWidth > 760 : WandRoomUI._whole);

/** The open wall's row laid flat, relative to the open wall's top left corner (cm). Null without a row. */
WandRoomUI.flat = function () {
  if (!window.WandRoom || !WandRoom.row(state, state.activeWallId)) return null;
  const all = WandRoom.unfold(state, state.activeWallId), me = all.find(u => u.wallId === state.activeWallId);
  return all.map(u => ({ ...u, x: u.x - me.x, y: u.y - me.y, open: u === me }));
};

/** What "fit" has to show (cm, relative to the open wall), for computeFitView. Null: the open wall. */
WandRoomUI.fitBox = function () {
  const flat = WandRoomUI.whole() ? WandRoomUI.flat() : null;
  if (!flat) return null;
  const x = Math.min(...flat.map(u => u.x)), y = Math.min(...flat.map(u => u.y));
  return { x, y, width: Math.max(...flat.map(u => u.x + u.width)) - x, height: Math.max(...flat.map(u => u.y + u.height)) - y };
};

function _ruWall(id) { return WandWalls.list(state).find(w => w.id === id); }
const _ruNum = v => String(+(+v).toFixed(2));

/** One parked wall as it looks, in its own centimetres. */
function _ruLook(u) {
  const d = WandRoom.stateOf(state, u.wallId), home = window.WandHome && WandHome.on();
  let out = `<rect width="${u.width}" height="${u.height}" fill="${window.WandHome ? WandHome.wallFill() : '#fdfbf5'}"/>`;
  const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
  for (const z of WandZones.list(d).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
    out += home ? WandFurniture.frontSvg(z, z.x, z.y, z.width, z.height)
      : `<rect x="${_ruNum(z.x)}" y="${_ruNum(z.y)}" width="${_ruNum(z.width)}" height="${_ruNum(z.height)}" fill="#e4ddd1" stroke="#cfc5b5" stroke-width="0.6"/>`;
  }
  d.frames.forEach((f, i) => {
    const id = `rn-${u.wallId}-${i}`, imageId = _vcImageId(f), round = f.shape === 'circle' || f.shape === 'oval';
    const url = (imageId && window.WandLocalImages && WandLocalImages.getCachedObjectUrl(imageId)) || f.imageDataUrl || f.thumbnailDataUrl || null;
    const shape = a => round ? `<ellipse cx="${_ruNum(f.x + f.width / 2)}" cy="${_ruNum(f.y + f.height / 2)}" rx="${_ruNum(f.width / 2)}" ry="${_ruNum(f.height / 2)}" ${a}/>`
      : `<rect x="${_ruNum(f.x)}" y="${_ruNum(f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}" ${a}/>`;
    out += url ? `<clipPath id="${id}">${shape('')}</clipPath><image href="${escHtml(url)}" x="${_ruNum(f.x)}" y="${_ruNum(f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>` : shape('fill="#fff"');
    out += shape('fill="none" stroke="#2b2b2b" stroke-width="1.4"');
  });
  return out + `<rect class="room-veil" width="${u.width}" height="${u.height}"/>`;
}

/** Drawn before the open wall: its neighbours. */
WandRoomUI.behind = function () {
  const flat = WandRoomUI.flat();
  if (!flat) return '';
  const k = state.view.pxPerCm * state.view.zoom;
  return flat.filter(u => !u.open).map(u => {
    const p = toSvg(u.x, u.y), w = _ruWall(u.wallId);
    return `<g class="room-neighbour" data-room-wall="${escHtml(u.wallId)}" role="button" tabindex="0" aria-label="${escHtml(`Wand ${u.letter}, ${w.name}, öffnen`)}">
      <g transform="translate(${_ruNum(p.x)} ${_ruNum(p.y)}) scale(${k})">${_ruLook(u)}</g>
      <rect x="${_ruNum(p.x)}" y="${_ruNum(p.y)}" width="${_ruNum(u.width * k)}" height="${_ruNum(u.height * k)}" fill="none" stroke="#8b8e99" stroke-width="1.5"/></g>`;
  }).join('');
};

/** Drawn last: letters, seams with their angle, and "+" on the free sides. */
WandRoomUI.front = function () {
  if (!window.WandRoom || (window.Wand3D && Wand3D.active)) return '';
  const flat = WandRoomUI.flat(), k = state.view.pxPerCm * state.view.zoom, W = state.wall.width, H = state.wall.height;
  let out = '';
  for (const u of flat || []) {
    const p = toSvg(u.x, u.y), w = _ruWall(u.wallId);
    out += `<text class="room-letter${u.open ? ' is-open' : ''}" x="${_ruNum(p.x + (u === flat[0] ? 2 : 32))}" y="${_ruNum(p.y - 9)}"><tspan class="room-letter-big">${u.letter}</tspan>  ${escHtml(w.name)}</text>`;
    if (u.corner == null || u === flat[flat.length - 1]) continue;                 // the closing corner has no seam in the flat view
    const x = p.x + u.width * k, top = Math.min(p.y, toSvg(0, flat[flat.indexOf(u) + 1].y).y), text = `${_ruNum(u.corner)}°`;
    out += `<g class="room-seam" data-room-seam="${escHtml(u.wallId)}" role="button" tabindex="0" aria-label="${escHtml(`Ecke zwischen ${u.letter} und ${flat[flat.indexOf(u) + 1].letter}, ${text}, ändern`)}">
      <line x1="${_ruNum(x)}" y1="${_ruNum(top - 4)}" x2="${_ruNum(x)}" y2="${_ruNum(p.y + u.height * k + 6)}"/>
      <rect x="${_ruNum(x - 24)}" y="${_ruNum(top - 34)}" width="48" height="24" rx="12"/><text x="${_ruNum(x)}" y="${_ruNum(top - 17.5)}" text-anchor="middle">${text}</text></g>`;
  }
  if (flat && flat[0].wallId !== state.activeWallId && flat[flat.length - 1].wallId !== state.activeWallId) return out;
  if (state.drag || (window.getEditMode && getEditMode() === 'zones') || state.wall.type === 'staircase') return out;
  const row = WandRoom.row(state, state.activeWallId);
  if (row && (row.closed || row.wallIds.length >= WandRoom.MAX_WALLS) && !WandRoomUI.canClose()) return out;
  const near = WandRoom.neighbours(state, state.activeWallId), o = toSvg(0, 0), y = o.y + H * k / 2;
  const wide = document.getElementById('svg-wrapper').clientWidth, d = 30;
  // Outside the wall where there is room for it, else just inside its edge (phones).
  const place = x => Math.min(wide - 24, Math.max(24, x));
  for (const [side, x, label] of [['left', place(o.x - d), 'Wand links anfügen'], ['right', place(o.x + W * k + d), 'Wand rechts anfügen']]) {
    if (near[side]) continue;
    out += `<g class="room-add" data-room-add="${side}" role="button" tabindex="0" aria-label="${label}"><title>${label}</title><circle cx="${_ruNum(x)}" cy="${_ruNum(y)}" r="17"/><path d="M${_ruNum(x - 7)} ${_ruNum(y)}h14M${_ruNum(x)} ${_ruNum(y - 7)}v14"/></g>`;
  }
  return out;
};

WandRoomUI.canClose = function () { const r = WandRoom.row(state, state.activeWallId); return !!r && !r.closed && r.wallIds.length >= 3; };

/** Open a wall of the row. The walls stay where they are on screen; fitted to one wall, the view glides to the new one. */
WandRoomUI.open = function (id) {
  const flat = WandRoomUI.flat(), u = flat && flat.find(q => q.wallId === id);
  if (!u || u.open || !WandWalls.switchTo(state, id)) return false;
  const k = state.view.pxPerCm * state.view.zoom, fitted = state.view.userAdjusted === false;
  cancelCameraAnimation();
  state.view.panX += u.x * k; state.view.panY += u.y * k;
  if (state.ui) state.ui.selectedZoneId = null;
  _afterVariantSwap();
  if (fitted) { if (WandRoomUI.whole()) Object.assign(state.view, computeFitView()); else animateViewTo(computeFitView()); }
  refreshUI();
  return true;
};

WandRoomUI.setWhole = function (on) {
  WandRoomUI._whole = !!on;
  animateViewTo(computeFitView());
  WandRoomUI.update();
};

// ---- Floor plan --------------------------------------------

/** The room from above: walls, furniture, pictures. The open wall is blue. */
WandRoomUI.mapSvg = function (size = 104) {
  const plan = WandRoom.plan(state, state.activeWallId), pts = plan.flatMap(w => [w.at, w.end]);
  const items = plan.map(w => WandRoom.items(state, w.wallId).map(i => ({ kind: i.kind, poly: WandRoom.footprint(w, i.kind === 'picture' ? { ...i, depth: Math.max(i.depth, 5) } : i).poly })));
  for (const list of items) for (const i of list) if (i.kind === 'furniture') pts.push(...i.poly);
  const xs = pts.map(p => p[0]), ys = pts.map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
  const pad = Math.max(w, h) * 0.14, t = Math.max(w, h) / size, P = p => `${_ruNum(p[0])},${_ruNum(-p[1])}`;
  let out = `<svg viewBox="${_ruNum(x0 - pad)} ${_ruNum(y0 - pad)} ${_ruNum(w + 2 * pad)} ${_ruNum(h + 2 * pad)}" width="${_ruNum(size * (w + 2 * pad) / (Math.max(w, h) + 2 * pad))}" height="${_ruNum(size * (h + 2 * pad) / (Math.max(w, h) + 2 * pad))}" role="group" aria-label="Grundriss des Raums">`;
  plan.forEach((wl, n) => { for (const i of items[n]) out += `<polygon points="${i.poly.map(P).join(' ')}" class="room-map-${i.kind}"/>`; });
  plan.forEach(wl => {
    const open = wl.wallId === state.activeWallId, m = [(wl.at[0] + wl.end[0]) / 2 - wl.out[0] * 9 * t, (wl.at[1] + wl.end[1]) / 2 - wl.out[1] * 9 * t];
    out += `<g data-room-wall="${escHtml(wl.wallId)}" class="room-map-wall${open ? ' is-open' : ''}" role="button" tabindex="0" aria-label="${escHtml(`Wand ${wl.letter}${open ? ', geöffnet' : ' öffnen'}`)}"${open ? ' aria-current="true"' : ''}>
      <line x1="${_ruNum(wl.at[0])}" y1="${_ruNum(-wl.at[1])}" x2="${_ruNum(wl.end[0])}" y2="${_ruNum(-wl.end[1])}" stroke-width="${_ruNum(16 * t)}" class="room-map-hit"/>
      <line x1="${_ruNum(wl.at[0])}" y1="${_ruNum(-wl.at[1])}" x2="${_ruNum(wl.end[0])}" y2="${_ruNum(-wl.end[1])}" stroke-width="${_ruNum((open ? 4 : 2.5) * t)}"/>
      <text x="${_ruNum(m[0])}" y="${_ruNum(-m[1] + 4 * t)}" text-anchor="middle" font-size="${_ruNum(11 * t)}">${wl.letter}</text></g>`;
  });
  return out + '</svg>';
};

/** Toolbar button and floor plan follow the state. Called from render(). */
WandRoomUI.update = function () {
  const btn = document.getElementById('btn-room-view'), map = document.getElementById('room-map');
  if (!btn) return;
  const row = window.WandRoom && WandRoom.row(state, state.activeWallId), in3d = window.Wand3D && Wand3D.active;
  btn.hidden = !row || in3d; map.hidden = !row || in3d;
  if (!row) { map._key = null; return; }
  const whole = WandRoomUI.whole(), text = whole ? 'Diese Wand' : 'Ganzer Raum';
  if (btn.lastChild.textContent !== text) btn.lastChild.textContent = text;
  btn.setAttribute('aria-pressed', String(whole));
  if (state.drag) return;                                                        // the map waits until the picture is let go
  const key = JSON.stringify([row, state.activeWallId, state.frames.map(f => [f.x, f.width, f.y]), WandZones.list(state).map(z => [z.x, z.width, z.kind]), state.wall.width]);
  if (map._key !== key) { map._key = key; map.innerHTML = WandRoomUI.mapSvg(); }
};

// ---- The sheet ---------------------------------------------

const _RU_CORNERS = [
  [90, 'Zimmerecke', 'M4 6h20v20'], [270, 'Vorsprung', 'M4 26h12V6'], [135, 'Schräg', 'M3 9h14l10 10v7'], [0, 'Anderer Winkel', 'M5 25 25 25M5 25 19 7'],
];
function _ruCornerFields(angle) {
  const known = _RU_CORNERS.some(c => c[0] === angle), a = angle || 90;
  return `<fieldset class="room-corners"><legend>Die Ecke</legend>
    <div class="room-corner-list">${_RU_CORNERS.map(([deg, name, d]) => `<label><input type="radio" name="room-corner" value="${deg}"${(deg === a && known) || (!deg && !known) ? ' checked' : ''}><svg viewBox="0 0 30 30" aria-hidden="true"><path d="${d}"/></svg><span>${name}${deg ? `<small>${deg}°</small>` : ''}</span></label>`).join('')}</div>
    <div class="room-other" id="room-other"${known ? ' hidden' : ''}>
      <p>Markiere an beiden Wänden <b>100 cm</b> ab der Ecke und miss von Marke zu Marke.</p>
      <div class="room-other-row"><label>Von Marke zu Marke<span><input type="number" id="room-chord" inputmode="decimal" step="0.1" min="50" max="200" value="${known ? '' : _ruNum(WandRoom.chordFromAngle(a))}"> cm</span></label>
        <label>oder der Winkel<span><input type="number" id="room-angle" inputmode="decimal" step="0.5" min="30" max="330" value="${known ? '' : a}"> °</span></label></div>
      <label class="room-check"><input type="checkbox" id="room-outside"${a > 180 ? ' checked' : ''}> Die Ecke springt in den Raum vor</label>
      <p class="room-says" id="room-says" role="status"></p>
    </div></fieldset>`;
}
/** The angle the sheet shows now, or null. */
function _ruAngle() {
  const picked = +document.querySelector('input[name="room-corner"]:checked').value;
  return picked || WandRoom.cleanAngle(document.getElementById('room-angle').value);
}

WandRoomUI.openSheet = function (what) {
  const box = document.getElementById('room-body'), title = document.getElementById('room-title'), letter = id => WandRoom.letter(state, id);
  WandRoomUI._sheet = what;
  if (what.mode === 'join') {
    const me = WandWalls.active(state), row = me && WandRoom.row(state, me.id);      // no rooms yet: they begin when the wall is joined
    const free = !me ? [] : WandWalls.wallsOf(state, me.roomId).filter(w => w.id !== me.id && !WandRoom.row(state, w.id) && WandRoom.joinable(state, w.id));
    const far = WandRoomUI.canClose() ? row.wallIds[what.side === 'left' ? row.wallIds.length - 1 : 0] : null;
    const full = row && row.wallIds.length >= WandRoom.MAX_WALLS;
    title.innerHTML = `Wand <i>${what.side === 'left' ? 'links' : 'rechts'}</i> anfügen`;
    box.innerHTML = `<label class="room-field">Welche Wand?<select id="room-which">${full ? '' : '<option value="">Neue Wand</option>'}${full ? '' : free.map(w => `<option value="${escHtml(w.id)}">${escHtml(w.name)}</option>`).join('')}${far ? `<option value="${escHtml(far)}">Wand ${letter(far)} (${escHtml(_ruWall(far).name)}): der Raum schliesst sich</option>` : ''}</select></label>
      <div class="room-size" id="room-size"><label class="room-field">Breite<span><input type="number" id="room-width" inputmode="decimal" step="0.1" min="1"> ${WandUnits.unitLabel()}</span></label>
        <label class="room-field">Höhe<span><input type="number" id="room-height" inputmode="decimal" step="0.1" min="1" value="${_ruNum(WandUnits.cmToDisplay(state.wall.height))}"> ${WandUnits.unitLabel()}</span></label></div>
      <p class="room-hint" id="room-size-hint">Miss die Breite von Ecke zu Ecke, auf der Höhe, auf der die Bilder hängen.</p>
      ${_ruCornerFields(90)}<p class="room-bad" id="room-bad" role="alert" hidden></p>
      <div class="room-acts"><button type="button" class="btn btn-primary" id="btn-room-apply">Anfügen</button></div>`;
  } else {
    const row = WandRoom.row(state, what.wallId), i = row.wallIds.indexOf(what.wallId), other = row.wallIds[i + 1];
    title.innerHTML = `Ecke <i>${letter(what.wallId)} | ${letter(other)}</i>`;
    box.innerHTML = `${_ruCornerFields(row.corners[i])}<p class="room-bad" id="room-bad" role="alert" hidden></p>
      <div class="room-acts"><button type="button" class="btn btn-primary" id="btn-room-apply">Übernehmen</button>
        ${[what.wallId, other].filter(id => { const k = row.wallIds.indexOf(id); return row.closed || k === 0 || k === row.wallIds.length - 1 || row.wallIds.length === 2; }).map(id => `<button type="button" class="btn btn-secondary" data-room-separate="${escHtml(id)}">Wand ${letter(id)} abtrennen</button>`).join('')}</div>
      <p class="room-hint">Abtrennen löscht nichts: Die Wand und ihre Bilder bleiben im Raum.</p>`;
  }
  document.getElementById('room-overlay').style.display = 'flex';
  WandRoomUI._sheetChanged();
  (document.getElementById('room-width') || document.querySelector('input[name="room-corner"]:checked')).focus();
};

WandRoomUI.closeSheet = function () { document.getElementById('room-overlay').style.display = 'none'; WandRoomUI._sheet = null; };

/** Keep the two ways to say an angle in step, and say what will happen. */
WandRoomUI._sheetChanged = function (from) {
  const picked = +document.querySelector('input[name="room-corner"]:checked').value, other = document.getElementById('room-other');
  other.hidden = !!picked;
  const chord = document.getElementById('room-chord'), angle = document.getElementById('room-angle'), out = document.getElementById('room-outside'), says = document.getElementById('room-says');
  if (!picked) {
    if (from === 'room-chord' || from === 'room-outside') { const a = WandRoom.angleFromChord(chord.value); angle.value = a == null ? '' : (out.checked ? 360 - a : a); }
    if (from === 'room-angle') { const a = WandRoom.cleanAngle(angle.value); chord.value = a == null ? '' : _ruNum(WandRoom.chordFromAngle(a)); out.checked = a > 180; }
    const a = WandRoom.cleanAngle(angle.value);
    says.textContent = a == null ? (chord.value || angle.value ? 'Das ergibt keine Ecke. Möglich sind 30° bis 170° und 190° bis 330°.' : '') : `Das ist eine ${a > 180 ? 'vorspringende Ecke' : 'Ecke'} von ${_ruNum(a)}°.`;
  }
  const which = document.getElementById('room-which');
  if (which) { const fresh = !which.value; document.getElementById('room-size').hidden = !fresh; document.getElementById('room-size-hint').hidden = !fresh; }
};

function _ruBad(text) { const b = document.getElementById('room-bad'); b.textContent = text || ''; b.hidden = !text; return !!text; }

WandRoomUI.apply = function () {
  const what = WandRoomUI._sheet, a = _ruAngle();
  if (a == null) return _ruBad('Gib die Ecke an: eine der drei Formen, die Strecke von Marke zu Marke oder den Winkel.');
  if (what.mode === 'corner') {
    WandRoom.setAngle(state, what.wallId, 'right', a);
  } else {
    const which = document.getElementById('room-which').value;
    let other = which, from = state.activeWallId;
    if (!which) {
      const w = WandUnits.parseNumberInput(document.getElementById('room-width').value), h = WandUnits.parseNumberInput(document.getElementById('room-height').value);
      if (!(w >= 20 && w <= 2000)) { document.getElementById('room-width').focus(); return _ruBad('Die Breite fehlt. Möglich sind 20 cm bis 20 m.'); }
      if (!(h >= 50 && h <= 1000)) { document.getElementById('room-height').focus(); return _ruBad('Die Höhe fehlt. Möglich sind 50 cm bis 10 m.'); }
      WandWalls.ensure(state); from = state.activeWallId;
      const wall = WandWalls.create(state, {});
      if (!wall) return _ruBad(`Ein Projekt hat höchstens ${WandWalls.MAX_WALLS} Wände.`);
      state.wall.width = w; state.wall.height = h;
      WandWalls.switchTo(state, from);
      other = wall.id;
    }
    if (!WandRoom.join(state, from, what.side, other, a)) return _ruBad('Diese Wand lässt sich hier nicht anfügen.');
    WandRoomUI._whole = innerWidth > 760 ? true : WandRoomUI._whole;
  }
  WandRoomUI._done();
  const gap = WandRoom.closingGap(state, state.activeWallId);
  if (gap > 2) showRuleToast(`Der Raum geht um ${WandUnits.formatLength(gap, 0)} nicht auf. Stimmen die Breiten und die Winkel? Planen kannst du trotzdem.`);
};

WandRoomUI._done = function () {
  WandRoomUI.closeSheet();
  if (state.ui) state.ui.selectedZoneId = null;
  _afterVariantSwap();
  if (window.WandProjects) WandProjects.markProjectDirty();
  refreshUI();
  fitView();
};

(function initRoomUI() {
  const area = document.getElementById('svg-wrapper'), bar = document.querySelector('.canvas-toolbar');
  if (!area || !bar || !window.WandRoom) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'btn-room-view'; btn.className = 'btn btn-tiny room-view-btn'; btn.hidden = true;
  btn.innerHTML = `${WandIcons.svg('room', 16)}<span>Ganzer Raum</span>`;
  bar.append(btn);
  btn.addEventListener('click', () => WandRoomUI.setWhole(!WandRoomUI.whole()));
  const map = document.createElement('div');
  map.id = 'room-map'; map.className = 'room-map'; map.hidden = true;
  area.append(map);
  const ov = document.createElement('div');
  ov.id = 'room-overlay'; ov.className = 'print-overlay'; ov.style.display = 'none';
  ov.innerHTML = `<div class="print-content room-dialog" role="dialog" aria-labelledby="room-title"><div class="print-header"><h1 id="room-title"></h1><button type="button" id="btn-room-close" class="btn btn-secondary">Schliessen</button></div><div id="room-body"></div></div>`;
  document.body.append(ov);
  document.getElementById('btn-room-close').addEventListener('click', WandRoomUI.closeSheet);
  ov.addEventListener('input', e => WandRoomUI._sheetChanged(e.target.id));
  ov.addEventListener('change', e => WandRoomUI._sheetChanged(e.target.id));
  ov.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); WandRoomUI.apply(); } });
  ov.addEventListener('click', e => {
    if (e.target.closest('#btn-room-apply')) return WandRoomUI.apply();
    const sep = e.target.closest('[data-room-separate]');
    if (sep) { WandRoom.separate(state, sep.dataset.roomSeparate); WandRoomUI._done(); }
  });

  // Taps in the plan and on the floor plan. A press that moved was a pan, not a tap.
  let down = null;
  area.addEventListener('mousedown', e => { down = [e.clientX, e.clientY]; }, true);
  const act = e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    // A press on a neighbour redraws the plan (it deselects), so no click follows: neighbours are opened on
    // release, found by where the pointer is. The floor plan and keys send clicks.
    const sel = e.type === 'mouseup' ? '[data-room-wall]' : '[data-room-add], [data-room-seam], .room-map [data-room-wall]';
    let el = e.type === 'mouseup' ? (e.button === 0 && down ? [...document.elementsFromPoint(e.clientX, e.clientY)].map(x => x.closest('#wall-svg [data-room-wall]')).find(Boolean) : null)
      : e.type === 'keydown' ? e.target.closest('[data-room-add], [data-room-seam], [data-room-wall]') : e.target.closest(sel);
    if (!el || state.drag) return;
    if (el.dataset.roomAdd) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'join', side: el.dataset.roomAdd }); }
    else if (el.dataset.roomSeam) WandRoomUI.openSheet({ mode: 'corner', wallId: el.dataset.roomSeam });
    else WandRoomUI.open(el.dataset.roomWall);
  };
  area.addEventListener('click', act);
  area.addEventListener('mouseup', e => { act(e); down = null; });
  area.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-room-add], [data-room-seam], [data-room-wall]')) { e.preventDefault(); down = null; act(e); } });
  for (const t of ['mousedown', 'dblclick']) map.addEventListener(t, e => e.stopPropagation());
  // [ and ] open the wall on the left and on the right.
  document.addEventListener('keydown', e => {
    if ((e.key !== '[' && e.key !== ']') || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('.print-overlay[style*="flex"]')) return;
    const n = WandRoom.neighbours(state, state.activeWallId)[e.key === '[' ? 'left' : 'right'];
    if (n) { e.preventDefault(); WandRoomUI.open(n.wallId); }
  });
  WandRoomUI.update();
})();
