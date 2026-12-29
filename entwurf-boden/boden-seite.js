// Entwurf: Register «Wand | Boden» auf der Seite «Aussehen» der Wand.
window.BodenSeite = (() => {
  const B = window.Boden3D, ic = (n, g) => WandIcons.svg(n, g);
  const Q = { reg: 'wand', eigen: false, je: {} };
  const tonNr = art => { const w = Q.je[art]; return w === undefined ? 0 : w; };                    // Zahl: fertiger Ton, Text: eigener
  const ton = art => { const w = tonNr(art); return typeof w === 'string' ? w : B.ART[art].toene[w][1]; };
  const setze = () => window.Wand3D?.view?.boden?.(B.wahl.art, ton(B.wahl.art));
  const zeige = () => { if (!Wand3D.active) document.getElementById('btn-wall-3d').click(); };
  const reiter = () => `<div class="bo-tabs" role="tablist" aria-label="Aussehen" style="--at:${Q.reg === 'boden' ? 1 : 0}"><i></i>${[['wand', 'Wand', 'roller'], ['boden', 'Boden', 'layers']].map(([k, t, i]) => `<button type="button" role="tab" data-boden-reg="${k}" aria-selected="${Q.reg === k}">${ic(i, 18)}<span>${t}</span></button>`).join('')}</div>`;
  const html = () => { const a = B.wahl.art, w = tonNr(a), t = B.ART[a].toene;
    return `<div class="bo-arten" role="group" aria-label="Boden">${Object.keys(B.ART).map(k => `<button type="button" class="bo-art" data-boden-art="${k}" aria-pressed="${k === a}"><img src="${BodenKacheln[k][typeof tonNr(k) === 'number' ? tonNr(k) : 0]}" alt=""><span>${k}</span></button>`).join('')}</div>
      <div class="bo-toene" role="group" aria-label="Ton">${t.map(([n, h], i) => `<button type="button" class="or-dot" data-boden-ton="${i}" aria-label="${n}" title="${n}" aria-pressed="${i === w}"><i style="--c:${h || '#c9ad86'}"></i></button>`).join('')}<button type="button" class="or-dot is-own" data-boden-ton="eigen" aria-label="Eigener Farbcode" title="Eigener Farbcode" aria-pressed="${typeof w === 'string'}"><i${typeof w === 'string' ? ` style="--c:${w}"` : ''}>${typeof w === 'string' ? '' : ic('plus', 20)}</i></button></div>
      <h3 class="or-h" role="status">${a}, ${typeof w === 'string' ? 'eigene Farbe' : t[w][0]}</h3>`; };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-boden-reg],[data-boden-art],[data-boden-ton]'); if (!b) return; const d = b.dataset;
    if (d.bodenReg) { Q.reg = d.bodenReg; if (Q.reg === 'boden') zeige(); }
    else if (d.bodenArt) { B.wahl.art = d.bodenArt; setze(); }
    else if (d.bodenTon === 'eigen') { Q.eigen = true; WandOrt.page('eigen'); return; }
    else { Q.je[B.wahl.art] = +d.bodenTon; setze(); }
    WandOrt.draw();
  });
  // In 3D rückt der Raum über das offene Blatt, sonst liegt der Boden darunter.
  let h = null;
  const takt = () => { requestAnimationFrame(takt);
    const st = document.getElementById('wall3d-stage'), bl = document.getElementById('blatt'); if (!st || !Wand3D.active || !Wand3D.view) { if (st && h !== null) { st.style.height = ''; h = null; } return; }
    const v = st.parentElement.getBoundingClientRect(), auf = bl && !bl.hidden && bl.checkVisibility() ? bl.getBoundingClientRect() : null;
    const ziel = auf && Math.abs(auf.left + auf.width / 2 - innerWidth / 2) < 60 && document.documentElement.dataset.handy ? Math.max(180, Math.min(v.height, auf.top - v.top + 28)) : v.height;
    if (h === null) h = v.height; if (Math.abs(h - ziel) < 0.5) { if (h === v.height) { if (st.style.height) { st.style.height = ''; Wand3D.view.resize(); } } return; }
    h = matchMedia('(prefers-reduced-motion: reduce)').matches ? ziel : h + (ziel - h) * 0.24; if (Math.abs(h - ziel) < 1) h = ziel;
    st.style.height = h + 'px'; Wand3D.view.resize(); };
  addEventListener('load', () => requestAnimationFrame(takt));
  const eigen = { an: () => Q.eigen && Q.reg === 'boden', wert: () => ton(B.wahl.art) || '#c9ad86', setze: hex => { Q.je[B.wahl.art] = hex; setze(); } };
  return { Q, reiter, html, eigen };
})();
