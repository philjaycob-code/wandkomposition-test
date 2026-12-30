window.WandZurueck = window.WandZurueck || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const Z = WandZurueck, byId = id => document.getElementById(id);
function under() {
if (WandRoomPage.column() && !WandBlatt.pc()) return 0;
if (WandRoomPage.tab === 'masse' && WandRoomPage.page) return WandRoomPage.page === 'hilfe' ? 2 : 1;
return WandRoomPage.deepAbove();           // from above: figure, wall or corner, room (room-sheet.js), and the pages of before
}
Z.levels = () => {
const all = [], add = (name, out) => all.push([name, out]), back = () => WandBlatt.back(true), hang = WandHangMode.on();
if (hang) add('haengen', () => WandHangMode.close());
else if (WandFirst.on) { add('anfang', () => WandFirst.close()); if (WandFirst.over()) add('pass', () => WandBlatt.back()); }                    // the first sheet and the room it stands in are one thing: out, to the wall
else {
if (WandRoomPage.on) add('messen', () => WandRoomPage.leave(true));
if (WandSelect.on) add('auswaehlen', () => WandSelect.stop());
if (WandHome._settings && WandHome.view() === 'settings') add('teil', () => WandHome.act('start'));      // own frames, or what is counted
if (window.WandList && WandList.on()) add('liste', () => WandHome.act('figures'));
const level = WandBlatt.level();
if (WandBlatt.handy()) {
if (!WandSelect.on && (WandBlatt.rooted() === 'haengen' || WandBlatt.chosen() || WandRoomPage.guest() || (WandRoomPage.on && WandRoomPage.picked()))) add('ding', () => WandBlatt.close(true));
if (WandBlatt.below()) for (let i = under(); i >= 0; i--) add('oben', () => WandBlatt.close(true));                // the room from above, under the page of the place
if (level) add('blatt', () => WandBlatt.close(true));
if (level === 'page') for (let i = WandBlatt.deep() + (WandRoomPage.on && WandBlatt.today() ? under() : WandBlatt.covers() ? under() + 1 : 0); i > 0; i--) add('seite', back);
} else {
if (WandBlatt.below()) for (let i = under() + 1; i >= 0; i--) add('oben', () => WandBlatt.close(true));      // on a computer the room from above has its tiles before it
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
if (!own) { WandWandel.arrive(); follow(e); }      // forward to a level that is over: nothing to close, and sync goes back again
Z.sync();
});
for (const t of ['click', 'pointerup', 'keyup']) addEventListener(t, later, true);
for (const t of ['blatt', 'close']) document.addEventListener(t, later, true);
addEventListener('pageshow', later);
const seen = new MutationObserver(later);
seen.observe(document.body, { childList: true, attributes: true });
for (const id of Object.keys(WandDialogs.REGISTRY)) if (byId(id)) seen.observe(byId(id), { attributes: true, attributeFilter: ['style', 'class'] });
later();                                                                  // loaded anew in the middle of something: its entries go
}
if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
})();
