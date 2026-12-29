// ============================================================
// WANDKOMPOSITION — photos for the wall, as large as the screen can show them
// ============================================================
// Zuhause and Gratis only. A photo from a phone has 12 million points; the
// wall shows a tenth of them, but the browser unpacks all of them again when
// the wall is drawn at another size, and the zoom into "Fokus" waits for it.
// So every large photo gets a smaller copy for the wall, made in a quiet
// moment, one after the other.
//
//   WandWallPhoto.url(original, w, h, frame)   what the wall draws for this photo at
//                                       w × h px (app.js, renderFrame); `frame`: whose small preview it is
//   WandWallPhoto.pass(from)            the wall glides, it is seen at `from` first: what is only passed is drawn from a small file (home-full.js)
//   WandWallPhoto.forget(original)      its picture is gone (local-image-store.js)
//
// - The copy is large enough for "Fokus" on its own picture on this screen.
//   When the window grows, or a larger frame takes the same photo, a larger copy
//   replaces it. In "Fokus" on a small picture the photos around it that can be
//   seen get a larger copy too, once.
// - Nearer than that (two fingers), or where no copy is worth it, the original is
//   drawn, but only when the wall rests and only for photos on screen: on the
//   way it is always the copy. So nothing stays soft and nothing waits.
// - The chosen picture comes first, then what can be seen, then the rest. Nothing is made while somebody touches the app.
// - Until there is a copy the wall shows the original, as before. Whatever goes
//   wrong: the original, and another try later (a browser short of memory calls a
//   good photo broken). A first copy asks for no drawing, the next one takes it.
// - Back to "Ganz" before there are copies: Safari unpacks every original of the wall again before the first frame
//   of the glide (30 photos: 2.5 s of standstill, then a jump). They come from the small preview, and stay so until
//   their copy is there, one after the other, those on the screen first (`late`).
// - Only the wall asks here. Export, print, 3D, the large view, the card and the
//   list for hanging ask for the original (getFrameImageUrl, WandLocalImages);
//   the cards of "Ideen" take the pool's small copy (variants-ui.js, _vcSmall).
// - A copy lives in memory only: never in IndexedDB, never in a saved project.
// ============================================================

