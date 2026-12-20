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
// never draws it.
//
// Across the corner (step R5): pictures snap to the heights of the neighbours'
// pictures; a picture dragged onto a neighbour wall hangs there; the distances
// of the nearest pictures to a corner can be made equal. Undo covers the whole
// row: a snapshot (app.js) carries which wall was open and the parked walls of
// the row, so one step can change two walls.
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
      <rect x="${_ruNum(x - 24)}" y="${_ruNum(top - 34)}" width="48" height="24" rx="12"/><text x="${_ruNum(x)}" y="${_ruNum(top - 17.5)}" text-anchor="middle">${text}</text>${(g => g.left && g.right ? `<text class="room-gaps" x="${_ruNum(x)}" y="${_ruNum(p.y + u.height * k + 22)}" text-anchor="middle">${WandUnits.formatValue(g.left.gap, 1)} | ${WandUnits.formatLength(g.right.gap, 1)}</text>` : '')(WandRoomUI.cornerGaps(u.wallId))}</g>`;
  }
  // At the corner (room.js cornerFindings): furniture of the neighbour standing in front of this wall as a pale
  // side view, and a coral frame around pictures that meet one of the neighbour.
  if (flat && !state.drag) {
    const c = WandRoom.cornerFindings(state, state.activeWallId), o0 = toSvg(0, 0);
    for (const f of c.inFront) out += `<g class="room-infront"><title>${escHtml(`${f.theirs.name} von Wand ${f.letter}, steht ${Math.round(f.dist)} cm vor dieser Wand`)}</title><rect x="${_ruNum(o0.x + f.x * k)}" y="${_ruNum(o0.y + (H - f.to) * k)}" width="${_ruNum(f.width * k)}" height="${_ruNum((f.to - f.from) * k)}"/></g>`;
    for (const id of new Set(c.collisions.map(x => x.mine.id))) {
      const p = state.frames.find(q => q.id === id); if (!p) continue;
      const a = toSvg(p.x, p.y);
      out += `<rect class="room-clash" x="${_ruNum(a.x - 3)}" y="${_ruNum(a.y - 3)}" width="${_ruNum(p.width * k + 6)}" height="${_ruNum(p.height * k + 6)}"><title>Stösst in der Ecke an ein Bild der Nachbarwand</title></rect>`;
    }
    for (const d of c.drill) { const a = toSvg(d.x, d.y); out += `<circle class="room-tight" cx="${_ruNum(a.x)}" cy="${_ruNum(a.y)}" r="9"><title>${escHtml(`${d.dist} cm neben der Ecke, Richtwert ${d.limit} cm`)}</title></circle>`; }
  }
  // Dragging a picture over a neighbour wall: say what letting go will do.
  const drop = WandRoomUI._drop;
  if (drop && state.drag) {
    const u = flat.find(q => q.wallId === drop.wallId), p = toSvg(u.x + drop.x, u.y + drop.y), f = getFrame(state.drag.frameId), text = `Loslassen: an Wand ${u.letter} hängen`;
    out += `<g class="room-drop" pointer-events="none"><rect x="${_ruNum(p.x)}" y="${_ruNum(p.y)}" width="${_ruNum(f.width * k)}" height="${_ruNum(f.height * k)}"/>
      <rect class="room-drop-chip" x="${_ruNum(p.x + f.width * k / 2 - text.length * 3.7 - 10)}" y="${_ruNum(p.y - 34)}" width="${_ruNum(text.length * 7.4 + 20)}" height="26" rx="13"/><text x="${_ruNum(p.x + f.width * k / 2)}" y="${_ruNum(p.y - 16.5)}" text-anchor="middle">${text}</text></g>`;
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
  // Same content, another wall on screen: not a step of its own. Undo later goes back to the wall a change was made on.
  WandRoomUI._keepHistory(() => _afterVariantSwap(), 'replace');
  if (fitted) { if (WandRoomUI.whole()) Object.assign(state.view, computeFitView()); else animateViewTo(computeFitView()); }
  refreshUI();
  return true;
};

WandRoomUI.setWhole = function (on) {
  WandRoomUI._whole = !!on;
  animateViewTo(computeFitView());
  WandRoomUI.update();
};

// ---- Across the corner -------------------------------------

/** Run something that would start a fresh history, and keep the history. 'replace': the top entry becomes the present state; 'step': a new entry. */
WandRoomUI._keepHistory = function (fn, how) {
  const h = state.history, i = state.historyIndex;
  fn();
  if (!WandRoom.row(state, state.activeWallId) && how === 'replace') return;      // not in a row: a fresh history, as always
  state.history = h; state.historyIndex = i;
  if (how === 'replace' && i >= 0) { state.history[i] = getSnapshot(); updateUndoRedoButtons(); } else saveToHistory();
};

/** For getSnapshot: the wall on screen and, in a row, the row with its parked walls. Nothing for a project without walls. */
WandRoomUI.snapshotExtra = function () {
  if (!window.WandRoom || !state.activeWallId) return {};
  const row = WandRoom.row(state, state.activeWallId);
  if (!row) return { wallId: state.activeWallId };
  const walls = {};
  for (const id of row.wallIds) if (id !== state.activeWallId) walls[id] = _ruWall(id).data;
  return { wallId: state.activeWallId, room: { row, walls } };
};

/** Before a snapshot is put back: open the wall it was taken on. */
WandRoomUI.beforeRestore = function (d) {
  if (d.wallId && d.wallId !== state.activeWallId && _ruWall(d.wallId)) WandWalls.switchTo(state, d.wallId);
};

/** After it: the parked walls of the row and the row itself as they were then. */
WandRoomUI.afterRestore = function (d) {
  if (!window.WandRoom || !state.activeWallId) return;
  const me = WandWalls.active(state), room = WandWalls.rooms(state).find(r => r.id === me.roomId);
  if (!d.room) { if (WandRoom.row(state, me.id)) WandRoom.separate(state, me.id); return; }
  for (const [id, data] of Object.entries(d.room.walls || {})) { const w = _ruWall(id); if (w && w.id !== me.id && data) w.data = data; }
  const ok = WandWalls.wallsOf(state, room.id).filter(w => WandRoom.joinable(state, w.id)).map(w => w.id);
  room.row = WandRoom.sanitizeRow(d.room.row, ok);
};

/** Tops, middles and bottoms of the neighbours' pictures, as heights on the open wall (cm from its top). */
WandRoomUI.snapHeights = function () {
  const flat = WandRoomUI.flat(), out = [];
  for (const u of flat || []) {
    if (u.open) continue;
    for (const f of WandRoom.stateOf(state, u.wallId).frames) out.push(u.y + f.y, u.y + f.y + f.height / 2, u.y + f.y + f.height);
  }
  return out;
};

/** Left and right end of all joined walls on screen (px), or null. */
WandRoomUI.spanPx = function () {
  const flat = WandRoomUI.flat();
  return flat ? [toSvg(flat[0].x, 0).x, toSvg(flat[flat.length - 1].x + flat[flat.length - 1].width, 0).x] : null;
};

/** While a single, unlocked picture is dragged: is the pointer over a neighbour wall? Then letting go hangs it there. */
WandRoomUI.dragAt = function (pt, f) {
  WandRoomUI._drop = null;
  const d = state.drag, flat = WandRoomUI.flat();
  if (!flat || !d || !d.active || d.others.length || f.locked) return;
  const p = toWall(pt.x, pt.y), near = WandRoom.neighbours(state, state.activeWallId);
  const side = p.x < 0 ? 'left' : p.x > state.wall.width ? 'right' : null, n = side && near[side];
  const u = n && flat.find(q => q.wallId === n.wallId && (side === 'left' ? q.x < 0 : q.x > 0));
  if (!u) return;
  const grab = toWall(d.startSvgX, d.startSvgY), gx = grab.x - d.startFrameX, gy = grab.y - d.startFrameY;
  const fits = (v, max) => Math.round(Math.max(0, Math.min(max, v)) * 10) / 10;
  if (f.width > u.width || f.height > u.height) return;
  WandRoomUI._drop = { wallId: u.wallId, x: fits(p.x - u.x - gx, u.width - f.width), y: fits(p.y - u.y - gy, u.height - f.height) };
};

/** The drag ended over a neighbour wall: the picture moves there. @returns {boolean} handled */
WandRoomUI.dropAcross = function () {
  const t = WandRoomUI._drop, id = state.drag && state.drag.frameId;
  WandRoomUI._drop = null;
  if (!t || !id) return false;
  cancelFrameDrag();                                         // back to where it hung: the move is one clean step from there
  WandRoomUI.moveAcross(id, t.wallId, t.x, t.y);
  return true;
};

/**
 * Hang a picture of the open wall on another wall of the row and open that wall.
 * Rules and fixed places it had with pictures of the old wall end. One undo step.
 */
WandRoomUI.moveAcross = function (frameId, toWallId, x, y) {
  const f = getFrame(frameId), row = WandRoom.row(state, state.activeWallId);
  if (!f || f.locked || !row || !row.wallIds.includes(toWallId) || toWallId === state.activeWallId) return false;
  const flat = WandRoomUI.flat(), u = flat.find(q => q.wallId === toWallId), k = state.view.pxPerCm * state.view.zoom;
  const ids = new Set([f.id]), rules = state.constraints.filter(c => WandRules.referencesAny(c, ids)).length;
  state.frames = state.frames.filter(q => q !== f);
  state.constraints = state.constraints.filter(c => !WandRules.referencesAny(c, ids));
  if (state.guideLocks) state.guideLocks = state.guideLocks.filter(l => l.frameId !== f.id);
  cleanupInvalidGroups();
  applyAndCommit();
  WandWalls.switchTo(state, toWallId);
  state.view.panX += u.x * k; state.view.panY += u.y * k;     // the walls stay where they are on screen
  f.x = x; f.y = y; f.staircaseLineLocked = false;
  state.frames.push(f);
  WandRoomUI._keepHistory(() => { _afterVariantSwap(); applyAndCommit([f.id]); selectFrame(f.id); }, 'step');
  if (state.view.userAdjusted === false) Object.assign(state.view, computeFitView());
  refreshUI();
  showRuleToast(`„${f.name}“ hängt jetzt an Wand ${WandRoom.letter(state, toWallId)}.${rules ? ` ${rules === 1 ? 'Eine Regel' : `${rules} Regeln`} mit Bildern der anderen Wand ${rules === 1 ? 'wurde' : 'wurden'} entfernt.` : ''}`);
  return true;
};

/** Distance of the nearest picture to the corner on the right of `wallId` (on that wall) and on the other side of it. */
WandRoomUI.cornerGaps = function (wallId) {
  const n = WandRoom.neighbours(state, wallId).right;
  if (!n) return { left: null, right: null };
  const a = WandRoom.stateOf(state, wallId), b = WandRoom.stateOf(state, n.wallId);
  const pick = (frames, gap) => frames.length ? frames.map(f => ({ frameId: f.id, gap: Math.round(gap(f) * 100) / 100 })).sort((p, q) => p.gap - q.gap)[0] : null;
  return { left: pick(a.frames, f => a.wall.width - f.x - f.width), right: pick(b.frames, f => f.x), other: n.wallId };
};

/** Put the nearest picture on both sides of the corner right of `wallId` at `cm` from it. One undo step. */
WandRoomUI.setCornerGap = function (wallId, cm) {
  const g = WandRoomUI.cornerGaps(wallId), from = state.activeWallId, held = [];
  if (!g.left || !g.right || !(cm >= 0)) return false;
  WandRoomUI._keepHistory(() => {
    for (const [id, pick, side] of [[wallId, g.left, 'right'], [g.other, g.right, 'left']]) {
      if (Math.abs(pick.gap - cm) < 0.005) continue;
      if (state.activeWallId !== id) WandWalls.switchTo(state, id);
      const f = getFrame(pick.frameId), x = side === 'left' ? cm : state.wall.width - cm - f.width;
      if (f.locked || x < 0 || x + f.width > state.wall.width) { held.push(f.name); continue; }
      const dx = x - f.x, moved = [f.id];
      f.x = x;
      for (const [cid, d] of Object.entries(computeDistanceClusterCoMovement(moved, dx, 0))) { const c = getFrame(cid); if (c && !c.locked && !moved.includes(cid)) { c.x += d.dx; moved.push(cid); } }
      applyAndCommit(moved);
    }
    if (state.activeWallId !== from) WandWalls.switchTo(state, from);
    if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
  }, 'step');
  refreshUI();
  const now = WandRoomUI.cornerGaps(wallId);
  showRuleToast(held.length ? `„${held[0]}“ ist gesperrt oder hat dort keinen Platz und bleibt, wo es ist.`
    : Math.abs(now.left.gap - now.right.gap) < 0.05 ? `Beide Bilder hängen jetzt ${WandUnits.formatLength(cm, 1)} von der Ecke.` : 'Eine Regel hält eines der Bilder: Die Abstände sind nicht ganz gleich.');
  return true;
};

// ---- "Band über Eck" (room.js band) --------------------------

WandRoomUI._openBand = function (box, title) {
  const row = WandRoom.row(state, state.activeWallId), u = WandUnits.unitLabel(), v = cm => _ruNum(WandUnits.cmToDisplay(cm));
  const name = id => `${WandRoom.letter(state, id)}`, me = row.wallIds.indexOf(state.activeWallId), from = me < row.wallIds.length - 1 ? me : me - 1;
  const pick = (id, label, on) => `<label class="room-field">${label}<select id="${id}">${row.wallIds.map((w, i) => `<option value="${i}"${i === on ? ' selected' : ''}>Wand ${name(w)}</option>`).join('')}</select></label>`;
  const num = (id, label, value, unit = u) => `<label class="room-field">${label}<span><input type="number" id="${id}" inputmode="decimal" step="any" min="0" value="${value}"> ${unit}</span></label>`;
  title.innerHTML = 'Band <i>über Eck</i>';
  box.innerHTML = `<div class="room-band-view" id="room-band-view"></div><p class="room-says" id="room-band-says" role="status"></p><button type="button" class="btn btn-secondary" id="room-band-wider" hidden></button>
    <div class="room-size">${pick('band-from', 'Von', row.closed ? 0 : from)}${pick('band-to', 'Bis', row.closed ? row.wallIds.length - 1 : Math.min(from + 1, row.wallIds.length - 1))}
      ${num('band-count', 'Anzahl Bilder', 6, 'Stück')}${num('band-centre', 'Mitte ab Boden', v(WandCentreLine.get(state)))}
      ${num('band-width', 'Bildbreite', v(40))}${num('band-height', 'Bildhöhe', v(50))}
      ${num('band-gap', 'Abstand', v(8))}${num('band-clear', 'Mindestens zur Ecke', v(20))}</div>
    <label class="room-check"><input type="checkbox" id="band-replace"> Bilder, die dort hängen, ersetzen</label>
    <p class="room-bad" id="room-bad" role="alert" hidden></p>
    <div class="room-acts"><button type="button" class="btn btn-primary" id="btn-room-apply">Aufhängen</button></div>`;
  document.getElementById('room-overlay').style.display = 'flex';
  WandRoomUI._bandChanged();
  document.getElementById('band-count').focus();
};

/** The sheet's choice, computed. */
WandRoomUI._band = function () {
  const row = WandRoom.row(state, state.activeWallId), $ = id => document.getElementById(id), cm = id => WandUnits.parseNumberInput($(id).value);
  const a = +$('band-from').value, b = +$('band-to').value, ids = row.wallIds.slice(Math.min(a, b), Math.max(a, b) + 1);
  const r = WandRoom.band(state, ids, { count: Number($('band-count').value), width: cm('band-width'), height: cm('band-height'), gap: cm('band-gap'), clear: cm('band-clear'), centre: cm('band-centre') });
  // Few pictures on a wide middle wall leave a hole at the corners: the gap that lets the row run through.
  let wider = null;
  const mid = r.ok && r.walls.length === 3 ? r.walls[1] : null, clear = cm('band-clear'), w0 = cm('band-width');
  if (mid && mid.frames.length > 1 && mid.left > clear + 5) {
    const W = WandRoom.stateOf(state, mid.wallId).wall.width, g = Math.floor((W - 2 * clear - mid.frames.length * w0) / (mid.frames.length - 1) * 10) / 10;
    const t = WandRoom.band(state, ids, { count: Number($('band-count').value), width: w0, height: cm('band-height'), gap: g, clear, centre: cm('band-centre') });
    if (t.ok && t.walls[1].left < clear + 5) wider = g;
  }
  // What hangs or stands there already: said, not forbidden.
  const hang = ids.reduce((n, id) => n + WandRoom.stateOf(state, id).frames.length, 0);
  if (r.ok) for (const w of r.walls) {
    const d = WandRoom.stateOf(state, w.wallId), zones = WandZones.list(d);
    const hit = WandZones.findIssues({ zones, wall: d.wall, frames: w.frames.map((f, i) => ({ id: String(i), name: '', ...f, drillPoints: [] })) }, 0.05).frameHits[0];
    if (hit) r.notes.push(`An Wand ${w.letter} ist „${zones.find(z => z.id === hit.zoneId).label}“ im Weg.`);
    if (!$('band-replace').checked && d.frames.some(q => w.frames.some(f => q.x < f.x + f.width && f.x < q.x + q.width && q.y < f.y + f.height && f.y < q.y + q.height))) r.notes.push(`An Wand ${w.letter} hängt dort schon ein Bild.`);
  }
  return { ...r, ids, hang, wider };
};

WandRoomUI._bandChanged = function () {
  const r = WandRoomUI._band(), all = WandRoom.unfold(state, state.activeWallId), W = all[all.length - 1].x + all[all.length - 1].width, H = Math.max(...all.map(u => u.y + u.height)), rep = document.getElementById('band-replace').checked;
  document.getElementById('room-band-view').innerHTML = `<svg viewBox="-2 -2 ${_ruNum(W + 4)} ${_ruNum(H + 4)}" role="img" aria-label="Vorschau">${all.map(u => {
    const on = r.ids.includes(u.wallId), d = WandRoom.stateOf(state, u.wallId), put = (f, c) => `<rect class="${c}" x="${_ruNum(u.x + f.x)}" y="${_ruNum(u.y + f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}"/>`;
    return `<g class="${on ? '' : 'is-off'}"><rect class="band-wall" x="${_ruNum(u.x)}" y="${_ruNum(u.y)}" width="${_ruNum(u.width)}" height="${_ruNum(u.height)}"/>${WandZones.list(d).filter(z => ['furniture', 'window', 'door'].includes(z.kind)).map(z => put(z, 'band-thing')).join('')}${on && rep ? '' : d.frames.map(f => put(f, 'band-old')).join('')}${((r.walls.find(w => w.wallId === u.wallId) || {}).frames || []).map(f => put(f, 'band-new')).join('')}</g>`; }).join('')}</svg>`;
  document.getElementById('room-band-says').textContent = r.ok ? [r.walls.map(w => `Wand ${w.letter}: ${w.frames.length}`).join(', ') + '.',
    `Zur Ecke ${r.walls.slice(0, -1).map((w, i) => (Math.abs(w.right - r.walls[i + 1].left) < 0.05 ? WandUnits.formatLength(w.right, 1) : `${WandUnits.formatLength(w.right, 1)} | ${WandUnits.formatLength(r.walls[i + 1].left, 1)}`)).join(', ')}.`, ...r.notes].join(' ') : r.notes[0];
  const tip = document.getElementById('room-band-wider');
  tip.hidden = r.wider == null;
  if (r.wider != null) { tip.dataset.gap = r.wider; tip.textContent = `Bis an die Ecken ziehen: Abstand ${WandUnits.formatLength(r.wider, 1)}`; }
  document.getElementById('band-replace').closest('label').hidden = !r.hang;
  document.getElementById('btn-room-apply').disabled = !r.ok;
};

/** Hang the band: new empty frames on every chosen wall. One undo step for all walls. */
WandRoomUI.applyBand = function () {
  const r = WandRoomUI._band(), rep = document.getElementById('band-replace').checked && r.hang > 0, from = state.activeWallId;
  if (!r.ok) return _ruBad(r.notes[0]);
  if (!WandPlan.allow('walls')) return false;
  if (rep && !confirm(`${r.hang === 1 ? 'Das Bild' : `Alle ${r.hang} Bilder`} an diesen Wänden und ihre Regeln durch das Band ersetzen?`)) return false;
  WandRoomUI.closeSheet();
  let n = 0;
  WandRoomUI._keepHistory(() => {
    for (const w of r.walls) {
      if (state.activeWallId !== w.wallId) WandWalls.switchTo(state, w.wallId);
      if (rep) { state.frames = []; state.constraints = []; state.groups = []; state.guideLocks = []; }
      const made = w.frames.map(f => createFrame({ name: `Band ${++n}`, ...f, orientation: f.width > f.height ? 'landscape' : 'portrait', shape: f.width === f.height ? 'square' : 'rectangle', mountOffset: Math.min(10, Math.round(f.height / 4)) }));
      state.frames.push(...made);
      applyAndCommit(made.map(f => f.id));
    }
    if (state.activeWallId !== from) WandWalls.switchTo(state, from);
    _afterVariantSwap();
  }, 'step');
  if (window.setEditMode) setEditMode('frames');
  refreshUI();
  showRuleToast(`${n} Bilder über ${r.walls.length} Wände gehängt. Rückgängig nimmt alle zusammen zurück.`);
  return true;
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
  if (what.mode === 'band') return WandRoomUI._openBand(box, title);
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
      <p class="room-hint">Abtrennen löscht nichts: Die Wand und ihre Bilder bleiben im Raum.</p>
      <button type="button" class="btn btn-secondary" id="btn-room-band">Bilderreihe über die Ecke setzen</button>
      ${(g => g.left && g.right ? `<div class="room-equal"><p><b>Abstand zur Ecke.</b> Das nächste Bild an Wand ${letter(what.wallId)}: ${WandUnits.formatLength(g.left.gap, 1)}, an Wand ${letter(other)}: ${WandUnits.formatLength(g.right.gap, 1)}.</p>
        ${Math.abs(g.left.gap - g.right.gap) < 0.05 ? '<p class="room-hint">Beide sind gleich weit von der Ecke.</p>' : `<div class="room-acts">${[g.left.gap, g.right.gap].map(v => `<button type="button" class="btn btn-secondary" data-room-equal="${v}">Beide auf ${WandUnits.formatLength(v, 1)}</button>`).join('')}</div>`}</div>` : '')(WandRoomUI.cornerGaps(what.wallId))}`;
  }
  document.getElementById('room-overlay').style.display = 'flex';
  WandRoomUI._sheetChanged();
  (document.getElementById('room-width') || document.querySelector('input[name="room-corner"]:checked')).focus();
};

