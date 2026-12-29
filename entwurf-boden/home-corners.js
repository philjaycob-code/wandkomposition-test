// ============================================================
// NOKKOU – a picture gets its size by hand (job 33)
// ============================================================
// Zuhause and Gratis. The one chosen picture shows its four corners: pull one, the opposite one stays. What is
// pulled is the size of the PICTURE; moulding and passepartout keep their widths around it. Near a usual size it
// catches, else it goes in whole centimetres (half inches in an inch project). A size nobody has measured yet, a
// round frame and the Shift key keep the proportions.
// The figures of the card can be pulled sideways (figure-pull.js), by the same rules as typed ones.
// While a hand is on it the size is only shown. Let go, it is checked like a typed one: walls, slope, rules, one
// step to undo. Escape and a second finger put everything back.
// ============================================================

window.WandCorners = window.WandCorners || {};

WandCorners.FROM_PX = 32;                    // smaller on the screen: no corners, they would cover the picture
WandCorners.CATCH_PX = 10;
WandCorners.MIN_CM = 5;                      // of the picture
let _wcOn = null;                            // the pull that is on

const _wcUnit = () => (WandUnits.isImperial() ? 1.27 : 1);
const _wcR = v => Math.round(v * 100) / 100;

/** The picture whose corners show, or null. */
WandCorners.frame = function () {
  if (!window.WandHome || !WandHome.on() || (window.WandHangMode && WandHangMode.on()) || (window.WandRoomPage && WandRoomPage.on)) return null;
  if (getEditMode() === 'zones' || (window.WandSelect && WandSelect.on) || (window.WandFull && WandFull.wholeGroup) || isEffectivePanMode()) return null;
  if ((state.drag && state.drag.active) || state.marquee || (WandPull.now && !_wcOn)) return null;
  const f = WandCard.frame();
  return f && !f.locked && Math.min(scale(f.width), scale(f.height)) >= WandCorners.FROM_PX ? f : null;
};

WandCorners.svg = function () {
  const f = _wcOn ? _wcOn.f : WandCorners.frame();
  if (!f) return '';
  const p = toSvg(f.x, f.y), w = scale(f.width), h = scale(f.height), finger = _zoneFinger(), s = finger ? 12 : 9, out = finger ? 22 : 8, inn = finger ? Math.min(10, w / 4, h / 4) : 6;      // the middle stays free to move it
  let html = '';
  for (const [id, x, y] of [['nw', p.x, p.y], ['ne', p.x + w, p.y], ['sw', p.x, p.y + h], ['se', p.x + w, p.y + h]]) {
    if (!_wcOn) html += `<rect class="size-grip" data-corner="${id}" x="${x - (id.includes('e') ? inn : out)}" y="${y - (id.includes('s') ? inn : out)}" width="${out + inn}" height="${out + inn}"/>`;
    if (!_wcOn || id === _wcOn.corner) html += `<rect class="size-corner" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" rx="3"/>`;
  }
  if (_wcOn && _wcOn.moved) {                                    // in the middle of the picture: a finger lies on the corner
    const q = WandCard.picture(f), text = WandUnits.formatDimensions(q.width, q.height), tw = text.length * 8 + 20, cx = p.x + w / 2, cy = p.y + h / 2;
    html += `<rect class="size-plate${_wcOn.usual ? ' is-usual' : ''}" x="${cx - tw / 2}" y="${cy - 15}" width="${tw}" height="30" rx="15"/><text class="size-word" x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central">${escHtml(text)}</text>`;
  }
  return html;
};

/** Usual sizes of a picture, both ways round (cm). */
WandCorners.usual = function () {
  const k = WandUnits.isImperial() ? 2.54 : 1, all = k > 1 ? WandCard.FORMATS_INCH : [...WandHome.SIZES, ...WandCard.FORMATS];
  return all.flatMap(([a, b]) => [[a * k, b * k], [b * k, a * k]]);
};

/** What moulding and passepartout take (cm, both sides). A type's opening is reckoned from the width: what is in force is pinned, or it would change with the size. */
function _wcEdge(f) {
  const l = WandCard.look(f), t = !f.look && f.frameTypeId ? getFrameType(f.frameTypeId) : null, L = WandCard.LIMITS;
  if (t && t.imageWidthCm) {
    if (l.bar < L.bar[0] || l.bar > L.bar[1] || l.mat < L.mat[0] || l.mat > L.mat[1]) return null;
    f.look = { barCm: l.bar, matCm: l.mat, round: l.round };
  }
  return 2 * (l.bar + l.mat);
}

