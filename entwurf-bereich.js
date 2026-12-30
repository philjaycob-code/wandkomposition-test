/* Entwurf: beim Wechsel zwischen Messen, Gestalten und Hängen blendet die Seite über (Phil, 30.12.). Altes wird unscharf und geht,
   Neues wird scharf und kommt darüber, beides zugleich in 0,5 s (Phil: «kürzer»). Der Kopf bleibt stehen, seine Fläche gleitet. Im Menü gilt weiter entwurf-wechsel. */
(() => {
const $ = q => document.querySelector(q), app = $('#app'), kopf = $('#kopf'), blatt = $('#blatt');
let dauer = .5, lauf = null;
const css = document.createElement('style'); document.head.append(css);
const regel = () => { css.textContent = `:root{view-transition-name:none}
::view-transition-group(*){animation:none}::view-transition-old(*),::view-transition-new(*){height:100%;width:100%;mix-blend-mode:normal;object-fit:none;object-position:50% 100%}
::view-transition-old(seite){animation:geht ${dauer}s cubic-bezier(.25,.46,.45,.94) both}::view-transition-new(seite){animation:kommt ${dauer}s cubic-bezier(.25,.46,.45,.94) both}
::view-transition-group(kopf){z-index:3}::view-transition-old(kopf){display:none}::view-transition-new(kopf){animation:none}
@keyframes geht{to{opacity:0;filter:blur(5px)}}@keyframes kommt{from{opacity:0;filter:blur(5px)}}
.blendet #app :not(#kopf,#kopf *){transition:none!important}
::view-transition-group(tempo){z-index:4}::view-transition-old(tempo){display:none}::view-transition-new(tempo){animation:none}#tempo{view-transition-name:tempo;position:fixed;z-index:70;left:50%;translate:-50% 0;top:calc(60px + env(safe-area-inset-top));display:grid;grid-template-columns:repeat(3,auto);gap:3px;padding:3px;background:#141a16;border-radius:12px}#tempo>*{min-height:34px;padding:0 13px;border-radius:9px;color:#f3eee1;font:600 14px 'Instrument Sans',system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-decoration:none}#tempo [aria-pressed=true]{background:#f3eee1;color:#141a16}`; };
regel();
let an = true;
function blende(tun) {
  if (!an || !document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) return tun();
  lauf?.skipTransition(); app.style.viewTransitionName = 'seite'; kopf.style.viewTransitionName = 'kopf'; window.blendet = true;
  document.documentElement.classList.add('blendet');
  const t = lauf = document.startViewTransition(() => { tun(); window.jetztWechseln?.(); /* hier steht das Bild still, darum sofort und nicht erst beim nächsten Bild */
    document.getAnimations().forEach(a => { const e = a.effect?.target; if (!e || kopf.contains(e) || e === app || a.effect.getComputedTiming().iterations === Infinity) return; try { a.finish(); } catch (x) {} }); window.blendet = false;
    const tr = app.style.transition; app.style.transition = 'none'; document.documentElement.style.background = document.body.style.background = getComputedStyle(app).backgroundColor; app.style.transition = tr; }); /* hinter der Unschärfe liegt schon die neue Farbe, kein heller Rand */
  t.ready.catch(() => {}); t.finished.finally(() => { if (lauf !== t) return; lauf = null; window.blendet = false; app.style.viewTransitionName = kopf.style.viewTransitionName = ''; document.documentElement.classList.remove('blendet'); });
}
let eigen = false;
const nochmals = f => { eigen = true; try { f(); } finally { eigen = false; } };
/* Während der Blende nimmt der Browser keine Tipps an. Darum endet sie beim nächsten Tipp sofort, und er geht an den Knopf darunter. */
addEventListener('pointerdown', () => { if (lauf) { lauf.skipTransition(); } }, true);
addEventListener('click', e => {
  if (eigen || e.target.closest?.('#tempo')) return;
  const b = e.target.closest?.('button') || document.elementsFromPoint(e.clientX, e.clientY).map(q => q.closest('button')).find(Boolean);
  if (!b) return;
  if (!b.closest('#modi')) { if (e.target.closest?.('button') !== b && !e.target.closest?.('#app')) { e.stopImmediatePropagation(); nochmals(() => b.click()); } return; }
  if (b.getAttribute('aria-current') === 'true') return;
  e.preventDefault(); e.stopImmediatePropagation(); blende(() => nochmals(() => b.click()));
}, true);
const u = document.createElement('div'); u.id = 'tempo'; u.innerHTML = '<button type="button" aria-pressed="true">Kürzer</button><button type="button" aria-pressed="false">1 Sekunde</button><button type="button" aria-pressed="false">Ohne</button>';
u.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; an = b.textContent !== 'Ohne'; dauer = b.textContent === '1 Sekunde' ? 1 : .5; regel(); [...u.querySelectorAll('button')].forEach(q => q.setAttribute('aria-pressed', q === b)); }); document.body.append(u);
})();
