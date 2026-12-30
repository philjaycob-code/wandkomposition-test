/* Entwurf 117b: der Wechsel als eine Bewegung. Liegt über entwurf-mehr.js und ändert nur, was sich zwischen zwei Zuständen bewegt.
   Immer vom sichtbaren Stand aus (getBoundingClientRect), darum lenkt jeder Tipp mitten in der Bewegung um. */
(() => {
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], AUF = 'cubic-bezier(.32,.72,0,1)', OUT = 'cubic-bezier(.23,1,.32,1)', still = matchMedia('(prefers-reduced-motion:reduce)');
const modi = $('#modi'), fuss = $('#fuss'), blatt = $('#blatt'), seiten = $('#seiten'), griff = $('#griff');
document.head.insertAdjacentHTML('beforeend', `<style>
#modi{position:relative;isolation:isolate}#modi [aria-current=true]{background:none}#modi button{transition:color 220ms ease,scale 160ms var(--out)}
#modi>i,#fuss>i{position:absolute;z-index:-1;corner-shape:superellipse(1.4);pointer-events:none}
#modi>i{top:0;height:44px;border-radius:15px;background:var(--pick)}
#fuss>i{top:5px;bottom:5px;border-radius:17px;background:var(--on);opacity:0;transition:opacity 160ms ease}#fuss>i[data-da]{opacity:1}
#fuss .i[data-an]:not(.voll){background:none}
.geist{position:absolute;pointer-events:none;margin:0!important}
#tempo{position:fixed;z-index:70;left:50%;translate:-50% 0;top:calc(60px + env(safe-area-inset-top));display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;background:#141a16;border-radius:12px}#fuss .i.voll{transition:scale 160ms var(--out)}#tempo button{font-family:'Instrument Sans',system-ui,sans-serif;min-height:34px;padding:0 14px;border-radius:9px;color:#f3eee1;font-size:14px;font-weight:600}#tempo [aria-pressed=true]{background:#f3eee1;color:#141a16}
</style>`);
const alt = document.createElement('div'); alt.style.cssText = 'position:absolute;inset:0 0 62px;overflow:hidden;pointer-events:none'; blatt.append(alt); /* hier geht das Alte weg, nie über der Reihe unten */
const pm = document.createElement('i'), pf = document.createElement('i'); modi.append(pm); fuss.append(pf);
const knoepfe = () => [...modi.querySelectorAll('button')], plaetze = () => [...fuss.children].filter(e => e !== pf && !e.classList.contains('geist'));
let meine = [], tempo = 1;
const lauf = (e, k, o) => { const a = e.animate(k, o); meine.push(a); return a; };
const fest = () => { const c = knoepfe().find(b => b.getAttribute('aria-current') === 'true'); if (c) { pm.style.left = c.offsetLeft + 'px'; pm.style.width = c.offsetWidth + 'px'; } const a = plaetze().find(b => b.hasAttribute('data-an') && !b.classList.contains('voll')); if (a) { pf.style.left = a.offsetLeft + 'px'; pf.style.width = a.offsetWidth + 'px'; } pf.toggleAttribute('data-da', !!a); return [c, a]; };
const nr = (l, f) => l.findIndex(f);
const ort = e => { const q = e.getBoundingClientRect(), b = blatt.getBoundingClientRect(); return { x: q.left - b.left, y: q.top - b.top, w: q.width, h: q.height, roll: e.scrollTop }; };
function stand() {
  const s = seiten.querySelector('.s:not(.geist)'), r = e => e.getBoundingClientRect();
  return { k: knoepfe().map(r), pm: r(pm), pf: r(pf), da: pf.hasAttribute('data-da'), modus: nr(knoepfe(), b => b.getAttribute('aria-current') === 'true'), platz: nr(plaetze(), b => b.hasAttribute('data-an')),
    f: plaetze().map(e => ({ key: e.dataset.key, wort: e.textContent, e, x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })), s, sr: s && s.dataset.r, kl: s?.classList.contains('kl'), so: s && ort(s), g: griff.hidden ? null : griff.cloneNode(true), go: ort(griff) };
}
const geist = (e, o, in_, keys, d) => { const g = e.cloneNode(true); if (g.id !== 'griff') g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(q => q.removeAttribute('id')); g.classList.add('geist'); g.inert = true; g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' }); in_.append(g); if (o.roll) g.scrollTop = o.roll; g.animate(keys, { duration: d, easing: 'ease', fill: 'forwards' }).onfinish = () => g.remove(); return g; };
function wechsle(v) {
  meine.forEach(a => a.cancel()); meine = []; const [c, a] = fest();
  if (still.matches) return;
  const m = nr(knoepfe(), b => b === c), modusNeu = m !== v.modus, p = nr(plaetze(), b => b.hasAttribute('data-an'));
  const n = pm.getBoundingClientRect(), bw = Math.abs(n.left - v.pm.left) + Math.abs(n.width - v.pm.width) > 1;
  if (bw) { /* oben: Fläche gleitet, die Zeichen rücken mit */
    lauf(pm, [{ transform: `translateX(${v.pm.left - n.left}px)`, width: v.pm.width + 'px' }, { transform: 'none', width: n.width + 'px' }], { duration: 340, easing: AUF });
    knoepfe().forEach((b, i) => { const x = v.k[i].left - b.getBoundingClientRect().left; if (Math.abs(x) > .5) lauf(b, [{ transform: `translateX(${x}px)` }, { transform: 'none' }], { duration: 340, easing: AUF }); });
    if (modusNeu) { const w = c.querySelector('span'); lauf(w, [{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 220, delay: 90, fill: 'backwards', easing: OUT }); }
  }
  if (a && v.da) { const q = pf.getBoundingClientRect(), x = v.pf.left - q.left; if (Math.abs(x) > .5) lauf(pf, [{ transform: `translateX(${x}px)`, width: v.pf.width + 'px' }, { transform: 'none', width: q.width + 'px' }], { duration: 300, easing: AUF }); }
  plaetze().forEach((e, i) => { const o = v.f[i]; if (!o || o.key === e.dataset.key || o.wort === e.textContent) return; /* unten: ein Zeichen wird zum nächsten */
    e.getAnimations().forEach(q => q instanceof CSSTransition || q.cancel());
    geist(o.e, o, fuss, [{ opacity: 1, scale: 1, filter: 'blur(0)' }, { opacity: 0, scale: .8, filter: 'blur(4px)' }], 190);
    lauf(e, [{ opacity: 0, scale: .8, filter: 'blur(4px)' }, { opacity: 1, scale: 1, filter: 'blur(0)' }], { duration: 260, delay: i * 18, fill: 'backwards', easing: OUT }); });
  const s = seiten.querySelector('.s:not(.geist)');
  if (s && v.s && s !== v.s && s.dataset.r !== v.sr) { /* der Inhalt kommt aus der Richtung des Tipps */
    const kl = s.classList.contains('kl'), r = modusNeu ? Math.sign(m - v.modus) : !kl && !v.kl && p >= 0 && v.platz >= 0 ? Math.sign(p - v.platz) : 0, x = r * 26, y = r ? 0 : 10;
    if (v.s.textContent.trim()) geist(v.s, v.so, alt, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-x}px 0` }], 110);
    if (v.g && griff.hidden) { geist(v.g, v.go, alt, [{ opacity: 1 }, { opacity: 0 }], 120); }
    const titel = v.g && !griff.hidden && v.g.querySelector('h2')?.textContent === $('#griff h2').textContent;
    for (const e of [s, griff]) e.getAnimations().forEach(q => q instanceof CSSTransition || q.cancel()); /* kein leeres Blatt: Altes und Neues überlappen, ein gleicher Titel steht still */
    lauf(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 55, fill: 'backwards', easing: OUT }); if (!titel && !griff.hidden) lauf(griff, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: OUT });
    lauf(s, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 320, easing: AUF });
  }
}
let vor = null;
const merke = () => { if (vor) return; vor = stand(); requestAnimationFrame(() => { const v = vor; vor = null; wechsle(v); if (tempo !== 1) document.getAnimations().forEach(a => { if (a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity) a.playbackRate = tempo; }); }); };
for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, merke, true);
new MutationObserver(() => { if (!vor) fest(); }).observe(modi, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
new MutationObserver(() => { if (!vor) fest(); }).observe(fuss, { subtree: true, attributes: true, attributeFilter: ['data-an'] });
addEventListener('resize', () => requestAnimationFrame(fest)); document.fonts?.ready.then(fest); setTimeout(fest, 300);
const u = document.createElement('div'); u.id = 'tempo'; u.setAttribute('role', 'group'); u.setAttribute('aria-label', 'Tempo'); u.innerHTML = '<button type="button" aria-pressed="true">Normal</button><button type="button" aria-pressed="false">Langsam</button>';
u.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); tempo = b.textContent === 'Normal' ? 1 : .22; [...u.children].forEach(q => q.setAttribute('aria-pressed', q === b)); }); document.body.append(u);
})();
