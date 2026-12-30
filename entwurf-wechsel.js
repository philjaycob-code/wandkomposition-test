/* Entwurf 117b: der Wechsel als eine Bewegung. Liegt über entwurf-mehr.js und ändert nur, was sich zwischen zwei Zuständen bewegt.
   Immer vom sichtbaren Stand aus (getBoundingClientRect), darum lenkt jeder Tipp mitten in der Bewegung um. */
(() => {
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], AUF = 'cubic-bezier(.32,.72,0,1)', OUT = 'cubic-bezier(.23,1,.32,1)', BREIT = 'cubic-bezier(.2,0,0,1)', HOCH = 'cubic-bezier(.3,.65,.05,1)', REIHE = 'cubic-bezier(.19,1,.22,1)', /* Phils Werte vom 30.12. (Bild): Breite 650, Höhe 650 nach 120, Reihe je 1000 im Abstand von 60 */
  still = matchMedia('(prefers-reduced-motion:reduce)');
const modi = $('#modi'), fuss = $('#fuss'), blatt = $('#blatt'), seiten = $('#seiten'), griff = $('#griff');
document.head.insertAdjacentHTML('beforeend', `<style>
#modi{position:relative;isolation:isolate}#modi [aria-current=true]{background:none}#modi button{transition:color 220ms ease,scale 160ms var(--out)}
#modi>i,#fuss>i{position:absolute;z-index:-1;corner-shape:superellipse(1.4);pointer-events:none}
#modi>i{top:0;height:44px;border-radius:15px;background:var(--pick)}
#fuss>i{top:5px;bottom:5px;border-radius:17px;background:var(--on);opacity:0;transition:opacity 160ms ease}#fuss>i[data-da]{opacity:1}
#fuss .i[data-an]:not(.voll){background:none}
.geist{position:absolute;pointer-events:none;margin:0!important}
#tempo{position:fixed;z-index:70;left:50%;translate:-50% 0;top:calc(60px + env(safe-area-inset-top));display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px;background:#141a16;border-radius:12px}#fuss .i.voll{transition:scale 160ms var(--out)}#tempo button{font-family:'Instrument Sans',system-ui,sans-serif;min-height:34px;padding:0 14px;border-radius:9px;color:#f3eee1;font-size:14px;font-weight:600}#tempo [aria-pressed=true]{background:#f3eee1;color:#141a16}
</style>`);
const alt = document.createElement('div'); alt.style.cssText = 'position:absolute;inset:0 0 62px;overflow:hidden;pointer-events:none'; blatt.append(alt); /* hier geht das Alte weg, nie über der Reihe unten */
const pm = document.createElement('i'), pf = document.createElement('i'); modi.append(pm); fuss.append(pf);
const knoepfe = () => [...modi.querySelectorAll('button')], plaetze = () => [...fuss.children].filter(e => e !== pf && !e.classList.contains('geist'));
let meine = [], tempo = 1, neu = true;
const breit = d => neu ? { duration: 650, easing: BREIT } : { duration: d, easing: AUF };
const hoehe = document.createElement('style'); document.head.append(hoehe); const rest = getComputedStyle(blatt).transition.split(/,\s*(?![^(]*\))/).filter(t => !/^(width|height)\b/.test(t)).join(',');
/* In Ruhe ist die Leiste schmal. Sobald sie mehr zeigt, wird sie zuerst breit und dann hoch. */
const schlankCss = document.createElement('style'); document.head.append(schlankCss);
const schlank = () => { const s = seiten.querySelector('.s:not(.geist)'), app = $('#app'), voll = parseFloat(blatt.style.width) || 0, w = Math.min(voll - 12, 326);
  schlankCss.textContent = `#blatt.schlank{width:${w}px!important}#blatt.schlank #fuss .i{width:${Math.floor((w - 16) / 5)}px}`;
  blatt.classList.toggle('schlank', neu && !app.classList.contains('breit') && blatt.classList.contains('klein') && !!s && !s.textContent.trim()); };
new MutationObserver(schlank).observe(seiten, { childList: true }); new MutationObserver(schlank).observe(blatt, { attributes: true, attributeFilter: ['style'] });
const maske = (e, o) => lauf(e, [{ translate: '0 100%', clipPath: 'inset(-8px -24px 100% -24px)' }, { translate: '0 0', clipPath: 'inset(-16px -24px -16px -24px)' }], o);
const regel = (warte, d = 650) => { hoehe.textContent = neu ? `@media(prefers-reduced-motion:no-preference){#blatt:not(.zieht){transition:width ${d}ms ${BREIT},height ${d}ms ${HOCH} ${warte}ms${rest ? ',' + rest : ''}}}` : ''; }; regel(120);
const zeilen = s => { let l = [...s.children]; if (l.length === 1 || l[0]?.matches('.mr,.kacheln')) l = l.flatMap(e => e.matches('.mr,.kacheln') ? [...e.children] : [e]); return l; };
const lauf = (e, k, o) => { const a = e.animate(k, o); meine.push(a); return a; };
const fest = () => { const c = knoepfe().find(b => b.getAttribute('aria-current') === 'true'); if (c) { pm.style.left = c.offsetLeft + 'px'; pm.style.width = c.offsetWidth + 'px'; } const a = plaetze().find(b => b.hasAttribute('data-an') && !b.classList.contains('voll')); if (a) { pf.style.left = a.offsetLeft + 'px'; pf.style.width = a.offsetWidth + 'px'; } pf.toggleAttribute('data-da', !!a); return [c, a]; };
const nr = (l, f) => l.findIndex(f);
const ort = e => { const q = e.getBoundingClientRect(), b = blatt.getBoundingClientRect(); return { x: q.left - b.left, y: q.top - b.top, w: q.width, h: q.height, roll: e.scrollTop }; };
function stand() {
  const s = seiten.querySelector('.s:not(.geist)'), r = e => e.getBoundingClientRect();
  return { k: knoepfe().map(r), pm: r(pm), pf: r(pf), da: pf.hasAttribute('data-da'), modus: nr(knoepfe(), b => b.getAttribute('aria-current') === 'true'), platz: nr(plaetze(), b => b.hasAttribute('data-an')),
    f: plaetze().map(e => ({ key: e.dataset.key, wort: e.textContent, e, x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })), s, sr: s && s.dataset.r, voll: !!s?.textContent.trim(), fw: fuss.offsetWidth, m: plaetze().map(e => { const q = r(e); return q.left + q.width / 2; }), kl: s?.classList.contains('kl'), so: s && ort(s), g: griff.hidden ? null : griff.cloneNode(true), go: ort(griff) };
}
const geist = (e, o, in_, keys, d, warte = 0) => { const g = e.cloneNode(true); if (g.id !== 'griff') g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(q => q.removeAttribute('id')); g.classList.add('geist'); g.inert = true; g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' }); in_.append(g); if (o.roll) g.scrollTop = o.roll; g.animate(keys, { duration: d, delay: warte, easing: 'ease', fill: 'forwards' }).onfinish = () => g.remove(); return g; };
function wechsle(v) {
  { const s = seiten.querySelector('.s:not(.geist)'), k = s?.classList.contains('kl'), sinkt = k && (!v.kl || v.voll && !s.textContent.trim()); regel(v.laeuft ? 0 : sinkt ? 70 : 120, sinkt ? 500 : 650); } /* zu geht schneller als auf, wie beim Vorbild */
  meine.forEach(a => a.cancel()); meine = []; const [c, a] = fest();
  if (still.matches) return;
  const m = nr(knoepfe(), b => b === c), modusNeu = m !== v.modus, p = nr(plaetze(), b => b.hasAttribute('data-an'));
  const n = pm.getBoundingClientRect(), bw = Math.abs(n.left - v.pm.left) + Math.abs(n.width - v.pm.width) > 1;
  if (bw) { /* oben: Fläche gleitet, die Zeichen rücken mit */
    lauf(pm, [{ transform: `translateX(${v.pm.left - n.left}px)`, width: v.pm.width + 'px' }, { transform: 'none', width: n.width + 'px' }], breit(340));
    knoepfe().forEach((b, i) => { const x = v.k[i].left - b.getBoundingClientRect().left; if (Math.abs(x) > .5) lauf(b, [{ transform: `translateX(${x}px)` }, { transform: 'none' }], breit(340)); });
    if (modusNeu) { const w = c.querySelector('span'); if (neu) maske(w, { duration: 700, delay: 190, fill: 'backwards', easing: REIHE }); else lauf(w, [{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 220, delay: 90, fill: 'backwards', easing: OUT }); }
  }
  if (neu) plaetze().forEach((e, i) => { const q = e.getBoundingClientRect(), x = v.m[i] - q.left - q.width / 2; if (Math.abs(x) > .5) lauf(e, [{ translate: `${x}px 0` }, { translate: '0 0' }], breit(300)); }); /* die Plätze rücken mit der Breite auseinander */
  if (a && v.da) { const q = pf.getBoundingClientRect(), x = v.pf.left - q.left; if (Math.abs(x) > .5) lauf(pf, [{ transform: `translateX(${x}px)`, width: v.pf.width + 'px' }, { transform: 'none', width: q.width + 'px' }], breit(300)); }
  plaetze().forEach((e, i) => { const o = v.f[i]; if (!o || o.key === e.dataset.key || o.wort === e.textContent) return; /* unten: ein Zeichen wird zum nächsten */
    e.getAnimations().forEach(q => q instanceof CSSTransition || q.cancel());
    geist(o.e, { ...o, x: o.x + (fuss.offsetWidth - v.fw) / 2 }, fuss, [{ opacity: 1, scale: 1, filter: 'blur(0)' }, { opacity: 0, scale: .8, filter: 'blur(4px)' }], 190, neu ? i * 60 : 0);
    lauf(e, [{ opacity: 0, scale: .8, filter: 'blur(4px)' }, { opacity: 1, scale: 1, filter: 'blur(0)' }], neu ? { duration: 1000, delay: i * 60, fill: 'backwards', easing: REIHE } : { duration: 260, delay: i * 18, fill: 'backwards', easing: OUT }); });
  const s = seiten.querySelector('.s:not(.geist)');
  if (s && v.s && s !== v.s && s.dataset.r !== v.sr) { /* der Inhalt kommt aus der Richtung des Tipps */
    const kl = s.classList.contains('kl'), r = modusNeu ? Math.sign(m - v.modus) : !kl && !v.kl && p >= 0 && v.platz >= 0 ? Math.sign(p - v.platz) : 0, x = r * 26, y = r ? 0 : 10;
    const zu = neu && kl && !v.kl; /* beim Schliessen bleibt das Alte, bis die Fläche wirklich sinkt */
    if (v.s.textContent.trim()) geist(v.s, v.so, alt, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-x}px 0` }], zu ? 210 : 110, zu ? 120 : 0);
    if (v.g && griff.hidden) { geist(v.g, v.go, alt, [{ opacity: 1 }, { opacity: 0 }], zu ? 210 : 120, zu ? 120 : 0); }
    const titel = v.g && !griff.hidden && v.g.querySelector('h2')?.textContent === $('#griff h2').textContent;
    for (const e of [s, griff]) e.getAnimations().forEach(q => q instanceof CSSTransition || q.cancel()); /* kein leeres Blatt: Altes und Neues überlappen, ein gleicher Titel steht still */
if (neu) zeilen(s).forEach((e, i) => { const o = { duration: 1000, delay: (r ? 40 : v.kl === kl || kl ? 150 : 90) + Math.min(i, 9) * 60, fill: 'backwards', easing: REIHE };
      if (r) lauf(e, [{ opacity: 0, translate: `${r * 34}px 0` }, { opacity: 1, translate: '0 0' }], o); else maske(e, o); }); /* von der Seite beim Blättern, sonst steigen die Zeilen hinter ihrer Kante auf */
    else lauf(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 55, fill: 'backwards', easing: OUT });
    if (!titel && !griff.hidden) lauf(griff, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: OUT });
    if (!neu) lauf(s, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 320, easing: AUF });
  }
}
let vor = null;
const merke = () => { if (vor) return; vor = stand(); vor.laeuft = blatt.getAnimations().some(a => a.transitionProperty === 'height'); /* wer mitten hinein tippt, wartet nicht noch einmal */ requestAnimationFrame(() => { const v = vor; vor = null; wechsle(v); if (tempo !== 1) document.getAnimations().forEach(a => { if (a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity) a.playbackRate = tempo; }); }); };
for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, merke, true);
new MutationObserver(() => { if (!vor) fest(); }).observe(modi, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
new MutationObserver(() => { if (!vor) fest(); }).observe(fuss, { subtree: true, attributes: true, attributeFilter: ['data-an'] });
addEventListener('resize', () => requestAnimationFrame(fest)); document.fonts?.ready.then(fest); setTimeout(() => { schlank(); fest(); }, 300);
const u = document.createElement('div'); u.id = 'tempo'; u.setAttribute('role', 'group'); u.setAttribute('aria-label', 'Tempo'); u.innerHTML = '<button type="button" aria-pressed="true">Neu</button><button type="button" aria-pressed="false">Langsam</button><button type="button" aria-pressed="false">Bisher</button>';
u.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); tempo = b.textContent === 'Langsam' ? .22 : 1; neu = b.textContent !== 'Bisher'; regel(120); schlank(); [...u.children].forEach(q => q.setAttribute('aria-pressed', q === b)); }); document.body.append(u);
})();
