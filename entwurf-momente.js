'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), heute = () => document.body.classList.contains('heute');
const OUT = 'cubic-bezier(.23,1,.32,1)';
const moebel = (m, w, h, c) => { const d = WandFurniture.MODELS[m]; return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${WandFurniture.frontSvg({ kind: 'furniture', width: w, height: h, furniture: { model: m, colorHex: c || d.color, params: { ...d.params } } }, 0, 0, w, h)}</svg>`; };
const fenster = (w, h) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${WandFurniture.frontSvg({ kind: 'window', width: w, height: h, look: { design: 'sprossen', colorHex: '#ffffff' } }, 0, 0, w, h)}</svg>`;
const ort = (x, y, w, h) => `left:calc(var(--u)*${x});top:calc(var(--u)*${y});width:calc(var(--u)*${w});height:calc(var(--u)*${h})`;
const bild = ([n, x, y, w, h, c, r = 5], i) => `<div class="b" data-i="${i}" style="${ort(x, y, w, h)};background:${c}"><span style="inset:calc(var(--u)*2)"></span><span style="inset:calc(var(--u)*${2 + r});background:none"><img src="motifs/thumb/${n}.jpg" alt=""></span></div>`;
const A = [['edwards-amaryllis', 28, 18, 50, 70, '#26231f'], ['monet-seerosen', 84, 18, 50, 40, '#c39b67'], ['morris-geissblatt', 84, 64, 50, 40, '#fff'], ['hiroshige-shono', 140, 28, 62, 52, '#26231f']];
const Z = [['vangogh-iris', 26, 26, 92, 74, '#c39b67', 6], ['koson-fuchs', 130, 14, 42, 70, '#26231f', 4], ['cezanne-aepfel', 180, 40, 54, 44, '#fff', 5]];
const SOFA = c => `<div class="sofa" style="${ort(24, 125, 210, 80)}">${moebel('sofa', 210, 80, c)}</div>`;
const wand = (e, pics, f, rest = SOFA('#6c6f4c')) => { e.style.setProperty('--wf', f); e.innerHTML = pics.map(bild).join('') + rest; };

/* Neu und Heute */
$$('#um button').forEach((b, i) => b.onclick = () => { document.body.classList.toggle('heute', !!i); $('#um').toggleAttribute('data-h', !!i); $$('#um button').forEach((q, j) => q.setAttribute('aria-pressed', i === j)); von1(); });

/* 1 · auspendeln: um den Nagel, jedes Bild einmal, von links nach rechts */
const w1 = $('#m1 .wand'), pendel = (e, stark, spaet) => ruhig.matches || e.animate([0, -1, .52, -.24, .09, 0].map((k, i) => ({ rotate: `${k * stark}deg`, offset: [0, .16, .4, .64, .84, 1][i], easing: 'cubic-bezier(.37,0,.63,1)' })), { duration: 820, delay: spaet });
function von1() { wand(w1, A, '#d9caab'); $$('.b', w1).forEach((e, i) => { if (i === 3) { e.classList.add('offen'); e.insertAdjacentHTML('beforeend', '<div class="nr">4</div>'); } }); $('#m1 .voll').hidden = false; $('#m1 .gut').hidden = true; }
function haengt() {
  const l = $('.offen', w1), g = $('#m1 .gut'), k = $('#m1 .voll'); if (!l) return;
  l.classList.remove('offen'); $('.nr', l).style.opacity = 0; k.hidden = true; g.hidden = false; $('.k', g).focus({ preventScroll: true });
  if (heute()) { g.animate([{ opacity: 0, transform: 'translateY(8px)' }, {}], { duration: 220, easing: 'ease-out' }); return; }
  pendel(l, 4.2, 0);
  $$('.b', w1).slice(0, 3).forEach((e, i) => pendel(e, 2.4, 300 + i * 80));
  g.animate([{ opacity: 0, transform: ruhig.matches ? 'none' : 'translateY(10px)' }, {}], { duration: 260, delay: ruhig.matches ? 0 : 420, easing: OUT, fill: 'backwards' });
}

/* 2 · Schieber */
const cmp = $('.cmp'), sl = $('input', cmp); wand($('.unten'), Z, '#8fa3a0', SOFA('#d9cdb8')); wand($('.oben .wand'), A, '#d9caab'); wand($('#h2a'), A, '#d9caab'); wand($('#h2b'), Z, '#8fa3a0', SOFA('#d9cdb8'));
const stell = x => { x = Math.max(0, Math.min(100, x)); cmp.style.setProperty('--x', x + '%'); sl.value = x; $('.id.a').style.opacity = x < 22 ? 0 : 1; $('.id.z').style.opacity = x > 78 ? 0 : 1; };
let hol = null; const wo = e => (e.clientX - cmp.getBoundingClientRect().left) / cmp.clientWidth * 100;
cmp.onpointerdown = e => { if (e.button) return; const n = +sl.value, p = wo(e); cmp.setPointerCapture(e.pointerId); hol = Math.abs(p - n) * cmp.clientWidth / 100 < 36 ? p - n : 0; cmp.classList.add('zieht'); stell(p - hol); };
cmp.onpointermove = e => { if (hol !== null) stell(wo(e) - hol); };
cmp.onpointerup = cmp.onpointercancel = () => { hol = null; cmp.classList.remove('zieht'); };
sl.oninput = () => stell(+sl.value);

/* 3 · Farbe */
const w3 = $('#m3 .wand'), F = [['#f8f5ee', 'Warmweiss'], ['#d3ab5b', 'Ocker'], ['#debeb1', 'Puderrosa'], ['#a6b199', 'Salbei'], ['#b4cadb', 'Hellblau'], ['#b56852', 'Terrakotta']]; wand(w3, A, '#debeb1');
const far = $('.far'), band = $('.band'); far.innerHTML = F.map(([c, n]) => `<button style="background:${c}" aria-label="${n}" title="${n}" aria-pressed="${n === 'Puderrosa'}" data-c="${c}"></button>`).join('');
const fest = c => { $$('.flut', w3).forEach(q => q.remove()); w3.style.setProperty('--wf', c); };
far.onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('button', far).forEach(q => q.setAttribute('aria-pressed', q === b));
  const c = b.dataset.c; if (heute()) return fest(c);
  const r = w3.getBoundingClientRect(), q = b.getBoundingClientRect(), x = q.left + q.width / 2 - r.left, y = r.height, R = Math.hypot(Math.max(x, r.width - x), y) + 8, f = document.createElement('div'); f.className = 'flut'; f.style.background = c;
  const vor = $$('.flut', w3).at(-1); vor ? vor.after(f) : w3.prepend(f);
  f.animate(ruhig.matches ? [{ opacity: 0 }, {}] : [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: ruhig.matches ? 160 : 420, easing: 'cubic-bezier(.3,.6,.3,1)' }).finished.then(() => { w3.style.setProperty('--wf', c); while (f.previousElementSibling?.className === 'flut') f.previousElementSibling.remove(); f.remove(); }, () => {}); };