WandRoomUI.closeSheet = function () { document.getElementById('room-overlay').style.display = 'none'; WandRoomUI._sheet = null; };

/** Keep the two ways to say an angle in step, and say what will happen. */
WandRoomUI._sheetChanged = function (from) {
  if (WandRoomUI._sheet && WandRoomUI._sheet.mode === 'band') return WandRoomUI._bandChanged();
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
  if (WandRoomUI._sheet.mode === 'band') return WandRoomUI.applyBand();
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
  WandRoomUI._keepHistory(() => _afterVariantSwap(), 'step');          // joining, separating, another angle: one undo step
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
  ov.innerHTML = `<div class="print-content room-dialog" role="dialog" aria-labelledby="room-title"><div class="print-header"><h1 id="room-title"></h1><button type="button" id="btn-room-close" class="btn btn-secondary btn-close" aria-label="Schliessen" title="Schliessen">${WandIcons.svg('close', 18)}</button></div><div id="room-body"></div></div>`;
  document.body.append(ov);
  document.getElementById('btn-room-close').addEventListener('click', WandRoomUI.closeSheet);
  ov.addEventListener('input', e => WandRoomUI._sheetChanged(e.target.id));
  ov.addEventListener('change', e => WandRoomUI._sheetChanged(e.target.id));
  ov.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); WandRoomUI.apply(); } });
  ov.addEventListener('click', e => {
    if (e.target.closest('#btn-room-apply')) return WandRoomUI.apply();
    const wide = e.target.closest('#room-band-wider');
    if (wide) { document.getElementById('band-gap').value = _ruNum(WandUnits.cmToDisplay(+wide.dataset.gap)); return WandRoomUI._bandChanged(); }
    if (e.target.closest('#btn-room-band')) return WandRoomUI.openSheet({ mode: 'band' });
    const sep = e.target.closest('[data-room-separate]');
    if (sep) { WandRoom.separate(state, sep.dataset.roomSeparate); WandRoomUI._done(); }
    const eq = e.target.closest('[data-room-equal]');
    if (eq) { const id = WandRoomUI._sheet.wallId; WandRoomUI.closeSheet(); WandRoomUI.setCornerGap(id, +eq.dataset.roomEqual); }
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
