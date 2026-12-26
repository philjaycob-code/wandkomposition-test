window.WandRoomUI = window.WandRoomUI || {};
WandRoomUI._whole = null;          // null: decide by the window's width
WandRoomUI._sheet = null;          // what the sheet is doing: { mode: 'join'|'corner', side, wallId }
WandRoomUI.whole = () => (WandRoomUI._whole == null ? innerWidth > 760 : WandRoomUI._whole);
WandRoomUI.flat = function () {
if (!window.WandRoom || !WandRoom.row(state, state.activeWallId)) return null;
const all = WandRoom.unfold(state, state.activeWallId), me = all.find(u => u.wallId === state.activeWallId);
return all.map(u => ({ ...u, x: u.x - me.x, y: u.y - me.y, open: u === me }));
};
WandRoomUI.fitBox = function () {
const flat = WandRoomUI.whole() ? WandRoomUI.flat() : null;
if (!flat) return null;
const x = Math.min(...flat.map(u => u.x)), y = Math.min(...flat.map(u => u.y));
return { x, y, width: Math.max(...flat.map(u => u.x + u.width)) - x, height: Math.max(...flat.map(u => u.y + u.height)) - y };
};
function _ruWall(id) { return WandWalls.list(state).find(w => w.id === id); }
const _ruNum = v => String(+(+v).toFixed(2));
function _ruLook(u) {
const d = WandRoom.stateOf(state, u.wallId), home = window.WandHome && WandHome.on();
let out = `<rect width="${u.width}" height="${u.height}" fill="${window.WandHome && WandHome.on() ? WandHome.wallFill(d) : '#fdfbf5'}"/>`;      // each wall in its own colour
const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
for (const z of WandZones.list(d).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
out += home ? WandFurniture.frontSvg(z, z.x, z.y, z.width, z.height)
: `<rect x="${_ruNum(z.x)}" y="${_ruNum(z.y)}" width="${_ruNum(z.width)}" height="${_ruNum(z.height)}" fill="#e4ddd1" stroke="#cfc5b5" stroke-width="0.6"/>`;
}
drawOrder(d.frames).forEach((f, i) => {
const id = `rn-${u.wallId}-${i}`, imageId = _vcImageId(f), round = f.shape === 'circle' || f.shape === 'oval';
const url = (imageId && window.WandLocalImages && WandLocalImages.getCachedObjectUrl(imageId)) || f.imageDataUrl || f.thumbnailDataUrl || null;
const shape = a => round ? `<ellipse cx="${_ruNum(f.x + f.width / 2)}" cy="${_ruNum(f.y + f.height / 2)}" rx="${_ruNum(f.width / 2)}" ry="${_ruNum(f.height / 2)}" ${a}/>`
: `<rect x="${_ruNum(f.x)}" y="${_ruNum(f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}" ${a}/>`;
const mat = url && !round && window.WandCard && WandCard.board(f);          // job 37: a passepartout in its own colour
if (mat) out += `${shape(`fill="${mat.colour}"`)}<image href="${escHtml(url)}" x="${_ruNum(f.x + mat.inset)}" y="${_ruNum(f.y + mat.inset)}" width="${_ruNum(f.width - 2 * mat.inset)}" height="${_ruNum(f.height - 2 * mat.inset)}" preserveAspectRatio="xMidYMid slice"/>`;
else out += url ? `<clipPath id="${id}">${shape('')}</clipPath><image href="${escHtml(url)}" x="${_ruNum(f.x)}" y="${_ruNum(f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>` : shape('fill="#fff"');
out += shape('fill="none" stroke="#2b2b2b" stroke-width="1.4"');
});
return out + `<rect class="room-veil" width="${u.width}" height="${u.height}"/>`;
}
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
const drop = WandRoomUI._drop;
if (drop && state.drag) {
const u = flat.find(q => q.wallId === drop.wallId), p = toSvg(u.x + drop.x, u.y + drop.y), f = getFrame(state.drag.frameId), text = `Loslassen: an Wand ${u.letter} platzieren`;
out += `<g class="room-drop" pointer-events="none"><rect x="${_ruNum(p.x)}" y="${_ruNum(p.y)}" width="${_ruNum(f.width * k)}" height="${_ruNum(f.height * k)}"/>
      <rect class="room-drop-chip" x="${_ruNum(p.x + f.width * k / 2 - text.length * 3.7 - 10)}" y="${_ruNum(p.y - 34)}" width="${_ruNum(text.length * 7.4 + 20)}" height="26" rx="13"/><text x="${_ruNum(p.x + f.width * k / 2)}" y="${_ruNum(p.y - 16.5)}" text-anchor="middle">${text}</text></g>`;
}
return out + (window.WandHome && WandHome.on() ? WandRoomUI.strips() : _ruPlus(flat, k, W, H));
};
function _ruPlus(flat, k, W, H) {
if (flat && flat[0].wallId !== state.activeWallId && flat[flat.length - 1].wallId !== state.activeWallId) return '';
if (!WandRoomUI.canAdd() && !WandRoomUI.canClose()) return '';
if (state.drag || (window.getEditMode && getEditMode() === 'zones')) return '';
const near = WandRoom.neighbours(state, state.activeWallId), o = toSvg(0, 0), y = o.y + H * k / 2;
const wide = document.getElementById('svg-wrapper').clientWidth, d = 30, place = x => Math.min(wide - 24, Math.max(24, x));
let out = '';
for (const [side, x, label] of [['left', place(o.x - d), 'Wand links anfügen'], ['right', place(o.x + W * k + d), 'Wand rechts anfügen']]) {
if (near[side]) continue;
out += `<g class="room-add" data-room-add="${side}" role="button" tabindex="0" aria-label="${label}"><title>${label}</title><circle cx="${_ruNum(x)}" cy="${_ruNum(y)}" r="17"/><path d="M${_ruNum(x - 7)} ${_ruNum(y)}h14M${_ruNum(x)} ${_ruNum(y - 7)}v14"/></g>`;
}
return out;
}
WandRoomUI.canAdd = function () {
if (state.drag || (window.getEditMode && getEditMode() === 'zones' && !(window.WandHome && WandHome.on()))) return false;
const row = WandRoom.row(state, state.activeWallId);
return !(row && (row.closed || row.wallIds.length >= WandRoom.MAX_WALLS));
};
WandRoomUI.strips = function () {
if (!window.WandRoom || (window.Wand3D && Wand3D.active) || state.drag) return '';
const flat = WandRoomUI.flat(), k = state.view.pxPerCm * state.view.zoom, W = state.wall.width, H = state.wall.height;
const near = WandRoom.neighbours(state, state.activeWallId), add = WandRoomUI.canAdd(), o = toSvg(0, 0), wide = document.getElementById('svg-wrapper').clientWidth;
const atEnd = side => !flat || (side === 'left' ? flat[0].wallId === state.activeWallId : flat[flat.length - 1].wallId === state.activeWallId);
let out = '';
for (const [side, edge] of [['left', o.x - 8], ['right', o.x + W * k + 8]]) {
const n = near[side], x = Math.min(wide - 6, Math.max(6, edge));
if (n ? WandRoomUI.whole() : !(add && atEnd(side))) continue;
if (edge < -4 || edge > wide + 4) continue;                                // zoomed in, that edge of the wall is off screen           // "Ganzer Raum" shows the neighbours themselves
const label = n ? `Wand ${WandRoom.letter(state, n.wallId)} öffnen` : `Nebenwand ${side === 'left' ? 'links' : 'rechts'} anfügen`;
out += `<g class="room-strip${n ? ' is-there' : ''}" data-room-strip="${side}"${n ? ` data-room-goto="${escHtml(n.wallId)}"` : ''} role="button" tabindex="0" aria-label="${label}"><title>${label}</title>
      ${_ruStripHit(side, x, o, k, W, H)}
      <rect class="room-strip-bar" x="${_ruNum(x - 4.5)}" y="${_ruNum(o.y)}" width="9" height="${_ruNum(H * k)}" rx="2"/></g>`;
}
return out;
};
function _ruStripHit(side, x, o, k, W, H) {
const a = x - 22, b = x + 22, edge = side === 'left' ? o.x : o.x + W * k;
const outA = side === 'left' ? a : Math.max(a, edge), outB = side === 'left' ? Math.min(b, edge) : b;
const inA = side === 'left' ? Math.max(a, edge) : a, inB = side === 'left' ? b : Math.min(b, edge);
const rect = (x0, x1, y0, y1) => x1 - x0 > 0.5 && y1 - y0 > 0.5 ? `<rect class="room-strip-hit" x="${_ruNum(x0)}" y="${_ruNum(y0)}" width="${_ruNum(x1 - x0)}" height="${_ruNum(y1 - y0)}"/>` : '';
let out = rect(outA, outB, o.y, o.y + H * k);
if (inB - inA <= 0.5) return out;
const pad = 4, cuts = [];
const least = matchMedia('(pointer: coarse)').matches ? 44 : 24, grow = v => Math.max(0, (least - v) / 2);
const things = WandZones.list(state).filter(WandZones.builtIn);
for (const f of [...state.frames, ...things]) {
const gx = things.includes(f) ? grow(f.width * k) : 0, gy = things.includes(f) ? grow(f.height * k) : 0;
const c = toSvg(f.x, f.y), p = { x: c.x - gx, y: c.y - gy }, w = f.width * k + 2 * gx, h = f.height * k + 2 * gy;
if (p.x + w + pad <= inA || p.x - pad >= inB) continue;
cuts.push([p.y - pad, p.y + h + pad]);
}
if (!cuts.length) return rect(a, b, o.y, o.y + H * k);                         // no picture there: one piece, as before
cuts.sort((m, n) => m[0] - n[0]);
let y = o.y;
for (const [c0, c1] of cuts) { out += rect(inA, inB, y, Math.min(c0, o.y + H * k)); y = Math.max(y, c1); }
return out + rect(inA, inB, y, o.y + H * k);
}
WandRoomUI.pillSvg = function (cx, top, extra, left) {
const w = state.wall, letter = WandRoom.letter(state, state.activeWallId) || 'A';
const size = WandUnits.compact() && WandUnits.isImperial() ? WandUnits.formatDimensions(w.width, w.height) : `${WandUnits.formatValue(w.width, 0)} × ${WandUnits.formatLength(w.height, 0)}`;
const text = `Wand ${letter}`, width = Math.round(text.length * 7.8 + 46);
if (left != null) cx = left + width / 2;                                    // phone: from the wall's left edge, clear of "Gross"
const h = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 44 : 32, m = top + h / 2;
return `<g class="room-pill" data-room-pill="1" role="button" tabindex="0" aria-label="${escHtml(`Dein Raum: ${text} · ${size}${extra || ''}`)}"><title>Dein Raum</title>
    <rect x="${_ruNum(cx - width / 2)}" y="${_ruNum(top)}" width="${width}" height="${h}" rx="${h / 2}"/>
    <text x="${_ruNum(cx - 8)}" y="${_ruNum(m + 4.5)}" text-anchor="middle">${escHtml(text)}</text>
    <path d="M${_ruNum(cx + width / 2 - 24)} ${_ruNum(m - 3)}l4.5 4.5 4.5-4.5"/></g>`;
};
WandRoomUI.measures = function () {
if (window.WandHome && WandHome.on()) {
if (WandHome.small()) WandHome.tool('menu'); else if (WandHome.view() !== 'start') WandHome.act('start');
WandHome.act('wall');
} else document.getElementById('wall-width')?.focus();
};
WandRoomUI._ensure = function () {
if (WandWalls.active(state)) return;
WandWalls.ensure(state);
WandRoomUI._stamp();
};
WandRoomUI._stamp = function () {
const own = WandRoomUI.snapshotExtra();
if (!own.wallId) return;
const stamp = s => { const d = JSON.parse(s); return d.wallId ? s : JSON.stringify({ ...own, ...d }); };      // same key order as getSnapshot: the step equals the state again after a step back
state.history = state.history.map(stamp);
if (window.mapVariantHistorySteps) mapVariantHistorySteps(stamp);
};
const _ruKey = w => `${w.id}|${w.createdAt}`;
WandRoomUI._gone = new Map();
WandRoomUI.forget = () => WandRoomUI._gone.clear();
WandRoomUI.addSide = function (side) {
if (!WandRoomUI.canAdd() || !WandPlan.allow('walls')) return null;
WandRoomUI._ensure();
const from = state.activeWallId, w = state.wall.width, h = state.wall.height, color = state.wall.color || null, wall = WandWalls.create(state, {});
if (!wall) { showRuleToast(`Ein Projekt hat höchstens ${WandWalls.MAX_WALLS} Wände.`); return null; }
state.wall.width = w; state.wall.height = h; state.wall.color = color;           // the new wall in the colour of the open one
WandWalls.switchTo(state, from);
const row = WandRoom.row(state, from), at = row ? row.wallIds[side === 'left' ? 0 : row.wallIds.length - 1] : from;
if (!WandRoom.join(state, at, side, wall.id, 90)) { showRuleToast('Diese Wand lässt sich hier nicht anfügen.'); return null; }
WandRoomUI._done();
WandRoomUI.open(wall.id);
const letter = WandRoom.letter(state, wall.id);
if (window.WandImagePool && WandImagePool.showUndoToast) WandImagePool.showUndoToast(`Wand ${letter} angefügt, ${WandUnits.formatLength(w, 0)} breit. Masse änderst du unter „Raum“.`, () => undo(), 8000);
return wall.id;
};
WandRoomUI.canClose = function () { const r = WandRoom.row(state, state.activeWallId); return !!r && !r.closed && r.wallIds.length >= 3; };
const _ruShift = (u, k) => { for (const v of [state.view, window.WandFull && WandFull._held]) if (v) { v.panX += u.x * k; v.panY += u.y * k; } };
WandRoomUI.open = function (id) {
const flat = WandRoomUI.flat(), u = flat && flat.find(q => q.wallId === id);
if (!u || u.open || !WandWalls.switchTo(state, id)) return false;
const k = state.view.pxPerCm * state.view.zoom, fitted = state.view.userAdjusted === false;
cancelCameraAnimation();
_ruShift(u, k);
if (state.ui) state.ui.selectedZoneId = null;
WandRoomUI._keepHistory(() => _afterVariantSwap(), 'replace');
if (window.WandFull && WandFull.on()) { refreshUI(); WandFull.arrive(); return true; }
if (fitted) { if (WandRoomUI.whole()) Object.assign(state.view, computeFitView()); else animateViewTo(computeFitView()); }
refreshUI();
return true;
};
WandRoomUI.setWhole = function (on) {
WandRoomUI._whole = !!on;
animateViewTo(computeFitView());
WandRoomUI.update();
};
WandRoomUI._keepHistory = function (fn, how) {
const h = state.history, i = state.historyIndex;
fn();
if (!WandRoom.row(state, state.activeWallId) && how === 'replace') return;      // not in a row: a fresh history, as always
state.history = h; state.historyIndex = i;
if (how === 'replace' && i >= 0) { state.history[i] = getSnapshot(); updateUndoRedoButtons(); } else saveToHistory();
};
WandRoomUI.snapshotExtra = function () {
if (!window.WandRoom || !state.activeWallId) return {};
const row = WandRoom.row(state, state.activeWallId), wallKeys = WandWalls.list(state).map(_ruKey);
if (!row) return { wallId: state.activeWallId, wallKeys };
const walls = {};
for (const id of row.wallIds) if (id !== state.activeWallId) { const data = _ruWall(id).data; walls[id] = data && { ...data, wall: WandMounting.without(data.wall) }; }      // no part of undo (mounting.js); a copy, not the wall itself
return { wallId: state.activeWallId, wallKeys, room: { row, walls } };
};
WandRoomUI.beforeRestore = function (d) {
const then = Array.isArray(d.wallKeys) ? d.wallKeys : null;
let changed = false;
for (const key of then || []) {                                                // a step forward: walls a step back took away
const w = WandRoomUI._gone.get(key);
if (w && !_ruWall(w.id) && WandWalls.rooms(state).some(r => r.id === w.roomId)) { state.walls.push(w); WandRoomUI._gone.delete(key); changed = true; }
}
if (d.wallId && d.wallId !== state.activeWallId && _ruWall(d.wallId)) {
const flat = window.WandFull && WandFull.on() ? WandRoomUI.flat() : null, u = flat && flat.find(q => q.wallId === d.wallId), k = state.view.pxPerCm * state.view.zoom;
if (WandWalls.switchTo(state, d.wallId) && u) _ruShift(u, k);                // as in `open`; undo and redo then bring the wall into view (`WandFull.arrive`)
}
const later = () => state.history.slice(state.historyIndex + 1).flatMap(s => JSON.parse(s).wallKeys || []);      // read only when a wall is in question
let made = null;
if (then && d.wallId === state.activeWallId) for (const w of WandWalls.list(state).slice()) {      // a step back: walls made since. Only with the step's own wall open, and only for a step that names its walls
if (w.id === d.wallId || then.includes(_ruKey(w))) continue;
if (!(made = made || later()).includes(_ruKey(w))) continue;                 // only a wall these steps made themselves: the steps of another idea know nothing of it
WandRoomUI._gone.set(_ruKey(w), w);
if (WandWalls.remove(state, w.id)) changed = true; else WandRoomUI._gone.delete(_ruKey(w));      // out of its row, too
}
if (changed && window.WandProjects) WandProjects.markProjectDirty();           // the wall list is saved: undo of it must be saved too
};
WandRoomUI.afterRestore = function (d) {
if (!window.WandRoom || !state.activeWallId) return;
const me = WandWalls.active(state), room = WandWalls.rooms(state).find(r => r.id === me.roomId);
if (!d.room) { if (WandRoom.row(state, me.id)) WandRoom.separate(state, me.id); return; }
for (const [id, data] of Object.entries(d.room.walls || {})) { const w = _ruWall(id); if (w && w.id !== me.id && data) w.data = { ...data, wall: { ...data.wall, mounting: (w.data && w.data.wall.mounting) || null } }; }
const ok = WandWalls.wallsOf(state, room.id).filter(w => WandRoom.joinable(state, w.id)).map(w => w.id);
room.row = WandRoom.sanitizeRow(d.room.row, ok);
};
WandRoomUI.snapHeights = function () {
const flat = WandRoomUI.flat(), out = [];
for (const u of flat || []) {
if (u.open) continue;
for (const f of WandRoom.stateOf(state, u.wallId).frames) out.push(u.y + f.y, u.y + f.y + f.height / 2, u.y + f.y + f.height);
}
return out;
};
WandRoomUI.spanPx = function () {
const flat = WandRoomUI.flat();
return flat ? [toSvg(flat[0].x, 0).x, toSvg(flat[flat.length - 1].x + flat[flat.length - 1].width, 0).x] : null;
};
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
WandRoomUI.dropAcross = function () {
const t = WandRoomUI._drop, id = state.drag && state.drag.frameId;
WandRoomUI._drop = null;
if (!t || !id) return false;
cancelFrameDrag();                                         // back to where it hung: the move is one clean step from there
WandRoomUI.moveAcross(id, t.wallId, t.x, t.y, true);
return true;
};
WandRoomUI.moveAcross = function (frameId, toWallId, x, y, dropped = false) {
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
_ruShift(u, k);                                            // the walls stay where they are on screen
f.x = x; f.y = y; f.staircaseLineLocked = false; delete f._top;      // what lies on top is a matter of each wall
while (state.frames.some(q => q.id === f.id)) f.id = `f${state.nextFrameId++}`;
state.frames.push(f);
let told = '';
WandRoomUI._keepHistory(() => { _afterVariantSwap(); applyAndCommit([f.id], true); told = settleDrop([f.id]); selectFrame(f.id); }, 'step');
if (state.view.userAdjusted === false) Object.assign(state.view, computeFitView());
refreshUI();
if (window.WandFull && WandFull.on()) { WandFull.arrive(); bringIntoView([f], !dropped); }
showRuleToast(`„${f.name}“ ist jetzt an Wand ${WandRoom.letter(state, toWallId)}.${rules ? ` ${rules === 1 ? 'Eine Regel' : `${rules} Regeln`} mit Bildern der anderen Wand ${rules === 1 ? 'wurde' : 'wurden'} entfernt.` : ''}${told && ` ${told}`}`);
return true;
};
WandRoomUI.cornerGaps = function (wallId) {
const n = WandRoom.neighbours(state, wallId).right;
if (!n) return { left: null, right: null };
const a = WandRoom.stateOf(state, wallId), b = WandRoom.stateOf(state, n.wallId);
const pick = (frames, gap) => frames.length ? frames.map(f => ({ frameId: f.id, gap: Math.round(gap(f) * 100) / 100 })).sort((p, q) => p.gap - q.gap)[0] : null;
return { left: pick(a.frames, f => a.wall.width - f.x - f.width), right: pick(b.frames, f => f.x), other: n.wallId };
};
WandRoomUI.setCornerGap = function (wallId, cm) {
const g = WandRoomUI.cornerGaps(wallId), from = state.activeWallId, held = [], over = [];
let said = null;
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
applyAndCommit(moved, undefined, undefined, [f.id]);
if (applyAndCommit.over) over.push(applyAndCommit.over);
if (id === from) said = applyAndCommit.said;         // "Regel lösen" means the wall that is open
}
if (state.activeWallId !== from) WandWalls.switchTo(state, from);
if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
}, 'step');
refreshUI();
const now = WandRoomUI.cornerGaps(wallId);
if (!held.length && said) return sayHeld({ ...said, text: [said.text, ...over].join(' ') }), true;
showRuleToast([held.length ? `„${held[0]}“ ist gesperrt oder hat dort keinen Platz und bleibt, wo es ist.`
: Math.abs(now.left.gap - now.right.gap) < 0.05 ? `Beide Bilder sind jetzt ${WandUnits.formatLength(cm, 1)} von der Ecke.` : 'Eine Regel hält eines der Bilder: Die Abstände sind nicht ganz gleich.', ...over].join(' '));
return true;
};
WandRoomUI._openBand = function (box, title) {
const row = WandRoom.row(state, state.activeWallId), u = WandUnits.unitLabel(), v = cm => _ruNum(WandUnits.cmToDisplay(cm));
const name = id => `${WandRoom.letter(state, id)}`, me = row.wallIds.indexOf(state.activeWallId), from = me < row.wallIds.length - 1 ? me : me - 1;
const pick = (id, label, on) => `<label class="room-field">${label}<select id="${id}">${row.wallIds.map((w, i) => `<option value="${i}"${i === on ? ' selected' : ''}>Wand ${name(w)}</option>`).join('')}</select></label>`;
const num = (id, label, value, unit = u) => `<label class="room-field">${label}<span><input ${unit === u && WandUnits.tape() ? WandUnits.figureAttrs(WandUnits.displayToCm(+value)) : `type="number" inputmode="decimal" step="any" min="0" value="${value}"`} id="${id}"> ${unit === u ? WandUnits.fieldUnit() : unit}</span></label>`;
title.innerHTML = 'Band <i>über Eck</i>';
box.innerHTML = `<div class="room-band-view" id="room-band-view"></div><p class="room-says" id="room-band-says" role="status"></p><button type="button" class="btn btn-secondary" id="room-band-wider" hidden></button>
    <div class="room-size">${pick('band-from', 'Von', row.closed ? 0 : from)}${pick('band-to', 'Bis', row.closed ? row.wallIds.length - 1 : Math.min(from + 1, row.wallIds.length - 1))}
      ${num('band-count', 'Anzahl Bilder', 6, 'Stück')}${num('band-centre', 'Mitte ab Boden', v(WandCentreLine.get(state)))}
      ${num('band-width', 'Bildbreite', v(40))}${num('band-height', 'Bildhöhe', v(50))}
      ${num('band-gap', 'Abstand', v(8))}${num('band-clear', 'Mindestens zur Ecke', v(20))}</div>
    <label class="room-check"><input type="checkbox" id="band-replace"> Bilder, die dort sind, ersetzen</label>
    <p class="room-bad" id="room-bad" role="alert" hidden></p>
    <div class="room-acts"><button type="button" class="btn btn-primary" id="btn-room-apply">Platzieren</button></div>`;
_ruShow();
WandRoomUI._bandChanged();
document.getElementById('band-count').focus();
};
WandRoomUI._band = function () {
const row = WandRoom.row(state, state.activeWallId), $ = id => document.getElementById(id), cm = id => WandUnits.readFigure($(id));
const a = +$('band-from').value, b = +$('band-to').value, ids = row.wallIds.slice(Math.min(a, b), Math.max(a, b) + 1);
const r = WandRoom.band(state, ids, { count: Number($('band-count').value), width: cm('band-width'), height: cm('band-height'), gap: cm('band-gap'), clear: cm('band-clear'), centre: cm('band-centre') });
let wider = null;
const mid = r.ok && r.walls.length === 3 ? r.walls[1] : null, clear = cm('band-clear'), w0 = cm('band-width');
if (mid && mid.frames.length > 1 && mid.left > clear + 5) {
const W = WandRoom.stateOf(state, mid.wallId).wall.width, g = Math.floor((W - 2 * clear - mid.frames.length * w0) / (mid.frames.length - 1) * 10) / 10;
const t = WandRoom.band(state, ids, { count: Number($('band-count').value), width: w0, height: cm('band-height'), gap: g, clear, centre: cm('band-centre') });
if (t.ok && t.walls[1].left < clear + 5) wider = g;
}
const hang = ids.reduce((n, id) => n + WandRoom.stateOf(state, id).frames.length, 0);
if (r.ok) for (const w of r.walls) {
const d = WandRoom.stateOf(state, w.wallId), zones = WandZones.list(d);
const hit = WandZones.findIssues({ zones, wall: d.wall, frames: w.frames.map((f, i) => ({ id: String(i), name: '', ...f, drillPoints: [] })) }, 0.05).frameHits[0];
if (hit) r.notes.push(`An Wand ${w.letter} ist „${zones.find(z => z.id === hit.zoneId).label}“ im Weg.`);
if (!$('band-replace').checked && d.frames.some(q => w.frames.some(f => q.x < f.x + f.width && f.x < q.x + q.width && q.y < f.y + f.height && f.y < q.y + q.height))) r.notes.push(`An Wand ${w.letter} ist dort schon ein Bild.`);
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
WandRoomUI.applyBand = function () {
const r = WandRoomUI._band(), rep = document.getElementById('band-replace').checked && r.hang > 0, from = state.activeWallId;
if (!r.ok) return _ruBad(r.notes[0]);
if (!WandPlan.allow('walls')) return false;
if (rep) {
WandDialogs.confirm(`${r.hang === 1 ? 'Das Bild' : `Alle ${r.hang} Bilder`} an diesen Wänden und ihre Regeln durch das Band ersetzen?`, { ok: 'Band platzieren' }, () => _ruHangBand(r, rep, from));
return false;                                                   // done on the answer
}
return _ruHangBand(r, rep, from);
};
function _ruHangBand(r, rep, from) {
WandRoomUI.closeSheet();
let n = 0;
const over = [];
WandRoomUI._keepHistory(() => {
for (const w of r.walls) {
if (state.activeWallId !== w.wallId) WandWalls.switchTo(state, w.wallId);
if (rep) { state.frames = []; state.constraints = []; state.groups = []; state.guideLocks = []; }
const made = w.frames.map(f => createFrame({ name: `Band ${++n}`, ...f, orientation: f.width > f.height ? 'landscape' : 'portrait', shape: f.width === f.height ? 'square' : 'rectangle', mountOffset: Math.min(10, Math.round(f.height / 4)) }));
state.frames.push(...made);
applyAndCommit(made.map(f => f.id));
if (applyAndCommit.over) over.push(applyAndCommit.over);
}
if (state.activeWallId !== from) WandWalls.switchTo(state, from);
_afterVariantSwap();
}, 'step');
if (window.setEditMode) setEditMode('frames');
refreshUI();
showRuleToast([`${n} Bilder über ${r.walls.length} Wände platziert. Rückgängig nimmt alle zusammen zurück.`, ...over].join(' '));
return true;
}
WandRoomUI.mapSvg = function (size = 104, letterPx = 11) {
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
      <text x="${_ruNum(m[0])}" y="${_ruNum(-m[1] + 4 * t)}" text-anchor="middle" font-size="${_ruNum(letterPx * t)}">${wl.letter}</text>
      ${letterPx > 11 ? (c => `<rect class="room-map-colour" x="${_ruNum(m[0] + wl.along[0] * 14 * t - 5 * t)}" y="${_ruNum(-(m[1] + wl.along[1] * 14 * t) - 1 * t)}" width="${_ruNum(10 * t)}" height="${_ruNum(10 * t)}" rx="${_ruNum(2 * t)}" fill="${c}"/>`)(window.Wand3D ? Wand3D.wallColor(open ? state : WandRoom.stateOf(state, wl.wallId)) : '#f5f3ee') : ''}</g>`;
});
return out + '</svg>';
};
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
function _ruAngle() {
const picked = +document.querySelector('input[name="room-corner"]:checked').value;
return picked || WandRoom.cleanAngle(document.getElementById('room-angle').value);
}
function _ruShow() {
const ov = document.getElementById('room-overlay'), home = window.WandHome && WandHome.on(), from = document.activeElement;
if (home && ov.style.display === 'none') {
ov._from = from && from !== document.body ? from : null;                       // read by WandDialogs._onShown, which runs only after the sheet took the focus
ov._behind = [...document.querySelectorAll('.app-body, #home-dock, .header-left, #view-switch, .header-actions')].filter(e => !e.inert);
for (const e of ov._behind) e.inert = true;
}
ov.style.display = 'flex';
}
WandRoomUI.openSheet = function (what) {
const box = document.getElementById('room-body'), title = document.getElementById('room-title'), letter = id => WandRoom.letter(state, id);
WandRoomUI._sheet = what;
if (what.mode === 'band') return WandRoomUI._openBand(box, title);
if (what.mode === 'room') return WandRoomUI._openRoom(box, title, what.side, what.zone);
if (what.mode === 'join') {
const me = WandWalls.active(state), row = me && WandRoom.row(state, me.id);      // no rooms yet: they begin when the wall is joined
const free = !me ? [] : WandWalls.wallsOf(state, me.roomId).filter(w => w.id !== me.id && !WandRoom.row(state, w.id) && WandRoom.joinable(state, w.id));
const far = WandRoomUI.canClose() ? row.wallIds[what.side === 'left' ? row.wallIds.length - 1 : 0] : null;
const full = row && row.wallIds.length >= WandRoom.MAX_WALLS;
const size = cm => (WandUnits.tape() ? WandUnits.figureAttrs(cm) : `type="number" inputmode="decimal" step="0.1" min="1" value="${cm == null ? '' : _ruNum(WandUnits.cmToDisplay(cm))}"`);
title.innerHTML = `Wand <i>${what.side === 'left' ? 'links' : 'rechts'}</i> anfügen`;
box.innerHTML = `<label class="room-field">Welche Wand?<select id="room-which">${full ? '' : '<option value="">Neue Wand</option>'}${full ? '' : free.map(w => `<option value="${escHtml(w.id)}">${escHtml(w.name)}</option>`).join('')}${far ? `<option value="${escHtml(far)}">Wand ${letter(far)} (${escHtml(_ruWall(far).name)}): der Raum schliesst sich</option>` : ''}</select></label>
      <div class="room-size" id="room-size"><label class="room-field">Breite<span><input ${size(null)} id="room-width"> ${WandUnits.fieldUnit()}</span></label>
        <label class="room-field">Höhe<span><input ${size(state.wall.height)} id="room-height"> ${WandUnits.fieldUnit()}</span></label></div>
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
_ruShow();
WandRoomUI._sheetChanged();
(document.getElementById('room-width') || document.querySelector('input[name="room-corner"]:checked')).focus();
};
WandRoomUI._openRoom = function (box, title, mark, zone) {
title.textContent = 'Dein Raum';
const near = WandRoom.neighbours(state, state.activeWallId), row = WandRoom.row(state, state.activeWallId), add = WandRoomUI.canAdd();
const ends = row ? { left: row.wallIds[0], right: row.wallIds[row.wallIds.length - 1] } : { left: state.activeWallId, right: state.activeWallId };
const side = s => (add && !(row && row.closed) ? `<button type="button" class="btn ${mark === s ? 'btn-primary is-marked' : 'btn-secondary'} room-add-side" data-room-add-side="${s}" aria-label="${escHtml(`Wand ${s === 'left' ? 'links' : 'rechts'} von Wand ${WandRoom.letter(state, ends[s]) || 'A'} anfügen`)}">anfügen</button>` : '<span></span>');
const kind = window.WandStuds && state.wall.studs ? WandStuds.materialWord(state.wall.studs.material) : null;
const unit = WandUnits.getSystem(), built = WandZones.list(state).filter(WandZones.builtIn).sort((a, b) => a.x - b.x);
box.innerHTML = `<div class="room-units" role="group" aria-label="Masse in"><span>Masse in</span>${[['metric', 'cm'], ['imperial', 'Fuss und Zoll']].map(([v, t]) => `<button type="button" class="room-unit" data-room-unit="${v}" aria-pressed="${unit === v}">${t}</button>`).join('')}</div>
    <p class="room-hint room-from-above">von oben gesehen</p>
    <div class="room-top">${side('left')}<div class="room-top-map">${WandRoomUI.mapSvg(220, 18)}</div>${side('right')}</div>
    ${add || WandRoomUI.canClose() ? `<button type="button" class="home-link room-join-detail" id="room-join-detail" data-side="${mark || 'right'}">Mit eigener Breite und Ecke anfügen</button>` : ''}
    <p class="room-hint">${row ? 'Wand antippen: dorthin wechseln.' : 'Mit einer Nebenwand siehst du Bilder über die Ecke.'}${add ? '' : row && row.closed ? ' Der Raum ist geschlossen.' : row ? ` Höchstens ${WandRoom.MAX_WALLS} Wände.` : ''}</p>
    ${window.WandShape ? `<div class="room-shape" role="group" aria-label="Form der Wand"><span>Form</span>${[['flat', 'Gerade', !state.wall.slope && !WandShape.niches(state.wall).length], ['slope', 'Dachschräge', !!state.wall.slope], ['niche', 'Nische', !!WandShape.niches(state.wall).length]].map(([v, t, on]) => `<button type="button" class="room-shape-kind" data-room-shape="${v}" aria-pressed="${on}">${WandShape.icon(v)}<span>${t}</span></button>`).join('')}</div>` : ''}
    ${built.length ? `<div class="room-built" role="group" aria-labelledby="room-built-title"><span id="room-built-title">Eingebaut</span>${built.map(z => `<button type="button" class="room-built-thing${z.id === zone ? ' is-marked' : ''}" data-room-zone="${escHtml(z.id)}"><span>${escHtml(z.label)}</span><small>${escHtml(`${WandUnits.formatLength(z.x, 0)} von links`)}</small></button>`).join('')}</div>` : ''}
    <div class="room-size-row"><span>${escHtml(`${WandUnits.compact() && WandUnits.isImperial() ? WandUnits.formatDimensions(state.wall.width, state.wall.height) : `${WandUnits.formatValue(state.wall.width, 0)} × ${WandUnits.formatLength(state.wall.height, 0)}`}${kind ? `, ${kind}` : ''}`)}</span><button type="button" class="home-link" id="btn-room-measures">Masse ändern</button></div>
    <div class="room-size-row room-colour"><label class="room-colour-now"><input type="color" id="home-wall-color" value="${escHtml(Wand3D.wallColor())}" aria-label="Farbe von Wand ${WandRoom.letter(state, state.activeWallId) || 'A'}">Farbe</label><input type="text" id="home-wall-code" value="${escHtml(Wand3D.wallColor())}" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Farbcode"></div>
    <p class="room-bad" id="room-colour-bad" role="alert" hidden>Ein Farbcode hat sechs Zeichen, zum Beispiel #cfe0d4.</p>
    ${window.WandWalls && WandWalls.list(state).length > 1 ? '<button type="button" class="home-link" id="btn-room-colour-all">Für alle Wände übernehmen</button>' : ''}`;
_ruShow();
(document.querySelector('.room-built-thing.is-marked') || document.querySelector('.room-add-side.is-marked') || document.getElementById('btn-room-measures')).focus();
void near;
};
WandRoomUI._colour = function (field) {
let v = field.value.trim().replace(/^#/, '').toLowerCase();
if (/^[0-9a-f]{3}$/.test(v)) v = v.replace(/./g, '$&$&');
const ok = /^[0-9a-f]{6}$/.test(v);
document.getElementById('room-colour-bad').hidden = ok;
if (!ok) return false;
if (`#${v}` !== Wand3D.wallColor()) { Wand3D.setWallColor(`#${v}`); refreshUI(); }
document.getElementById('home-wall-color').value = document.getElementById('home-wall-code').value = `#${v}`;
document.querySelector('.room-top-map').innerHTML = WandRoomUI.mapSvg(220, 18);
return true;
};
WandRoomUI.closeSheet = function () {
const ov = document.getElementById('room-overlay');
ov.style.display = 'none'; WandRoomUI._sheet = null;
for (const e of ov._behind || []) e.inert = false;
ov._behind = null;
};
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
if (from !== undefined && WandRoomUI._sheet) WandRoomUI._sheet.changed = _ruOtherAngle();      // by hand; a radio has no id, so `from` is '' then
};
function _ruBad(text) { const b = document.getElementById('room-bad'); b.textContent = text || ''; b.hidden = !text; return !!text; }
function _ruOtherAngle() {
const what = WandRoomUI._sheet, row = what && what.mode === 'corner' && WandRoom.row(state, what.wallId);
return !!row && _ruAngle() !== row.corners[row.wallIds.indexOf(what.wallId)];
}
WandRoomUI.pending = () => !!WandRoomUI._sheet && !!WandRoomUI._sheet.changed && _ruOtherAngle();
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
const w = WandUnits.readFigure(document.getElementById('room-width')), h = WandUnits.readFigure(document.getElementById('room-height'));
if (!(w >= 20 && w <= 2000)) { document.getElementById('room-width').focus(); return _ruBad('Die Breite fehlt. Möglich sind 20 cm bis 20 m.'); }
if (!(h >= 50 && h <= 1000)) { document.getElementById('room-height').focus(); return _ruBad('Die Höhe fehlt. Möglich sind 50 cm bis 10 m.'); }
WandRoomUI._ensure(); from = state.activeWallId;
const color = state.wall.color || null, wall = WandWalls.create(state, {});
if (!wall) return _ruBad(`Ein Projekt hat höchstens ${WandWalls.MAX_WALLS} Wände.`);
state.wall.width = state.wall.widthConfirmed = w; state.wall.height = h; state.wall.color = color;      // the width was typed: nobody has to confirm it again (home-ready.js)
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
(document.getElementById('wall-view') || bar).prepend(btn);
if (bar.contains(btn)) bar.append(btn);
btn.addEventListener('click', () => WandRoomUI.setWhole(!WandRoomUI.whole()));
const map = document.createElement('div');
map.id = 'room-map'; map.className = 'room-map'; map.hidden = true;
area.append(map);
const ov = document.createElement('div');
ov.id = 'room-overlay'; ov.className = 'print-overlay'; ov.style.display = 'none';
ov.innerHTML = `<div class="print-content room-dialog" role="dialog" aria-labelledby="room-title"><div class="print-header"><h1 id="room-title"></h1><button type="button" id="btn-room-close" class="btn btn-secondary btn-close" aria-label="Schliessen" title="Schliessen">${WandIcons.svg('close', 18)}</button></div><div id="room-body"></div></div>`;
document.body.append(ov);
if (window.WandHome && WandHome.on()) {
new MutationObserver(WandHome.stepMark).observe(ov, { attributes: true, attributeFilter: ['style'] });
ov.setAttribute('aria-modal', 'false');                             // the three steps work beside it, so they belong to its Tab ring (dialogs.js)
ov._beside = () => [...document.querySelectorAll('#home-steps button')];
document.querySelector('.app-header').addEventListener('click', e => { if (WandRoomUI._sheet && !e.target.closest('#home-steps')) WandRoomUI.closeSheet(); });      // beside the steps the header is like the dimmed page: a tap closes
}
document.getElementById('btn-room-close').addEventListener('click', WandRoomUI.closeSheet);
ov.addEventListener('input', e => { if (!/^home-wall-co/.test(e.target.id)) WandRoomUI._sheetChanged(e.target.id); });
ov.addEventListener('change', e => (/^home-wall-co/.test(e.target.id) ? WandRoomUI._colour(e.target) : WandRoomUI._sheetChanged(e.target.id)));
ov.addEventListener('keydown', e => {
if (e.key === 'Enter' && e.target.id === 'home-wall-code') { e.preventDefault(); WandRoomUI._colour(e.target); return; }
if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); WandRoomUI.apply(); }
if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.room-top-map [data-room-wall]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
ov.addEventListener('click', e => {
if (e.target.closest('#btn-room-apply')) return WandRoomUI.apply();
const addSide = e.target.closest('[data-room-add-side]');
if (addSide) { WandRoomUI.closeSheet(); return WandRoomUI.addSide(addSide.dataset.roomAddSide); }
if (e.target.closest('#btn-room-measures')) { WandRoomUI.closeSheet(); return WandRoomUI.measures(); }
const unit = e.target.closest('[data-room-unit]');
if (unit) {                                                       // the whole project: every wall, picture, the card and the plan
if (unit.dataset.roomUnit !== WandUnits.getSystem()) { handleUnitSystemChange(unit.dataset.roomUnit); WandUnits.updateAllLabels(); }
WandRoomUI._openRoom(document.getElementById('room-body'), document.getElementById('room-title'), WandRoomUI._sheet && WandRoomUI._sheet.side, WandRoomUI._sheet && WandRoomUI._sheet.zone);
return document.querySelector(`[data-room-unit="${unit.dataset.roomUnit}"]`)?.focus();
}
const thing = e.target.closest('[data-room-zone]');                // its settings, and it can be moved: the only way there with a finger (job 48)
if (thing) { WandRoomUI.closeSheet(); if (window.Wand3D && Wand3D.active) Wand3D.setViewMode('2d'); return selectZone(thing.dataset.roomZone); }
const shape = e.target.closest('[data-room-shape]');
if (shape) { WandRoomUI.closeSheet(); const k = shape.dataset.roomShape; if (k === 'slope') return WandShape.open(); if (k === 'niche') return void WandShape.addNiche(); return WandShape.straight(); }
if (e.target.closest('#btn-room-colour-all')) { Wand3D.setWallColor(Wand3D.wallColor(), true); WandRoomUI.closeSheet(); refreshUI(); return showRuleToast('Alle Wände haben jetzt diese Farbe. Rückgängig nimmt es zurück.'); }
const detail = e.target.closest('#room-join-detail');
if (detail) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'join', side: detail.dataset.side }); return; }
const wall = e.target.closest('.room-top-map [data-room-wall]');
if (wall) { WandRoomUI.closeSheet(); if (wall.dataset.roomWall !== state.activeWallId) WandRoomUI.open(wall.dataset.roomWall); return; }
const wide = e.target.closest('#room-band-wider');
if (wide) { const i = document.getElementById('band-gap'), cm = +wide.dataset.gap; i.value = i.defaultValue = WandUnits.tape() ? WandUnits.feetInches(cm) : _ruNum(WandUnits.cmToDisplay(cm)); i.dataset.cm = cm; return WandRoomUI._bandChanged(); }
if (e.target.closest('#btn-room-band')) return WandRoomUI.openSheet({ mode: 'band' });
const sep = e.target.closest('[data-room-separate]');
if (sep) { WandRoom.separate(state, sep.dataset.roomSeparate); WandRoomUI._done(); }
const eq = e.target.closest('[data-room-equal]');
if (eq) { const id = WandRoomUI._sheet.wallId; WandRoomUI.closeSheet(); WandRoomUI.setCornerGap(id, +eq.dataset.roomEqual); }
});
let down = null;
area.addEventListener('mousedown', e => { down = [e.clientX, e.clientY]; }, true);
const act = e => {
if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
const sel = e.type === 'mouseup' ? '[data-room-wall]' : '[data-room-add], [data-room-seam], [data-room-strip], [data-room-pill], .room-map [data-room-wall]';
let el = e.type === 'mouseup' ? (e.button === 0 && down ? [...document.elementsFromPoint(e.clientX, e.clientY)].map(x => x.closest('#wall-svg [data-room-wall]')).find(Boolean) : null)
: e.type === 'keydown' ? e.target.closest('[data-room-add], [data-room-seam], [data-room-strip], [data-room-pill], [data-room-wall]') : e.target.closest(sel);
if (!el || state.drag) return;
if (el.dataset.roomPill) WandRoomUI.openSheet({ mode: 'room' });
else if (el.dataset.roomGoto) WandRoomUI.open(el.dataset.roomGoto);
else if (el.dataset.roomStrip) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'room', side: el.dataset.roomStrip }); }
else if (el.dataset.roomAdd) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'join', side: el.dataset.roomAdd }); }
else if (el.dataset.roomSeam) WandRoomUI.openSheet({ mode: 'corner', wallId: el.dataset.roomSeam });
else WandRoomUI.open(el.dataset.roomWall);
};
area.addEventListener('click', act);
area.addEventListener('mouseup', e => { act(e); down = null; });
area.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-room-add], [data-room-seam], [data-room-strip], [data-room-pill], [data-room-wall]')) { e.preventDefault(); down = null; act(e); } });
for (const t of ['mousedown', 'dblclick']) map.addEventListener(t, e => e.stopPropagation());
document.addEventListener('keydown', e => {
if ((e.key !== '[' && e.key !== ']') || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('.print-overlay[style*="flex"]') || (window.WandDialogs && WandDialogs.overWall())) return;
const n = WandRoom.neighbours(state, state.activeWallId)[e.key === '[' ? 'left' : 'right'];
if (n) { e.preventDefault(); WandRoomUI.open(n.wallId); }
});
WandRoomUI._stamp();                                      // the step app.js took before this file came
WandRoomUI.update();
if (window.WandHome && WandHome.on() && typeof render === 'function' && !document.querySelector('#wall-svg [data-room-pill]')) render();
})();
