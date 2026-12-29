window.WandRoomUI = window.WandRoomUI || {};
WandRoomUI._whole = null;          // null: decide by the window's width
WandRoomUI._sheet = null;          // what the sheet, or the page in "Wände", is doing: { mode: 'add'|'join'|'corner'|'band', side, wallId }; 'add' only in Zuhause. There also `wall`: which wall was open, `from`: the page before it, `other`: an angle of one's own is asked for
WandRoomUI.whole = () => (window.WandRoomPage && WandRoomPage.on && ['wand', 'farbe'].includes(WandRoomPage.tab) ? WandRoomPage.wide : WandRoomUI._whole == null ? innerWidth > 760 : WandRoomUI._whole);
WandRoomUI.GAP = 12;
const _ruApartPx = () => (!!window.WandRoomPage && WandRoomPage.on ? WandRoomUI.GAP : 0);
WandRoomUI.flat = function (k = state.view.pxPerCm * state.view.zoom) {
if (!window.WandRoom || !WandRoom.row(state, state.activeWallId)) return null;
const gap = _ruApartPx() / k, all = WandRoom.unfold(state, state.activeWallId).map((u, i) => ({ ...u, x: u.x + i * gap }));      // always one row, also of eight walls: how they stand beside each other is what it shows (owner's draft of job 56)
const me = all.find(u => u.wallId === state.activeWallId);
return all.map(u => ({ ...u, x: u.x - me.x, y: u.y - me.y, open: u === me }));
};
WandRoomUI.fitBox = function () {
if (!WandRoomUI.whole()) return null;
const of = flat => {
if (!flat) return null;
const x = Math.min(...flat.map(u => u.x)), y = Math.min(...flat.map(u => u.y));
return { x, y, width: Math.max(...flat.map(u => u.x + u.width)) - x, height: Math.max(...flat.map(u => u.y + u.height)) - y };
};
if (!_ruApartPx()) return of(WandRoomUI.flat());
let box = of(WandRoomUI.flat(Infinity));                                     // the gap is in px, so how many cm it takes follows from the size that fits: each round is about five times nearer
for (let i = 0; box && i < 6; i++) box = of(WandRoomUI.flat(WandFull.fit(box).pxPerCm));
return box;
};
function _ruWall(id) { return WandWalls.list(state).find(w => w.id === id); }
const _ruNum = v => String(+(+v).toFixed(2));
function _ruLook(u) {
const d = WandRoom.stateOf(state, u.wallId), home = window.WandHome && WandHome.on();
if (window.WandRoomPage && WandRoomPage.plan()) return WandRoomPage.wallSvg(u, d);
let out = `<rect width="${u.width}" height="${u.height}" fill="${window.WandHome && WandHome.on() ? WandHome.wallFill(d) : '#fdfbf5'}"/>`;      // each wall in its own colour
const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
for (const z of WandZones.list(d).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
out += home ? WandFurniture.frontSvg(z, z.x, z.y, z.width, z.height)
: `<rect x="${_ruNum(z.x)}" y="${_ruNum(z.y)}" width="${_ruNum(z.width)}" height="${_ruNum(z.height)}" fill="#e4ddd1" stroke="#cfc5b5" stroke-width="0.6"/>`;
}
drawOrder(d.frames).forEach((f, i) => {
const id = `rn-${u.wallId}-${i}`, imageId = _vcImageId(f), round = f.shape === 'circle' || f.shape === 'oval';
const full = (imageId && window.WandLocalImages && WandLocalImages.getCachedObjectUrl(imageId)) || f.imageDataUrl || f.thumbnailDataUrl || null;
const mat = full && !round && window.WandCard && WandCard.board(f), rim = mat ? 2 * mat.inset : 0;          // job 37: a passepartout in its own colour
const cut = WandCrop.clean(f.crop), need = cut ? WandCrop.box(cut, 0, 0, f.width - rim, f.height - rim) : { width: f.width - rim, height: f.height - rim };
const url = window.WandWallPhoto ? WandWallPhoto.url(full, scale(need.width), scale(need.height), f) : full;      // a copy no larger than the screen needs
const shape = a => round ? `<ellipse cx="${_ruNum(f.x + f.width / 2)}" cy="${_ruNum(f.y + f.height / 2)}" rx="${_ruNum(f.width / 2)}" ry="${_ruNum(f.height / 2)}" ${a}/>`
: `<rect x="${_ruNum(f.x)}" y="${_ruNum(f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}" ${a}/>`;
if (mat) out += `${shape(`fill="${mat.colour}"`)}${WandCrop.svg(f, escHtml(url), _ruNum(f.x + mat.inset), _ruNum(f.y + mat.inset), _ruNum(f.width - 2 * mat.inset), _ruNum(f.height - 2 * mat.inset), { id })}`;
else out += url ? `<clipPath id="${id}">${shape('')}</clipPath>${WandCrop.svg(f, escHtml(url), _ruNum(f.x), _ruNum(f.y), _ruNum(f.width), _ruNum(f.height), { clip: id })}` : shape('fill="#fff"');
out += shape(WandKind.bare(f) ? 'fill="none" stroke="#b9b4aa" stroke-width="0.6"' : 'fill="none" stroke="#2b2b2b" stroke-width="1.4"');
});
return out + `<rect class="room-veil" width="${u.width}" height="${u.height}"/>`;
}
WandRoomUI.behind = function () {
const flat = WandRoomUI.flat();
if (!flat) return '';
const k = state.view.pxPerCm * state.view.zoom, blue = !!window.WandRoomPage && WandRoomPage.plan();
return flat.filter(u => !u.open).map(u => {
const p = toSvg(u.x, u.y), w = _ruWall(u.wallId);
return `<g class="room-neighbour" data-room-wall="${escHtml(u.wallId)}" role="button" tabindex="0" aria-label="${escHtml(`Wand ${u.letter}, ${w.name}, öffnen`)}">
      <g transform="translate(${_ruNum(p.x)} ${_ruNum(p.y)}) scale(${k})">${_ruLook(u)}</g>
      <rect x="${_ruNum(p.x)}" y="${_ruNum(p.y)}" width="${_ruNum(u.width * k)}" height="${_ruNum(u.height * k)}" fill="none" stroke="#8b8e99" stroke-width="1.5"/>${blue ? `<g transform="translate(${_ruNum(p.x)} ${_ruNum(p.y)}) scale(${k})">${WandRoomPage.tintSvg(u.wallId, u.letter, WandRoom.stateOf(state, u.wallId), k, WandRoomPage.above(p.y))}</g>` : ''}</g>`;
}).join('');
};
WandRoomUI.front = function () {
if (!window.WandRoom || (window.Wand3D && Wand3D.active)) return '';
const flat = WandRoomUI.flat(), k = state.view.pxPerCm * state.view.zoom, W = state.wall.width, H = state.wall.height;
let out = '';
if (window.WandRoomPage && WandRoomPage.tinted()) return '';                      // the colours of the walls: a tap on a wall means the wall, all of it
if (_ruHome()) out = _ruSeams(flat || [], k);
else for (const u of flat || []) {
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
function _ruSeams(flat, k) {
const page = window.WandRoomPage, still = !!state.drag || !!(page && page.thing && page.thing()) || !!(page && page.seeking && page.seeking()) || !!(window.WandSelect && WandSelect.on);
return flat.map((u, i) => {
const n = flat[i + 1];
if (u.corner == null || !n) return '';                                         // the closing corner has no seam in the flat view
const x = toSvg(u.x + u.width, 0).x + _ruApartPx() / 2, y = v => toSvg(0, v).y, top = Math.min(y(u.y), y(n.y)), end = Math.max(y(u.y + u.height), y(n.y + n.height));
const head = !WandRoomUI.whole() && (u.open || n.open) ? _ruHead() : null;
const label = escHtml(`Ecke zwischen ${u.letter} und ${n.letter}, ${_ruNum(u.corner)}°, ändern`), side = (q, left) => {
const wide = Math.min(22, q.width * k / 3), a = left ? x - wide : x, b = left ? x : x + wide;
const all = q.open ? _ruFree(a, b, y(0), k, q.width, q.height, true) : [[y(q.y), y(q.y + q.height)]];
return (head == null ? all : q.open ? [[head, y(0)], ...all].map(([c, d]) => [Math.max(c, head), Math.min(d, head + 44)]) : [[head, Math.min(end, head + 44)]]).filter(([c, d]) => d - c > 0.5)
.map(([c, d]) => `<rect class="room-seam-hit" x="${_ruNum(a)}" y="${_ruNum(c)}" width="${_ruNum(b - a)}" height="${_ruNum(d - c)}"/>`).join('');
};
const hit = still ? '' : side(u, true) + side(n, false);
return `<g class="room-seam" data-room-seam="${escHtml(u.wallId)}" role="button" tabindex="0" aria-label="${label}"><title>${label}</title>
      <line x1="${_ruNum(x)}" y1="${_ruNum(head == null ? top - 4 : Math.min(top - 4, head + 14))}" x2="${_ruNum(x)}" y2="${_ruNum(end + 6)}"/>${hit}</g>`;
}).join('');
}
function _ruHead() {
const y = toSvg(0, 0).y - 44;
return window.WandFull && WandFull.headEnd ? Math.max(y, WandFull.headEnd() - document.getElementById('svg-wrapper').getBoundingClientRect().top) : y;
}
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
const row = WandRoom.row(state, state.activeWallId) || (_ruHome() ? _ruApart() : null);      // a wall that stands beside the others can only go to them (`offers`)
return !(row && (row.closed || row.wallIds.length >= WandRoom.MAX_WALLS));
};
WandRoomUI.strips = function () {
if (!window.WandRoom || (window.Wand3D && Wand3D.active) || state.drag) return '';
if (window.WandRoomPage && WandRoomPage.on && WandRoomPage.thing()) return '';      // "Dein Raum", something is chosen: its corners may lie on the strip
if (window.WandRoomPage && WandRoomPage.seeking && WandRoomPage.seeking()) return '';      // a stud is looked for: near the wall's end a finger means the line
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
      ${_ruStripHit(side, x, o, k, W, H, n && !atEnd(side) ? _ruHead() + 44 : o.y)}
      <rect class="room-strip-bar" x="${_ruNum(x - 4.5)}" y="${_ruNum(o.y)}" width="9" height="${_ruNum(H * k)}" rx="2"/></g>`;
}
return out;
};
function _ruStripHit(side, x, o, k, W, H, from) {
const a = x - 22, b = x + 22, edge = side === 'left' ? o.x : o.x + W * k;
const outA = side === 'left' ? a : Math.max(a, edge), outB = side === 'left' ? Math.min(b, edge) : b;
const inA = side === 'left' ? Math.max(a, edge) : a, inB = side === 'left' ? b : Math.min(b, edge);
const rect = (x0, x1, up, y1) => { const y0 = Math.max(up, from); return x1 - x0 > 0.5 && y1 - y0 > 0.5 ? `<rect class="room-strip-hit" x="${_ruNum(x0)}" y="${_ruNum(y0)}" width="${_ruNum(x1 - x0)}" height="${_ruNum(y1 - y0)}"/>` : ''; };
const out = rect(outA, outB, o.y, o.y + H * k);
if (inB - inA <= 0.5) return out;
const free = _ruFree(inA, inB, o.y, k, W, H);
if (free.length === 1 && free[0][0] === o.y && free[0][1] === o.y + H * k) return rect(a, b, o.y, o.y + H * k);      // no picture there: one piece, as before
return out + free.map(([c, d]) => rect(inA, inB, c, d)).join('');
}
function _ruFree(inA, inB, top, k, W, H, all) {
const pad = 4, cuts = [];
const least = matchMedia('(pointer: coarse)').matches ? 44 : 24, grow = v => Math.max(0, (least - v) / 2);
const things = WandZones.list(state).filter(z => (all || WandZones.builtIn(z)) && (!WandZones.isArea(z) || (window.WandRoomPage && WandRoomPage.on)));
for (const f of [...state.frames, ...things]) {
const gx = things.includes(f) ? grow(f.width * k) : 0, gy = things.includes(f) ? grow(f.height * k) : 0;
const c = toSvg(f.x, f.y), p = { x: c.x - gx, y: c.y - gy }, w = f.width * k + 2 * gx, h = f.height * k + 2 * gy;
const own = all && things.includes(f) && f.id === state.ui.selectedZoneId ? 26 : pad;      // the corners one pulls at reach beyond it
if (p.x + w + own <= inA || p.x - own >= inB) continue;
cuts.push([p.y - own, p.y + h + own]);
}
if (window.WandRoomPage && WandRoomPage.plan() && WandRail.isRail(state)) { const y = toSvg(0, WandRail.get(state).railYCm).y; cuts.push([y - least / 2, y + least / 2]); }      // the rail reaches to the wall's end: there, too, a finger on it means the rail
cuts.sort((m, n) => m[0] - n[0]);
const end = top + H * k, free = [];
let y = top;
for (const [c0, c1] of cuts) { if (Math.min(c0, end) - y > 0.5) free.push([y, Math.min(c0, end)]); y = Math.max(y, c1); }
if (end - y > 0.5) free.push([y, end]);
return free;
}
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
WandRoomUI.forgetAhead = () => {
if (!WandRoomUI._gone.size) return;
const known = new Set((state.history || []).flatMap(s => JSON.parse(s).wallKeys || []));
for (const key of [...WandRoomUI._gone.keys()]) if (!known.has(key)) WandRoomUI._gone.delete(key);
};
function _ruApart() {
const me = WandWalls.active(state), room = me && !WandRoom.row(state, me.id) && WandWalls.rooms(state).find(r => r.id === me.roomId);
return (room && room.row) || null;
}
WandRoomUI.offers = function (side) {
const me = WandWalls.active(state), row = me && WandRoom.row(state, me.id), apart = _ruApart(), end = (r, s) => r.wallIds[s === 'left' ? 0 : r.wallIds.length - 1];
if (apart) return apart.closed || apart.wallIds.length >= WandRoom.MAX_WALLS ? [] : [{ key: 'row', wallId: end(apart, side === 'left' ? 'right' : 'left') }];
const free = me && WandRoomUI.canAdd() ? WandWalls.wallsOf(state, me.roomId).filter(w => w.id !== me.id && !WandRoom.row(state, w.id) && WandRoom.joinable(state, w.id)) : [];
return [...(WandRoomUI.canAdd() ? [{ key: 'new' }] : []), ...free.map(w => ({ key: 'free', wallId: w.id })), ...(WandRoomUI.canClose() ? [{ key: 'close', wallId: end(row, side === 'left' ? 'right' : 'left') }] : [])];
};
function _ruJoin(side, to, angle) {
if (to.key === 'row') return WandRoom.join(state, to.wallId, side === 'left' ? 'right' : 'left', state.activeWallId, angle, _ruTyped(angle));
const row = WandRoom.row(state, state.activeWallId), at = row ? row.wallIds[side === 'left' ? 0 : row.wallIds.length - 1] : state.activeWallId;
return WandRoom.join(state, at, side, to.wallId, angle, _ruTyped(angle));
}
const _ruTyped = a => !_RU_CORNERS.some(c => c[0] === a);
WandRoomUI.addSide = function (side) {
if (!WandRoomUI.canAdd() || !WandPlan.allow('walls')) return null;
if (_ruApart() && _ruHome()) { WandRoomUI.openSheet({ mode: 'add', side }); return null; }      // the others keep their row
const inRoom = !!window.WandRoomPage && WandRoomPage.on;
if (inRoom && !WandRoomPage.keep()) return null;                                 // a size typed for the open wall counts first
WandRoomUI.leavePage();
WandRoomUI._ensure();
const bare = WandRail.isRail(state) ? ', ohne Schiene' : '';                    // the rail stays on its own wall, and the message says so
const from = state.activeWallId, w = state.wall.width, h = state.wall.height, color = state.wall.color || null, wall = WandWalls.create(state, {});
if (!wall) { showRuleToast(`Ein Projekt hat höchstens ${WandWalls.MAX_WALLS} Wände.`); return null; }
state.wall.width = w; state.wall.height = h; state.wall.color = color;           // the new wall in the colour of the open one
WandWalls.switchTo(state, from);
const row = WandRoom.row(state, from), at = row ? row.wallIds[side === 'left' ? 0 : row.wallIds.length - 1] : from;
const met = !!row && _ruHome() && !row.closed && row.wallIds.length > 3 && WandRoom.meets(state, from);      // the new one lies on the first wall (DW-2)
if (!WandRoom.join(state, at, side, wall.id, 90)) { showRuleToast('Diese Wand lässt sich hier nicht anfügen.'); return null; }
WandRoomUI._done();
WandRoomUI.open(wall.id);
const letter = WandRoom.letter(state, wall.id);
if (met) { _ruSaid(`Die Wände treffen sich schon. Besser „Raum schliessen“.`); return wall.id; }
_ruSaid(`Wand ${letter} angefügt${bare}`);      // that its width is assumed stands on its tile; one short line, or it covers the walls it is about
return wall.id;
};
const _ruSaid = text => { if (window.WandImagePool && WandImagePool.showUndoToast) WandImagePool.showUndoToast(text, () => undo(), 8000); };
const _ruHome = () => !!window.WandHome && WandHome.on();
WandRoomUI.canClose = function () {
const r = WandRoom.row(state, state.activeWallId);
if (!r || r.closed || r.wallIds.length < 3) return false;
return !_ruHome() || r.wallIds.length > 3 || WandRoom.meets(state, state.activeWallId);
};
const _ruShift = (u, k) => { for (const v of [state.view, window.WandFull && WandFull._held]) if (v) { v.panX += u.x * k; v.panY += u.y * k; } };
WandRoomUI.open = function (id) {
if (window.WandRoomPage && WandRoomPage.on) WandRoomPage.colourTake();                 // a code typed for this wall is not meant for the next
if (window.WandRoomPage && !WandRoomPage.keep()) return false;
WandRoomUI.leavePage();
const flat = WandRoomUI.flat(), u = flat && flat.find(q => q.wallId === id);
if (!u || u.open || !WandWalls.switchTo(state, id)) return false;
const k = state.view.pxPerCm * state.view.zoom, fitted = state.view.userAdjusted === false;
cancelCameraAnimation();
_ruShift(u, k);
WandRoomUI._keepHistory(() => _afterVariantSwap(), 'replace');
if (window.WandFull && WandFull.on()) { refreshUI(); WandFull.arrive(); return true; }
if (fitted) { if (WandRoomUI.whole()) Object.assign(state.view, computeFitView()); else animateViewTo(computeFitView()); }
refreshUI();
return true;
};
WandRoomUI.go = function (id, quiet) {
const w = _ruWall(id);
if (!w || id === state.activeWallId || (window.WandRoomPage && !WandRoomPage.keep())) return false;
const name = _ruHome() && !quiet ? WandHome.wallName(w) : '';                              // before it is open: then the name of its room is a part of it
if (!WandRoomUI.open(id)) return switchWall(id);                                 // says it itself
if (name) WandImagePool._toast(name);
return true;
};
WandRoomUI.choose = function (id) {
if (!id || id === state.activeWallId) return false;
WandRoomPage.take();
if (!WandRoomUI.go(id, true)) return false;                                      // without a word: the line, the letter and the tick say it
WandRoomUI.showOpen();
return true;
};
function _ruCard(card) {
const keys = document.activeElement === card;
if (WandRoomUI.choose(card.dataset.roomWall) && keys && !document.activeElement.closest('.rp-wall')) document.querySelector('#room-pane-wand .rp-wall[aria-pressed="true"]')?.focus({ preventScroll: true });      // the cards are written anew
}
WandRoomUI.setWhole = function (on) {
WandRoomUI._whole = !!on;
animateViewTo(computeFitView());
WandRoomUI.update();
};
WandRoomUI._keepHistory = function (fn, how) {
if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();      // photos on their way in: their step belongs to the history that stays
const h = state.history, i = state.historyIndex;
fn();
if (!WandRoom.row(state, state.activeWallId) && how === 'replace') return;      // not in a row: a fresh history, as always
state.history = h; state.historyIndex = i;
if (how === 'replace' && i >= 0) { state.history[i] = getSnapshot(); updateUndoRedoButtons(); } else saveToHistory();
};
const _ruColours = () => { const out = {}; for (const w of WandWalls.list(state)) if (w.data && w.data.wall) out[_ruKey(w)] = w.data.wall.color || null; return out; };
WandRoomUI.snapshotExtra = function () {
if (!window.WandRoom || !state.activeWallId) return {};
const row = WandRoom.row(state, state.activeWallId), wallKeys = WandWalls.list(state).map(_ruKey), colours = _ruColours(), room = _ruRoom();
const more = { wallKeys, colours, floor: (room && room.floor) || null, ..._ruPlaces(), ..._ruIdeas() };
if (!row) return { wallId: state.activeWallId, ...more };
const walls = {};
for (const id of row.wallIds) if (id !== state.activeWallId) { const data = _ruWall(id).data; walls[id] = data && { ...data, wall: WandMounting.without(data.wall) }; }      // no part of undo (mounting.js); a copy, not the wall itself
return { wallId: state.activeWallId, ...more, room: { row, walls } };
};
const _ruRoom = () => { const me = WandWalls.active(state); return me && WandWalls.rooms(state).find(r => r.id === me.roomId); };
const _ruPlaces = () => { const l = WandWalls.list(state).filter(w => w.place); return l.length ? { places: Object.fromEntries(l.map(w => [_ruKey(w), w.place])) } : {}; };
WandRoomUI._ideasToo = new Set();
function _ruIdeas() {
const me = WandWalls.active(state);
if (!me || !WandRoomUI._ideasToo.has(_ruKey(me))) return {};
const ideas = {};
for (const v of state.variants || []) if (v.layout) ideas[v.id] = { at: Object.fromEntries((v.layout.frames || []).map(f => [f.id, [f.x, f.y]])), off: (v.layout.constraints || []).filter(c => c.enabled === false).map(c => c.id) };
return { ideas };
}
function _ruIdeasBack(ideas) {
for (const v of state.variants || []) {
const was = v.layout && ideas[v.id];
if (!was) continue;
for (const f of v.layout.frames || []) if (was.at[f.id]) [f.x, f.y] = was.at[f.id];
for (const c of v.layout.constraints || []) if ((c.enabled === false) !== was.off.includes(c.id)) c.enabled = !was.off.includes(c.id);
}
}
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
const before = new Set(_ruTook.size ? state.history.slice(0, state.historyIndex).flatMap(s => JSON.parse(s).wallKeys || []) : []);
const later = () => state.history.slice(state.historyIndex + 1).flatMap(s => JSON.parse(s).wallKeys || []);      // read only when a wall is in question
let made = null;
if (then && d.wallId === state.activeWallId) for (const w of WandWalls.list(state).slice()) {      // a step back: walls made since. Only with the step's own wall open, and only for a step that names its walls
if (w.id === d.wallId || then.includes(_ruKey(w))) continue;
if (!(_ruTook.has(_ruKey(w)) && before.has(_ruKey(w))) && !(made = made || later()).includes(_ruKey(w))) continue;                 // only a wall these steps made themselves: the steps of another idea know nothing of it
WandRoomUI._gone.set(_ruKey(w), w);
if (WandWalls.remove(state, w.id)) changed = true; else WandRoomUI._gone.delete(_ruKey(w));      // out of its row, too
}
if (changed && window.WandProjects) WandProjects.markProjectDirty();           // the wall list is saved: undo of it must be saved too
};
const _ruTook = new Set();
WandRoomUI.took = w => { _ruTook.add(_ruKey(w)); WandRoomUI._gone.set(_ruKey(w), w); };
WandRoomUI.afterRestore = function (d) {
if (!window.WandRoom || !state.activeWallId) return;
_ruRowBack(d);
const room = _ruRoom();
if (room && 'floor' in d && d.wallId === state.activeWallId) room.floor = d.floor;
if (d.wallKeys) for (const w of WandWalls.list(state)) { const p = (d.places || {})[_ruKey(w)] || null; if (w.place || p) w.place = WandRoom.row(state, w.id) ? null : p; }
if (d.ideas) _ruIdeasBack(d.ideas);
for (const w of WandWalls.list(state)) if (w.data && w.data.wall && d.colours && _ruKey(w) in d.colours && (w.data.wall.color || null) !== (d.colours[_ruKey(w)] || null)) w.data.wall.color = d.colours[_ruKey(w)];      // only another one: written over a missing one, null made the step differ from itself
_ruSheetAgain();
};
function _ruSame(el) {
if (el.id) return `#${el.id}`;
if (el.name) return `[name="${el.name}"][value="${el.value}"]`;
const data = el.getAttributeNames().find(n => n.startsWith('data-'));
return data ? `[${data}="${CSS.escape(el.getAttribute(data))}"]` : null;
}
function _ruSheetAgain() {
const what = WandRoomUI._sheet;
if (!what || _ruHome()) return;
const ok = what.mode === 'corner' ? !!_ruCorner(what.wallId) : what.mode === 'band' ? !!WandRoom.row(state, state.activeWallId) : WandRoomUI.offers(what.side).length > 0;
if (!ok) return WandRoomUI.closeSheet();
const box = document.getElementById('room-body'), had = document.activeElement, at = box.contains(had) ? _ruSame(had) : null;
const byHand = i => (i.options ? i.value !== ([...i.options].find(o => o.defaultSelected) || i.options[0]).value : i.value !== i.defaultValue || i.checked !== i.defaultChecked || 'set' in i.dataset);
const typed = what.mode === 'corner' ? [] : [...box.querySelectorAll('input, select')].filter(byHand).map(i => [_ruSame(i), i]);
WandRoomUI.openSheet({ ...what, changed: false }, true);
for (const [q, was] of typed) {
const i = box.querySelector(q);
if (!i) continue;
if (i.options) { if (i.id.startsWith('band-') ? i.length === was.length : [...i.options].some(o => o.value === was.value)) i.value = was.value; continue; }      // "Von" and "Bis" count the walls of the row
if (/radio|checkbox/.test(i.type)) { i.checked = was.checked; continue; }
i.defaultValue = was.defaultValue; i.value = was.value; Object.assign(i.dataset, was.dataset);
}
if (typed.length) WandRoomUI._sheetChanged();
if (!had || document.contains(had)) return;
const to = at && box.querySelector(at);
if (to) to.focus({ preventScroll: true });
if (!to || document.activeElement !== to) document.getElementById('room-overlay').firstElementChild.focus({ preventScroll: true });      // gone, or not seen now ("Anderer Winkel" after a step to 90°)
}
function _ruRowBack(d) {
const me = WandWalls.active(state), room = WandWalls.rooms(state).find(r => r.id === me.roomId);
if (!d.room) { if (WandRoom.row(state, me.id)) WandRoom.separate(state, me.id); return; }
for (const [id, data] of Object.entries(d.room.walls || {})) { const w = _ruWall(id); if (w && w.id !== me.id && data) w.data = { ...data, wall: { ...data.wall, mounting: (w.data && w.data.wall.mounting) || null } }; }
const ok = WandWalls.wallsOf(state, room.id).filter(w => WandRoom.joinable(state, w.id)).map(w => w.id);
room.row = WandRoom.sanitizeRow(d.room.row, ok);
}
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
const hangs = WandMounting.across(f.id);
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
hangs(f.id);
let told = '';
WandRoomUI._keepHistory(() => { _afterVariantSwap(); applyAndCommit([f.id], true); told = settleDrop([f.id]); selectFrame(f.id); }, 'step');
if (state.view.userAdjusted === false) Object.assign(state.view, computeFitView());
refreshUI();
if (window.WandFull && WandFull.on()) { WandFull.arrive(); bringIntoView([f], !dropped); }
showRuleToast(`${WandChecks.called(f)} ist jetzt an Wand ${WandRoom.letter(state, toWallId)}.${rules ? ` ${rules === 1 ? 'Eine Regel' : `${rules} Regeln`} mit Bildern der anderen Wand ${rules === 1 ? 'wurde' : 'wurden'} entfernt.` : ''}${told && ` ${told}`}`);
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
function _ruBandSpan(row, what) {
const last = row.wallIds.length - 1, at = what && what.from && what.from.mode === 'corner' ? row.wallIds.indexOf(what.from.wallId) : -1, me = row.wallIds.indexOf(state.activeWallId);
if (at >= 0 && at < last) return [at, at + 1];
return row.closed ? [0, last] : me < last ? [me, me + 1] : [me - 1, me];
}
WandRoomUI._openBand = function (box, title, again) {
const row = WandRoom.row(state, state.activeWallId), u = WandUnits.unitLabel(), v = cm => _ruNum(WandUnits.cmToDisplay(cm));
const name = id => `${WandRoom.letter(state, id)}`, [from, to] = _ruBandSpan(row, WandRoomUI._sheet);
const pick = (id, label, on) => `<label class="room-field">${label}<select id="${id}">${row.wallIds.map((w, i) => `<option value="${i}"${i === on ? ' selected' : ''}>Wand ${name(w)}</option>`).join('')}</select></label>`;
const num = (id, label, value, unit = u) => `<label class="room-field">${label}<span><input ${unit === u && WandUnits.tape() ? WandUnits.figureAttrs(WandUnits.displayToCm(+value)) : `type="number" inputmode="decimal" step="any" min="0" value="${value}"`} id="${id}"> ${unit === u ? WandUnits.fieldUnit() : unit}</span></label>`;
title.innerHTML = 'Band <i>über Eck</i>';
box.innerHTML = `<div class="room-band-view" id="room-band-view"></div><p class="room-says" id="room-band-says" role="status"></p><button type="button" class="btn btn-secondary" id="room-band-wider" hidden></button>
    <div class="room-size">${pick('band-from', 'Von', from)}${pick('band-to', 'Bis', to)}
      ${num('band-count', 'Anzahl Bilder', 6, 'Stück')}${num('band-centre', 'Mitte ab Boden', v(WandCentreLine.get(state)))}
      ${num('band-width', 'Bildbreite', v(40))}${num('band-height', 'Bildhöhe', v(50))}
      ${num('band-gap', 'Abstand', v(8))}${num('band-clear', 'Mindestens zur Ecke', v(20))}</div>
    <label class="room-check"><input type="checkbox" id="band-replace"> Bilder, die dort sind, ersetzen</label>
    <p class="room-bad" id="room-bad" role="alert" hidden></p>
    <div class="room-acts"><button type="button" class="btn btn-primary" id="btn-room-apply">Platzieren</button></div>`;
document.getElementById('room-overlay').style.display = 'flex';
WandRoomUI._bandChanged();
if (!again) document.getElementById('band-count').focus();
};
function _ruBandHtml(what) {
const row = WandRoom.row(state, state.activeWallId), [from, to] = _ruBandSpan(row, what);
const pick = (id, label, on) => _ruPick(id, label, row.wallIds.map((w, i) => `<option value="${i}"${i === on ? ' selected' : ''}>Wand ${WandRoom.letter(state, w)}</option>`).join(''));
const pair = (a, b) => `<div class="rp-row is-2">${a}${b}</div>`;
return `<div class="rp-form"><div><div class="room-band-view" id="room-band-view"></div><p class="rp-say" id="room-band-says" role="status"></p></div><button type="button" class="rp-go" id="room-band-wider" hidden></button>
    ${pair(pick('band-from', 'Von', from), pick('band-to', 'Bis', to))}
    ${pair('<label class="rp-fig"><span>Anzahl Bilder</span><span class="rp-fig-in"><input type="text" inputmode="numeric" autocomplete="off" value="6" id="band-count"></span></label>', _ruLen('band-centre', 'Mitte ab Boden', WandCentreLine.get(state)))}
    ${pair(_ruLen('band-width', 'Bildbreite', 40), _ruLen('band-height', 'Bildhöhe', 50))}
    ${pair(_ruLen('band-gap', 'Abstand', 8), _ruLen('band-clear', 'Mindestens zur Ecke', 20))}
    <label class="rp-check"><input type="checkbox" id="band-replace"> Bilder, die dort sind, ersetzen</label>
    <p class="room-bad" id="room-bad" role="alert" hidden></p><button type="button" class="rp-go is-main" id="btn-room-apply">Platzieren</button></div>`;
}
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
const out = !!(WandRoomUI._sheet && WandRoomUI._sheet.out);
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
if (out) WandRoomPage.leave();                                                   // it was asked for among the templates: back to the wall, where the new pictures are seen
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
      <text x="${_ruNum(m[0])}" y="${_ruNum(-m[1] + 4 * t)}" text-anchor="middle" font-size="${_ruNum(letterPx * t)}">${wl.letter}</text></g>`;
});
return out + '</svg>';
};
function _ruCrosses(a, b, x, y, w, h) {
let from = 0, to = 1;
for (const [p, d, lo, hi] of [[a[0], b[0] - a[0], x - w, x + w], [a[1], b[1] - a[1], y - h, y + h]]) {
if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
const m = (lo - p) / d, n = (hi - p) / d;
from = Math.max(from, Math.min(m, n)); to = Math.min(to, Math.max(m, n));
}
return from <= to;
}
WandRoomUI.fromAbove = function (a) {
const n = _ruNum, plan = WandRoom.plan(state, state.activeWallId), PAD = 34, OUT = 17;
const things = plan.flatMap(w => WandRoom.items(state, w.wallId).filter(i => i.kind === 'furniture').map(i => WandRoom.footprint(w, i).poly));
const pts = [...plan.flatMap(w => [w.at, w.end]), ...things.flat()], xs = pts.map(p => p[0]), ys = pts.map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
const k = Math.max(0.02, Math.min((a.width - 2 * PAD) / Math.max(w, 1), (a.height - 2 * PAD) / Math.max(h, 1), 1.4)), ox = a.x + (a.width - w * k) / 2 - x0 * k, spare = a.height - 2 * PAD - h * k;
const oy = a.y + PAD + (plan.length > 1 && spare >= 96 ? Math.min(spare / 2, spare - 96) : spare / 2) - y0 * k;      // in the middle, but where the free part is high enough a message finds its place under the walls (VR-1)
const P = p => [ox + p[0] * k, oy - p[1] * k], T = l => l.map(p => P(p).map(n).join(',')).join(' ');
let out = plan.length > 2 ? `<polygon class="ra-floor" points="${T([...plan.map(q => q.at), plan[plan.length - 1].end])}"/>` : '';
out += things.map(l => `<polygon class="ra-thing" points="${T(l)}"/>`).join('');
const line = (p, q, cls) => `<line class="${cls}" x1="${n(p[0])}" y1="${n(p[1])}" x2="${n(q[0])}" y2="${n(q[1])}"/>`;
const say = q => { const own = _ruWall(q.wallId), name = own ? WandHome.wallName(own) : 'Wand A'; return { name, text: q.letter || (name.length > 24 ? `${name.slice(0, 23)}…` : name) }; };      // alone it has no letter
const lines = plan.map(q => [q.wallId, P(q.at), P(q.end)]), long = q => Math.hypot(q.end[0] - q.at[0], q.end[1] - q.at[1]), spots = new Map(), taken = [];
let hole = '';
const from = P(plan[plan.length - 1].end), to = P(plan[0].at), gap = Math.hypot(to[0] - from[0], to[1] - from[1]) / k;
if (plan.length > 2 && gap > 2) {
const text = `Lücke ${WandUnits.formatLength(gap, 0)}`, wide = text.length * 7.4 + 16, m = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], small = gap * k < 40;
let [x, y] = m;
if (small) {                                                                   // too short to be a line: a ring there, the measure towards the middle of the room
const c = [0, 1].map(i => plan.reduce((s, q) => s + P(q.at)[i], 0) / plan.length), d = Math.hypot(c[0] - x, c[1] - y) || 1, u = [(c[0] - x) / d, (c[1] - y) / d];
x += u[0] * (24 + Math.abs(u[0]) * wide / 2); y += u[1] * (24 + Math.abs(u[1]) * 12);
}
x = Math.max(a.x + wide / 2, Math.min(a.x + a.width - wide / 2, x));
taken.push([x, y, wide / 2, 12]);
hole = `<g class="ra-gap" pointer-events="none">${small ? `<circle cx="${n(m[0])}" cy="${n(m[1])}" r="${n(gap * k / 2 + 9)}"/>` : line(from, to, 'ra-missing')}<rect x="${n(x - wide / 2)}" y="${n(y - 12)}" width="${n(wide)}" height="24" rx="7"/><text x="${n(x)}" y="${n(y + 4.6)}">${text}</text></g>`;
}
for (const q of [...plan].sort((q, r) => long(r) - long(q))) {
const p = P(q.at), e = P(q.end), hw = say(q).text.length * 4.7 + 2, hh = 9, tries = [];
for (const [side, far] of [[1, OUT], [-1, OUT], [1, OUT + 16], [-1, OUT + 16]]) for (const t of [0.5, 0.25, 0.75]) tries.push([p[0] + (e[0] - p[0]) * t - side * q.out[0] * far, p[1] + (e[1] - p[1]) * t + side * q.out[1] * far]);
for (const [c, s] of [[e, 1], [p, -1]]) { const l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1; for (const far of [OUT, -OUT]) tries.push([c[0] + s * (e[0] - p[0]) / l * OUT - q.out[0] * far, c[1] + s * (e[1] - p[1]) / l * OUT + q.out[1] * far]); }      // at last beside one of its ends
const bad = ([x, y]) => 10 * taken.filter(b => Math.abs(b[0] - x) < b[2] + hw && Math.abs(b[1] - y) < b[3] + hh).length + lines.filter(([id, a, b]) => id !== q.wallId && _ruCrosses(a, b, x, y, hw + 3, hh + 3)).length + (x - hw < a.x || x + hw > a.x + a.width || y - hh < a.y || y + hh > a.y + a.height ? 5 : 0);
const at = tries.map((m, i) => [bad(m), i, m]).sort((m, o) => m[0] - o[0] || m[1] - o[1])[0][2];
taken.push([...at, hw, hh]); spots.set(q.wallId, at);
}
const wall = q => {
const open = q.wallId === state.activeWallId, sure = WandReady.widthSure(WandRoom.stateOf(state, q.wallId)), p = P(q.at), e = P(q.end), { name, text } = say(q), m = spots.get(q.wallId);
return `<g class="ra-wall${open ? ' is-open' : ''}${sure ? '' : ' is-guess'}" data-above-wall="${escHtml(q.wallId || '')}" role="button" tabindex="0" aria-pressed="${open}" aria-label="${escHtml(`${name}${sure ? '' : ', angenommen: die Breite'}`)}">${line(p, e, 'ra-hit')}${open ? line(p, e, 'ra-glow is-wide') + line(p, e, 'ra-glow') : ''}${line(p, e, 'ra-line')}<text x="${n(m[0])}" y="${n(m[1] + 5.5)}">${escHtml(text)}</text></g>`;
};
out += [...plan].sort((q, r) => (q.wallId === state.activeWallId) - (r.wallId === state.activeWallId)).map(wall).join('');      // the open one last: its yellow lies over the corners
out += hole;
return { svg: `<svg role="group" aria-label="Der Raum von oben">${out}</svg>`, k, at: P(plan[0].at) };
};
WandRoomUI.noteSpot = function (host, a, size) {
const o = host.getBoundingClientRect(), things = [], xs = [], ys = [], inside = (r, x, y, m) => x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m;
const edge = (l, t, r, b, m) => { xs.push([l - m, 1], [r + m, 0]); ys.push([t - m, 1], [b + m, 0]); };      // 1: the message ends there, 0: it begins there
const add = (l, weight, m) => {
const q = ['x1', 'y1', 'x2', 'y2'].map((n, i) => +l.getAttribute(n) + (i % 2 ? o.top : o.left)), dots = Array.from({ length: 21 }, (_, i) => [q[0] + (q[2] - q[0]) * i / 20, q[1] + (q[3] - q[1]) * i / 20]);
edge(Math.min(q[0], q[2]), Math.min(q[1], q[3]), Math.max(q[0], q[2]), Math.max(q[1], q[3]), m);
things.push(r => { const n = dots.filter(d => inside(r, ...d, m - 0.5)).length; return n && weight * (0.3 + n / 21); });
};
const box = (e, weight) => { const b = e.getBoundingClientRect(); edge(b.left, b.top, b.right, b.bottom, 4); things.push(r => (r[0] < b.right + 3 && r[2] > b.left - 3 && r[1] < b.bottom + 3 && r[3] > b.top - 3 ? weight : 0)); };
for (const g of host.querySelectorAll('.ra-wall')) { const open = g.classList.contains('is-open'); add(g.querySelector('.ra-line'), open ? 40 : 3, open ? 14 : 8); box(g.querySelector('text'), open ? 40 : 3); }
for (const g of host.querySelectorAll('.ra-gap')) { const l = g.querySelector('.ra-missing'); if (l) add(l, 0.5, 6); box(g.querySelector('rect'), 1); }
let best = null;
for (const most of [Infinity, 260, 220, 180]) {
const [w, h] = size(most), at = (l, from, to, d) => l.map(([v, end]) => (end ? v - d : v)).filter(v => v >= from && v + d <= to);
const left = at([[(a.left + a.right - w) / 2, 0], [a.left, 0], [a.right, 1], ...xs], a.left, a.right, w), top = at([[a.top, 0], [a.bottom, 1], ...ys], a.top, a.bottom, h);
for (const y of top) for (const x of left) {
const r = [x, y, x + w, y + h], cost = things.reduce((s, f) => s + f(r), 0);
if (!best || cost < best.cost - 0.01) best = { cost, most, x: x + w / 2, y };
if (!best.cost) { size(best.most); return best; }
}
}
if (best) size(best.most);
return best;
};
WandRoomUI.aboveAt = function (host, x, y) {
let best = null, least = 24;
for (const g of host.querySelectorAll('[data-above-wall]')) {
const l = g.querySelector('.ra-line'), t = g.querySelector('text'), [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(q => +l.getAttribute(q)), len = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1;
const s = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / len));
const d = Math.min(Math.hypot(x - x1 - s * (x2 - x1), y - y1 - s * (y2 - y1)), Math.hypot(x - t.getAttribute('x'), y - t.getAttribute('y') + 5.5));
if (d < least) { least = d; best = g.dataset.aboveWall; }
}
return best;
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
const _ruFig = v => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*(?:°|cm)?\s*$/.exec(String(v)); return m ? Number(m[1].replace(',', '.')) : NaN; };
function _ruAngle() {
const r = document.querySelector('input[name="room-corner"]:checked');
return (r && +r.value) || WandRoom.cleanAngle(_ruFig(document.getElementById('room-angle').value));
}
WandRoomUI.openSheet = function (what, again) {
const box = document.getElementById('room-body'), title = document.getElementById('room-title'), letter = id => WandRoom.letter(state, id);
if (what.mode === 'room') return window.WandRoomPage ? WandRoomPage.enter(what.zone ? 'ein' : 'wand', what.zone || what.side) : false;
if (_ruHome()) return _ruPage(what);
WandRoomUI._sheet = what;
if (what.mode === 'band') return WandRoomUI._openBand(box, title, again);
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
document.getElementById('room-overlay').style.display = 'flex';
WandRoomUI._sheetChanged();
if (!again) (document.getElementById('room-width') || document.querySelector('input[name="room-corner"]:checked')).focus();
};
WandRoomUI.unitsHtml = () => `<div class="room-units" role="group" aria-label="Masse in">${[['metric', 'cm', 'Zentimeter'], ['imperial', 'Zoll', 'Fuss und Zoll']].map(([v, t, long]) => `<button type="button" class="room-unit" data-room-unit="${v}" title="${long}" aria-label="${v === 'metric' ? 'cm' : long}" aria-pressed="${WandUnits.getSystem() === v}">${t}</button>`).join('')}</div>`;
const _ruPlusSign = n => _rpLine('<path d="M12 5v14M5 12h14"/>', 24, n);
const _ruLen = (id, label, cm) => `<label class="rp-fig"><span>${label}</span><span class="rp-fig-in"><input type="text" ${WandUnits.tape() ? 'inputmode="text" data-figure' : 'inputmode="decimal"'} autocomplete="off" value="${cm == null ? '' : escHtml(WandUnits.formatInputValue(cm))}"${cm == null ? '' : ` data-cm="${cm}"`} id="${id}">${_rpUnit() ? `<i>${_rpUnit()}</i>` : ''}</span></label>`;
const _ruPick = (id, label, options) => `<label class="rp-fig"><span>${label}</span><span class="rp-fig-in"><select id="${id}">${options}</select></span></label>`;
function _ruOwnColour(z) {
const now = WandZones.builtIn(z) && zoneColourOf(z), from = WandFurniture.OPENINGS[z.kind] || (z.furniture && WandFurniture.MODELS[z.furniture.model]);
return !!now && now !== from.color;
}
function _ruSmall(d, k) {
const w = d.wall, box = (f, c) => `<rect class="${c}" x="${_ruNum(f.x)}" y="${_ruNum(f.y)}" width="${_ruNum(f.width)}" height="${_ruNum(f.height)}"/>`;
const dark = WandHome.wallLum(d) < 0.25;                                       // above WALL_DARK: from here on the light one is the clearer of the two
return `<svg${dark ? ' class="is-dark"' : ''} viewBox="0 0 ${_ruNum(w.width)} ${_ruNum(w.height)}" ${typeof k === 'string' ? `style="width: ${k}"` : `width="${_ruNum(w.width * k)}" height="${_ruNum(w.height * k)}"`} aria-hidden="true"><path class="is-wall" d="M${WandShape.outline(w).map(p => p.map(_ruNum).join(' ')).join('L')}Z" fill="${WandHome.wallFill(d)}"/>${WandZones.list(d).filter(z => !WandZones.isArea(z)).map(z => (_ruOwnColour(z) ? WandFurniture.frontSvg(z, z.x, z.y, z.width, z.height) : box(z, 'is-thing'))).join('')}${d.frames.map(f => box(f, 'is-picture')).join('')}</svg>`;
}
function _ruCorner(wallId) {
const row = WandRoom.row(state, state.activeWallId), n = row && row.wallIds.includes(wallId) && WandRoom.neighbours(state, wallId).right;
if (!n) return null;
const end = id => { const k = row.wallIds.indexOf(id); return row.closed || k === 0 || k === row.wallIds.length - 1; };
return { other: n.wallId, angle: n.angle, off: [wallId, n.wallId].filter(end) };
}
WandRoomUI.page = function () {
const what = WandRoomUI._sheet;
if (!what) return null;
const ok = what.mode === 'corner' ? !!_ruCorner(what.wallId) : what.wall === state.activeWallId && (what.mode === 'band' ? !!WandRoom.row(state, state.activeWallId) : WandRoomUI.offers(what.side).length > 0);
return ok ? what : (WandRoomUI._sheet = null);
};
WandRoomUI.wallsHtml = function (mark) {
const what = WandRoomUI.page(), letter = id => WandRoom.letter(state, id);
if (!what) return _ruStrip(mark);
const back = `<button type="button" class="rp-sign" data-room-back aria-label="Zurück" title="Zurück">${_rpLine('<path d="m14 6-6 6 6 6"/>')}</button>`;
if (what.mode === 'add') return [back, _ruOffer(what), what.side === 'left' ? 'Links anfügen' : 'Rechts anfügen'];
if (what.mode === 'join') return [back, _ruOwn(), 'Wand anfügen'];
if (what.mode === 'band') return [back, _ruBandHtml(what), 'Bilderreihe'];
return [back, _ruTurn(what), `Ecke ${letter(what.wallId)} | ${letter(_ruCorner(what.wallId).other)}`];
};
function _ruStrip(mark) {
const row = WandRoom.row(state, state.activeWallId), apart = _ruApart(), all = WandHome.walls();
const walls = all.length ? all.map(q => ({ id: q.wall.id, d: WandRoom.stateOf(state, q.wall.id), open: q.wall.id === state.activeWallId, name: WandHome.wallName(q.wall), part: q.part, room: q.room })) : [{ id: '', d: state, open: true, name: 'Wand A', part: 'row' }];
const tallest = _ruNum(Math.max(...walls.map(w => w.d.wall.height))), most = Math.max(...walls.map(w => w.d.wall.width));
const wide = d => `calc(${_ruNum(d.wall.width)} * min(var(--wall-h, 88px) / ${tallest}, clamp(132px, 100cqw - 106px, 210px) / ${_ruNum(most)}))`;
const side = s => {
const list = WandRoomUI.offers(s), word = s === 'left' ? 'Links' : 'Rechts';
return list.length ? `<button type="button" class="room-add-side${mark === s ? ' is-marked' : ''}" data-room-add-side="${s}" aria-label="${list.every(o => o.key === 'close') ? `${word} den Raum schliessen` : `Wand ${word.toLowerCase()} anfügen`}">${_ruPlusSign(22)}<span>${word}</span></button>` : '';
};
const corner = (id, next, angle) => `<button type="button" class="rp-corner" data-room-corner="${escHtml(id)}" aria-label="Ecke zwischen Wand ${WandRoom.letter(state, id)} und Wand ${WandRoom.letter(state, next)}, ${_ruNum(angle)}°, öffnen">${_ruNum(angle)}°</button>`;
const tile = w => { const sure = WandReady.widthSure(w.d), name = escHtml(w.name); return `<button type="button" class="rp-wall" data-room-wall="${escHtml(w.id)}" aria-pressed="${w.open}" title="${name}" aria-label="${name}${sure ? '' : ', angenommen: die Breite'}">${_ruSmall(w.d, wide(w.d))}${sure ? `<span>${name}</span>` : `<span class="is-guess"><b>${name}</b><i>, angenommen</i></span>`}${w.open ? `<b class="rp-tick" aria-hidden="true">${WandIcons.svg('check', 12)}</b>` : ''}</button>`; };
const word = (w, was) => (was && was.part !== w.part ? `<span class="rp-apart" aria-hidden="true">${escHtml(w.part === 'loose' ? 'Einzeln' : w.room)}</span>` : '');
const turn = i => (!row || walls[i].part !== 'row' ? '' : i < row.wallIds.length - 1 ? corner(walls[i].id, walls[i + 1].id, row.corners[i]) : row.closed ? corner(walls[i].id, walls[0].id, row.closing) : '');
const line = walls.map((w, i) => word(w, walls[i - 1]) + tile(w) + turn(i)).join('');
const why = (row || apart || {}).closed ? 'Der Raum ist geschlossen' : (row || apart || { wallIds: [] }).wallIds.length >= WandRoom.MAX_WALLS ? `Höchstens ${WandRoom.MAX_WALLS} Wände` : '', left = side('left'), right = side('right');
const gap = WandRoom.closingGap(state, state.activeWallId), short = gap > WandRoom.MEET_CM;      // closed, and the walls do not meet: it says so as long as it is so (NR-5), and a room that lacks a wall can be opened (NR-2)
const own = (short && row.wallIds.length < WandRoom.MAX_WALLS ? '<button type="button" class="rp-own-size" id="btn-room-open">Raum öffnen</button>' : why ? `<span>${why}</span>` : `<button type="button" class="rp-own-size" id="room-join-detail" data-side="${mark || 'right'}">Eigene Masse</button>`), handy = !!window.WandMenue && WandMenue.on();      // phone and tablet: the two tabs have the line, these two stand under the walls
const dots = handy ? '<button type="button" class="rp-own-size" id="room-wall-more" aria-haspopup="menu">Wand und Raum</button>' : `<button type="button" class="rp-sign" id="room-wall-more" aria-haspopup="menu" aria-label="Wand und Raum: umbenennen oder löschen" title="Mehr">${WandIcons.svg('more', 20)}</button>`;
return [WandRoomPage.subs('wand') + (handy ? '' : own + dots),
`${short ? `<p class="rp-say">Der Raum geht um ${WandUnits.formatLength(gap, 0)} nicht auf.</p>` : ''}<div class="rp-ends${left ? '' : ' is-full'}${short ? ' is-short' : ''}">${left}<div class="rp-walls" role="group" aria-label="Welche Wand?"><div>${line}</div></div>${right}</div>${handy ? `<div class="rp-pair">${own}${dots}</div>` : ''}`, 'Wände'];
}
function _ruMenu(dots) {
const walls = WandWalls.list(state), rooms = WandWalls.rooms(state), w = WandWalls.active(state), room = w && rooms.find(r => r.id === w.roomId);
const own = document.getElementById('room-join-detail');
WandHome.dotsMenu(dots, 'room-wall-menu', 'Wand und Raum', [
...(own && !own.checkVisibility() ? [{ id: 'room-own', text: 'Eigene Masse', go: () => own.click() }] : []),      // no room for its button on the smallest phones
{ id: 'room-wall-rename', text: 'Wand umbenennen', go: () => _ruRename('wall') },
{ id: 'room-wall-delete', text: 'Wand löschen', bad: true, off: walls.length < 2, go: () => deleteWall(state.activeWallId) },
...(room ? [{ id: 'room-rename', text: 'Raum umbenennen', go: () => _ruRename('room') }] : []),
...(rooms.length > 1 ? [{ id: 'room-delete', text: 'Raum löschen', bad: true, go: () => deleteRoom(room.id) }] : []),
{ id: 'room-new', text: 'Neuer Raum', off: rooms.length >= WandWalls.MAX_ROOMS || walls.length >= WandWalls.MAX_WALLS, go: () => { if (createRoom()) WandRoomPage.draw(); } }]);
}
function _ruRename(what) {
WandWalls.ensure(state);
const wall = WandWalls.active(state), room = WandWalls.rooms(state).find(r => r.id === wall.roomId), it = what === 'wall' ? wall : room;
const others = (what === 'wall' ? WandWalls.wallsOf(state, room.id) : WandWalls.rooms(state)).filter(x => x !== it);
WandDialogs.ask(what === 'wall' ? `${WandHome.wallName(wall)} umbenennen` : `„${room.name}“ umbenennen`, {
buttons: [{ id: 'ok', label: 'Speichern', kind: 'primary' }],
field: { label: 'Name', value: /^(Wand \d+|Aktuelle Wand)$/.test(it.name) ? '' : it.name, max: 60, check: t => (t && others.some(x => x.name === t) ? (what === 'wall' ? 'Diesen Namen hat schon eine andere Wand in diesem Raum.' : 'Diesen Namen hat schon ein anderer Raum.') : '') },
}, (answer, typed) => {
if (answer !== 'ok') return;
let n = 1;                                                  // emptied: a plain name, the letter alone is shown again
if (!typed) while (others.some(x => x.name === `${what === 'wall' ? 'Wand' : 'Raum'} ${n}`)) n++;
const name = typed || `${what === 'wall' ? 'Wand' : 'Raum'} ${n}`;
if (name === it.name) return;
if (what === 'wall') renameWall(it.id, name); else renameRoom(it.id, name);
refreshUI(); WandRoomPage.draw();
});
}
function _ruOffer(what) {
const row = WandRoom.row(state, state.activeWallId), first = !!row && row.wallIds.length > 3 && WandRoom.meets(state, state.activeWallId);      // four walls or more that meet already: closing comes first (owner, 27.12.2026)
const all = WandRoomUI.offers(what.side), list = first ? [...all.filter(o => o.key === 'close'), ...all.filter(o => o.key !== 'close')] : all, k = id => { const w = WandRoom.stateOf(state, id).wall; return Math.min(36 / w.height, 84 / w.width); };
const tile = o => {
const w = o.wallId && _ruWall(o.wallId), [sign, word, more] = o.key === 'new' ? [_ruPlusSign(24), 'Neue Wand', 'So breit und so hoch wie diese Wand'] : o.key === 'close' ? [_rpLine('<path d="M4 5h16v14H4z"/>'), 'Raum schliessen', `Mit Wand ${WandRoom.letter(state, o.wallId)}`]
: [_ruSmall(WandRoom.stateOf(state, o.wallId), k(o.wallId)), o.key === 'row' ? `An ${WandHome.wallName(w)}` : WandHome.wallName(w), ''];
return `<button type="button" class="rp-pick" data-room-take="${escHtml(o.key === 'free' ? o.wallId : o.key)}"${more ? ` aria-description="${escHtml(more)}"` : ''}>${sign}<span>${escHtml(word)}</span></button>`;
};
return `<div class="rp-form"><div class="rp-offer" role="group" aria-label="Was kommt dorthin?">${list.map(tile).join('')}</div><button type="button" class="rp-go" id="room-join-detail" data-side="${what.side}">Breite, Höhe und Ecke eingeben</button></div>`;
}
const _ruCornerName = deg => ` ${deg ? `title="${deg}°" ` : ''}aria-label="${_RU_CORNERS.find(c => c[0] === deg)[1]}${deg ? `, ${deg}°` : ''}"`;
const _ruCorners = (angle, make) => { const known = _RU_CORNERS.some(c => c[0] === angle);
return `<div class="rp-row is-4" role="group" aria-label="Die Ecke">${_RU_CORNERS.map(([deg, name, d]) => make(deg, `<svg viewBox="0 0 30 30" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg><span>${deg ? name : 'Winkel'}</span>`, deg ? deg === angle : !known)).join('')}</div>`; };
const _ruOther = (angle, hidden) => `<div class="rp-form" id="room-other"${hidden ? ' hidden' : ''}><div class="rp-row is-2"><label class="rp-fig"><span>Marke zu Marke</span><span class="rp-fig-in"><input type="text" inputmode="decimal" autocomplete="off" id="room-chord" value="${angle ? _ruNum(WandRoom.chordFromAngle(angle)) : ''}"><i>cm</i></span></label>
  <label class="rp-fig"><span>Oder der Winkel</span><span class="rp-fig-in"><input type="text" inputmode="decimal" autocomplete="off" id="room-angle" value="${angle || ''}"><i>°</i></span></label></div>
  <p class="rp-say" id="room-says" role="status"></p><p class="rp-say">Markiere an beiden Wänden 100 cm ab der Ecke und miss von Marke zu Marke.</p>
  <label class="rp-check"><input type="checkbox" id="room-outside"${angle > 180 ? ' checked' : ''}> Die Ecke springt in den Raum vor</label></div>`;
function _ruOwn() {
const list = WandRoomUI.offers('left'), word = o => (o.key === 'new' ? 'Neue Wand' : o.key === 'close' ? 'Raum schliessen' : o.key === 'row' ? 'An die anderen Wände' : WandHome.wallName(_ruWall(o.wallId)));      // both sides have the same choices
const side = `<div class="rp-few" role="group" aria-label="Auf welcher Seite?" style="--n:2"><span aria-hidden="true">Seite</span><div><button type="button" class="rp-pick" data-room-side="left">Links</button><button type="button" class="rp-pick" data-room-side="right">Rechts</button></div></div>`;
const value = o => (o.key === 'new' ? '' : o.key === 'free' ? o.wallId : o.key), one = list.length === 1;
return `<div class="rp-form">${one ? `${side}<input type="hidden" id="room-which" value="${value(list[0])}">` : `<div class="rp-row is-2">${side}${_ruPick('room-which', 'Welche Wand?', list.map(o => `<option value="${escHtml(value(o))}">${escHtml(word(o))}</option>`).join(''))}</div>`}
    <div class="rp-row is-2" id="room-size">${_ruLen('room-width', 'Breite', null)}${_ruLen('room-height', 'Höhe', state.wall.height)}</div>
    ${_ruCorners(90, (deg, html, on) => `<label class="rp-pick"><input type="radio" name="room-corner" value="${deg}"${on ? ' checked' : ''}${_ruCornerName(deg)}>${html}</label>`)}
    ${_ruOther(null, true)}<p class="room-bad" id="room-bad" role="alert" hidden></p><button type="button" class="rp-go is-main" id="btn-room-apply">Anfügen</button></div>`;
}
function _ruTurn(what) {
const c = _ruCorner(what.wallId), letter = id => WandRoom.letter(state, id), own = !_RU_CORNERS.some(q => q[0] === c.angle), g = WandRoomUI.cornerGaps(what.wallId), cm = v => WandUnits.formatLength(v, 1);
const tiles = _ruCorners(what.other ? 0 : c.angle, (deg, html, on) => `<button type="button" class="rp-pick" data-room-angle="${deg}" aria-pressed="${on}"${_ruCornerName(deg)}>${html}</button>`);
const typed = own || what.other ? `${_ruOther(own ? c.angle : null, false)}<p class="room-bad" id="room-bad" role="alert" hidden></p><button type="button" class="rp-go is-main" id="btn-room-apply">Übernehmen</button>` : '';
const equal = g.left && g.right ? `<div class="room-equal"><p class="rp-say">Das nächste Bild bis zur Ecke: an Wand ${letter(what.wallId)} ${cm(g.left.gap)}, an Wand ${letter(c.other)} ${cm(g.right.gap)}.${Math.abs(g.left.gap - g.right.gap) < 0.05 ? ' Beide sind gleich weit weg.' : ''}</p>
    ${Math.abs(g.left.gap - g.right.gap) < 0.05 ? '' : `<div class="rp-row is-2">${[g.left.gap, g.right.gap].map(v => `<button type="button" class="rp-go" data-room-equal="${v}">Beide auf ${cm(v)}</button>`).join('')}</div>`}</div>` : '';
return `<div class="rp-form">${tiles}${typed}${!c.off.length ? '' : `<div class="rp-row${c.off.length > 1 ? ' is-2' : ' is-1'}">${c.off.map(id => `<button type="button" class="rp-go" data-room-separate="${escHtml(id)}">Wand ${letter(id)} abtrennen</button>`).join('')}</div>`}
    <button type="button" class="rp-go" id="btn-room-band">Bilderreihe über die Ecke setzen</button>${equal}</div>`;
}
function _ruPage(what) {
if (what.mode === 'join' && !what.side) what.side = 'right';
const from = what.from || null, out = what.mode === 'band' && !WandRoomPage.on;      // from the templates: it leads back out of the room
WandRoomUI.leavePage();
if (!(WandRoomPage.on && WandRoomPage.tab === 'wand') && !WandRoomPage.enter('wand')) return false;
WandRoomUI._sheet = { ...what, from, out, wall: state.activeWallId };
WandRoomPage.mark = null;
WandRoomPage.draw();
const now = WandRoomUI.page(), pane = document.getElementById('room-pane-wand');
if (!now) { pane.querySelector('h2').focus({ preventScroll: true }); return false; }
WandRoomPage.toTop('wand');
(pane.querySelector({ join: '#room-width', corner: '[data-room-angle][aria-pressed="true"]', add: '[data-room-take]' }[now.mode] || 'h2') || pane.querySelector('h2')).focus({ preventScroll: true });
return true;
}
WandRoomUI.back = function () {
const was = WandRoomUI._sheet, pane = document.getElementById('room-pane-wand');
if (!was) return;
WandRoomUI.leavePage();
WandRoomUI._sheet = null;
if (was.from) { _ruPage(was.from); return; }
if (was.out && WandRoomPage.leave()) return;
WandRoomPage.draw(); WandRoomPage.toTop('wand');
const to = was.mode === 'corner' ? `[data-room-corner="${CSS.escape(was.wallId)}"]` : was.mode === 'add' ? `[data-room-add-side="${was.side}"]` : was.mode === 'join' ? '#room-join-detail' : 'h2';
(pane.querySelector(to) || pane.querySelector('h2')).focus({ preventScroll: true });
};
WandRoomUI.drawn = function (box, left) {
if (WandRoomUI._sheet) { WandRoomUI._sheetChanged(); return; }
const key = [...box.querySelectorAll('.rp-wall')].map(b => b.dataset.roomWall + b.getAttribute('aria-pressed')).join();
if (box._walls === key && left != null) box.querySelector('.rp-walls').scrollLeft = left; else WandRoomUI.showOpen();
box._walls = key;
};
WandRoomUI.showOpen = function () {
const strip = document.querySelector('#room-pane-wand .rp-walls'), b = strip && strip.querySelector('[aria-pressed="true"]');
if (b) strip.scrollLeft += (b.getBoundingClientRect().left + b.offsetWidth / 2) - (strip.getBoundingClientRect().left + strip.clientWidth / 2);
};
WandRoomUI.half = () => !!WandRoomUI._sheet && [...document.querySelectorAll('#room-pane-wand :is(input[type="text"], input[type="radio"], input[type="checkbox"], option)')].some(i => (i.tagName === 'OPTION' ? i.index > 0 && i.selected !== i.defaultSelected : i.type === 'text' ? i.value !== i.defaultValue || 'set' in i.dataset : i.checked !== i.defaultChecked));
WandRoomUI.takeAngle = function () {
const what = WandRoomUI.page();
if (!what || what.mode !== 'corner' || !_ruHome() || !WandRoomUI.half()) return null;
const a = _ruAngle();
return a != null && WandRoomUI.turn(a);
};
WandRoomUI.leavePage = function () {
const what = WandRoomUI._sheet;
if (!what || !_ruHome() || !WandRoomUI.half()) return;
if (what.mode !== 'corner') showRuleToast(what.mode === 'band' ? 'Die Bilderreihe ist noch nicht platziert. Das geschieht erst mit „Platzieren“.' : 'Die Wand ist noch nicht angefügt. Das geschieht erst mit „Anfügen“.');
else if (WandRoomUI.takeAngle() === false) { what.other = false; showRuleToast(`Dieser Winkel geht nicht, es bleibt bei ${_ruNum(_ruCorner(what.wallId).angle)}°.`); }
};
function _ruTake(side, key) {
if (key === 'new') { WandRoomUI.addSide(side); return; }
if (!WandPlan.allow('walls') || !WandRoomPage.keep()) return;
const to = WandRoomUI.offers(side).find(o => o.key === key || (o.key === 'free' && o.wallId === key));
if (!to || !_ruJoin(side, to, key === 'close' ? WandRoom.closingAngle(state, state.activeWallId) : 90)) { showRuleToast('Diese Wand lässt sich hier nicht anfügen.'); return; }
WandRoomUI._done();
_ruSaid(key === 'close' ? _ruGap() || 'Der Raum ist geschlossen' : `Wand ${WandRoom.letter(state, key === 'row' ? state.activeWallId : to.wallId)} angefügt`);
}
WandRoomUI.openRow = function () {
if (!WandPlan.allow('walls') || !WandRoomPage.keep() || !WandRoom.unclose(state, state.activeWallId)) return;
WandRoomUI._done();
document.querySelector('#room-pane-wand [data-room-add-side="right"]')?.focus({ preventScroll: true });
_ruSaid('Der Raum ist offen');
};
WandRoomUI.gapNews = function (before) {
const gap = _ruHome() ? WandRoom.closingGap(state, state.activeWallId) : 0;
return before <= WandRoom.MEET_CM && gap > WandRoom.MEET_CM ? `Der Raum geht jetzt um ${WandUnits.formatLength(gap, 0)} nicht auf.` : '';
};
WandRoomUI.turn = function (angle) {
const what = WandRoomUI.page(), c = what && what.mode === 'corner' && _ruCorner(what.wallId);
if (!c) return false;
what.other = false;
if (c.angle === angle) { WandRoomPage.draw(); return true; }
WandRoom.setAngle(state, what.wallId, 'right', angle, _ruTyped(angle));
WandRoomUI._done(true);
if (_ruGap()) showRuleToast(_ruGap());
return true;
};
WandRoomUI.takeOff = function (id) {
const letter = WandRoom.letter(state, id);
if (!WandRoom.separate(state, id)) return;
WandRoomUI._done();
if (_ruHome()) _ruSaid(`Wand ${letter} abgetrennt`);
};
let _ruTaps = [null, null];                 // the click before this one, and this one, wherever they were
window.addEventListener('click', e => { _ruTaps = [_ruTaps[1], { at: performance.now(), x: e.clientX, y: e.clientY }]; }, true);
const _ruTwice = e => {
const [a, b] = _ruTaps, twice = e.detail > 0 && (e.detail === 2 || (!!a && b.at - a.at < 400 && Math.hypot(b.x - a.x, b.y - a.y) < 24));
if (twice && a) _ruTaps[1] = a;             // it did nothing: the next one is counted from the last that did (RG-8: tapped quickly, no wall came at all)
return twice;
};
WandRoomUI.roomClick = function (e) {
const at = q => e.target.closest(q), addSide = at('[data-room-add-side]'), what = WandRoomUI._sheet;
if (at('[data-room-add-side], [data-room-take], .rp-wall, [data-room-corner], .rp-own-size') && _ruTwice(e)) return true;
if (at('#room-wall-more')) { _ruMenu(at('#room-wall-more')); return true; }
if (at('#btn-room-open')) { WandRoomUI.openRow(); return true; }
if (addSide) {
const side = addSide.dataset.roomAddSide, list = WandRoomUI.offers(side);
if (!WandPlan.allow('walls')) return true;
if (list.length === 1 && list[0].key === 'new') WandRoomUI.addSide(side); else WandRoomUI.openSheet({ mode: 'add', side });      // nothing to choose: it is there at once
return true;
}
const unit = at('[data-room-unit]');
if (unit) {                                                         // the whole project: every wall, picture, the card and the plan
if (what && what.mode !== 'corner' && WandRoomUI.half()) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; }      // written anew in the other unit it would be empty
if (unit.dataset.roomUnit !== WandUnits.getSystem()) { handleUnitSystemChange(unit.dataset.roomUnit); WandUnits.updateAllLabels(); WandHome.update(); }
document.querySelector(`[data-room-unit="${WandUnits.getSystem()}"]`)?.focus({ preventScroll: true });
return true;
}
const detail = at('#room-join-detail'), wall = at('.rp-wall'), corner = at('[data-room-corner]'), take = at('[data-room-take]'), angle = at('[data-room-angle]'), side = at('[data-room-side]');
if (detail) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'join', side: detail.dataset.side, from: what }); }
else if (wall) _ruCard(wall);
else if (corner) WandRoomUI.openSheet({ mode: 'corner', wallId: corner.dataset.roomCorner });
else if (take && what) _ruTake(what.side, take.dataset.roomTake);
else if (angle && what) {
if (+angle.dataset.roomAngle) WandRoomUI.turn(+angle.dataset.roomAngle);
else if (!what.other) { what.other = true; WandRoomPage.draw(); document.getElementById('room-chord').focus({ preventScroll: true }); }
} else if (side && what) { what.side = side.dataset.roomSide; WandRoomUI._sheetChanged(); }
else if (at('[data-room-back]')) WandRoomUI.back();
else return false;
return true;
};
WandRoomUI.closeSheet = function () {
const ov = document.getElementById('room-overlay');
if (ov) ov.style.display = 'none';
WandRoomUI._sheet = null;
};
WandRoomUI.bind = function (host) {
for (const t of ['input', 'change']) host.addEventListener(t, e => { if (WandRoomUI._sheet) WandRoomUI._sheetChanged(e.target.id); });
host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input') && WandRoomUI._sheet) { e.preventDefault(); WandRoomUI.apply(); } });
host.addEventListener('click', e => {
const at = q => e.target.closest(q), wide = at('#room-band-wider'), sep = at('[data-room-separate]'), eq = at('[data-room-equal]'), what = WandRoomUI._sheet;
if (!what) return;
if (at('#btn-room-apply')) WandRoomUI.apply();
else if (wide) { const i = document.getElementById('band-gap'), cm = +wide.dataset.gap; i.value = i.defaultValue = WandUnits.tape() ? WandUnits.feetInches(cm) : _ruNum(WandUnits.cmToDisplay(cm)); i.dataset.cm = cm; i.dataset.set = ''; WandRoomUI._bandChanged(); }
else if (at('#btn-room-band')) WandRoomUI.openSheet({ mode: 'band', from: what });
else if (sep) WandRoomUI.takeOff(sep.dataset.roomSeparate);
else if (eq) { if (!_ruHome()) WandRoomUI.closeSheet(); WandRoomUI.setCornerGap(what.wallId, +eq.dataset.roomEqual); }
});
};
function _ruSetCorner(angle) {
const known = _RU_CORNERS.some(c => c[0] === angle), put = (id, v) => { const i = document.getElementById(id); i.value = i.defaultValue = v; }, out = document.getElementById('room-outside');
for (const r of document.querySelectorAll('input[name="room-corner"]')) r.defaultChecked = r.checked = +r.value === (known ? angle : 0);
put('room-angle', known ? '' : _ruNum(angle)); put('room-chord', known ? '' : _ruNum(WandRoom.chordFromAngle(angle)));
out.checked = out.defaultChecked = !known && angle > 180;
}
WandRoomUI._sheetChanged = function (from) {
if (WandRoomUI._sheet && WandRoomUI._sheet.mode === 'band') return WandRoomUI._bandChanged();
const what = WandRoomUI._sheet, other = document.getElementById('room-other'), end = document.getElementById('room-which');
if (other && end && _ruHome() && (end.value === 'close') !== 'shut' in end.dataset) {      // the corner that closes the room follows from the others: it stands there already (NR-4)
const shut = end.value === 'close';
if (shut) end.dataset.shut = ''; else delete end.dataset.shut;
_ruSetCorner(shut ? WandRoom.closingAngle(state, state.activeWallId) : 90);
}
const tile = document.querySelector('input[name="room-corner"]:checked');
for (const b of document.querySelectorAll('#room-pane-wand [data-room-side]')) b.setAttribute('aria-pressed', String(!!what && b.dataset.roomSide === what.side));
if (!other) return;                                                             // the page with the choices, or a locked corner
if (tile) other.hidden = !!+tile.value;
const chord = document.getElementById('room-chord'), angle = document.getElementById('room-angle'), out = document.getElementById('room-outside'), says = document.getElementById('room-says');
if (!other.hidden) {
if (from === 'room-chord' || from === 'room-outside') { const a = WandRoom.angleFromChord(_ruFig(chord.value)); angle.value = a == null ? '' : (out.checked ? 360 - a : a); }
if (from === 'room-angle') { const a = WandRoom.cleanAngle(_ruFig(angle.value)); chord.value = a == null ? '' : _ruNum(WandRoom.chordFromAngle(a)); out.checked = a > 180; }
const a = WandRoom.cleanAngle(_ruFig(angle.value));
says.textContent = a == null ? (chord.value || angle.value ? 'Das ergibt keine Ecke. Möglich sind 30° bis 170° und 190° bis 330°.' : '') : `Das ist eine ${a > 180 ? 'vorspringende Ecke' : 'Ecke'} von ${_ruNum(a)}°.`;
}
const which = document.getElementById('room-which');
if (which) { const fresh = !which.value; document.getElementById('room-size').hidden = !fresh; const hint = document.getElementById('room-size-hint'); if (hint) hint.hidden = !fresh; }
if (from !== undefined && WandRoomUI._sheet) WandRoomUI._sheet.changed = _ruOtherAngle();      // by hand; a radio has no id, so `from` is '' then
};
function _ruBad(text) { const b = document.getElementById('room-bad'); b.textContent = text || ''; b.hidden = !text; if (text && _ruHome()) b.scrollIntoView({ block: 'nearest' }); return !!text; }
const _ruGap = () => { const gap = WandRoom.closingGap(state, state.activeWallId); return gap > WandRoom.MEET_CM ? `Der Raum geht um ${WandUnits.formatLength(gap, 0)} nicht auf. Stimmen die Breiten und die Winkel? Planen kannst du trotzdem.` : ''; };
WandRoomUI.gap = () => WandRoom.closingGap(state, state.activeWallId);
WandRoomUI.savedText = before => [Math.abs(WandRoomUI.gap() - before) > 0.05 && _ruGap(), 'Projekt gespeichert.'].filter(Boolean).join(' ');
function _ruOtherAngle() {
const what = WandRoomUI._sheet, row = what && what.mode === 'corner' && WandRoom.row(state, what.wallId);
return !!row && _ruAngle() !== (WandRoom.neighbours(state, what.wallId).right || {}).angle;
}
WandRoomUI.pending = () => !!WandRoomUI._sheet && !!WandRoomUI._sheet.changed && !!document.getElementById('room-angle') && _ruOtherAngle();      // a step back may have taken the fields away
WandRoomUI.apply = function () {
if (WandRoomUI._sheet.mode === 'band') return WandRoomUI.applyBand();
const what = WandRoomUI._sheet, a = _ruAngle();
if (a == null) return _ruBad('Gib die Ecke an: eine der drei Formen, die Strecke von Marke zu Marke oder den Winkel.');
if (what.mode === 'corner' && _ruHome()) return WandRoomUI.turn(a);
if (what.mode === 'corner') {
if (!_ruOtherAngle()) return WandRoomUI.closeSheet();                          // the same again is no step: it would end "Wiederholen"
WandRoom.setAngle(state, what.wallId, 'right', a, _ruTyped(a));
} else {
if (_ruHome() && !WandRoomPage.keep()) return false;                           // a size typed for the open wall counts first
const which = document.getElementById('room-which').value;
let other = which, from = state.activeWallId;
if (!which) {
const w = WandUnits.readFigure(document.getElementById('room-width')), h = WandUnits.readFigure(document.getElementById('room-height'));
if (_ruHome()) {                                                             // the same limits and words as "Masse"
for (const k of ['width', 'height']) if (!document.getElementById(`room-${k}`).value.trim()) { document.getElementById(`room-${k}`).focus(); return _ruBad(`Die ${k === 'width' ? 'Breite' : 'Höhe'} fehlt.`); }
const bad = wallSizeProblem(w, h);
if (bad) { document.getElementById(`room-${bad.field}`).focus(); return _ruBad(bad.text); }
}
if (!(w >= 20 && w <= 2000)) { document.getElementById('room-width').focus(); return _ruBad('Die Breite fehlt. Möglich sind 20 cm bis 20 m.'); }
if (!(h >= 50 && h <= 1000)) { document.getElementById('room-height').focus(); return _ruBad('Die Höhe fehlt. Möglich sind 50 cm bis 10 m.'); }
WandRoomUI._ensure(); from = state.activeWallId;
const color = state.wall.color || null, wall = WandWalls.create(state, {});
if (!wall) return _ruBad(`Ein Projekt hat höchstens ${WandWalls.MAX_WALLS} Wände.`);
state.wall.width = state.wall.widthConfirmed = w; state.wall.height = h; state.wall.color = color;      // the width was typed: nobody has to confirm it again (home-ready.js)
WandWalls.switchTo(state, from);
other = wall.id;
}
if (!_ruJoin(what.side, WandRoomUI.offers(what.side).find(o => o.key === which) || { wallId: other }, a)) return _ruBad('Diese Wand lässt sich hier nicht anfügen.');
WandRoomUI._whole = innerWidth > 760 ? true : WandRoomUI._whole;
}
WandRoomUI._done();
if (_ruGap()) showRuleToast(_ruGap());
};
WandRoomUI._done = function (stay) {
if (!stay) WandRoomUI.closeSheet();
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
if (!_ruHome()) {                                                               // Zuhause has the tab "Wände" instead (room-page.js binds it)
const ov = document.createElement('div');
ov.id = 'room-overlay'; ov.className = 'print-overlay'; ov.style.display = 'none';
ov.innerHTML = `<div class="print-content room-dialog" tabindex="-1" role="dialog" aria-labelledby="room-title"><div class="print-header"><h1 id="room-title"></h1><button type="button" id="btn-room-close" class="btn btn-secondary btn-close" aria-label="Schliessen" title="Schliessen">${WandIcons.svg('close', 18)}</button></div><div id="room-body"></div></div>`;
document.body.append(ov);
document.getElementById('btn-room-close').addEventListener('click', WandRoomUI.closeSheet);
WandRoomUI.bind(ov);
}
let down = null;
area.addEventListener('mousedown', e => { down = [e.clientX, e.clientY]; }, true);
let moved = false;                                         // Zuhause: a press on the line of a corner that became a pull; the click right after it opens nothing
const act = e => {
if (e.type !== 'keydown' && ((window.WandSelect && WandSelect.on) || (e.type === 'click' && moved))) return;      // while several are chosen a tap beside a picture does nothing, with a mouse too
if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
const sel = e.type === 'mouseup' ? '[data-room-wall]' : '[data-room-add], [data-room-seam], [data-room-strip], .room-map [data-room-wall]';
let el = e.type === 'mouseup' ? (e.button === 0 && down ? [...document.elementsFromPoint(e.clientX, e.clientY)].map(x => x.closest('#wall-svg :is([data-room-wall], .room-seam-hit)')).find(Boolean) : null)
: e.type === 'keydown' ? e.target.closest('[data-room-add], [data-room-seam], [data-room-strip], [data-room-wall]') : e.target.closest(sel);
if (window.WandRoomPage && WandRoomPage.tinted()) {                              // "Farbe": the wall that is tapped is the one that is meant, the open one too
const p = e.type === 'mouseup' && down && !el ? toWall(e.clientX - area.getBoundingClientRect().left, e.clientY - area.getBoundingClientRect().top) : null;
if (el && el.dataset.roomWall) WandRoomPage.pickWall(el.dataset.roomWall);
else if (p && WandRoomPage.forAll() && p.x >= 0 && p.y >= 0 && p.x <= state.wall.width && p.y <= state.wall.height) WandRoomPage.pickWall(state.activeWallId);
return;
}
if (!el || state.drag || el.matches('.room-seam-hit')) return;      // the corner lies over its neighbour: its click follows
if (el.dataset.roomGoto) WandRoomUI.go(el.dataset.roomGoto);
else if (el.dataset.roomStrip) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'room', side: el.dataset.roomStrip }); }
else if (el.dataset.roomAdd) { if (WandPlan.allow('walls')) WandRoomUI.openSheet({ mode: 'join', side: el.dataset.roomAdd }); }
else if (el.dataset.roomSeam) WandRoomUI.openSheet({ mode: 'corner', wallId: el.dataset.roomSeam });
else WandRoomUI.go(el.dataset.roomWall);
};
area.addEventListener('click', act);
area.addEventListener('mouseup', e => {
act(e);
if (_ruHome() && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { moved = true; setTimeout(() => { moved = false; }); }
down = null;
});
area.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-room-add], [data-room-seam], [data-room-strip], [data-room-wall]')) { e.preventDefault(); down = null; act(e); } });
for (const t of ['mousedown', 'dblclick']) map.addEventListener(t, e => e.stopPropagation());
document.addEventListener('keydown', e => {
if ((e.key !== '[' && e.key !== ']') || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('.print-overlay[style*="flex"]') || (window.WandDialogs && WandDialogs.overWall())) return;
const n = WandRoom.neighbours(state, state.activeWallId)[e.key === '[' ? 'left' : 'right'];
if (n) { e.preventDefault(); WandRoomUI.go(n.wallId); }
});
WandRoomUI._stamp();                                      // the step app.js took before this file came
WandRoomUI.update();
if (_ruHome() && typeof render === 'function') render();
})();
