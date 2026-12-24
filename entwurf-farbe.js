// Entwurf 24.12.2026: Farbvorschläge für Nokkou, gemessen an der Zielgruppe. Nur für die Entwurfsseiten.
// ?f=<kürzel> wählt den Vorschlag. Ohne f bleibt die Seite, wie sie ist. Links zu anderen Entwürfen nehmen f mit.
(function () {
  var PAL = {"t":{"kurz":"Tanne","name":"Tanne und Papier","light":{"shell":"#efede7","board":"#d7d6d2","card":"#fcfbf8","quiet":"#f1efe9","border":"#c6c4bc","ink":"#141a16","muted":"#4d5851","accent":"#12472f","fill":"#12472f","onFill":"#f3eee1","pick":"#e2eae3","mass":"#12472f","schild":"#12472f","schildT":"#f3eee1","ring":"#12472f"},"dark":{"shell":"#181c19","board":"#111211","card":"#232925","quiet":"#313732","border":"#454c46","ink":"#f3eee1","muted":"#b4bbb4","accent":"#a3ccb5","fill":"#f3eee1","onFill":"#12472f","pick":"#2b4034","mass":"#12472f","schild":"#12472f","schildT":"#f3eee1","ring":"#12472f"},"hang":{"ground":"#0b1711","panel":"#173526","wall":"#1d3f2e","sofa":"#2a5540","line":"#2f5a45","text":"#f3eee1","muted":"#b9c9bf","horizontal":"#ffd66b","vertical":"#b4bdff","stop":"#ffab98","mainButton":"#f3eee1","onMainButton":"#12472f"},"brand":{"ground":"#faf7f0","softText":"#4d5851","button":"#12472f","onButton":"#f3eee1","panel":"#f8d3df","prices":["#f08bb4","#f04e2e","#12472f"],"text":"#12472f"}},"g":{"kurz":"Galerie","name":"Galerie","light":{"shell":"#eeece7","board":"#d8d7d4","card":"#fbfaf7","quiet":"#f0eee9","border":"#c6c4bc","ink":"#161a18","muted":"#525a55","accent":"#12472f","fill":"#1d211f","onFill":"#f3eee1","pick":"#e2eae3","mass":"#1d211f","schild":"#fbfaf7","schildT":"#161a18","ring":"#12472f"},"dark":{"shell":"#171918","board":"#0f100f","card":"#232725","quiet":"#303532","border":"#454b47","ink":"#f3eee1","muted":"#aeb4ae","accent":"#a3ccb5","fill":"#f3eee1","onFill":"#161a18","pick":"#24382d","mass":"#1d211f","schild":"#fbfaf7","schildT":"#161a18","ring":"#12472f"},"hang":{"ground":"#0e1210","panel":"#232a26","wall":"#2b322e","sofa":"#3a433e","line":"#3d4641","text":"#f3eee1","muted":"#b7beb8","horizontal":"#ffd66b","vertical":"#a9c4ff","stop":"#ff9478","mainButton":"#f3eee1","onMainButton":"#161a18"},"brand":{"ground":"#faf7f0","softText":"#4d5851","button":"#12472f","onButton":"#f3eee1","panel":"#f8d3df","prices":["#f08bb4","#f04e2e","#12472f"],"text":"#161a18"}},"k":{"kurz":"Kalk","name":"Kalk und Eukalyptus","light":{"shell":"#f3f1ea","board":"#d8d7d3","card":"#fcfbf7","quiet":"#e7ece4","border":"#c3c9c0","ink":"#16201b","muted":"#4d5851","accent":"#17573a","fill":"#12472f","onFill":"#f3eee1","pick":"#dbe6dc","mass":"#12472f","schild":"#12472f","schildT":"#f3eee1","ring":"#12472f"},"dark":{"shell":"#181c19","board":"#111312","card":"#242b26","quiet":"#303a33","border":"#465149","ink":"#f3eee1","muted":"#b1bab1","accent":"#a9cdb8","fill":"#f3eee1","onFill":"#12472f","pick":"#2d4337","mass":"#12472f","schild":"#12472f","schildT":"#f3eee1","ring":"#12472f"},"hang":{"ground":"#0c1812","panel":"#18362a","wall":"#1f4132","sofa":"#2c5843","line":"#315c48","text":"#f3eee1","muted":"#b9c9bf","horizontal":"#ffd66b","vertical":"#b9c3ff","stop":"#ffab98","mainButton":"#f3eee1","onMainButton":"#12472f"},"brand":{"ground":"#fcfbf7","softText":"#4d5851","button":"#12472f","onButton":"#f3eee1","panel":"#f8d3df","prices":["#f08bb4","#f04e2e","#12472f"],"text":"#12472f"}}};
  var q = new URLSearchParams(location.search), f = q.get('f');
  try { if (!f && parent !== window) f = parent.document.documentElement.dataset.f; } catch (e) {}
  if (!f || !PAL[f]) return;
  var P = PAL[f], H = document.documentElement, D = function (s) { return document.querySelector(s); };
  H.dataset.f = f;
  var seite = D('.hero') ? 'start' : D('#look') && D('#dock') ? 'studio' : D('#tray') ? 'raum' : D('#h') && D('#p') ? 'kleben' : D('#zn') || D('#mass') || /aufhaengen/.test(location.pathname) ? 'haengen' : '';
  H.dataset.fseite = seite;
  var v = function (o) { return Object.keys(o).map(function (k) { return k + ':' + o[k]; }).join(';'); };
  var studio = function (m, schatten) {
    return v({ '--board': m.board, '--bar': m.card, '--raise': m.quiet, '--field': m.shell, '--line': m.border, '--text': m.ink, '--soft': m.muted, '--accent': m.accent, '--on': m.onFill, '--fill': m.fill, '--pick': m.pick, '--mass': m.mass, '--schild': m.schild, '--schild-t': m.schildT, '--ring': m.ring, '--shade': schatten });
  };
  var css = [
    "@font-face{font-family:'Bodoni Moda';font-style:italic;font-weight:400 900;src:url(fonts/bodoni-moda-latin-opsz-italic.woff2) format('woff2')}",
    'html[data-fseite=studio]{' + studio(P.dark, '0 1px 2px #0007,0 12px 34px #0008') + '}',
    'html[data-fseite=studio][data-look=hell]{' + studio(P.light, '0 1px 2px #00000014,0 12px 34px #0000001f') + '}',
    'html[data-fseite=studio] #out,html[data-fseite=studio] #blatt .gross{background:var(--fill);color:var(--on)}',
    'html[data-fseite=studio] #sel{border:2px solid var(--ring);box-shadow:0 0 0 1px #fffc}',
    'html[data-fseite=studio] .d{background:var(--mass)}',
    'html[data-fseite=studio] .n{background:var(--schild);color:var(--schild-t);box-shadow:0 1px 2px #0003}',
    'html[data-fseite=studio] #look button[aria-pressed=true]::after{background:var(--accent)}',
    'html[data-fseite=studio] #dock button[aria-pressed=true]{color:var(--accent)}',
    /* Aufhängen: immer dunkel */
    'html[data-fseite=haengen]{' + v({ '--bg': P.hang.ground, '--pan': P.hang.panel, '--wall': P.hang.wall, '--sofa': P.hang.sofa, '--ink': P.hang.text, '--mute': P.hang.muted, '--line': P.hang.line, '--h': P.hang.horizontal, '--v': P.hang.vertical, '--main': P.hang.mainButton, '--mt': P.hang.onMainButton }) + '}',
    /* Startseite */
    'html[data-fseite=start]{' + v({ '--ink': P.brand.text, '--quiet': P.brand.softText, '--shell': P.brand.ground, '--blue': P.brand.button, '--red': P.brand.prices[0], '--yellow': P.brand.panel }) + '}',
    'html[data-fseite=start] #hero-wall{--wall:#f8d3df;--sofa:#12472f;--floor:#c8923e}',
    'html[data-fseite=start] .btn{color:' + P.brand.onButton + '}html[data-fseite=start] .btn:hover{background:var(--blue);opacity:.9}',
    'html[data-fseite=start] #hero-wall .pic:is(:hover,:focus-visible,.held){outline-color:#f04e2e}',
    /* Kleben folgt dem Werkzeug */
    'html[data-fseite=kleben]{' + v({ '--board': P.dark.board, '--bar': P.dark.card, '--raise': P.dark.quiet, '--field': P.dark.shell, '--line': P.dark.border, '--ink': P.dark.ink, '--mute': P.dark.muted, '--red': P.dark.accent, '--fill': P.dark.fill, '--auf': P.dark.onFill }) + '}',
    'html[data-fseite=kleben][data-look=hell]{' + v({ '--board': P.light.board, '--bar': P.light.card, '--raise': P.light.quiet, '--field': P.light.shell, '--line': P.light.border, '--ink': P.light.ink, '--mute': P.light.muted, '--red': P.light.accent, '--fill': P.light.fill, '--auf': P.light.onFill }) + '}',
    'html[data-fseite=kleben] :is(.u .m,#v button){color:var(--auf)}',
    /* Umschalter */
    '#fw{position:fixed;z-index:99;right:8px;top:60px;display:flex;gap:2px;padding:3px;border-radius:12px;background:#000c;font:500 13px/1 Onest,system-ui,sans-serif}#fw a{display:grid;place-items:center;min-width:32px;height:32px;padding:0 8px;border-radius:9px;color:#fff;text-decoration:none}#fw a[aria-current]{background:#fff;color:#000}',
    'html[data-fseite=start] #fw{top:auto;bottom:12px;right:12px}',
    '@media(min-width:540px) and (orientation:landscape){html:not([data-fseite=start]) #fw{top:auto;right:auto;left:8px;bottom:8px}}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'farbe'; st.textContent = css; document.head.appendChild(st);
  if (q.get('fw') !== '0') {
    var w = document.createElement('div'); w.id = 'fw'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Farbvorschlag wählen');
    Object.keys(PAL).forEach(function (k) { var p = new URLSearchParams(location.search); p.set('f', k); var a = document.createElement('a'); a.href = '?' + p; a.textContent = PAL[k].kurz; if (k === f) a.setAttribute('aria-current', 'true'); a.setAttribute('aria-label', 'Farbvorschlag ' + PAL[k].name); w.appendChild(a); });
    var z = document.createElement('a'); z.href = 'entwurf-farben.html'; z.textContent = 'Alle'; z.setAttribute('aria-label', 'Zurück zur Übersicht der Farbvorschläge'); w.appendChild(z);
    document.body.appendChild(w);
  }
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (!a) return; var h = a.getAttribute('href'); if (/^entwurf-(?!farben)/.test(h) && !/[?&]f=/.test(h)) a.setAttribute('href', h + (h.indexOf('?') < 0 ? '?' : '&') + 'f=' + f); }, true);
})();