function _wcBegin(e, corner) {
  const f = WandCorners.frame();
  if (!f) return;
  const back = _noteFrames(), edge = _wcEdge(f), pt = getSvgPoint(e), at = toWall(pt.x, pt.y), east = corner.includes('e'), south = corner.includes('s');
  if (edge == null) return;
  const o = { x: f.x, y: f.y, w: f.width, h: f.height };
  _wcOn = { f, corner, back, edge, o, east, south, sx: e.clientX, sy: e.clientY, moved: false, usual: false,
    ax: east ? o.x : o.x + o.w, ay: south ? o.y : o.y + o.h,       // the corner that stays
    gx: (east ? o.x + o.w : o.x) - at.x, gy: (south ? o.y + o.h : o.y) - at.y,
    ratio: (window.WandHang && WandHang.assumed(f)) || f.shape === 'circle' };
  state.zoneDrag = { corner: true, pull: true, moved: false };        // nothing is saved and no other gesture begins meanwhile
}

function _wcMove(e) {
  const d = _wcOn;
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < DRAG_THRESHOLD_PX) return;
  d.moved = state.zoneDrag.moved = true;
  const { f, o, edge } = d, pt = getSvgPoint(e), at = toWall(pt.x, pt.y), u = _wcUnit(), W = state.wall.width, H = state.wall.height;
  const inside = o.x >= -0.01 && o.y >= -0.01 && o.x + o.w <= W + 0.01 && o.y + o.h <= H + 0.01;
  // As far as the wall goes; the slope and the rules are asked when it is let go.
  const maxW = Math.min(500, inside ? (d.east ? W - d.ax : d.ax) : 500) - edge, maxH = Math.min(500, inside ? (d.south ? H - d.ay : d.ay) : 500) - edge, min = WandCorners.MIN_CM;
  let w = (d.east ? at.x + d.gx - d.ax : d.ax - at.x - d.gx) - edge, h = (d.south ? at.y + d.gy - d.ay : d.ay - at.y - d.gy) - edge;
  const near = WandCorners.CATCH_PX / scale(1), was = d.usual, fits = ([a, b]) => a <= maxW + 0.005 && b <= maxH + 0.005;
  let to = null;
  if (d.ratio || e.shiftKey) {
    // The outside keeps its proportions, as with a typed width of a size not measured yet.
    const most = Math.min((maxW + edge) / o.w, (maxH + edge) / o.h), least = Math.max((min + edge) / o.w, (min + edge) / o.h);
    let k = Math.max((w + edge) / o.w, (h + edge) / o.h);
    const hit = WandCorners.usual().map(([a, b]) => [(a + edge) / o.w, (b + edge) / o.h]).filter(([a, b]) => Math.abs(a - b) * o.w < 0.3 && a <= most && a >= least).sort((a, b) => Math.abs(a[0] - k) - Math.abs(b[0] - k))[0];
    d.usual = !!hit && Math.abs(hit[0] - k) * o.w < near;
    k = d.usual ? hit[0] : Math.min(most, Math.max(least, (Math.round((k * o.w - edge) / u) * u + edge) / o.w));
    w = k * o.w - edge; h = k * o.h - edge;
  } else {
    to = WandCorners.usual().filter(fits).map(q => ({ q, by: Math.max(Math.abs(q[0] - w), Math.abs(q[1] - h)) })).sort((a, b) => a.by - b.by)[0];
    d.usual = !!to && to.by < near;
    const step = (v, most) => Math.max(min, Math.min(most, Math.round(v / u) * u));
    [w, h] = d.usual ? to.q : [step(w, maxW), step(h, maxH)];
  }
  if (d.usual && !was && navigator.vibrate) navigator.vibrate(8);
  f.width = _wcR(w + edge); f.height = _wcR(h + edge);
  f.x = d.east ? d.ax : d.ax - f.width; f.y = d.south ? d.ay : d.ay - f.height;
  render();
  WandCard.figures();                                                       // the card says what the outside measures
}