const ST = ['#e8d9c4', '#d9b08c', '#b56852', '#a2596b', '#61404d', '#384a62', '#7fa3bd', '#8fae9d', '#45594d', '#7b7b50', '#d3ab5b', '#ecd9a6'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
let bx = 20; const farbe = p => { bx = Math.max(0, Math.min(100, p)); const t = bx / 100 * 11, i = Math.min(10, Math.floor(t)), c = `rgb(${ST[i].map((v, k) => Math.round(v + (ST[i + 1][k] - v) * (t - i))).join(' ')})`; band.style.setProperty('--x', `clamp(14px,${bx}%,calc(100% - 14px))`); band.style.setProperty('--c', c); band.setAttribute('aria-valuenow', Math.round(bx)); return c; }; farbe(20);
let zb = false; const zi = e => { const r = band.getBoundingClientRect(); fest(farbe((e.clientX - r.left) / r.width * 100)); $$('button', far).forEach(q => q.setAttribute('aria-pressed', false)); };
band.onpointerdown = e => { zb = true; band.setPointerCapture(e.pointerId); band.classList.add('zieht'); zi(e); }; band.onpointermove = e => zb && zi(e); band.onpointerup = band.onpointercancel = () => { zb = false; band.classList.remove('zieht'); };
band.onkeydown = e => { const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d) { e.preventDefault(); fest(farbe(bx + d)); } };

/* 4 · Tag und Abend */
const w4 = $('#m4 .wand'); wand(w4, [['vangogh-iris', 104, 22, 70, 56, '#c39b67', 5]], '#d3bfa2', `<div class="fen" style="${ort(18, 14, 66, 92)}">${fenster(66, 92)}<div class="nx"></div></div><div class="sofa" style="${ort(14, 125, 186, 80)}">${moebel('sofa', 186, 80, '#6c6f4c')}</div><div class="lampe" style="${ort(206, 45, 42, 160)}">${moebel('stehlampe', 42, 160)}</div><div class="nacht d"></div><div class="nacht l"></div>`);
$$('.tn button').forEach((b, i) => b.onclick = () => { w4.classList.toggle('abend', !!i); $('.tn').dataset.n = i; $$('.tn button').forEach((q, j) => q.setAttribute('aria-pressed', i === j)); });

