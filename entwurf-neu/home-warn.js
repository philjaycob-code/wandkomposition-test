window.WandWarn = window.WandWarn || {};
WandWarn.OPEN = ['size-assumed', 'hardware-not-measured', 'hardware-estimated', 'hardware-edge-only', 'hardware-standing', 'hardware-invalid', 'no-frames', 'room-skipped', 'no-drill-said'];
WandWarn._list = null;            // the points of the open wall; null: not checked (the plan's scripts are on their way, or could not be loaded)
WandWarn._loading = false;
WandWarn.on = () => !!window.WandHome && WandHome.on();
WandWarn._away = () => !!(window.Wand3D && Wand3D.active) || !!(window.WandRoomPage && WandRoomPage.on) || !!(window.WandHangMode && WandHangMode.on());
WandWarn.read = function () {
if (!window.WandExport) return null;
if (!WandExport.ready) {
if (!WandWarn._loading) {
WandWarn._loading = true;
const go = () => WandExport.load().then(() => WandWarn.check(), () => { /* no connection: opening the plan says so */ });
if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
return null;
}
const list = [], at = new Map();
for (const i of WandExport.wallCheck(state).issues) {
if (WandWarn.OPEN.includes(i.type)) continue;
const ids = i.ids || (i.frameId ? [i.frameId] : []), was = at.get(i.message);
if (was) { was.ids = [...new Set([...was.ids, ...ids])]; was.stop = was.stop || i.severity === 'critical'; continue; }
const p = { text: i.message.replace(/"(Nummer \d+)"/g, '$1'), ids, stop: i.severity === 'critical' };
at.set(i.message, p); list.push(p);
}
return list.sort((a, b) => b.stop - a.stop);
};
WandWarn.check = function () {
if (!WandWarn.on()) return;
const was = JSON.stringify(WandWarn._list);
WandWarn._list = state.frames.length ? WandWarn.read() : [];
if (JSON.stringify(WandWarn._list) !== was) { render(); if (WandWarn._page()) WandWarn._fill(); }
WandWarn.place();
};
WandWarn._marked = function () {
if (!WandWarn.on() || !WandWarn._list || WandWarn._away() || (state.drag && state.drag.active) || (state.selectedFrameIds && state.selectedFrameIds.size > 1)
|| (window.WandSelect && WandSelect.on) || (window.WandList && WandList.on())) return [];
const ids = new Set(WandWarn._list.flatMap(p => p.ids));
return state.frames.filter(f => ids.has(f.id));
};
WandWarn.glow = () => (state.selectedFrameIds.size || state.ui.selectedZoneId ? '' : WandGlow.around('warn', WandWarn._marked().map(f => ({ ...WandGlow.shapeOf(f), id: f.id })), 'warn'));
WandWarn.signs = function (order) {
const marked = new Set(WandWarn._marked());
if (!marked.size) return '';
const shapes = order.map(f => WandGlow.shapeOf(f)), num = v => +v.toFixed(2);
return order.map((f, i) => {
const t = marked.has(f) && WandGlow.tick(shapes[i], shapes.slice(i + 1), true);
return t ? `<g class="warn-sign" data-warn-for="${escHtml(f.id)}" pointer-events="none" transform="translate(${num(t.cx)} ${num(t.cy)}) scale(${num(t.k)})"><circle r="7.5"/><path d="M0-3.6V.8M0 3.6v.1"/></g>` : '';
}).join('');
};
WandWarn.place = function () {
const b = document.getElementById('home-warn');
if (!b) return;
const n = (WandWarn._list || []).length, show = n > 0 && !WandWarn._away() && !(state.drag && state.drag.active) && !document.body.hasAttribute('data-look') && !(window.WandSelect && WandSelect.on);
b.hidden = !show;
if (!show) return;
if (b._n !== n) { b._n = n; b.querySelector('span').textContent = n; b.setAttribute('aria-label', n === 1 ? 'Einen Punkt vor dem Bohren ansehen' : `${n} Punkte vor dem Bohren ansehen`); }
let bottom = innerHeight, right = innerWidth;
for (const e of document.querySelectorAll('.app-body > .panel-right, #home-sheet, #home-ask, #home-list, #home-ready, #home-dock, #view-float')) {
if (!e.checkVisibility() || 'leaving' in e.dataset) continue;
const q = e.getBoundingClientRect();
if (!q.width || !q.height) continue;
if (e.id === 'view-float') { if (q.right > innerWidth / 2 && q.top > innerHeight / 2) bottom = Math.min(bottom, q.top); }
else if (q.width > innerWidth * 0.6 || q.height < innerHeight * 0.6 && q.left < innerWidth / 2) bottom = Math.min(bottom, q.top); else right = Math.min(right, q.left);
}
const air = 12, w = b.offsetWidth, x = Math.round(right - air - w), t = window.WandFull && WandFull.task(true);
let y = Math.round(bottom - air - 44);
if (t && t.right + 6 > x && t.top < y + 44 && t.bottom > y) y = Math.round(t.top - 8 - 44);
b.style.left = `${x}px`; b.style.top = `${y}px`;
};
WandWarn._page = () => document.getElementById('warn-page');
WandWarn._mini = function () {
const w = state.wall, on = new Set(WandWarn._list.flatMap(p => p.ids)), z = WandZones.list(state), box = (q, c) => `<rect class="${c}" x="${+q.x}" y="${+q.y}" width="${+q.width}" height="${+q.height}"/>`;
const nos = WandList.order().map((f, i) => (on.has(f.id) ? `<text x="${f.x + f.width / 2}" y="${f.y + f.height / 2}" font-size="${+w.height * 0.085}" text-anchor="middle" dominant-baseline="central">${i + 1}</text>` : '')).join('');
return `<svg viewBox="0 0 ${+w.width} ${+w.height}" role="img" aria-label="Deine Wand, die betroffenen Bilder sind orange">${box({ x: 0, y: 0, width: w.width, height: w.height }, 'wm-wall')}${z.map(q => box(q, `wm-thing${on.has(q.id) ? ' is-on' : ''}`)).join('')}${state.frames.map(f => box(f, `wm-pic${on.has(f.id) ? ' is-on' : ''}`)).join('')}${nos}</svg>`;
};
WandWarn._fill = function () {
const page = WandWarn._page(), list = WandWarn._list || [], row = p => {
const go = p.ids.find(id => getFrame(id) || WandZones.list(state).some(z => z.id === id));
return go ? `<li><button type="button" class="warn-row" data-warn-go="${escHtml(go)}"><span>${escHtml(p.text)}</span>${WandIcons.svg('down', 14)}</button></li>` : `<li><p class="warn-row"><span>${escHtml(p.text)}</span></p></li>`;
};
const part = (title, some) => (some.length ? `<h3>${title}</h3><ul>${some.map(row).join('')}</ul>` : '');
page.querySelector('.warn-body').innerHTML = `${WandWarn._mini()}<div class="warn-list">${list.length ? part('So geht der Plan noch nicht', list.filter(p => p.stop)) + part('Ist das so gewollt?', list.filter(p => !p.stop)) : '<p class="warn-none">Hier ist nichts mehr offen.</p>'}
    <p class="warn-note">Geprüft ist nur, was du eingetragen hast. Vor dem Bohren hilft ein Ortungsgerät.</p></div>`;
};
WandWarn.open = function () {
if (WandWarn._page() || !WandWarn._list) return;
const page = document.createElement('dialog');
page.id = 'warn-page'; page.setAttribute('aria-labelledby', 'warn-title');
page.innerHTML = `<header><h2 id="warn-title" tabindex="-1">Vor dem Bohren klären</h2><button type="button" class="btn btn-secondary" data-warn-close>Schliessen</button></header><div class="warn-body"></div>`;
document.body.append(page);
WandWarn._fill();
page.addEventListener('close', () => { page.remove(); if (!page._went) document.getElementById('home-warn')?.focus({ preventScroll: true }); });
page.addEventListener('click', e => {
const go = e.target.closest('[data-warn-go]');
if (go) { page._went = true; page.close(); WandWarn.go(go.dataset.warnGo); } else if (e.target === page || e.target.closest('[data-warn-close]')) page.close();
});
page.addEventListener('keydown', e => e.stopPropagation());      // nothing pressed in here is a shortcut of the app; Escape closes the dialog by itself
page.showModal();
page.querySelector('#warn-title').focus({ preventScroll: true });
};
WandWarn.go = function (id) {
const f = getFrame(id);
if (!f) { selectZone(id); return; }
setEditMode('frames'); selectFrame(id);
if (WandCard.toSlope()) return;                                        // above the slope: one press there puts it right
const at = document.getElementById('hc-left');
if (at) { WandCard.reveal(at); document.getElementById('hc-tab-lage')?.focus({ preventScroll: true }); }
bringIntoView([f]);
};
(function initWarn() {
if (!WandWarn.on()) return;
const b = document.createElement('button');
b.type = 'button'; b.id = 'home-warn'; b.hidden = true; b.setAttribute('aria-haspopup', 'dialog');
b.innerHTML = `${WandIcons.svg('warning', 20)}<span></span>`;
b.addEventListener('click', WandWarn.open);
document.body.append(b);
addEventListener('resize', () => requestAnimationFrame(WandWarn.place));
WandWarn.check();
})();
