window.WandBlatt = window.WandBlatt || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const B = WandBlatt, F = WandFind, thingOf = r => r.key.split(/[/:]/)[0], placeOf = r => r.key.slice(0, r.key.indexOf(':'));
B.route = () => {
if (WandHangMode.on()) return 'haengen';
if (WandRoomPage.on) return WandRoomPage.picked() ? 'einbau' : 'messen';
if (state.selectedFrameIds.size > 1) return 'mehrere';
if (getEditMode() === 'zones' && state.ui.selectedZoneId) return 'moebel';
if (state.selectedFrameId || state.selectedFrameIds.size) return 'bild';
return { menu: 'ort', ideas: 'ort' }[WandHome._sheet] || (WandHome._sheet && !WandHome._atRest ? 'plus' : 'wand');
};
B.asks = false;
const asked = f => { B.asks = true; try { return f(); } finally { B.asks = false; } };
const ADDS = new Set(['moebel/groesse:Masse von IKEA']);                    // puts another one on the wall: "Finden" leads there
B.rows = thing => asked(() => F.rows().filter(r => thingOf(r) === thing && !ADDS.has(r.key) && F.can(r)));
const page = document.createElement('div');
page.id = 'alles-overlay'; page.className = 'bl-all'; page.style.display = 'none';
page.innerHTML = '<section class="bl-page"><div class="bl-head"><h2></h2><button type="button" id="btn-alles-close" class="home-link">Fertig</button></div><div class="bl-rows hf-hits"></div></section>';
document.body.append(page);
const list = page.querySelector('.bl-rows');
const now = r => asked(() => { try { return (r.value && r.value()) || ''; } catch { return ''; } });
const row = r => `<button type="button" class="hf-row" data-alles="${escHtml(r.key)}"><span>${escHtml(r.name)}</span><small>${escHtml(String(now(r)))}</small>${F.locked(r) ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 16)}</i>` : ''}</button>`;
B.all = (thing = B.route()) => {
const rows = B.rows(thing);
if (!rows.length) return false;
page.querySelector('h2').textContent = F.PLACES[thing][0];
let html = '', at = null;
for (const r of rows) {
const p = placeOf(r);
if (p !== at) { at = p; if (F.PLACES[p][1]) html += `<h3>${escHtml(F.PLACES[p][1])}</h3>`; }
html += row(r);
}
list.innerHTML = html;
page.style.display = 'block';
list.scrollTop = 0;
return true;
};
B.close = () => { page.style.display = 'none'; };
page.addEventListener('click', e => {
const b = e.target.closest('[data-alles]');
if (b) { B.close(); F.go(b.dataset.alles); } else if (e.target === page || e.target.closest('#btn-alles-close')) B.close();
});
const button = (thing, before) => {
const b = document.createElement('button');
b.type = 'button'; b.className = 'home-link bl-more'; b.dataset.blatt = thing; b.textContent = 'Alles'; b.setAttribute('aria-haspopup', 'dialog');
before?.before(b);
b.addEventListener('click', e => { e.stopPropagation(); B.all(thing); });
return b;
};
button('bild', document.querySelector('.hc-title .hc-done'));
button('moebel', document.querySelector('.app-body > .panel-right > .home-back'));
button('plus', document.querySelector('.home-sheet-done'));
})();
