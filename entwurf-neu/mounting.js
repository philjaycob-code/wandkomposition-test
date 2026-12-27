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
out.hung = each(v.hung, e => { const left = _wmNum(e.left), top = _wmNum(e.top), both = left != null && top != null; return { at: _wmAt(e.at), left: both ? left : null, top: both ? top : null }; });
const a = v.answers, m = _wmObj(_wmObj(a).measured), left = _wmNum(m.left), right = _wmNum(m.right);
out.answers = a === 'none' || a === 'other' ? a : left != null && right != null && zones.some(z => z.id === a.zoneId) ? { zoneId: a.zoneId, measured: { left, right } } : null;
const width = _wmNum(v.width, 1, 5000);
if (width != null) out.width = width;
return _wmIsEmpty(out) ? null : out;
};
function _wmIsEmpty(m) { return !m.fastener && !m.answers && m.width == null && ![m.marks, m.putOff, m.hung].some(q => Object.keys(q).length); }
WandMounting.get = s => ({ ..._wmEmpty(), ...((s && s.wall && s.wall.mounting) || {}) });
WandMounting.hookCm = s => (window.WandRail && WandRail.isRail(s) ? 0 : (WandMounting.get(s).fastener || {}).hookCm || 0);
WandMounting.without = function (wall) { const { mounting, ...rest } = wall; return rest; };
WandMounting.clear = function (d) {
for (const w of [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(q => q && q.data && q.data.wall)]) if (w) {
const m = w.mounting || {}, put = Object.keys(_wmObj(m.putOff)).length > 0;
w.mounting = put || m.width != null ? { ..._wmEmpty(), ...(put ? { fastener: m.fastener || null, putOff: m.putOff } : {}), ...(m.width != null ? { width: m.width } : {}) } : null;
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
WandMounting.otherWidth = function (s = state) { const w = WandMounting.get(s).width; return w != null && Math.abs(w - s.wall.width) >= 0.01 ? w : null; };
WandMounting.setWidth = cm => (cm != null || WandMounting.get(state).width != null) && _wmChange(m => { if (cm == null) delete m.width; else m.width = cm; });
const _wmLedge = item => !!(window.WandLedge && WandLedge.is(item));
function _wmPlanned(item, s) {
const ledge = _wmLedge(item), fastener = WandMounting.get(s).fastener, width = WandMounting.otherWidth(s) ?? s.wall.width;
if (!ledge && !fastener) return null;                             // the hook's length is part of the place
const h = ledge ? WandHoles.ofLedge(item, s, width) : WandHoles.of(item, s, fastener.hookCm, width);
return h.holes.length ? h.holes : null;
}
WandMounting.planned = function (item, s = state) {
const h = _wmPlanned(item, s);
return h && h.map(q => ({ left: q.left, floor: q.floor }));
};
const _wmPlace = (item, s) => ({ left: item.x, top: s.wall.height - item.y });
WandMounting.status = function (item, s = state) {
const m = WandMounting.get(s), hung = m.hung[item.id], put = m.putOff[item.id], mark = m.marks[item.id];
if (hung) { const p = _wmPlace(item, s); return { state: 'hung', changed: hung.left != null && !(_wmNear(hung.left, p.left) && _wmNear(hung.top, p.top)) ? 'plan' : false }; }
if (!put && !mark) return { state: 'open', changed: false };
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
m.hung[item.id] = { at: _wmNow(), ...(asPlanned ? _wmPlace(item, state) : { left: null, top: null }) };
});
WandMounting.unhang = id => !!WandMounting.get(state).hung[id] && _wmChange(m => { delete m.hung[id]; });
WandMounting.hangsElsewhere = id => !!WandMounting.get(state).hung[id] && _wmChange(m => { m.hung[id] = { ...m.hung[id], left: null, top: null }; });
WandMounting.KEY = 'wandkomposition.leveling';
WandMounting.leveling = function () { try { const v = localStorage.getItem(WandMounting.KEY); return v === 'level' || v === 'laser' ? v : null; } catch { return null; } };
WandMounting.setLeveling = function (v) { try { localStorage.setItem(WandMounting.KEY, v); } catch { /* private mode: asked again next time */ } };
