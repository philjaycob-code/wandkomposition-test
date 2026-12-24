// Entwurf 24.12.2026: drei Richtungen für Marke und Look. Nur für die Entwurfsseiten.
// ?r=a|b|c wählt die Richtung. Ohne r bleibt die Seite, wie sie ist. Links zu anderen Entwürfen nehmen r mit.
// A «Zwei Welten»: Werkzeug grau mit einem Blau, die Marke nur beim Begrüssen und Feiern.
// B «Ganz Nokkou»: die Logofarben tragen auch das Werkzeug (hell: Weiss, Grün, Messing; dunkel: Bar-Grün).
// C «Atelier»: Papier und Tinte, Rot nur für Masse und für das, was gerade gilt.
(function () {
  var q = new URLSearchParams(location.search), r = q.get('r');
  try { if (!r && parent !== window) r = parent.document.documentElement.dataset.r; } catch (e) {}
  if (!/^[abc]$/.test(r || '')) return;
  var H = document.documentElement, D = function (s) { return document.querySelector(s); };
  H.dataset.r = r;
  H.dataset.seite = D('.hero') ? 'start' : D('#look') && D('#dock') ? 'studio' : D('#tray') ? 'raum' : D('#h') && D('#p') ? 'kleben' : '';
  var css = [
    "@font-face{font-family:'Bodoni Moda';font-style:italic;font-weight:400 900;src:url(fonts/bodoni-moda-latin-opsz-italic.woff2) format('woff2')}",
    /* ---- Studio-Seiten: Werte ---- */
    "html[data-r=a]:not([data-look=hell]){--fill:#4f60f5}",
    "html[data-r=b]{--board:#0a1710;--bar:#10231a;--raise:#1b382b;--field:#0d1c14;--line:#244636;--text:#f3eee1;--soft:#a2b5a7;--accent:#f08bb4;--on:#12472f;--fill:#f3eee1;--mass:#f04e2e;--schild:#f3eee1;--schild-t:#12472f}",
    "html[data-r=b][data-look=hell]{--board:#e4e6e0;--bar:#fcfcf9;--raise:#edf0ea;--field:#f2f4ef;--line:#dadfd6;--text:#12472f;--soft:#4f6a5b;--accent:#12472f;--on:#fff;--fill:#12472f;--schild:#fff}",
    "html[data-r=c]{--board:#121211;--bar:#1d1d1b;--raise:#2a2a27;--field:#161615;--line:#33332e;--text:#f2efe7;--soft:#a7a49a;--accent:#f2efe7;--on:#1a1a18;--fill:#f2efe7;--mass:#f04e2e;--schild:#fbfaf6;--schild-t:#1a1a18}",
    "html[data-r=c][data-look=hell]{--board:#e3e0d8;--bar:#fbfaf6;--raise:#efece4;--field:#f4f2ec;--line:#dcd8ce;--text:#1a1a18;--soft:#62605a;--accent:#1a1a18;--on:#fff;--fill:#1a1a18}",
    "html[data-r] #out,html[data-r] #blatt .gross{color:var(--on)}",
    /* ---- Studio-Seiten: Masse und Auswahl ---- */
    "html:is([data-r=b],[data-r=c]) .d{background:var(--mass)}",
    "html[data-r=b] #sel{border:2px solid var(--mass)}",
    "html[data-r=b] .n{background:#f08bb4;color:#12472f}",
    "html[data-r=b][data-look=hell] :is(#head,#dock){--bar:#12472f;--text:#f3eee1;--soft:#b5c7ba;--accent:#f08bb4;--fill:#f3eee1;--on:#12472f;--line:#2a6146;color:var(--text)}",
    "html[data-r=b] #head{box-shadow:0 1px 0 #c8923e}html[data-r=b] #panel{box-shadow:0 -1px 0 #c8923e}",
    "html[data-r=c] .n{background:var(--schild);color:var(--schild-t);border-radius:2px;box-shadow:0 1px 2px #0004;padding:0 5px}",
    "html[data-r=c] .d::before,html[data-r=c] .d::after{content:'';position:absolute;background:inherit}",
    "html[data-r=c] .d[style*='height:1px']::before{left:0;top:-4px;width:1px;height:9px}html[data-r=c] .d[style*='height:1px']::after{right:0;top:-4px;width:1px;height:9px}",
    "html[data-r=c] .d[style*='width:1px']::before{top:0;left:-4px;height:1px;width:9px}html[data-r=c] .d[style*='width:1px']::after{bottom:0;left:-4px;height:1px;width:9px}",
    "html[data-r=c] #sel{border:1px solid #1a1a18;box-shadow:0 0 0 1px #fffc;background:linear-gradient(#fff,#fff) 1px 1px/5px 5px no-repeat,linear-gradient(#1a1a18,#1a1a18) 0 0/7px 7px no-repeat,linear-gradient(#fff,#fff) calc(100% - 1px) 1px/5px 5px no-repeat,linear-gradient(#1a1a18,#1a1a18) 100% 0/7px 7px no-repeat,linear-gradient(#fff,#fff) 1px calc(100% - 1px)/5px 5px no-repeat,linear-gradient(#1a1a18,#1a1a18) 0 100%/7px 7px no-repeat,linear-gradient(#fff,#fff) calc(100% - 1px) calc(100% - 1px)/5px 5px no-repeat,linear-gradient(#1a1a18,#1a1a18) 100% 100%/7px 7px no-repeat;background-origin:border-box}",
    "html[data-r=c] #look button[aria-pressed=true]::after{background:var(--mass)}",
    "html[data-r=c] #dock button{position:relative}html[data-r=c] #dock button[aria-pressed=true]{color:var(--text)}html[data-r=c] #dock button[aria-pressed=true]::before{content:'';position:absolute;top:6px;left:50%;width:20px;margin-left:-10px;height:2px;border-radius:1px;background:var(--mass)}",
    /* ---- Der Moment «Alles hängt» (nur mit ?moment=1) ---- */
    "html[data-moment] :is(#panel,#dock,#over,#task){display:none!important}",
    "#mom{position:fixed;z-index:30;left:0;right:0;bottom:0;padding:24px 22px calc(22px + env(safe-area-inset-bottom,0px));background:var(--bar);color:var(--text);border-radius:18px 18px 0 0;box-shadow:0 -20px 60px #0004;font:400 15px/1.4 Onest,sans-serif}",
    "#mom img{display:block;width:44px;height:44px;border-radius:10px}#mom .satz{font:italic 500 46px/1 'Bodoni Moda',serif;letter-spacing:-.03em;margin:18px 0 10px}#mom p{margin:0;color:var(--soft);max-width:30ch}",
    "#mom .kn{display:flex;gap:10px;margin-top:22px}#mom button{flex:1;height:50px;border-radius:14px;background:var(--raise);font:500 16px Onest,sans-serif;color:var(--text)}#mom button.pri{background:var(--fill);color:var(--on)}",
    "html[data-r=a] #mom{background:#f8d3df;color:#12472f}html[data-r=a] #mom p{color:#2f5a45}html[data-r=a] #mom button{background:#fff8;color:#12472f}html[data-r=a] #mom button.pri{background:#12472f;color:#fff}",
    "html[data-r=a]:not([data-look=hell]) #mom{background:#12472f;color:#f3eee1}html[data-r=a]:not([data-look=hell]) #mom .satz{color:#f08bb4}html[data-r=a]:not([data-look=hell]) #mom p{color:#c5d3c9}html[data-r=a]:not([data-look=hell]) #mom button{background:#ffffff1f;color:#f3eee1}html[data-r=a]:not([data-look=hell]) #mom button.pri{background:#f3eee1;color:#12472f}",
    "html[data-r=b] #mom{box-shadow:0 -1px 0 #c8923e,0 -20px 60px #0004}html[data-r=b] #mom .satz{color:var(--accent)}",
    "html[data-r=c] #mom .satz::before{content:'';display:block;width:44px;height:2px;background:#f04e2e;margin:0 0 16px}html[data-r=c] #mom img{display:none}",
    "@media(min-width:760px){#mom{left:auto;right:16px;bottom:16px;width:400px;border-radius:18px}}",
    /* ---- Dein Raum: bleibt der blaue Bauplan. In B ist Gewähltes rosa statt gelb. ---- */
    "html[data-seite=raum][data-r=b] .raum{--sel:#f08bb4;--guide:#f04e2e}",
    /* ---- Kleben ---- */
    "html[data-seite=kleben][data-r=b]{--board:#0a1710;--bar:#10231a;--raise:#1b382b;--field:#0d1c14;--line:#244636;--ink:#f3eee1;--mute:#a2b5a7;--red:#f08bb4;--fill:#f3eee1;--auf:#12472f}",
    "html[data-seite=kleben][data-r=c]{--board:#121211;--bar:#1d1d1b;--raise:#2a2a27;--field:#161615;--line:#33332e;--ink:#f2efe7;--mute:#a7a49a;--red:#f2efe7;--fill:#f2efe7;--auf:#1a1a18}",
    "@media(prefers-color-scheme:light){html[data-seite=kleben][data-r=b]:not([data-look=dunkel]){--board:#e4e6e0;--bar:#fcfcf9;--raise:#edf0ea;--field:#f2f4ef;--line:#dadfd6;--ink:#12472f;--mute:#4f6a5b;--red:#12472f;--fill:#12472f;--auf:#fff}html[data-seite=kleben][data-r=c]:not([data-look=dunkel]){--board:#e3e0d8;--bar:#fbfaf6;--raise:#efece4;--field:#f4f2ec;--line:#dcd8ce;--ink:#1a1a18;--mute:#62605a;--red:#1a1a18;--fill:#1a1a18;--auf:#fff}}",
    "html[data-seite=kleben][data-r=b][data-look=hell]{--board:#e4e6e0;--bar:#fcfcf9;--raise:#edf0ea;--field:#f2f4ef;--line:#dadfd6;--ink:#12472f;--mute:#4f6a5b;--red:#12472f;--fill:#12472f;--auf:#fff}",
    "html[data-seite=kleben][data-r=c][data-look=hell]{--board:#e3e0d8;--bar:#fbfaf6;--raise:#efece4;--field:#f4f2ec;--line:#dcd8ce;--ink:#1a1a18;--mute:#62605a;--red:#1a1a18;--fill:#1a1a18;--auf:#fff}",
    "html[data-seite=kleben]:is([data-r=b],[data-r=c]) :is(.u .m,#v button){color:var(--auf)}",
    /* ---- Startseite ---- */
    "html[data-seite=start]:is([data-r=a],[data-r=b]){--ink:#12472f;--quiet:#44604f;--shell:#fff;--blue:#12472f;--red:#f08bb4;--yellow:#f8d3df}",
    "html[data-seite=start][data-r=c]{--ink:#1a1a18;--quiet:#55534d;--shell:#f1eee7;--blue:#1a1a18;--red:#f04e2e;--yellow:#f8d3df}",
    "html[data-seite=start][data-r] #hero-wall{--wall:#f8d3df;--sofa:#12472f;--floor:#c8923e}",
    "html[data-seite=start][data-r] .btn:hover{background:var(--ink);opacity:.88}",
    "html[data-seite=start][data-r=b] body{position:relative}html[data-seite=start][data-r=b] body::before{content:'';position:absolute;z-index:-1;left:0;right:0;top:0;height:var(--he,760px);background:#12472f}",
    "html[data-seite=start][data-r=b] :is(.top,.hero){color:#f3eee1}html[data-seite=start][data-r=b] .hero :is(p,small){color:#c5d3c9}",
    "html[data-seite=start][data-r=b] :is(.top,.hero) .btn,html[data-seite=start][data-r=b] :is(.top,.hero) .btn:hover{background:#f3eee1;color:#12472f}",
    "html[data-seite=start][data-r=b] .top .word{content:url(brand/word-light.svg)}",
    "html[data-seite=start]:is([data-r=a],[data-r=b]) #hero-wall .pic:is(:hover,:focus-visible,.held){outline-color:#f04e2e}",
    /* ---- Umschalter ---- */
    "#rw{position:fixed;z-index:99;right:8px;top:60px;display:flex;gap:2px;padding:3px;border-radius:12px;background:#000c;font:500 13px/1 Onest,system-ui,sans-serif}#rw a{display:grid;place-items:center;min-width:32px;height:32px;padding:0 6px;border-radius:9px;color:#fff;text-decoration:none}#rw a[aria-current]{background:#fff;color:#000}",
    "html[data-seite=start] #rw{top:auto;bottom:12px;right:12px}",
    "@media(min-width:540px) and (orientation:landscape){html:not([data-seite=start]) #rw{top:auto;right:auto;left:8px;bottom:8px}}",
    "#momh{position:fixed;inset:0;z-index:29}"
  ].join('\n');
  var st = document.createElement('style'); st.id = 'richtung'; st.textContent = css; document.head.appendChild(st);
  if (q.get('rw') !== '0') {
    var w = document.createElement('div'); w.id = 'rw'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Richtung wählen');
    ['a', 'b', 'c'].forEach(function (k) { var p = new URLSearchParams(location.search); p.set('r', k); var a = document.createElement('a'); a.href = '?' + p; a.textContent = k.toUpperCase(); if (k === r) a.setAttribute('aria-current', 'true'); a.setAttribute('aria-label', 'Richtung ' + k.toUpperCase()); w.appendChild(a); });
    var z = document.createElement('a'); z.href = 'entwurf-richtungen.html'; z.textContent = 'Alle'; z.setAttribute('aria-label', 'Zurück zur Übersicht der drei Richtungen'); w.appendChild(z);
    document.body.appendChild(w);
  }
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (!a) return; var h = a.getAttribute('href'); if (/^entwurf-(?!richtungen)/.test(h) && !/[?&]r=/.test(h)) a.setAttribute('href', h + (h.indexOf('?') < 0 ? '?' : '&') + 'r=' + r); }, true);
  if (r === 'b' && H.dataset.seite === 'start') {
    var he = function () { var h = D('.hero'); if (h) H.style.setProperty('--he', Math.round(h.getBoundingClientRect().bottom + scrollY + 44) + 'px'); };
    he(); addEventListener('resize', he); addEventListener('load', he);
  }
  if (q.get('moment') && H.dataset.seite === 'studio') {
    H.dataset.moment = '';
    var m = document.createElement('div'); m.id = 'mom';
    m.innerHTML = '<img src="brand/mark.svg" alt=""><div class="satz">Alles hängt.</div><p>Fünf Bilder an Wand A, jedes an seinem Platz.</p><div class="kn"><button>Weiter planen</button><button class="pri">Wand teilen</button></div>';
    var mh = document.createElement('div'); mh.id = 'momh'; document.body.appendChild(mh);
    document.body.appendChild(m);
  }
})();
