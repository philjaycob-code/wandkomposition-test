// ============================================================
// WANDKOMPOSITION — The part of a photo that is seen in its frame (job 107)
// ============================================================
// Loaded by every app: whoever draws a photo in its frame asks here, so the wall, the ideas, the room, the 3D view, "Hängen"
// and the PDF show the same part. The page to set it is home-crop.js (Zuhause and Gratis).
//   frame.crop   { x, y, zoom, ratio }; absent = the middle, filling the frame, as every photo before (schema 27)
//                x, y: the middle of what is seen, as a share of the photo (0 to 1, from the left and from the top);
//                zoom: 1 to 4, 1 = as large as it must be to fill the frame; ratio: width / height of the photo itself.
//                The middle is saved, not an edge: another frame, or the same one turned, keeps what the photo is about.
// It is only about the look: no size, no place and no hole knows of it.
// ============================================================

window.WandCrop = window.WandCrop || {};

WandCrop.MOST = 4;

/** What was read from a file, in order, or null: then the photo is shown as before. */
WandCrop.clean = function (c) {
  if (!c || typeof c !== 'object') return null;
  const [x, y, zoom, ratio] = ['x', 'y', 'zoom', 'ratio'].map(k => (typeof c[k] === 'number' ? c[k] : NaN));
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1 && zoom >= 1 && zoom <= WandCrop.MOST && ratio > 0.01 && ratio < 100)) return null;
  return { x, y, zoom, ratio };
};

/** The part that is seen in an opening w × h, as shares of the photo. It never reaches over an edge of the photo. */
WandCrop.seen = function (c, w, h) {
  const a = w / h, sw = Math.min(1, a / c.ratio) / c.zoom, sh = Math.min(1, c.ratio / a) / c.zoom;
  return { x: Math.max(0, Math.min(1 - sw, c.x - sw / 2)), y: Math.max(0, Math.min(1 - sh, c.y - sh / 2)), width: sw, height: sh };
};

/** Where the whole photo lies, for an opening at x, y of w × h; what is outside the opening has to be cut off. */
WandCrop.box = function (c, x, y, w, h) {
  const s = WandCrop.seen(c, w, h), iw = w / s.width, ih = h / s.height;
  return { x: x - s.x * iw, y: y - s.y * ih, width: iw, height: ih };
};

/**
 * The photo of `f` in an opening, as SVG. `clip`: the id of a clipPath that is there already (round frames); `id`: one to be made
 * for the opening where there is none. `url` is written as it is: the caller escapes it (a photo in base64 is megabytes long). The <image> stays a child of its group: the wall keeps that element (app.js _redraw).
 */
WandCrop.svg = function (f, url, x, y, w, h, { clip = '', id = '' } = {}) {
  const c = WandCrop.clean(f.crop), b = c ? WandCrop.box(c, x, y, w, h) : { x, y, width: w, height: h }, cut = clip || (c ? id : '');
  return `${c && !clip ? `<clipPath id="${escHtml(id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` : ''}<image href="${url}" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" preserveAspectRatio="xMidYMid slice"${cut ? ` clip-path="url(#${escHtml(cut)})"` : ''}/>`;
};
