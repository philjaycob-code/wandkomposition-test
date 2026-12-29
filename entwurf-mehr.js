(() => {
'use strict';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], ic = (n, s = 24) => WandIcons.svg(n, s);
const app = $('#app'), wand = $('#wand'), raum = $('#raum'), blatt = $('#blatt'), seiten = $('#seiten'), ruhe = $('#ruhe');
const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), OUT = 'cubic-bezier(.23,1,.32,1)', AUF = 'cubic-bezier(.32,.72,0,1)';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rund = v => Math.round(v * 2) / 2, H = 250; let B = 400, X = null;
const FARBE = { Schwarz: '#2b2b2e', Eiche: '#c39b67', Weiss: '#fff', Creme: '#efe6d2', Olive: '#7b8064', Rost: '#a9583a', Nachtblau: '#35465c', Grau: '#8b8f93', Anthrazit: '#3c4045', Eigene: 'conic-gradient(#f25232,#d3ab5b,#7b8064,#b4cadb,#f08bb4,#f25232)' };
const WANDF = [['#f8f5ee', 'Warmweiss'], ['#d3ab5b', 'Ocker'], ['#d9caab', 'Sand'], ['#debeb1', 'Puderrosa'], ['#a89a8b', 'Greige'], ['#a6b199', 'Salbei'], ['#b4cadb', 'Hellblau'], ['#5a4336', 'Schokobraun'], ['#b56852', 'Terrakotta'], ['#61404d', 'Aubergine'], ['#7b7b50', 'Olive'], ['#45594d', 'Waldgrün'], ['#384a62', 'Dunkelblau']];
const WERKE = [['vangogh-iris', 'Iris', 1.27], ['morris-kennet', 'Kennet', 1.09], ['hiroshige-regen', 'Regen', .66], ['cezanne-aepfel', 'Äpfel', 1.26], ['kandinsky-gruen', 'Grün', 1.07], ['redon-vase', 'Vase', .63], ['rousseau-dschungel', 'Dschungel', 1.3], ['legray-welle', 'Welle', 1.25], ['hokusai-welle', 'Grosse Welle', 1.45]];
const th = n => `motifs/thumb/${n}.jpg`;
let nid = 20;
const bild = (id, img, name, x, y, w, h, v = {}) => ({ id, art: 'bild', img, name, x, y, w, h, v: { Farbe: 'Eiche', 'Breite der Leiste': 2, Passepartout: 'Weiss', 'Breite des Passepartouts': 5, Form: 'Eckig', Art: 'Rahmen', ...v } });
const S = {
  modus: 'gestalten', route: '', sel: null, viele: [], d3: false, dreh: 0, wf: '#d9caab', boden: 'Parkett', masse: false,
  objs: [
    bild(1, 'edwards-amaryllis', 'Amaryllis', 58, 38, 50, 70, { Farbe: 'Schwarz' }),
    bild(2, 'monet-seerosen', 'Seerosen', 114, 38, 50, 40),
    bild(3, 'morris-geissblatt', 'Geissblatt', 114, 84, 50, 40, { Farbe: 'Weiss' }),
    bild(4, 'hiroshige-shono', 'Shono', 170, 48, 60, 50, { Farbe: 'Schwarz' }),
    { id: 9, art: 'moebel', name: 'Sofa', m: 'sofa', x: 40, y: 170, w: 210, h: 80, v: {} },
    { id: 10, art: 'einbau', name: 'Fenster', x: 290, y: 38, w: 86, h: 118, v: {} }],
  P: { was: 'raum' }, pool: WERKE.slice(0, 5).map(w => w[0]), v: {}, fertig: [], schritt: 0, nr: 0
};
const weg = [], vor = [];
const obj = id => S.objs.find(o => o.id === id), sel = () => obj(S.sel), bilder = () => S.objs.filter(o => o.art === 'bild');
const abbild = () => JSON.stringify({ objs: S.objs, pool: S.pool, wf: S.wf, boden: S.boden, v: S.v, raeume: S.raeume, raum: S.raum, akt: S.akt, waende: S.waende });
function merken() { weg.push(abbild()); if (weg.length > 60) weg.shift(); vor.length = 0; }
function zurueck(a, b) { if (!a.length) return; b.push(abbild()); Object.assign(S, JSON.parse(a.pop())); { const r = S.raeume.find(r => r.id === S.raum), w = r.walls.find(w => w.id === S.akt); if (w && w.l !== B) { B = w.l; platz(); } if (S.P.w && !r.walls.some(w => w.id === S.P.w) || S.P.e && !r.walls.some(w => w.id === S.P.e) || S.P.r && !S.raeume.some(q => q.id === S.P.r) || S.P.was === 'l') S.P = { was: 'raum' }; S.P.feld = S.P.weg = 0; X.zeig(); } if (S.sel && !sel() || S.viele.length && !gewaehlt().length) nav(grund()); else { S.viele = S.viele.filter(obj); if (S.nah) stelle(true); zeichne(); seite(0); lage(true); } }

