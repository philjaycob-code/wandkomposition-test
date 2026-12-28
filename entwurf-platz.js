/* Entwurf: Die Wand steht in Messen, Gestalten und Hängen am selben Ort. Liegt über der echten App, ändert keine Datei. */
(function () {
  const SHEET = 224, G = 10, D = document;
  let on = true, stay = null, room = 0, low = 0;
  const was = { fit: WandFull.fit, enter: WandRoomPage.enter, leave: WandRoomPage.leave, render: WandHangMode.render };
  const barTop = () => { const b = D.getElementById('home-dock'); if (b && b.checkVisibility()) low = innerHeight - b.getBoundingClientRect().top; return innerHeight - (low || 62); };
  const colLeft = () => { const r = D.getElementById('room-page'), q = r && r.checkVisibility() && r.getBoundingClientRect(); if (q && q.width > 100 && q.left > 100) room = innerWidth - q.left; return innerWidth - (room || (innerHeight <= 500 ? Math.round(Math.min(400, innerWidth * 0.58)) : 399)); };
  // Ein Ort für alle drei: über dem Blatt (hoch) oder neben der Spalte (quer), ob Blatt und Spalte gerade offen sind oder nicht.
  function place(box) {
    const w = D.getElementById('svg-wrapper').getBoundingClientRect(), head = D.querySelector('.app-header').getBoundingClientRect().bottom - w.top, side = WandFull.sideways();
    const top = head + 8, left = 14, right = side ? colLeft() - w.left - 14 : w.width - 14, end = side ? w.height - 14 : barTop() - SHEET - w.top - G;
    const s = Math.min((right - left) / box.width, (end - top) / box.height), h = box.height * s, bar = 64, free = end - top - h;
    const y = top + (free > bar ? (free - bar) / 2 : 0);                     // die kleine Leiste eines gewählten Bilds hat ihren Platz schon
    return { pxPerCm: s, zoom: 1, panX: left + (right - left - box.width * s) / 2 - box.x * s, panY: y - box.y * s, userAdjusted: false };
  }
  WandFull.fit = function (box) { if (!on) return was.fit.call(this, box); return stay ? { ...stay } : place(box); };
  // Wer näher herangegangen ist, bleibt dort.
  const held = f => function (...a) { const v = state.view; if (on && v.userAdjusted && !(window.WandFocus && WandFocus.on)) stay = { ...v }; try { return f.apply(this, a); } finally { stay = null; } };
  WandRoomPage.enter = held(was.enter); WandRoomPage.leave = held(was.leave);
  // Hängen: beim Wechsel derselbe Ort. Erst wenn die Arbeit am Bild beginnt, macht die Wand den grossen Zahlen Platz (nur hoch).
  const START = ['fastener', 'hook', 'hookForm', 'leveling', 'nothing', 'missing', 'width', 'place'];
  let waits = false;
  WandHangMode.render = function (...a) {
    const root0 = D.getElementById('hang-mode'), old = root0 && root0.querySelector('.hm-wall') && root0.dataset.platz !== undefined ? root0.querySelector('.hm-wall').getBoundingClientRect() : null;
    const r = was.render.apply(this, a); if (!on) return r;
    const root = D.getElementById('hang-mode'), svg = root && root.querySelector('.hm-svg'), s = WandHangMode._screen; if (!svg) { if (root) { root.removeAttribute('data-platz'); root.style.cssText = ''; } return r; }
    const side = WandFull.sideways(), first = !old;
    if (first) waits = !side && !START.includes(s.kind);
    const still = side || waits || START.includes(s.kind);
    root.dataset.platz = side ? 'quer' : still ? 'hoch' : 'arbeit';
    if (still) {
      const v = place({ x: 0, y: 0, width: state.wall.width, height: state.wall.height }), k = v.pxPerCm, vb = svg.viewBox.baseVal, wr = D.getElementById('svg-wrapper').getBoundingClientRect(), o = root.getBoundingClientRect();
      Object.assign(svg.style, { position: 'absolute', maxHeight: 'none', left: `${wr.left + v.panX + vb.x * k - o.left}px`, top: `${wr.top + v.panY + vb.y * k - o.top}px`, width: `${vb.width * k}px`, height: `${vb.height * k}px` });
      root.style.setProperty('--platz', `${Math.round(wr.top + v.panY + state.wall.height * k - o.top + 14)}px`);
      root.style.setProperty('--spalte', `${innerWidth - colLeft()}px`);
    }
    if (waits) {
      const b = root.querySelector('.hm-body'), it = s.item, n = it ? (it.f ? it.f.name : it.name) : '';
      b.innerHTML = `<h1>${n ? 'Weiter mit ' + escHtml(n) + '.' : 'Weiter, wo du warst.'}</h1><div class="hm-foot"><button type="button" class="is-main" id="platz-weiter">Weiter</button></div>`;
      b.querySelector('button').onclick = e => { e.stopPropagation(); waits = false; WandHangMode.render('.is-main'); };
    }
    if (old && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const now = svg.querySelector('.hm-wall').getBoundingClientRect(), o = svg.getBoundingClientRect(), z = old.width / now.width;
      if (Math.abs(z - 1) > .01 || Math.abs(old.top - now.top) > 1 || Math.abs(old.left - now.left) > 1) { svg.style.transformOrigin = '0 0'; svg.animate([{ transform: `translate(${old.left - o.left - z * (now.left - o.left)}px, ${old.top - o.top - z * (now.top - o.top)}px) scale(${z})` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)' }); }
    }
    return r;
  };
  const css = D.createElement('style'); css.textContent = `
html[data-app="home"] #hang-mode[data-platz="hoch"] { grid-template: "view" var(--platz) "top" auto "body" minmax(0, 1fr) / minmax(0, 1fr); }
html[data-app="home"] #hang-mode[data-platz="hoch"] .hm-body { padding-top: 0; }
html[data-app="home"] #hang-mode[data-platz="hoch"] h1 { font-size: 22px; margin: 6px 0 4px; }
html[data-app="home"] #hang-mode[data-platz="hoch"] .hm-body > p:not(.hm-caution, .hm-error, .hm-where) { font-size: 15px; line-height: 1.35; margin: 2px 0; }
html[data-app="home"] #hang-mode[data-platz="hoch"] .hm-choices { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; margin-top: 10px; }
html[data-app="home"] #hang-mode[data-platz="hoch"] .hm-choices button { min-height: 60px; font-size: 16px; padding: 4px; white-space: nowrap; }
@media (max-width: 350px) { html[data-app="home"] #hang-mode[data-platz="hoch"] .hm-choices button { font-size: 15px; } html[data-app="home"] #hang-mode[data-platz="hoch"] h1 { font-size: 20px; } }
@media (orientation: landscape) { html[data-app="home"] #hang-mode[data-platz="quer"] { grid-template-columns: minmax(0, 1fr) var(--spalte); } }`;
  D.head.append(css);
  window.Platz = { set(v) { on = v; WandFull.settle(); if (WandHangMode.on()) WandHangMode.render(); }, get on() { return on; } };
  WandFull.settle();
})();
