// ============================================================
// NOKKOU — the quick menu at the chosen thing (job 109; Zuhause and Gratis, on the computer only)
// ============================================================
// A small toolbar right at what is chosen: what one DOES with it. How it looks and where it is stands in the column. Whatever stands
// here leaves the column (home-blatt.js asks `has`), so nothing is there twice.
//   A picture          Fokus, Kopie, Mehrere, Sperren, Löschen, before them "Offen" where something at it is to be settled
//   Furniture, built in   Fokus, Kopie, Löschen          Several   Alle, Kopie, Sperren, Löschen
//   WandSchnell.has(thing, word)   does this tile stand here now instead of in the column?
//   WandSchnell.sel(thing, word)   a selector for its button, or '' ("Finden" and "Alles" lead there)
//   WandSchnell.place()            something was drawn or moved: it finds its place in the next picture (WandFull.update)
//   WandSchnell.room()             px that "Fokus" keeps free for it above the thing
//   WandSchnell.keep(wall)         what stays chosen through a step back or forth
// It lies on nothing one needs: not on the thing, its corners, the figures, another button or a message; of all places around the thing the one
// that costs least wins, and it stays on its side as long as that is nearly as good. While something is pulled or a figure typed it is away.
// It decides nothing itself: each button calls what the tile, the key or the menu of today calls.
// ============================================================