/* ---------- Zeichnen ---------- */
const MOEBEL = ['sofa', 'sideboard', 'kommode', 'esstisch', 'schreibtisch', 'beistelltisch', 'stuhl', 'sessel', 'regal', 'tv-bank', 'tv', 'wandregal', 'bett', 'spiegel', 'pflanze', 'stehlampe', 'wandlampe', 'garderobe'];
const zeichnung = (m, w, h, c) => { const d = WandFurniture.MODELS[m]; return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true">${WandFurniture.frontSvg({ kind: 'furniture', width: w, height: h, furniture: { model: m, colorHex: c || d.color, params: { ...d.params } } }, 0, 0, w, h)}</svg>`; };
const fensterSvg = o => `<svg viewBox="0 0 ${o.w} ${o.h}" preserveAspectRatio="none" aria-hidden="true">${WandFurniture.frontSvg({ kind: o.name === 'Tür' ? 'door' : 'window', width: o.w, height: o.h, look: o.name === 'Tür' ? { colorHex: '#e9e4d8' } : { design: 'sprossen', colorHex: FARBE[wert('einbau/farbe:Farbe')] } }, 0, 0, o.w, o.h)}</svg>`;
let u = 1;
function zeichne() {
  app.style.setProperty('--wf', S.wf); $('#boden').dataset.b = S.boden;
  const da = new Set(S.objs.map(o => 'o' + o.id));
  $$('.ding').forEach(e => da.has(e.id) || e.remove());
  const inSchritt = S.route === 'haengen/los', lauf = bilder()[S.nr];
  for (const o of S.objs) {
    let e = document.getElementById('o' + o.id);
    if (!e) { e = document.createElement('div'); e.id = 'o' + o.id; e.className = 'ding ' + ({ bild: 'bild', moebel: 'moebel', einbau: 'fenster' })[o.art]; e.tabIndex = 0; e.setAttribute('role', 'button');
      e.innerHTML = o.art === 'bild' ? '<div class="p"><img alt="" draggable="false"></div><i></i>' : '<b></b><i></i>'; wand.append(e); }
    e.setAttribute('aria-label', o.name);
    e.style.cssText = `left:${o.x * u}px;top:${o.y * u}px;width:${o.w * u}px;height:${o.h * u}px;opacity:${S.modus === 'messen' && o.art !== 'einbau' ? .34 : inSchritt && S.schritt !== 1 && o !== lauf ? .4 : 1}`;
    if (o.art === 'bild') {
      const v = o.v, rahmen = v.Art === 'Rahmen', l = rahmen ? v['Breite der Leiste'] * u : 0, pp = rahmen && v.Passepartout !== 'Ohne' ? v['Breite des Passepartouts'] * u : 0;
      const p = e.firstChild, im = p.firstChild;
      e.style.background = v.Farbe === 'Eigene' ? '#7a4a5b' : FARBE[v.Farbe]; e.style.borderRadius = p.style.borderRadius = v.Form === 'Rund' ? '50%' : 0;
      p.style.inset = l + 'px'; p.style.background = o.img ? (FARBE[v.Passepartout] || '#fbf9f3') : '#fbf9f3'; if (v.Passepartout === 'Eigene') p.style.background = '#dfe6dc';
      im.hidden = !o.img; if (o.img && !im.src.endsWith(th(o.img))) im.src = th(o.img);
      im.style.cssText = `left:${pp}px;top:${pp}px;width:${Math.max(1, (o.w * u - 2 * l - 2 * pp))}px;height:${Math.max(1, (o.h * u - 2 * l - 2 * pp))}px;border-radius:${v.Form === 'Rund' ? '50%' : 0}`;
    } else { const c = S.v['moebel/farbe:Farbe@' + o.id], h = o.art === 'moebel' ? zeichnung(o.m, o.w, o.h, c ? { Creme: '#e4dccb', Olive: '#6c6f4c' }[c] || (FARBE[c][0] === '#' ? FARBE[c] : '#8a5a6b') : o.m === 'sofa' ? '#6c6f4c' : 0) : fensterSvg(o); if (e.dataset.z !== h) { e.dataset.z = h; e.firstChild.innerHTML = h; } }
    e.setAttribute('aria-pressed', inSchritt ? S.schritt !== 1 && o === lauf : S.viele.length ? S.viele.includes(o.id) : S.sel === o.id);
    e.classList.toggle('fertig', inSchritt && S.schritt === 2 && S.fertig.includes(o.id));
  }
  masse(); stapel(); kopf();
}
const zahl = (x, y, t, k = '') => S.zieh ? '' : `<span class="zahl ${k}" style="left:${x * u}px;top:${y * u}px">${t}</span>`;
const strich = (x, y, w, h) => `<span class="strich" style="left:${x * u}px;top:${y * u}px;width:${w ? w * u : 1.5}px;height:${h ? h * u : 1.5}px"></span>`;
function masse() {
  let h = '';
  const o = sel(), zeig = o && !S.d3 && !S.viele.length && S.modus !== 'haengen';
  if (S.modus === 'messen' && !S.d3 && !o) h += zahl(B / 2, 14, `${rund(B)} cm`, S.neu || !X.gemessen() ? 'offen' : '') + zahl(42, H / 2, '250 cm', 'offen');
  if (zeig && o.art !== 'moebel') {
    const mx = o.x + o.w / 2, my = o.y + o.h / 2, unten = o.y + o.h;
    const re = o.x + o.w, rechts = B - re < o.x; h += (rechts ? strich(re, my, B - re, 0) + zahl(Math.min(B - 8, (B + re) / 2), my, rund(B - re)) : strich(0, my, o.x, 0) + zahl(Math.max(16, o.x / 2), my, rund(o.x))) + strich(mx, unten, 0, H - unten) + zahl(mx, (unten + H) / 2, rund(H - unten));
  }
  if ((S.masse && S.modus === 'gestalten' && !S.route.startsWith('bild') || S.modus === 'haengen') && !S.d3) bilder().forEach((b, i) => h += S.modus === 'haengen' ? `<span class="nr" style="left:${(b.x + b.w / 2) * u}px;top:${(b.y + 7) * u}px">${i + 1}</span>` : zahl(b.x + b.w / 2, b.y + b.h / 2, `${b.w}×${b.h}`));
  if (S.modus === 'gestalten' && !S.d3) bilder().filter(fest).forEach(b => h += `<span class="warnt fest" style="--wz:18px;left:${b.x * u + 22}px;top:${b.y * u + 4}px">${ic('lock', 12)}</span>`);
  if (S.modus === 'gestalten' && !S.d3) bilder().filter(warnt).forEach(b => h += `<span class="warnt" style="--wz:${Math.round(Math.max(14, Math.min(22, b.w * u * .34)))}px;left:${(b.x + b.w) * u - 4}px;top:${b.y * u + 4}px">${ic('warning', 12)}</span>`);
  $('#masse').innerHTML = h;
}
function stapel() {
  const nackt = !S.objs.some(o => o.art !== 'einbau') && !S.pool.length; $('#stapel').classList.toggle('anfang', nackt);
  const k = nackt ? 'anfang' : S.pool.join();
  if ($('#stapel').dataset.k === k) return; $('#stapel').dataset.k = k;
  if (nackt) { $('#stapel').innerHTML = '<p>Womit fängst du <em>an?</em></p>' + [['Bilder', 'photo', 'plus/bilder'], ['Rahmen', 'niche', 'plus/rahmen'], ['Vorlage', 'template', 'plus/vorlagen'], ['Möbel', 'furniture', 'plus/moebel']].map(([t, i, z]) => `<button class="kachel" data-go="${z}">${ic(i, 24)}${t}</button>`).join(''); return; }
  $('#stapel').innerHTML = S.pool.map(p => `<button data-haeng="${p}" aria-label="Aufhängen"><img src="${th(p)}" alt=""></button>`).join('');
}
function kopf() { $('#undo').disabled = !weg.length; $('#redo').disabled = !vor.length; $('#redo').hidden = app.clientWidth < 600 && (WEG === 3 || !vor.length && app.clientWidth < 350); $('#wo').innerHTML = `<span style="max-width:${WEG === 1 ? 46 : 22}vw;overflow:hidden;text-overflow:ellipsis">${esc(X.ort())}</span>${ic('down', 16)}`; const n = X.naechste(); $('#nachbar').innerHTML = n ? n.name : ''; $('#nachbar').hidden = !n; }

/* ---------- Platz: die Wand steht in jedem Zustand gleich ---------- */
let breit = false, SH = 320, fh = 600;
function platz() {
  const W = app.clientWidth, HH = app.clientHeight, oben = $('#kopf').offsetHeight, safe = parseFloat(getComputedStyle(app).getPropertyValue('--sab')) || 0;
  breit = W > HH && W >= 560; app.classList.toggle('breit', breit); app.classList.toggle('schmal', W < 350);
  let x, y, rw = W;
  if (breit) {
    const sp = Math.round(Math.min(380, Math.max(W < 640 ? 270 : 316, W * .27))), rh = HH - oben; rw = W - sp - 14;
    u = Math.min((rw - 32) / B, (rh - 60) / H); x = (rw - B * u) / 2; y = oben + Math.max(12, (rh - 44 - H * u) / 2);
    F0 = { cx: rw + sp / 2, w: sp, h: rh - 28, voll: rh - 28 };
    Object.assign(ruhe.style, { left: rw + 'px', width: sp + 'px', right: 'auto', top: oben + 14 + 'px', bottom: '96px' });
  } else {
    const frei = HH - oben; u = Math.min((W - 28) / B, frei * .52 / H); x = (W - B * u) / 2; y = oben + frei * (HH < 600 ? .05 : .095);
    F0 = { cx: W / 2, w: Math.min(W - 24, 420), h: Math.max(236, HH - (y + H * u) - 28), voll: frei - 24 };
    Object.assign(ruhe.style, { left: 0, right: 0, width: 'auto', top: y + H * u + 40 + 'px', bottom: '96px' });
  }
  $('#stapel').style.setProperty('--sth', Math.max(48, Math.min(breit ? 96 : 124, HH - (breit ? oben : y + H * u + 40) - 96 - 34)) + 'px');
  Object.assign($('#nachbar').style, { left: x + B * u - 96 + 'px', top: y + H * u + 4 + 'px', width: '96px', justifyContent: 'flex-end', padding: '0 2px 0 0' });
  $('#zeichen').style.left = x + B * u / 2 + 'px'; $('#zeichen').style.top = y + H * u / 2 + 'px';
  G0 = { x, y, u, l: 0, r: rw, o: oben, b: breit ? HH : y + H * u + 24 }; stelle();
  X.platz(0, oben, rw, breit ? HH - oben : HH - oben - 132 - FH + 14);
  dreh(); zeichne(); seite(0); lage(false);
}
let F0 = null;
/* Fokus: die Wand kommt näher, bis das Gewählte den freien Platz füllt. Scharf gezeichnet, nicht nur vergrössert. */
let G0 = null, lauft = null;
function stelle(gleiten) {
  const alt = gleiten && raum.getBoundingClientRect(), o = S.nah && sel(); let { x, y, u: k } = G0;
  if (o) { const w = G0.r - G0.l, h = G0.b - G0.o; k = Math.min(k * 4.5, (w - 48) / o.w, (h - 48) / o.h); x = G0.l + w / 2 - (o.x + o.w / 2) * k; y = G0.o + h / 2 - (o.y + o.h / 2) * k; }
  u = k; raum.style.left = x + 'px'; raum.style.top = y + 'px'; raum.style.width = B * u + 'px'; raum.style.height = H * u + 'px'; app.style.setProperty('--u', u + 'px'); app.classList.toggle('nah', !!o);
  if (alt && !ruhig.matches) { const f = alt.width / (B * u); lauft?.cancel(); raum.style.transformOrigin = '0 0'; const l = lauft = raum.animate([{ transform: `translate(${alt.left - x}px,${alt.top - y}px) scale(${f})` }, { transform: 'none' }], { duration: 360, easing: AUF }); l.finished.then(() => { if (lauft === l) { raum.style.transformOrigin = ''; lauft = null; } }, () => {}); }
}
function fokus(an) { if (!!S.nah === an) return; S.nah = an; stelle(true); if (an && S.route !== sel().art) return nav(sel().art); zeichne(); seite(0); lage(true); }

/* Offene Stellen: am Bild ein kleines Zeichen, im Schnellmenü «Offen», die ganze Liste bei Hängen. Alle drei aus derselben Quelle. */
const STELLEN = [['Höhe der Wand messen', 'messen/groesse:Höhe'], ['Aufhänger von Shono messen', 'bild/rueckseite:Von oben@4'], ['Zwei Regeln passen nicht', 'bild/regeln:Welche Regel gilt@1']];
const stellen = () => STELLEN.filter(([, k]) => { const id = +k.split('@')[1]; return !(k in S.v) && (!id || obj(id)); });
const warnt = o => stellen().find(([, k]) => +k.split('@')[1] === o.id);
const fest = o => !!S.v['bild:Sperren@' + o.id];
function kopiere(l) {
  merken(); const neu = l.map(o => { const n = JSON.parse(JSON.stringify(o)); n.id = ++nid; if (o.art === 'bild') [n.x, n.y] = frei(n.w, n.h); else { const r = o.x + o.w + 6; n.x = r + o.w <= B ? r : Math.max(0, o.x - o.w - 6); } const c = S.v[o.art + '/farbe:Farbe@' + o.id]; if (c) S.v[o.art + '/farbe:Farbe@' + n.id] = c; S.objs.push(n); return n; });
  if (l.length > 1) nav('mehrere', { viele: neu.map(n => n.id) }); else nav(l[0].art, { sel: neu[0].id }); neu.forEach(n => herein(n)); melde(neu.length > 1 ? 'Kopien hängen.' : l[0].art === 'moebel' ? 'Kopie steht.' : l[0].art === 'einbau' ? 'Kopie ist da.' : 'Kopie hängt.', true);
}
function sperre(l) { merken(); const an = !l.every(fest); l.forEach(o => { S.v['bild:Sperren@' + o.id] = an; }); zeichne(); seite(0); melde(an ? l.length > 1 ? 'Diese Bilder bleiben, wo sie sind.' : `${l[0].name} bleibt, wo es ist.` : l.length > 1 ? 'Wieder beweglich.' : `${l[0].name} ist wieder beweglich.`); }
function dreh() {
  app.classList.toggle('d3', S.d3);
  raum.style.transform = S.d3 ? `translate3d(${breit ? 24 : 12}px,${breit ? -14 : 34}px,-${Math.round(B * u * .34)}px) rotateX(-5deg) rotateY(${S.dreh}deg)` : 'none';
}

/* ---------- Wege ---------- */
const grundM = m => ({ messen: 'messen', haengen: 'haengen' })[m] || '', grund = () => grundM(S.modus);
const wurzel = r => r.split('/')[0], tiefe = r => !r ? 0 : r.endsWith('/alles') ? 1.5 : r.includes('/') ? 2 : 1;
const TITEL = { bild: () => sel()?.name, moebel: () => sel()?.name, einbau: () => sel()?.name, mehrere: () => S.viele.length === 1 ? '1 Bild' : `${S.viele.length} Bilder`, wand: () => X.ort(), plus: () => 'Was kommt dazu?', messen: () => X.ort(), ort: () => 'Wohnzimmer', haengen: () => `${bilder().length} Löcher` };
function nav(r, o = {}) {
  r = ZU[r] || (r === 'wand' ? '' : r);
  { const d = wurzel(r); if (REST[d]) { const i = REST[d].findIndex(g => g[3] === r); if (i >= 0 || /\/(mehr|alles)$/.test(r)) { S.reg = o.reg ?? Math.max(0, i); S.det = o.det || null; r = d + '/alles'; } } }
  if (!r) r = grundM(o.modus || S.modus); if (o.sel && !obj(o.sel)) { r = grundM(o.modus || S.modus); o.sel = null; } if (o.viele) { o.viele = o.viele.filter(obj); if (!o.viele.length && wurzel(r) === 'mehrere') r = ''; } $('#auf').removeAttribute('data-auf');
  const alt = S.route, neu = { r, sel: o.sel !== undefined ? o.sel : S.sel, viele: o.viele || (wurzel(r) === 'mehrere' ? S.viele : []), modus: o.modus || S.modus };
  if (!['bild', 'moebel', 'einbau'].includes(wurzel(r))) neu.sel = null;
  if (!o.pop && (o.p && !o.still || alt !== r || neu.modus !== S.modus || neu.sel !== S.sel)) history.pushState(neu, '');
  if (r === 'messen/waende') S.P = o.p || { was: 'raum' }; if (!o.pop) history.replaceState({ ...history.state, p: S.P }, '');
  const modusNeu = neu.modus !== S.modus;
  if (S.d3 && r) { S.d3 = false; dreh(); }
  Object.assign(S, { route: r, sel: neu.sel, viele: neu.viele, modus: neu.modus });
  const ton = { messen: 'blau', haengen: 'tanne' }[S.modus] || 'papier'; app.dataset.ton = ton; blatt.dataset.ton = ton;
  if (S.nah && neu.sel === null) { S.nah = false; stelle(true); } else if (S.nah && !p?.zog) stelle(true);
  leiste(); zeichne();
  seite(0, o.licht, true);
  lage(true); X.wechsel();
}
addEventListener('popstate', e => { finden(false, true); const s = e.state || { r: '', modus: 'gestalten' }; nav(s.r, { pop: 1, p: s.p && { ...s.p, feld: 0 }, sel: obj(s.sel) ? s.sel : null, viele: s.viele, modus: s.modus }); });
function lage(gleiten) {
  const n = seiten.querySelector('.s'); if (!n || !F0) return; const klein = istKlein(), voll = X.an() && X.voll(), kh = klein ? 0 : 48, fh = ohneFuss() ? 0 : FH;
  const w = klein ? S.zieh ? 0 : F0.w : F0.w; n.style.cssText = `inset:auto;left:0;top:0;height:auto;overflow:visible;width:${w ? w + 'px' : 'max-content'}`; const bw = w || n.offsetWidth, nat = X.an() && !breit && !voll ? X.hoehe() - 52 : n.querySelector('.reg') ? 2000 : n.offsetHeight, h = Math.min(nat + kh + fh, voll ? F0.voll : F0.h);
  n.style.cssText = `width:${bw}px;left:50%;margin-left:${-bw / 2}px;right:auto;${klein ? `top:auto;bottom:0;height:${h - fh}px;overflow:hidden` : ''}`;
  if (!gleiten) blatt.classList.add('zieht');
  blatt.classList.toggle('klein', klein); Object.assign(blatt.style, { left: F0.cx + 'px', bottom: '14px', width: bw + 'px', height: h + 'px' }); blatt.style.setProperty('--fw', bw + 'px'); blatt.style.setProperty('--kh', kh + 'px'); blatt.style.setProperty('--fh', fh + 'px');
  const zuG = S.d3 || S.nah || S.modus !== 'gestalten' || h > 112; ruhe.toggleAttribute('data-weg', zuG); ruhe.inert = zuG;
  $('#nachbar').style.visibility = S.modus === 'haengen' || S.einzeln || S.nah || !breit && h > HHfrei() ? 'hidden' : '';
  if (!gleiten) { blatt.offsetHeight; blatt.classList.remove('zieht'); }
  const z = n.querySelector('.leuchtet[data-k]'); if (z && !klein) n.scrollTop += z.getBoundingClientRect().top - n.getBoundingClientRect().top - Math.max(0, (n.clientHeight - z.offsetHeight) / 2);
}
const HHfrei = () => app.clientHeight - G0.y - H * G0.u - 60;
/* ---------- Das Menü: klein eine Reihe, gross eine Seite. Immer dieselbe Fläche. ---------- */
const WEG = 3;
const istKlein = () => !X.an() && (!!S.zieh || S.d3 || ['', 'bild', 'moebel', 'einbau', 'mehrere', 'messen', 'haengen'].includes(S.route));
const MODI = [['messen', 'Messen', 'tape'], ['gestalten', 'Gestalten', 'bilderwand'], ['haengen', 'Hängen', 'hammer']];
const TUN = { bild: ['Fokus', 'Sperren', 'Mehrere', 'Kopie', 'Löschen', 'Alles'], moebel: ['Fokus', 'Kopie', 'Löschen', 'Alles'], einbau: ['Fokus', 'Kopie', 'Löschen', 'Alles'], mehrere: ['Alle', 'Sperren', 'Kopie', 'Löschen'] };
const ZEI = { Fokus: 'focus', Kopie: 'copy', Mehrere: 'cursor', Sperren: 'lock', Löschen: 'trash', Alle: 'for-all', Alles: 'list', Mehr: 'more' };
const REIHE = { bild: ['Rahmen', 'Grösse', 'Lage', 'Kopie', 'Löschen', 'Mehr'], moebel: ['Grösse', 'Modell', 'Farbe', 'Kopie', 'Löschen', 'Mehr'], einbau: ['Grösse', 'Form', 'Farbe', 'Kopie', 'Löschen', 'Mehr'], mehrere: ['Ausrichten', 'Verteilen', 'Abstand', 'Kopie', 'Löschen', 'Mehr'], messen: ['Grösse', 'Einbauen', 'Decke', 'Wände', 'Mehr'], haengen: ['Drucken', 'Offen', 'Mehr'] };
function gedrueckt(d, t) { const l = d === 'mehrere' ? gewaehlt() : sel() ? [sel()] : []; return { Fokus: !!S.nah, Sperren: l.length && l.every(fest), Alle: d === 'mehrere' && l.length === bilder().length }[t]; }
function knopf(d, t, kl, s = 22) {
  const k = (K[d] || []).find(x => x[0] === t), ziel = k ? k[2] || t.toLowerCase() : t === 'Mehr' ? 'mehr' : '!' + t, an = k || !['Fokus', 'Sperren', 'Alle'].includes(t) ? '' : ` aria-pressed="${!!gedrueckt(d, t)}"`;
  const sch = ziel[0] === '?' ? ` role="switch" aria-pressed="${!!wert(d + ':' + ziel.slice(1))}"` : '';
  return `<button class="${kl}${/Löschen|Leeren/.test(t) ? ' rot' : ''}" data-ka="${d}|${ziel}"${an}${sch}>${ic(k ? k[1] : ZEI[t], s)}<span>${t}</span></button>`;
}
const wandNr = () => { const o = sel(), r = B - o.x - o.w; return r < o.x ? [rund(r), 'von rechts'] : [rund(o.x), 'von links']; };
const FH = 62, DING = ['bild', 'moebel', 'einbau', 'mehrere'];
const ohneFuss = () => !!S.zieh || S.route === 'haengen/los' || S.route === 'messen/start' || wurzel(S.route) === 'ort' || app.classList.contains('tippt');
function platzKnopf(d, [t, i, z, tat]) {
  const id = z === '3d' ? 'data-tun="3d"' : z[0] === '#' ? `data-kurz="${esc(z.slice(1))}"` : z[0] === '!' || z[0] === '?' ? `data-ka="${d}|${z}"` : `data-auf="${z}"`;
  return `<button class="i${tat ? ' voll' : ''}${/Löschen|Leeren/.test(t) ? ' rot' : ''}" ${id}>${ic(tat && z === '!Loslegen' && gratis ? 'lock' : i, 22)}<span>${t}</span></button>`;
}
function gedr(d, [t, , z]) {
  if (z === '3d') return S.d3; if (z[0] === '?') return !!wert(d + ':' + z.slice(1)); if (z[0] === '#') return false; if (z[0] === '!') return !!gedrueckt(d, z.slice(1));
  const r = S.route; return z === r || z === 'plus' && wurzel(r) === 'plus' || /\/(mehr|alles)$/.test(z) && (r === d + '/alles' || !DING.includes(d) && MEHR[d].some(m => m[2] === r));
}
/* Nur was sich ändert, wechselt. «Mehr» und die gleichen Fragen bleiben stehen. */
function fuss() {
  const f = $('#fuss'), d = fuer(), aus = ohneFuss(); f.inert = aus; f.toggleAttribute('data-aus', aus);
  const l = PLATZ[d]; 
  l.forEach((q, n) => { const key = d + q[0] + (q[3] && gratis ? 'g' : ''), alt = f.children[n]; if (alt?.dataset.key === key) return; const gleich = alt && alt.textContent === q[0]; const h = document.createElement('div'); h.innerHTML = platzKnopf(d, q); const e = h.firstChild; e.dataset.key = key; alt ? alt.replaceWith(e) : f.append(e); if (alt && !gleich) e.animate(ruhig.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, delay: n * 18, fill: 'backwards', easing: OUT }); });
  l.forEach((q, n) => { const e = f.children[n], an = gedr(d, q); if (/^[!]/.test(q[2]) && !['!Fokus', '!Sperren'].includes(q[2])) e.removeAttribute('aria-pressed'); else if (e.dataset.auf) { e.setAttribute('aria-expanded', an); e.toggleAttribute('data-an', an); } else { e.setAttribute('aria-pressed', an); e.toggleAttribute('data-an', an); } });
}
const iw = () => 0;
const mehrReihe = d => `<div class="mr">${MEHR[d].map(q => { const b = platzKnopf(d, q), an = gedr(d, q); return an ? b.replace('<button ', '<button data-an aria-pressed="true" ') : b; }).join('')}</div>`;
/* Klein steht über der Reihe nur, was gerade zu sagen ist: höchstens eine Zeile */
const streifen = () => zeileOben() + (!S.zieh && !S.d3 && DING.includes(S.route) ? mehrReihe(S.route) : '');
function zeileOben() {
  if (S.zieh) { const [z, t] = wandNr(), o = sel(); return `<div class="zs"><div><b id="zq">${z}</b><span id="zt">${t}</span></div>${o.art === 'moebel' ? '' : `<div><b id="zh">${rund(H - o.y - o.h)}</b>vom Boden</div>`}</div>`; }
  if (S.meld) return `<div class="ms"><span>${esc(S.meld.t)}</span>${S.meld.rueck ? '<button data-rueck>Rückgängig</button>' : ''}</div>`;
  if (S.d3) return `<div class="ms"><span>Ziehen dreht den Raum.</span><button data-tun="umschauen">Umschauen</button></div>`;
  if (wurzel(S.route) === 'mehrere') return `<div class="ms"><span>${TITEL.mehrere()}</span></div>`;
  const off = sel() && warnt(sel()); return off ? `<button class="ms klaer" data-ziel="${esc(off[1])}">${ic('warning', 16)}<span>${esc(off[0])}</span></button>` : '';
}
function leiste() {
  if (WEG === 1) return; const [, n, i] = MODI.find(m => m[0] === S.modus);
  if (WEG === 2) { $('#mod').innerHTML = `${ic(i, 22)}<span>${n}</span>${ic('down', 16)}`; $('#auf').innerHTML = MODI.map(([k, t, z]) => `<button data-modus="${k}" aria-current="${k === S.modus}">${ic(z, 23)}${t}</button>`).join(''); return; }
  if (!$('#modi').children.length) $('#modi').innerHTML = MODI.map(([k, t, z]) => `<button data-modus="${k}" aria-label="${t}">${ic(z, 21)}<span>${t}</span></button>`).join('');
  $$('#modi button').forEach(b => b.setAttribute('aria-current', b.dataset.modus === S.modus));
}

