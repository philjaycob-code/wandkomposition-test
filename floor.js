(function (root) {
const WandFloor = root.WandFloor = root.WandFloor || {};
const T = (key, name, color) => ({ key, name, color });
WandFloor.KINDS = [
{ key: 'dielen',    name: 'Dielen',    cm: 120, tones: [T('hell', 'Eiche hell', '#c9ad86'), T('honig', 'Honig', '#b39270'), T('dunkel', 'Nussbaum', '#735a48'), T('grau', 'Grau', '#a39b90')] },
{ key: 'fischgrat', name: 'Fischgrat', cm: 120, tones: [T('hell', 'Eiche hell', '#c9ad86'), T('honig', 'Honig', '#b39270'), T('dunkel', 'Nussbaum', '#735a48'), T('grau', 'Grau', '#a39b90')] },
{ key: 'fliesen',   name: 'Fliesen',   cm: 160, tones: [T('weiss', 'Weiss', '#e6e3db'), T('sand', 'Sand', '#cdc1ab'), T('grau', 'Grau', '#9b9d99'), T('dunkel', 'Anthrazit', '#4c5150')] },
{ key: 'teppich',   name: 'Teppich',   cm: 48,  tones: [T('hell', 'Wolle', '#ddd3c2'), T('taupe', 'Taupe', '#a59b8a'), T('gruen', 'Salbei', '#959b8c'), T('blau', 'Blau', '#646d7c')] },
{ key: 'beton',     name: 'Beton',     cm: 160, tones: [T('hell', 'Hell', '#c8c6c1'), T('mittel', 'Mittel', '#a5a39d'), T('warm', 'Warm', '#b3a898'), T('dunkel', 'Dunkel', '#6f6d69')] },
];
WandFloor.kind = key => WandFloor.KINDS.find(k => k.key === key) || null;
const _hex = v => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(typeof v === 'string' ? v.trim() : ''); return m ? `#${(m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]).toLowerCase()}` : null; };
WandFloor.clean = function (v) {
const k = v && typeof v === 'object' && WandFloor.kind(v.kind);
return k ? { kind: k.key, color: _hex(v.color) || k.tones[0].color } : null;
};
WandFloor.make = (key, color) => WandFloor.clean({ kind: key, color });
WandFloor.tone = function (floor) { const f = WandFloor.clean(floor); return f ? WandFloor.kind(f.kind).tones.find(t => t.color === f.color) || null : null; };
WandFloor.of = function (s) {
const w = s && (s.walls || []).find(q => q.id === s.activeWallId), r = w && (s.rooms || []).find(q => q.id === w.roomId);
return r ? WandFloor.clean(r.floor) : null;
};
WandFloor.isOak = floor => { const f = WandFloor.clean(floor); return !f || (f.kind === 'dielen' && f.color === WandFloor.kind('dielen').tones[0].color); };
WandFloor.name = floor => { const f = WandFloor.clean(floor); return f ? WandFloor.kind(f.kind).name : ''; };
function _shade(hex, by) {
const to = by > 0 ? 255 : 0, a = Math.abs(by);
return `#${[1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (to - v) * a).toString(16).padStart(2, '0'); }).join('')}`;
}
const _luck = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const _n = v => String(Math.round(v * 100) / 100);
const _r = (x, y, w, h, fill, more = '') => `<rect x="${_n(x)}" y="${_n(y)}" width="${_n(w)}" height="${_n(h)}" fill="${fill}"${more}/>`;
const DRAW = {
dielen(c) {                                                                   // boards 20 wide and 320 long, every row begins elsewhere
const joint = _shade(c, -0.22), W = 320, B = 20, rows = 8;
let out = _r(0, 0, W, B * rows, joint);
for (let i = 0; i < rows; i++) {
const at = Math.round(_luck(i, 3) * 15) * 20 + 10;
for (const [x, w] of [[0, at], [at, W - at]]) out += _r(x + (x ? 0.5 : 0), i * B + 0.4, w - (x ? 0.5 : 0), B - 0.8, _shade(c, (_luck(i, 2) - 0.5) * 0.12));      // both ends are the same board, cut by the edge of the repeat
}
return { w: W, h: B * rows, svg: out, turn: 0 };
},
fischgrat(c) {                                                                // staves 11.3 × 56.6, square to each other: ten of them on 160 cm
const w = 16 / Math.SQRT2, n = 5, L = w * n, S = 2 * L, joint = _shade(c, -0.24);
let out = _r(0, 0, S, S, joint);
const put = (x, y, W, H, k) => { const fill = _shade(c, (_luck(k, 7) - 0.5) * 0.14); for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx < S && x + dx + W > 0 && y + dy < S && y + dy + H > 0) out += _r(x + dx + 0.3, y + dy + 0.3, W - 0.6, H - 0.6, fill); };
for (let k = 0; k < 2 * n; k++) { put(k * w, k * w, L, w, k); put(k * w + L, (k + 1 - n) * w, w, L, k + 40); }
return { w: S, h: S, svg: out, turn: 45 };
},
fliesen(c) {                                                                  // 80 × 80 with a joint of 0.4
let out = _r(0, 0, 160, 160, _shade(c, parseInt(c.slice(1, 3), 16) < 120 ? -0.38 : -0.26));
for (let i = 0; i < 4; i++) out += _r((i % 2) * 80 + 0.2, (i >> 1) * 80 + 0.2, 79.6, 79.6, _shade(c, (_luck(i, 5) - 0.5) * 0.05));
return { w: 160, h: 160, svg: out, turn: 0 };
},
teppich(c) {                                                                  // short loops, lighter and darker
const S = 24;
let out = _r(0, 0, S, S, c);
for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) out += _r(j * 3 + (i % 2) * 1.5 * (j < 7 ? 1 : 0) + 0.4, i * 3 + 0.7, 1.5, 1.5, _shade(c, (_luck(i, j) - 0.5) * 0.22), ' rx="0.7"');
return { w: S, h: S, svg: out, turn: 0 };
},
beton(c) {                                                                    // large soft clouds that go on over the edge of the repeat
const S = 160;
let out = _r(0, 0, S, S, c);
for (let i = 0; i < 9; i++) {
const x = _luck(i, 1) * S, y = _luck(i, 2) * S, rx = 30 + _luck(i, 3) * 40, ry = 24 + _luck(i, 4) * 30, fill = i % 2 ? '#fff' : '#000';
for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx + rx > 0 && x + dx - rx < S && y + dy + ry > 0 && y + dy - ry < S) for (const k of [1, 0.84, 0.68, 0.52, 0.36]) out += `<ellipse cx="${_n(x + dx)}" cy="${_n(y + dy)}" rx="${_n(rx * k)}" ry="${_n(ry * k)}" fill="${fill}" opacity="0.009"/>`;
}
return { w: S, h: S, svg: out, turn: 0 };
},
};
const _id = v => String(v || 'floor').replace(/[^\w-]/g, '-');
WandFloor.pattern = function (floor, id, at = {}) {
const f = WandFloor.clean(floor);
if (!f) return '';
const p = DRAW[f.kind](f.color), { k = 1, x = 0, y = 0, turn = 0 } = at;
return `<pattern id="${_id(id)}" patternUnits="userSpaceOnUse" width="${p.w}" height="${p.h}" patternTransform="translate(${_n(x)} ${_n(y)}) rotate(${_n(turn + p.turn)}) scale(${Math.round(k * 1e5) / 1e5})">${p.svg}</pattern>`;
};
WandFloor.swatch = function (floor, px = 48, id = 'floor-swatch') {
const f = WandFloor.clean(floor);
if (!f) return '';
const cm = WandFloor.kind(f.kind).cm;
return `<svg width="${px}" height="${px}" viewBox="0 0 ${cm} ${cm}" aria-hidden="true"><defs>${WandFloor.pattern(f, id)}</defs><rect width="${cm}" height="${cm}" fill="url(#${_id(id)})"/></svg>`;
};
if (typeof module !== 'undefined' && module.exports) module.exports = WandFloor;
})(typeof window !== 'undefined' ? window : globalThis);
