// Entwurf 24.12.2026: Probe für den Schluss von «Aufhängen» in der Richtung A «Zwei Welten».
// Nur mit ?probe=heute|gruen|rosa|ganz. Ohne probe bleibt der Entwurf, wie er ist.
//   heute  wie gebaut: fast schwarzer Grund, der Schluss ist eine schlichte Überschrift
//   gruen  der Ablauf bleibt wie heute, nur der Schluss wird dunkelgrün (Zeichen, ein Satz in der kursiven Schrift)
//   rosa   der Ablauf bleibt wie heute, der Schluss wird hellrosa (so stand er im Bild der Richtung A)
//   echt   gewählt am 24.12. abends: der Ablauf dunkelgrün wie «Tanne und Papier» (waagrecht gelb, senkrecht hellblau);
//          am Schluss oben die Wand in ihrer echten Farbe auf neutralem Grund, unten die Marke auf Dunkelgrün
//   ganz   der ganze Ablauf steht auf sehr dunklem Grün, die Masse in Rosa und Creme; der Schluss wie «gruen»
// &ende=1 springt zum Schluss, &schritt=1 zum ersten Mass.
(function () {
  var q = new URLSearchParams(location.search), v = q.get('probe');
  if (!/^(heute|gruen|rosa|ganz|echt)$/.test(v || '')) return;
  var H = document.documentElement, $ = function (s) { return document.querySelector(s); };
  H.dataset.probe = v;
  var css = [
    "@font-face{font-family:'Bodoni Moda';font-style:italic;font-weight:400 900;src:url(fonts/bodoni-moda-latin-opsz-italic.woff2) format('woff2')}",
    /* Umschalter über dem Bildschirm */
    "html[data-probe] body{display:flex;flex-direction:column;height:100dvh;transition:background-color .22s cubic-bezier(.2,0,0,1)}",
    "html[data-probe] #a{height:auto;flex:1 1 0;min-height:0;padding-top:8px}",
    "#pr{flex:none;display:flex;gap:2px;padding:max(6px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left));background:#000;overflow-x:auto;scrollbar-width:none}",
    "#pr a{flex:1 0 auto;display:grid;place-items:center;min-height:44px;padding:0 10px;border-radius:10px;font:500 13px/1 Onest,system-ui,sans-serif;color:#c9ccd6;text-decoration:none;white-space:nowrap}",
    "#pr a[aria-current]{background:#fff;color:#000}#pr a:focus-visible{outline:3px solid #ffc93c;outline-offset:-3px}",
    "@media(max-width:360px){#pr a{padding:0 6px;font-size:12px}}",
    /* Im Entwurf stossen «Bohren» und «Wasserwaage» bei 390 px aneinander: in der Probe haben sie Abstand. */
    "html[data-probe] #t{gap:16px}@media(max-width:420px){html[data-probe] .s{font-size:14px;gap:12px}html[data-probe] #t .l{font-size:15px}}",
    /* ganz: der Ablauf auf sehr dunklem Grün */
    "html[data-probe=ganz]{--bg:#0a1710;--pan:#12472f;--wall:#10301f;--sofa:#1b5a3d;--ink:#f3eee1;--mute:#b9c9bf;--line:#24553e;--h:#f08bb4;--v:#f3eee1;--main:#f3eee1;--mt:#12472f}",
    "html[data-probe=ganz] .w{background:#f04e2e;color:#141414}",
    /* echt: Ablauf in den Farben von «Tanne und Papier», Schluss mit echter Wand */
    "html[data-probe=echt]{--bg:#0b1711;--pan:#173526;--wall:#1d3f2e;--sofa:#2a5540;--ink:#f3eee1;--mute:#b9c9bf;--line:#2f5a45;--h:#ffd66b;--v:#b4bdff;--main:#f3eee1;--mt:#12472f}",
    "html[data-probe=echt] .w{background:#f04e2e;color:#141414}",
    "html[data-ende][data-probe=echt]{--bg:#12472f;--pan:#ffffff1f;--wall:#f5f3ee;--sofa:#b9b4a8;--ink:#f3eee1;--mute:#c5d3c9;--line:#2c6248;--h:#f08bb4;--main:#f3eee1;--mt:#12472f;--satz:#f08bb4}",
    "html[data-ende][data-probe=echt] body{background:#d7d6d2}",
    "html[data-ende][data-probe=echt] #w>path{stroke:#9a958a}",
    "html[data-ende][data-probe=echt] #p{background:#12472f;border-radius:22px 22px 0 0;box-shadow:0 -1px 0 #c8923e;margin:14px calc(-1*max(16px,env(safe-area-inset-right))) calc(-1*max(16px,env(safe-area-inset-bottom))) calc(-1*max(16px,env(safe-area-inset-left)));padding:10px max(22px,env(safe-area-inset-right)) max(22px,env(safe-area-inset-bottom)) max(22px,env(safe-area-inset-left))}",
    "html[data-ende][data-probe=echt] #p>.u{background:none}",
    "@media(orientation:landscape) and (min-width:640px){html[data-ende][data-probe=echt] #p{border-radius:22px 0 0 0;margin:0 calc(-1*max(16px,env(safe-area-inset-right))) calc(-1*max(16px,env(safe-area-inset-bottom))) 0;padding:14px max(22px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) 22px}}",
    /* Schluss in Grün (gruen und ganz) und in Rosa */
    "html[data-ende]:is([data-probe=gruen],[data-probe=ganz]){--bg:#12472f;--pan:#ffffff1f;--wall:#1b5a3d;--sofa:#0d3523;--ink:#f3eee1;--mute:#c5d3c9;--line:#2c6248;--h:#f08bb4;--main:#f3eee1;--mt:#12472f;--satz:#f08bb4}",
    "html[data-ende][data-probe=rosa]{--bg:#f8d3df;--pan:#ffffff8c;--wall:#fff;--sofa:#12472f;--ink:#12472f;--mute:#44604f;--line:#e9b7c8;--h:#12472f;--main:#12472f;--mt:#fff;--satz:#12472f}",
    "html[data-ende]:not([data-probe=heute]) #t{visibility:hidden}",
    "html[data-ende]:not([data-probe=heute]) #w g[data-i] :is(circle,path){display:none}",
    "html[data-ende]:not([data-probe=heute]) #w>path{stroke:#c8923e}",
    "html[data-ende]:not([data-probe=heute]) #p>.u{background:var(--bg)}",
    "#zn{display:block;width:44px;height:44px;margin:14px 0 0}",
    "h1.satz{font:italic 500 clamp(44px,13.5vw,60px)/1.02 'Bodoni Moda',serif;letter-spacing:-.03em;color:var(--satz);margin:14px 0 10px}",
    "@media(orientation:landscape) and (max-height:450px){#zn{width:32px;height:32px;margin-top:4px}h1.satz{font-size:38px;margin:8px 0 6px}}",
    "#zn .k{transform-box:fill-box;transform-origin:50% 0}",
    "@media(prefers-reduced-motion:reduce){html[data-probe] body{transition:none}}"
  ].join('\n');
  var st0 = document.createElement('style'); st0.id = 'probe'; st0.textContent = css; document.head.appendChild(st0);

  /* Umschalter */
  var bar = document.createElement('nav'); bar.id = 'pr'; bar.setAttribute('aria-label', 'Probe wählen');
  [['echt', 'Gewählt'], ['heute', 'Heute'], ['rosa', 'Schluss rosa'], ['ganz', 'Ganz grün']]   /* «Schluss grün» bleibt über ?probe=gruen erreichbar */.forEach(function (k) {
    var p = new URLSearchParams(location.search); p.set('probe', k[0]);
    var a = document.createElement('a'); a.href = '?' + p; a.textContent = k[1]; if (k[0] === v) a.setAttribute('aria-current', 'true'); bar.appendChild(a);
  });
  document.body.insertBefore(bar, document.body.firstChild);

  /* Das Zeichen, Kachel für Kachel (aus brand/mark.svg) */
  var ZN = '<svg id="zn" viewBox="0 0 300 300" role="img" aria-label="Nokkou"><rect width="300" height="300" rx="67" fill="#12472f"/>' +
    '<rect class="k" x="62.5" y="62.5" width="89" height="105" rx="3" fill="none" stroke="#fff" stroke-width="17"/>' +
    '<rect class="k" x="174" y="54" width="72" height="72" rx="5" fill="#f04e2e"/>' +
    '<rect class="k" x="54" y="190" width="106" height="56" rx="5" fill="#f08bb4"/>' +
    '<rect class="k" x="182.5" y="148.5" width="55" height="89" rx="3" fill="none" stroke="#fff" stroke-width="17"/></svg>';

  /* Die vier Kacheln hängen sich einmal auf: je 180 ms, 40 ms versetzt, zusammen 300 ms (docs/DESIGN.md: auf dem Handy nichts über 300 ms).
     Der Schluss gilt sofort. Die Bewegung liegt nur darüber: wird sie abgebrochen, steht alles schon richtig. */
  var haengen = function (h) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
    var k = document.querySelectorAll('#zn .k'), kurve = 'cubic-bezier(.2,0,0,1)';
    for (var i = 0; i < k.length; i++) k[i].animate([{ opacity: 0, transform: 'translateY(-14px) rotate(-7deg)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay: i * 40, easing: kurve, fill: 'backwards' });
    [h, h.nextElementSibling].forEach(function (e) { if (e) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: 80, easing: kurve, fill: 'backwards' }); });
  };

  /* Der Entwurf schreibt den Schluss selbst in #p. Hier wird er nur erkannt und in der Probe umgezogen. */
  var P = $('#p'), busy = false;
  var sehen = function () {
    if (busy) return; busy = true;
    var h = P.querySelector('h1'), ende = !!h && h.textContent.trim() === 'Alles hängt.';
    if (ende) H.dataset.ende = ''; else delete H.dataset.ende;
    if (ende) {
      var re = document.getElementById('re'); if (re && re.textContent !== 'Fertig') re.textContent = 'Fertig';      // so heisst der Knopf in der App
      var p = h.nextElementSibling; if (p && p.tagName === 'P') p.textContent = 'Schau nochmals aus zwei Metern Abstand.';   // der Satz der App
      if (v !== 'heute' && !document.getElementById('zn')) { h.classList.add('satz'); h.insertAdjacentHTML('beforebegin', ZN); haengen(h); }
      if (re) re.onclick = function () { var n = new URLSearchParams(location.search); n.delete('ende'); n.delete('schritt'); location.search = '?' + n; };
    }
    busy = false;
  };
  new MutationObserver(sehen).observe(P, { childList: true });

  /* Sprung zum Schluss oder zum ersten Mass. Die Namen sind die des Entwurfs. */
  try {
    if (q.get('ende')) { fast = 'Nagel'; tool = 'waage'; sofa = 'ok'; st = [3, 3, 3, 3, 3, 3]; bohr = true; sel = null; draw(); }
    else if (q.get('schritt')) { fast = 'Nagel'; tool = 'waage'; sofa = 'ok'; sel = 0; draw(); }
  } catch (e) { console.error('Probe: Sprung nicht möglich', e); }
  sehen();
})();