/* ---------- Kacheln: das Häufige ---------- */
/* Dieselben Wörter überall: Reihe, Liste und Suche. Das alte Wort findet die Suche weiterhin. */
{
  const seite = { 'bild/tauschen': 'Foto', 'bild/rahmen': 'Aussehen', 'moebel/farbe': 'Aussehen', 'einbau/farbe': 'Aussehen', 'wand/farbe': 'Aussehen', 'wand/boden': 'Aussehen', 'haengen/masse': 'Tabelle', 'haengen/offen': 'Zu klären' }, name = { Fokus: 'Zoom', 'Masse zeigen': 'Abstände zeigen', 'Mehrere wählen': 'Auswählen' };
  FUNKTIONEN.forEach(f => { if (seite[f.ort]) { f.auch += ' ' + f.seite; f.seite = seite[f.ort]; } if (!f.ort.includes('/') && name[f.name]) { f.auch += ' ' + f.name; f.name = name[f.name]; } if (f.ding === 'Plus') f.ding = 'Dazu'; });
}
/* Das Denksystem. Fünf Plätze, immer dieselben Fragen:
   1 Wie sieht es aus?  2 Wie gross?  3 Wo?  4 Das Eigene: beim Bild das Foto, beim Möbel das Modell, an der Wand «Dazu».  5 Mehr.
   Ist etwas gewählt, steht darüber, was man damit tut. Löschen liegt immer rechts aussen, über «Mehr».
   [Wort, Zeichen, Ziel]  Ziel: Seite, !Handlung, ?Schalter, 3d */
