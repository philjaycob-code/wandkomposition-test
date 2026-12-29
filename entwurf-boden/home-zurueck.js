// ============================================================
// NOKKOU — the back gesture (job 107; Zuhause and Gratis)
// ============================================================
// One manager for the whole app. How deep somebody is, is read from the app itself and never remembered: each level is one entry in
// the history of the browser, and the entry holds only its number ({ nk: 2 }). A thing may be deleted meanwhile, an undo may
// disagree; a number can not be wrong about that.
//   WandZurueck.levels()   what is open now, the lowest first: [[name, way out], …]
//   WandZurueck.depth()    how many
//   WandZurueck.sync()     the history follows the app; runs by itself after every tap, key and change of the sheet
// The gesture closes the highest level: a question or a window, "Finden" and "Alles", the page, the sheet, the step. Then the browser
// leaves. The cross, the sign back, Escape and a tap on the wall close through the same functions and need to know nothing of this
// file: whatever they closed, its entries are taken back a moment later.
// Nobody is held back: the browser has taken its entry already, so a way out from here always leads out (`popped`).
// ============================================================

window.WandZurueck = window.WandZurueck || {};

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const Z = WandZurueck, byId = id => document.getElementById(id);

  // ---- How deep ---------------------------------------------------
  /** Pages below a page of "Messen", as the sign back walks them (WandBlatt.back). In the column they stand below each other, on a computer one at a time. */
  function under() {
    if (WandRoomPage.column() && !WandBlatt.pc()) return 0;
    if (WandRoomPage.tab === 'masse' && WandRoomPage.page) return WandRoomPage.page === 'hilfe' ? 2 : 1;
    let n = 0;
    if (WandRoomPage.tab === 'wand') for (let p = WandRoomUI.page(); p; p = p.from) n++;
    return n;
  }
  Z.levels = () => {
    const all = [], add = (name, out) => all.push([name, out]), back = () => WandBlatt.back(true), hang = WandHangMode.on();
    if (hang) add('haengen', () => WandHangMode.close());
    else if (WandFirst.on) add('anfang', () => WandFirst.close());                    // the first sheet and the room it stands in are one thing: out, to the wall
    else {
      if (WandRoomPage.on) add('messen', () => WandRoomPage.leave(true));
      if (WandSelect.on) add('auswaehlen', () => WandSelect.stop());
      if (WandHome._settings && WandHome.view() === 'settings') add('teil', () => WandHome.act('start'));      // own frames, or what is counted
      if (window.WandList && WandList.on()) add('liste', () => WandHome.act('figures'));
      const level = WandBlatt.level();
      if (WandBlatt.handy()) {
        // Phone and tablet: what is chosen (or "Hängen" before the first hole) is one level, the grown page the next, each page behind it one more.
        if (!WandSelect.on && (WandBlatt.rooted() === 'haengen' || WandBlatt.chosen() || WandRoomPage.guest() || (WandRoomPage.on && WandRoomPage.picked()))) add('ding', () => WandBlatt.close(true));
        if (level) add('blatt', () => WandBlatt.close(true));
        if (level === 'page') for (let i = WandBlatt.deep() + (WandRoomPage.on && WandBlatt.today() ? under() : 0); i > 0; i--) add('seite', back);
      } else {
      // In the column the tiles of "Messen" always stand there: they are the step itself.
      if (level && !(WandRoomPage.on && WandRoomPage.column() && !WandBlatt.pc() && WandBlatt.route() === 'messen')) add('blatt', () => WandBlatt.close(true));
      if (level === 'page') {
        if (WandRoomPage.on && WandBlatt.today()) for (let i = under(); i > 0; i--) add('unterseite', back);
        for (let i = WandBlatt.deep(); i > 0; i--) add('seite', back);
      }
      }
    }
    if (byId('home-level')) add('waage', () => WandLevel.close());
    if (byId('wand-quicklook-overlay')?.style.display === 'flex') add('blick', () => WandImagePool.closeQuickLook());
    for (const ov of WandDialogs.openOverlays()) add(ov.id, () => WandDialogs.close(ov));      // "Finden" and "Alles" are among them
    for (const d of document.querySelectorAll('dialog[open]')) add('dialog', () => d.close());
    const ask = byId('wand-ask');
    if (ask) add('frage', () => ask._answer('cancel'));
    return all;
  };
  Z.depth = () => Z.levels().length;

  // ---- The history follows ----------------------------------------
  const WAIT_MS = 2000;                        // no answer to a step of ours after that: there was nothing to go back to
  const here = () => (history.state && history.state.nk) || 0;
  let ours = null, timer = 0, soon = 0;        // ours: the number our own step back leads to, while it is on its way

  Z.sync = function () {
    clearTimeout(soon); soon = 0;
    if (ours !== null) return;                 // what is opened meanwhile gets its entries when it has arrived
    const to = Z.depth(), at = here();
    if (to > at) {
      try { for (let n = at + 1; n <= to; n++) history.pushState({ nk: n }, ''); } catch { /* a page that may not: the app has its other ways out */ }
    } else if (to < at) {
      ours = to;
      timer = setTimeout(() => {
        ours = null;
        const n = Z.depth();
        if (here() > n) try { history.replaceState(n ? { nk: n } : null, ''); } catch { /* nothing to put right */ }
      }, WAIT_MS);
      history.go(to - at);
    }
  };
  const later = () => { if (!soon) soon = setTimeout(Z.sync, 0); };      // one press may close one thing and open the next

  /** The browser went back (maybe over several entries): the app closes until it is as deep as the entry one is on now. */
  function follow(e) {
    const at = here();
    WandFeel.still = !!e.hasUAVisualTransition;                                // an iPhone glides by itself when one swipes from the edge
    try {
      for (let l = Z.levels(); l.length > at;) {
        const n = l.length;
        l[n - 1][1]();
        l = Z.levels();
        if (l.length >= n) break;                                             // it asks something first: that stands there now
      }
    } finally { WandFeel.still = false; }
  }

  function start() {
    addEventListener('popstate', e => {
      const own = ours !== null && here() === ours;
      if (ours !== null) { ours = null; clearTimeout(timer); }
      if (!own) follow(e);                     // forward to a level that is over: nothing to close, and sync goes back again
      Z.sync();
    });
    for (const t of ['click', 'pointerup', 'keyup']) addEventListener(t, later, true);
    for (const t of ['blatt', 'close']) document.addEventListener(t, later, true);
    addEventListener('pageshow', later);
    // What opens or closes without a press: a question, the drill, a window.
    const seen = new MutationObserver(later);
    seen.observe(document.body, { childList: true, attributes: true });
    for (const id of Object.keys(WandDialogs.REGISTRY)) if (byId(id)) seen.observe(byId(id), { attributes: true, attributeFilter: ['style', 'class'] });
    later();                                                                  // loaded anew in the middle of something: its entries go
  }
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
})();
