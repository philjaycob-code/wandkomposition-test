window.WandWarn = window.WandWarn || {};
WandWarn.OPEN = ['size-assumed', 'hardware-not-measured', 'hardware-estimated', 'hardware-edge-only', 'hardware-standing', 'hardware-invalid', 'no-frames', 'room-skipped', 'no-drill-said'];
WandWarn._list = null;            // the points of the open wall; null: not checked (the plan's scripts are on their way, or could not be loaded)
WandWarn._loading = false;
WandWarn._cm = (a, b) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0 ? Math.min(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)) : 0;
WandWarn.mark = function (s, i) {
const ids = [...(i.ids || (i.frameId ? [i.frameId] : []))].sort(), of = id => s.frames.find(f => f.id === id) || WandZones.list(s).find(z => z.id === id), q = ids.map(of).filter(Boolean);
const text = i.message.replace(/"?(Nummer|Bild) \d+"?/g, ''), key = [i.type, s.activeVariantId || '', ids.join(','), i.type === 'frames-overlap' ? '' : (i.at || '').match(/[^;:,]+(?=:)/g)?.join(',') || (text.match(/„[^“]*“/g) || []).join(','), text.replace(/[\d.,½¼¾⅛⅜⅝⅞/]+/g, '')].join('|').slice(0, 600);
if (i.type === 'frames-overlap') return { key, now: +Math.max(0, ...q.flatMap((a, n) => q.slice(n + 1).map(b => WandWarn._cm(a, b)))).toFixed(2) };
return { key, now: (i.at || `${text}@${q.map(b => [b.x, b.y, b.width, b.height].map(v => (+v).toFixed(1))).join(';')}`).slice(0, 2000) };
};
WandWarn.accepted = function (s, i) {
const all = s && s.wall && s.wall.accepted;
if (!all) return false;
const { key, now } = WandWarn.mark(s, i), was = Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null;
return was !== null && (typeof now === 'number' ? typeof was === 'number' && now <= was + 0.5 : was === now);
};
WandWarn.open_ = () => (WandWarn._list || []).filter(p => !p.ok);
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
WandWarn._note = '';
for (const i of WandExport.wallCheck(state).issues) {
if (i.type === 'no-drill-said') WandWarn._note = i.message;      // settled while hanging: no point, but said before somebody drills
if (WandWarn.OPEN.includes(i.type)) continue;
const ids = i.ids || (i.frameId ? [i.frameId] : []), was = at.get(i.message);
const ok = WandWarn.accepted(state, i), mark = WandWarn.mark(state, i);
if (was) { was.ids = [...new Set([...was.ids, ...ids])]; was.stop = was.stop || i.severity === 'critical'; was.ok = was.ok && ok; was.marks.push(mark); continue; }
const p = { text: i.message.replace(/"(Bild \d+)"/g, '$1'), ids, stop: i.severity === 'critical', ok, hole: i.type === 'drill-point-in-no-drill-zone', marks: [mark] };
at.set(i.message, p); list.push(p);
}
const gap = window.WandForm ? WandGeo.gap(WandForm.read()) : 0;
if (gap > 0) { const was = (state.wall.accepted || {})['room-open']; list.push({ text: `Der Raum ist ${WandUnits.screenLength(gap)} offen.`, ids: [], stop: false, ok: typeof was === 'number' && gap <= was + 0.5, hole: false, room: true, marks: [{ key: 'room-open', now: +gap.toFixed(2) }] }); }
return list.sort((a, b) => b.stop - a.stop);
};
WandWarn.check = function () {
if (!WandWarn.on()) return;
const was = JSON.stringify(WandWarn._list);
WandWarn._list = state.frames.length ? WandWarn.read() : [];
WandWarn._done = !!WandWarn._list && !WandWarn.open_().length && WandReady.status().ready === true;
if (JSON.stringify(WandWarn._list) !== was) { render(); if (WandWarn._page()) WandWarn._fill(); }
if (window.WandWays && WandWays.follow) WandWays.follow();       // "Drucken" is open: it says what is so now
if (window.WandBoden && WandBoden.place) WandBoden.place();      // the pictures on the floor leave the button its room
WandWarn.place();
};
WandWarn._marked = function () {
if (!WandWarn.on() || !WandWarn._list || WandWarn._away() || (state.drag && state.drag.active) || (state.selectedFrameIds && state.selectedFrameIds.size > 1)
|| (window.WandSelect && WandSelect.on) || (window.WandList && WandList.on())) return [];
const ids = new Set(WandWarn.open_().flatMap(p => p.ids));
return state.frames.filter(f => ids.has(f.id));
};
WandWarn.glow = () => (state.selectedFrameIds.size || state.ui.selectedZoneId ? '' : WandGlow.around('warn', WandWarn._marked().map(f => ({ ...WandGlow.shapeOf(f), id: f.id })), 'warn'));
WandWarn.signs = function (order) {
const marked = new Set(WandWarn._marked()), nos = WandWarn._numbers(order);
if (!marked.size) return nos;
const shapes = order.map(f => WandGlow.shapeOf(f)), num = v => +v.toFixed(2);
return order.map((f, i) => {
const t = marked.has(f) && WandGlow.tick(shapes[i], shapes.slice(i + 1), true);
return t ? `<g class="warn-sign" data-warn-for="${escHtml(f.id)}" pointer-events="none" transform="translate(${num(t.cx)} ${num(t.cy)}) scale(${num(t.k)})"><circle r="7.5"/><path d="M0-3.6V.8M0 3.6v.1"/></g>` : '';
}).join('') + nos;
};
WandWarn._numbers = function (order) {
if (!window.WandBlatt || !WandBlatt.route || WandBlatt.route() !== 'haengen' || WandWarn._away()) return '';
const no = WandMounting.numbers(), num = v => +v.toFixed(2);
return order.map(f => {
const q = WandGlow.shapeOf(f), k = Math.min(0.9, Math.min(q.w, q.h) * 0.28 / 12);
return `<g class="hang-no" pointer-events="none" transform="translate(${num(q.x + q.w / 2)} ${num(q.y + 14 * k)}) scale(${k.toFixed(4)})"><circle r="12"/><text text-anchor="middle" dominant-baseline="central">${no.get(f.id)}</text></g>`;
}).join('');
};
WandWarn.place = function () {
const b = document.getElementById('home-warn');
if (!b) return;
const n = WandWarn.open_().length, done = !n && WandWarn._done, show = (n > 0 || done) && !WandWarn._away() && !(window.WandBlatt && WandBlatt.route && WandBlatt.route() === 'haengen') && !(state.drag && state.drag.active) && !document.body.hasAttribute('data-look') && !(window.WandSelect && WandSelect.on) && !state.selectedFrameIds.size && !state.ui.selectedZoneId;      // something is chosen: its own sheet says what is wrong with it
b.hidden = !show;
if (!show) return;
if (b._n !== n) {
b._n = n; b.toggleAttribute('data-done', done);
b.querySelector('span').textContent = done ? 'Plan abschliessen' : n;
if (done) b.removeAttribute('aria-label'); else b.setAttribute('aria-label', n === 1 ? 'Einen Punkt vor dem Bohren ansehen' : `${n} Punkte vor dem Bohren ansehen`);
}
let bottom = innerHeight, right = innerWidth;
for (const e of document.querySelectorAll('.app-body > .panel-right, #home-sheet, #blatt, #room-page, #home-ask, #home-list, #home-ready, #home-dock, #view-float, #blatt-boden, #blatt-stapel')) {
if (!e.checkVisibility() || 'leaving' in e.dataset) continue;
const q = _wfPlace(e);                                                      // where it stands in the end: read on its way, the button lay over the open sheet and took its taps
if (!q.width || !q.height) continue;
if (/^blatt-/.test(e.id) && WandFull.sideways()) right = Math.min(right, q.left);      // the floor stands beside the wall there
else if (e.id === 'view-float') { if (q.right > innerWidth / 2 && q.top > innerHeight / 2) bottom = Math.min(bottom, q.top); }
else if (q.width > innerWidth * 0.6 || q.height < innerHeight * 0.6 && q.left < innerWidth / 2) bottom = Math.min(bottom, q.top); else right = Math.min(right, q.left);
}
const air = 12, w = b.offsetWidth;
let x = Math.round(right - air - w), y = Math.round(bottom - air - 44);
const col = window.WandBoden && WandBoden.column && !WandFull.wide() ? WandBoden.column() : null, pile = col != null && document.getElementById('blatt-stapel');
if (pile) {
const up = Math.min(pile.checkVisibility() ? pile.getBoundingClientRect().top : innerHeight - WandBoden.ROW, ...[document.getElementById('home-ask')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect().top)) - 8 - 44;
if (up >= document.querySelector('.app-header').getBoundingClientRect().bottom + 8) { x = Math.round(document.getElementById('blatt-boden').getBoundingClientRect().right - 14 - w); y = Math.round(up); }
}
b.style.left = `${x}px`; b.style.top = `${y}px`;
};
WandWarn._page = () => document.getElementById('warn-page');
WandWarn._fill = function () {
const page = WandWarn._page(), list = WandWarn._list || [], open = WandWarn.open_(), n = (page._then ? open.filter(p => !p.stop) : open).length, find = p => p.ids.find(id => getFrame(id) || WandZones.list(state).some(z => z.id === id));
const row = p => {
const at = list.indexOf(p), go = find(p), text = `<span>${escHtml(p.text)}</span>`;
if (page._sure === p.text) return `<li class="warn-sure"><p><b>Trotzdem hier bohren?</b> Hinter Schaltern und Steckdosen liegen Stromkabel. Sitzt das Ding im Plan am falschen Ort, verschieb es besser unter „Messen“.</p><div><button type="button" class="btn btn-secondary" data-warn-no>Abbrechen</button><button type="button" class="btn btn-danger" data-warn-ok="${at}">Trotzdem bohren</button></div></li>`;
const act = p.ok ? `<button type="button" class="home-link" data-warn-back="${at}">Rückgängig</button>` : p.hole ? `<button type="button" class="home-link" data-warn-ask="${at}">So lassen</button>` : p.stop ? '' : `<button type="button" class="home-link" data-warn-ok="${at}">So lassen</button>`;
return `<li>${p.room ? `<button type="button" class="warn-row" data-warn-room>${text}</button>` : go ? `<button type="button" class="warn-row" data-warn-go="${escHtml(go)}">${text}</button>` : `<p class="warn-row">${text}</p>`}${act}</li>`;
};
const part = (title, some) => (some.length ? `<h3>${title}</h3><ul>${some.map(row).join('')}</ul>` : ''), box = page.querySelector('.warn-list'), top = box.scrollTop;
const st = n ? {} : WandReady.status(), ready = st.ready === true, stay = page._then && open.length, lead = stay && !n ? 'Offenes zeigt dir „Hängen“ nochmals.' : n === 1 ? 'Noch 1 Punkt offen' : n ? `Noch ${n} Punkte offen` : ready ? `Alles gemessen: ${st.holes === 1 ? '1 Loch' : `${st.holes} Löcher`}.` : page._then ? 'Alles geklärt' : 'Alles geklärt. Jetzt fehlen noch Masse.';
const hang = WandPlan.canHang() ? '<button type="button" class="btn btn-secondary" data-warn-print>Plan drucken</button><button type="button" class="btn btn-primary" data-warn-hang>Jetzt aufhängen</button>' : '<button type="button" class="btn btn-primary" data-warn-print>Plan drucken</button>';
const none = page._tile && !open.length, todo = none ? WandWarn._unmeasured() : null;
box.innerHTML = `${none ? `<p class="warn-lead" role="status">${todo ? 'Kein Punkt ist offen, nur gemessen ist noch nicht alles.' : 'Nichts ist offen.'}</p>${todo ? '<button type="button" class="hf-row" data-warn-measure><span>Jetzt messen</span></button>' : ''}` : ''}${part('So geht der Plan noch nicht', open.filter(p => p.stop)) + part('Ist das so gewollt?', open.filter(p => !p.stop)) + part('So gelassen', list.filter(p => p.ok))}
    ${WandWarn._note ? `<p class="warn-note is-stop"><b>${escHtml(WandWarn._note)}</b></p>` : ''}<p class="warn-note">Geprüft ist nur, was du eingetragen hast. Vor dem Bohren hilft ein Ortungsgerät.</p>`;
page.querySelector('footer').innerHTML = `${none ? '' : `<p role="status">${lead}</p>`}${n ? '' : page._then ? '<button type="button" class="btn btn-primary" data-warn-then>Weiter</button>' : ready ? hang : ''}`;
page.toggleAttribute('data-open', !page.querySelector('footer button'));      // nothing to press yet: the points say it themselves
box.scrollTop = top;
};
WandWarn._unmeasured = function () {
const todo = state.frames.filter(f => !WandExport.hangs(f, state)), rail = !!window.WandRail && WandRail.isRail(state);
if (!todo.length || rail) return null;
return todo.some(f => WandHang.assumed(f) || !['measured', 'standing'].includes(WandHardware.frameStatus(f))) ? 'pictures' : WandReady.widthSure(state) ? null : 'width';
};
WandWarn.accept = function (p, yes) {
const all = { ...state.wall.accepted }, own = `|${state.activeVariantId || ''}|`, now = new Set((WandWarn._list || []).flatMap(q => q.marks.map(m => m.key)));
for (const k of Object.keys(all)) if (!now.has(k) && k.slice(k.indexOf('|')).startsWith(own)) delete all[k];      // what is no longer there in this idea is forgotten
for (const m of p.marks) if (yes) all[m.key] = m.now; else delete all[m.key];
if (Object.keys(all).length) state.wall.accepted = all; else delete state.wall.accepted;
saveToHistory();
refreshUI();
};
WandWarn.open = function (then, back = null, tile = false) {
if (!WandWarn._list) return false;
const page = document.createElement('section'), title = tile ? 'Zu klären' : !WandWarn.open_().length ? 'Plan abschliessen' : then ? 'Vor dem Bohren klären' : 'Zu klären';
page.id = 'warn-page'; page.setAttribute('aria-labelledby', 'blatt-title'); page._then = typeof then === 'function' ? then : null; page._tile = tile;
page.innerHTML = '<div class="warn-list"></div><footer></footer>';
let on = false;
const gone = () => { page.remove(); if (page._then) page._then(on); page.dispatchEvent(new Event('close')); };
if (!WandBlatt.page('haengen', title, page, { back, gone })) return false;
WandWarn._fill();
const leave = next => { WandBlatt.rest(); next(); };
page.addEventListener('click', e => {
const b = e.target.closest('button'), d = b ? b.dataset : {}, list = WandWarn._list || [];
if ('warnRoom' in d) { leave(() => WandBlatt.PAGES['messen/waende']()); return; }
if (d.warnGo) { leave(() => WandWarn.go(d.warnGo)); return; }
if ('warnThen' in d) { on = true; if (back) back(); else WandBlatt.rest(); return; }
if ('warnMeasure' in d) { const what = WandWarn._unmeasured(); leave(() => (what === 'width' ? WandWays.width() : WandWays.measure())); return; }
if ('warnHang' in d) { leave(() => WandHangMode.enter(null)); return; }
if ('warnPrint' in d) { WandExport.openExportModal(); return; }
if (d.warnAsk) { page._sure = list[d.warnAsk].text; WandWarn._fill(); page.querySelector('[data-warn-no]').focus({ preventScroll: true }); page.querySelector('.warn-sure').scrollIntoView({ block: 'nearest' }); return; }
if ('warnNo' in d || d.warnOk || d.warnBack) {
page._sure = null;
if (d.warnOk || d.warnBack) WandWarn.accept(list[d.warnOk || d.warnBack], !!d.warnOk);
WandWarn._fill();
(page.querySelector('footer .btn-primary') || page.querySelector('.warn-list button') || document.getElementById('blatt-title')).focus({ preventScroll: true });
}
});
return true;
};
WandWarn.tile = function () {
const go = () => { WandWarn.check(); WandWarn.open(null, null, true); };
if (WandExport.ready) go(); else WandExport.load().then(() => { if (WandBlatt.route() === 'haengen' && (WandBlatt.handy() ? WandBlatt.level() !== 'page' : WandBlatt.level() === 'tiles')) go(); }, () => showRuleToast(WandExport.LATER_FAILED));
};
WandWarn.gate = function (back) {
if (!WandWarn.on() || (window.WandRoomPage && WandRoomPage.on)) return true;
WandWarn.check();
const go = ok => { if (ok) WandMounting.fixNumbers(); return ok; };                   // the plan is closed: its numbers stand
if (!WandWarn._list || !WandWarn.open_().some(p => !p.stop)) return go(true);
return new Promise(done => { if (!WandWarn.open(ok => done(go(ok)), back)) done(false); });      // it could not be asked: then nobody goes on
};
WandWarn.go = function (id) {
const f = getFrame(id);
if (!f) { selectZone(id); return; }
setEditMode('frames'); selectFrame(id);
if (WandCard.toSlope()) return;                                        // above the slope: one press there puts it right
const at = document.getElementById('hc-left');
if (at) { WandCard.reveal(at); WandBlatt.toPage(); }
bringIntoView([f]);
};
(function initWarn() {
if (!WandWarn.on()) return;
const b = document.createElement('button');
b.type = 'button'; b.id = 'home-warn'; b.hidden = true; b.setAttribute('aria-haspopup', 'dialog');
b.innerHTML = `${WandIcons.svg('warning', 20)}<span></span>`;
b.addEventListener('click', () => WandWarn.open());
document.body.append(b);
addEventListener('resize', () => requestAnimationFrame(WandWarn.place));
let numbered = false;                                                       // the numbers come and go with "Hängen"
document.addEventListener('blatt', () => { const now = WandBlatt.route() === 'haengen' && !WandHangMode.on(); if (now !== numbered) { numbered = now; requestAnimationFrame(() => render()); } });
WandWarn.check();
})();
