window.WandMounting = window.WandMounting || {};
WandMounting.TOL_CM = 0.05;
WandMounting.MAX_HOLES = 50;                       // a ledge may have as many screws (furniture.js)
WandMounting.MAX_HOOK_CM = 20;
WandMounting.FASTENERS = { nail: 'Nagel', screw: 'Schraube', hook: 'Bilderhaken' };
const _wmNum = (v, lo = -5000, hi = 10000) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const _wmNear = (a, b) => Math.abs(a - b) <= WandMounting.TOL_CM + 1e-9;
const _wmSame = (a, b) => a.length === b.length && a.every((p, i) => _wmNear(p.left, b[i].left) && _wmNear(p.floor, b[i].floor));
const _wmAt = v => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null);
const _wmObj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const _wmEmpty = () => ({ fastener: null, marks: {}, putOff: {}, hung: {}, answers: null });
function _wmFastener(v) {
if (!v || !Object.hasOwn(WandMounting.FASTENERS, v.kind)) return null;
if (v.kind !== 'hook') return { kind: v.kind, hookCm: 0 };
const hookCm = _wmNum(v.hookCm, 0, WandMounting.MAX_HOOK_CM);
return hookCm == null ? null : { kind: 'hook', hookCm };          // a hook of unknown length would move every hole: ask again
}
function _wmHoles(v) {
if (!Array.isArray(v) || !v.length || v.length > WandMounting.MAX_HOLES) return null;
const out = v.map(p => ({ left: _wmNum(p && p.left), floor: _wmNum(p && p.floor) }));
return out.some(p => p.left == null || p.floor == null) ? null : out;
}
function _wmCross(v) {
if (v === 'ok') return 'ok';
const right = _wmNum(_wmObj(v).right), ceiling = _wmNum(_wmObj(v).ceiling);
return right == null && ceiling == null ? null : { right, ceiling };
}
WandMounting.sanitize = function (v, d) {
if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
const zones = Array.isArray(d.wall && d.wall.zones) ? d.wall.zones : [], known = new Set();
for (const list of [d.frames, ...(Array.isArray(d.variants) ? d.variants : []).map(q => q && q.layout && q.layout.frames)]) for (const f of Array.isArray(list) ? list : []) if (f && f.id != null) known.add(String(f.id));
for (const z of zones) if (WandLedge.is(z)) known.add(z.id);
const each = (map, fn) => Object.fromEntries(Object.entries(_wmObj(map)).filter(([id, e]) => known.has(id) && e && typeof e === 'object').map(([id, e]) => [id, fn(e)]).filter(([, e]) => e));
const out = _wmEmpty();
out.fastener = _wmFastener(v.fastener);
out.marks = each(v.marks, e => { const holes = _wmHoles(e.holes); return holes && { at: _wmAt(e.at), holes, hookCm: _wmNum(e.hookCm, 0, WandMounting.MAX_HOOK_CM) || 0, crossChecked: _wmCross(e.crossChecked), checked: e.checked === true }; });
out.putOff = each(v.putOff, e => { const holes = _wmHoles(e.holes); return holes && { at: _wmAt(e.at), holes }; });
for (const id of Object.keys(out.putOff)) delete out.marks[id];
out.hung = each(v.hung, e => { const left = _wmNum(e.left), top = _wmNum(e.top), both = left != null && top != null, p = _wmObj(e.plan), from = { left: _wmNum(p.left), top: _wmNum(p.top) }, plan = !both && from.left != null && from.top != null;
return { at: _wmAt(e.at), left: both ? left : null, top: both ? top : null, ...(plan ? { plan: from, ...(e.elsewhere === true ? { elsewhere: true } : {}) } : {}) }; });
const a = v.answers, m = _wmObj(_wmObj(a).measured), left = _wmNum(m.left), right = _wmNum(m.right);
out.answers = a === 'none' || a === 'other' ? a : left != null && right != null && zones.some(z => z.id === a.zoneId) ? { zoneId: a.zoneId, measured: { left, right } } : null;
const width = _wmNum(v.width, 1, 5000);
if (width != null) { out.width = width; if (_wmAt(v.widthAt)) out.widthAt = v.widthAt; }
const nos = Object.entries(_wmObj(v.numbers)).filter(([id, n]) => known.has(id) && Number.isInteger(n) && n > 0 && n < 10000);
if (nos.length) out.numbers = Object.fromEntries(nos);
const last = Math.max(0, ...[v.lastNumber, ...Object.values(_wmObj(v.numbers))].filter(n => Number.isInteger(n) && n > 0 && n < 10000));      // also of pictures that are gone
if (last) out.lastNumber = last;
return _wmIsEmpty(out) ? null : out;
};
function _wmIsEmpty(m) { return !m.fastener && !m.answers && !m.numbers && !m.lastNumber && m.width == null && ![m.marks, m.putOff, m.hung].some(q => Object.keys(q).length); }
WandMounting.get = s => ({ ..._wmEmpty(), ...((s && s.wall && s.wall.mounting) || {}) });
WandMounting.hookCm = s => (window.WandRail && WandRail.isRail(s) ? 0 : (WandMounting.get(s).fastener || {}).hookCm || 0);
WandMounting.numbers = function (s = state) {
const frames = s.allFrames || s.frames, fixed = WandMounting.get(s).numbers || {};
let top = Math.max(WandMounting.get(s).lastNumber || 0, ...Object.values(fixed));
return new Map([...frames].sort((a, b) => (a.x - b.x) || (a.y - b.y)).map(f => [f.id, fixed[f.id] || ++top]).sort((a, b) => a[1] - b[1]));
};
WandMounting.fixNumbers = function (all) {
let any = false;
for (const d of [state, ...(all && Array.isArray(state.walls) ? state.walls : []).filter(w => w.id !== state.activeWallId).map(w => w.data)]) if (d && d.wall && Array.isArray(d.frames)) {
const was = WandMounting.get(d).numbers || {}, now = WandMounting.numbers({ wall: d.wall, frames: d.frames });
if ([...now.keys()].some(id => !was[id])) { d.wall.mounting = { ...WandMounting.get(d), numbers: { ...was, ...Object.fromEntries(now) }, lastNumber: Math.max(WandMounting.get(d).lastNumber || 0, ...Object.values(was), ...now.values()) }; any = true; }
}
if (any && window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
};
WandMounting.without = function (wall) { const { mounting, ...rest } = wall; return rest; };
WandMounting.clear = function (d) {
for (const w of [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(q => q && q.data && q.data.wall)]) if (w) {
const m = w.mounting || {}, width = WandMounting.otherWidth({ wall: w });
const kept = { ..._wmEmpty(), fastener: m.fastener || null, putOff: _wmObj(m.putOff), ...(width != null ? { width, ...(m.widthAt ? { widthAt: m.widthAt } : {}) } : {}) };
w.mounting = _wmIsEmpty(kept) ? null : kept;
delete w.widthAnswer;
}
};
function _wmChange(fn) {
const m = WandMounting.get(state), next = { ...m, marks: { ...m.marks }, putOff: { ...m.putOff }, hung: { ...m.hung } };
fn(next);
state.wall.mounting = _wmIsEmpty(next) ? null : next;
if (window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
return true;
}
const _wmNow = () => new Date().toISOString();
const _wmMeasure = m => m.widthAt || 'first';
WandMounting.otherWidth = function (s = state) {
const m = WandMounting.get(s), w = m.width, same = (a, b) => a != null && Math.abs(a - b) < 0.01;
return w == null || same(w, s.wall.width) || (s.wall.widthAnswer === _wmMeasure(m) && same(s.wall.widthConfirmed, s.wall.width)) ? null : w;
};
WandMounting.asMeasured = function (s) {
const other = w => (w ? WandMounting.otherWidth({ wall: w }) : null), root = window.WandRoom ? WandRoom.root(s) : s, walls = Array.isArray(root.walls) ? root.walls : [];
if (other(s.wall) == null && other(root.wall) == null && !walls.some(w => w && w.data && other(w.data.wall) != null)) return s;
const real = w => {
if (other(w) == null) return w;
const wide = { ...w, width: other(w) };
const zones = (Array.isArray(w.zones) ? w.zones : []).map(z => {
if (!z.from || _wmLedge(z)) return z;
const figures = WandZones.kept(z, w, WandMounting.fromLeft(z, { wall: w }) ? ['top'] : ['right', 'top']), there = { ...z };
if (!figures) return z;
WandZones.keep(there, figures, wide);
if (figures.top !== undefined && w.slope) {
const planned = { ...there, x: Math.max(0, Math.min(there.x, w.width - z.width)) };
WandZones.keep(planned, { top: figures.top }, w);
if (Math.abs(planned.y - there.y) > WandMounting.TOL_CM) there.orY = planned.y;
}
if (Math.abs(there.x - z.x) > 0.005 || Math.abs(there.y - z.y) > 0.005) there.moved = { x: z.x, y: z.y, to: wide.width };
return there;
});
return { ...wide, plannedWidth: w.width, ...(w.zones ? { zones } : {}) };
};
const copy = (q, base, more) => Object.assign(Object.create(base), q, { wall: real(q.wall), planned: q }, more);
const r = copy(root, Object.getPrototypeOf(root), { walls: walls.map(w => (w && w.data && other(w.data.wall) != null ? { ...w, data: { ...w.data, wall: real(w.data.wall) } } : w)) });
return s === root ? r : copy(s, r);
};
WandMounting.widthText = (measured, planned) => `Die Wand ist mit ${measured} gemessen, im Plan stehen ${planned}. Von rechts zählt die gemessene Breite.`;
WandMounting.widthSaid = () => (WandMounting.otherWidth(state) == null ? '' : WandMounting.widthText(WandUnits.formatLength(WandMounting.otherWidth(state)), WandUnits.formatLength(state.wall.width)));
WandMounting.setWidth = cm => _wmChange(m => {
let at = _wmNow();
if (m.widthAt && at <= m.widthAt) at = new Date(Date.parse(m.widthAt) + 1).toISOString();      // each its own name, also twice in a moment
m.width = cm; m.widthAt = at;
});
WandMounting.widthTold = function (cm) {
const m = WandMounting.get(state), name = _wmMeasure(m);
if (m.width == null || Math.abs(m.width - cm) < 0.01 || state.wall.widthAnswer === name) return false;
state.wall.widthAnswer = name;
return true;
};
WandMounting.fromLeft = function (z, s = state) {
const a = WandMounting.get(s).answers;
return !!a && a.zoneId === z.id && Math.abs(a.measured.left - z.x) <= 0.7 && Math.abs(a.measured.right - z.x - z.width) <= 0.7;      // as near as a typed figure counts as the same (WandGuide.tol)
};
const _wmLedge = item => !!(window.WandLedge && WandLedge.is(item));
function _wmPlanned(item, s) {
const ledge = _wmLedge(item), fastener = WandMounting.get(s).fastener;
if (!ledge && !fastener) return null;                             // the hook's length is part of the place
const h = ledge ? WandHoles.ofLedge(item, s) : WandHoles.of(item, s, fastener.hookCm);
return h.holes.length ? h.holes : null;
}
WandMounting.planned = function (item, s = state) {
const h = _wmPlanned(item, s);
return h && h.map(q => ({ left: q.left, floor: q.floor }));
};
const _wmPlace = (item, s) => ({ left: item.x, top: s.wall.height - item.y });
const _wmThere = (at, item, s) => { const p = _wmPlace(item, s); return _wmNear(at.left, p.left) && _wmNear(at.top, p.top); };
WandMounting.status = function (item, s = state) {
const m = WandMounting.get(s), hung = m.hung[item.id], put = m.putOff[item.id], mark = m.marks[item.id];
if (hung) { const at = hung.left != null ? hung : hung.elsewhere ? null : hung.plan; return { state: 'hung', changed: at && !_wmThere(at, item, s) ? 'plan' : false }; }
if (!put && !mark) return { state: 'open', changed: false };
if (!window.WandHoles) return { state: put ? 'putOff' : mark.checked ? 'checked' : 'marked', changed: false };
const now = _wmPlanned(item, s);
if (put) return now && !_wmSame(now, put.holes) ? { state: 'open', changed: false } : { state: 'putOff', changed: false };      // its hole moved: it can be marked again
if (now && WandHoles.noWall(now.flatMap(q => q.findings))) return { state: 'open', changed: 'plan' };
if (now && _wmSame(now, mark.holes)) return { state: mark.checked ? 'checked' : 'marked', changed: false };
const hook = _wmLedge(item) || !m.fastener ? 0 : m.fastener.hookCm - mark.hookCm;
return { state: 'open', changed: hook && now && _wmSame(now, mark.holes.map(p => ({ left: p.left, floor: p.floor + hook }))) ? 'fastener' : 'plan' };
};
const _wmItems = s => [...(window.WandLedge ? WandLedge.list(s) : []), ...s.frames];
const _wmOldest = list => list.map((e, i) => [e, i]).sort(([a, i], [b, j]) => String(a.at || '').localeCompare(String(b.at || '')) || i - j).map(([e]) => e)[0] || null;
WandMounting.reference = function (s = state) {
const m = WandMounting.get(s), has = map => _wmItems(s).filter(i => map[i.id]).sort((a, b) => Object.keys(map).indexOf(a.id) - Object.keys(map).indexOf(b.id));
const hung = _wmOldest(has(m.hung).filter(i => m.hung[i.id].left != null && !WandMounting.status(i, s).changed).map(i => ({ id: i.id, at: m.hung[i.id].at })));
if (hung) return { id: hung.id, kind: 'hung' };
const cross = _wmOldest(has(m.marks).filter(i => ['marked', 'checked'].includes(WandMounting.status(i, s).state)).map(i => ({ id: i.id, at: m.marks[i.id].at })));
return cross && { id: cross.id, kind: 'cross' };
};
WandMounting.setFastener = function (kind, hookCm) {
const f = _wmFastener({ kind, hookCm });
return !!f && _wmChange(m => {
const up = m.fastener ? f.hookCm - m.fastener.hookCm : 0, things = new Set(((state.wall && state.wall.zones) || []).map(z => z.id));
if (up) for (const [id, e] of Object.entries(m.putOff)) if (!things.has(id)) m.putOff[id] = { ...e, holes: e.holes.map(p => ({ left: p.left, floor: p.floor + up })) };
m.fastener = f;
});
};
WandMounting.answer = a => _wmChange(m => { m.answers = a; });
WandMounting.mark = function (item) {
const holes = WandMounting.planned(item);
if (!holes || holes.length > WandMounting.MAX_HOLES) return false;
return _wmChange(m => {
delete m.marks[item.id]; delete m.putOff[item.id];               // a new cross is the youngest
m.marks[item.id] = { at: _wmNow(), holes, hookCm: _wmLedge(item) ? 0 : m.fastener.hookCm, crossChecked: null, checked: false };
});
};
WandMounting.unmark = id => !!WandMounting.get(state).marks[id] && _wmChange(m => { delete m.marks[id]; });
WandMounting.crossCheck = (id, result) => !!WandMounting.get(state).marks[id] && _wmChange(m => { m.marks[id] = { ...m.marks[id], crossChecked: _wmCross(result) }; });
WandMounting.check = (ids, on = true) => _wmChange(m => { for (const id of ids) if (m.marks[id]) m.marks[id] = { ...m.marks[id], checked: on }; });
WandMounting.moved = id => !!WandMounting.get(state).marks[id] && _wmChange(m => {
for (const k of Object.keys(m.marks)) m.marks[k] = { ...m.marks[k], checked: false, ...(k === id ? { crossChecked: null } : {}) };
});
WandMounting.putOff = function (item) {
const holes = WandMounting.planned(item);
return !!holes && _wmChange(m => { delete m.marks[item.id]; m.putOff[item.id] = { at: _wmNow(), holes }; });
};
WandMounting.takeBack = id => !!WandMounting.get(state).putOff[id] && _wmChange(m => { delete m.putOff[id]; });
WandMounting.hang = (item, asPlanned) => _wmChange(m => {
delete m.hung[item.id]; delete m.putOff[item.id];
m.hung[item.id] = { at: _wmNow(), ...(asPlanned === 'edge' || !asPlanned ? { left: null, top: null, plan: _wmPlace(item, state), ...(asPlanned ? {} : { elsewhere: true }) } : _wmPlace(item, state)) };
});
WandMounting.unhang = id => !!WandMounting.get(state).hung[id] && _wmChange(m => { delete m.hung[id]; });
WandMounting.OFF_WALL = -5000;
WandMounting.across = function (id) {
const h = WandMounting.get(state).hung[id], off = WandMounting.OFF_WALL;
if (!h) return () => {};
if (h.plan && h.plan.left === off) _wmChange(m => { delete m.hung[id]; });
return to => { if (!WandMounting.get(state).hung[to]) _wmChange(m => { m.hung[to] = { at: h.at, left: null, top: null, plan: { left: off, top: off } }; }); };
};
WandMounting.hangsElsewhere = id => !!WandMounting.get(state).hung[id] && _wmChange(m => { const { at, left, top, plan = left == null ? null : { left, top } } = m.hung[id]; m.hung[id] = { at, left: null, top: null, ...(plan ? { plan, elsewhere: true } : {}) }; });
WandMounting.placeUnknown = function ({ id }, s = state) {      // by its id: who asks may have it in millimetres, or only its name in the guide
const h = WandMounting.get(s).hung[id], item = h && h.elsewhere && _wmItems(s).find(i => i.id === id);
return !h || h.left != null || (h.plan && !h.elsewhere) ? false : item && _wmThere(h.plan, item, s) ? true : 'maybe';
};
WandMounting.KEY = 'wandkomposition.leveling';
WandMounting.leveling = function () { try { const v = localStorage.getItem(WandMounting.KEY); return v === 'level' || v === 'laser' ? v : null; } catch { return null; } };
WandMounting.setLeveling = function (v) { try { localStorage.setItem(WandMounting.KEY, v); } catch { /* private mode: asked again next time */ } };
