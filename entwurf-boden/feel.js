// ============================================================
// WANDKOMPOSITION — feel: one motion for the whole app
// ============================================================
// Three motions, as CSS variables in style.css (":root" --feel-*):
//   fast    120 ms   things that answer a touch
//   normal  220 ms   things that appear or go
//   spring  ≤ 300 ms a soft overshoot, for what lands (linear() curve)
// Only transform and opacity move. Every motion can be cut off midway
// (the Web Animations API cancels the last one on an element before the
// next). With "Bewegung reduzieren" (prefers-reduced-motion) nothing moves
// or springs: things only fade. Frequent handgriffe stay still: undo, a
// tool switch, arrow keys never call this file.
//
//   WandFeel.tick()     a short tick where the device can (Android); never
//                       on an iPhone, Apple does not let web pages do it
//   WandFeel.pop(el)    something new lands: grows in with the spring
//   WandFeel.flash(el)  something to notice: a short brightening
//   WandFeel.fade(el)   something large comes over what stands there (3D)
//   WandFeel.reduced()  true with "Bewegung reduzieren"
//
// Gliding (job 27, G1; only Zuhause and Gratis). The state is final at once;
// the motion is only an offset on top that runs to zero, played by the
// browser. Its end never changes the state of the app.
//   WandFeel.glide(el, add, opts)   from where it is SEEN, `add` px further off, to its place
//   WandFeel.go(el, to, end)        something leaves: closed already, only its picture goes
//   WandFeel.hold(el, at)           freeze where it is seen, or follow the finger
//   WandFeel.way(from, vel)         the offsets such a glide passes, before it begins
//   WandFeel.change(els, act)       measure, change once, measure, glide the difference
//   WandFeel.track()                the speed of a finger
//   WandFeel.finish()               everything to its end (print, hidden page, tests)
//   WandFeel.gliding(on)            the switch; ?glide=0 in the address turns it
//                                   off, and with ?test=1 only ?glide=1 turns it on
//
// Rules in docs/DESIGN.md, "Bewegung".
// ============================================================

