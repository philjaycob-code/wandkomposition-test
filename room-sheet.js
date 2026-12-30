window.WandRoomSheet = window.WandRoomSheet || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const R = WandRoomSheet, P = WandRoomPage, G = WandGeo, byId = id => document.getElementById(id);
const PULLED = 'wandkomposition.ui.roomPulled', MANY = 6, WAIT_MS = 700, HOLD_MS = 450, AGAIN_MS = 90;
const ROOMS = ['Wohnzimmer', 'Schlafzimmer', 'Küche', 'Flur', 'Kinderzimmer', 'Büro', 'Bad'];
Object.assign(R, { sel: null, mode: 'raum', last: null, draft: null, typed: null, wide: false });
let up = [];                      // the places below this one: { mode, sel, wide, tab, focus, today }
let leaving = false, asked = 0;   // back or "Fertig" is on; Gratis has shown the Pass for this length in the lines (for the figure: F.asked): the second try to go lets go of it
let F = null;                     // the open figure: { id, text, sure }; text, sure: null while nobody touched it
let A = null;                     // the open angle: { id, text }
let N = null;                     // the open name: { text }
let told = null;                  // the step a message with "Rückgängig" is about
let inside = null;                // the room that was open when the page was drawn last
let K = null;                     // the open thickness: { id: room, text, sure }, as F
let L = null;                     // the L that is being chosen: { from, k }
let W = null;                     // what is to be deleted: { what, id }
let T = null;                     // a figure typed in a line of "Mehr": { key, text }
let over = false;                 // the lines were opened by "Alles"
let S = null;                     // − and + that are not over yet: { key, from, start, at, r }
const V = (name, ...a) => { const f = window.WandRoomDraw && WandRoomDraw[name]; return typeof f === 'function' ? f.apply(WandRoomDraw, a) : undefined; };
const tab = () => (P.on ? P.tab : '');
const pc = () => WandBlatt.pc();
const site = () => WandLooseForm.read();
const read = () => { const q = site(); return WandForm.read(q ? q.main.walls[0].id : undefined, window.WandRoomDraw ? WandRoomDraw.pose : undefined); };
R.plan = read; R.how = id => how(id);
const noEnd = id => {
const q = site(), own = q && q.parts.findIndex(p => p.walls.some(w => w.id === id)), e = q && WandLoose.freeEnds(q).find(t => t.part !== own);
const r = e && WandLoose.join(q, id, e.side === 'left' ? 'right' : 'left', e, { by: 'button' });
return r && !r.ok ? WandLoose.say(r.held[0]) : 'Hier ist kein freies Ende.';
};
const strays = q => (q ? q.parts.flatMap(p => p.walls) : []);
function how(id) {
const k = WandLooseForm.kind(real(id)); if (k !== 'row') return k;
const q = site(); return q && q.main.walls.length === 1 && q.parts.length ? 'loose' : 'row';
}
const astray = id => !!id && how(id) !== 'row';
const of = id => (WandLooseForm.kind(real(id)) === 'row' ? read() : WandForm.read(real(id)));
const known = id => at(read(), id) >= 0 || strays(site()).some(w => w.id === real(id));
const called = id => { const q = site(), s = read(); return q && q.parts.length ? WandLoose.letters(q)[real(id)] || '' : at(s, id) >= 0 ? G.letter(s, at(s, id)) : ''; };
const everyWall = () => [...read().walls.map(w => w.id), ...strays(site()).map(w => w.id)];
const room = () => { const w = WandWalls.active(state); return (w && WandWalls.rooms(state).find(r => r.id === w.roomId)) || null; };
const roomName = () => (room() || {}).name || 'Raum 1';
const real = id => (id === '*' && state.activeWallId) || id;      // the only wall of a project without a list has its name now
const at = (s, id) => s.walls.findIndex(w => real(w.id) === real(id));
const chosen = () => R.sel && (R.sel.wall || R.sel.corner);
const rooms = () => WandWalls.rooms(state), roomOf = id => rooms().find(q => q.id === id) || null;
const about = () => (R.sel && R.sel.room && roomOf(R.sel.room)) || room();
const link = (id, f = WandFlatForm.read()) => { const q = f.rooms.find(o => o.id === id); return q && q.place && q.place.toWallId ? WandFlat.shared(f, q.place.wallId) : null; };
const inch = () => WandUnits.isImperial(), cmText = cm => WandUnits.screenLength(Math.round(cm * 100) / 100), unit = () => (WandUnits.tape() ? '' : WandUnits.unitLabel());
const loud = cm => (inch() ? cmText(cm) : `${WandUnits.formatInputValue(cm)} Zentimeter`);
const num = v => String(Math.round(v * 10) / 10);
function length(text, now) {
if (!text.trim()) return { cm: now };
const cm = WandUnits.parseInput(text);
if (!Number.isFinite(cm)) return { no: `Schreib es so: ${WandUnits.tape() ? '4′ 9 3/8″' : inch() ? '57.5' : '412.5'}.` };
if (!inch() && cm > 0 && cm < 20 && /^\d+[.,]\d+$/.test(text.trim()) && cm * 100 >= G.MIN_CM && cm * 100 <= G.MAX_CM) return { meant: Math.round(cm * 100) };
return { cm };
}
const tooWide = cm => WandPlan.isFree() && cm > Math.max(WandPlan.FREE.wallWidthCm, state.wall.width) + 0.005;
const stretchedFar = n => WandPlan.isFree() && !!n.stretched && n.stretched.to > Math.max(WandPlan.FREE.wallWidthCm, n.stretched.from) + 0.005;
const tooFar = (r, s = read()) => WandPlan.isFree() && r.ok && r.shape.walls.some(w => { const o = s.walls.find(q => w.id != null && real(q.id) === real(w.id)); return w.len > Math.max(WandPlan.FREE.wallWidthCm, o ? o.len : 0) + 0.005; });
function tell(text, show) {
if (!text) return;
if (show) WandImagePool.showUndoToast(text, show, 8000, 'Zeigen'); else showRuleToast(text);
}
function news(n) {
const q = n.out.find(o => o.fresh) || (/rück/.test(n.text) && n.moved[0]);
let text = n.text;
if (!text && n.gap) { const no = G.canAdjust(read()); if (no) text = WandForm.say(no); }
tell(text, q && (() => see(q)));
}
R.say = function (key, data) {
if (key === 'held') { const h = data && data.held !== undefined ? data.held : data, one = Array.isArray(h) ? h[0] : h; if (one && one.why === 'free') R.say('free'); else if (one) tell(WandForm.say(one, !!data.typed)); if (one) V('hold', one); }
else if (key === 'news') news(data);
else if (key === 'free') tell(`Gratis geht bis ${cmText(WandPlan.FREE.wallWidthCm)}.`);
else if (key === 'pull') hint();
else if (key === 'text') tell(data);
else if (key === 'done') { if (data.text && data.step) { const step = told = state.history[state.historyIndex]; WandImagePool.showUndoToast(data.text, () => { if (state.history[state.historyIndex] === step) undo(); }, 8000); } else tell(data.text); }
else if (key === 'no') { tell(data.text); const h = data.held && data.held[0]; if (h && h.wall) V('hold', h); }
};
const aloud = text => { const p = byId('blatt-said'); if (p) p.textContent = p.textContent === text ? `${text}\u00a0` : text; };
function hint() {
try { if (localStorage.getItem(PULLED)) return; localStorage.setItem(PULLED, '1'); } catch { return; }
tell('Zieh an Wand oder Ecke.');
}
function see(q) {
if (q.wallId !== state.activeWallId) WandRoomUI.go(q.wallId, true);
R.close();
P.leave(true);
if (!q.idea && state.frames.some(f => f.id === q.id)) selectFrame(q.id);
}
const fire = () => { document.dispatchEvent(new CustomEvent('raum')); if (window.WandOrt) WandOrt.draw(); WandBlatt.sync(); };      // the place on top says whether it is the room or the flat
const redraw = () => { if (P.on) P.draw(); };
function focus(q) {
const e = q && [...document.querySelectorAll(q)].find(b => b.checkVisibility() && !b.disabled), a = document.activeElement;
if (e) { e.focus({ preventScroll: true }); if (e.select) e.select(); return; }
if (!a || a === document.body || !a.checkVisibility()) [...document.querySelectorAll('#blatt-kopf h2, #room-page .rp-pane[data-on] h2')].find(b => b.checkVisibility())?.focus({ preventScroll: true });
}
function here() {
const e = document.activeElement, d = e && e.closest && e.closest('#room-above') ? e.dataset : null;
return d ? (d.rdWall ? `[data-rd-wall="${CSS.escape(d.rdWall)}"]` : d.rdCorner ? `[data-rd-corner="${CSS.escape(d.rdCorner)}"]` : '') : e && e.id ? `#${CSS.escape(e.id)}` : '';
}
function to(mode, o = {}) {
if (o.push) up.push({ mode: R.mode, sel: R.sel, wide: R.wide, tab: tab() || 'wand', focus: here(), over });
R.mode = mode;
if ('sel' in o) R.sel = o.sel;
if ('wide' in o) R.wide = !!o.wide;
const t = o.tab || tab();
if (P.on && t !== tab()) P.show(t); else redraw();
if (o.over && tab() === 'zeilen') over = true;
V('floor', R.mode === 'boden' || R.mode === 'eigen');
fire();
focus(o.focus);
}
function drop() { if (F || K) V('type', null); F = A = N = W = K = null; }
const home = (o = {}) => { drop(); up = []; to('raum', { sel: null, wide: false, tab: 'wand', ...o }); };
const below = sel => { const t = tab() === 'zeilen' ? 'zeilen' : 'wand'; return [{ mode: 'raum', sel: null, wide: false, tab: t }, ...(sel ? [{ mode: 'wohnung', sel: null, wide: true, tab: t }] : [])]; };
const inFlat = (id, o = {}) => { drop(); R.draft = null; const sel = id ? { room: id } : null; up = below(sel); to('wohnung', { sel, wide: true, tab: tab() === 'zeilen' ? 'zeilen' : 'wand', ...o }); };
const sink = () => { drop(); const q = up.pop() || { mode: 'raum', sel: null }; R.mode = q.mode; R.sel = q.sel; R.wide = !!q.wide; };
function settle() {
const t = tab(), s = read();
inside = (room() || {}).id;
if (over && !['zeilen', 'farbe'].includes(t)) over = false;
if (!t) return s;
if (R.wide && (rooms().length < 2 || !['wand', 'zeilen'].includes(t))) { drop(); up = []; R.sel = null; R.wide = false; R.mode = 'raum'; }
if (R.sel && R.sel.room && !roomOf(R.sel.room)) { drop(); up = R.wide ? below(null) : []; R.sel = null; R.mode = R.wide ? 'wohnung' : 'raum'; }
if (R.sel && R.sel.room && !R.wide && (R.mode !== 'dicke' || t !== 'wand')) { drop(); up = []; R.sel = null; if (R.mode === 'dicke') R.mode = 'raum'; }
if (R.mode === 'dicke' && !(R.sel && R.sel.room && link(R.sel.room))) sink();
if (R.mode === 'dicke' && !K) K = { id: R.sel.room, text: null, sure: null };
if (R.mode === 'hinter' && !freeWalls(s).length) sink();
if (R.mode === 'verb' && !(R.sel && R.sel.wall && known(R.sel.wall) && astray(R.sel.wall))) sink();
if (R.sel && !R.sel.room && !known(chosen())) { R.sel = null; up = []; drop(); if (R.mode !== 'l') R.mode = 'raum'; }
if (R.sel && R.sel.corner && (at(s, R.sel.corner) < 0 || G.corner(s, at(s, R.sel.corner)) === null)) { R.sel = null; up = []; drop(); R.mode = 'raum'; }
if (R.sel && R.sel.wall) R.sel = { wall: real(R.sel.wall) };
if (L && (R.mode !== 'l' || L.from.key !== s.key)) { L = R.draft = null; if (R.mode === 'l') { R.mode = 'raum'; up = []; } }
if (t === 'boden') { if (R.mode !== 'boden' && R.mode !== 'eigen') { drop(); up = [{ mode: 'raum', sel: null, tab: 'wand', focus: '#rs-boden' }]; R.mode = 'boden'; R.sel = null; } if (!s.closed && P.on) queueMicrotask(() => tab() === 'boden' && home()); }
else if (t === 'zeilen' && R.wide) { if (R.mode !== 'wohnung') { drop(); R.mode = 'wohnung'; } up = below(R.sel); }
else if (t === 'zeilen') { if (R.mode !== 'raum') { drop(); R.mode = 'raum'; } if (up.length) { up = []; } }
else if (t === 'wand') {
if (R.mode === 'boden' || R.mode === 'eigen') { R.mode = 'raum'; up = []; }
if (R.mode === null && !WandRoomUI.page()) { const was = up[0]; R.mode = 'raum'; up = []; R.sel = was && was.walls !== undefined && was.walls !== s.walls.length && at(s, state.activeWallId) >= 0 ? { wall: state.activeWallId } : was ? was.sel : null; }      // "Anfügen" was pressed: the new wall is the open one
}
return s;
}
R.all = function () { if (!R.take()) return false; over = true; P.lines('zeilen'); over = tab() === 'zeilen'; fire(); return over; };
R.over = () => ((over && ['zeilen', 'farbe'].includes(tab())) || up.some(q => q.over) ? 1 : 0);
R.depth = function () {
const t = tab(), page = R.mode === null && WandRoomUI.page(), under = up[up.length - 1];
if (!['wand', 'boden', 'zeilen', 'farbe'].includes(t) || (t === 'farbe' && !up.length)) return 0;
return ((up[0] || R).sel ? 1 : 0) + up.length + (page && under && under.today !== page.mode ? 1 : 0);
};
R.back = function (popped) {
if (S) stepDone();
if (over && tab() === 'zeilen') { if (!R.take(popped)) return false; over = false; drop(); for (const q of up) q.tab = 'wand'; to(R.mode, { tab: 'wand', focus: '#blatt-kopf .bl-more' }); return true; }
if (!R.depth()) return false;
if (R.mode === null) {
const page = WandRoomUI.page(), under = up[up.length - 1];
if (page && under && under.today !== page.mode) { WandRoomUI.back(); return true; }
WandRoomUI.leavePage(); WandRoomUI._sheet = null;
} else if (R.mode === 'l') { L = R.draft = null; }                         // the sign back means: no L
else { leaving = true; let ok; try { ok = R.take(popped); } finally { leaving = false; } if (!ok) return false; }
drop();
const q = up.pop();
if (!q) { to('raum', { sel: null, wide: false }); return true; }
to(q.mode, { sel: q.sel, wide: q.wide, tab: q.tab, focus: q.focus || null, over: q.over });
return true;
};
R.done = function () {
if (R.mode === 'l') { if (R.take()) home(); return true; }
leaving = true; let ok; try { ok = R.take(); } finally { leaving = false; }
if (!ok) return true;
R.close();
return false;
};
R.close = function () {
R.take(true);
drop(); up = []; R.sel = null; R.mode = 'raum'; R.draft = null; R.wide = false;
V('floor', false);
fire();
};
R.choose = function (sel) {
if (sel && !chosenOk(sel)) return false;
if (!R.take()) return false;
const now = R.sel, same = (now && now.wall && sel && real(now.wall) === real(sel.wall || '')) || (now && now.corner && sel && real(now.corner) === real(sel.corner || ''));
if (same && R.mode === 'raum') return true;                               // a second tap does nothing
if (sel && sel.wall && real(sel.wall) !== state.activeWallId && state.activeWallId && !WandRoomUI.go(sel.wall, true)) return false;
drop(); up = [];
if (R.mode === null) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; }
to('raum', { sel, wide: false, tab: tab() === 'zeilen' ? 'zeilen' : 'wand' });
return true;
};
const chosenOk = sel => { if (sel.wall) return known(sel.wall); const s = read(), i = at(s, sel.corner); return i >= 0 && G.corner(s, i) !== null; };
R.beside = function (n) {
const id = R.sel && R.sel.wall; if (!id) return null;
const q = site();
if (q && q.parts.length) { const l = WandLoose.letters(q), all = everyWall().sort((a, b) => (l[a] < l[b] ? -1 : 1)); return all[all.indexOf(real(id)) + n] || null; }
const s = read(), i = at(s, id), k = i < 0 ? -1 : G.beside(s, i, n); return k < 0 || k === i ? null : s.walls[k].id;
};
R.many = () => everyWall().length > 1;
R.stray = () => stray();
R.canBehind = () => freeWalls(read()).length > 0;
R.lies = id => lies(id);
R.figure = function (id) {
if (R.mode === 'zahl' && F && real(F.id) === real(id)) { focus('#rs-figure'); return true; }
if (!known(id) || !R.take()) return false;
if (state.activeWallId && real(id) !== state.activeWallId && !WandRoomUI.go(id, true)) return false;
if (astray(id)) { up = []; R.mode = 'raum'; R.sel = { wall: real(id) }; }      // "Fertig" leads to the wall: there is no next one
const push = R.mode !== 'zahl';
drop(); F = { id: real(id), text: null, sure: null };
if (R.mode === null) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; }
if (push && (R.mode !== 'raum' || (R.sel && real(R.sel.wall || '') !== real(id)))) { up = []; R.mode = 'raum'; R.sel = null; }
to('zahl', { sel: { wall: real(id) }, push, tab: 'wand', focus: '#rs-figure' });
return true;
};
function today(what) {
const was = { mode: 'raum', sel: R.sel, tab: tab(), focus: here(), today: what.mode, walls: read().walls.length };
if (WandRoomUI.openSheet(what) === false || !WandRoomUI.page()) return;
up.push(was); R.mode = null; redraw(); fire();
}
function colour(id) {
const was = { mode: 'raum', sel: R.sel, tab: tab(), focus: here() };
P.show('farbe');
if (id) P.pickWall(id);
up.push(was); R.mode = null; fire();
WandBlatt.named(); WandBlatt.sync();
}
R.half = () => !!(L || S || T || (F && (F.text !== null || F.sure !== null)) || (A && A.text !== null) || (N && N.text !== null) || (K && (K.text !== null || K.sure !== null)));
R.take = function (popped) {
if (S) stepDone();
if (T && !takeLine(popped)) return false;
if (R.mode === 'l') { const l = L; L = R.draft = null; if (l) { R.mode = 'raum'; up = []; if (R.put(G.lShape(l.from, l.k))) hint(); } return true; }
if (F) return takeFigure(popped);
if (A) return takeAngle(popped);
if (N) return takeName(popped);
if (K) return takeThick(popped);
return true;
};
function bad(id, text, popped, meant) {
if (popped) { tell(text); return true; }
const i = byId(id);
if (!i) { tell(text); return true; }
WandHome.fieldError(i, text, i.closest('.rs-line') ? '.rs-line' : '.rs-row');
const p = i.closest('.rs').querySelector('.field-error');
if (meant && p) p.insertAdjacentHTML('beforeend', `<button type="button" class="rs-b" id="rs-meant" data-rs="meant:${meant}"><span>${cmText(meant)}</span></button>`);
if (window.WandTyping) WandTyping.place();
WandBlatt.sync();
i.focus({ preventScroll: true }); i.select();                             // what is typed next takes its place
return false;
}
function takeThick(popped) {
const now = link(K.id); if (!now || (K.text === null && K.sure === null)) return true;
const text = K.text === null ? '' : K.text.trim(), cm = text ? WandUnits.parseInput(text) : now.thick, sure = K.sure === null ? !!now.thickSure : K.sure, no = why => bad('rs-thick', why, popped) && !(K = null);
if (!Number.isFinite(cm)) return no(`Schreib es so: ${WandUnits.tape() ? '0′ 6″' : inch() ? '6' : '15'}.`);
if (cm < WandFlat.THICK_MIN - 0.005 || cm > WandFlat.THICK_MAX + 0.005) return no(inch() ? `Zwischen ${cmText(WandFlat.THICK_MIN)} und ${cmText(WandFlat.THICK_MAX)}.` : `Zwischen ${WandFlat.THICK_MIN} und ${WandFlat.THICK_MAX} cm.`);
if (Math.abs(cm - now.thick) >= 0.005 || sure !== !!now.thickSure) { const n = WandFlatForm.thickness(K.id, cm, sure); if (!n.ok) return no(n.text); }
if (K) K.text = K.sure = null;
return true;
}
function takeFigure(popped) {
const s = of(F.id), i = at(s, F.id);
if (i < 0 || (F.text === null && F.sure === null)) return true;
const w = s.walls[i], q = length(F.text === null ? '' : F.text, w.len), sure = F.sure === null ? w.sure : F.sure;
if (q.meant) return bad('rs-figure', `Meinst du ${cmText(q.meant)}?`, popped, q.meant) && !(F = null);
if (q.no) return bad('rs-figure', q.no, popped) && !(F = null);
const same = Math.abs(q.cm - w.len) < 0.005;
if (same && sure === w.sure) { F.text = F.sure = null; return true; }
if (!same && (popped || (leaving && F.asked)) && tooWide(q.cm)) { R.say('free'); F = null; return true; }
if (!same && !WandPlan.allowWallSize(q.cm, state.wall.height)) { F.asked = true; return false; }
const r = same ? G.setSure(s, i, sure) : G.setLength(s, i, q.cm, sure);
if (!r.ok) return bad('rs-figure', WandForm.say(r.held[0], true), popped) && !(F = null);
const was = F; F = { id: was.id, text: null, sure: null };
if (!R.put(r)) { if (popped) F = null; return !!popped; }
return true;
}
const degrees = text => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*°?\s*$/.exec(text); return m ? Number(m[1].replace(',', '.')) : NaN; };
function takeAngle(popped) {
const s = read(), i = at(s, A.id);
if (i < 0 || A.text === null) return true;
const v = A.text.trim() ? degrees(A.text) : s.turns[i].deg;
if (!Number.isFinite(v)) return bad('rs-deg', 'Schreib es so: 135.', popped) && !(A = null);
if (Math.abs(v - s.turns[i].deg) < 0.05 && s.turns[i].sure) { A.text = null; return true; }
if (!A.text.trim()) { A.text = null; return true; }
const r = G.setCorner(s, i, v, true);
if (!r.ok) return bad('rs-deg', WandForm.say(r.held[0], true), popped) && !(A = null);
A.text = null;
return !!R.put(r) || !!popped;
}
const PLAIN = /^(Raum \d+|Wand \d+|Aktuelle Wand)$/;
function takeName(popped) {
if (N.text === null) return true;
const wall = !!R.sel && !R.sel.room, typed = N.text.trim().slice(0, 60);
WandRoomUI._ensure();
const it = wall ? WandWalls.list(state).find(w => w.id === real(chosen())) : about(), others = (wall ? WandWalls.wallsOf(state, it.roomId) : WandWalls.rooms(state)).filter(x => x !== it), word = wall ? 'Wand' : 'Raum';
let n = 1; while (others.some(x => x.name === `${word} ${n}`)) n++;
const name = typed || `${word} ${n}`;                                      // emptied: the plain name
if (others.some(x => x.name === name)) return bad('rs-name', wall ? 'Diesen Namen hat schon eine andere Wand.' : 'Diesen Namen hat schon ein anderer Raum.', popped) && !(N = null);
N.text = null;
if (name === it.name) return true;
if (wall) renameWall(it.id, name); else renameRoom(it.id, name);
refreshUI();
return true;
}
R.put = function (r) {
if (!r) return null;
if (!r.ok) { R.say('held', r.held); redraw(); return null; }
const lone = r.shape.walls.length === 1 && !!r.shape.walls[0].id && WandLooseForm.kind(real(r.shape.walls[0].id)) !== 'row';      // a loose wall: the row and where it is drawn have no part in it
if (tooFar(r, lone ? WandForm.read(r.shape.walls[0].id) : undefined)) { R.draft = null; R.say('free'); redraw(); return null; }
const said = r.said, sure = said != null && r.shape.walls[said].sure, id = said != null && r.shape.walls[said].id;
R.draft = null;
const n = lone ? WandForm.apply(r) : V('apply', r) || WandForm.apply(r, { from: (window.WandRoomDraw && WandRoomDraw.pose) || { x: 0, y: 0, turn: 0 } });      // the drawing keeps the wall A where it is, and with it what is loose
if (!n.ok) { tell(n.text); redraw(); return null; }
if (sure) R.typed = real(id);
if (R.sel && R.sel.wall) R.sel = { wall: real(R.sel.wall) };
if (n.step) news(n);
return n;
};
const STEP = () => (inch() ? 2.54 : 5), HIGH = [50, 1000];
const onStep = (v, d, by) => { const n = v / by, k = d > 0 ? Math.floor(n + 1e-6) + 1 : Math.ceil(n - 1e-6) - 1; return k * by; };
function pullHolds(s, i, cm) {
const w = s.walls[i], q = { wall: w.id, index: i, letter: called(w.id) };
if (w.hold) return { ...q, why: w.hold, by: w.holdBy, cm: w.holdCm || w.len };
if (cm < w.len && w.min > G.MIN_CM && cm < w.min - 0.005) return { ...q, why: 'thing', by: w.by };
return null;
}
const value = {
len: () => { const s = of(R.sel.wall); return s.walls[at(s, R.sel.wall)].len; }, out: () => 0, deg: s => s.turns[at(s, R.sel.corner)].deg,
high: () => state.wall.height, all: () => highs()[0],
};
const highs = () => everyWall().map(id => (id === '*' ? state : WandRoom.stateOf(state, id)).wall.height);
function stepBy(key, d) {
if (T && !takeLine()) return false;
if (S && S.key !== key) stepDone();
if (!S) { const s = key === 'len' ? of(R.sel.wall) : read(); S = { key, from: s, start: value[key](s), r: null }; S.at = S.start; }
const s = S.from, i = key === 'len' || key === 'out' ? at(s, R.sel.wall) : key === 'deg' ? at(s, R.sel.corner) : -1;
let v = key === 'deg' ? Math.round(S.at) + d : key === 'out' ? S.at + d * STEP() : onStep(S.at, d, STEP()), r = null, no = null;
if (key === 'deg') { if (Math.abs(v - 180) < 10) v = d > 0 ? 190 : 170; r = G.setCorner(s, i, v, false); }
else if (key === 'len') { if (tooWide(v)) { stepDone(); R.say('free'); return false; } no = pullHolds(s, i, v); r = no ? null : G.setLength(s, i, v, false); }
else if (key === 'out') r = G.pushWall(s, i, v, inch() ? 0.01 : 5);
else if (v < HIGH[0] || v > HIGH[1]) no = { why: v < HIGH[0] ? 'min' : '' };
else if (WandPlan.isFree() && v > Math.max(WandPlan.FREE.wallHeightCm, S.start)) { stepDone(); WandPlan.allowWallSize(state.wall.width, v); return false; }
if (no || (r && !r.ok)) { const h = no || r.held[0]; if (h.why) R.say('held', h); soon(); return false; }
if (r && tooFar(r, s)) { stepDone(); R.say('free'); return false; }
if (r && key === 'out' && r.held.length) { R.say('held', r.held); if (S.r && JSON.stringify(S.r.shape.walls) === JSON.stringify(r.shape.walls)) { soon(); return false; } }
S.at = v; S.r = r;
R.draft = r && !(key === 'len' && astray(R.sel.wall)) ? r.shape : null;      // a loose wall is no shape of the row: its field says the figure until it counts
show();
V('draw'); fire(); soon();
return true;
}
function show() {
const i = S && byId({ len: 'rs-len', deg: 'rs-deg', high: 'rs-high', all: 'rs-high' }[S.key]);
if (i) { i.value = S.key === 'deg' ? num(S.at) : WandUnits.formatInputValue(S.at); if (A) A.text = null; }
}
let timer = 0, again = 0, held = false, quiet = 0;
const soon = () => { clearTimeout(timer); if (!held) timer = setTimeout(stepDone, WAIT_MS); };
function stepDone() {
clearTimeout(timer);
const q = S; S = null; R.draft = null;
if (!q) return;
if (q.key === 'high' || q.key === 'all') { if (Math.abs(q.at - q.start) > 0.005) heights(q.at, q.key === 'all'); }
else if (q.r && Math.abs(q.at - q.start) > 0.005) R.put(q.r); else fire();
redraw();
}
document.addEventListener('pointerdown', e => {
const b = e.button === 0 && e.target.closest && e.target.closest('[data-rs^="step:"]');
if (!b) return;
const [, key, d] = b.dataset.rs.split(':');
clearTimeout(again);
again = setTimeout(function more() { held = true; if (stepBy(key, Number(d))) again = setTimeout(more, AGAIN_MS); }, HOLD_MS);
}, true);
for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, () => {
clearTimeout(again);
if (held) { held = false; quiet = performance.now(); stepDone(); }
}, true);
function heights(cm, all) {
const ids = all ? everyWall().filter(id => id !== '*' && id !== state.activeWallId) : [], bad = wallSizeProblem(state.wall.width, cm);
if (bad) { tell(bad.text); return false; }
if (!WandPlan.allowWallSize(state.wall.width, cm)) return false;
if (WandPlan.isFree() && ids.some(id => cm > Math.max(WandPlan.FREE.wallHeightCm, WandRoom.stateOf(state, id).wall.height))) return WandPlan.refuse('wall');      // asked for all of them first: not one higher and the next one not
if (!ids.length) return setWallSize(state.wall.width, cm, false);
const from = state.activeWallId, said = [];
let ok = true;
WandRoomUI._keepHistory(() => {
state.history = [...state.history];                                      // what setWallSize writes down for each wall goes with this copy
for (const id of [from, ...ids]) {
if (id !== state.activeWallId) WandWalls.switchTo(state, id);
if (Math.abs(state.wall.height - cm) < 0.005) continue;
ok = setWallSize(state.wall.width, cm, false) && ok;
const t = tooHighText() || setWallSize.said; if (t) said.push(t);
}
if (state.activeWallId !== from) WandWalls.switchTo(state, from);
_afterVariantSwap();
}, 'step');
if (window.WandProjects) WandProjects.markProjectDirty();
refreshUI();
WandImagePool._toastDismiss();
tell(said[0]);
return ok;
}
function takeLine(popped) {
const q = T, id = { len: 'rs-len', deg: 'rs-deg', high: 'rs-high', all: 'rs-high' }[q.key], text = q.text, s = q.key === 'len' ? of(R.sel.wall) : read();
T = null;
const no = (why, meant) => { const gone = bad(id, why, popped, meant); if (!gone) T = q; else redraw(); return gone; };
if (!text.trim()) { rewrite(id); return true; }
if (q.key === 'deg') {
const v = degrees(text), i = at(s, R.sel.corner);
if (!Number.isFinite(v)) return no('Schreib es so: 135.');
if (Math.abs(v - s.turns[i].deg) < 0.05 && s.turns[i].sure) { rewrite(id); return true; }
const r = G.setCorner(s, i, v, true);
return r.ok ? !!R.put(r) || !!popped : no(WandForm.say(r.held[0], true));
}
const i = q.key === 'len' ? at(s, R.sel.wall) : -1, now = i >= 0 ? s.walls[i].len : value[q.key](s), v = length(text, now);
if (v.meant) return no(`Meinst du ${cmText(v.meant)}?`, v.meant);
if (v.no) return no(v.no);
if (q.key !== 'len') {
if (!(v.cm >= HIGH[0])) return no(`Mindestens ${cmText(HIGH[0])}.`);
if (v.cm > HIGH[1]) return no(`Höchstens ${cmText(HIGH[1])}.`);
if (popped && WandPlan.isFree() && v.cm > Math.max(WandPlan.FREE.wallHeightCm, now)) { redraw(); return true; }
const ok = heights(v.cm, q.key === 'all'); redraw();
if (!ok && !popped) T = q;
return ok || !!popped;
}
if (Math.abs(v.cm - now) < 0.005 && s.walls[i].sure) { rewrite(id); return true; }
if ((popped || (leaving && asked === v.cm)) && tooWide(v.cm)) { R.say('free'); redraw(); return true; }
if (!WandPlan.allowWallSize(v.cm, state.wall.height)) { if (popped) return true; asked = v.cm; T = q; return false; }
const r = G.setLength(s, i, v.cm, true);
return r.ok ? !!R.put(r) || !!popped : no(WandForm.say(r.held[0], true));
}
const rewrite = id => { const i = byId(id); if (i) i.value = i.defaultValue; };
const free = kind => WandPlan.allow(kind);
function nextOpen(s, i) { const l = G.order(s), k = l.indexOf(i); const n = l.slice(k + 1).find(q => !s.walls[q].sure); return n === undefined ? -1 : n; }
function whichAgain(s) { const i = R.typed ? at(s, R.typed) : -1, l = G.order(s); return i >= 0 ? i : l[l.length - 1]; }
R.plus = function (side = 'right') {
if (!R.take() || !free('walls')) return false;
if (!P.keep()) return false;
const n = R.put(G.addWall(read(), side));
return !!n && !!n.added[0] && R.choose({ wall: n.added[0] });               // one that is loose already comes by "Verbinden"
};
R.add = R.plus;
R.angle = function (id) {
if (R.mode === 'winkel' && A && real(A.id) === real(id)) { focus('#rs-deg'); return; }
if (R.sel && R.sel.corner && real(R.sel.corner) === real(id) ? !R.take() || (R.mode !== 'raum' && !R.choose({ corner: id })) : !R.choose({ corner: id })) return;
if (tab() !== 'wand') P.show('wand');
A = { id: R.sel.corner, text: null }; to('winkel', { push: true, focus: '#rs-deg' });
};
R.remove = function (what, id) {
if (!R.take() || !canRemove(what)) return false;
drop();
if (!_wallsNoted(WandWalls.list(state).filter(w => (what === 'wall' ? w.id === id : w.roomId === id)))) { bye(what, id); return true; }      // undo brings it back: nobody is asked
W = { what, id };
to('weg', { push: true, tab: 'wand', focus: '#rs-keep' });
return true;
};
const canRemove = what => (what === 'wall' ? WandWalls.list(state).length > 1 : WandWalls.rooms(state).length > 1);
const pictures = d => (d.frames || []).length + (d.variants || []).reduce((n, v) => n + ((v.layout && v.layout.frames) || []).length, 0);
const doomed = () => WandWalls.list(state).filter(w => (W.what === 'wall' ? w.id === W.id : w.roomId === W.id)).reduce((n, w) => n + pictures(WandWalls.dataOf(state, w)), 0);
function gone(id) {
const row = WandRoom.row(state, id), was = row && !row.closed ? { ids: [...row.wallIds], turns: [...row.corners], sure: [...(row.angleSure || [])], first: row.first } : null, i = was ? was.ids.indexOf(id) : -1;
deleteWall(id, true, !was || i < 1 || i > was.ids.length - 2 ? null : () => mend(was, i));
}
function mend(was, i) {
const left = was.ids.slice(0, i), right = was.ids.slice(i + 1), now = WandRoom.row(state, left[0]) || WandRoom.row(state, right[0]), has = k => !!now && now.wallIds.includes(k), turn = k => [was.turns[k], !!was.sure[k]];
let end = has(right[0]) ? right[0] : left[left.length - 1];
if (has(right[0])) for (let k = i - 1; k >= 0; k--) { WandRoom.join(state, end, 'left', was.ids[k], ...(k === i - 1 ? [90, false] : turn(k))); end = was.ids[k]; }
else for (let k = i + 1; k < was.ids.length; k++) {
if (k === i + 1 && !has(end)) for (let j = i - 1; j > 0; j--) WandRoom.join(state, was.ids[j], 'left', was.ids[j - 1], ...turn(j - 1));      // the part that was kept was one wall alone
WandRoom.join(state, end, 'right', was.ids[k], ...(k === i + 1 ? [90, false] : turn(k - 1))); end = was.ids[k];
}
const all = WandRoom.row(state, end);
if (all && all.wallIds.includes(was.first)) all.first = was.first;
}
function bye(what, id) {
const flat = R.wide;                                                       // what goes there goes under one's eyes: one stays, as long as there are rooms to look at
W = null; R.sel = null; up = flat ? below(null) : []; R.mode = flat ? 'wohnung' : 'raum';
if (what === 'wall') gone(id); else deleteRoom(id, true);
if (flat && rooms().length > 1) inFlat(null, { tab: 'wand' }); else home();
}
const took = n => { if (window.WandRoomDraw && WandRoomDraw.took) return V('took', n); if (n.ok) refreshUI(); return n; };
const fromAbove = () => (window.WandRoomDraw && WandRoomDraw.turn ? V('turn') || 0 : 0);
function inRoom(dx, dy) { const a = -fromAbove() * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [dx * c - dy * s, dx * s + dy * c]; }
R.join = function (end) {
const id = R.sel && R.sel.wall; if (!id || !end) return false;
const q = site(), r = WandLoose.join(q, real(id), end.end || (end.side === 'left' ? 'right' : 'left'), end, { by: 'button' });
if (stretchedFar(r)) { R.say('free'); return false; }
const n = took(WandLooseForm.apply(r, { quiet: true }));
if (!n.ok) { R.say('no', n); return false; }
const was = document.activeElement, keys = !!was && was.id === 'rs-verb' && !astray(id);
drop(); up = [];
to('raum', { sel: { wall: real(id) }, tab: 'wand', focus: R.mode === 'verb' || keys ? '#rs-off' : null });
R.say('done', n);
return true;
};
const DIRS = { l: [-10, 0], r: [10, 0], u: [0, -10], d: [0, 10] };
function freeWalls(s) { const f = WandFlatForm.read(); return G.order(s).map(i => s.walls[i].id).filter(id => id && id !== '*' && !WandFlat.canBehind(f, id)).map(id => [id, G.letter(s, at(s, id))]); }
R.flat = function (id) {
if (rooms().length < 2 || !R.take()) return false;
if (tab() !== 'zeilen' && tab() !== 'wand') P.show('wand');
inFlat(id && roomOf(id) ? id : null, { tab: 'wand' });
return true;
};
R.room = function (id) {
if (!R.take()) return false;
if (id && R.wide && R.mode === 'wohnung' && R.sel && R.sel.room === id) return R.visit(id);
if (id && over && tab() === 'zeilen') { over = false; drop(); P.show('wand'); }      // out of the list that "Alles" laid over the row: back to the row, where one can do something with this room
inFlat(id && roomOf(id) ? id : null);
return true;
};
R.visit = function (id) {
if (!roomOf(id) || !R.take()) return false;
const now = room();
if (!now || now.id !== id) {      // what is chosen belongs to the room one leaves: it goes before the other one is open
drop(); up = []; R.sel = null; if (R.mode === null) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; } R.mode = 'raum';
const w = window.WandOrt && WandOrt.lastOf ? WandOrt.lastOf(id) : WandWalls.wallsOf(state, id)[0]; if (!w || !WandRoomUI.go(w.id, true)) return false;
}
home();
return true;
};
R.behind = function (wallId) {
if (!R.take() || !free('walls') || !P.keep()) return false;
if (wallId) return comes(WandFlatForm.newRoom({ behind: wallId }));
if (!freeWalls(read()).length) return comes(WandFlatForm.newRoom({}), true);
if (R.mode !== 'hinter') to('hinter', { push: true, sel: null, wide: false, tab: 'wand' });
return true;
};
function comes(n, say) {
if (!n.ok) { R.say('no', n); return false; }
WandRoomUI.go(n.walls[0], true);
home();
if (say) R.say('done', { ...n, text: `${roomOf(n.roomId).name} ist da.` });
return true;
}
R.thick = function (id) {
if (!link(id) || !R.take()) return false;
if (R.mode === 'dicke' && K && K.id === id) { focus('#rs-thick'); return true; }
if (R.wide && !(R.sel && R.sel.room === id)) inFlat(id); else drop();
K = { id, text: null, sure: null };
to('dicke', { push: true, sel: { room: id }, tab: 'wand', focus: '#rs-thick' });
return true;
};
const flatDone = (n, word) => { if (!n.ok) R.say('no', n); else if (n.text) R.say('done', n); else aloud(word); return n.ok; };
function slides(f, id) {
const l = link(id, f), h = l && WandFlat.lay(f).find(q => q.roomId === l.toRoomId).walls.find(w => w.wallId === l.toWallId); if (!h) return [];
const x = h.x2 - h.x1, y = h.y2 - h.y1, side = Math.abs(x) >= Math.abs(y), cm = (side ? x : y) > 0 ? 10 : -10;
return side ? [{ word: 'Nach links', sign: 'm14 6-6 6 6 6', cm }, { word: 'Nach rechts', sign: 'm10 6 6 6-6 6', cm: -cm }] : [{ word: 'Nach oben', sign: 'm6 14 6-6 6 6', cm }, { word: 'Nach unten', sign: 'm6 10 6 6 6-6', cm: -cm }];
}
R.undone = function (c) {
if (told && !state.history.slice(0, state.historyIndex + 1).includes(told)) { told = null; WandImagePool._toastDismiss(); }      // it is undone already
if (!P.on || !tab()) return;
const now = room(), other = !!now && inside !== null && now.id !== inside;
if (R.wide) { if (rooms().length > 1) V('light', (c && c.rooms) || []); return; }
if (R.sel && R.sel.wall && !other && state.activeWallId && real(R.sel.wall) !== state.activeWallId && known(state.activeWallId)) { drop(); up = []; R.mode = 'raum'; R.sel = { wall: state.activeWallId }; }      // the step opened another wall of the room: the page is about that one
if (other && P.fromAbove()) { drop(); up = []; R.sel = null; R.draft = null; R.mode = tab() === 'boden' ? 'boden' : 'raum'; if (tab() === 'boden') up = [{ mode: 'raum', sel: null, tab: 'wand', focus: '#rs-boden' }]; }
};
const ACTS = {
rect() { if (free('walls') && P.keep() && R.put(G.rectangle(read()))) { home(); hint(); } },
ell() {
if (!free('walls') || !P.keep()) return;
const s = read(), k = G.lShapes(s).findIndex(q => q.ok);
if (k < 0) { R.say('held', G.lShape(s, 0).held); return; }
L = { from: s, k }; R.draft = G.lShape(s, k).shape;
to('l', { push: true, focus: `#rs-l${k}` });
},
lay(k) { if (!L || Number(k) === L.k) return; L.k = Number(k); R.draft = G.lShape(L.from, L.k).shape; redraw(); fire(); },
layDone() { if (R.take()) home(); },
add() { R.plus('right'); }, plus(side) { R.plus(side); },
measure() { const s = read(), i = G.nextOpen(s); if (i >= 0) R.figure(s.walls[i].id); },
again() { const s = read(); R.figure(s.walls[whichAgain(s)].id); },
length() { R.figure(R.sel.wall); },
sure() {
const s = of(F.id), w = s.walls[at(s, F.id)], on = F.sure === null ? w.sure : F.sure;
F.sure = !on;
if (F.sure === w.sure && F.text === null) F.sure = null;
redraw(); focus('#rs-sure');
},
next() {
const id = F.id;
if (!R.take()) return;
if (astray(id)) { R.back(); return; }
const s = read(), i = at(s, id), n = i < 0 ? -1 : nextOpen(s, i);
if (n < 0) home(); else R.figure(s.walls[n].id);
},
meant(cm) { const i = byId(F ? 'rs-figure' : 'rs-len') || byId('rs-high'); if (!i) return; i.value = WandUnits.formatInputValue(Number(cm)); WandHome.fieldError(i, null, i.closest('.rs-line') ? '.rs-line' : '.rs-row'); typed(i); if (F) ACTS.next(); else R.take(); },
front() { const id = state.activeWallId; if (!R.take()) return; R.close(); R.last = id; WandBlatt.close(true); if (WandBlatt.pc()) WandBlatt.show('messen'); R.last = id; },      // the column of a computer is not left empty: what is touched on the wall shows its figures there
close() { if (free('walls') && R.put(G.closeRoom(read()))) home({ tab: tab() === 'zeilen' ? 'zeilen' : 'wand' }); },
open() { const s = read(); if (!s.closed || !free('walls')) return; if (R.put(G.openRoom(s))) redraw(); },
adjust() { R.put(G.adjustCorners(read())); },
floor() { to('boden', { push: true, sel: null, tab: 'boden' }); },
colour() { colour(); }, wallColour() { colour(state.activeWallId); },
name() { N = { text: null }; to('name', { push: true, tab: 'wand' }); },
named(k) { N = { text: ROOMS[Number(k)] }; if (R.take()) R.back(); },
corner(kind) {
const s = read(), i = at(s, R.sel.corner), now = kindOf(s.turns[i].deg);
if (kind === 'slant') { if (now !== 'slant' && !R.put(G.setCorner(s, i, 'slant'))) return; if (tab() === 'zeilen') return; A = { id: R.sel.corner, text: null }; to('winkel', { push: true }); return; }
if (kind === now) return;
if (kind === 'nook' && s.closed && G.setCorner(s, i, 'nook').ok && !free('walls')) return;      // two new walls
const had = new Set(s.walls.filter((w, k) => kindOf(s.turns[k].deg) === 'nook').map(w => real(w.id)));
if (!R.put(G.setCorner(s, i, kind)) || kind !== 'nook') return;
const t = read(), k = t.walls.findIndex((w, j) => kindOf(t.turns[j].deg) === 'nook' && !had.has(real(w.id)));      // two walls came: the corner that juts out is the one meant
if (k >= 0 && real(t.walls[k].id) !== real(R.sel.corner)) to('raum', { sel: { corner: real(t.walls[k].id) } });
},
step(key, d) { stepBy(key, Number(d)); },
angleDone() { if (R.take()) home(); },
measured() { const s = of(R.sel.wall), i = at(s, R.sel.wall); R.put(G.setSure(s, i, !s.walls[i].sure)); },
to(id) { R.choose({ corner: id }); },
chord() { today({ mode: 'corner', wallId: R.sel.corner, part: 'chord' }); },
gaps() { today({ mode: 'corner', wallId: R.sel.corner, part: 'gap' }); },
band() { today({ mode: 'band' }); },
join() { if (free('walls')) today({ mode: 'join', side: 'right' }); },
off(id = R.sel.wall) {
const n = took(WandLooseForm.free(real(id), { quiet: true }));
if (!n.ok) { R.say('no', n); return; }
drop(); up = [];
if (!(R.sel && R.sel.wall && real(R.sel.wall) === real(id))) R.choose({ wall: real(id) });
to('raum', { sel: { wall: real(id) }, tab: 'wand', focus: '#rs-verb' });
R.say('done', n);
},
verb() {
const l = WandLooseForm.ends(real(R.sel.wall));
if (!l.length) tell(noEnd(real(R.sel.wall))); else if (l.length === 1) R.join(l[0]); else to('verb', { push: true, tab: 'wand', focus: '#rs-e-0' });
},
end(k) { R.join(WandLooseForm.ends(real(R.sel.wall))[Number(k)]); },
turn(deg) { const id = real(R.sel.wall), n = took(WandLooseForm.turn(id, Number(deg), { quiet: true })); if (n.ok) aloud(`Wand ${called(id)} gedreht`); else R.say('no', n); },
shove(d) {
const id = real(R.sel.wall), [x, y] = inRoom(...DIRS[d]), n = took(WandLooseForm.move(id, x, y, { quiet: true, step: fromAbove() % 90 ? 0.01 : 5 }));
if (n.ok) aloud(`Wand ${called(id)} verschoben`); else R.say('no', n);
},
stray(id) { R.choose({ wall: id }); },
newRoom() { R.behind(); }, back_(k) { const l = freeWalls(read())[Number(k)]; if (l) R.behind(l[0]); }, aside() { if (free('walls') && R.take()) comes(WandFlatForm.newRoom({})); },
all() { R.all(); }, flat() { R.flat(); }, room(k) { const q = rooms()[Number(k)]; if (q) R.room(q.id); }, visit() { R.visit(R.sel.room); },
slide(k) { const q = slides(WandFlatForm.read(), R.sel.room)[Number(k)]; if (q) flatDone(WandFlatForm.slide(R.sel.room, q.cm), `${about().name} verschoben`); },
apart() { const n = WandFlatForm.letGo(R.sel.room); if (flatDone(n)) focus('#rs-near'); },
quarter() { flatDone(WandFlatForm.turn90(R.sel.room), `${about().name} gedreht`); },
nearer() { flatDone(WandFlatForm.nearer(R.sel.room)); },
align() { const id = R.sel.room, p = WandFlat.mismatch(WandFlatForm.read()).find(q => q.roomId === id); if (p && flatDone(WandFlatForm.align(p.a))) focus('#rs-near'); },
thick() { R.thick(about().id); },
thickSure() {
const now = link(K.id), on = K.sure === null ? !!now.thickSure : K.sure;
K.sure = !on;
if (K.sure === !!now.thickSure && K.text === null) K.sure = null;
redraw(); focus('#rs-thick-sure');
},
thickDone() { if (R.take()) R.back(); },
door() {
const l = link(room().id), n = l && WandFlatForm.door(l.wallId); if (!n) return;
const by = n.ok && !n.there && n.by && n.by.kind === 'picture' ? { wallId: l.toWallId, id: n.by.id, idea: n.by.idea } : null;
if (by) tell(n.text, () => see(by)); else flatDone(n);
redraw();
},
near() { V('fit', true); redraw(); },
removeWall() { R.remove('wall', state.activeWallId); }, removeRoom() { R.remove('room', about().id); },
keep() { R.back(); },
gone() { if (W) bye(W.what, W.id); },
kind(k) { paint(k, toneOf(k)); }, tone(c) { paint(floor().kind, c); }, own() { to('eigen', { push: true }); if (document.activeElement?.matches('h2')) focus('#rs-own .wc-field'); },
};
R.click = function (e) {
const b = e.target.closest && e.target.closest('[data-rs]');
if (!b) return !!(e.target.closest && e.target.closest('.rs'));
if (b.disabled || b.getAttribute('aria-disabled') === 'true') return true;
const [act, ...a] = b.dataset.rs.split(':');
if (act === 'step' && performance.now() - quiet < 350) return true;        // the finger that stayed has done it
if (act !== 'step' && S) stepDone();
if (act !== 'meant' && act !== 'step' && T && !takeLine()) return true;
if (ACTS[act]) ACTS[act](...a);
return true;
};
function typed(i) {
if (i.id === 'rs-figure' && F) {
F.text = i.value;
if (F.sure === null && i.value.trim()) F.sure = true;
const s = of(F.id), w = s.walls[at(s, F.id)], on = F.sure === null ? w.sure : F.sure;
V('type', F.id, i.value.trim() || null);
byId('rs-sure')?.setAttribute('aria-pressed', String(on)); i.closest('.rs-f').classList.toggle('is-assumed', !on);
} else if (i.id === 'rs-thick' && K) {
K.text = i.value;
if (K.sure === null && i.value.trim()) K.sure = true;
V('type', K.id, i.value.trim() || null);
const on = K.sure === null ? !!(link(K.id) || {}).thickSure : K.sure;
byId('rs-thick-sure')?.setAttribute('aria-pressed', String(on)); i.closest('.rs-f').classList.toggle('is-assumed', !on);
} else if (i.id === 'rs-deg' && A) A.text = i.value;
else if (i.id === 'rs-name' && N) N.text = i.value;
else if (i.dataset.line) T = { key: i.dataset.line, text: i.value };
else return false;
if (S) { clearTimeout(timer); S = null; R.draft = null; }
const p = i.closest('.rs').querySelector('#rs-meant'); if (p) p.remove();
queueMicrotask(() => WandBlatt.sync());
return true;
}
R.input = e => e.type === 'input' && !!(e.target.closest && e.target.closest('.rs')) && typed(e.target);
document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('.rs input[type="text"]:not(#rs-name, .wc input)')) e.target.select(); });
document.addEventListener('keydown', e => {
const i = e.target;
if (!i.closest || !i.closest('.rs')) return;
if (e.key === 'Enter' && i.matches('#rs-figure')) { e.preventDefault(); ACTS.next(); }
else if (e.key === 'Enter' && i.matches('#rs-thick')) { e.preventDefault(); ACTS.thickDone(); }
else if (e.key === 'Enter' && i.matches('#rs-name')) { e.preventDefault(); if (R.take()) R.back(); }
else if (e.key === 'Enter' && i.matches('#rs-deg, [data-line]')) { e.preventDefault(); if (R.take()) focus(`#${i.id}`); }
else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && i.matches('#rs-deg, [data-line]')) { e.preventDefault(); stepBy(i.dataset.line || 'deg', e.key === 'ArrowUp' ? 1 : -1); }
else if (i.matches('[data-rs^="lay:"]') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
e.preventDefault();
const l = [...i.parentElement.querySelectorAll('[data-rs^="lay:"]:not(:disabled)')], k = (l.indexOf(i) + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length, id = l[k].id;
ACTS.lay(id.slice(4)); focus(`#${id}`);
}
});
let down = false;
for (const t of ['pointerdown', 'pointerup', 'pointercancel']) window.addEventListener(t, () => { down = t === 'pointerdown'; }, true);
document.addEventListener('focusout', e => {
if (!T || !e.target.dataset || e.target.dataset.line !== T.key || !e.target.isConnected) return;
const mine = T, now = () => { if (T === mine && document.activeElement !== e.target) takeLine(); };
if (!down) setTimeout(now, 0); else window.addEventListener('pointerup', () => setTimeout(now, 60), { once: true, capture: true });
});
const floor = () => WandFloor.of(state) || WandFloor.make('dielen'), seen = new Map();
const mine = kind => `${(state.project && state.project.currentProjectId) || ''}|${(room() || {}).id || 'r1'}|${kind}`;
const toneOf = kind => (floor().kind === kind ? floor().color : seen.get(mine(kind)) || WandFloor.kind(kind).tones[0].color);
function paint(kind, color) {
const f = WandFloor.make(kind, color), was = floor();
if (!f || (f.kind === was.kind && f.color === was.color)) return;
seen.set(mine(was.kind), was.color); seen.set(mine(f.kind), f.color);
WandForm.setFloor(f);
V('draw');
}
function floorHtml() {
if (R.mode === 'eigen') return '<div class="rs"><div class="rs-own" id="rs-own"></div></div>';
const f = floor(), k = WandFloor.kind(f.kind), own = !WandFloor.tone(f);
if (!WandFloor.small({ kind: 'dielen', color: toneOf('dielen') }) && !WandFloor.onOak?._sheet) { const was = WandFloor.onOak; WandFloor.onOak = () => { if (was) was(); if (tab() === 'boden') redraw(); }; WandFloor.onOak._sheet = true; }      // the photo of the wood is on its way
return `<div class="rs is-low"><div class="rs-row is-floor" style="--n:5" role="group" aria-label="Boden">${WandFloor.KINDS.map(q => { const c = toneOf(q.key), pic = WandFloor.small({ kind: q.key, color: c }); return `<button type="button" class="rs-p" id="rs-k-${q.key}" data-rs="kind:${q.key}" aria-label="${q.name}" title="${q.name}" aria-pressed="${q.key === f.kind}"><i style="${pic ? `background-image:url(${pic})` : `background-color:${c}`}"></i></button>`; }).join('')}</div>
      <div class="rs-row is-floor" style="--n:5" role="group" aria-label="Ton">${k.tones.map((t, i) => `<button type="button" class="rs-p is-tone" id="rs-t-${i}" data-rs="tone:${t.color}" aria-label="${t.name}" title="${t.name}" aria-pressed="${t.color === f.color}"><i style="background:${t.color}"></i></button>`).join('')}<button type="button" class="rs-p is-tone" id="rs-t-own" data-rs="own" aria-label="Eigene Farbe" title="Eigene Farbe" aria-pressed="${own}"><i${own ? ` style="background:${f.color}"` : ' class="is-empty"'}>${own ? '' : WandIcons.svg('plus', 18)}</i></button></div></div>`;
}
function mounted() {
const box = byId('rs-own');
if (!box || box._colour) return;
WandColour.mount(box, { value: floor().color, label: 'Farbe des Bodens', onInput: hex => V('floor', true, { kind: floor().kind, color: hex }), onDone: hex => { V('floor', true); paint(floor().kind, hex); }, onBack: () => V('floor', true) });
WandBlatt.sync();                                                         // the page is as high as the module
}
const kindOf = deg => (Math.abs(deg - 90) < 0.05 ? 'corner' : Math.abs(deg - 270) < 0.05 ? 'nook' : 'slant');
const FORMS = [['corner', _RU_CORNERS[0]], ['nook', _RU_CORNERS[1]], ['slant', _RU_CORNERS[2]]];
const line = (d, n = 24, size = 20) => `<svg viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${n / 13}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const locked = () => WandPlan.isFree();
const button = (id, word, act, o = {}) => `<button type="button" class="rs-b${o.main ? ' is-main' : ''}${o.bad ? ' is-bad' : ''}${o.assumed ? ' is-assumed' : ''}${o.sign ? ' has-sign' : ''}" id="rs-${id}" data-rs="${act}"${o.w ? ` style="grid-column:span ${o.w}"` : ''}${o.on === undefined ? '' : ` aria-pressed="${o.on}"`}${o.label ? ` aria-label="${escHtml(o.label)}"` : ''}>${o.sign || ''}<span>${escHtml(word)}</span>${o.lock && locked() ? `<i class="rs-lock" role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 12)}</i>` : ''}</button>`;
const row = (n, cells, more = '') => `<div class="rs-row" style="--n:${n}"${more}>${cells.join('')}</div>`;
const wrap = (cells, word) => (cells.length > 7 ? strip(cells, word) : `<div class="rs-row is-wrap" role="group" aria-label="${word}">${cells.join('')}</div>`);
const endRow = (cells, l) => (cells.length < 3 || (cells.length === 4 && l.some(e => e.both)) ? row(Math.max(1, Math.min(2, cells.length)), cells, ' role="group" aria-label="Verbinden mit"') : wrap(cells, 'Verbinden mit'));
const strip = (cells, word) => `<div class="rs-strip" role="group" aria-label="${word}"><div>${cells.join('')}</div></div>`;
const low = html => `<div class="rs is-low">${html}</div>`;
const pm = (key, d, word) => `<button type="button" class="rs-b rs-pm" id="rs-${key}-${d > 0 ? 'more' : 'less'}" data-rs="step:${key}:${d}" aria-label="${word}: ${d > 0 ? 'mehr' : 'weniger'}">${line(d < 0 ? '<path d="M6 12h12"/>' : '<path d="M12 6v12M6 12h12"/>', 24, 22)}</button>`;
const figure = (id, text, label, sign, more = '') => `<input type="text" ${WandUnits.tape() && sign !== '°' ? 'inputmode="text" data-figure' : 'inputmode="decimal"'} autocomplete="off" id="${id}" value="${escHtml(text)}" aria-label="${escHtml(label)}"${more}>${sign ? `<i aria-hidden="true">${sign}</i>` : ''}`;
const inUnit = () => (inch() ? 'Fuss und Zoll' : 'Zentimetern');
function small(q, s, k) {
const r = G.lShape(s, k), g = G.points(r.ok ? { ...r.shape, pose: { x: 0, y: 0, turn: 0 } } : { ...G.shape({ walls: q.lens.map(v => Math.max(v, 60)), turns: q.lens.map((v, i) => (i === q.corner ? 270 : 90)), closed: true }) });
const xs = g.map(p => p.x1), ys = g.map(p => p.y1), x0 = Math.min(...xs), y0 = Math.min(...ys), z = 26 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0), X = v => num((v - x0) * z + (32 - (Math.max(...xs) - x0) * z) / 2), Y = v => num((v - y0) * z + (32 - (Math.max(...ys) - y0) * z) / 2);
return `<svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="currentColor" d="M${g.map(p => `${X(p.x1)} ${Y(p.y1)}`).join('L')}Z"/><path class="rs-a" d="M${X(g[0].x1)} ${Y(g[0].y1)}L${X(g[0].x2)} ${Y(g[0].y2)}"/></svg>`;
}
function page(s) {
const n = s.walls.length, i = chosen() ? at(s, chosen()) : -1, B = chosen() ? called(chosen()) : '';
if (R.mode === 'l' && L) return { title: 'Wie liegt das L?', html: low(`<div class="rs-row is-l" style="--n:6" role="radiogroup" aria-label="Wie liegt das L?">${G.lShapes(L.from).map((q, k) => `<button type="button" class="rs-b" role="radio" id="rs-l${k}" data-rs="lay:${k}" aria-checked="${k === L.k}" tabindex="${k === L.k ? 0 : -1}" aria-label="Lage ${k + 1} von 6${q.ok ? '' : ', hier zu kurz'}"${q.ok ? '' : ' disabled'}>${small(q, L.from, k)}</button>`).join('')}</div>${pc() ? row(1, [button('l-done', 'Fertig', 'layDone', { main: true })]) : ''}`) };
if (R.mode === 'zahl' && F) {
const own = of(F.id), w = own.walls[at(own, F.id)], sure = F.sure === null ? w.sure : F.sure, end = astray(F.id) || nextOpen(s, i) < 0;
return { title: `Wand ${B}`, html: low(row(3, [
`<label class="rs-f${sure ? '' : ' is-assumed'}">${figure('rs-figure', F.text === null ? WandUnits.formatInputValue(w.len) : F.text, `Länge von Wand ${B} in ${inUnit()}${w.sure ? '' : ', angenommen'}`, unit(), ` enterkeyhint="${end ? 'done' : 'next'}"`)}</label>`,
button('sure', 'Gemessen', 'sure', { on: sure }), button('go', end ? 'Fertig' : 'Weiter', 'next', { main: true })])) };
}
if (R.mode === 'winkel' && A) {
const deg = s.turns[i].deg, C = G.letter(s, G.beside(s, i, 1));
return { title: `Ecke ${B} und ${C}`, html: low(row(4, [pm('deg', -1, 'Winkel'),
`<label class="rs-f${s.turns[i].sure ? '' : ' is-assumed'}">${figure('rs-deg', A.text === null ? num(deg) : A.text, `Winkel in Grad${s.turns[i].sure ? '' : ', angenommen'}`, '°')}</label>`, pm('deg', 1, 'Winkel'), button('go', 'Fertig', 'angleDone')])) };
}
if (R.mode === 'name' && N) {
const wall = R.sel && !R.sel.room && WandWalls.list(state).find(w => w.id === real(chosen())), now = N.text === null ? (wall ? (PLAIN.test(wall.name) ? '' : wall.name) : (about() || {}).name || roomName()) : N.text, taken = rooms().filter(r => r !== about()).map(r => r.name);
return { title: 'Name', html: low(`<div class="rs-row" style="--n:1"><label class="rs-f is-text"><input type="text" id="rs-name" maxlength="60" autocomplete="off" enterkeyhint="done" value="${escHtml(now)}" aria-label="${wall ? `Name von Wand ${B}` : 'Name des Raums'}"${wall ? ` placeholder="Wand ${B}"` : ''}></label></div>${wall ? '' : `<div class="rs-strip"><div>${ROOMS.map((w, k) => (taken.includes(w) || w === (about() || {}).name ? '' : button(`n${k}`, w, `named:${k}`))).join('')}</div></div>`}`) };
}
if (R.mode === 'weg' && W) {
const p = doomed(), word = `${W.what === 'wall' ? `Wand ${called(W.id)}` : 'Raum'} löschen?`;
return { title: word, html: low(`<p class="rs-say" id="rs-sure-say">Rückgängig geht nur, solange die App offen ist.</p>${p ? row(3, [button('gone', `Mit ${p} ${p === 1 ? 'Bild' : 'Bildern'} löschen`, 'gone', { bad: true, w: 2 }), button('keep', 'Behalten', 'keep')]) : row(2, [button('gone', 'Löschen', 'gone', { bad: true }), button('keep', 'Behalten', 'keep')])}`) };
}
if (R.mode === 'dicke' && K) {
const l = link(K.id), sure = K.sure === null ? !!l.thickSure : K.sure;
return { title: 'Dicke der Wand', html: low(row(3, [
`<label class="rs-f${sure ? '' : ' is-assumed'}">${figure('rs-thick', K.text === null ? WandUnits.formatInputValue(l.thick) : K.text, `Dicke der Wand zu ${roomOf(l.toRoomId).name} in ${inUnit()}${l.thickSure ? '' : ', angenommen'}`, unit(), ' enterkeyhint="done"')}</label>`,
button('thick-sure', 'Gemessen', 'thickSure', { on: sure }), button('thick-go', 'Fertig', 'thickDone', { main: true })])) };
}
if (R.mode === 'hinter') {
const l = freeWalls(s), cells = l.map(([, c], k) => button(`b-${k}`, c, `back_:${k}`, { label: `Hinter Wand ${c}` })), away = w => button('aside', 'Woanders', 'aside', { w, label: 'Woanders, neben die anderen Räume' });
return { title: 'Hinter welcher Wand?', html: low(l.length > 3 ? wrap([...cells, away()], 'Hinter welcher Wand?') : row(5, [...cells, away(5 - l.length)], ' role="group" aria-label="Hinter welcher Wand?"')) };
}
if (R.sel && R.sel.room) return flatPage(R.sel.room);
if (R.wide && rooms().length > MANY) {      // more than the row can show whole: the lines have them all, on a computer they stand right below
const more = button('raum-dazu', 'Raum dazu', 'newRoom', { lock: true });
return { title: 'Wohnung', lines: pc() ? 'wohnung' : '', html: low(row(pc() ? 1 : 2, pc() ? [more] : [button('all', 'Alle Räume', 'all', { main: true }), more])) };
}
if (R.wide) return { title: 'Wohnung', lines: 'wohnung', html: low(wrap([button('raum-dazu', 'Raum dazu', 'newRoom', { lock: true }), ...rooms().map((q, k) => button(`r-${k}`, brief(q.name), `room:${k}`, { label: q.name }))], 'Räume')) };
if (R.sel && R.sel.wall) {
const id = real(R.sel.wall), h = how(id), own = of(id), w = own.walls[at(own, id)], len = button('length', cmText(w.len), 'length', { assumed: !w.sure, label: `Länge, ${loud(w.len)}${w.sure ? '' : ', angenommen'}, ändern` });
if (h === 'row') return { title: `Wand ${B}`, lines: 'wand', html: low(row(n > 1 ? 3 : 2, [len, button('front', 'Von vorn', 'front'), ...(n > 1 ? [button('off', 'Abtrennen', 'off')] : [])])) };
const ends = WandLooseForm.ends(id), title = innerWidth < 480 || (document.documentElement.dataset.handy === 'quer' && innerWidth < 640) || pc() ? `Wand ${B}` : `Wand ${B}, lose`;
if (R.mode === 'verb') return { title, html: low(endRow(ends.map(endButton('e')), ends)) };
const more = h === 'part' ? button('off', 'Abtrennen', 'off') : pc() ? '' : button('turn', 'Drehen', 'turn:15', { label: '15 Grad nach rechts drehen' });
return { title, lines: 'lose', html: low(row(more ? 3 : 2, [button('verb', 'Verbinden', 'verb', { main: ends.length > 0 }), len, ...(more ? [more] : [])])) };
}
if (R.sel && R.sel.corner) {
const now = kindOf(s.turns[i].deg);
return { title: `Ecke ${B} und ${G.letter(s, G.beside(s, i, 1))}`, lines: 'ecke', html: low(wrap(FORMS.map(([k, [, word]]) => button(`f-${k}`, word, `corner:${k}`, { on: k === now })), 'Form der Ecke')) };
}
const lost = stray();
if (lost) return { title: roomName(), lines: 'raum', html: low(wrap([button('stray', `Wand ${called(lost)} verbinden`, `stray:${lost}`, { main: true }), canShut(s) ? button('close', 'Raum schliessen', 'close', { lock: true }) : button('farbe', 'Farbe', 'colour')], 'Raum')) };
if (n === 1) return { title: 'Wände', lines: 'raum', html: low(row(3, [
button('rect', 'Rechteck', 'rect', { lock: true }), button('ell', 'L-Form', 'ell', { lock: true }), button('add', 'Eine Wand', 'add', { lock: true })])) };
const open = G.nextOpen(s), gap = G.gap(s), paint = button('farbe', 'Farbe', 'colour');
if (s.closed && gap) return { title: `${WandUnits.screenLength(gap < 1 ? Math.round(gap * 10) / 10 : Math.round(gap))} offen`, lines: 'raum', html: low(row(2, G.canAdjust(s) ? [button('again', 'Nachmessen', 'again', { main: true, w: 2 })] : [button('again', 'Nachmessen', 'again', { main: true }), button('adjust', 'Ecken anpassen', 'adjust')])) };
if (s.closed && open >= 0 && doorless()) return { title: roomName(), lines: 'raum', html: low(row(2, [button('measure', `Wand ${G.letter(s, open)} messen`, 'measure', { main: true }), button('door', 'Tür dazwischen', 'door')])) };
if (s.closed && open >= 0) return { title: roomName(), lines: 'raum', html: low(row(4, [button('measure', `Wand ${G.letter(s, open)} messen`, 'measure', { main: true, w: 2 }), button('boden', 'Boden', 'floor'), paint])) };
if (s.closed) return { title: roomName(), lines: 'raum', html: low(row(3, [button('boden', 'Boden', 'floor'), paint, button('raum-dazu', 'Raum dazu', 'newRoom', { lock: true })])) };
const shut = canShut(s), full = n >= G.MAX_WALLS || !G.addWall(s, 'right').ok, close = m => button('close', 'Raum schliessen', 'close', { main: m, lock: true });
return { title: roomName(), lines: 'raum', html: low(row(2, open >= 0 ? [button('measure', `Wand ${G.letter(s, open)} messen`, 'measure', { main: true }), shut ? close(false) : paint]
: shut ? [close(true), full ? paint : button('add', 'Eine Wand', 'add', { lock: true })] : full ? [paint, button('name', 'Name', 'name')] : [button('add', 'Eine Wand', 'add', { main: true, lock: true }), paint])) };
}
const brief = t => { const l = [...t]; return l.length > 18 ? `${l.slice(0, 16).join('').trimEnd()}…` : t; };
const endWord = e => `An ${e.letter}${e.both ? (e.side === 'left' ? ' links' : ' rechts') : ''}`;
const endButton = id => (e, k) => button(`${id}-${k}`, endWord(e), `end:${k}`, { label: `An Wand ${e.letter}${e.both ? (e.side === 'left' ? ' links' : ' rechts') : ''} verbinden` });
function stray() {
const q = site(); if (!q || !q.parts.length) return null;
const l = WandLoose.letters(q), all = everyWall().filter(astray).sort((a, b) => (l[a] < l[b] ? -1 : 1));
return all.find(id => WandLooseForm.ends(id).length) || (q.main.walls.length === 1 ? all[0] : null) || null;
}
function doorless() { const f = WandFlatForm.read(), l = room() && link(room().id, f); return !!l && !f.doors.some(d => d.wallId === l.wallId); }
const areaText = q => { const m2 = G.area(q), sure = G.nextOpen(q) < 0; return m2 == null ? '' : inch() ? (sure ? `${(m2 * 10.7639).toFixed(1)} ft²` : `etwa ${Math.round(m2 * 10.7639)} ft²`) : sure ? `${m2.toFixed(1)} m²` : `etwa ${Math.round(m2)} m²`; };
function lies(id, f = WandFlatForm.read()) {
if (link(id, f)) return WandFlat.mismatch(f).some(p => p.roomId === id) ? 'off' : 'at';
return WandFlat.kids(f, id).length === f.rooms.length - 1 ? 'base' : 'free';
}
function flatPage(id) {
const f = WandFlatForm.read(), how = lies(id, f), into = button('near', 'Näher', 'visit', { main: true }), cells = how === 'base' ? [into] : how === 'free' ? [into, button('quarter', 'Drehen', 'quarter', { label: '90 Grad drehen' }), button('nearer', 'Anlegen', 'nearer')]
: [how === 'off' ? button('align', 'Ausrichten', 'align', { main: true }) : into, ...slides(f, id).map((q, k) => `<button type="button" class="rs-b" id="rs-slide-${k}" data-rs="slide:${k}" aria-label="${q.word}" title="${q.word}">${line(`<path d="${q.sign}"/>`, 24, 22)}</button>`), ...(how === 'off' ? [] : [button('apart', 'Trennen', 'apart')])];
return { title: roomOf(id).name, lines: 'flatroom', html: low(row(cells.length, cells).replace('rs-row"', how === 'at' || how === 'off' ? `rs-row ${how === 'at' ? 'is-at' : 'is-askew'}"` : 'rs-row"')) };
}
const canShut = s => !s.closed && s.walls.length > 1 && G.closeRoom(s).ok;
const fig = (key, word, now, sign, assumed) => `<div class="rs-line"><span aria-hidden="true">${word}</span><div class="rs-fig${assumed ? ' is-assumed' : ''}">${pm(key, -1, word)}<label>${figure({ len: 'rs-len', deg: 'rs-deg', high: 'rs-high', all: 'rs-high' }[key], now, `${word} in ${sign === '°' ? 'Grad' : inUnit()}${assumed ? ', angenommen' : ''}`, sign, ` data-line="${key}"`)}</label>${pm(key, 1, word)}</div></div>`;
const only = (key, word) => `<div class="rs-line"><span aria-hidden="true">${word}</span><div class="rs-fig is-bare">${pm(key, -1, word)}${pm(key, 1, word)}</div></div>`;
const lead = (id, word, act, now = '', o = {}) => `<button type="button" class="hf-row rs-go${o.bad ? ' is-bad' : ''}" id="rs-z-${id}" data-rs="${act}"><span>${escHtml(word)}</span>${now ? `<small>${escHtml(now)}</small>` : ''}${o.lock && locked() ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 14)}</i>` : ''}${o.stay ? '' : `<i aria-hidden="true">${line('<path d="m10 6 6 6-6 6"/>', 24, 16)}</i>`}</button>`;
const turn = (id, word, act, on, lock) => `<button type="button" class="hf-row" role="switch" aria-checked="${on}" id="rs-z-${id}" data-rs="${act}"><span>${word}</span>${lock && locked() ? `<i class="rs-far" role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 14)}</i>` : ''}<i class="hf-switch" aria-hidden="true"></i></button>`;
const pick = (word, list) => `<div class="rs-line is-pick"><span aria-hidden="true">${word}</span><div class="rs-row" style="--n:${list.length}" role="group" aria-label="${word}">${list.join('')}</div></div>`;
const degText = deg => `${num(deg)}°`;
R.hasLines = () => !pc() && tab() === 'wand' && ['raum', 'wohnung'].includes(R.mode) && !R.draft && !(chosen() && !known(chosen())) && !!page(read()).lines;
R.lines = function (kind) {
const s = read(), n = s.walls.length, column = pc() && tab() !== 'zeilen', out = [], i = chosen() ? at(s, chosen()) : -1;      // column: what the row has is not said again
if (kind === 'raum') {
const f = highs(), one = f.every(v => Math.abs(v - f[0]) < 0.005), m2 = G.area(s), sure = G.nextOpen(s) < 0, r = room(), cols = new Set(s.walls.map(w => _rpColour(w.id === '*' ? null : w.id)));
if (!column || !/rs-name"/.test(page(s).html)) out.push(lead('name', 'Name', 'name', pc() ? roomName() : ''));
if (m2 != null) out.push(area(s));
out.push(fig('all', 'Höhe', one ? WandUnits.formatInputValue(f[0]) : '', one ? unit() : '').replace(/ data-line="all"/, one ? '$&' : '$& placeholder="verschieden"'));
if (s.closed && !(column && !G.gap(s))) out.push(lead('boden', 'Boden', 'floor', WandFloor.name(floor())));
if (!column || G.gap(s) || (n > 1 && !s.closed && !/rs-farbe/.test(page(s).html)) || n === 1) out.push(lead('farbe', 'Farbe', 'colour', cols.size > 1 ? 'verschieden' : [...cols][0] ? _rpToneName([...cols][0]) : ''));
if (!s.closed && n < G.MAX_WALLS) out.push(pick('Wand dazu', [button('z-left', 'Links', 'plus:left', { lock: true }), button('z-right', 'Rechts', 'plus:right', { lock: true })]));
if (!s.closed && WandRoomUI.offers('right').length) out.push(lead('join', 'Mit eigenen Massen', 'join', '', { lock: true }));
if (n > 1 && (s.closed || (canShut(s) && !column))) out.push(turn('close', 'Raum schliessen', s.closed ? 'open' : 'close', s.closed, true));
if (window.WandRoomDraw && WandRoomDraw.near) out.push(lead('near', 'Ganz zeigen', 'near', '', { stay: true }));
if (!/rs-raum-dazu/.test(column ? page(s).html : '')) out.push(lead('raum-dazu', 'Raum dazu', 'newRoom', '', { lock: true }));
if (rooms().length > 1) out.push(lead('wohnung', 'Wohnung', 'flat'));
if (r && link(r.id)) out.push(lead('dicke', 'Dicke der Wand', 'thick', cmText(link(r.id).thick)));
if (r && canRemove('room')) out.push(lead('gone', 'Raum löschen', 'removeRoom', '', { bad: true, stay: true }));
} else if (kind === 'wand' && i >= 0) {
const w = s.walls[i], l = G.beside(s, i, -1), q = G.beside(s, i, 1), it = WandWalls.list(state).find(x => x.id === real(w.id)), c = _rpColour(null);
out.push(column ? only('len', 'Länge') : fig('len', 'Länge', WandUnits.formatInputValue(w.len), unit(), !w.sure), turn('sure', 'Gemessen', 'measured', w.sure), fig('high', 'Höhe', WandUnits.formatInputValue(state.wall.height), unit()));
if (n > 1) out.push(only('out', 'Nach aussen'));
if (l >= 0) out.push(lead('left', 'Ecke links', `to:${s.walls[l].id}`, degText(s.turns[l].deg)));
if (q >= 0) out.push(lead('right', 'Ecke rechts', `to:${s.walls[i].id}`, degText(s.turns[i].deg)));
out.push(lead('farbe', 'Farbe', 'wallColour', c ? _rpToneName(c) : ''), lead('name', 'Wand umbenennen', 'name', it && !PLAIN.test(it.name) ? it.name : ''));
if (it && canRemove('wall')) out.push(lead('gone', 'Wand löschen', 'removeWall', '', { bad: true, stay: true }));
} else if (kind === 'ecke' && i >= 0) {
const q = G.beside(s, i, 1), deg = s.turns[i].deg, id = s.walls[i].id, g = WandRoomUI.cornerGaps(id), now = kindOf(deg);
if (!column) out.push(pick('Form', FORMS.map(([k, [, word, d]]) => button(`z-${k}`, word, `corner:${k}`, { sign: line(`<path d="${d}"/>`, 30), on: k === now }))).replace('is-pick', 'is-pick is-wide'));
out.push(fig('deg', 'Winkel', num(deg), '°', !s.turns[i].sure), lead('chord', 'Aus drei Längen', 'chord'));
if (g.left && g.right) out.push(lead('gaps', 'Abstand zur Ecke', 'gaps', inch() ? `${cmText(g.left.gap)} und ${cmText(g.right.gap)}` : `${num(g.left.gap)} und ${num(g.right.gap)} cm`));
if (!(s.closed && i === n - 1)) out.push(lead('band', 'Bilderreihe über Eck', 'band'));
for (const k of [i, q]) if (n > 1) out.push(lead(`off-${k}`, `Wand ${G.letter(s, k)} abtrennen`, `off:${s.walls[k].id}`, '', { stay: true }));
} else if (kind === 'lose' && known(chosen())) {
const id = real(R.sel.wall), own = of(id), w = own.walls[at(own, id)], ends = WandLooseForm.ends(id), it = WandWalls.list(state).find(x => x.id === id), c = _rpColour(null);
out.push(column ? only('len', 'Länge') : fig('len', 'Länge', WandUnits.formatInputValue(w.len), unit(), !w.sure), turn('sure', 'Gemessen', 'measured', w.sure));
if (ends.length > (column ? 1 : 0)) { const l = ends.map(endButton('z-e')); out.push(ends.length > 2 ? `<div class="rs-line is-pick is-wide"><span aria-hidden="true">Verbinden mit</span>${endRow(l, ends)}</div>` : pick('Verbinden mit', l).replace('is-pick', 'is-pick is-wide')); }
out.push(pick('Drehen', [button('z-turn-l', '15° links', 'turn:-15'), button('z-turn-r', '15° rechts', 'turn:15')]));
out.push(pick('Schieben', [['l', 'Links', 'nach links'], ['r', 'Rechts', 'nach rechts'], ['u', 'Hoch', 'nach oben'], ['d', 'Runter', 'nach unten']].map(([d, word, say]) => button(`z-shove-${d}`, word, `shove:${d}`, { label: `${word}: ${loud(10)} ${say} schieben` }))).replace('is-pick', 'is-pick is-wide'));
out.push(fig('high', 'Höhe', WandUnits.formatInputValue(state.wall.height), unit()), lead('front', 'Von vorn', 'front'), lead('farbe', 'Farbe', 'wallColour', c ? _rpToneName(c) : ''), lead('name', 'Wand umbenennen', 'name', it && !PLAIN.test(it.name) ? it.name : ''));
if (it && canRemove('wall')) out.push(lead('gone', 'Wand löschen', 'removeWall', '', { bad: true, stay: true }));
} else if (kind === 'wohnung') {
const f = WandFlatForm.read();
if (!column || rooms().length > MANY) rooms().forEach((q, k) => out.push(lead(`r-${k}`, q.name, `room:${k}`, areaText(f.rooms.find(o => o.id === q.id).shape), { stay: true })));
} else if (kind === 'flatroom') {
const q = about(), f = WandFlatForm.read(), own = f.rooms.find(o => o.id === q.id).shape, l = link(q.id, f);
if (lies(q.id, f) === 'off') out.push(lead('apart', 'Trennen', 'apart', '', { stay: true }), lead('into', 'Näher', 'visit', '', { stay: true }));
out.push(lead('name', 'Name', 'name'));
if (G.area(own) != null) out.push(area(own));
if (l) out.push(lead('dicke', 'Dicke der Wand', 'thick', cmText(l.thick)));
if (canRemove('room')) out.push(lead('gone', 'Raum löschen', 'removeRoom', '', { bad: true, stay: true }));
}
return out.join('');
};
const area = q => `<div class="rs-line" id="rs-z-flaeche"><span>Fläche</span><small>${areaText(q)}</small></div>`;
let covering = 0;
function cover() {
const p = byId('room-page'), open = tab() === 'zeilen' && !pc() && p && p.checkVisibility(), r = open && p.getBoundingClientRect(), mh = open && parseFloat(document.documentElement.style.getPropertyValue('--mh'));
V('free', open ? { left: r.left, top: r.bottom - WandWandel.off(p) - (mh || r.height) } : null);
}
R.heads = () => !R.wide && !(R.sel && R.sel.wall && astray(R.sel.wall));
R.html = function (pane) {
const s = settle();
cancelAnimationFrame(covering); covering = requestAnimationFrame(cover);
if (pane === 'boden') { if (R.mode === 'eigen') queueMicrotask(mounted); return ['', tab() === 'boden' ? floorHtml() : '', R.mode === 'eigen' ? 'Eigene Farbe' : WandFloor.name(floor())]; }
if (pane === 'zeilen') {
const kind = R.sel ? (R.sel.room ? 'flatroom' : R.sel.wall ? (astray(R.sel.wall) ? 'lose' : 'wand') : 'ecke') : R.wide ? 'wohnung' : 'raum';
return [typeof _rpDuo === 'function' && !pc() && R.heads() ? _rpDuo('zeilen') : '', tab() === 'zeilen' ? `<div class="rs"><div class="rs-lines">${R.lines(kind)}</div></div>` : '', page(s).title === 'Wände' ? roomName() : page(s).title];
}
if (R.mode === null && WandRoomUI.page()) return null;
const p = page(s);
return ['', p.html + (p.lines && pc() ? `<div class="rs"><div class="rs-lines">${R.lines(p.lines)}</div></div>` : ''), p.title];
};
})();
