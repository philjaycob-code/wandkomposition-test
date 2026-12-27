window.WandDatums = window.WandDatums || {};
WandDatums.MAX = 4;
WandDatums.KINDS = {
laser:      { label: 'Laserlinie',            orientation: 'horizontal', color: '#d6336c' },
furniture:  { label: 'Möbeloberkante',        orientation: 'horizontal', color: '#8d6e63' },
horizontal: { label: 'Bezugslinie waagrecht', orientation: 'horizontal', color: '#0b7285' },
vertical:   { label: 'Bezugslinie senkrecht', orientation: 'vertical',   color: '#0b7285' },
};
WandDatums.KIND_IDS = Object.keys(WandDatums.KINDS);
WandDatums.list = function (s) {
s = s || window.state;
return (s && s.wall && Array.isArray(s.wall.datums)) ? s.wall.datums : [];
};
WandDatums.kindOf = function (d) {
return WandDatums.KINDS[d && d.kind] || WandDatums.KINDS.horizontal;
};
function _wdId(existing) {
const used = new Set(existing.map(d => d.id));
let n = existing.length + 1;
while (used.has('d' + n)) n++;
return 'd' + n;
}
WandDatums.create = function (kind, s) {
s = s || window.state;
const k = WandDatums.KINDS[kind] ? kind : 'horizontal';
const def = WandDatums.KINDS[k];
const wall = s.wall;
let pos;
if (def.orientation === 'vertical') pos = wall.width / 2;
else if (k === 'furniture') {
const zone = (Array.isArray(wall.zones) ? wall.zones : []).find(z => z && z.kind === 'furniture');
pos = zone ? zone.y : wall.height - 80;
} else pos = wall.height - 100;
const max = def.orientation === 'vertical' ? wall.width : wall.height;
return { id: _wdId(WandDatums.list(s)), kind: k, label: def.label, orientation: def.orientation,
positionCm: Math.min(Math.max(0, Math.round(pos * 10) / 10), max) };
};
WandDatums.sanitize = function (datums, wall) {
const out = [];
const seen = new Set();
for (const d of Array.isArray(datums) ? datums : []) {
if (!d || typeof d !== 'object' || out.length >= WandDatums.MAX) continue;
const kind = WandDatums.KINDS[d.kind] ? d.kind : (d.orientation === 'vertical' ? 'vertical' : 'horizontal');
const orientation = WandDatums.KINDS[kind].orientation;
const max = orientation === 'vertical' ? wall.width : wall.height;
const pos = Number(d.positionCm);
if (!Number.isFinite(pos) || pos < 0 || pos > max) continue;
let id = (typeof d.id === 'string' && d.id) ? d.id : _wdId(out);
if (seen.has(id)) id = _wdId(out);
seen.add(id);
const label = (typeof d.label === 'string' && d.label.trim()) ? d.label.trim().slice(0, 40) : WandDatums.KINDS[kind].label;
out.push({ id, kind, label, orientation, positionCm: pos });
}
return out;
};
WandDatums.measure = function (orientation, position, x, y) {
return orientation === 'vertical' ? x - position : position - y;
};
WandDatums.columnLabel = function (d, unit) {
return `${d.orientation === 'vertical' ? 'rechts von' : 'über'} ${d.label}${unit ? ` (${unit})` : ''}`;
};
WandDatums.formatSigned = function (text) {
const n = Number(String(text).replace(',', '.'));
if (!Number.isFinite(n) || n === 0) return String(text).replace(/^-/, '');
return n > 0 ? `+${text}` : String(text).replace(/^-/, '−');
};