window.WandWallPhoto = (function () {
  const STEPS = [1280, 1600, 1920, 2240, 2560, 3200];      // px of the longer edge; few sizes, so one copy also fits the next frame, but near each other: Safari unpacks the whole copy in the first frame of a glide
  const WORTH = 1.3;                            // the original must be at least this much longer, else it stays
  const WAIT = 400, NEXT = 60, SOON = 120;      // ms before the first of a line; between two; before one that is seen soft now
  const STILL = 400;                            // ms since the last press, key or wheel
  const AGAIN = [2000, 8000, 30000, 120000];    // ms until another try after the first, second … failure; the first three come by themselves, then a drawing asks
  const LIGHT = STEPS[0] * WORTH;               // px: an original up to here is unpacked quickly
  const SMALL = 480;                            // px of the longer edge of what glides past (`pass`)
  // A photo stays a photo; what can be transparent stays PNG. Not in the list (SVG has no size of its own, a GIF can move): the original.
  const AS = { 'image/jpeg': 'image/jpeg', 'image/heic': 'image/jpeg', 'image/heif': 'image/jpeg', 'image/png': 'image/png', 'image/webp': 'image/png', 'image/avif': 'image/png' };
  /**
   * Original URL → { boxes: px of its frames in "Fokus" until its own size is known, w, h: its own size, base: px "Fokus" needs of it,
   * whole: it is hardly larger than its copy would be and stays, url, edge, img: its copy, small: the photo once more, SMALL px long, also of one that stays, fails, again: how often in a row it could not be made and from when on it is tried again,
   * full, at: the original, loaded, for the scale `at` of the wall, thumb: its preview from the project, solid: nothing in it can be transparent, so the preview may stand for it, hold: small or thumb, kept loaded, queued,
   * late: the small picture the wall shows since a glide back to "Ganz", until the copy is there (`pass`) }.
   */
  const all = new Map();
  const line = [], old = [];                    // photos to look at; copies that were replaced and may still be on the wall
  let timer = 0, busy = false, due = 0, wait = WAIT, touched = -1e9;
  for (const t of ['pointerdown', 'pointerup', 'keydown', 'wheel']) addEventListener(t, () => { touched = performance.now(); }, { capture: true, passive: true });

  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture')); i.src = src; });
  /** Nothing moves and no finger is down: a drawing now takes nothing away. */
  const quiet = () => performance.now() - touched > STILL && document.visibilityState !== 'hidden' && !state.drag && !state.zoneDrag && !(window.WandFull && (WandFull._down || WandFull._out)) && !(window.WandGlow && WandGlow.moving());
  /** The longer edge of the whole photo, in px, where it fills w × h (it covers its frame, the rest is cut off). */
  const long = (p, w, h) => Math.max(p.w, p.h) * Math.max(w / p.w, h / p.h);
  const same = (a, b) => Math.abs(a / b - 1) < 1e-4;
  /** The size of a copy that is to show `n` px (the largest one when none is enough); 0: the original is hardly larger, it stays. */
  const pick = (p, n) => { const e = STEPS.find(s => s >= n - 1) || STEPS[STEPS.length - 1]; return e * WORTH <= Math.max(p.w, p.h) ? e : 0; };

  /** Takes the next photo out of the line: one that is seen soft, the chosen one, one on screen, then as they came. */
  function first() {
    const a = document.getElementById('svg-wrapper').getBoundingClientRect(), chosen = new Set(), seen = new Set();
    for (const { e, href } of hanging()) {
      const g = e.closest('[data-frame-id]'), r = e.getBoundingClientRect();
      if (g && state.selectedFrameIds.has(g.dataset.frameId)) chosen.add(href);
      if (r.width && r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom) seen.add(href);
    }
    const rank = ([original, p]) => (p.soft ? 3 : chosen.has(original) ? 2 : seen.has(original) ? 1 : 0), best = Math.max(...line.map(rank));
    return line.splice(line.findIndex(q => rank(q) === best), 1)[0];
  }
  function next() {
    clearTimeout(timer);
    if (line.length) timer = setTimeout(async () => {
      if (busy || !quiet()) { wait = SOON; next(); return; }
      busy = true;
      const [original, p] = first();
      p.queued = false;
      try { if (all.get(original) === p) await look(original, p); } catch (e) { failed(original, p); }
      busy = false; wait = NEXT;
      next();
    }, line.some(([, p]) => p.soft) ? Math.min(SOON, wait) : wait);
    else wait = WAIT;
  }
  /** Could not be read, unpacked or drawn: the original is good enough for now, and it is tried again later. */
  function failed(original, p) {
    if (all.get(original) !== p) return;
    p.fails = (p.fails || 0) + 1;
    const ms = AGAIN[Math.min(p.fails, AGAIN.length) - 1];
    p.again = performance.now() + ms;
    if (p.fails < AGAIN.length) setTimeout(() => { if (all.get(original) === p) queue(original, p); }, ms);
    came(original, p);
    if (p.url) redraw();                                            // a copy too small for what is seen now: the original instead
  }
  const barred = p => performance.now() < (p.again || 0);
  function queue(original, p, soft) {
    if (p.queued) { if (soft && !p.soft) { p.soft = true; next(); } return; }
    p.queued = true; p.soft = !!soft;
    line.push([original, p]); next();
  }

  const lates = new Map();                      // small picture → original of the photos that are `late`
  /** What hangs on the wall now, by the address drawn; a photo that is `late` by its original. */
  const hanging = () => [...document.querySelectorAll('#wall-svg image')].map(e => { const href = e.getAttribute('href'); return { e, href: lates.get(href) || href }; });
  /** A photo that was `late` gets its own file where it hangs; no drawing, so nothing else on the wall changes. */
  function came(original, p) {
    if (!p.late) return;
    const was = p.late; p.late = null; lates.delete(was);
    for (const e of document.querySelectorAll('#wall-svg image')) if (e.getAttribute('href') === was) e.setAttribute('href', p.url || original);
  }
  /** How many px the wall needs of this photo now, only where it can be seen. */
  function needed(original, p) {
    const a = document.getElementById('svg-wrapper').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    return Math.max(0, ...hanging().filter(q => q.href === original || (p.url && (q.href === p.url || q.href === p.small))).map(q => q.e.getBoundingClientRect())
      .filter(r => r.width && r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom).map(r => long(p, r.width, r.height) * dpr));
  }
  /** Does the wall stand where "Fokus" put it, and not where two fingers did? */
  function inFocus() {
    const t = window.WandFocus && WandFocus.on && WandFocus.thing(), v = t && WandFocus.view(t.box);
    return !!v && same(v.pxPerCm * v.zoom, scale(1));
  }

  /** Its turn in the line: which copy does this photo need now, and is the original needed here? */
  async function look(original, p) {
    let img = null;
    if (!p.w) {
      img = await load(original);
      p.w = img.naturalWidth; p.h = img.naturalHeight;
      p.base = Math.max(...p.boxes.map(b => long(p, ...b))); p.boxes = null;
      if (all.get(original) !== p) return;
    }
    const base = pick(p, p.base);
    if (!base) {                                                   // a copy that has become too small goes, the original stays
      p.whole = true; came(original, p);
      if (p.url) { old.push(p.url); p.url = p.img = null; redraw(); }
      if (!p.small && Math.max(p.w, p.h) > LIGHT) {                 // it is passed in a glide as well
        const from = img || await load(original);
        await free(from);
        if (all.get(original) !== p) return;
        const wide = await colours(original), mini = shrink(from, p.w, p.h, AS[WandLocalImages.typeOf(original)], wide);
        if (all.get(original) !== p) { URL.revokeObjectURL(mini); return; }
        p.small = mini; p.hold = held(mini);
        tidy(original);
      }
      return;
    }
    const at = scale(1), need = needed(original, p), edge = Math.max(base, (need <= STEPS[STEPS.length - 1] && inFocus() && pick(p, need)) || 0);
    if (edge > (p.edge || 0)) {
      const had = p.edge;
      await make(original, p, edge, img || await load(original));
      if (all.get(original) !== p) return;
      came(original, p);
      if (had && had !== p.edge) redraw();
    }
    if (need <= p.edge + 1) return;
    const full = await load(original);
    await full.decode().catch(() => {});                           // unpacked before the wall asks
    if (all.get(original) !== p) return;
    p.full = full; p.at = at; redraw();
  }

  /** Unpacked, and nobody touches the app: drawing it takes a moment, so not under a finger and not while the wall glides. */
  async function free(img) { await img.decode(); while (!quiet()) await new Promise(ok => setTimeout(ok, SOON)); }
  /** For the canvas of a copy: the colours of a phone's photo stay, in the file of the copy too. */
  const colours = async original => (await WandLocalImages.isWide(original).catch(() => false) ? { colorSpace: 'display-p3' } : undefined);
  /** The address of the picture `from` (w × h px) at SMALL px: an address, not the text, or the wall would read 100 KB of text for every photo in the frame the glide begins. */
  function shrink(from, w, h, type, wide) {
    const m = document.createElement('canvas'), q = SMALL / Math.max(w, h);
    m.width = Math.max(1, Math.round(w * q)); m.height = Math.max(1, Math.round(h * q));
    const g = m.getContext('2d', wide); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, m.width, m.height);
    const mini = URL.createObjectURL(WandLocalImages.dataUrlToBlob(m.toDataURL(type, 0.9)));
    m.width = m.height = 0;                                        // Safari keeps the memory of a canvas for a while otherwise
    return mini;
  }

  async function make(original, p, edge, img) {
    await free(img);
    if (all.get(original) !== p) return;
    const c = document.createElement('canvas'), k = edge / Math.max(p.w, p.h), type = AS[WandLocalImages.typeOf(original)];
    c.width = Math.round(p.w * k); c.height = Math.round(p.h * k);
    const wide = await colours(original), g = c.getContext('2d', wide);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, type, 0.92));
    const mini = shrink(c, c.width, c.height, type, wide);
    c.width = c.height = 0;
    const url = blob && URL.createObjectURL(blob), drop = () => { for (const u of [url, mini]) if (u) URL.revokeObjectURL(u); };
    let small = null;
    try { if (!url) throw new Error('copy'); small = await load(url); await small.decode(); } catch (e) { drop(); throw e; }      // unpacked before the wall asks: it is there at once
    if (all.get(original) !== p) { drop(); return; }
    for (const u of [p.url, p.small]) if (u) old.push(u);
    p.small = mini; p.hold = held(mini);
    p.edge = edge; p.img = small; p.url = url; p.fails = p.again = 0;      // `img` keeps it loaded for every drawing
    tidy(original);
  }

  /** Too many copies: those go whose pictures hang nowhere on the wall, the oldest first. A new one is not on the wall yet, its original is. */
  function tidy(now) {
    const made = [...all].filter(([, p]) => p.url || p.small);
    if (made.length <= api.KEEP) return;
    const seen = new Set(hanging().map(q => q.href));
    made.filter(([original, p]) => original !== now && !seen.has(p.url) && !seen.has(p.small) && !seen.has(original)).slice(0, made.length - api.KEEP).forEach(([original]) => forget(original));
  }

  function redraw() {
    clearTimeout(due);
    due = setTimeout(() => {
      if (!quiet()) { redraw(); return; }
      render();
      old.splice(0).forEach(u => URL.revokeObjectURL(u));          // nothing on the wall shows them any more
    }, 60);
  }

  function url(original, w, h, frame) {
    if (!original || !(window.WandHome && WandHome.on()) || !AS[WandLocalImages.typeOf(original)] || !(w > 0 && h > 0)) return original;
    const wall = document.getElementById('svg-wrapper'), W = wall.clientWidth, H = wall.clientHeight, dpr = window.devicePixelRatio || 1, k = scale(1);
    let p = all.get(original);
    if (p && p.whole) return original;
    if (!W || !H) return (p && p.url) || original;                 // the wall is not on screen: nothing to go by
    if (!p) {
      const q = p = { boxes: [], base: 0, solid: AS[WandLocalImages.typeOf(original)] === 'image/jpeg' };
      all.set(original, q);
      if (!q.solid) WandLocalImages.isSolid(original).then(yes => { q.solid = yes; }, () => {});
    }
    if (p.full && !same(p.at, k)) p.full = null;                   // the wall is at another size: the copy again, until it rests
    if (!p.thumb && !p.url && frame && (p.thumb = preview(frame))) p.hold = held(p.thumb);
    // The frame in "Fokus", from its size in cm, not from how large it is now; at least this much stays free there, and it is at most 8 times "Ganz" (WandFocus.view).
    const whole = Math.min(W / state.wall.width, H / state.wall.height), s = Math.max(Math.min((W - 150) * k / w, (H - 60) * k / h, whole * 8), whole) * dpr / k, box = [w * s, h * s];
    if (p.w) p.base = Math.max(p.base, long(p, ...box));
    else if (!p.boxes.some(b => b[0] >= box[0] - 0.5 && b[1] >= box[1] - 0.5)) p.boxes.push(box);
    if (!p.url) { if (!barred(p)) queue(original, p); return p.late || original; }
    const soft = long(p, w, h) * dpr > p.edge + 1;
    if (soft && (p.full || barred(p))) return original;
    if (soft) queue(original, p, true);
    else if (!barred(p) && p.base > p.edge + 1 && pick(p, p.base) !== p.edge) queue(original, p);
    return p.url;
  }

  /** Loaded once and kept, so it is there at once when the wall asks. */
  const held = src => { const i = new Image(); i.src = src; return i; };
  /** The small preview that is saved with every picture. */
  function preview(f) {
    const a = f.imageAssetId && window.WandImagePool && WandImagePool.getAsset(f.imageAssetId);
    return (a && a.thumbnailDataUrl) || f.thumbnailDataUrl || null;
  }

  const CLEAR = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  /**
   * The wall glides (home-full.js, `_beyond`): its drawing is open beyond the screen, and the browser would unpack every photo there at its full size, for pictures that are
   * out of sight at the end. On the way they are drawn from SMALL px, without a copy yet from the preview of the project; the wall's colour and the frames are not touched. A preview has
   * no transparency: without a copy yet a file that can have some (`isSolid`) keeps its original while it can be seen, and out of sight it shows nothing. A longer copy than the shortest (a computer) is drawn from SMALL px as well where they are enough at the end, and may stay so until the
   * next drawing. The soft shadows of the pictures out of sight at the end are left out, too (`data-passing`): on a wall seen small they are a line of 2 px, but each is a blur of the browser over
   * the whole picture. So is the wide shadow of a wall that ends larger than the screen; its narrow one stays, or a light wall would have no edge on the way.
   * On the way to a smaller wall every photo without a copy is drawn from the small file, also one in sight at the end; it keeps that until its copy is made (`late`).
   * `from`: where the wall is seen when it begins ({ x, y, s }, as `_wfLook` takes them). It changes in one frame, so nothing may change that is large on the screen then: such a picture keeps its file, and at
   * about the same size (a flick, another picture in "Fokus") every picture in sight its shadow, and the wall. Null: the wall stands, what was drawn with less than it needs has its own file again.
   */
  function pass(from) {
    const svg = document.getElementById('wall-svg');
    if (!from) { for (const e of svg.querySelectorAll('image[data-own]')) { e.setAttribute('href', e.dataset.own); delete e.dataset.own; } for (const g of svg.querySelectorAll('[data-passing]')) delete g.dataset.passing; return; }
    const w = document.getElementById('svg-wrapper'), W = w.clientWidth, H = w.clientHeight, dpr = window.devicePixelRatio || 1, n = (e, k) => +e.getAttribute(k), copies = new Map([...all.values()].filter(p => p.url).map(p => [p.url, p]));
    const gone = (x, y, wide, high) => x >= W || y >= H || x + wide <= 0 || y + high <= 0, k = 1 + (from.s || 0), near = k > 0.7;
    const begins = (x, y, wide, high) => !gone((from.x || 0) + k * x, (from.y || 0) + k * y, k * wide, k * high);      // in sight at the first frame
    for (const f of state.frames) {
      const at = toSvg(f.x, f.y), air = 24, box = [at.x - air, at.y - air, scale(f.width) + 2 * air, scale(f.height) + 2 * air];      // px its shadow reaches
      if (gone(...box) && !(near && begins(...box))) svg.querySelector(`[data-frame-id="${CSS.escape(f.id)}"]`)?.setAttribute('data-passing', '');
    }
    if (!near && (scale(state.wall.width) > W * 1.2 || scale(state.wall.height) > H * 1.2)) svg.querySelector('.wall-board')?.setAttribute('data-passing', '');
    for (const { e, href } of hanging()) {
      const p = all.get(href) || copies.get(href);
      if (!p || (p.w && Math.max(p.w, p.h) <= LIGHT)) continue;
      const m = e.getCTM(), box = [n(e, 'x') * m.a + m.e, n(e, 'y') * m.d + m.f, n(e, 'width') * m.a, n(e, 'height') * m.d];      // in px of the drawing: where it is when the wall stands
      const px = (p.w ? long(p, box[2], box[3]) : Math.max(box[2], box[3])) * dpr, first = begins(...box);
      if (first && px * k > SMALL + 1) continue;                    // large on the screen now
      const enough = p.small && p.edge > STEPS[0] && px <= SMALL + 1;
      const away = gone(...box), late = k > 1.05 && !away && !p.url;
      if (!enough && !away && !late) continue;
      const light = p.small || (p.solid && p.thumb) || (first || late ? '' : CLEAR);
      if (!light) continue;
      if (late && !p.whole && !barred(p)) { p.late = light; lates.set(light, href); queue(href, p, true); e.setAttribute('href', light); continue; }
      if (!enough) e.dataset.own = href;
      e.setAttribute('href', light);
    }
  }

  function forget(original) {
    const p = all.get(original);
    if (!p) return;
    all.delete(original); lates.delete(p.late);
    for (const u of [p.url, p.small]) if (u) URL.revokeObjectURL(u);
  }

  /** KEEP: this many copies may stay although their pictures hang nowhere on the wall. */
  const api = { KEEP: 40, url, forget, pass };
  return api;
})();
