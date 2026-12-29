window.WandCrop = window.WandCrop || {};
WandCrop.MOST = 4;
WandCrop.clean = function (c) {
if (!c || typeof c !== 'object') return null;
const [x, y, zoom, ratio] = ['x', 'y', 'zoom', 'ratio'].map(k => (typeof c[k] === 'number' ? c[k] : NaN));
if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1 && zoom >= 1 && zoom <= WandCrop.MOST && ratio > 0.01 && ratio < 100)) return null;
return { x, y, zoom, ratio };
};
WandCrop.seen = function (c, w, h) {
const a = w / h, sw = Math.min(1, a / c.ratio) / c.zoom, sh = Math.min(1, c.ratio / a) / c.zoom;
return { x: Math.max(0, Math.min(1 - sw, c.x - sw / 2)), y: Math.max(0, Math.min(1 - sh, c.y - sh / 2)), width: sw, height: sh };
};
WandCrop.box = function (c, x, y, w, h) {
const s = WandCrop.seen(c, w, h), iw = w / s.width, ih = h / s.height;
return { x: x - s.x * iw, y: y - s.y * ih, width: iw, height: ih };
};
WandCrop.svg = function (f, url, x, y, w, h, { clip = '', id = '' } = {}) {
const c = WandCrop.clean(f.crop), b = c ? WandCrop.box(c, x, y, w, h) : { x, y, width: w, height: h }, cut = clip || (c ? id : '');
return `${c && !clip ? `<clipPath id="${escHtml(id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` : ''}<image href="${url}" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" preserveAspectRatio="xMidYMid slice"${cut ? ` clip-path="url(#${escHtml(cut)})"` : ''}/>`;
};
