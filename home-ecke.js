window.WandEcke = window.WandEcke || {};
(function () {
const E = window.WandEcke, MAX = 12, NEAR = 14;                       // NEAR: so close (cm) to an edge or the middle of the pulled picture a height is shown
const on = E.on = () => !!window.WandHome && WandHome.on() && !!window.WandRoom;
const n2 = v => +(+v).toFixed(2), len = cm => WandUnits.screenLength(cm), front = () => !(window.WandRoomPage && WandRoomPage.on) && !(window.Wand3D && Wand3D.active);
const letter = id => WandRoom.letter(state, id) || 'A';
E.row = () => (on() ? WandRoom.row(state, state.activeWallId) : null);
const all = () => { const r = E.row(); return r ? (r.lines || (r.lines = [])) : []; };
const height = l => (l.id === 'eye' ? WandCentreLine.get(state) : l.fromFloorCm);
E.eye = () => all().some(l => l.id === 'eye');
const step = () => { saveToHistory(); if (window.WandProjects) WandProjects.markProjectDirty(); refreshUI(); };
const drop = id => { const r = E.row(); r.lines = all().filter(l => l.id !== id); };
const ownEye = g => g.type === 'eye-level';
E.line = function (what, id) {
if (!E.row()) return false;
if (what === 'eye') {
if (E.eye() || state.guides.some(ownEye)) { drop('eye'); WandCard._dropLines(ownEye); }
else if (!room()) return true;
else all().push({ id: 'eye', fromFloorCm: WandCentreLine.get(state), label: '' });
step(); return true;
}
if (what === 'none' && E.eye()) { drop('eye'); WandCard._dropLines(g => WandCard.LINES.some(l => l[2](g))); step(); return true; }
if (what === 'all-new') {
if (!room()) return true;
const H = state.wall.height, tops = state.frames.map(f => H - f.y), at = [...(tops.length ? [Math.max(...tops)] : []), 190, 180, 160, 200, 170, 150, 140, 130, 120, 110, 100, 90, H / 2].find(v => v > 0 && v < H && !all().some(l => Math.abs(height(l) - v) < 0.5));
if (at == null) return true;
let n = 1; while (all().some(l => l.id === `l${n}`)) n++;
all().push({ id: `l${n}`, fromFloorCm: n2(at), label: '' });
step();
document.getElementById(`ec-line-l${n}`)?.closest('.ec-line-row').scrollIntoView({ block: 'nearest' });
return true;
}
if (what === 'all-drop') { drop(id); step(); return true; }
if (what === 'all-less' || what === 'all-more') { const l = all().find(q => q.id === id); if (l) E.set(id, (what === 'all-more' ? Math.floor(l.fromFloorCm + 1e-6) + 1 : Math.ceil(l.fromFloorCm - 1e-6) - 1)); return true; }
return false;
};
const room = () => { if (all().length < MAX) return true; showRuleToast(`Mehr als ${MAX} Linien für alle Wände gehen nicht.`); return false; };
E.set = function (id, cm) {
const l = all().find(q => q.id === id), H = state.wall.height;
if (!l || !Number.isFinite(cm) || Math.abs(cm - l.fromFloorCm) < 0.005) return false;
if (!(cm >= 1 && cm < H)) { showRuleToast(`Die Linie geht von ${len(1)} bis ${len(Math.floor(H - 0.1))} über dem Boden.`); return false; }
l.fromFloorCm = n2(cm); step(); return true;
};
E.linesHtml = () => all().filter(l => l.id !== 'eye').map(l => {
const id = escHtml(l.id), sign = (d, word) => `<button type="button" class="ec-pm" data-line="all-${d < 0 ? 'less' : 'more'}" data-line-id="${id}" aria-label="Linie für alle Wände: ${word}">${WandIcons.svg(d < 0 ? 'minus' : 'plus', 18)}</button>`;
return `<div class="ec-line-row"><span class="ec-word">Alle Wände</span><span class="ec-fig">${sign(-1, 'tiefer')}<label><input id="ec-line-${id}" data-ec-line="${id}" ${WandUnits.figureAttrs(l.fromFloorCm)} aria-label="Linie für alle Wände, ab Boden">${WandUnits.compact() && WandUnits.isImperial() ? '' : `<span>${WandUnits.unitLabel()}</span>`}</label>${sign(1, 'höher')}</span><button type="button" class="ec-gone" data-line="all-drop" data-line-id="${id}" aria-label="Linie für alle Wände löschen">${WandIcons.svg('trash', 20)}</button></div>`;
}).join('');
document.addEventListener('change', e => {
const id = e.target.dataset && e.target.dataset.ecLine;
if (!id) return;
if (!WandUnits.sayUnread(e.target)) E.set(id, WandUnits.readFigure(e.target));
const l = all().find(q => q.id === id);
if (l) WandUnits.setInputValue(e.target, l.fromFloorCm);
});
E.lines = function () {
if (!E.row() || !state.showGuides || !front()) return '';
const flat = WandRoomUI.whole() ? WandRoomUI.flat() : [{ x: 0, y: 0, width: state.wall.width, height: state.wall.height, open: true, wallId: state.activeWallId }];
return all().map((l, i) => flat.filter(u => height(l) > 0 && height(l) < u.height).map(u => {
const a = toSvg(u.x, u.y + u.height - height(l)), b = toSvg(u.x + u.width, 0);
const s = u.open ? state : WandRoom.stateOf(state, u.wallId), cut = `ln-cut-${i}-${flat.indexOf(u)}`;
return `<g class="ec-lines ${WandLinien.tone(WandHome.wallFill(s))}" pointer-events="none">${WandLinien.cut(cut, s.wall, u.x, u.y)}<line class="ln-line${WandLinien.named() ? ' is-named' : ''}" clip-path="url(#${cut})" x1="${n2(a.x)}" y1="${n2(a.y)}" x2="${n2(b.x)}" y2="${n2(a.y)}"/></g>`;
}).join('')).join('');
};
E.named = () => (!E.row() || !state.showGuides || !front() ? [] : all().filter(l => height(l) > 0 && height(l) < state.wall.height).map(l => ({ y: toSvg(0, state.wall.height - height(l)).y, text: `${l.id === 'eye' ? 'Augenhöhe' : 'Alle Wände'} ${WandUnits.screen(height(l))}` })));
E.heights = function () {
const H = state.wall.height, out = [];
if (!on()) return out;
if (state.showGuides) for (const l of all()) if (height(l) < H) out.push({ y: H - height(l), text: `${l.id === 'eye' ? 'Augenhöhe' : 'Linie'} ${len(height(l))}`, line: true });
const flat = WandRoomUI.flat() || [], me = flat.findIndex(u => u.open);
for (const u of flat.filter(q => !q.open).sort((a, b) => Math.abs(flat.indexOf(a) - me) - Math.abs(flat.indexOf(b) - me))) for (const f of WandRoom.stateOf(state, u.wallId).frames) {
for (const [word, y] of [['Oberkante', f.y], ['Mitte', f.y + f.height / 2], ['Unterkante', f.y + f.height]]) if (u.y + y > 0 && u.y + y < H) out.push({ y: u.y + y, text: `${word} von ${WandChecks.called(f)}, Wand ${letter(u.wallId)}`, short: `${word}, Wand ${letter(u.wallId)}` });
}
return out;
};
E.corner = function (side) {
const n = on() && WandRoom.neighbours(state, state.activeWallId)[side];
if (!n || n.wallId === state.activeWallId) return null;
const seam = side === 'right' ? state.activeWallId : n.wallId, g = WandRoomUI.cornerGaps(seam);
if (!g.left || !g.right) return null;
const sure = WandReady.widthSure(WandRoom.stateOf(state, seam)), right = side === 'right';
return { side, seam, wallId: n.wallId, letter: letter(n.wallId), mine: right ? g.left : g.right, theirs: right ? g.right : g.left, left: g.left, right: g.right, other: g.other, sure, same: Math.abs(g.left.gap - g.right.gap) < 0.05, sum: n2(g.left.gap + g.right.gap) };
};
const corners = () => ['left', 'right'].map(E.corner).filter(Boolean);
const about = (sure, text) => (sure ? text : `etwa ${text}`);
const mineSure = c => c.sure || c.side === 'left', theirsSure = c => c.sure || c.side === 'right';
E.fits = function (c, cm) {
for (const [id, pick, right] of [[c.seam, c.left, true], [c.other, c.right, false]]) {
if (Math.abs(pick.gap - cm) < 0.05) continue;
const s = WandRoom.stateOf(state, id), f = s.frames.find(q => q.id === pick.frameId), W = s.wall.width, x = right ? W - cm - f.width : cm;
if (f.locked || x < 0 || x + f.width > W) return false;
const tied = new Set([f.id]), rules = (s.constraints || []).filter(r => r.enabled !== false && /^GAP_/.test(r.type));      // what is at a fixed distance comes along
for (let more = true; more;) { more = false; for (const r of rules) if (WandRules.referencesAny(r, tied)) for (const q of s.frames) if (!tied.has(q.id) && WandRules.referencesAny(r, new Set([q.id]))) { tied.add(q.id); more = true; } }
for (const q of s.frames) {
if (tied.has(q.id)) continue;
if ((right ? W - q.x - q.width : q.x) < cm - 0.05) return false;
if (q.x < x + f.width - 0.05 && q.x + q.width > x + 0.05 && q.y < f.y + f.height - 0.05 && q.y + q.height > f.y + 0.05) return false;
}
}
return true;
};
let asked = '';                                                       // the corner whose "Gleich" was tapped
const rowHtml = c => {
const open = asked === c.seam && !c.same, both = v => about(c.sure, len(v)), say = c.same ? `Hier und dort ${both(c.mine.gap)}` : `Hier ${about(mineSure(c), len(c.mine.gap))}, dort ${about(theirsSure(c), len(c.theirs.gap))}`;
return `<div class="ec-row"><p><span>Ecke zu Wand ${c.letter}</span><small><span>${say},</span> <span>über Eck ${both(c.sum)}</span></small></p>${c.same ? '' : `<button type="button" class="ec-btn" data-ec-ask="${escHtml(c.seam)}" aria-expanded="${open}" aria-label="Gleich weit zur Ecke, Wand ${c.letter}">Gleich</button>`}</div>${open ? `<div class="ec-picks" role="group" aria-label="Welcher Abstand gilt für beide?">${[c.mine.gap, c.theirs.gap].map(v => `<button type="button" class="ec-btn" data-ec-equal="${v}" data-ec-seam="${escHtml(c.seam)}"${E.fits(c, v) ? '' : ' disabled'}>Beide ${len(v)}</button>`).join('')}</div>` : ''}`;
};
const write = (box, html) => {
if (box._html === html) return;
const a = document.activeElement, key = box.contains(a) ? ['data-ec-ask', 'data-ec-equal'].filter(k => a.hasAttribute(k)).map(k => `[${k}="${CSS.escape(a.getAttribute(k))}"]`)[0] : null;
box.innerHTML = box._html = html; box.hidden = !html;
if (key) (box.querySelector(key) || box.querySelector('button:not([disabled])'))?.focus({ preventScroll: true });
};
E.at = f => corners().filter(c => Math.abs((c.side === 'right' ? state.wall.width - f.x - f.width : f.x) - c.mine.gap) < 0.05);
E.draw = function (f) {
const box = document.getElementById('hc-corner');
if (box) write(box, f ? E.at(f).map(rowHtml).join('') : '');
};
E.listHtml = () => { const l = corners(); return l.length ? `<div class="ec-list">${l.map(rowHtml).join('')}</div>` : ''; };
document.addEventListener('click', e => {
const ask = e.target.closest && e.target.closest('[data-ec-ask]'), eq = !ask && e.target.closest && e.target.closest('[data-ec-equal]');
if (ask) { asked = asked === ask.dataset.ecAsk ? '' : ask.dataset.ecAsk; WandHome.update(); WandCard.update(); const p = document.querySelectorAll('.ec-picks'); if (asked) for (const q of p) if (q.checkVisibility()) q.scrollIntoView({ block: 'nearest' }); }
else if (eq) { asked = ''; WandRoomUI.setCornerGap(eq.dataset.ecSeam, Number(eq.dataset.ecEqual)); }
});
const more = () => (WandUnits.isImperial() ? 16 : 0), wideOf = rows => Math.max(...rows.map(WandFocus.tagWide)) + more();
const plate = (x, y, rows) => {
const w = wideOf(rows), h = WandFocus.TAG.h + (rows.length - 1) * (WandFocus.TAG.size + 2), VW = document.getElementById('svg-wrapper').clientWidth;
return WandFocus.tag(Math.max(w / 2 + 4, Math.min(VW - w / 2 - 4, x)), Math.max(h / 2 + 4, y), rows, 'class="focus-figure ec-tag" pointer-events="none"', '', more());
};
E.svg = function () {
if (!on() || !front() || !window.WandFocus) return '';
const d = state.drag, f = d && d.active && getFrame(d.frameId);
return f ? pulled(f, d) : WandHome._figures && WandRoomUI.whole() ? seams() : '';
};
function seams() {
const flat = WandRoomUI.flat() || [];
let end = -Infinity, low = 0;                                      // two plates that would lie on each other stand in two rows
return flat.slice(0, -1).map((u, i) => {
const g = WandRoomUI.cornerGaps(u.wallId), n = flat[i + 1];
if (!g.left || !g.right) return '';
const sure = WandReady.widthSure(WandRoom.stateOf(state, u.wallId)), v = WandUnits.screen, p = toSvg(n.x, Math.max(u.y + u.height, n.y + n.height));
const rows = [about(sure, `${v(g.left.gap)} | ${v(g.right.gap)}`), `${v(g.left.gap + g.right.gap)} über Eck`], w = wideOf(rows), VW = document.getElementById('svg-wrapper').clientWidth, x = Math.max(w / 2 + 4, Math.min(VW - w / 2 - 4, p.x));
low = x - w / 2 < end + 4 && !low ? 44 : 0; end = Math.max(end, x + w / 2);
return plate(x, p.y + 26 + low, rows);
}).join('');
}
function pulled(f, d) {
const W = state.wall.width, k = state.view.pxPerCm * state.view.zoom, at = state.snapGuides.y, helps = isSnapEnabled() && WandHome.sees('smart-spacing'), o = toSvg(0, 0), end = toSvg(W, 0), out = [];
let tag = '';
if (helps && !(WandRoomUI._drop && WandRoomUI._drop.wallId)) {
const list = E.heights(), own = [f.y, f.y + f.height / 2, f.y + f.height], far = y => Math.min(...own.map(v => Math.abs(v - y))), seen = [];
for (const h of list.filter(q => !q.line).sort((a, b) => far(a.y) - far(b.y))) {
if (far(h.y) > NEAR || seen.length > 5) break;
if (seen.some(y => Math.abs(y - h.y) < 0.5)) continue;
seen.push(h.y);
if (at !== null && Math.abs(at - h.y) < 0.06) continue;               // that one is drawn as the line it clicked onto
const y = toSvg(0, h.y).y;
out.push(`<line x1="${n2(o.x)}" y1="${n2(y)}" x2="${n2(end.x)}" y2="${n2(y)}" style="opacity:${n2(0.5 * (1 - far(h.y) / NEAR) + 0.12)}"/>`);
}
const ids = new Set([f.id, ...d.others.map(q => q.id)]), here = [0, state.wall.height / 2, state.wall.height, ...[...state.frames.filter(q => !ids.has(q.id)), ...WandMagnet.things()].flatMap(q => [q.y, q.y + q.height / 2, q.y + q.height])];
const hit = at !== null && (list.find(q => q.line && Math.abs(q.y - at) < 0.06) || (!here.some(y => Math.abs(y - at) < 0.06) && list.find(q => Math.abs(q.y - at) < 0.06)));
if (hit) {
const text = hit.short && WandFocus.tagWide(hit.text) > W * k - 16 ? hit.short : hit.text, w = WandFocus.tagWide(text), y = toSvg(0, at).y, left = f.x + f.width / 2 > W / 2;
tag = plate(left ? o.x + w / 2 + 8 : end.x - w / 2 - 8, y - 18 > o.y + 12 ? y - 18 : y + 18, [text]);
}
}
const p = toSvg(f.x, f.y + f.height), below = p.y + 20 < toSvg(0, state.wall.height).y - 14 ? p.y + 20 : toSvg(0, f.y).y - 20;
for (const c of d.others.length || WandRoomUI._drop ? [] : E.at(f)) {
const text = about(c.sure, `${WandUnits.screen(c.sum)} über Eck`), w = WandFocus.tagWide(text);
tag += plate(c.side === 'right' ? end.x - w / 2 - 8 : o.x + w / 2 + 8, below, [text]);
}
const why = stays(f, d);
if (why) { const w = WandFocus.tagWide(why.text), x = why.side === 'right' ? end.x - w / 2 - 8 : o.x + w / 2 + 8; tag = plate(x, below, [why.text]); }
return `${out.length ? `<g class="ec-near ${WandGlow.shade(WandHome.wallFill())}" pointer-events="none">${out.join('')}</g>` : ''}${tag}`;
}
function stays(f, d) {
const p = WandRoomUI._at, side = !p || WandRoomUI._drop ? null : p.x < 0 ? 'left' : p.x > state.wall.width ? 'right' : null, n = side && WandRoom.neighbours(state, state.activeWallId)[side];
if (!n || n.wallId === state.activeWallId) return null;
const w = WandWalls.dataOf(state, WandWalls.list(state).find(q => q.id === n.wallId)).wall;
if (d.others.some(o => o.distanceCoMove)) return { side, text: 'Fester Abstand: bleibt hier' };
if (d.others.length) return { side, text: 'Über die Ecke geht nur ein Bild' };
return f.width > w.width || f.height > w.height ? { side, text: `Zu gross für Wand ${letter(n.wallId)}` } : null;
}
E.moved = function (f, wall, ended, group) {
return [`${WandChecks.called(f)} ist jetzt an Wand ${wall}.`, ended ? (ended === 1 ? 'Eine Regel ist weggefallen.' : `${ended} Regeln sind weggefallen.`) : '', group ? 'Es ist nicht mehr in der Gruppe.' : ''].filter(Boolean).join(' ');
};
const spots = row => {
const me = row && row.walls.find(w => w.open), out = [];
if (!me) return out;
for (const w of row.walls) {
if (w.open) continue;
if (Math.hypot(w.x - me.width, w.z) <= WandRoom.MEET_CM) out.push({ side: 'right', letter: w.letter, x: me.width, to: [w.dx, w.dz], own: [-1, 0], wall: w });
if (Math.hypot(w.x + w.dx * w.width, w.z + w.dz * w.width) <= WandRoom.MEET_CM) out.push({ side: 'left', letter: w.letter, x: 0, to: [-w.dx, -w.dz], own: [1, 0], wall: w });
}
return out.sort((a, b) => (a.side === 'right' ? -1 : 1) - (b.side === 'right' ? -1 : 1));
};
const view = () => (window.Wand3D && Wand3D.active && Wand3D.view && Wand3D.view._model ? Wand3D.view : null);
let at = null, run = 0, btn = null, known = null, there = [];
const next = () => (at && !view().isHome() && there.length ? there[(there.findIndex(c => c.side === at) + 1) % there.length] : there[0]) || null;
E.look = function (side) {
const v = view(), m = v && v._model;
if (!v) return false;
there = spots(m.row);
const c = side ? there.find(q => q.side === side) : next();
if (!c) return false;
if (window.Wand3D.look && Wand3D.look.on) Wand3D.lookStop();
let ax = c.own[0] + c.to[0], az = c.own[1] + c.to[1], l = Math.hypot(ax, az) || 1;
ax /= l; az /= l;
if (az < 0) { ax = -ax; az = -az; }                                 // the room lies at positive z of the open wall
const cos = Math.abs(ax * c.own[0]), sin = Math.sqrt(Math.max(0, 1 - cos * cos)), out = ax * c.own[0] + az * c.own[1] < 0 ? -1 : 1;
const reach = (W, frames, dist) => Math.min(W, 260, Math.max(90, ...(frames.length ? [Math.min(...frames.map(dist))] : [])) + 12);
const e = Math.max(reach(m.wall.width, m.frames, f => (c.side === 'right' ? m.wall.width - f.x : f.x + f.width)), reach(c.wall.width, c.wall.frames || [], f => (c.side === 'right' ? f.x + f.width : c.wall.width - f.x)));
const base = v._fov || v.camera.fov, asp = v.camera.aspect, need = fov => { const t = Math.tan(fov * Math.PI / 360) * asp * 0.94; return Math.max(170, out * e * cos + e * sin / t, m.wall.height * 0.55 / Math.tan(fov * Math.PI / 360)); };
const across = m.row.walls.map(w => { const det = ax * w.dz - az * w.dx; if (Math.abs(det) < 1e-6) return Infinity; const rx = w.x - c.x, rz = w.z, t = (rx * w.dz - rz * w.dx) / det, u = (rx * az - rz * ax) / det; return t > 5 && u >= 0 && u <= w.width ? t : Infinity; });
const most = Math.min((m.room && m.room.depth ? m.room.depth : 900) * 0.8, ...across.map(t => t * 0.9));
let fov = base; while (need(fov) > most && fov < 88) fov += 1;
const dist = Math.max(60, Math.min(most, need(fov))), H = m.wall.height, eye = Math.min(165, H * 0.7);
glide({ x: c.x + ax * dist, y: eye, z: az * dist }, { x: c.x, y: H * 0.52, z: 0 }, fov);
at = c.side; known = null; E.place();
return true;
};
function glide(to, aim, fov) {
const v = view(), cam = v.camera, t = v.controls.target, me = ++run, from = { p: cam.position.clone(), t: t.clone(), fov: cam.fov }, t0 = performance.now(), ms = _cameraAnimationEnabled() ? 460 : 0;
v._glide = null; v._userMoved = true; v._leave(0);
v.controls._sphericalDelta.set(0, 0, 0); v.controls._panOffset.set(0, 0, 0); v.controls._scale = 1;
v.controls.maxDistance = Math.max(v.controls.maxDistance, Math.hypot(to.x - aim.x, to.y - aim.y, to.z - aim.z) * 1.3);
let stop = false;
const user = () => { stop = true; };
v.controls.addEventListener('start', user);
const frame = () => {
if (me !== run || stop || view() !== v || v._glide || v.looking) { v.controls.removeEventListener('start', user); return; }      // a finger, "Von vorn", another corner: that one leads now
const q = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, k = 1 - Math.pow(1 - q, 3), mix = (a, b) => a + (b - a) * k;
cam.position.set(mix(from.p.x, to.x), mix(from.p.y, to.y), mix(from.p.z, to.z));
t.set(mix(from.t.x, aim.x), mix(from.t.y, aim.y), mix(from.t.z, aim.z));
cam.fov = mix(from.fov, fov); cam.updateProjectionMatrix(); cam.lookAt(t);
v.invalidate();
if (q < 1) requestAnimationFrame(frame); else v.controls.removeEventListener('start', user);
};
frame();
}
E.place = function () {
if (!btn) return;
const v = view(), row = v && !v.looking ? v._model.row : null, home = !v || v.isHome();
if (!v || home) at = null;
const key = v && row ? `${row.walls.map(w => `${w.letter}${w.open}${w.x},${w.z}`).join()}|${at}` : '';
if (key === known) return;
known = key; there = spots(row);
const c = next();
btn.hidden = !c;
if (!c) return;
const only = at === c.side;                                         // one corner, and that is where one is
btn.setAttribute('aria-pressed', String(only));
btn.lastElementChild.textContent = `Ecke ${c.letter}`;
btn.setAttribute('aria-label', `In die Ecke zu Wand ${c.letter} schauen`);
};
(function initEcke() {
if (!window.WandHome || !WandHome.on()) return;
const more = document.querySelector('#view-float .view-more');
if (more) {
btn = document.createElement('button');
btn.type = 'button'; btn.id = 'btn-look-corner'; btn.hidden = true;
btn.innerHTML = `${WandIcons.svg('ecke', 18)}<span></span>`;
btn.addEventListener('click', () => E.look());
const look = document.getElementById('btn-look');
if (look) look.after(btn); else more.prepend(btn);
}
const across = document.getElementById('hc-across'), box = document.createElement('div');
if (across) { box.id = 'hc-corner'; box.hidden = true; across.before(box); }
})();
})();
