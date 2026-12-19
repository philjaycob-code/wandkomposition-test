// ============================================================
// WANDKOMPOSITION — Landing page: the wall one can touch
// ============================================================
// Stand-alone (no app code): three small walls and the mounting sheet from
// one list of pictures. Wall 430 × 270 cm, floor line at 250 cm, positions
// in cm. In the hero the pictures can be dragged (mouse, finger) or moved
// with the arrow keys; the tag shows the real height above the floor.
// ============================================================
(function () {
  const W = 430, H = 270, FLOOR = 250;
  const SALON = [
    ['hiroshige-regen', 95, 30, 46, 66, 'Schauer über der Brücke'], ['caillebotte-paris', 95, 102, 46, 44, 'Strasse in Paris'],
    ['monet-seerosen', 147, 30, 74, 70, 'Seerosen'], ['hokusai-welle', 147, 106, 74, 40, 'Die grosse Welle'],
    ['redon-vase', 227, 30, 50, 76, 'Blumenvase'], ['kandinsky-pappeln', 227, 112, 50, 34, 'Zwei Pappeln'],
    ['mondrian-komposition', 283, 30, 52, 52, 'Rot, Gelb und Blau'], ['morris-kennet', 283, 88, 52, 58, 'Kennet'],
  ];
  const ROW = [['vangogh-iris', 86, 46, 80, 80, 'Schwertlilien'], ['redon-strauss', 175, 46, 80, 80, 'Blumenstrauss'], ['monet-pourville', 264, 46, 80, 80, 'Ebbe bei Pourville']];
  const FRAMES = ['#26262a', '#c79a5b', '#f4f1ea'];
  // Same drawing as WandFurniture.frontSvg (furniture.js), in the colour of the text.
  const SOFA = '<svg class="sofa" viewBox="0 0 220 80" aria-hidden="true"><rect x="5" y="71" width="4" height="9" fill="#3a2e25"/><rect x="211" y="71" width="4" height="9" fill="#3a2e25"/><rect x="14" y="0" width="192" height="69" rx="7" fill="currentColor"/><rect x="14" y="0" width="192" height="69" rx="7" fill="rgba(0,0,0,0.1)"/><rect x="18.7" y="2.2" width="59.9" height="38" rx="6" fill="currentColor"/><rect x="18.7" y="2.2" width="59.9" height="38" rx="6" fill="rgba(255,255,255,0.16)"/><rect x="80.0" y="2.2" width="59.9" height="38" rx="6" fill="currentColor"/><rect x="80.0" y="2.2" width="59.9" height="38" rx="6" fill="rgba(255,255,255,0.16)"/><rect x="141.4" y="2.2" width="59.9" height="38" rx="6" fill="currentColor"/><rect x="141.4" y="2.2" width="59.9" height="38" rx="6" fill="rgba(255,255,255,0.16)"/><rect x="17" y="34" width="186" height="38" fill="currentColor"/><rect x="17" y="34" width="186" height="38" fill="rgba(0,0,0,0.08)"/><rect x="18.4" y="36" width="60.5" height="13" rx="4" fill="currentColor"/><rect x="21.0" y="37.6" width="55.3" height="1.3" rx="0.6" fill="rgba(255,255,255,0.16)"/><rect x="79.7" y="36" width="60.5" height="13" rx="4" fill="currentColor"/><rect x="82.3" y="37.6" width="55.3" height="1.3" rx="0.6" fill="rgba(255,255,255,0.16)"/><rect x="141.1" y="36" width="60.5" height="13" rx="4" fill="currentColor"/><rect x="143.7" y="37.6" width="55.3" height="1.3" rx="0.6" fill="rgba(255,255,255,0.16)"/><rect x="18" y="48.6" width="184" height="1.6" fill="rgba(0,0,0,0.2)"/><rect x="0" y="18" width="18" height="54" rx="6" fill="currentColor"/><rect x="2.6" y="20" width="12.8" height="1.4" rx="0.7" fill="rgba(255,255,255,0.16)"/><rect x="202" y="18" width="18" height="54" rx="6" fill="currentColor"/><rect x="204.6" y="20" width="12.8" height="1.4" rx="0.7" fill="rgba(255,255,255,0.16)"/><rect x="17.6" y="24" width="0.8" height="46" fill="rgba(0,0,0,0.24)"/><rect x="201.6" y="24" width="0.8" height="46" fill="rgba(0,0,0,0.24)"/></svg>';

  const pct = (v, of) => `${(v / of * 100).toFixed(3)}%`;
  function build(id, pics, live) {
    const wall = document.getElementById(id);
    wall.innerHTML = SOFA;
    return pics.map(([motif, x, y, w, h, name], i) => {
      const el = document.createElement(live ? 'button' : 'div');
      if (live) { el.type = 'button'; el.setAttribute('aria-label', `${name}, ${w} mal ${h} Zentimeter`); }
      el.className = 'pic';
      const size = live && matchMedia('(min-width: 901px)').matches ? '' : 'thumb/';
      el.style.cssText = `width:${pct(w, W)};height:${pct(h, H)};--frame:${FRAMES[i % 3]};background-image:url(motifs/${size}${motif}.jpg)`;
      const p = { el, x, y, w, h };
      place(p);
      wall.append(el);
      return p;
    });
  }
  function place(p) { p.el.style.left = pct(p.x, W); p.el.style.top = pct(p.y, H); }

  build('idea-a', SALON);
  build('idea-b', ROW);
  document.getElementById('sheet').innerHTML = SALON.map(([, x, y, w, h], i) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}"/><text x="${x + 3}" y="${y + 8}">${i + 1}</text><circle cx="${x + w / 2}" cy="${y + 10}" r="3"/><path d="M${x + w / 2} ${y + 5}v10M${x + w / 2 - 5} ${y + 10}h10"/>`).join('');

  // ---- The hero wall ----
  const wall = document.getElementById('hero-wall'), pics = build('hero-wall', SALON, true);
  const tag = document.createElement('div');
  tag.className = 'tag'; tag.textContent = 'Zieh mich';
  wall.append(tag);
  /** Above the picture; below it where the wall ends too soon. */
  const tagAt = p => {
    const below = p.y / W * wall.clientWidth < 54;
    tag.classList.toggle('is-below', below);
    tag.style.left = pct(Math.min(W - 60, Math.max(60, p.x + p.w / 2)), W);
    tag.style.top = pct(below ? p.y + p.h : p.y, H);
  };
  tagAt(pics[4]);

  /** Edges and middles that nearly line up with another picture do line up. */
  function snap(v, size, others, at, len) {
    let best = null;
    for (const o of others) for (const [mine, theirs] of [[0, o[at]], [size, o[at] + o[len]], [size / 2, o[at] + o[len] / 2]]) {
      const d = theirs - (v + mine);
      if (Math.abs(d) < 1.6 && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
    return best === null ? v : v + best;
  }
  function move(p, x, y, snapping) {
    const others = pics.filter(o => o !== p);
    if (snapping) { x = snap(x, p.w, others, 'x', 'w'); y = snap(y, p.h, others, 'y', 'h'); }
    p.x = Math.min(W - p.w, Math.max(0, x));
    p.y = Math.min(FLOOR - p.h - 10, Math.max(0, y));
    place(p); tagAt(p);
    tag.classList.add('is-live');
    tag.textContent = `Mitte ${Math.round(FLOOR - p.y - p.h / 2)} cm ab Boden`;
  }
  for (const p of pics) {
    let from = null;
    p.el.addEventListener('pointerdown', e => {
      if (e.button) return;
      from = { px: e.clientX, py: e.clientY, x: p.x, y: p.y };
      p.el.setPointerCapture(e.pointerId);
      p.el.classList.add('held');
    });
    p.el.addEventListener('pointermove', e => {
      if (!from) return;
      const r = wall.getBoundingClientRect(), k = W / r.width;
      move(p, from.x + (e.clientX - from.px) * k, from.y + (e.clientY - from.py) * k, true);
    });
    for (const type of ['pointerup', 'pointercancel']) p.el.addEventListener(type, () => { from = null; p.el.classList.remove('held'); });
    p.el.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = e.shiftKey ? 10 : 1;
      move(p, p.x + d[0] * n, p.y + d[1] * n, false);
    });
  }
})();
