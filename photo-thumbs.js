window.WandThumbs = window.WandThumbs || {};
(function () {
const T = window.WandThumbs, KEY = 'thumbnailDataUrl';
function _photos(assets) {
const byId = new Map(), byImage = new Map();
for (const a of Array.isArray(assets) ? assets : []) {
if (!a || typeof a !== 'object') continue;
if (a.id && !byId.has(a.id)) byId.set(a.id, a);
if (a.imageId && !byImage.has(a.imageId)) byImage.set(a.imageId, a);
}
return f => (f.imageAssetId && byId.get(f.imageAssetId)) || (f.imageId && byImage.get(f.imageId)) || null;
}
const _own = a => (a && typeof a[KEY] === 'string' && a[KEY] ? a[KEY] : null);
T.slim = function (d) {
if (!d) return d;
const photo = _photos(d.imageAssets);
const frame = f => {
if (!f || typeof f !== 'object' || !(KEY in f)) return f;
const at = _own(photo(f));
if (!at || (f[KEY] && f[KEY] !== at)) return f;
const { [KEY]: _, ...rest } = f;
return rest;
};
const frames = o => (o && Array.isArray(o.frames) ? { ...o, frames: o.frames.map(frame) } : o);
const whole = o => {
const out = frames(o);
return out && Array.isArray(out.variants) ? { ...out, variants: out.variants.map(v => (v && v.layout ? { ...v, layout: frames(v.layout) } : v)) } : out;
};
const out = whole(d);
return Array.isArray(out.walls) ? { ...out, walls: out.walls.map(w => (w && w.data ? { ...w, data: whole(w.data) } : w)) } : out;
};
T.join = function (d) {
if (!d) return d;
const photo = _photos(d.imageAssets);
const frames = o => { for (const f of (o && Array.isArray(o.frames) ? o.frames : [])) if (f && typeof f === 'object' && !_own(f)) f[KEY] = _own(photo(f)); };
const whole = o => { frames(o); for (const v of (o && Array.isArray(o.variants) ? o.variants : [])) if (v) frames(v.layout); };
whole(d);
for (const w of Array.isArray(d.walls) ? d.walls : []) if (w) whole(w.data);
return d;
};
const numbers = new Map(), texts = new Map();              // text → number, number → text
let last = 0;
T.note = function (o) {
const text = _own(o);
if (!text) return o;
let n = numbers.get(text);
if (!n) { n = ++last; numbers.set(text, n); texts.set(n, text); }
return { ...o, [KEY]: n };
};
T.back = function (list) {
for (const o of Array.isArray(list) ? list : []) if (o && typeof o[KEY] === 'number') o[KEY] = texts.get(o[KEY]) || null;
return list;
};
T.forget = function () { numbers.clear(); texts.clear(); };
})();
