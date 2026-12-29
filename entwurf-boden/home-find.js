// ============================================================
// NOKKOU — "Finden" (job 107; Zuhause and Gratis)
// ============================================================
// The magnifier in the header, or Cmd/Ctrl+K: one field that knows every function by its name and by everyday words, says where
// it lives and leads there. The directory is home-find-rows.js. Nothing is pressed for anybody: the button that does it glows once.
//   WandFind.open() / close()     the page (a dialog of dialogs.js: focus, Escape and Tab come from there)
//   WandFind.rows()               the directory in the order of PLACES
//   WandFind.hits(text)           what fits, the best first
//   WandFind.go(key)              → the element, or null; closes everything that lies over the app first
// ============================================================

window.WandFind = window.WandFind || {};

/** place → [thing, page]. The order is the order of the list. */
WandFind.PLACES = {
  'bild': ['Bild', ''], 'bild/tauschen': ['Bild', 'Tauschen'], 'bild/rahmen': ['Bild', 'Rahmen'], 'bild/groesse': ['Bild', 'Grösse'], 'bild/lage': ['Bild', 'Lage'], 'bild/regeln': ['Bild', 'Zwei Regeln'], 'bild/rueckseite': ['Bild', 'Rückseite'],
  'mehrere': ['Mehrere Bilder', ''], 'mehrere/ausrichten': ['Mehrere Bilder', 'Ausrichten'], 'mehrere/verteilen': ['Mehrere Bilder', 'Verteilen'], 'mehrere/abstand': ['Mehrere Bilder', 'Abstand'], 'mehrere/gruppe': ['Mehrere Bilder', 'Gruppe'], 'mehrere/mehr': ['Mehrere Bilder', 'Ort und Typ'],
  'moebel': ['Möbel', ''], 'moebel/groesse': ['Möbel', 'Grösse'], 'moebel/modell': ['Möbel', 'Modell'], 'moebel/farbe': ['Möbel', 'Farbe'], 'moebel/lage': ['Möbel', 'Lage'],
  'einbau': ['Fenster, Tür und mehr', ''], 'einbau/groesse': ['Fenster, Tür und mehr', 'Grösse'], 'einbau/lage': ['Fenster, Tür und mehr', 'Lage'], 'einbau/form': ['Fenster, Tür und mehr', 'Form'], 'einbau/farbe': ['Fenster, Tür und mehr', 'Farbe'], 'einbau/leitung': ['Fenster, Tür und mehr', 'Leitung'],
  'plus': ['Neu an die Wand', ''], 'plus/bilder': ['Neu an die Wand', 'Bilder'], 'plus/museum': ['Neu an die Wand', 'Museum'], 'plus/rahmen': ['Neu an die Wand', 'Rahmen'], 'plus/typ': ['Neu an die Wand', 'Rahmentyp'], 'plus/poster': ['Neu an die Wand', 'Poster'], 'plus/leinwand': ['Neu an die Wand', 'Leinwand'], 'plus/moebel': ['Neu an die Wand', 'Möbel'], 'plus/einbauen': ['Neu an die Wand', 'Einbauen'], 'plus/vorlagen': ['Neu an die Wand', 'Vorlagen'],
  'wand': ['Wand', ''], 'wand/farbe': ['Wand', 'Farbe'], 'wand/boden': ['Wand', 'Boden'], 'wand/linien': ['Wand', 'Linien'], 'wand/ansicht': ['Wand', 'Ansicht'],
  'messen': ['Messen', ''], 'messen/groesse': ['Messen', 'Grösse'], 'messen/decke': ['Messen', 'Decke'], 'messen/waende': ['Messen', 'Wände'], 'messen/material': ['Messen', 'Material'], 'messen/einheit': ['Messen', 'Einheit'],
  'ort': ['Projekt', ''], 'ort/waende': ['Projekt', 'Wände'], 'ort/ideen': ['Projekt', 'Ideen'], 'ort/projekte': ['Projekt', 'Projekte'], 'ort/sichern': ['Projekt', 'Sichern'], 'ort/einstellungen': ['Projekt', 'Einstellen'], 'ort/hilfe': ['Projekt', 'Hilfe'], 'ort/pass': ['Projekt', 'Pass'],
  'kopf': ['Immer da', ''], '3d': ['3D', ''],
  'haengen': ['Hängen', ''], 'haengen/drucken': ['Hängen', 'Drucken'], 'haengen/masse': ['Hängen', 'Masse'], 'haengen/womit': ['Hängen', 'Womit'], 'haengen/hoehe': ['Hängen', 'Höhe'], 'haengen/vorher': ['Hängen', 'Prüfen'], 'haengen/reihenfolge': ['Hängen', 'Ablauf'], 'haengen/offen': ['Hängen', 'Zu klären'], 'haengen/schritte': ['Hängen', 'In den Schritten'],
};
/** Phone and tablet (job 110): the menu there has its own words. The words above still find everything. */
WandFind.HANDY = {
  'bild/tauschen': ['Bild', 'Foto'], 'bild/rahmen': ['Bild', 'Aussehen'], 
  'mehrere': ['Mehrere', ''], 'mehrere/ausrichten': ['Mehrere', 'Ausrichten'], 'mehrere/verteilen': ['Mehrere', 'Verteilen'], 'mehrere/abstand': ['Mehrere', 'Abstand'], 'mehrere/gruppe': ['Mehrere', 'Gruppe'], 'mehrere/mehr': ['Mehrere', 'Mehr'],
  'moebel/farbe': ['Möbel', 'Aussehen'], 'einbau/farbe': ['Fenster, Tür und mehr', 'Aussehen'],
  'plus': ['Dazu', ''], 'plus/bilder': ['Dazu', 'Bilder'], 'plus/museum': ['Dazu', 'Museum'], 'plus/rahmen': ['Dazu', 'Rahmen'], 'plus/typ': ['Dazu', 'Rahmentyp'], 'plus/poster': ['Dazu', 'Poster'], 'plus/leinwand': ['Dazu', 'Leinwand'], 'plus/moebel': ['Dazu', 'Möbel'], 'plus/einbauen': ['Dazu', 'Einbauen'], 'plus/vorlagen': ['Dazu', 'Vorlagen'],
  'wand/farbe': ['Wand', 'Aussehen'], 'haengen/masse': ['Hängen', 'Tabelle'],
};
/** … and its own names for some functions, with what else one may type for them. */
WandFind.NAMES = {
  'wand:Masse zeigen': 'Abstände zeigen', 'haengen/masse:Alle Masse': 'Tabelle mit allen Massen', 'bild/rueckseite:Von oben': 'Ab Oberkante', 'bild/rueckseite:Von der linken Kante': 'Ab linker Kante',
};
WandFind.OFTEN = ['bild/rahmen:Farbe', 'wand/farbe:Wandfarbe', 'haengen/drucken:Plan mit allen Massen', 'bild/lage:Abstand halten', 'mehrere/ausrichten:In der Höhe', 'ort/waende:Wand'];
/** In the order, but no place to lead to: not built yet, a gesture, or a rule. Never offered, never hinted at. */
WandFind.LATER = new Set(['plus/bilder:Mehrere wählen', 'wand/boden:Boden', 'haengen/womit:Tragkraft der Schiene', 'haengen/reihenfolge:Reihenfolge', 'kopf:Zurück-Geste', 'messen:Schutz']);
/** Gratis refuses these on the tap; those of "Hängen" say it themselves (`locked`). */
WandFind.PASS = new Set(['bild/tauschen:Neues Foto', 'bild/rueckseite:Bohrdaten kopieren', 'plus/bilder:Neue Fotos', 'messen/waende:Wand dazu']);

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const F = WandFind, $ = q => document.querySelector(q), plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  const placeOf = r => r.key.slice(0, r.key.indexOf(':'));

  const handy = () => !!window.WandMenue && WandMenue.on();
  const where = r => (handy() && F.HANDY[placeOf(r)]) || F.PLACES[placeOf(r)], name = r => (handy() && F.NAMES[r.key]) || r.name;
  let sorted = null, worded = null;
  F.rows = () => {
    if (sorted && worded === handy()) return sorted;
    worded = handy();
    const order = Object.keys(F.PLACES);
    sorted = window.WandFindRows.map((r, i) => [order.indexOf(placeOf(r)) * 1000 + i, r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const r of sorted) r._words = [plain(name(r) === r.name ? r.name : `${name(r)} ${r.name}`), plain(r.also || ''), plain([...new Set([...where(r), ...F.PLACES[placeOf(r)]])].join(' '))];
    return sorted;
  };
  F.locked = r => WandPlan.isFree() && (F.PASS.has(r.key) || !!(r.locked && r.locked()));
  /** Does it make sense for this wall? A question that cannot be answered counts as no: one row may not stop the search. */
  F.can = r => { if (F.LATER.has(r.key)) return false; if (F.locked(r)) return true; try { return !r.when || !!r.when(); } catch { return false; } };
  /** Every word typed has to fit somewhere: the name counts most, then the other words, then the place. */
  function score(r, words) {
    const [name, also, place] = r._words;
    let sum = 0;
    for (const w of words) {
      const s = name.startsWith(w) ? 9 : name.includes(' ' + w) ? 7 : name.includes(w) ? 6 : also.split(' ').some(x => x.startsWith(w)) ? 4 : also.includes(w) ? 2 : place.includes(w) ? 1 : 0;
      if (!s) return 0;
      sum += s;
    }
    return sum;
  }
  F.hits = text => {
    const words = plain(text).split(/[\s,]+/).filter(Boolean);
    return words.length ? F.rows().map(r => [score(r, words), r]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]) : [];
  };

  // ---- The page ----------------------------------------------
  const page = document.createElement('div');
  page.id = 'find-overlay'; page.className = 'home-find'; page.style.display = 'none';
  page.innerHTML = `<div class="hf-page"><h2 class="hf-title">Finden</h2>
    <div class="hf-head"><label>${WandIcons.svg('search', 20)}<input id="find-input" type="search" placeholder="Was suchst du?" aria-label="Was suchst du?" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label><button type="button" id="btn-find-close" class="home-link">Fertig</button></div>
    <div id="find-hits" class="hf-hits"></div></div>`;
  document.body.append(page);
  const input = page.querySelector('input'), list = page.querySelector('#find-hits');
  const item = (r, where) => `<button type="button" class="hf-row" data-find="${escHtml(r.key)}"><span>${escHtml(name(r))}</span>${where ? `<small>${escHtml(where)}</small>` : ''}${F.locked(r) ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 16)}</i>` : ''}</button>`;
  const home = r => where(r).filter(Boolean).join(', ');

  function draw() {
    const text = input.value.trim();
    let html = '';
    if (text) {
      const all = F.hits(text), can = all.filter(F.can).slice(0, 40);
      html = can.map(r => item(r, home(r))).join('')
        || `<p class="hf-none">${all.some(r => !F.LATER.has(r.key)) ? 'Das gibt es, nur passt es gerade nicht zu dieser Wand.' : 'Dazu gibt es nichts. Probier ein anderes Wort.'}</p>`;
    } else {
      const rows = F.rows().filter(F.can), part = (title, inner) => (inner ? `<h3>${escHtml(title)}</h3>${inner}` : '');
      html = part('Oft gesucht', F.OFTEN.map(k => rows.find(r => r.key === k)).filter(Boolean).map(r => item(r, home(r))).join(''));
      for (const thing of new Set(rows.map(r => where(r)[0]))) html += part(thing, rows.filter(r => where(r)[0] === thing).map(r => item(r, where(r)[1])).join(''));
    }
    list.innerHTML = html; list.scrollTop = 0;
  }

  F.open = () => {
    if (page.style.display !== 'none') { input.focus(); input.select(); return; }
    input.value = ''; draw();
    page.style.display = 'flex';
    list.scrollTop = 0;
    if (matchMedia('(pointer: fine)').matches) input.focus();      // on a phone the keyboard would cover what is asked most
  };
  F.close = () => { page.style.display = 'none'; };

  // ---- The way -----------------------------------------------
  /** One for all parts: each part only knows the layers it opens itself, and the next row may belong to another. */
  F.clear = keeps => {
    if ($('#home-first')) WandFirst.close();
    $('#wand-ask')?._answer('cancel');
    for (let i = 0, ov; i < 6 && (ov = WandDialogs.top()); i++) WandDialogs.close(ov);
    if ($('#wand-quicklook-overlay')?.style.display === 'flex') WandImagePool.closeQuickLook();
    if ($('#wand-asset-ctxmenu')) WandImagePool._closeContextMenu();
    if ($('#home-level')) WandLevel.close();
    WandHome.dotsShut();
    closeContextMenu(); closeFloatingMenus(); closeNudgeModal();
    if (window.WandTour && WandTour.running()) WandTour.stop();
    if ($('#home-ready')) WandReady.close();
    // Something built in and chosen holds the page "Einbauen": asked for another page of "Messen" it would stay there.
    if (!keeps && WandRoomPage.on && WandRoomPage.picked() && WandRoomPage.take() !== false) WandRoomPage.unpick();
    if (!keeps && WandRoomPage.guest()) setEditMode('frames');      // the same in "Gestalten"; a figure half typed counts
    if (window.WandBlatt) WandBlatt.rest();
    WandImagePool._toastDismiss();
  };
  let turn = 0;
  F.go = async key => {
    const r = F.rows().find(q => q.key === key), mine = ++turn;
    if (!r) return null;
    F.close(); F.clear(/^einbau/.test(key));                     // a row of the chosen window or door is about that one
    const el = await r.go();
    if (mine !== turn) return el;                                // another one was asked for meanwhile
    if (el) glow(el);
    else if (!WandRoomPage.on) WandImagePool._toast('Das passt gerade nicht zu dieser Wand.');      // in "Messen" the figure that holds one there says why
    return el;
  };
  /** Soft and once: it says "here", it is no state. */
  function glow(el) {
    if (el.focus && el.matches('button, a, select, [tabindex]')) el.focus({ preventScroll: true });
    if (el instanceof SVGElement || !el.animate) return;
    const g = getComputedStyle(document.documentElement).getPropertyValue('--glow').trim(), on = `0 0 18px 5px color-mix(in srgb, ${g} 55%, transparent)`, off = '0 0 18px 5px transparent';
    el.animate({ boxShadow: [off, on, on, off], offset: [0, 0.15, 0.6, 1] }, { duration: 1600, easing: 'ease-out' });
  }

  // ---- Ways in -----------------------------------------------
  const open = document.createElement('button');
  open.type = 'button'; open.id = 'btn-find'; open.className = 'btn btn-secondary'; open.setAttribute('aria-label', 'Finden'); open.title = 'Finden';
  open.innerHTML = WandIcons.svg('search', 20);
  document.getElementById('btn-header-more').before(open);
  open.addEventListener('click', F.open);
  page.addEventListener('click', e => {
    if (e.target.closest('#btn-find-close')) return F.close();
    const b = e.target.closest('[data-find]');
    if (b) F.go(b.dataset.find);
  });
  input.addEventListener('input', draw);
  page.addEventListener('keydown', e => {
    const rows = [...list.querySelectorAll('.hf-row')], at = rows.indexOf(document.activeElement);
    if (e.key === 'Enter' && e.target === input) { e.preventDefault(); if (input.value.trim() && rows[0]) rows[0].click(); else input.blur(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); (rows[at + 1] || rows[at])?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (at > 0 ? rows[at - 1] : input).focus(); }
  });
  document.addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    if (WandHangMode.on() || (WandDialogs.top() && WandDialogs.top() !== page) || $('#wand-ask, #home-first')) return;      // a question comes first, and nobody is led away from the drill
    F.open();
  }, true);
})();