/* 5 · Halten */
wand($('#m5 .wand'), A, '#d9caab'); const ha = $('.halt'), ze = $('.zeile'), fr = $('.frage'); let uhr = 0, seit = 0;
function fort() { clearTimeout(uhr); ha.classList.remove('an'); fr.hidden = true; ha.disabled = true; ze.animate(ruhig.matches ? [{}, { opacity: 0 }] : [{}, { opacity: 0, transform: 'scale(.96)' }], { duration: 200, easing: OUT, fill: 'forwards' }); setTimeout(() => { ze.getAnimations().forEach(a => a.cancel()); ze.animate([{ opacity: 0 }, {}], { duration: 220 }); ha.disabled = false; }, 1500); }
const los = () => { clearTimeout(uhr); ha.classList.remove('an'); };
ha.onpointerdown = e => { if (e.button || heute()) return; ha.setPointerCapture(e.pointerId); seit = e.timeStamp; fr.hidden = true; ha.classList.add('an'); uhr = setTimeout(() => { seit = -1; fort(); }, 1100); };
ha.onpointermove = e => { if (!ha.classList.contains('an')) return; const r = ha.getBoundingClientRect(); if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) los(); };
ha.onpointerup = ha.onpointercancel = los; ha.oncontextmenu = e => e.preventDefault();
ha.onclick = e => { if (seit === -1) { seit = 0; return; } if (!heute() && e.detail && e.timeStamp - seit > 350) return; fr.hidden = false; $('.k', fr).focus({ preventScroll: true }); };

/* 6 · Schloss */
const w6 = $('#m6 .wand'); wand(w6, A.slice(0, 1).map(p => [p[0], 92, 14, 66, 92, p[5], 6]), '#a6b199'); const b6 = $('.b', w6), sp = $('[data-do=sperren]'); b6.classList.add('zug');
b6.insertAdjacentHTML('beforeend', '<div class="sch"><svg class="ic" viewBox="0 0 24 24"><path d="M8 11V7.2a4 4 0 0 1 8 0V11"/><path d="M5.5 11h13v9.5h-13z" fill="currentColor"/></svg></div>');
let px = 0, py = 0, st6 = null; const zu = () => sp.getAttribute('aria-pressed') === 'true', leg = (x, y) => { b6.style.translate = `${x}px ${y}px`; };
b6.onpointerdown = e => { st6 = [e.clientX - px, e.clientY - py]; b6.getAnimations().forEach(a => a.cancel()); b6.setPointerCapture(e.pointerId); };
b6.onpointermove = e => { if (!st6) return; const dx = e.clientX - st6[0] - px, dy = e.clientY - st6[1] - py; if (zu()) { if (heute()) return; const l = Math.hypot(dx, dy) || 1, k = ruhig.matches ? 0 : 9 * (1 - Math.exp(-l / 40)) / l; leg(px + dx * k, py + dy * k); if (l > 8 && !b6.dataset.sagt) { b6.dataset.sagt = 1; $('.sch', b6).animate([{ scale: 1 }, { scale: 1.28 }, { scale: 1 }], { duration: 260, easing: OUT }); } }
  else { const W = w6.clientWidth, H = w6.clientHeight, m = 6; px = Math.max(m - b6.offsetLeft, Math.min(W - m - b6.offsetWidth - b6.offsetLeft, e.clientX - st6[0])); py = Math.max(m + 6 - b6.offsetTop, Math.min(H - m - b6.offsetHeight - b6.offsetTop, e.clientY - st6[1])); leg(px, py); } };
b6.onpointerup = b6.onpointercancel = () => { if (!st6) return; st6 = null; delete b6.dataset.sagt; if (zu()) { const von = b6.style.translate; leg(px, py); b6.animate([{ translate: von }, { translate: `${px}px ${py}px` }], { duration: 260, easing: OUT }); } };
sp.onclick = () => { const z = !zu(); sp.setAttribute('aria-pressed', z); $('.schloss', sp).classList.toggle('auf', !z); $('span', sp).textContent = z ? 'Entsperren' : 'Sperren'; b6.classList.toggle('zu', z); };

/* 7 · Sterne */
const s7 = $('.ster'); s7.innerHTML = [1, 2, 3, 4, 5].map(n => `<button aria-label="${n} ${n > 1 ? 'Sterne' : 'Stern'}" data-n="${n}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 6.1 6.6.7-4.9 4.5 1.4 6.6L12 17.3l-5.9 3.4 1.4-6.6-4.9-4.5 6.6-.7z"/></svg></button>`).join(''); let n7 = 0;
s7.onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n === n7 ? 0 : +b.dataset.n, alt = n7; n7 = n; $$('button', s7).forEach((q, i) => { const an = i < n, neu = an && i >= alt, d = heute() || ruhig.matches || !neu ? 0 : (i - alt) * 35; $('path', q).style.transitionDelay = d + 'ms'; q.classList.toggle('an', an); q.setAttribute('aria-pressed', i === n - 1); if (neu && !heute() && !ruhig.matches) $('svg', q).animate([{ scale: .82 }, { scale: 1.1, offset: .55 }, { scale: 1 }], { duration: 220, delay: d, easing: 'ease-out', fill: 'backwards' }); }); };

document.addEventListener('click', e => { const d = e.target.closest('[data-do]')?.dataset.do; if (d === 'haengt') haengt(); if (d === 'nochmal') { von1(); $('#m1 .voll').focus({ preventScroll: true }); } if (d === 'nein') { fr.hidden = true; ha.focus({ preventScroll: true }); } if (d === 'ja') fort(); });
von1();