window.WandFeel = (function () {
  const root = document.documentElement;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
  const ms = name => parseFloat(getComputedStyle(root).getPropertyValue(`--feel-${name}`)) || { fast: 120, normal: 220, 'spring-ms': 300, glide: 460 }[name];
  const spring = () => getComputedStyle(root).getPropertyValue('--feel-spring').trim() || 'cubic-bezier(.2, 1.2, .3, 1)';
  const ease = () => getComputedStyle(root).getPropertyValue('--feel-ease').trim() || 'cubic-bezier(.2, 0, 0, 1)';
  const last = new WeakMap();                                   // element → its running animation

  /** Run one animation on an element, cancelling the one before; a browser without linear() gets the plain ease. */
  function run(el, frames, opts) {
    if (!el || !el.animate) return null;
    drop(el);
    const was = last.get(el);
    if (was) was.cancel();
    if (el instanceof SVGElement) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; }
    let a;
    try { a = el.animate(frames, opts); } catch (e) { a = el.animate(frames, { ...opts, easing: ease() }); }
    last.set(el, a);
    a.addEventListener('finish', () => { if (last.get(el) === a) last.delete(el); });
    return a;
  }

  // ---- Gliding ----
  const glides = new Map();                                     // element → its glide, or the place it is held at
  const STEPS = 46, DAMP = 7.636;                               // a spring that never swings over: 95 % of the way after 62 % of the time
  const asked = new URLSearchParams(location.search);
  let wanted = asked.has('glide') ? asked.get('glide') !== '0' : asked.get('test') !== '1';
  const home = () => root.dataset.app === 'home';
  const moves = () => wanted && !WandFeel.still && home() && !reduced() && document.visibilityState !== 'hidden';

  /** The look of an offset: x and y in px, o = opacity beyond 1 (-1 is invisible). */
  const look = o => ({ ...('x' in o || 'y' in o ? { transform: `translate(${o.x || 0}px, ${o.y || 0}px)` } : {}), ...('o' in o ? { opacity: Math.min(1, Math.max(0, 1 + o.o)) } : {}) });

  /** Place and speed (per second) of one channel at `t` seconds; exactly zero at the end `T`. */
  function spot(c, t, T) {
    const w = DAMP / T, e = Math.exp(-w * t), rest = (c.a + c.b * T) * Math.exp(-DAMP);
    return { p: (c.a + c.b * t) * e - rest * (t / T) ** 2, v: (c.b - w * (c.a + c.b * t)) * e - 2 * rest * t / (T * T) };
  }

  /** One channel that begins `a` away from its place with the speed `v` (per second). */
  function channel(a, v, T) {
    const b = v + DAMP / T * a;
    return { a, b: a * b < 0 ? 0 : b };                         // too fast for the way left: it would swing over
  }

  /** All offsets a glide to its place passes that begins at `from` with the speed `vel`: for whoever must know the way before it begins. */
  function way(from, vel) {
    const T = ms('glide') / 1000, ch = Object.keys(from).map(k => [k, channel(from[k], (vel && vel[k]) || 0, T)]);
    return Array.from({ length: STEPS + 1 }, (_, i) => Object.fromEntries(ch.map(([k, c]) => [k, i === STEPS ? 0 : spot(c, i / STEPS * T, T).p])));
  }

  /** Where an element is seen now, as an offset to its place, with its speed: { x: { p, v }, … }. */
  function seen(el) {
    const g = glides.get(el), out = {};
    if (!g) return out;
    if (g.held) { for (const k in g.held) out[k] = { p: g.held[k], v: 0 }; return out; }
    const t = Math.min(g.T, Math.max(0, (g.a.currentTime || 0) / 1000)), at = t / g.T * STEPS, i = Math.min(STEPS - 1, Math.floor(at));
    for (const k in g.ch) {
      const p = n => (n >= STEPS ? 0 : spot(g.ch[k], n / STEPS * g.T, g.T).p);       // between two steps the browser goes straight
      out[k] = { p: g.to[k] + p(i) + (p(i + 1) - p(i)) * (at - i), v: spot(g.ch[k], t, g.T).v };
    }
    return out;
  }

  /** Take the glide off an element; its `end` hears once whether it got there. */
  function drop(el, there = false) {
    const g = glides.get(el);
    if (!g) return;
    glides.delete(el);
    if (g.going) { el.inert = false; delete el.dataset.feelGoing; }
    if (g.end) g.end(there);
    if (g.a) g.a.cancel();
  }

  /**
   * Glide from where the element is seen, plus `add`, to its place (or to `to`, an offset from it).
   * A glide that is running is taken over with its speed; `vel` (px per second) is the finger's instead.
   * `show` turns the offsets into styles; `end(there)` runs exactly once: true at the end, false when
   * another motion took the element over. Switched off or reduced: there at once.
   * `drawn`: the element was just drawn anew and is large (the wall): it stands where it is seen until that is on the screen, then its time begins. The first
   * drawing can take longer than a frame, and a glide that runs meanwhile is seen as a jump.
   */
  function glide(el, add = {}, { vel, to = {}, show, end, going, drawn } = {}) {
    if (!el || !el.animate) { if (end) end(true); return null; }
    const from = seen(el), T = ms('glide') / 1000, ch = {}, aim = {};
    show = show || (glides.get(el) || {}).show || look;
    let far = false;
    for (const k of new Set([...Object.keys(from), ...Object.keys(add), ...Object.keys(to), ...Object.keys(vel || {})])) {
      aim[k] = to[k] || 0;
      const a = (from[k] ? from[k].p : 0) + (add[k] || 0) - aim[k], v = vel ? vel[k] || 0 : from[k] ? from[k].v : 0;
      ch[k] = channel(a, v, T);
      if (Math.abs(a) > 0.0005 || Math.abs(v) > 0.01) far = true;
    }
    drop(el);
    const was = last.get(el);
    if (was) { was.cancel(); last.delete(el); }
    if (!far || !moves()) { if (end) end(true); return null; }
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
      const o = {};
      for (const k in ch) o[k] = aim[k] + (i === STEPS ? 0 : spot(ch[k], i / STEPS * T, T).p);
      return show(o);
    });
    const a = el.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'forwards' });
    const g = { a, ch, T, to: aim, show, end, going };
    glides.set(el, g);
    if (going) { el.inert = true; el.dataset.feelGoing = ''; }
    if (drawn && !vel) {
      const begin = () => { if (glides.get(el) === g && a.playState === 'paused' && a.currentTime === 0) a.play(); };
      a.pause(); a.currentTime = 0;
      let was = 0, n = 0;                                       // from the third frame on, once two follow each other without a pause: some browsers paint in the background and stop a frame later
      const frame = t => { if (n++ > 1 && t - was < 50) begin(); else { was = t; requestAnimationFrame(frame); } };
      requestAnimationFrame(frame); setTimeout(begin, 400);
    }
    a.addEventListener('finish', () => { if (glides.get(el) === g) drop(el, true); });
    return a;
  }

  /** Freeze an element where it is seen, or put it `at` an offset (it follows a finger, also with "Bewegung reduzieren"). */
  function hold(el, at, show) {
    if (!el || !el.animate || !home()) return null;
    const o = {}, now = seen(el), old = glides.get(el);
    for (const k in now) o[k] = now[k].p;
    Object.assign(o, at);
    show = show || (old && old.show) || look;
    if (old && old.held) { old.held = o; old.show = show; old.a.effect.setKeyframes([show(o), show(o)]); return o; }
    drop(el);
    const was = last.get(el);
    if (was) { was.cancel(); last.delete(el); }
    const a = el.animate([show(o), show(o)], { duration: 1, fill: 'both' });
    a.pause();
    glides.set(el, { a, held: o, show });
    return o;
  }

  const finish = () => { for (const el of [...glides.keys()]) drop(el, true); };
  addEventListener('beforeprint', finish);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') finish(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { if (e.matches) finish(); });

  return {
    reduced,
    glide, hold, finish, way,
    /** Off with its motion: it stands at its place. */
    stop(el) { drop(el); },
    /** Where it is seen: { x: { p, v }, … }, empty when it stands at its place. */
    seen,
    /** Something leaves: its state is closed already and it takes no tap; `end` clears it away. */
    go(el, to, end, opts) { return glide(el, {}, { ...opts, to, end, going: true }); },
    /** Measure, change once, measure: every element glides from its old place to its new one. */
    change(els, act, opts) {
      const list = [...els], was = moves() ? list.map(el => el.getBoundingClientRect()) : null, out = act();
      if (was) list.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (el.isConnected && r.width && was[i].width) glide(el, { x: was[i].left - r.left, y: was[i].top - r.top }, opts);
      });
      return out;
    },
    /** The speed of a finger in px per second, from its last 80 ms; a finger that rested before it let go has none. */
    track() {
      let l = [];
      return {
        add(x, y, t = performance.now()) { l.push({ x, y, t }); l = l.filter(p => t - p.t <= 80); },
        speed(t = performance.now()) {
          const p = l.filter(q => t - q.t <= 80), a = p[0], b = p[p.length - 1];
          return p.length < 2 || b.t - a.t < 8 ? { x: 0, y: 0 } : { x: (b.x - a.x) / (b.t - a.t) * 1000, y: (b.y - a.y) / (b.t - a.t) * 1000 };
        },
      };
    },
    /** The switch for all gliding; without a value it only answers. */
    still: false,                                               // the browser glides itself (the back gesture, home-zurueck.js): nothing of ours on top of it
    wanted: () => wanted && !WandFeel.still && home(),                             // also with "Bewegung reduzieren", for what only fades
    gliding(on) { if (on !== undefined) { wanted = !!on; if (!wanted) finish(); } return moves(); },
    /** A short tick where the device can; nothing on an iPhone and nothing without vibration. */
    tick() {
      if (ios || reduced() || typeof navigator.vibrate !== 'function') return false;
      try { return navigator.vibrate(8); } catch (e) { return false; }
    },
    /** Something new lands: from a little smaller, with the spring. Reduced: it only fades in. */
    pop(el) {
      return reduced()
        ? run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('normal'), easing: 'linear' })
        : run(el, [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms('spring-ms'), easing: spring() });
    },
    /** H5: something goes back to its place, from (dx, dy) px away. Heavy (H10): the full 300 ms and a calmer ease,
     *  light: quicker. `size`: it was that many times as wide and high, [w, h]. Reduced: it is simply there. */
    fly(el, dx, dy, heavy, size) {
      return reduced() ? null
        : run(el, [{ transform: `translate(${dx}px, ${dy}px)${size ? ` scale(${size[0]}, ${size[1]})` : ''}` }, { transform: `translate(0, 0)${size ? ' scale(1, 1)' : ''}` }], heavy ? { duration: ms('spring-ms'), easing: ease() } : { duration: ms('normal'), easing: spring() });
    },
    /** Something large comes over what stands there: it only fades in, nothing moves, also with "Bewegung reduzieren". */
    fade(el) { return run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('normal'), easing: 'linear' }); },
    /** Something to notice: brightens and settles, without moving. */
    flash(el) {
      return run(el, [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: ms(reduced() ? 'normal' : 'spring-ms'), easing: ease() });
    },
    /** The durations in ms, for code that animates by itself (sheets, the camera). */
    ms,
  };
})();
