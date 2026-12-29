// ============================================================
// WANDKOMPOSITION — Landing page: the wall one can touch
// ============================================================
// Stand-alone (no app code). Three parts:
//   1. the wall at the top: twelve tiles, 7 cm apart, one of them hangs
//      wrong. Drag (mouse; finger: hold first), tap (aside and back), or arrow keys; the
//      real gaps to the neighbours stand between the tiles. It opens with
//      the tiles closing up and the last one snapping in
//   2. the wall that builds itself while the page scrolls (430 × 250 cm)
//   3. prices in the currency of the browser's language
// All lengths are in cm. Colours come from start.css (a partner's: brand.js).
// ============================================================
(function () {
  const $ = s => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
  const pct = (v, of) => `${(v / of * 100).toFixed(3)}%`;
  const picture = motif => `landing/bilder/${motif}.jpg`;

  for (const s of document.querySelectorAll('summary')) s.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>');

  // ---- 1. The wall at the top ----
  const X0 = 42, Y0 = 24.5, VW = 246, VH = 160, GAP = 7, FOX = 5, ASIDE = 8;      // the fox hangs 8 cm too far to the left: 15 instead of 7
  const TILES = [
    ['redon-vase', 'Blumenvase', 117, 26, 53, 61], ['var(--red)', 'Rote Fläche', 177, 26, 36, 36], ['var(--pink)', 'Rosa Fläche', 117, 94, 53, 28],
    ['hiroshige-regen', 'Schauer über der Brücke', 177, 69, 36, 53], ['caillebotte-paris', 'Strasse in Paris', 50, 26, 60, 28], ['koson-fuchs', 'Tanzender Fuchs', 50, 61, 60, 75],
    ['var(--red)', 'Rote Fläche', 50, 143, 60, 40.5], ['morris-erdbeerdieb', 'Erdbeerdieb', 117, 129, 50, 54.5], ['atkins-hirschzunge', 'Hirschzunge', 174, 129, 39, 54.5],
    ['monet-seerosen', 'Seerosen', 220, 26, 60, 45], ['var(--cream)', 'Helle Fläche', 220, 78, 60, 30], ['hokusai-welle', 'Die grosse Welle', 220, 115, 60, 68.5],
  ];
  // Where the wall stands before the words (start.css), the source has the same order, so that Tab goes from top to bottom.
  const hang = $('.hang'), words = $('.hero-text');
  const order = () => {
    const wallFirst = getComputedStyle(hang).order === '-1', isFirst = hang.nextElementSibling === words;
    if (wallFirst !== isFirst) {      // the words move, never the wall: a picture held at that moment stays held
      const had = document.activeElement;
      wallFirst ? hang.after(words) : hang.before(words);
      if (had !== document.activeElement && words.contains(had)) had.focus({ preventScroll: true });
    }
  };
  order(); addEventListener('resize', order);
  const wall = $('#hero-wall'), live = $('#hero-live'), figures = $('#hero-figures'), gaps = document.createElement('div');
  gaps.className = 'gaps';
  const pics = TILES.map(([what, name, x, y, w, h]) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 't';
    el.setAttribute('aria-label', `${name}, ${w} mal ${h} Zentimeter`);
    if (what.startsWith('var(')) el.style.background = what;
    else { const art = document.createElement('span'); art.style.backgroundImage = `url(${picture(what)})`; el.classList.add('has-art'); el.append(art); }
    el.style.width = pct(w, VW); el.style.height = pct(h, VH);
    wall.append(el);
    return { el, x, y, w, h, homeX: x, homeY: y };
  });
  wall.append(gaps);
  const fox = pics[FOX];
  fox.x -= ASIDE;

  const place = p => { p.el.style.left = pct(p.x - X0, VW); p.el.style.top = pct(p.y - Y0, VH); };
  const overlap = (a, al, b, bl) => Math.min(a + al, b + bl) - Math.max(a, b);
  const isOff = p => Math.abs(p.x - p.homeX) > 0.05 || Math.abs(p.y - p.homeY) > 0.05;
  const lies = (p, o) => overlap(p.x, p.w, o.x, o.w) > 0.05 && overlap(p.y, p.h, o.y, o.h) > 0.05;
  const hits = p => pics.some(o => o !== p && lies(p, o));
  /** Back to its place; whatever was moved onto that place goes home as well (homes never overlap). */
  function goHome(p) {
    p.x = p.homeX; p.y = p.homeY; place(p);
    for (const o of pics) if (o !== p && isOff(o) && lies(o, p)) goHome(o);
  }

  /** The nearest neighbour on each of the four sides, with the gap to it. */
  function neighbours(p) {
    const found = [];
    for (const [at, len, across, acrossLen] of [['x', 'w', 'y', 'h'], ['y', 'h', 'x', 'w']]) for (const before of [true, false]) {
      let best = null;
      for (const o of pics) {
        if (o === p || overlap(p[across], p[acrossLen], o[across], o[acrossLen]) <= 0) continue;
        const gap = before ? p[at] - o[at] - o[len] : o[at] - p[at] - p[len];
        if (gap >= 0 && (!best || gap < best.gap)) best = { gap, o, at, before };
      }
      if (best) found.push(best);
    }
    return found;
  }
  function drawGaps(p) {
    gaps.replaceChildren();
    for (const { gap, o, at, before } of neighbours(p)) {
      if (gap < 0.3) continue;
      const line = document.createElement('div'), figure = document.createElement('b'), first = before ? o : p;
      line.className = Math.abs(gap - GAP) < 0.05 ? 'gap ok' : 'gap';
      figure.textContent = gap.toFixed(1).replace('.0', '');
      if (at === 'x') {
        const y = (Math.max(p.y, o.y) + Math.min(p.y + p.h, o.y + o.h)) / 2;
        line.style.cssText = `left:${pct(first.x + first.w - X0, VW)};width:${pct(gap, VW)};top:${pct(y - Y0, VH)};height:2px`;
      } else {
        const x = (Math.max(p.x, o.x) + Math.min(p.x + p.w, o.x + o.w)) / 2;
        line.style.cssText = `top:${pct(first.y + first.h - Y0, VH)};height:${pct(gap, VH)};left:${pct(x - X0, VW)};width:2px`;
      }
      line.append(figure);
      gaps.append(line);
    }
  }
  /** One sentence under the wall, written only when it changes (a screen reader reads it out). */
  function say() {
    const off = pics.filter(isOff).length;
    const text = !off ? `Überall ${GAP} cm. Passt.`
      : off === 1 ? (touch ? 'Ein Bild hängt daneben. Tipp drauf.' : 'Ein Bild hängt daneben. Schieb es hin.')
      : touch ? 'Mehrere hängen daneben. Tipp sie an.' : 'Mehrere hängen daneben. Klick sie an.';
    if (live.textContent !== text) live.textContent = text;
  }
  /** For the keyboard: the gaps in words, once the keys rest. Any new touch or key takes them back. */
  let later = 0;
  function quiet() { clearTimeout(later); if (figures.textContent) figures.textContent = ''; wall.classList.remove('landed'); }
  function sayFigures(p) {
    quiet();
    later = setTimeout(() => {
      const side = ({ at, before }) => at === 'x' ? (before ? 'links' : 'rechts') : (before ? 'oben' : 'unten');
      figures.textContent = `Abstand ${neighbours(p).map(n => `${side(n)} ${n.gap.toFixed(1).replace('.0', '')}`).join(', ')} Zentimeter.`;
    }, 450);
  }
  /** A tap on a picture that hangs right moves it aside, the next tap brings it back: the snap without dragging. */
  function nudge(p) {
    const { x, y } = p, by = GAP / 2;
    for (const [dx, dy] of [[-by, 0], [by, 0], [0, -by], [0, by]]) {
      p.x = x + dx; p.y = y + dy;
      if (p.x >= X0 && p.y >= Y0 && p.x + p.w <= X0 + VW && p.y + p.h <= Y0 + VH && !hits(p)) return place(p);
    }
    p.x = x; p.y = y;
  }
  /** Never off the wall; near its own place a tile snaps in. */
  function moveTo(p, x, y, snap) {
    p.x = Math.min(X0 + VW - p.w, Math.max(X0, x)); p.y = Math.min(Y0 + VH - p.h, Math.max(Y0, y));
    if (Math.abs(p.x - p.homeX) < snap) p.x = p.homeX;
    if (Math.abs(p.y - p.homeY) < snap) p.y = p.homeY;
    place(p); drawGaps(p);
  }
  pics.forEach(place); drawGaps(fox); say();

  // The opening (once, under five seconds, not with "less motion"): the tiles stand a little apart and close up from
  // the middle outwards, the fox hangs aside, is lifted, slides over and snaps in while its figure counts down.
  // Whoever touches the wall takes over at once.
  const CLOSE = 520, STEP = 60, WAIT = 900, SLIDE = 1200, APART = 1.07, LAST = 4;      // ms, ms, ms, ms, factor, cm left before the snap
  let opening = null, tookOver = false;                                 // tookOver: this touch only ended the opening
  function endOpening() {
    if (!opening) return;
    cancelAnimationFrame(opening.frame); opening = null;
    pics.forEach(goHome); drawGaps(fox); fox.el.classList.remove('lifted');
    void wall.offsetWidth;                                              // the last places count before the tiles glide again
    wall.classList.remove('opening');
    live.textContent = touch ? `Überall ${GAP} cm. Tipp ein Bild an.` : `Überall ${GAP} cm. Schieb ein Bild, es rastet ein.`;
  }
  /** Slides most of the way, then the last bit in one quick click: 1 = far, 0 = in place. `left` is the part kept for the snap. */
  function slideAndSnap(t, left) {
    if (t >= 1) return 0;
    if (t < 0.82) { const u = t / 0.82; return 1 - (1 - left) * (u * u * (3 - 2 * u)); }
    const u = (t - 0.82) / 0.18;
    return left * (1 - u) ** 3;
  }
  function startOpening() {
    const cx = X0 + VW / 2, cy = Y0 + VH / 2, off = fox.homeX - fox.x;
    const tiles = pics.map(p => {
      const toX = p.x, toY = p.y, midX = toX + p.w / 2 - cx, midY = toY + p.h / 2 - cy;
      return { p, toX, toY, dx: p === fox ? 0 : midX * (APART - 1), dy: midY * (APART - 1), far: Math.hypot(midX, midY) };
    }).sort((a, b) => a.far - b.far);                                   // the inner ones first: nothing ever overlaps
    const closed = CLOSE + STEP * (tiles.length - 1), slideAt = closed + WAIT;
    const at = ms => {
      tiles.forEach(({ p, toX, toY, dx, dy }, i) => {
        const k = slideAndSnap(Math.max(0, (ms - i * STEP) / CLOSE), 0.25);
        p.x = toX + dx * k; p.y = toY + dy * k;
      });
      if (ms >= slideAt) fox.x = fox.homeX - off * slideAndSnap((ms - slideAt) / SLIDE, LAST / off);
      fox.el.classList.toggle('lifted', ms >= slideAt - 160 && ms < slideAt + SLIDE * 0.86);
      pics.forEach(place);
      if (ms >= closed) drawGaps(fox); else gaps.replaceChildren();
    };
    wall.classList.add('opening');
    live.textContent = 'Ein Bild hängt daneben.';                       // it moves by itself: nothing to do yet
    opening = { frame: 0 };
    at(0);
    let start = 0;
    const tick = now => {
      if (!opening) return;
      start ||= now;
      if (now - start >= slideAt + SLIDE) { wall.classList.add('landed'); return endOpening(); }
      at(now - start);
      opening.frame = requestAnimationFrame(tick);
    };
    const ready = Promise.all(TILES.filter(([what]) => !what.startsWith('var(')).map(([what]) => { const i = new Image(); i.src = picture(what); return i.decode().catch(() => {}); }));
    Promise.race([ready, new Promise(done => setTimeout(done, 1500))]).then(() => { if (opening) opening.frame = requestAnimationFrame(tick); });
    for (const type of ['pointerdown', 'keydown']) wall.addEventListener(type, () => { tookOver = !!opening; endOpening(); }, { capture: true });
  }
  if (!calm) startOpening();

  // A finger scrolls the page; holding a tile still for a moment picks it up (then the page stays put).
  const HOLD = 280, CATCH = 4.5;      // ms; cm: let go this near its place, a picture snaps in
  for (const p of pics) {
    let from = null, down = null, timer = 0, moved = false;
    const pick = e => { from = { px: e.clientX, py: e.clientY, x: p.x, y: p.y }; p.el.classList.add('held'); drawGaps(p); };
    const drop = () => {
      const was = from;
      clearTimeout(timer); from = down = null; p.el.classList.remove('held');
      if (!was || !moved) return;
      const near = Math.abs(p.x - p.homeX) < CATCH && Math.abs(p.y - p.homeY) < CATCH;
      if (near || hits(p)) goHome(p);                                  // two pictures never hang on one another
      drawGaps(p); say();
    };
    p.el.addEventListener('pointerdown', e => {
      if (!e.isPrimary) { for (const o of pics) o.drop(); return; }      // a second finger: zooming, not hanging
      if (e.button) return;
      moved = false; quiet();
      p.el.setPointerCapture(e.pointerId);
      if (e.pointerType !== 'touch') return pick(e);
      down = e; timer = setTimeout(() => { pick(down); navigator.vibrate?.(10); }, HOLD);
    });
    p.el.addEventListener('touchmove', e => { if (from) e.preventDefault(); }, { passive: false });
    p.el.addEventListener('contextmenu', e => { if (from || down) e.preventDefault(); });
    p.el.addEventListener('pointermove', e => {
      if (down && !from && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 8) return drop();
      if (!from) return;
      const k = VW / wall.clientWidth, dx = (e.clientX - from.px) * k, dy = (e.clientY - from.py) * k;
      if (!moved && Math.hypot(dx, dy) < 0.8) return;
      moved = true;
      moveTo(p, from.x + dx, from.y + dy, 1.6);
      say();
    });
    p.drop = drop;
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) p.el.addEventListener(type, drop);
    p.el.addEventListener('click', e => {                              // no dragging needed (WCAG 2.5.7)
      if (moved || tookOver) { moved = tookOver = false; return; }
      quiet();
      if (isOff(p)) goHome(p); else nudge(p);
      drawGaps(p); say();
      if (!e.detail) sayFigures(p);                                    // Enter or space
    });
    p.el.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault(); quiet();
      const { x, y } = p;
      moveTo(p, x + d[0], y + d[1], 0.6);
      if (hits(p)) { p.x = x; p.y = y; place(p); drawGaps(p); }
      say(); sayFigures(p);
    });
  }

  // ---- 2. The wall that builds itself: 6 cm between all pictures, hangers 6 cm under the upper edge ----
  const SALON = [
    ['hiroshige-regen', 95, 30, 46, 66], ['caillebotte-paris', 95, 102, 46, 44], ['monet-seerosen', 147, 30, 74, 70], ['hokusai-welle', 147, 106, 74, 40],
    ['redon-vase', 227, 30, 50, 76], ['kandinsky-pappeln', 227, 112, 50, 34], ['mondrian-komposition', 283, 30, 52, 52], ['morris-kennet', 283, 88, 52, 58],
  ];
  const ROW = [['vangogh-iris', 95, 56, 70, 70], ['redon-strauss', 180, 56, 70, 70], ['monet-pourville', 265, 56, 70, 70]];      // 15 cm apart
  const SOFA = '<g transform="translate(105 170)"><path d="M8 68h5v12H8zM207 68h5v12h-5z" fill="#33261d"/><rect x="14" width="192" height="68" rx="7" fill="#2d6a4f"/><g fill="#4b8369"><rect x="19" y="3" width="59" height="36" rx="5"/><rect x="80.5" y="3" width="59" height="36" rx="5"/><rect x="142" y="3" width="59" height="36" rx="5"/></g><rect x="17" y="35" width="186" height="37" fill="#255a43"/><rect y="18" width="18" height="54" rx="6" fill="#2d6a4f"/><rect x="202" y="18" width="18" height="54" rx="6" fill="#2d6a4f"/></g>';
  const art = ([motif, x, y, w, h]) => `<image data-href="${picture(motif)}" x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" preserveAspectRatio="xMidYMid slice"/>`;
  const sixes = [[144, 63], [224, 65], [280, 56], [144, 124], [224, 128], [280, 120], [118, 99], [184, 103], [252, 109], [309, 85]];      // the middle of each gap

  /** k > 1: a phone. The figures are larger and there are fewer of them. */
  function plan(k) {
    const small = k > 1, size = `style="font-size:${10.5 * k}px"`;
    const six = ([x, y]) => `<g transform="translate(${x} ${y}) scale(${small ? 3.2 : 1.35})"><rect x="-4.6" y="-5" width="9.2" height="10" rx="2.2"/><text y="2.6">6</text></g>`;
    const nail = (x, y, text) => `<g class="g" transform="translate(${x} ${y}) scale(${k})"><rect x="-26" y="-9" width="52" height="18" rx="3.5"/><text y="3.8" style="font-size:10.5px">${text}</text></g>`;
    return `<svg class="plan" viewBox="${small ? '-34 -36 468 296' : '-26 -26 460 286'}"><rect class="wallbg" width="430" height="250"/><path class="floor" d="M0 250H430"/>
      <g class="l s1"><path class="dim" d="M0 -10H430M0 -15v10M430 -15v10M-10 0V250M-15 0h10M-15 250h10M105 160H325M105 155v10M325 155v10"/><text class="dimt" ${size} x="215" y="-15">430 cm</text><text class="dimt" ${size} transform="translate(-15 125) rotate(-90)">250 cm</text><text class="dimt" ${size} x="215" y="152">220 cm</text></g>
      ${SOFA}${SALON.map((p, i) => `<g class="p" style="--i:${i}"><rect class="o" x="${p[1] + 1}" y="${p[2] + 1}" width="${p[3] - 2}" height="${p[4] - 2}"/>${art(p)}</g>`).join('')}
      <g class="l s3 g">${sixes.filter((_, i) => !small || i % 2 && i < 8).map(six).join('')}</g>
      <g class="l s4"><path class="dim" d="M0 112H184M184 112V250"/>${SALON.map(([, x, y, w]) => `<g class="n" transform="translate(${x + w / 2} ${y + 6})"><circle r="4"/><path d="M-7 0H7M0 -7V7"/></g>`).join('')}${nail(small ? 52 : 47, 112, '184 cm')}${nail(184, 210, '138 cm')}</g></svg>`;
  }
  for (const stage of document.querySelectorAll('.stage')) stage.innerHTML = plan(stage.classList.contains('narrow') ? 2.1 : 1);
  const still = pictures => `<svg viewBox="0 0 430 270"><rect y="250" width="430" height="20" fill="#d9c9ab"/>${SOFA}${pictures.map(p => `<rect x="${p[1]}" y="${p[2]}" width="${p[3]}" height="${p[4]}" fill="#26262a"/>${art(p)}`).join('')}</svg>`;
  $('#idea-a').innerHTML = still(SALON); $('#idea-b').innerHTML = still(ROW);
  // The drawings stand at once, their pictures come when one gets near them (an <image> cannot be lazy).
  const drawings = [$('.build'), $('.two')];
  const load = place => { for (const e of place.querySelectorAll('image[data-href]')) { e.setAttribute('href', e.dataset.href); e.removeAttribute('data-href'); } };
  // The wall comes right after the opening and shows its pictures only at step 2: it may wait until it is seen.
  const when = (place, rootMargin) => new IntersectionObserver(([e], watch) => { if (e.isIntersecting) { watch.disconnect(); load(place); } }, { rootMargin }).observe(place);
  when(drawings[0], '0px'); when(drawings[1], '300px');
  const loadAll = () => { drawings.forEach(load); $('.app img').loading = 'eager'; };
  addEventListener('beforeprint', loadAll);                              // paper has no "near"
  // A computer fetches them once the page has settled, so that they are there before somebody prints; a phone saves the data.
  if (innerWidth > 900) addEventListener('load', () => setTimeout(loadAll, 1500));

  const build = $('.build'), parts = [...build.querySelectorAll('li')];
  function step() {
    const line = innerHeight * (innerWidth > 900 ? 0.55 : 0.8);
    let n = '1';
    for (const part of parts) if (part.getBoundingClientRect().top < line) n = part.dataset.n;
    build.dataset.s = n;
  }
  addEventListener('scroll', step, { passive: true }); addEventListener('resize', step); step();
})();

// Prices: CHF in Switzerland and Liechtenstein, in the USA $9.99 / $14.99 / $19.99 plus sales tax,
// elsewhere the same numbers in euros (owner, 21.12.2026). Only the browser's own language setting
// decides; nothing is asked of a server.
const USD = { 9: '$9.99', 15: '$14.99', 19: '$19.99' };
(function prices() {
  const region = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''])
    .map(l => (String(l).split('-')[1] || '').toUpperCase()).find(Boolean);
  if (!region || region === 'CH' || region === 'LI') return;
  const us = region === 'US';
  for (const el of document.querySelectorAll('[data-price]')) el.textContent = us ? USD[el.dataset.price] : `${el.dataset.price} €`;
  const tax = document.getElementById('terms-tax');
  if (tax) tax.hidden = !us;
})();