window.WandSchnell = window.WandSchnell || {};

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const Q = WandSchnell, B = WandBlatt, byId = id => document.getElementById(id), GAP = 10, GONE_MS = 400;

  const HERE = { bild: ['Zoom', 'Kopie', 'Auswählen', 'Sperren', 'Löschen'], moebel: ['Zoom', 'Kopie', 'Löschen'], einbau: ['Zoom', 'Kopie', 'Löschen'], mehrere: ['Alle', 'Kopie', 'Sperren', 'Löschen'] };
  const SIGN = { Zoom: 'focus', Kopie: 'copy', Auswählen: 'cursor', Sperren: 'lock', Löschen: 'trash', Alle: 'for-all', 'Zu klären': 'warning' };
  const ID = { 'bild Kopie': 'hc-copy', 'bild Löschen': 'hc-delete', 'moebel Zoom': 'btn-focus' };      // the ids of the tiles they replace

  // The rail is no thing with a box: its tiles stay in the column.
  const boxless = thing => thing === 'einbau' && WandRoomPage.live() && !WandFocus.thing();
  Q.has = (thing, word) => B.pc() && !!HERE[thing] && HERE[thing].includes(word) && !boxless(thing);
  Q.sel = (thing, word) => { if (!Q.has(thing, word)) return ''; now(); return `#schnell [data-sm="${word}"]`; };
  // On a narrow wall it has no room beside the figure at the ceiling: then it stands over it.
  Q.room = () => (!B.pc() ? 0 : byId('svg-wrapper').clientWidth - WandFull.insets(true).right < 720 ? 108 : 56);
  Q.keep = wall => (wall === state.activeWallId && getEditMode() !== 'zones' ? [...state.selectedFrameIds].filter(id => getFrame(id)) : []);

  const bar = document.createElement('div');
  bar.id = 'schnell'; bar.setAttribute('role', 'toolbar'); bar.inert = true;
  document.body.append(bar);

  // ---- What it is about -------------------------------------------
  /** { kind, key, name, boxes (cm), words } or null. */
  function about() {
    if (!B.pc() || !state || WandHangMode.on() || WandFirst.on || (window.Wand3D && (Wand3D.active || Wand3D.wanted())) || WandBack.want || (WandCrop.openFor && WandCrop.openFor())) return null;
    if (WandRoomPage.live()) {
      const t = B.route() === 'einbau' && WandFocus.thing(), z = WandRoomPage.thing();
      return t ? { kind: 'einbau', key: t.id, name: z ? z.label : 'Treppe', boxes: [t.box], words: z ? HERE.einbau : ['Zoom', 'Löschen'] } : null;
    }
    const kind = WandSelect.on ? 'mehrere' : B.route();
    if (kind === 'moebel') { const z = WandZones.list(state).find(q => q.id === state.ui.selectedZoneId); return z ? { kind, key: z.id, name: z.label, boxes: [z], words: HERE.moebel } : null; }
    const l = kind === 'bild' || kind === 'mehrere' ? getSelectedFrames() : [];
    if (!l.length || (kind === 'bild' && l.length > 1)) return null;
    const open = kind === 'bild' ? points(l[0]) : [];
    return { kind, key: kind === 'bild' ? l[0].id : 'mehrere', name: kind === 'bild' ? WandChecks.title(l[0]) : WandFull.chosenGroup() ? B.TITLE.mehrere() : l.length === 1 ? '1 Bild' : `${l.length} Bilder`,
      boxes: l, words: open.length ? ['Zu klären', ...HERE.bild] : HERE[kind], open, fixed: l.every(f => f.locked) };
  }
  /** What is to be settled at this picture: the same points as on the page "Offen". */
  const points = f => (window.WandWarn && WandWarn._list ? WandWarn.open_().filter(p => p.ids.includes(f.id)) : []);

  // ---- When it is away --------------------------------------------
  let press = null, pulled = false;
  addEventListener('pointerdown', e => { press = bar.contains(e.target) ? null : [e.clientX, e.clientY]; }, true);
  addEventListener('pointermove', e => { if (press && !pulled && e.buttons && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 4) { pulled = true; Q.place(); } }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { press = null; if (pulled) { pulled = false; Q.place(); } }, true);
  let kept = null;                             // a field whose figure is given (Enter) or taken back (Escape): the focus rests there, nobody types
  addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { kept = e.target; Q.place(); } }, true);
  for (const t of ['input', 'focusin']) addEventListener(t, () => { if (kept) { kept = null; Q.place(); } }, true);
  const typing = () => { const a = document.activeElement; return !!a && a !== kept && (a.isContentEditable || (a.matches('input:not([type="range"], [type="checkbox"], [type="radio"], [type="color"], [type="button"]), textarea'))); };
  const rests = () => typing() || (pulled && !state.isPanning) || !!state.marquee || !!(state.drag && state.drag.active) || !!(state.zoneDrag && state.zoneDrag.moved);
  addEventListener('focusin', () => Q.place()); addEventListener('focusout', () => Q.place());

  // ---- What it shows ----------------------------------------------
  let shown = '', drawn = '';
  function draw(w) {
    const on = { Zoom: WandFocus.on, Sperren: w.fixed, Alle: w.boxes.length === state.frames.length };
    const html = w.words.map(t => `<button type="button" data-sm="${t}"${ID[`${w.kind} ${t}`] ? ` id="${ID[`${w.kind} ${t}`]}"` : ''}${t in on ? ` aria-pressed="${!!on[t]}"` : ''}${t === 'Löschen' ? ' class="is-bad"' : t === 'Zu klären' ? ' class="is-open"' : ''} title="${t === 'Zu klären' ? escHtml(w.open.map(p => p.text).join(' ')) : t}">${WandIcons.svg(SIGN[t], 20)}<span>${t}</span></button>`).join('');
    if (html !== drawn) {
      const at = bar.contains(document.activeElement) && document.activeElement.dataset.sm;
      bar.innerHTML = drawn = html;
      roll(at || w.words[0]);
      if (at) (one(at) || bar.firstChild).focus({ preventScroll: true });
    }
    if (bar.getAttribute('aria-label') !== w.name) bar.setAttribute('aria-label', w.name);
  }
  const one = word => bar.querySelector(`[data-sm="${word}"]`);
  /** One stop for Tab, the arrows go from one to the next. */
  const roll = word => { for (const b of bar.children) b.tabIndex = b.dataset.sm === word ? 0 : -1; if (!bar.querySelector('[tabindex="0"]') && bar.firstChild) bar.firstChild.tabIndex = 0; };

  function away() {
    if (bar.contains(document.activeElement) && !keyOf()) document.querySelector('#home-steps [aria-current]')?.focus({ preventScroll: true });
    else if (bar.contains(document.activeElement)) toThing();
    bar.removeAttribute('data-on'); bar.inert = true; shown = '';
  }

  // ---- Where it stands --------------------------------------------
  let side = '', last = null;                  // side: the place it has, for the same thing. last: where it stands at rest
  const over = (a, b, m = 0) => Math.max(0, Math.min(a.r, b.r + m) - Math.max(a.l, b.l - m)) * Math.max(0, Math.min(a.b, b.b + m) - Math.max(a.t, b.t - m));
  const rects = (q, m = 0) => [...document.querySelectorAll(q)].filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => { const r = e.getBoundingClientRect(); return { l: r.left - m, t: r.top - m, r: r.right + m, b: r.bottom + m }; }).filter(r => r.r > r.l && r.b > r.t);

  function now() {
    cancelAnimationFrame(wait); wait = 0;
    const w = about();
    document.documentElement.toggleAttribute('data-schnell-many', !!w && w.kind === 'mehrere');
    if (!w) { if (drawn) { away(); bar.innerHTML = drawn = ''; } else if (!bar.inert) away(); last = null; side = ''; return; }
    draw(w);
    const wrap = byId('svg-wrapper').getBoundingClientRect(), i = WandFull.insets(true), free = { l: wrap.left + i.left - 6, t: Math.max(wrap.top + i.top, WandFull.headEnd() + 4), r: wrap.right - i.right + 6, b: wrap.bottom - i.bottom + 6 };
    const px = q => { const a = toSvg(q.x, q.y), b = toSvg(q.x + q.width, q.y + q.height); return { l: wrap.left + a.x, t: wrap.top + a.y, r: wrap.left + b.x, b: wrap.top + b.y, id: q.id }; };
    const own = w.boxes.map(px), all = { l: Math.min(...own.map(q => q.l)), t: Math.min(...own.map(q => q.t)), r: Math.max(...own.map(q => q.r)), b: Math.max(...own.map(q => q.b)) };
    if (rests() || !own.some(q => Math.min(q.r, free.r) - Math.max(q.l, free.l) > Math.min(8, (q.r - q.l) / 2) && Math.min(q.b, free.b) - Math.max(q.t, free.t) > Math.min(8, (q.b - q.t) / 2))) { away(); return; }      // not to be seen: nobody would know what it is about. An outlet on a long wall is smaller than 8 px
    const g = _wfSeen(), glides = !!(g.x || g.y || g.s);
    const W = bar.offsetWidth, H = bar.offsetHeight, x0 = free.l, x1 = Math.max(x0, free.r - W), y0 = free.t, y1 = Math.max(y0, free.b - H), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wall = px({ x: 0, y: 0, width: state.wall.width, height: state.wall.height }), mid = (all.l + all.r) / 2;
    // While the wall glides nothing on it can be measured where it ends: the figures are asked when it stands.
    const signs = glides ? [] : rects('#wall-svg .focus-figures .focus-figure, #wall-svg :is(.size-corner, .zone-handle), #measure-layer text, #wall-svg .gap-label-click', 3), buttons = rects('.view-more button:not([hidden]), #rp-walk button:not([data-off]), #home-warn, .wand-pool-toast.show, #save-state', 4);
    const things = [...(WandRoomPage.on ? [] : state.frames).map(f => [px(f), 3]), ...WandZones.list(state).filter(z => !WandZones.isArea(z)).map(z => [px(z), 0.3])].filter(([q]) => !own.some(o => o.id === q.id));
    const at = [], put = (name, x, y, rank) => at.push({ name, x: clamp(x, x0, x1), y: clamp(y, y0, y1), rank });
    if (w.kind === 'mehrere') {                                               // it stands still while one ticks more: under the wall, else above it
      const c = (free.l + free.r - W) / 2;
      put('under', c, wall.b + 8, 0); put('low', c, y1, 40); put('over', c, wall.t - H - 8, 60);
      for (const [n, x] of [['l', x0], ['r', x1]]) { put(`under ${n}`, x, wall.b + 8, 80); put(`low ${n}`, x, y1, 90); put(`top ${n}`, x, y0, 110); }
      put('above', mid - W / 2, all.t - H - GAP, 120); put('below', mid - W / 2, all.b + GAP, 130);
    } else {
      const xs = [['', mid - W / 2, 0], ['l', all.l, 30], ['r', all.r - W, 30]];
      signs.forEach((s, k) => xs.push([`s${k}`, s.l - W - 5, 45], [`t${k}`, s.r + 5, 45]));      // beside a figure
      const ys = [['above', all.t - H - GAP, 0], ['below', all.b + GAP, 20], ['wall', wall.t - H - 6, 90], ['floor', wall.b + 6, 100]];
      for (const [n, y, a] of ys) for (const [m, x, b] of xs) put(`${n} ${m}`, x, y, a + b);
      for (const [n, y] of [['middle', (all.t + all.b - H) / 2], ['high', all.t], ['deep', all.b - H], ['top', y0], ['bottom', y1]]) { put(`right ${n}`, all.r + GAP + 4, y, 70); put(`left ${n}`, all.l - W - GAP - 4, y, 75); }
      put('inside', mid - W / 2, Math.min(all.b, free.b) - H - 14, 200);       // it fills everything: inside, at its lower end
      put('corner', x0, y0, 220); put('corner', x1, y0, 220); put('corner', x0, y1, 220); put('corner', x1, y1, 220);
    }
    const cost = c => {
      const r = { l: c.x, t: c.y, r: c.x + W, b: c.y + H }, far = Math.max(0, all.l - r.r, r.l - all.r) + Math.max(0, all.t - r.b, r.t - all.b);
      return c.rank - (c.name === side ? 60 : 0) + (w.kind === 'mehrere' ? 0 : far * 2 + Math.abs(c.x + W / 2 - mid) * 0.12) + own.reduce((n, q) => n + over(r, q, 3) * 8, 0)
        + signs.reduce((n, q) => n + (over(r, q) ? 6000 + over(r, q) * 8 : 0), 0) + buttons.reduce((n, q) => n + (over(r, q) ? 9000 + over(r, q) * 8 : 0), 0)
        + things.reduce((n, [q, much]) => n + over(r, q) * much * 0.05, 0);
    };
    let best = null;
    for (const c of at) { c.cost = cost(c); if (!best || c.cost < best.cost - 0.01) best = c; }
    const fresh = shown !== w.key;
    if (!glides) side = best.name;
    last = { x: Math.round(best.x), y: Math.round(best.y), mx: mid - wrap.left, my: (all.t + all.b) / 2 - wrap.top };
    bar.style.transformOrigin = `${clamp(mid - best.x, 0, W)}px ${best.y < all.t ? '100%' : '0'}`;
    if (fresh) { bar.removeAttribute('data-on'); bar.offsetWidth; }            // another thing: it comes anew there, it does not fly over the wall
    bar.toggleAttribute('data-still', !WandFeel.gliding() || quiet());
    shown = w.key;
    stand(g);
    bar.setAttribute('data-on', ''); bar.inert = false;
    if (glides) wait = requestAnimationFrame(ride);
  }
  /** On its place; while the wall glides, as far off it as the thing itself is seen. */
  function stand(g) {
    bar.style.left = `${Math.round(last.x + g.x + g.s * last.mx)}px`; bar.style.top = `${Math.round(last.y + g.y + g.s * last.my)}px`;
  }
  function ride() {
    wait = 0;
    const g = _wfSeen();
    if (!last || bar.inert) return;
    if (!(g.x || g.y || g.s)) { now(); return; }
    stand(g);
    wait = requestAnimationFrame(ride);
  }
  let wait = 0, soon = 0;
  Q.place = () => { if (!soon) soon = requestAnimationFrame(() => { soon = 0; now(); }); };
  /** After a key or a step back nothing moves by itself. */
  let keyed = 0;
  const quiet = () => performance.now() - keyed < 250;
  addEventListener('keydown', () => { keyed = performance.now(); }, true);
  addEventListener('click', e => { if (e.target.closest?.('#btn-undo, #btn-redo, .wand-pool-toast-action')) keyed = performance.now(); }, true);

  // ---- What the buttons do ----------------------------------------
  /** Another one of this piece, beside it where there is room, else at the nearest free place to the middle. What was measured at the first is not measured at the second. */
  function twin(z) {
    const built = WandRoomPage.live(), n = JSON.parse(JSON.stringify(z)), W = state.wall, taken = WandZones.list(state).map(q => q.label), name = z.label.replace(/ \d+$/, ''), clear = x => x >= -0.01 && x + n.width <= W.width + 0.01 && WandZones.sides({ ...n, x }, W).top >= 0
      && ![...WandZones.list(state).filter(q => !WandZones.isArea(q)), ...(built ? state.frames : [])].some(q => x < q.x + q.width - 0.01 && x + n.width > q.x + 0.01 && n.y < q.y + q.height - 0.01 && n.y + n.height > q.y + 0.01);
    n.id = WandZones.create(z.kind, W).id; delete n.from;
    for (let k = 2; taken.includes(n.label); k++) n.label = `${name} ${k}`;
    n.x = [z.x + z.width + 6, z.x - n.width - 6].find(clear) ?? WandZones.freeX(n, W, state.frames);
    W.zones.push(n);
    state.ui.selectedZoneId = n.id;
    setEditMode('zones');
    if (built) _rpNew(n.id);
    _commitZones();
    if (built) { WandRoomPage.draw(); render(); }
    if (!(built && WandRoomPage.said(n, null))) showRuleToast(n.furniture && !WandZones.builtIn(n) ? 'Kopie steht.' : 'Kopie ist da.');
  }
  const chosenZone = () => WandZones.list(state).find(z => z.id === state.ui.selectedZoneId);
  const ACT = {
    'Zu klären': () => { WandWarn.open(); },
    Zoom: () => { WandFull.look(WandFocus.on ? 'ganz' : 'fokus'); },
    Kopie: k => { if (k === 'moebel' || k === 'einbau') { const z = chosenZone(); if (z) twin(z); } else duplicateSelectedFrames(); },
    Auswählen: () => { const ids = [...state.selectedFrameIds]; WandSelect.start(); _wsSet(ids); },
    Sperren: () => toggleSelectedFramesLocked(),
    Alle: () => { const all = state.frames.map(f => f.id); if (WandSelect.on) _wsSet(all); else for (const id of all) if (!state.selectedFrameIds.has(id)) toggleFrameSelection(id); },
    Löschen: k => {
      if (k === 'moebel') { const z = chosenZone(); deleteZone(z.id); WandImagePool.showUndoToast(`„${z.label}“ ist weg.`, () => undo(), 7000); }
      else if (k === 'einbau') B.TILES.einbau.find(t => t[0] === 'Löschen')[2]();
      else { deleteSelectedFrames(); if (WandSelect.on) _wsSet([]); }
    },
  };
  /** For the menu of phone and tablet (home-menue.js): the same functions. */
  Q.act = (word, kind) => ACT[word](kind);
  let dead = 0;                                // after "Löschen" nothing counts for a moment: the second half of a double click must not take the next thing
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-sm]'), w = b && about(), word = b && b.dataset.sm;
    if (!w || !w.words.includes(word) || performance.now() < dead) return;
    const r = bar.getBoundingClientRect(), text = word === 'Zu klären' && w.open[0].text;
    if (word === 'Löschen') dead = performance.now() + GONE_MS;
    ACT[word](w.kind);
    if (e.detail && !['Sperren', 'Zoom'].includes(word)) WandFull._guard(r, word === 'Löschen' ? GONE_MS : WandFull.TURN_MS);      // what lies there now is not meant by a second click
    B.sync(); now();
    if (text) [...document.querySelectorAll('#warn-page .warn-row')].find(q => q.textContent === text)?.focus({ preventScroll: false });
  });
  bar.addEventListener('pointerdown', e => e.preventDefault());                // the focus stays on the wall: a click is no walk with Tab
  bar.addEventListener('dblclick', e => e.stopPropagation());

  // ---- By key -----------------------------------------------------
  const keyOf = () => { const w = about(); return w && w.boxes[0] && document.querySelector(`#wall-svg :is(.frame-key, .zone-key)[data-key-for="${CSS.escape(w.boxes[0].id || w.key)}"]`); };
  const toThing = () => { const k = keyOf(); if (k) k.focus({ preventScroll: true }); return !!k; };
  addEventListener('keydown', e => {
    if (bar.inert) return;
    if (!bar.contains(e.target)) {
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && e.target === keyOf()) { e.preventDefault(); e.stopImmediatePropagation(); (bar.querySelector('[tabindex="0"]') || bar.firstChild).focus({ preventScroll: true }); }
      return;
    }
    const l = [...bar.children], i = l.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
    if (to !== undefined) { const b = l[(to + l.length) % l.length]; roll(b.dataset.sm); b.focus({ preventScroll: true }); }
    else if (e.key === 'Escape') toThing();
    else if (e.key === 'Tab') { if (!toThing() || !e.shiftKey) return; }       // back to the thing; onward from the thing, as if the menu were a part of it
    else if (!/^Arrow/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  document.addEventListener('blatt', Q.place);
  addEventListener('resize', Q.place);
  if (window.ResizeObserver) new ResizeObserver(Q.place).observe(byId('svg-wrapper'));
  // The window became a computer's or is none any more: the tiles come and go.
  matchMedia(B.PC).addEventListener('change', () => { now(); B.redraw(); B.sync(); render(); });
  B.redraw();                                  // they were drawn before this file was there
  B.sync();
  now();
})();
