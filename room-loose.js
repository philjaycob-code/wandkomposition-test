window.WandRoomLoose = window.WandRoomLoose || {};
(function () {
const O = WandRoomLoose, I = WandRoomDraw._in, MAGNET_PX = 24, SHORT_PX = 66, TURN_DEG = 15, OVER_PX = 24;
const stiff = w => !!(w.sure || w.hold || w.used), RAD = Math.PI / 180;
let offers = [], asked = '';
O.lay = function (site, pose) {
const by = new Map(site.parts.flatMap(p => p.walls.map((w, i) => [w.id, { w, many: p.walls.length > 1, left: i === 0, right: i === p.walls.length - 1 }])));
if (!by.size) return [];
return WandLoose.lay(site).filter(q => q.part >= 0).map(q => {
const { w, many, left, right } = by.get(q.wallId), a = WandFlat.point(pose, q.x1, q.y1), b = WandFlat.point(pose, q.x2, q.y2);
return { key: q.wallId, letter: q.letter, x1: a[0], y1: a[1], x2: b[0], y2: b[1], len: w.len, f: w.sure ? 1 : 0, many, stiff: many || stiff(w), left, right };
}).sort((a, b) => a.letter.localeCompare(b.letter));
};
const alone = () => I.T.length === 1 && I.TL.length > 0;
const freeOf = (j, w) => (j >= I.T.length ? w : alone() ? { left: true, right: true, stiff: stiff(I.S.walls[0]) } : { left: false, right: false });
O.offer = function (site, id) {
const k = id == null || !site ? '' : `${id}|${site.key}`; if (k === asked) return;
asked = k; offers = k ? WandLoose.ends(site, id) : [];
};
const keyOf = e => `${e.wallId}|${e.side}`;
O.offered = key => offers.find(e => keyOf(e) === key);
O.ends = function (ls) {
const out = [], verb = I.mode === 'verb';
ls.forEach((w, j) => {
const free = freeOf(j, w), id = I.idAt(j), far = Math.max(0, (SHORT_PX - w.L) / 2);
for (const side of ['left', 'right']) {
const offer = verb ? offers.find(e => e.wallId === id && e.side === side) : null; if (!free[side] && !offer) continue;
const [x, y] = side === 'left' ? w.a : w.b, s = side === 'left' ? -1 : 1;
out.push({ key: `${id}|${side}`, wallId: id, side, i: j, x, y, tx: x + w.d[0] * far * s, ty: y + w.d[1] * far * s, ring: !!free.stiff, own: !!free[side], offer });
}
});
return out;
};
O.hit = function (ends, x, y) {
const near = (list, m) => list.filter(e => Math.abs(e.tx - x) <= m && Math.abs(e.ty - y) <= m).sort((a, b) => Math.hypot(a.tx - x, a.ty - y) - Math.hypot(b.tx - x, b.ty - y))[0];
const o = near(ends.filter(e => e.offer), 24); if (o) return { offer: o.offer };
const e = near(ends.filter(q => q.own), 22); return e ? { end: { wallId: e.wallId, side: e.side, key: e.key } } : null;
};
O.short = (j, side, w) => (freeOf(j, w)[side] ? Math.max(0, 22 - Math.max(0, (SHORT_PX - w.L) / 2)) : 0);
O.paint = function (out, ends, hot) {
const p = hot && hot.by === O ? hot : null, lit = p ? p.fits : null, got = p && p.caught;
if (hot && !p) return;
for (const e of ends) {
const caught = got && got.wallId === e.wallId && got.side === e.side;
if (e.offer) out.push(I.shineDot(`lo|${e.key}`, e.x, e.y, 1));
else if (I.hover && !p && I.hover.end && I.hover.end.key === e.key) out.push(I.shineDot(`lo|${e.key}`, e.x, e.y, 0.5));
if (!caught && e.own) out.push(dot(e.key, e.x, e.y, e.ring));
else if (e.offer) out.push(dot(e.key, e.x, e.y, false));
}
if (!p) return;
const v = I.view();
for (const e of lit) {                                                       // where it can go: a soft light, a stronger one where it has caught
const [cx, cy] = WandFlat.point(p.pose, e.x, e.y), x = cx * v.k + v.x, y = cy * v.k + v.y, on = got && got.wallId === e.wallId && got.side === e.side;
out.push(I.shineDot(`lt|${keyOf(e)}`, x, y, on ? 1 : 0.5)); if (on) out.push(I.shineDot('lt+', x, y, 1), dot(`on|${keyOf(e)}`, x, y, false));
}
};
const dot = (key, x, y, ring) => [`le|${key}`, 'circle', { class: `rd-dot${ring ? ' is-ring' : ''}`, cx: x, cy: y, r: ring ? 7 : 7.5 }];
O.ways = function (ways, ends, ls) {
const n = I.T.length, spot = (key, e, o) => [key, 'g', { role: 'button', tabindex: 0, ...o }, [['h', 'circle', { class: 'rd-focus', cx: e.x, cy: e.y, r: 16 }]]];
if (I.mode === 'verb') { for (const o of offers) { const e = ends.find(q => q.offer === o); if (e) ways.push(spot(`o|${e.key}`, e, { 'data-rd-offer': e.key, 'aria-label': `An Wand ${o.letter}${o.both ? (o.side === 'left' ? ' links' : ' rechts') : ''}` })); } return; }
if (I.mode === 'hinter') return;
for (let j = alone() ? 0 : n; j < ls.length; j++) {
const w = ls[j], id = I.idAt(j), name = I.wallName(j), own = side => ends.find(e => e.wallId === id && e.side === side && e.own), end = (side, word) => { const e = own(side); if (e) ways.push(spot(`e|${e.key}`, e, { 'data-rd-end': e.key, 'aria-label': `${word} Ende von ${name}` })); };
end('left', 'Linkes');
if (j >= n) ways.push([`w|${w.key}`, 'g', { role: 'button', tabindex: 0, 'data-rd-wall': id, 'aria-pressed': String(!!I.sel && I.sel.wall === id), 'aria-label': `${name}, lose, ${I.spoken(w.len)}, ${w.f === 1 ? 'gemessen' : 'angenommen'}` }, [I.L('h', 'rd-focus', w.a, w.b)]]);
end('right', 'Rechtes');
}
};
O.moved = function (a, b) {
const t = w => Math.atan2(w.y2 - w.y1, w.x2 - w.x1) / RAD, d = Math.abs(((t(a) - t(b) + 540) % 360) - 180);
return d > 0.1 ? 'gedreht' : Math.hypot(a.x1 - b.x1, a.y1 - b.y1) > 0.1 ? 'verschoben' : '';
};
O.begin = function (what, o, k) {
const site = I.site, pose = I.S.pose, how = I.how(o.id); if (!site || !how || how === 'row') return null;
const p = { site, pose, id: o.id, side: o.side, deg: 0, caught: null, fits: o.keys ? [] : WandLoose.ends(site, o.id), over: null, from: null };
if (what === 'end') { const w = I.every()[I.find(o.id)]; p.from = o.side === 'left' ? [w.x1, w.y1] : [w.x2, w.y2]; p.stiff = I.find(o.id) < I.T.length ? stiff(I.S.walls[0]) : w.stiff; }
return p;
};
const into = (pose, x, y) => { const a = -(pose.turn || 0) * RAD; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
O.go = function (p, dx, dy, x, y) {
const cm = [dx / p.k, dy / p.k], [a, b] = into(p.pose, ...cm), near = p.keys ? 0 : MAGNET_PX / p.k;
const r = p.what === 'end' ? (p.keys ? WandLoose.turn(p.site, p.id, p.deg) : WandLoose.pullEnd(p.site, p.id, p.side, a, b, { cm: near })) : WandLoose.move(p.site, p.id, a, b, { cm: near, step: p.keys ? 1 : 5 });
if (!r.ok) return;
const most = I.free() ? WandPlan.FREE.wallWidthCm : Infinity, s = r.stretched;
p.x = x; p.y = y;
if (s && s.to > Math.max(most, s.from) + 0.005) { p.limit = true; return; }      // Gratis: it stays as long as it was a moment ago
p.limit = false; p.r = r; p.caught = r.caught ? r.caught.target : null;
I.put(r.site, WandLoose.add(p.pose, r.move));
p.changed = new Set(s ? [I.find(p.id)] : []);
p.over = null;
if (p.what === 'end' && p.stiff && !p.keys && !p.caught) {                    // the finger wants it longer than it is
const w = I.every()[I.find(p.id)], e = p.side === 'left' ? [w.x1, w.y1] : [w.x2, w.y2], o = p.side === 'left' ? [w.x2, w.y2] : [w.x1, w.y1], q = [p.from[0] + cm[0], p.from[1] + cm[1]];
if ((Math.hypot(q[0] - o[0], q[1] - o[1]) - Math.hypot(e[0] - o[0], e[1] - o[1])) * p.k > OVER_PX) p.over = w;
}
I.paint();
};
const places = s => JSON.stringify([s.main, ...s.parts].map(q => [q.walls.map(w => [w.id, w.len]), q.pose]));
O.up = function (p) {
const r = p.r, R = I.sheet(), say = (key, n) => { if (R.say) R.say(key, n); };
if (p.limit && !p.caught) say('free');
const long = () => { const w = p.over, i = I.find(p.id), o = i < I.T.length ? I.S.walls[0] : [...I.site.parts.flatMap(q => q.walls)].find(q => q.id === p.id); if (!w.many && o) say('text', WandLoose.say({ why: o.sure ? 'keeps' : 'used', letter: w.letter || I.wallName(i).replace(/^Wand /, '') })); };      // why it did not get longer
if (!r || (!p.caught && places(r.site) === places(p.site))) { if (p.over) long(); return null; }
let z = r, no = null;
if (r.caught) { const q = WandLoose.join(r.site, p.id, r.caught.side, r.caught.target); if (q.ok) z = { ...q, move: WandLoose.add(r.move, q.move) }; else no = q; }      // where the anchor lies now, seen from where it lay before the pull
const n = WandLooseForm.apply(z, { quiet: true });
I.keep(p.pose);
WandRoomDraw.took(n);
if (!n.ok) say('no', n);
else if (no) say('no', { ok: false, held: no.held, text: WandLoose.say(no.held[0]) });
else if (n.text) say('done', n);
else if (p.over) long();
if (n.ok && !n.text) I.say(`${I.wallName(I.find(p.id))} ${p.what === 'end' ? 'gedreht' : 'verschoben'}`);
return n;
};
O.nudge = function (way, cm, end, pull) {
const [id, side] = end ? end.split('|') : [I.sel.wall, null]; if (end && !way[0]) return null;
if (pull && (pull.id !== id || (pull.what === 'end') !== !!end)) { WandRoomDraw.settle(); pull = null; }
if (!pull && !I.begin(end ? 'end' : 'loose', { id, side, keys: true })) return null;
const p = I.pull; if (!p) return null;
if (end) p.deg += way[0] * (cm === 1 ? 1 : TURN_DEG); else { p.dx += way[0] * cm; p.dy += way[1] * cm; }
O.go(p, p.dx * p.k, p.dy * p.k, -999, -999);
return {};
};
})();