const PLATZ = {
  wand: [['Aussehen', 'aussehen', 'wand/aussehen'], ['Abstände', 'masse', '?Masse zeigen'], ['3D', 'cube', '3d'], ['Dazu', 'plus', 'plus', 1], ['Mehr', 'more', 'wand/alles']],
  bild: [['Aussehen', 'aussehen', 'bild/aussehen'], ['Grösse', 'groesse', 'bild/groesse'], ['Lage', 'lage', 'bild/lage'], ['Foto', 'motif', 'bild/foto'], ['Mehr', 'more', 'bild/alles']],
  moebel: [['Aussehen', 'aussehen', 'moebel/aussehen'], ['Grösse', 'groesse', 'moebel/groesse'], ['Lage', 'lage', 'moebel/lage'], ['Modell', 'furniture', 'moebel/modell'], ['Mehr', 'more', 'moebel/alles']],
  einbau: [['Aussehen', 'aussehen', 'einbau/aussehen'], ['Grösse', 'groesse', 'einbau/groesse'], ['Lage', 'lage', 'einbau/lage'], ['Form', 'form', 'einbau/form'], ['Mehr', 'more', 'einbau/alles']],
  mehrere: [['Ausrichten', 'align-top', 'mehrere/ausrichten'], ['Verteilen', 'distribute-h', 'mehrere/verteilen'], ['Abstand', 'spacing', 'mehrere/abstand'], ['Gruppe', 'group', 'mehrere/gruppe'], ['Mehr', 'more', 'mehrere/alles']],
  messen: [['Material', 'material', 'messen/material'], ['Grösse', 'groesse', 'messen/groesse'], ['Wände', 'walls', 'messen/waende'], ['Dazu', 'plus', 'plus/einbauen', 1], ['Mehr', 'more', 'messen/alles']],
  haengen: [['Zu klären', 'warning', 'haengen/offen'], ['Womit', 'womit', 'haengen/womit'], ['Drucken', 'print', 'haengen/drucken'], ['Loslegen', 'los', '!Loslegen', 1], ['Mehr', 'more', 'haengen/alles']]
};
const MEHR = {
  wand: [['Linien', 'align-middle', 'wand/linien'], ['Ansicht', 'ansicht', 'wand/ansicht'], ['Auswählen', 'mehrere', '!Mehrere wählen'], ['Leeren', 'trash', '!Wand leeren']],
  bild: [['Rückseite', 'rueckseite', 'bild/rueckseite'], ['Auswählen', 'mehrere', '!Mehrere'], ['Kopie', 'copy', '!Kopie'], ['Zoom', 'zoom-in', '!Fokus'], ['Löschen', 'trash', '!Löschen']],
  moebel: [['Abstand', 'spacing', '#moebel/lage:Luft bis zum Bild'], ['Schrauben', 'womit', '#moebel/modell:Schrauben'], ['Kopie', 'copy', '!Kopie'], ['Zoom', 'zoom-in', '!Fokus'], ['Löschen', 'trash', '!Löschen']],
  einbau: [['Leitung', 'outlet', '#einbau/leitung:Leitung'], ['Name', 'edit', '#einbau/lage:Name'], ['Kopie', 'copy', '!Kopie'], ['Zoom', 'zoom-in', '!Fokus'], ['Löschen', 'trash', '!Löschen']],
  mehrere: [['Treppe', 'stairs', '#mehrere/verteilen:Auf eine Treppe legen'], ['Alle', 'for-all', '!Alle'], ['Kopie', 'copy', '!Kopie'], ['Sperren', 'lock', '!Sperren'], ['Löschen', 'trash', '!Löschen']],
  messen: [['Decke', 'ceiling', 'messen/decke'], ['Einheit', 'ruler', 'messen/einheit']],
  haengen: [['Tabelle', 'table', 'haengen/masse'], ['Höhe', 'hoehe', 'haengen/hoehe'], ['Prüfen', 'check', 'haengen/vorher'], ['Ablauf', 'ablauf', 'haengen/reihenfolge'], ['Gerade?', 'gerade', '!Gerade?']]
};
/* «Mehr» zeigt nur, was unten keinen Platz hat. [Register, Zeichen, Funktionen, Seiten, die ganz hierher gehören] */
const FORM = +(location.hash.match(/^#([123])/) || [0, 1])[1];
const REST = {
  bild: [['Allgemein', 'settings', ['bild:Umbenennen', 'bild:Sperren', 'bild/groesse:Rahmentyp', 'bild/rueckseite:Tiefe', 'bild/rueckseite:Gewicht']],
    ['Rückseite', 'rueckseite', ['bild/rueckseite:Aufhänger', 'bild/rueckseite:Von oben', 'bild/rueckseite:Von der linken Kante', 'bild/rueckseite:In die Mitte', 'bild/rueckseite:Spiegeln', 'bild/rueckseite:Noch ein Aufhänger'], 'bild/rueckseite'],
    ['Für alle', 'for-all', ['bild/rahmen:Für alle Bilder', 'bild/rueckseite:Für andere Bilder', 'bild/rueckseite:Nächstes Bild', 'bild/rueckseite:Bohrdaten kopieren']]],
  moebel: [['Möbel', 'furniture', ['moebel/lage:Luft bis zum Bild', 'moebel/groesse:Tiefe', 'moebel/modell:Schrauben']]],
  einbau: [['Fenster', 'window', ['einbau/leitung:Leitung', 'einbau/leitung:Kaminzug', 'einbau/form:Bilder darin', 'einbau/lage:Name'], 'einbau/leitung']],
  mehrere: [['Bilder', 'mehrere', ['mehrere/verteilen:Auf eine Treppe legen', 'mehrere/abstand:Symmetrisch', 'mehrere/gruppe:Breite und Höhe', 'mehrere/abstand:Regeln lösen']]],
  wand: [['Linien', 'align-middle', ['wand/linien:Augenhöhe', 'wand/linien:Linie zeigen', 'wand/linien:Neue Linie', 'wand/linien:Linie lösen'], 'wand/linien'],
    ['Ansicht', 'ansicht', ['wand/ansicht:Bilder', 'wand/ansicht:Bohrpunkte', 'wand/ansicht:Hilfen beim Schieben', 'wand/ansicht:Linien'], 'wand/ansicht'],
    ['Wand', 'template', ['wand:Mehrere wählen', 'wand:Ganze Wand zeigen', 'wand:Wand leeren']]],
  messen: [['Decke', 'ceiling', ['messen/decke:Decke', 'messen/decke:Höhe am Ende', 'messen/decke:Neigung'], 'messen/decke'], ['Einheit', 'ruler', ['messen/einheit:Einheit', 'messen:Schutz'], 'messen/einheit']],
  haengen: [['Tabelle', 'table', ['haengen/masse:Alle Masse'], 'haengen/masse'], ['Höhe', 'hoehe', ['haengen/hoehe:Höhe mit', 'haengen/hoehe:Laserlinie', 'haengen:Gerade?'], 'haengen/hoehe'],
    ['Prüfen', 'check', ['haengen/vorher:Breite der Wand', 'haengen/vorher:Sofa'], 'haengen/vorher'], ['Ablauf', 'ablauf', ['haengen/reihenfolge:Reihenfolge'], 'haengen/reihenfolge']]
};
/* [Zeichen, kurzes Wort für die Kachel, volles Wort, wo der Name allein nicht reicht] */
const ZK = { 'bild/rueckseite:Aufhänger': ['haken'], 'bild/rueckseite:Von oben': ['vonoben', 'Von oben', 'Ab Oberkante'], 'bild/rueckseite:Von der linken Kante': ['vonlinks', 'Von links', 'Ab linker Kante'], 'bild/rueckseite:In die Mitte': ['align-center', 'Mitte', 'Aufhänger in die Mitte'], 'bild/rueckseite:Spiegeln': ['mirror', 'Spiegeln', 'Aufhänger spiegeln'], 'bild/rueckseite:Noch ein Aufhänger': ['plus', 'Noch einer'],
  'bild:Umbenennen': ['edit', 'Name'], 'bild:Sperren': ['lock'], 'bild/groesse:Rahmentyp': ['sheets', 'Typ'], 'bild/rueckseite:Tiefe': ['leinwand'], 'bild/rueckseite:Gewicht': ['weight'],
  'bild/rahmen:Für alle Bilder': ['aussehen', 'Aussehen', 'Aussehen für alle'], 'bild/rueckseite:Für andere Bilder': ['haken', 'Aufhänger', 'Aufhänger für andere'], 'bild/rueckseite:Nächstes Bild': ['next', 'Nächstes', 'Rückseite des nächsten'], 'bild/rueckseite:Bohrdaten kopieren': ['copy', 'Bohrdaten'],
  'moebel/lage:Luft bis zum Bild': ['spacing', 'Luft'], 'moebel/groesse:Tiefe': ['leinwand'], 'moebel/modell:Schrauben': ['womit'], 'einbau/leitung:Leitung': ['outlet'], 'einbau/leitung:Kaminzug': ['fireplace'], 'einbau/form:Bilder darin': ['motif'], 'einbau/lage:Name': ['edit'],
  'mehrere/verteilen:Auf eine Treppe legen': ['stairs', 'Treppe'], 'mehrere/abstand:Symmetrisch': ['mirror', 'Symmetrie'], 'mehrere/gruppe:Breite und Höhe': ['groesse', 'Masse'], 'mehrere/abstand:Regeln lösen': ['unlink', 'Lösen'],
  'wand/linien:Augenhöhe': ['augenhoehe', 'Höhe', 'Ab Boden'], 'wand/linien:Linie zeigen': ['linie', 'Zeigen'], 'wand/linien:Neue Linie': ['plus'], 'wand/linien:Linie lösen': ['unlink', 'Lösen'], 'wand/ansicht:Bilder': ['motif'], 'wand/ansicht:Bohrpunkte': ['drill-card', 'Löcher'], 'wand/ansicht:Hilfen beim Schieben': ['lage', 'Hilfen', 'Hilfen'], 'wand/ansicht:Linien': ['linie'],
  'wand:Mehrere wählen': ['mehrere'], 'wand:Ganze Wand zeigen': ['fit', 'Ganz'], 'wand:Wand leeren': ['trash', 'Leeren'],
  'messen/decke:Decke': ['ceiling'], 'messen/decke:Höhe am Ende': ['hoehe', 'Am Ende'], 'messen/decke:Neigung': ['form'], 'messen/einheit:Einheit': ['ruler'], 'messen:Schutz': ['lock'],
  'haengen/masse:Alle Masse': ['table', 'Tabelle'], 'haengen/hoehe:Höhe mit': ['hoehe', 'Messen mit'], 'haengen/hoehe:Laserlinie': ['linie', 'Laser'], 'haengen:Gerade?': ['gerade'], 'haengen/vorher:Breite der Wand': ['masse', 'Wand'], 'haengen/vorher:Sofa': ['furniture'], 'haengen/reihenfolge:Reihenfolge': ['ablauf', 'Ablauf'] };
/* Diese ziehen ganz nach «Mehr»; ihre alte Seite wird dadurch kürzer */
const ZIEHT = new Set(['bild/groesse:Rahmentyp', 'moebel/lage:Luft bis zum Bild', 'moebel/groesse:Tiefe', 'moebel/modell:Schrauben', 'einbau/form:Bilder darin', 'einbau/lage:Name', 'mehrere/verteilen:Auf eine Treppe legen', 'mehrere/abstand:Symmetrisch', 'mehrere/gruppe:Breite und Höhe', 'mehrere/abstand:Regeln lösen']);
const restVon = k => { const d = wurzel(k.split(':')[0]), i = (REST[d] || []).findIndex(g => g[2].includes(k)); return i < 0 || k.includes('/') && !ZIEHT.has(k) && REST[d].every(g => g[3] !== k.split(':')[0]) ? null : [d, i]; };
/* Eine Seite kann mehrere Zuhause zusammenfassen */
const TEILS = { 'bild/aussehen': ['bild/rahmen'], 'bild/foto': ['bild/tauschen'], 'moebel/aussehen': ['moebel/farbe'], 'einbau/aussehen': ['einbau/farbe'], 'wand/aussehen': ['wand/farbe', 'wand/boden'] };
const ZU = Object.fromEntries(Object.entries(TEILS).flatMap(([z, l]) => l.map(o => [o, z])));
const fuer = () => { const d = wurzel(S.route); return PLATZ[d] && d !== 'wand' && d !== 'messen' ? d : S.modus === 'messen' ? 'messen' : S.modus === 'haengen' ? 'haengen' : 'wand'; };
const basis = d => ({ wand: '', messen: 'messen', haengen: 'haengen' })[d] ?? d;
const K = {
  bild: [['Tauschen', 'swap'], ['Rahmen', 'niche', 'rahmen'], ['Grösse', 'ruler', 'groesse'], ['Lage', 'spacing', 'lage'], ['Rückseite', 'rail', 'rueckseite'], ['Ausschnitt', 'fit', '>bild/tauschen:Ausschnitt']],
  mehrere: [['Ausrichten', 'align-top'], ['Verteilen', 'distribute-h'], ['Abstand', 'fixed'], ['Gruppe', 'group']],
  moebel: [['Grösse', 'ruler', 'groesse'], ['Modell', 'furniture'], ['Farbe', 'roller'], ['Lage', 'spacing']],
  einbau: [['Grösse', 'ruler', 'groesse'], ['Lage', 'spacing'], ['Form', 'window'], ['Farbe', 'roller']],
  wand: [['Farbe', 'roller'], ['Boden', 'grid'], ['Linien', 'align-middle'], ['Ansicht', 'layers'], ['Masse', 'tape', '?Masse zeigen'], ['Mehrere', 'cursor', '!Mehrere wählen'], ['Ganz', 'fit', '!Ganze Wand zeigen'], ['Leeren', 'trash', '!Wand leeren']],
  plus: [['Bilder', 'photo'], ['Rahmen', 'frame-add'], ['Möbel', 'furniture', 'moebel'], ['Einbauen', 'door'], ['Vorlagen', 'template'], ['Poster', 'poster'], ['Leinwand', 'leinwand'], ['Museum', 'museum']],
  messen: [['Grösse', 'ruler', 'groesse'], ['Einbauen', 'door', '>plus/einbauen'], ['Decke', 'ceiling'], ['Wände', 'walls', 'waende'], ['Material', 'layers'], ['Einheit', 'tape'], ['Ständer', 'spacing', '>messen/material:Ständer suchen'], ['Ecke', 'room', '>messen/waende:Ecke']],
  ort: [['Wände', 'walls', 'waende'], ['Ideen', 'ideas'], ['Projekte', 'projects'], ['Raum', 'room', '!Ganzer Raum'], ['Sichern', 'backup'], ['Einstellen', 'settings', 'einstellungen'], ['Hilfe', 'hilfe'], ['Pass', 'unlock']],
  haengen: [['Drucken', 'print'], ['Masse', 'table'], ['Womit', 'switch'], ['Höhe', 'align-middle', 'hoehe'], ['Prüfen', 'check', 'vorher'], ['Ablauf', 'list', 'reihenfolge'], ['Offen', 'warning'], ['Gerade?', 'minus', '!Gerade?']]
};
let gratis = false;
const GESPERRT = /^(plus\/bilder:Neue Fotos|bild\/tauschen:Neues Foto|messen\/waende:Wand dazu|ort\/ideen:Vergleichen|ort\/projekte:(Neues Projekt|Kopie|Als Kopie)|ort\/waende:Neuer Raum|haengen:Loslegen|haengen\/drucken:.*|plus\/typ:Typ sichern|plus\/vorlagen:Über die Ecke)/;
const zuGratis = k => gratis && GESPERRT.test(k);
const eintrag = k => FUNKTIONEN.find(f => f.key === k);
function wert(k) {
  const o = sel(), b = o && k.startsWith('bild/');
  if (b && ZAHL[k]) return ZAHL[k][0](o);
  if (b && k.split(':')[1] in o.v) return o.v[k.split(':')[1]];
  if (k === 'messen/groesse:Breite') return B;
  if (k === 'wand:Masse zeigen') return S.masse;
  if (k === 'wand/boden:Boden') return S.boden;
  const vk = b || o && k.startsWith(o.art) ? k + '@' + o.id : k;
  if (vk in S.v) return S.v[vk];
  const f = eintrag(k); if (!f) return;
  if (f.spec[0] === 's') return f.spec[2] === '1';
  if (f.spec[0] === 'n') return parseFloat(f.spec.slice(2));
  if (f.spec[0] === 'c') return (f.spec.slice(2).split(',').find(x => x.endsWith('*')) || '').replace('*', '');
}
const ZAHL = {
  'bild/lage:Von links': [o => o.x, (o, v) => o.x = v], 'bild/lage:Von rechts': [o => B - o.x - o.w, (o, v) => o.x = B - o.w - v],
  'bild/lage:Bis zum Boden': [o => H - o.y - o.h, (o, v) => o.y = H - o.h - v], 'bild/lage:Bis zur Decke': [o => o.y, (o, v) => o.y = v],
  'bild/lage:Abstand zum Nachbarn': [o => { const n = nachbarn(o); return n ? n.x - o.x - o.w : 0; }, (o, v) => { const n = nachbarn(o); if (n) o.x = n.x - o.w - v; }],
  'bild/groesse:Breite': [o => o.w, (o, v) => o.w = Math.max(10, v)], 'bild/groesse:Höhe': [o => o.h, (o, v) => { const m = o.y + o.h / 2; o.h = Math.max(10, v); o.y = m - o.h / 2; }],
  'bild/groesse:Übliche Grössen': [o => [`${o.w}×${o.h}`, `${o.h}×${o.w}`].find(g => ['30×40', '40×50', '50×70', '70×100'].includes(g)), (o, v) => { let [w, h] = v.split('×').map(Number); if (o.w > o.h) [w, h] = [h, w]; mitte(o, w, h); }],
  'bild/groesse:Hoch oder quer': [o => o.w > o.h ? 'Quer' : 'Hoch', (o, v) => { if ((o.w > o.h) !== (v === 'Quer')) mitte(o, o.h, o.w); }]
};
const mitte = (o, w, h) => { o.x += (o.w - w) / 2; o.y += (o.h - h) / 2; o.w = w; o.h = h; };
const nachbarn = o => bilder().filter(b => b !== o && b.x >= o.x + o.w - 1 && b.y < o.y + o.h && b.y + b.h > o.y).sort((a, b) => a.x - b.x)[0];
function setze(k, v) {
  if (k === 'messen/groesse:Breite') { X.setzeBreite(v); S.neu = false; return zeichne(); }
  const o = sel(); if (o && o.art === 'bild' && fest(o) && /^bild\/(lage|groesse)/.test(k)) return melde(`${o.name} ist gesperrt.`); merken();
  if (o && o.art === 'bild' && ZAHL[k]) ZAHL[k][1](o, v);
  else if (o && o.art === 'bild' && k.split(':')[1] in o.v) o.v[k.split(':')[1]] = v;
  else if (k === 'wand:Masse zeigen') S.masse = v;
  else if (k === 'wand/boden:Boden') { S.boden = v; if (!S.v.bodenGesehen) { S.v.bodenGesehen = 1; melde('Den Boden siehst du in 3D.'); } }
  else S.v[o && k.startsWith(o.art) ? k + '@' + o.id : k] = v;
  if (k.startsWith('mehrere/ausrichten')) richte(k, v);
  if (k === 'mehrere/verteilen:Gleiche Lücken') verteile(v);
  if (k === 'bild/lage:Höhe halten' && v === 'Augenhöhe') o.y = H - 150 - o.h / 2;
  zeichne();
}
const gewaehlt = () => S.viele.map(obj).filter(Boolean);
function richte(k, v) { const g = gewaehlt(); if (g.length < 2) return; if (g.some(fest)) return melde('Darunter ist ein gesperrtes Bild.'); const q = k.includes('Seitlich'), a = q ? 'x' : 'y', l = q ? 'w' : 'h', min = Math.min(...g.map(o => o[a])), max = Math.max(...g.map(o => o[a] + o[l])); g.forEach(o => o[a] = v === 'Mitte' ? (min + max - o[l]) / 2 : /Oben|Links/.test(v) ? min : max - o[l]); }
function verteile(v) { if (gewaehlt().some(fest)) return melde('Darunter ist ein gesperrtes Bild.'); const a = v === 'Quer' ? 'x' : 'y', l = v === 'Quer' ? 'w' : 'h', g = gewaehlt().sort((p, q) => p[a] - q[a]); if (g.length < 3) return melde('Dafür braucht es drei Bilder.'); const s = g[0][a], e = g.at(-1)[a] + g.at(-1)[l], lu = (e - s - g.reduce((n, o) => n + o[l], 0)) / (g.length - 1); let p = s; g.forEach(o => { o[a] = p; p += o[l] + lu; }); }

/* ---------- Zeilen aus dem Verzeichnis ---------- */
const einheit = f => (f.spec.match(/ (cm|kg|°)$/) || [])[1] || '';
function heute(f) {
  const v = wert(f.key);
  if (f.spec[0] === 's') return v ? 'Ein' : 'Aus';
  if (f.spec[0] === 'n') return `${rund(v)} ${einheit(f)}`.trim();
  if (f.spec[0] === 'c') return v || '';
  if (f.spec[0] === 'i') return f.spec.slice(2);
  if (f.spec[0] === 't') return f.spec.slice(2);
  if (f.key === 'wand/boden:Boden') return S.boden;
  if (f.key === 'wand/farbe:Wandfarbe') return (WANDF.find(w => w[0] === S.wf) || ['', 'Leinen'])[1];
  if (f.key === 'haengen/offen:Offene Punkte') return String(stellen().length);
  return '';
}
const doppelt = f => !(ZU[f.ort] && TEILS[ZU[f.ort]].length > 1) && f.name === f.seite || ['Deine Bilder', 'Werke', 'Wandfarbe', 'Leerer Rahmen', 'Übliche Grössen', 'Woraus ist die Wand', 'Alle Masse', 'Offene Punkte', 'Wand', 'Idee', 'Projekt', 'Von oben', 'Höhe mit', 'Befestigung', 'Reihenfolge', 'Der Pass', 'Welche Regel gilt'].includes(f.name);
function zeile(f) {
  const [art] = f.spec, k = esc(f.key), t = esc(f.name), titel = doppelt(f) ? '' : `<b>${t}</b>`;
  if (art === 'k') return `<div class="z" data-k="${k}">${titel}${KK[f.spec.slice(2)](f)}</div>`;
  if (art === 'c') return `<div class="z" data-k="${k}" role="group" aria-label="${t}">${titel}<div class="quer">${f.spec.slice(2).split(',').map(x => x.replace('*', '')).map(x => `<button class="w" data-c="${k}" data-v="${x}" aria-pressed="${wert(f.key) === x}">${FARBE[x] && /arbe|Passepartout/.test(f.name) ? `<em style="background:${FARBE[x]}"></em>` : ''}${x}</button>`).join('')}</div></div>`;
  if (art === 'n') { const offen = f.key === 'messen/groesse:Höhe' || (S.neu || !X.gemessen()) && f.key === 'messen/groesse:Breite'; return `<div class="zeile" data-k="${k}"><span>${t}</span><div class="zahlfeld${offen ? ' offen' : ''}"><button data-n="${k}" data-d="-1" aria-label="${t}, weniger">${ic('minus', 20)}</button><input inputmode="decimal" data-zahl="${k}" value="${heute(f)}" aria-label="${t}"><button data-n="${k}" data-d="1" aria-label="${t}, mehr">${ic('plus', 20)}</button></div></div>`; }
  if (art === 's') return `<button class="zeile" role="switch" data-k="${k}" data-s="${k}" aria-checked="${!!wert(f.key)}"><span>${t}</span><span class="schalter"></span></button>`;
  if (art === 't') return `<div class="zeile" data-k="${k}"><span>${t}</span><input class="wortfeld" value="${esc(f.spec.slice(2))}" aria-label="${t}"></div>`;
  if (art === 'i') return `<div class="zeile info" data-k="${k}"><span>${t}</span><small>${esc(f.spec.slice(2))}</small></div>`;
  return `<button class="zeile" data-k="${k}" data-a="${k}"><span>${t}</span>${zuGratis(f.key) ? ic('lock', 18) : ''}</button>`;
}
const fk = (attr, innen, t) => `<button class="fk" ${attr}>${innen}<span>${t}</span></button>`, quer = h => `<div class="quer">${h}</div>`;
const maske = (w, h) => { const f = 60 / Math.max(w, h); return `<span class="form" style="background:none"><span class="leer" style="width:${w * f}px;height:${h * f}px"></span></span>`; };
const KK = {
  pool: () => quer(S.pool.map(p => `<button class="fk" data-bild="${p}" aria-label="${p.split('-')[1]}"><img src="${th(p)}" alt=""></button>`).join('') || '<span class="w">Alle hängen schon</span>'),
  museum: () => quer(WERKE.map(w => fk(`data-bild="${w[0]}"`, `<img src="${th(w[0])}" alt="">`, w[1])).join('')),
  rahmen: () => quer([[30, 40], [40, 50], [50, 70], [70, 100], [21, 30], [13, 18]].map(([w, h]) => fk(`data-neu="Rahmen,${w},${h}"`, maske(w, h), `${w}×${h}`)).join('') + fk('data-tut="Eigene Grösse"', `<span class="form">${ic('plus')}</span>`, 'Eigene')),
  poster: () => quer([[30, 40], [50, 70], [61, 91.5], [70, 100], [29.7, 42]].map(([w, h]) => fk(`data-neu="Poster,${w},${h}"`, maske(w, h).replace('class="leer"', 'class="leer" data-p style="--rf:#0002"'), w === 29.7 ? 'A3' : `${w}×${h}`)).join('')),
  leinwand: () => quer([[30, 30], [30, 40], [40, 60], [60, 80], [80, 120]].map(([w, h]) => fk(`data-neu="Leinwand,${w},${h}"`, maske(w, h), `${w}×${h}`)).join('')),
  moebel: () => `<div class="kacheln" style="height:auto;max-height:none;grid-auto-rows:78px;grid-template-columns:repeat(3,minmax(0,1fr))">${MOEBEL.map(m => { const d = WandFurniture.MODELS[m], f = Math.min(50 / d.w, 30 / d.h); return `<button class="kachel" data-moebel="${m}" style="font-size:12.500px"><span class="mz">${zeichnung(m, d.w, d.h).replace(/width="[\d.]+" height="[\d.]+" preserve/, `width="${d.w * f}" height="${Math.max(4, d.h * f)}" preserve`)}</span>${d.label}</button>`; }).join('')}</div>`,
  oeffnung: () => quer([['Fenster', 'window'], ['Tür', 'door'], ['Nische', 'niche'], ['Treppe', 'stairs']].map(einb).join('')),
  technik: () => quer([['Steckdose', 'outlet'], ['Schalter', 'switch'], ['Heizkörper', 'radiator'], ['Lavabo', 'basin']].map(einb).join('')),
  weiteres: () => quer([['Cheminée', 'fireplace'], ['Schiene', 'rail'], ['Nicht bohren', 'no-drill'], ['Frei halten', 'keep-free']].map(einb).join('')),
  vorlagen: () => quer([['Reihe', [[8, 26, 24, 32], [38, 26, 24, 32], [68, 26, 24, 32]]], ['Zwei Reihen', [[14, 14, 20, 26], [40, 14, 20, 26], [66, 14, 20, 26], [14, 46, 20, 26], [40, 46, 20, 26], [66, 46, 20, 26]]], ['Wolke', [[30, 12, 22, 30], [56, 18, 26, 20], [10, 30, 16, 22], [30, 48, 26, 20], [60, 44, 18, 26]]], ['Grosse Mitte', [[34, 14, 32, 52], [12, 24, 16, 22], [12, 52, 16, 14], [72, 20, 16, 14], [72, 40, 16, 22]]], ['Treppe', [[6, 50, 20, 26], [30, 36, 20, 26], [54, 22, 20, 26], [78, 8, 20, 26]]]].map(([n, r], i) => fk(`data-vorlage="${i}"`, `<span class="form" style="width:104px"><svg viewBox="0 0 104 84" width="96" height="66" fill="currentColor" aria-hidden="true">${r.map(q => `<rect x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}"/>`).join('')}</svg></span>`, n)).join('')),
  wandfarbe: () => `<div class="farben">${WANDF.map(([h, n]) => `<button data-wf="${h}" aria-label="${n}" aria-pressed="${S.wf === h}"><i style="background:${h}"></i></button>`).join('')}<button data-k="wand/farbe:Farbcode" data-a="wand/farbe:Farbcode" aria-label="Eigener Farbcode"><i class="eigen">${ic('plus', 16)}</i></button></div><p id="wort">${(WANDF.find(w => w[0] === S.wf) || ['', 'Leinen'])[1]}</p>`,
  grundriss: () => `<svg viewBox="0 0 320 112" width="100%" height="112" fill="none" stroke="currentColor" stroke-width="5" aria-hidden="true"><path d="M60 14h200" stroke="var(--pick)"/><path d="M260 14v84"/><path d="M60 14v84M60 98h200" stroke-width="2" stroke-dasharray="6 6" opacity=".6"/><g fill="currentColor" stroke="none" font-size="15" font-weight="500"><text x="155" y="38">A</text><text x="236" y="62">B</text></g></svg>`,
  waende: () => X.karten(),
  ideen: () => quer(['Idee A', 'Idee B'].map((w, i) => fk(`data-tut="${w}"`, `<span class="form" style="width:104px${i ? '' : ';background:var(--on)'}">${ic('template', 26)}</span>`, w)).join('') + fk('data-tut="Neue Idee"', `<span class="form" style="width:104px">${ic('plus')}</span>`, 'Neue Idee')),
  projekte: () => quer(['Wohnzimmer', 'Flur', 'Kinderzimmer'].map((w, i) => fk(`data-projekt="${w}"`, `<span class="form" style="width:112px;background:${['var(--wf)', '#a6b199', '#debeb1'][i]}">${ic('motif', 26)}</span>`, w)).join('')),
  masse: () => `<table class="tab"><tr><th>Loch</th><th>Von links</th><th>Vom Boden</th></tr>${bilder().map((b, i) => `<tr><td>${i + 1}  ${b.name}</td><td>${rund(b.x + b.w / 2)}</td><td>${rund(H - b.y - 6)}</td></tr>`).join('')}</table>`,
  boden: () => quer([['Parkett', 'repeating-linear-gradient(90deg,#b98f62 0 13px,#a97f52 13px 26px)'], ['Fischgrat', 'repeating-linear-gradient(45deg,#b98f62 0 9px,#a27648 9px 18px)'], ['Fliesen', 'repeating-linear-gradient(90deg,#0000 0 31px,#b9b6ae 31px 32px),repeating-linear-gradient(#dbd8d0 0 31px,#b9b6ae 31px 32px)'], ['Teppich', '#a7a294'], ['Beton', '#b5b4b0']].map(([n, b]) => `<button class="fk" data-boden="${n}" aria-pressed="${S.boden === n}" style="height:150px"><span class="form" style="width:104px;height:120px;background:${b}"></span><span>${n}</span></button>`).join('')),
  pass: () => `<div class="dauer">${[['1 Monat', 9, '#f08bb4', '#141a16'], ['2 Monate', 15, '#f25232', '#141a16'], ['3 Monate', 19, '#12472f', '#f3eee1']].map(([t, p, b, f]) => `<div style="background:${b};color:${f}"><span>${t}</span><b>CHF ${p}</b></div>`).join('')}</div><p class="satz">Eigene Fotos, mehrere Wände, der Plan und Schritt für Schritt. Kein Abo. Bald erhältlich.</p>`,
  konflikt: () => `<p class="satz" style="margin-top:0">${sel()?.name} soll 40 cm unter der Decke hängen und mit der Mitte auf 150 cm. Beides zusammen geht nicht.</p><div class="paar" style="grid-template-columns:1fr 1fr"><button class="w" data-regel="Decke" aria-pressed="${sel()?.y === 40}">Decke</button><button class="w" data-regel="Augenhöhe" aria-pressed="${sel() && Math.abs(H - sel().y - sel().h / 2 - 150) < .6}">Augenhöhe</button></div><button class="haupt" data-regelok>So lassen</button>`,
  offen: () => stellen().map(([t, z]) => `<button class="zeile" data-ziel="${z}"><span>${t}</span></button>`).join('') || '<p class="satz">Nichts mehr offen.</p>'
};
const einb = ([n, i]) => fk(`data-einbau="${n}"`, `<span class="form">${ic(i, 26)}</span>`, n);
const kachel = d => ([t, i, z]) => {
  const ziel = z || t.toLowerCase(), an = ziel[0] === '?' ? ` role="switch" aria-pressed="${!!wert(d + ':' + ziel.slice(1))}"` : '';
  return `<button class="kachel${/Löschen|Leeren/.test(t) ? ' rot' : ''}" data-ka="${d}|${ziel}"${an}>${ic(i, 24)}${t}</button>`;
};
/* ---------- Mehr: 1 Register, 2 Kacheln, 3 Zeilen ---------- */
const zk = (k, g) => ic((ZK[k] || ['more'])[0], g), voll = f => { const w = (ZK[f.key] || [])[2]; return w ? { ...f, name: w } : f; };
const mitZeichen = f => { const h = zeile(f); return f.spec[0] === 'c' || f.spec[0] === 'k' ? h.replace('<b>', '<b class="mz">' + zk(f.key, 18)) : h.replace('<span>', zk(f.key, 20) + '<span>'); };
const offenKlasse = k => /leeren$/.test(k) ? ' rot' : '';
function mehrSeite(d) {
  const G = REST[d];
  if (FORM === 1) {
    const g = G[Math.min(S.reg, G.length - 1)];
    return (G.length > 1 ? `<div class="reg" role="tablist" style="--n:${G.length}"><i style="translate:${S.reg * 100}% 0"></i>${G.map(([t, i], n) => `<button role="tab" data-reg="${n}" aria-selected="${n === S.reg}">${ic(i, 18)}<span>${t}</span></button>`).join('')}</div>` : '') + `<div class="regs" ${G.length > 1 ? 'role="tabpanel"' : ''}>${g[2].map(k => mitZeichen({ ...voll(eintrag(k)), seite: g[0] })).join('')}</div>`;
  }
  if (FORM === 2) {
    if (S.det) return zeile({ ...voll(eintrag(S.det)) });
    return G.map(([t, , l]) => (G.length > 1 && !(l.length === 1) && l[0] !== 'messen/decke:Decke' ? `<h3>${t}</h3>` : '<h3></h3>') + `<div class="kacheln" style="--c:${[6, 9].includes(l.length) ? 3 : l.length === 8 ? 4 : l.length}">${l.map(k => { const f = eintrag(k), a = f.spec[0], w = (ZK[k] || [])[1] || f.name; return `<button class="kachel${offenKlasse(k)}" data-k="${esc(k)}" aria-label="${esc(voll(f).name)}" ${a === 'a' ? `data-a="${esc(k)}"` : a === 's' ? `data-s="${esc(k)}" aria-pressed="${!!wert(k)}"` : `data-det="${esc(k)}"`}>${zk(k, 24)}<span>${esc(w)}</span>${/[nc]/.test(a) && heute(f) ? `<small>${esc(heute(f))}</small>` : ''}</button>`; }).join('')}</div>`).join('');
  }
  return G.map(([t, , l]) => (G.length > 1 ? `<h3>${t}</h3>` : '') + l.map(k => { const f = voll(eintrag(k)), a = f.spec[0]; if (/[asi]/.test(a)) return mitZeichen(f); const auf = S.det === k; return `<div class="falt" data-k="${esc(k)}"><button class="zeile" data-det="${esc(k)}" aria-expanded="${auf}">${zk(k, 20)}<span>${esc(f.name)}</span><small>${auf ? '' : esc(heute(f))}</small>${ic('down', 16)}</button>${auf ? `<div class="innen">${zeile({ ...eintrag(k) }).replace(/data-k="[^"]*"/, '')}</div>` : ''}</div>`; }).join('')).join('');
}
function inhalt(r) {
  if (X.an()) return X.inhalt();
  const d = wurzel(r);
  if (REST[d] && r === d + '/alles') return mehrSeite(d);
  if (r === 'haengen/los') return schritte();
  if (r === 'messen/start') return ['messen/groesse:Breite', 'messen/groesse:Höhe', 'messen/material:Woraus ist die Wand'].map(k => zeile(eintrag(k))).join('').replace(/ aria-pressed="true"/g, ' aria-pressed="false"') + `<div class="unten"><div class="paar"><button class="w" data-ganz>${gratis ? ic('lock', 16) : ''}Ganzer Raum</button><button class="haupt" data-los>Weiter</button></div></div>`;
  if (r.endsWith('/alles')) {
    let s = '', h = '';
    for (const f of FUNKTIONEN.filter(f => wurzel(f.ort) === d)) { if (f.seite !== s) { s = f.seite; if (s !== 'Direkt') h += `<h3>${s}</h3>`; } h += `<button class="zeile" data-liste="${esc(f.key)}"><span>${esc(f.name)}</span><small>${esc(heute(f))}</small></button>`; }
    return h;
  }
  if (!r.includes('/')) return `<div class="kacheln">${K[d].map(kachel(d)).join('')}</div>${d === 'haengen' ? '<button class="haupt" data-a="haengen:Loslegen">' + (gratis ? ic('lock', 18) : '') + 'Loslegen</button>' : ''}`;
  return (TEILS[r] || [r]).flatMap(o => FUNKTIONEN.filter(f => f.ort === o && !ZIEHT.has(f.key) && f.key !== 'wand/farbe:Farbcode')).concat(r === 'bild/lage' ? [eintrag('bild:Sperren')] : []).map(zeile).join('');
}
function seite(_, licht, ein) {
  if (!X) return; const r = S.route, klein = istKlein(), alt = seiten.querySelector('.s'), key = klein ? 'k' + (S.zieh ? 'z' : '') : r, gleich = alt && alt.dataset.r === key, rollt = gleich ? alt.scrollTop : 0, qs = gleich ? $$('#seiten .quer').map(q => q.scrollLeft) : [];
  const n = document.createElement('div'); n.className = 's' + (klein ? ' kl' : ''); n.dataset.r = key; n.innerHTML = klein ? streifen() : inhalt(r); if (!klein && X.an()) { n.className = n.firstElementChild.className; n.innerHTML = n.firstElementChild.innerHTML; }
  const f = document.activeElement?.closest?.('#seiten') && document.activeElement.dataset.ka; alt?.remove(); seiten.append(n); if (f) n.querySelector(`[data-ka="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  fuss();
  const d = wurzel(r), los = r === 'messen/start', schritt = r === 'haengen/los', alles = r.endsWith('/alles'), tiefer = !alles && r.includes('/') && (d === 'ort' || d === 'plus' && !(S.modus === 'messen' && r === 'plus/einbauen') || r === 'bild/regeln' || (MEHR[d] || []).some(m => m[2] === r));
  $('#griff').hidden = klein; const det = alles && FORM === 2 && S.det; $('#zurueck').hidden = !(tiefer || det);
  $('#griff h2').textContent = klein ? '' : det ? voll(eintrag(S.det)).name : los ? 'Wie gross ist deine Wand?' : schritt ? titelSchritt() : tiefer ? r === 'plus/typ' ? 'Neuer Rahmentyp' : (FUNKTIONEN.find(f => f.ort === r) || {}).seite : r === 'plus/einbauen' ? 'Was kommt dazu?' : TITEL[d]();
  $('#zu').hidden = los; $('#zu').innerHTML = d === 'ort' ? ic('close', 20) : 'Fertig'; $('#zu').setAttribute('aria-label', d === 'ort' ? 'Schliessen' : 'Fertig');
  $('#alles').hidden = true; $('#alles').textContent = 'Alles';
  const xk = X.kopf(); if (X.an()) { $('#zurueck').hidden = !(S.P.w || S.P.e || S.P.alles || S.P.was !== 'raum'); $('#griff h2').textContent = X.titel(); $('#alles').hidden = !xk.alles || xk.text === 'Fertig'; $('#alles').textContent = xk.text; }
  blatt.setAttribute('aria-label', $('#griff h2').textContent || 'Menü');
  if (ein && !gleich) [n, $('#griff')].forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: 60, fill: 'backwards', easing: OUT }));
  if (licht) n.querySelector(`[data-k="${CSS.escape(licht)}"]`)?.classList.add('leuchtet');
  lage(true); n.scrollTop = n.querySelector('.leuchtet[data-k]') ? n.scrollTop : rollt; if (gleich) n.querySelectorAll('.quer').forEach((q, i) => q.scrollLeft = qs[i] || 0);
}

/* ---------- Hängen, Schritt für Schritt ---------- */
const titelSchritt = () => S.schritt === 1 ? 'Alle Kreuze' : S.fertig.length >= bilder().length && S.schritt === 2 ? 'Fertig' : `${S.nr + 1} von ${bilder().length}: ${bilder()[S.nr]?.name}`;
function schritte() {
  const b = bilder()[S.nr], g = (z, t) => `<div><b>${z} <small>cm</small></b>${t}</div>`;
  const seg = `<div class="seg">${['Anzeichnen', 'Kontrollieren', 'Bohren'].map((t, i) => `<button data-seg="${i}" aria-pressed="${S.schritt === i}">${t}</button>`).join('')}</div>`;
  if (S.schritt === 1) return seg + bilder().map((o, i) => `<div class="zeile info" style="min-height:44px"><span>${i + 1}  ${o.name}</span><small>${rund(o.x + o.w / 2)} von links</small></div>`).join('') + '<button class="haupt" data-weiter>Alles stimmt</button>';
  if (S.schritt === 2 && S.fertig.length >= bilder().length) return seg + '<p style="font:italic 400 34px/1.1 Newsreader;margin:12px 0 18px">Alles hängt.</p><button class="haupt" data-weiter>Zur Wand</button>';
  return seg + `<div class="gross">${g(rund(b.x + b.w / 2), 'von links')}${g(rund(H - b.y - 6), 'vom Boden')}</div><div class="paar"><button class="w" data-spaeter>Später</button><button class="haupt" data-weiter>${S.schritt ? 'Hängt' : 'Angezeichnet'}</button></div>`;
}
function weiter() {
  const n = bilder().length;
  if (S.schritt === 1) { S.schritt = 2; S.nr = 0; S.fertig = []; }
  else if (S.schritt === 0) { if (++S.nr >= n) { S.schritt = 1; S.nr = 0; } }
  else if (S.fertig.length >= n) { S.schritt = 0; S.nr = 0; S.fertig = []; return nav('', { modus: 'gestalten' }); }
  else { S.fertig.push(bilder()[S.nr].id); S.nr = Math.min(n - 1, S.nr + 1); }
  zeichne(); seite(0, null, true); neuEin();
}
const neuEin = () => seiten.querySelector('.s').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: OUT });

/* ---------- Handlungen ---------- */
let mz, ruhig2 = 0;
function melde(t, rueck) { const m = $('#meldung'), kl = istKlein() ; m.children[0].textContent = t; m.children[1].hidden = !rueck; clearTimeout(mz); S.meld = kl ? { t, rueck } : null; m.toggleAttribute('data-auf', !kl); if (kl) seite(0); mz = setTimeout(() => { m.removeAttribute('data-auf'); if (S.meld) { S.meld = null; if (!S.zieh) seite(0); } }, rueck ? 5000 : 2800); }
function herein(o, von) {
  const e = document.getElementById('o' + o.id), z = e.getBoundingClientRect();
  if (ruhig.matches) return e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  if (von && von.width) { const c = e.cloneNode(true), f = von.width / z.width; c.removeAttribute('id'); c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { position: 'fixed', left: z.left + 'px', top: z.top + 'px', zIndex: 20, transformOrigin: '0 0' }); app.append(c); e.style.opacity = 0;
    c.animate([{ transform: `translate(${von.left - z.left}px,${von.top - z.top}px) scale(${f})` }, { transform: 'none' }], { duration: 290, easing: OUT }).onfinish = () => { c.remove(); if (e.isConnected) e.style.opacity = 1; }; }
  else e.animate([{ opacity: 0, scale: .95 }, { opacity: 1, scale: 1 }], { duration: 220, easing: OUT });
}
function frei(w, h) { for (const y of [60, 30, 10, 110]) for (let x = 12; x + w <= B - 8; x += 8) if (!S.objs.some(o => x < o.x + o.w + 5 && x + w + 5 > o.x && y < o.y + o.h + 5 && y + h + 5 > o.y)) return [x, y]; return [B / 2 - w / 2, 20]; }
function haenge(img, von, opt = {}) {
  const w = WERKE.find(q => q[0] === img), r = w ? w[2] : .75; let bw = opt.w || (r > 1 ? 40 : 30), bh = opt.h || (r > 1 ? 30 : 40);
  merken(); const [x, y] = frei(bw, bh), o = bild(++nid, img, w ? w[1] : opt.art || 'Rahmen', x, y, bw, bh, { 'Breite des Passepartouts': 3, Art: opt.art || 'Rahmen' });
  S.objs.push(o); S.pool = S.pool.filter(p => p !== img); zeichne(); herein(o, von); if (S.route) seite(0); melde(`${o.name} hängt.`, true);
}
function loesche(ids) { merken(); S.objs.filter(o => ids.includes(o.id) && o.img).forEach(o => S.pool.includes(o.img) || S.pool.unshift(o.img)); S.objs = S.objs.filter(o => !ids.includes(o.id)); ruhig2 = performance.now() + 400; nav(''); melde(ids.length > 1 ? 'Bilder gelöscht.' : 'Gelöscht.', true); }
app.addEventListener('pointerdown', e => { if (!e.target.closest('#meldung')) $('#meldung').removeAttribute('data-auf'); if (!e.target.closest('#auf,#mod')) $('#auf').removeAttribute('data-auf'); }, true);
let signal = [];
function warte(ms, fertig) {
  const z = $('#zeichen'), t = setTimeout(() => { z.toggleAttribute('data-auf', true); if (!ruhig.matches) lauf(); }, 300);
  setTimeout(() => { clearTimeout(t); z.removeAttribute('data-auf'); setTimeout(() => { signal.forEach(a => a.cancel()); signal = []; }, 230); fertig(); }, ms);
}
const TEILE = [[42, 42, 118, 128, '#f3eee1'], [180, 42, 78, 78, '#f25232'], [42, 190, 118, 68, '#f08bb4'], [180, 140, 78, 118, '#f3eee1']];
function lauf() {
  const k = 84 / 300, um = [0, 1, 3, 2]; [...$('#zeichen').children].forEach((e, i) => { const [x, y, w, h] = TEILE[i], at = um.indexOf(i), keys = [];
    for (let n = 0; n <= 4; n++) { const [px, py, pw, ph] = TEILE[um[(at + n) % 4]], tr = `translate(${(px - x) * k}px,${(py - y) * k}px) scale(${pw / w},${ph / h})`; keys.push({ transform: tr, offset: n / 4, easing: 'cubic-bezier(.4,0,.2,1)' }); if (n < 4) keys.push({ transform: tr, offset: n / 4 + .09, easing: 'cubic-bezier(.4,0,.2,1)' }); }
    signal.push(e.animate(keys, { duration: 3000, iterations: Infinity })); });
}
function drei(an) { if (an) nav('', { modus: 'gestalten' }); S.d3 = an; S.dreh = an ? -22 : 0; dreh(); zeichne(); seite(0, null, true); }
const TUT = {
  'bild:Kopie': () => kopiere([sel()]), 'moebel:Kopie': () => kopiere([sel()]), 'einbau:Kopie': () => kopiere([sel()]), 'mehrere:Kopie': () => kopiere(gewaehlt()),
    'bild:Fokus': () => fokus(!S.nah), 'moebel:Fokus': () => fokus(!S.nah), 'einbau:Fokus': () => fokus(!S.nah),
  'bild:Mehrere': () => { nav('mehrere', { viele: [S.sel] }); melde('Tipp die anderen Bilder an.'); }, 'bild:Sperren': () => sperre([sel()]), 'mehrere:Sperren': () => sperre(gewaehlt()), 'mehrere:Alle': () => TUT['mehrere:alle'](),
  'bild:Löschen': () => loesche([S.sel]), 'moebel:Löschen': () => loesche([S.sel]), 'einbau:Löschen': () => loesche([S.sel]), 'mehrere:Löschen': () => loesche(S.viele),
  'mehrere:alle': () => { S.viele = bilder().map(o => o.id); zeichne(); seite(0); },
  'bild/tauschen:Herausnehmen': () => { merken(); const o = sel(); if (o.img && !S.pool.includes(o.img)) S.pool.unshift(o.img); o.img = null; zeichne(); seite(0); },
  'bild/rahmen:Für alle Bilder': () => { merken(); const v = sel().v; bilder().forEach(o => ['Farbe', 'Breite der Leiste', 'Passepartout', 'Breite des Passepartouts', 'Art', 'Form'].forEach(k => o.v[k] = v[k])); zeichne(); melde('Alle Bilder sehen jetzt so aus.', true); },
  'bild/lage:Auf Augenhöhe': () => { merken(); const o = sel(); o.y = H - 150 - o.h / 2; zeichne(); seite(0); }, 'bild/lage:Auf Wandmitte': () => { merken(); const o = sel(); o.x = (B - o.w) / 2; zeichne(); seite(0); },
  'bild/rueckseite:Nächstes Bild': () => { const l = bilder(), n = l[(l.indexOf(sel()) + 1) % l.length]; nav('bild/rueckseite', { sel: n.id }); melde(n.name); },
  'wand:Mehrere wählen': () => nav('mehrere', { viele: bilder().slice(0, 1).map(o => o.id) }), 'wand:Wand leeren': () => { merken(); S.objs = S.objs.filter(o => o.art === 'einbau'); nav(''); melde('Die Wand ist leer.', true); },
  'wand:Ganze Wand zeigen': () => nav(''), 'haengen:Loslegen': () => { S.schritt = 0; S.nr = 0; S.fertig = []; nav('haengen/los'); },
  'haengen/drucken:Plan mit allen Massen': () => warte(2600, () => melde('Das PDF ist bereit.')), 'kopf:Rückgängig': () => zurueck(weg, vor), 'kopf:Wiederholen': () => zurueck(vor, weg),
  'plus/rahmen:Neuer Rahmentyp': () => nav('plus/typ'), 'plus/typ:Typ sichern': () => { nav('plus/rahmen'); melde('Typ gesichert.'); },
  'ort/waende:Neuer Raum': () => X.neuerRaum(), 'ort:Ganzer Raum': () => nav('messen/waende', { modus: 'messen' }),
  '3d:3D': () => drei(true), '3d:Umschauen': () => drei(true), '3d:Von vorn': () => { drei(true); S.dreh = 0; dreh(); melde('Von vorn.'); }
};
const tu = k => zuGratis(k) ? nav('ort/pass', { modus: S.modus }) : TUT[k] ? TUT[k]() : melde(`${k.split(':').pop()}: im Entwurf nur der Platz.`);
function geh(k) {                                                                    // von der Suche oder einer offenen Stelle direkt hin
  let [key, id] = k.split('@'); const f = eintrag(key), d = wurzel(f.ort), o = { licht: key };
  if (d === 'kopf' || d === '3d') return f.spec[0] === 'a' ? tu(key) : melde(f.spec.slice(2));
  if (f.ort === 'messen/waende') { nav('messen/waende', { modus: 'messen' }); return X.zeigeZu(key); }
  if (d === 'bild') o.sel = +id || (sel()?.art === 'bild' ? S.sel : bilder()[0]?.id); if (d === 'moebel') o.sel = (S.objs.find(b => b.art === 'moebel') || {}).id; if (d === 'einbau') o.sel = 10;
  if (['bild', 'moebel', 'einbau'].includes(d) && !obj(o.sel)) return melde('Dafür braucht es zuerst etwas an der Wand.');
  if (d === 'mehrere') o.viele = bilder().slice(0, 3).map(b => b.id);
  o.modus = d === 'messen' ? 'messen' : d === 'haengen' ? 'haengen' : 'gestalten';
  if (f.key === 'haengen:Loslegen') { S.modus = 'haengen'; return tu(key); }
  if (key === 'bild:Verschieben') return nav('bild/lage', { ...o, licht: 'bild/lage:Von links' });
  { const z = restVon(key); if (z) return nav(z[0] + '/alles', { ...o, reg: z[1], det: FORM > 1 && !/[asi]/.test(f.spec[0]) ? key : null }); }
  nav(!f.ort.includes('/') && PLATZ[d] ? DING.includes(d) ? d : d + '/mehr' : f.ort, o); if (!f.ort.includes('/')) { const t = $$('#blatt [data-ka]').find(b => b.dataset.ka?.split('|')[1].slice(1) === key.split(':').pop()); t ? t.classList.add('leuchtet') : nav(d + '/alles', { pop: 1, sel: S.sel, viele: S.viele, modus: S.modus }); }
}
/* ---------- Finden ---------- */
const glatt = t => t.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/é/g, 'e').replace(/ß/g, 'ss');
const OFT = ['bild/rahmen:Farbe', 'wand/farbe:Wandfarbe', 'haengen/drucken:Plan mit allen Massen', 'bild/lage:Abstand halten', 'mehrere/ausrichten:In der Höhe', 'ort/waende:Wand'];
const ort = f => f.seite === 'Direkt' ? f.ding : `${f.ding}, ${f.seite}`;
function treffer() {
  const q = glatt($('#feld input').value.trim()), z = f => `<button class="zeile" data-find="${esc(f.key)}"><span>${esc(f.name)}</span><small>${ort(f)}</small></button>`;
  if (!q) { const d = [...new Set(FUNKTIONEN.map(f => f.ding))]; $('#treffer').innerHTML = `<h3 style="margin-top:0">Oft gesucht</h3>${OFT.map(k => z(eintrag(k))).join('')}` + d.map(n => `<h3>${n}</h3>${FUNKTIONEN.filter(f => f.ding === n).map(f => `<button class="zeile" data-find="${esc(f.key)}"><span>${esc(f.name)}</span><small>${f.seite === 'Direkt' ? '' : f.seite}</small></button>`).join('')}`).join(''); return; }
  const w = q.split(/\s+/), l = FUNKTIONEN.map(f => { const n = glatt(f.name), a = glatt(f.auch), o = glatt(ort(f)); let p = 0; for (const t of w) { const s = n.startsWith(t) ? 9 : n.includes(' ' + t) ? 7 : n.includes(t) ? 6 : a.split(' ').some(x => x.startsWith(t)) ? 4 : a.includes(t) ? 2 : o.includes(t) ? 1 : 0; if (!s) return [0, f]; p += s; } return [p, f]; }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 40);
  $('#treffer').innerHTML = l.map(x => z(x[1])).join('') || '<p style="font-size:17px;margin:18px 0">Dazu gibt es nichts. Probier ein anderes Wort.</p>'; $('#treffer').scrollTop = 0;
}
function finden(auf, leise) { const f = $('#finden'); if (f.hasAttribute('data-auf') === auf) return; f.toggleAttribute('data-auf', auf); f.inert = !auf; if (auf) { $('#feld input').value = ''; treffer(); $('#treffer').scrollTop = 0; history.pushState({ r: S.route, sel: S.sel, viele: S.viele, modus: S.modus }, ''); if (matchMedia('(pointer:fine)').matches) $('#feld input').focus(); } else if (!leise) $('#lupe').focus({ preventScroll: true }); }

/* ---------- Tippen ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || wisch && b.closest('#blatt') || performance.now() < ruhig2) return; const d = b.dataset;
  if (d.kurz) { const z = restVon(d.kurz); return eintrag(d.kurz).spec[0] === 'a' ? tu(d.kurz) : nav(z[0] + '/alles', { reg: z[1], det: FORM > 1 ? d.kurz : null, licht: d.kurz }); }
  if (d.reg) { const v = S.reg; if (+d.reg === v) return; S.reg = +d.reg; seite(0); seiten.firstElementChild.scrollTop = 0; $(`[data-reg="${S.reg}"]`).focus({ preventScroll: true }); if (!ruhig.matches) $('.reg i').animate([{ translate: v * 100 + '% 0' }, { translate: S.reg * 100 + '% 0' }], { duration: 220, easing: OUT }); $('.regs').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: OUT }); return; }
  if (d.det) { S.det = FORM === 3 && S.det === d.det ? null : d.det; seite(0, null, true); if (FORM === 3) { $(`[data-det="${CSS.escape(d.det)}"]`)?.focus({ preventScroll: true }); const i = $('.innen'); if (i) { i.scrollIntoView({ block: 'nearest' }); i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: OUT }); } } return; }
  if (d.auf) { const q = fuer(); return b.closest('#fuss') && b.hasAttribute('data-an') ? nav(basis(q)) : nav(d.auf); }
  if (b.id === 'mod') { $('#auf').toggleAttribute('data-auf'); return; } if ('rueck' in d) { S.meld = null; return zurueck(weg, vor); }
  if (d.modus) return d.modus === S.modus && (S.route === grund() || S.d3) ? S.d3 ? drei(false) : nav('') : nav({ messen: 'messen', haengen: 'haengen' }[d.modus] || '', { modus: d.modus });
  if (b.id === 'plus') return wurzel(S.route) === 'plus' ? nav('') : nav('plus', { modus: 'gestalten' });
  if (b.id === 'zu') { if (X.an()) { if (X.kopf().text === 'Fertig') return X.alles(); X.zu(); return nav('messen'); } return nav(S.route === 'haengen/los' ? 'haengen' : wurzel(S.route) === 'ort' ? '' : basis(fuer())); }
  if (b.id === 'zurueck') { if (X.an()) return X.zurueck(); if (FORM === 2 && S.det) { S.det = null; return seite(0, null, true); } const w = wurzel(S.route); return nav(S.route === 'plus/typ' ? 'plus/rahmen' : w === 'ort' || w === 'plus' ? w : S.route.endsWith('/alles') ? basis(fuer()) : DING.includes(fuer()) ? fuer() : fuer() + '/mehr'); } if (b.id === 'alles') return X.an() ? X.alles() : nav(wurzel(S.route) + '/alles');
  if (b.id === 'undo') return zurueck(weg, vor); if (b.id === 'redo') return zurueck(vor, weg); if (b.id === 'lupe') return finden(true); if (b.id === 'fzu') return history.back();
  if (b.parentNode.id === 'meldung') { $('#meldung').removeAttribute('data-auf'); return zurueck(weg, vor); }
  if (d.go) return nav(d.go, { modus: 'gestalten' }); if (b.id === 'nachbar') return nachbarwand();
  if (d.tun === '3d') return drei(!S.d3); if (d.tun === '2d') return drei(false); if (d.tun === 'umschauen') return melde('Dreh dich mit dem Handy oder zieh.');
  if (d.haeng) return haenge(d.haeng, b.getBoundingClientRect());
  if (d.bild) { if (S.route === 'bild/foto') { merken(); const o = sel(), alt = o.img; o.img = d.bild; o.name = (WERKE.find(w => w[0] === d.bild) || [0, o.name])[1]; S.pool = S.pool.filter(p => p !== d.bild); if (alt && !S.pool.includes(alt)) S.pool.unshift(alt); zeichne(); return seite(0); } return haenge(d.bild, b.firstElementChild.getBoundingClientRect()); }
  if ('ganz' in d) { S.neu = S.einzeln = false; return gratis ? nav('ort/pass', { modus: 'messen' }) : nav('messen/waende', { modus: 'messen' }); }
  if ('los' in d) { S.neu = false; return nav('', { modus: 'gestalten' }); }
  if (d.boden) { setze('wand/boden:Boden', d.boden); return seite(0); }
  if (d.regel) { merken(); const o = sel(); o.y = d.regel === 'Decke' ? 40 : H - 150 - o.h / 2; S.v['bild/regeln:Welche Regel gilt@' + o.id] = d.regel; zeichne(); return seite(0); } if ('regelok' in d) { merken(); S.v['bild/regeln:Welche Regel gilt@' + S.sel] = 'So lassen'; return nav('bild'); }
  if (d.neu) { const [art, w, h] = d.neu.split(','); return haenge(null, null, { art, w: +w, h: +h }); }
  if (d.moebel) { const f = WandFurniture.MODELS[d.moebel], haengt = /^(tv|wandregal|spiegel|wandlampe|garderobe)$/.test(d.moebel), w = f.w, hh = f.h; merken(); let x = 0, best = 1e9; for (let i = 0; i <= B - w; i += 5) { const n = S.objs.filter(o => o.art === 'moebel' && i < o.x + o.w && i + w > o.x).length * 1e4 + Math.abs(i + w / 2 - B / 2); if (n < best) { best = n; x = i; } } const o = { id: ++nid, art: 'moebel', name: f.label, m: d.moebel, x, y: haengt ? 90 : H - hh, w, h: hh, v: {} }; S.objs.push(o); zeichne(); herein(o); return melde(`${f.label} steht.`, true); }
  if (d.einbau) return melde(`${d.einbau}: im Entwurf nur der Platz.`);
  if (d.vorlage) return vorlage(+d.vorlage);
  if (d.wf) { merken(); S.wf = d.wf; app.style.setProperty('--wf', d.wf); $$('[data-wf]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#wort').textContent = b.getAttribute('aria-label'); return kopf(); }
  if (d.ka) { const [q, z] = d.ka.split('|'); if (z[0] === '!') return tu(q + ':' + z.slice(1)); if (z[0] === '?') { setze(q + ':' + z.slice(1), !wert(q + ':' + z.slice(1))); return seite(0); } if (z[0] === '>') { const [r, n] = z.slice(1).split(':'); return nav(r, { licht: n && r + ':' + n }); } return nav(q + '/' + z); }
  if (d.c) { setze(d.c, d.v); b.parentNode.querySelectorAll('.w').forEach(x => x.setAttribute('aria-pressed', x === b)); if (/groesse|lage|ausrichten/.test(d.c)) seite(0); return; }
  if (d.n) { setze(d.n, rund(wert(d.n)) + +d.d); return seite(0); }
  if (d.s) { setze(d.s, !wert(d.s)); return b.setAttribute(b.role === 'switch' ? 'aria-checked' : 'aria-pressed', !!wert(d.s)); }
  if (d.a) return tu(d.a); if (d.tut === 'Neuer Raum') return X.neuerRaum(); if (d.tut) return melde(`${d.tut}: im Entwurf nur der Platz.`);
  if (d.projekt) return d.projekt === 'Wohnzimmer' ? nav('') : melde(`${d.projekt} öffnet sich hier.`);
  if (d.liste) { const f = eintrag(d.liste); return f.ort.includes('/') ? nav(f.ort, { licht: f.key }) : f.spec[0] === 's' ? (setze(f.key, !wert(f.key)), b.lastElementChild.textContent = heute(f)) : f.spec[0] === 'i' ? 0 : tu(f.key); }
  if (d.find) { const k = d.find; finden(false, true); return geh(k); } if (d.ziel) return geh(d.ziel);
  if (d.seg) { S.schritt = +d.seg; S.nr = 0; zeichne(); return seite(0); } if ('weiter' in d) return weiter(); if ('spaeter' in d) { S.nr = (S.nr + 1) % bilder().length; zeichne(); return seite(0); }
});
function nachbarwand() { const n = X.naechste(); if (!n) return; nav(''); X.wechsle(n.id); zeichne(); if (!ruhig.matches) wand.animate([{ transform: `translateX(${Math.min(160, B * u * .4)}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: AUF }); }
function vorlage(i) {
  const F = [[[20, 40, 40, 50], [66, 40, 40, 50], [112, 40, 40, 50], [158, 40, 40, 50], [204, 40, 40, 50]], [[64, 14, 40, 50], [110, 14, 40, 50], [156, 14, 40, 50], [64, 70, 40, 50], [110, 70, 40, 50]], [[60, 40, 40, 50], [106, 20, 50, 70], [162, 32, 50, 40], [106, 96, 50, 40], [162, 78, 40, 50]], [[104, 18, 70, 100], [58, 30, 40, 50], [58, 86, 40, 30], [180, 24, 40, 30], [180, 60, 40, 50]], [[14, 90, 40, 50], [60, 70, 40, 50], [106, 50, 40, 50], [152, 30, 40, 50], [198, 10, 40, 50]]][i];
  merken(); const l = bilder(), alt = new Map(l.map(o => [o.id, { ...o }])); F.forEach((f, n) => { let o = l[n]; if (!o) { o = bild(++nid, S.pool.shift() || null, 'Rahmen', 0, 0, 1, 1); o.name = (WERKE.find(w => w[0] === o.img) || [0, 'Rahmen'])[1]; S.objs.push(o); } [o.x, o.y, o.w, o.h] = f; o.v['Breite des Passepartouts'] = 4; }); zeichne();
  if (!ruhig.matches) F.forEach((f, n) => { const o = bilder()[n], a = alt.get(o.id), e = document.getElementById('o' + o.id); e.animate(a ? [{ transform: `translate(${(a.x - o.x) * u}px,${(a.y - o.y) * u}px)` }, { transform: 'none' }] : [{ opacity: 0, scale: .95 }, { opacity: 1, scale: 1 }], { duration: 280, delay: n * 25, fill: 'backwards', easing: OUT }); });
  melde('Vorlage liegt auf der Wand.', true);
}
/* Wand: tippen, ziehen, halten */
let p = null;
const cm = e => { const r = wand.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width / B), (e.clientY - r.top) / (r.height / H)]; };
function trifft(e) {
  const [x, y] = cm(e), r = 14 / u, nah = (o, t) => x > o.x - t && x < o.x + o.w + t && y > o.y - t && y < o.y + o.h + t, m = o => Math.hypot(o.x + o.w / 2 - x, o.y + o.h / 2 - y);
  return S.objs.filter(o => nah(o, 0)).sort((a, b) => m(a) - m(b))[0] || bilder().filter(o => nah(o, r)).sort((a, b) => m(a) - m(b))[0];
}
$('#buehne').addEventListener('pointerdown', e => {
  if (p || e.button) return; const o = S.d3 ? null : trifft(e), [x, y] = cm(e); p = { id: e.pointerId, o, x: e.clientX, y: e.clientY, cx: x, cy: y, ox: o?.x, oy: o?.y, d: S.dreh, innen: x >= 0 && y >= 0 && x <= B && y <= H };
  if (o && o.art === 'bild' && S.modus === 'gestalten') p.t = setTimeout(() => { if (p && !p.zog) { p.halt = 1; nav('mehrere', { viele: [...new Set([...(S.viele), o.id])] }); } }, 500);
});
addEventListener('pointermove', e => {
  if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (S.d3) { S.dreh = Math.max(-46, Math.min(4, p.d + dx * .22)); raum.style.transition = 'none'; dreh(); return; }
  if (!p.o || p.halt || p.o.art === 'einbau' && (Math.hypot(dx, dy) > 24 && !p.sagt && (p.sagt = 1, melde('Tipp auf die Zahl. Gemessenes bleibt beim Ziehen, wo es ist.')), 1) || S.modus !== 'gestalten' || S.viele.length) return;
  if (!p.zog && Math.hypot(dx, dy) < 6) return;
  if (p.o.art === 'bild' && fest(p.o)) { if (!p.sagt) { p.sagt = 1; clearTimeout(p.t); melde(`${p.o.name} ist gesperrt.`); } return; }
  if (!p.zog) { S.meld = null; p.zog = 1; clearTimeout(p.t); merken(); if (S.sel !== p.o.id && S.route) nav(p.o.art, { sel: p.o.id }); else { S.sel = p.o.id; } S.zieh = p.o.id; seite(0, null, true); }
  const o = p.o; let nx = p.ox + dx / u, ny = o.art === 'moebel' ? H - o.h : p.oy + dy / u; const andere = S.objs.filter(q => q !== o && q.art === 'bild'), rast = 5 / u;
  if (o.art === 'bild') { for (const q of andere) { for (const [a, b] of [[q.x, nx], [q.x + q.w, nx + o.w], [q.x + q.w + 6, nx], [q.x - 6, nx + o.w]]) if (Math.abs(a - b) < rast) { nx += a - b; break; } for (const [a, b] of [[q.y, ny], [q.y + q.h, ny + o.h], [q.y + q.h + 6, ny], [q.y - 6, ny + o.h]]) if (Math.abs(a - b) < rast) { ny += a - b; break; } } }
  o.x = rund(Math.max(0, Math.min(B - o.w, nx))); o.y = rund(Math.max(0, Math.min(H - o.h, ny))); zeichne(); { const [z, t] = wandNr(); $('#zq').textContent = z; $('#zt').textContent = t; if ($('#zh')) $('#zh').textContent = rund(H - o.y - o.h); }
});
const los = e => {
  if (!p || e.pointerId !== p.id) return; const q = p; p = null; if (performance.now() < ruhig2) return clearTimeout(q.t); clearTimeout(q.t); raum.style.transition = '';
  if (S.d3 || q.halt) return; if (q.zog) { S.zieh = null; if (!S.route) S.sel = null; if (S.nah) stelle(true); zeichne(); seite(0, null, true); lage(true); return; } if (e.type === 'pointercancel' || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 8) return;
  if (S.route === 'haengen/los') { const i = bilder().indexOf(q.o); if (i >= 0 && S.schritt !== 1) { S.nr = i; zeichne(); seite(0); } return; }
  if (S.modus === 'haengen') return;
  if (S.route.startsWith('mehrere')) { if (q.o?.art !== 'bild') return q.o ? 0 : nav(''); S.viele = S.viele.includes(q.o.id) ? S.viele.filter(i => i !== q.o.id) : [...S.viele, q.o.id]; return S.viele.length ? (zeichne(), seite(0)) : nav(''); }
  if (q.o && (S.modus === 'gestalten' || q.o.art === 'einbau')) { const bleibt = S.sel && obj(S.sel)?.art === q.o.art && S.route.startsWith(q.o.art) ? S.route : q.o.art; return nav(bleibt, { sel: q.o.id }); }
  if (S.modus === 'messen') return nav(S.route === 'messen' ? '' : 'messen'); if (S.route) return nav(''); 
};
addEventListener('pointerup', los); addEventListener('pointercancel', los);
wand.addEventListener('keydown', e => {
  const o = obj(+e.target.id.slice(1)); if (!o) return; const s = e.shiftKey ? 10 : 1, r = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav(o.art, { sel: o.id }); } else if (r && o.art !== 'einbau') { e.preventDefault(); merken(); o.x = Math.max(0, Math.min(B - o.w, o.x + r[0])); if (o.art === 'bild') o.y = Math.max(0, Math.min(H - o.h, o.y + r[1])); zeichne(); if (S.route) seite(0); } else if (/Delete|Backspace/.test(e.key)) { S.sel = o.id; loesche([o.id]); }
});
addEventListener('keydown', e => { const c = e.metaKey || e.ctrlKey; if (c && e.key === 'k') { e.preventDefault(); $('#finden').hasAttribute('data-auf') ? history.back() : finden(true); $('#feld input').focus(); } else if (c && e.key === 'z') { e.preventDefault(); e.shiftKey ? zurueck(vor, weg) : zurueck(weg, vor); } else if (c && e.key === 'd' && S.sel && SM[wurzel(S.route)]) { e.preventDefault(); kopiere([sel()]); } else if (e.key === 'Escape') { if ($('#finden').hasAttribute('data-auf')) history.back(); else if (S.d3) drei(false); else if (S.nah) fokus(false); else if (X.an()) X.zurueck(); else if (S.route) nav(S.route.includes('/') ? wurzel(S.route) : ''); } });
/* Wischen: hoch macht das Menü gross, runter wieder klein. Tippen kann dasselbe. */
let g = null, wisch = false;
blatt.addEventListener('pointerdown', e => { wisch = false; if (S.zieh || S.d3 || !istKlein() && !e.target.closest('#griff,#fuss')) return; g = { y: e.clientY, x: e.clientX }; });
addEventListener('pointermove', e => { if (!g) return; const y = e.clientY - g.y; if (Math.abs(y) < 26 || Math.abs(e.clientX - g.x) > Math.abs(y)) return; g = null; wisch = true; setTimeout(() => wisch = false, 400); const d = wurzel(S.route);
  if (y < 0) { if (X.an()) return X.griff(true); if (istKlein()) nav(fuer() + '/alles');  }
  else if (!istKlein()) { if (X.an()) return X.griff(false); nav(d === 'ort' ? '' : basis(fuer())); } });
addEventListener('pointerup', () => g = null); addEventListener('pointercancel', () => g = null);
$('#feld input').addEventListener('input', treffer);
/* Zahl tippen: das Blatt wird so klein wie das Feld, die Wand bleibt sichtbar */
let tippt = null;
function tastatur(kb) {
  if (X.tastatur(kb)) return; if (X.an()) { blatt.classList.remove('zieht'); return platz(); }
  const auf = tippt && kb > 80; app.classList.toggle('tippt', !!auf); if (!auf) return platz();
  const zh = tippt.closest('.zeile').offsetHeight + 20; blatt.classList.add('zieht'); blatt.style.bottom = kb + 8 + 'px'; blatt.style.height = Math.min(48 + zh, app.clientHeight - kb - 70) + 'px';
  const n = seiten.firstChild; n.scrollTop += tippt.closest('.zeile').getBoundingClientRect().top - n.getBoundingClientRect().top - 6;
}
const kb = () => visualViewport ? Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) : 0;
visualViewport?.addEventListener('resize', () => (tippt || X.an()) && tastatur(kb()));
seiten.addEventListener('focusin', e => { const i = e.target; if (!i.dataset.zahl) return; tippt = i; i.value = rund(wert(i.dataset.zahl)); i.select(); });
seiten.addEventListener('focusout', e => { const i = e.target; if (!i.dataset.zahl) return; const v = parseFloat(i.value.replace(',', '.')); tippt = null; if (isFinite(v) && (rund(v) !== rund(wert(i.dataset.zahl)) || STELLEN.some(q => q[1].split('@')[0] === i.dataset.zahl))) setze(i.dataset.zahl, v); i.value = heute(eintrag(i.dataset.zahl)); if (app.classList.contains('tippt')) tastatur(0); });
seiten.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.zahl) e.target.blur(); });

/* ---------- Los ---------- */
$('#undo').innerHTML = ic('undo', 22); $('#redo').innerHTML = ic('redo', 22); $('#lupe').innerHTML = $('.lp').innerHTML = ic('search', 22); $('#zurueck').innerHTML = `<svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M15 4.500 7.500 12l7.500 7.500"/></svg>`; $('#zu').innerHTML = ic('close', 20);
X = window.RAUMTEIL({ S, nav, melde, ic, esc, rund, app, blatt, seiten, WANDF, vor: $('#nachbar'), wandEl: raum, nid: { get n() { return nid; }, set n(v) { nid = v; } }, abbild, merkAls: s => { weg.push(s); if (weg.length > 60) weg.shift(); vor.length = 0; }, zeichne, seite: () => seite(0), breit: () => breit, gratis: () => gratis, breite: v => { if (v === B) return; B = v; platz(); } });
$('#kante').children[0].innerHTML = ic('roller', 20) + 'Wand'; $('#kante').children[1].innerHTML = ic('cube', 20) + '3D'; $('#leer3').children[1].innerHTML = ic('flat', 20) + '2D';
$('#zeichen').innerHTML = TEILE.map(([x, y, w, h, c]) => `<i style="left:${x * .28}px;top:${y * .28}px;width:${w * .28}px;height:${h * .28}px;background:${c}"></i>`).join('');
$('#finden').inert = true; history.replaceState({ r: '', modus: 'gestalten' }, ''); app.dataset.weg = WEG; leiste(); window.NEU = {}; platz(); addEventListener('resize', platz);
window.NEU = { S, X, fokus, PLATZ, MEHR, zurueck: () => zurueck(weg, vor), nav, geh, drei, finden, tu, weiter, eintrag, treffer };
const anfang = () => { S.objs = []; S.pool = []; S.wf = '#f8f5ee'; S.neu = S.einzeln = true; zeichne(); lage(false); };
Object.assign(window.NEU, { anfang, tastatur, gratis: () => { gratis = true; } });
const h = decodeURIComponent(location.hash.slice(1).replace(/^[123]-?/, '')); const RD = { raum: 0, rechteck: 'rechteck', l: 'l', offen: 'offen', luecke: 'luecke', wohnung: 'wohnung', boden: 'rechteck' };
if (h in RD) { if (RD[h]) X.demo[RD[h]](); zeichne(); nav('messen/waende', { modus: 'messen', p: { was: h === 'wohnung' ? 'wohnung' : h === 'boden' ? 'boden' : h === 'l' ? 'l' : 'raum', i: 0 } }); } else if (h === 'anfang') { anfang(); nav('messen/start', { modus: 'messen' }); } else if (h === 'gratis') { gratis = true; } else if (h === '3d') drei(true); else if (h) geh(h);
})();

{ const sch = () => { const n = seiten.firstElementChild; seiten.classList.toggle('weiter', !!n && !n.classList.contains('kl') && n.scrollHeight - n.scrollTop - n.clientHeight > 6); }; seiten.addEventListener('scroll', sch, true); new MutationObserver(() => requestAnimationFrame(sch)).observe(seiten, { childList: true }); new ResizeObserver(sch).observe(seiten); }
document.addEventListener('keydown', e => { const t = e.target.closest('[role=tab]'); if (!t || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault();  (e.key === 'ArrowRight' ? t.nextElementSibling : t.previousElementSibling)?.click?.(); });
addEventListener('hashchange', () => location.reload());
