(function () {
if (!window.WandFloor) return;
const F = WandFloor, SIZE = 2048, LONG = 320, WIDE = 160;
F.LOOK = {
dielen:    { rough: 0.55, env: 0.8, bump: 0.12 },
fischgrat: { rough: 0.5,  env: 0.8, bump: 0.12 },
fliesen:   { rough: 0.32, env: 1,   bump: 0.25 },
teppich:   { rough: 1,    env: 0,   bump: 0.9 },
beton:     { rough: 0.62, env: 0.7, bump: 0.05 },
};
F.needsOak = floor => !floor || floor.kind === 'dielen' || floor.kind === 'fischgrat';
const _rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const _luck = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const WHOLE = { w: SIZE, h: SIZE, kx: SIZE / WIDE, ky: SIZE / LONG, x: 0, y: 0 };
const _canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function _cloud(nx, ny, r, v) {
const a = Float32Array.from({ length: nx * ny }, r), ease = t => t * t * (3 - 2 * t), out = new Float32Array(v.w);
const i0 = new Uint16Array(v.w), i1 = new Uint16Array(v.w), p = new Float32Array(v.w);
for (let x = 0; x < v.w; x++) { const u = (v.x + x / v.kx) / WIDE * nx, i = Math.floor(u); i0[x] = i % nx; i1[x] = (i + 1) % nx; p[x] = ease(u - i); }
return py => {
const u = (v.y + py / v.ky) / LONG * ny, j = Math.floor(u), q = ease(u - j), t = (j % ny) * nx, b = ((j + 1) % ny) * nx;
for (let x = 0; x < v.w; x++) out[x] = (a[t + i0[x]] * (1 - p[x]) + a[t + i1[x]] * p[x]) * (1 - q) + (a[b + i0[x]] * (1 - p[x]) + a[b + i1[x]] * p[x]) * q;
return out;
};
}
function _toned(color, v, shade) {
const c = _canvas(v.w, v.h), g = c.getContext('2d', { willReadFrequently: true }), d = g.createImageData(v.w, v.h), a = d.data, [r, gr, b] = _rgb(color);      // a clamped array: what is over 255 stays 255
for (let y = 0, i = 0; y < v.h; y++) { const at = shade(y); for (let x = 0; x < v.w; x++, i += 4) { const k = at(x); a[i] = r * k; a[i + 1] = gr * k; a[i + 2] = b * k; a[i + 3] = 255; } }
g.putImageData(d, 0, 0);
return c;
}
function _stained(c, color) {
const g = c.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height), a = d.data, [r, gr, b] = _rgb(color);
for (let i = 0; i < a.length; i += 4) {
const l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 178 * 0.65;
a[i] = r * (l + a[i] / 201 * 0.35); a[i + 1] = gr * (l + a[i + 1] / 173 * 0.35); a[i + 2] = b * (l + a[i + 2] / 138 * 0.35);
}
g.putImageData(d, 0, 0);
return c;
}
const PIECES = [[52, 220], [77, 209], [160, 318], [112, 275], [107, 266], [20, 163], [86, 248], [11, 157]];
const MAKE = {
dielen(color, v, oak) {
const c = _canvas(v.w, v.h), k = oak.naturalWidth / WIDE, l = oak.naturalHeight / LONG;
c.getContext('2d', { willReadFrequently: true }).drawImage(oak, v.x * k, v.y * l, v.w / v.kx * k, v.h / v.ky * l, 0, 0, v.w, v.h);
return F.isOak({ kind: 'dielen', color }) ? c : _stained(c, color);
},
fischgrat(color, v, oak) {                                                    // staves cut from the photo, five wide and one long, square to each other
const c = _canvas(v.w, v.h), g = c.getContext('2d', { willReadFrequently: true }), r = _luck(7), n = 5, w = 16 / Math.SQRT2, L = w * n, q = Math.SQRT1_2;
const kw = oak.naturalWidth / WIDE, kl = oak.naturalHeight / LONG, gap = 0.09, x1 = v.x + v.w / v.kx, y1 = v.y + v.h / v.ky, turn = (a, by) => ((a % by) + by) % by;
g.fillStyle = '#4b3b2a'; g.fillRect(0, 0, v.w, v.h);
const known = new Map();                                                    // a stave cut by the edge of the repeat is the same one on the other side: named by where it lies
for (let k = -60; k < 60; k++) for (let m = -8; m < 8; m++) for (const up of [0, 1]) {
const x = up ? k + n + 2 * n * m : k + 2 * n * m, y = up ? k - n + 1 : k, id = `${up}:${Math.round(turn((x + y) * q * w, WIDE) * 10) % 1600}:${Math.round(turn((x - y) * q * w, LONG) * 10) % 3200}`;
if (!known.has(id)) { const b = Math.floor(r() * 8), [a, e] = PIECES[b]; known.set(id, [b * 20 + 0.6 + r() * (18.8 - w), a + 2 + r() * (e - a - 4 - L), r() > 0.5]); }
const [sx, sy, round] = known.get(id), cx = x * w + (up ? w : L) / 2, cy = y * w + (up ? L : w) / 2, U = (cx + cy) * q, V = (cx - cy) * q;
if (U < v.x - 45 || U > x1 + 45 || V < v.y - 45 || V > y1 + 45) continue;
g.setTransform(v.kx * q, v.ky * q, v.kx * q, -v.ky * q, -v.x * v.kx, -v.y * v.ky);
g.translate(cx, cy); if (!up) g.rotate(Math.PI / 2); if (round) g.rotate(Math.PI);
g.drawImage(oak, sx * kw, sy * kl, w * kw, L * kl, -w / 2 + gap, -L / 2 + gap, w - 2 * gap, L - 2 * gap);
}
return _stained(c, color);
},
fliesen(color, v) {                                                           // 80 × 80 cm, a joint of 0.4
const r = _luck(3), big = _cloud(12, 24, r, v), fine = _cloud(60, 120, r, v), T = 80, half = 0.2, each = Array.from({ length: 8 }, () => 1 + (r() - 0.5) * 0.035), joint = _rgb(color)[0] < 120 ? 0.62 : 0.74;
const near = a => { const d = a % T; return Math.min(d, T - d) < half; }, across = Array.from({ length: v.w }, (_, x) => v.x + x / v.kx), cut = across.map(near), col = across.map(u => (Math.floor(u / T) % 2) * 4);
return _toned(color, v, py => { const b = big(py), f = fine(py), l = v.y + py / v.ky, row = Math.floor(l / T) % 4, all = near(l); return x => (all || cut[x] ? joint : each[col[x] + row] * (0.96 + b[x] * 0.05 + f[x] * 0.03)); });
},
teppich(color, v) {
const r = _luck(5), loops = _cloud(256, 512, r, v), big = _cloud(16, 32, r, v);
return _toned(color, v, py => { const l = loops(py), b = big(py); return x => 0.93 + l[x] * 0.07 + r() * 0.05 + b[x] * 0.03; });
},
beton(color, v) {
const r = _luck(11), [a, b, c] = [[3, 6], [8, 16], [23, 46]].map(([p, q]) => _cloud(p, q, r, v));
return _toned(color, v, py => { const p = a(py), q = b(py), s = c(py); return x => 0.93 + p[x] * 0.045 + q[x] * 0.04 + s[x] * 0.035 + (r() - 0.5) * 0.015; });
},
};
F.picture = (floor, oak) => MAKE[floor.kind](floor.color, WHOLE, oak);
const PX = 120, SHOW = { dielen: [80, 60, 60], fischgrat: [64, 0, 74], fliesen: [55, 55, 50], teppich: [20, 20, 40], beton: [0, 40, 110] };      // from where on, and how many cm of it: enough to see what it is
const done = new Map();
let oak = null;
F.onOak = null;
F.small = function (floor) {
if (F.needsOak(floor) && !(oak && oak.naturalWidth)) {
if (!oak) { oak = new Image(); oak.onload = () => { if (F.onOak) F.onOak(); }; oak.src = 'textures/oak.jpg'; }
return '';
}
const key = floor.kind + floor.color;
if (!done.has(key)) {
if (done.size > 40) done.clear();                                           // many colours of one's own
const [x, y, cm] = SHOW[floor.kind], k = PX / cm, c = _canvas(PX, PX), g = c.getContext('2d');
g.translate(0, PX); g.rotate(-Math.PI / 2);                                  // along the wall is across on the button
g.drawImage(MAKE[floor.kind](floor.color, { w: PX, h: PX, kx: k, ky: k, x, y }, oak), 0, 0);
done.set(key, c.toDataURL('image/jpeg', 0.86));
}
return done.get(key);
};
})();