/** Let go: checked and kept like a typed size. */
function _wcEnd() {
  const { f, back, o, moved, sx, sy } = _wcOn;
  _wcOn = state.zoneDrag = null;
  if (!moved || (Math.abs(f.width - o.w) < 0.01 && Math.abs(f.height - o.h) < 0.01)) {
    back.quiet(); render();
    // A tap on the grip that lies over a neighbour means the neighbour.
    const under = !moved && document.elementsFromPoint(sx, sy).map(el => el.closest && el.closest('[data-frame-id]')).find(Boolean);
    if (under && under.dataset.frameId !== f.id) selectFrame(under.dataset.frameId);
    return;
  }
  delete f.assumedSize;
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  const went = _backOnWall(f, back.at.get(f.id));
  applyAndCommit([f.id]);
  if (_refusedSize(f, back)) return;
  saveToHistory(); refreshUI();
  _saySized(f, went);
}

/** Everything as it was. */
WandCorners.cancel = function () {
  if (!_wcOn) return;
  const { back } = _wcOn;
  _wcOn = state.zoneDrag = null;
  back.quiet(); render();
};

(function initCorners() {
  const plan = document.getElementById('wall-svg'), card = document.getElementById('home-card');
  if (!plan || !window.WandHome || !WandHome.on()) return;
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  plan.addEventListener('mousedown', e => {
    const g = e.button === 0 && e.target.closest('[data-corner]');
    if (!g || isEffectivePanMode()) return;
    stop(e);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();      // a figure half typed is a step of its own
    _wcBegin(e, g.dataset.corner);
  }, true);
  document.addEventListener('mousemove', e => {
    if (!_wcOn) return;
    e.stopImmediatePropagation();
    if (e.isTrusted && !e.buttons) _wcEnd(); else _wcMove(e);                  // let go where the page did not hear it
  }, true);
  document.addEventListener('mouseup', e => { if (_wcOn) { e.stopImmediatePropagation(); _wcEnd(); } }, true);
  plan.addEventListener('click', e => { if (e.target.closest('[data-corner]')) stop(e); }, true);
  document.addEventListener('keydown', e => { if (_wcOn) { stop(e); if (e.key === 'Escape') WandCorners.cancel(); } }, true);

  // ---- the figures of the card -------------------------------
  if (!card) return;
  WandPull.mount(card, '.hc-step input[id^="hc-"]', {
    begin(el) {
      const id = el.id, a = document.activeElement;
      if (!WandCard.FIELDS[id]) return null;
      if (a && a !== document.body) a.blur();
      const f = WandCard.frame(), size = id === 'hc-width' || id === 'hc-height';
      if (!f || f.locked || el.disabled) return null;
      const back = _noteFrames(), from = WandCard.FIELDS[id].get(f), u = _wcUnit(), [lo, hi] = WandCard.range(id, f);
      if (size && _wcEdge(f) == null) return null;
      state.zoneDrag = { pull: true, moved: true };
      const o = { x: f.x, y: f.y, w: f.width, h: f.height }, k = window.WandHang && WandHang.assumed(f) ? o.h / o.w : 0;
      const to = n => {
        if (!n) return from;
        const v = Math.max(lo, Math.min(hi, Math.round(from / u) * u + n * u));
        if (!size) return v;
        const least = WandCard.look(f), m = 2 * (least.bar + least.mat) + 1;           // 1 cm of picture is left (WandCard.roomFor)
        return Math.max(Math.min(from, m), v);
      };
      return { el, id, f, o, k, back, from, to, size };
    },
    move(q, v) {
      const { f, o } = q;
      if (q.size) {
        const wide = q.id === 'hc-width';
        f.width = _wcR(wide ? v : q.k ? v / q.k : o.w); f.height = _wcR(wide ? (q.k ? v * q.k : o.h) : v);
        f.x = o.x + (o.w - f.width) / 2; f.y = o.y + (o.h - f.height) / 2;
      } else {
        const by = v - q.from;
        f.x = o.x + (q.id === 'hc-left' ? by : q.id === 'hc-right' ? -by : 0); f.y = o.y + (q.id === 'hc-top' ? by : _hcUp(q.id) ? -by : 0);
      }
      for (const [id, d] of Object.entries(WandCard.FIELDS)) { const i = document.getElementById(id); if (i) WandUnits.setInputValue(i, d.get(f)); }
      render();
    },
    end(q, v) {
      this.back(q);
      if (v === q.from) return;
      const kept = WandCard.setFigure(q.id, v);                                 // the same rules and messages as typed
      if (!kept) WandCard.figures();
    },
    back(q) { state.zoneDrag = null; q.back.quiet(); render(); WandCard.figures(); },
  });
})();
