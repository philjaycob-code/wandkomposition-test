window.WandWarn = window.WandWarn || {};
WandWarn.OPEN = ['size-assumed', 'hardware-not-measured', 'hardware-estimated', 'hardware-edge-only', 'hardware-standing', 'hardware-invalid', 'no-frames', 'room-skipped', 'no-drill-said'];
WandWarn._list = null;            // the points of the open wall; null: not checked (the plan's scripts are on their way, or could not be loaded)
WandWarn._loading = false;
WandWarn._cm = (a, b) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0 ? Math.min(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)) : 0;
WandWarn.mark = function (s, i) {
if (i.sort === undefined) return WandWarn._told(s, i);
const { ids, q, boxes } = WandWarn._who(s, i), key = [i.type, s.activeVariantId || '', ids.join(','), i.about || '', `~${i.sort}`].join('|').slice(0, 600);
return { key, now: i.type === 'frames-overlap' ? WandWarn._deep(q) : `${i.at || `@${boxes}`}${i.place ? `§${i.place}` : ''}`.slice(0, 2000) };
};
WandWarn._who = function (s, i) {
const ids = [...(i.ids || (i.frameId ? [i.frameId] : []))].sort(), q = ids.map(id => s.frames.find(f => f.id === id) || WandZones.list(s).find(z => z.id === id)).filter(Boolean);
return { ids, q, boxes: q.map(b => [b.x, b.y, b.width, b.height].map(v => (+v).toFixed(1))).join(';') };
};
WandWarn._deep = q => +Math.max(0, ...q.flatMap((a, n) => q.slice(n + 1).map(b => WandWarn._cm(a, b)))).toFixed(2);
WandWarn._told = function (s, i) {
const { ids, boxes } = WandWarn._who(s, i), text = i.message.replace(/"?(Nummer|Bild) \d+"?/g, '');
const key = [i.type, s.activeVariantId || '', ids.join(','), (i.at || '').match(/[^;:,]+(?=:)/g)?.join(',') || (text.match(/„[^“]*“/g) || []).join(','), text.replace(/[\d.,½¼¾⅛⅜⅝⅞/]+/g, '')].join('|').slice(0, 600);
return { key, now: `${i.at || `${text}@${boxes}`}${i.place ? `§${i.place}` : ''}`.slice(0, 2000) };
};
WandWarn._figures = t => (t.replace(/^"[^"]*"(?=[: ])|„[^“]*“|(Nummer|Bild|Rahmen|Poster|Leinwand|Band) \d+/g, '').match(/\d+(?:[.,]\d+)?|[½¼¾⅛⅜⅝⅞]/g) || []).join(' ').replace(/,/g, '.');      // French and Italian write a comma
WandWarn._SORT = {
'frame-near-furniture': t => (/hinter „/.test(t) ? (/zum Teil hinter „/.test(t) ? 'part' : 'all') : 'near') + (/vielleicht /.test(t) ? '-maybe' : ''),
'frame-hung-over-zone': t => (/zu nah an „/.test(t) ? 'near' : /über dem Rand von „/.test(t) ? 'edge' : 'over') + (/vielleicht /.test(t) ? '-maybe' : ''),
'frame-in-stairs': t => (/hängt schon/.test(t) ? 'hangs' : ''),
'frame-hung-over-slope': t => (/nicht an der Stelle/.test(t) ? 'lost' : ''),
'drill-point-near-wall-edge': t => (/Haken/.test(t) ? 'hook' : 'hole'),
'drill-point-near-cable': t => (/\(([^()]*)\)/.exec(t) || ['', ''])[1],
};
WandWarn._older = function (s, i, all) {
if (i.sort === undefined || /^(corner-|drill-behind)/.test(i.type)) return null;
const { ids, q, boxes } = WandWarn._who(s, i), head = [i.type, s.activeVariantId || '', ids.join(',')].join('|') + '|', of = WandWarn._SORT[i.type] || (() => i.sort);
return Object.entries(all).find(([key, was]) => {
if (!key.startsWith(head) || /\|~[^|]*$/.test(key)) return false;
if (i.type === 'frames-overlap') return typeof was === 'number' && WandWarn._deep(q) <= was + 0.5;
if (typeof was !== 'string' || was.length >= 2000) return false;
if (i.at) return was === i.at && of(key) === i.sort;                         // the exact place of the holes and the things: it says all by itself. In a hole's own words there was no more to tell apart
const cut = was.lastIndexOf('@'), said = was.slice(0, cut), [at, ...rest] = was.slice(cut + 1).split('§'), place = rest.join('§');
if (cut < 0 || at !== boxes || of(said) !== i.sort || (i.things || []).some(z => !said.includes(`„${z.label}“`))) return false;
if (place) return place === i.place;
const n = WandWarn._figures(said);
return n === WandWarn._figures(i.message) && (ids.length > 0 || (!!n && (i.things || []).length < 2));      // answered before the place was kept with it: it stands
}) || null;
};
WandWarn._answer = function (s, i) {
const all = s && s.wall && s.wall.accepted;
if (!all) return null;
const { key, now } = WandWarn.mark(s, i), was = Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null;
if (was === null) return (WandWarn._older(s, i, all) || [null])[0];
return (typeof now === 'number' ? typeof was === 'number' && now <= was + 0.5 : was === now) ? key : null;
};
WandWarn.accepted = (s, i) => WandWarn._answer(s, i) !== null;
WandWarn.open_ = () => (WandWarn._list || []).filter(p => !p.ok);
WandWarn.on = () => !!window.WandHome && WandHome.on();
WandWarn._away = () => !!(window.Wand3D && Wand3D.active) || !!(window.WandRoomPage && WandRoomPage.on) || !!(window.WandHangMode && WandHangMode.on());
WandWarn._sureText = function (things) {
const is = (...kinds) => things.find(z => kinds.includes(z.kind));
if (is('window', 'door', 'niche')) return '';
const own = is('no-drill') || things.find(z => !['outlet', 'switch'].includes(z.kind));
return is('outlet', 'switch') || !own ? 'Hinter Schaltern und Steckdosen liegen Stromkabel.' : own.kind === 'no-drill' ? `Hier hast du „${own.label}“ eingetragen, damit niemand bohrt.` : `Hier ist im Plan „${own.label}“.`;
};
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
const ids = i.ids || i.show || (i.frameId ? [i.frameId] : []), was = at.get(i.message), hole = i.type === 'drill-point-in-no-drill-zone' ? WandWarn._sureText(i.things || []) : '';
const ok = WandWarn.accepted(state, i), mark = { ...WandWarn.mark(state, i), was: WandWarn._answer(state, i) };      // was: the key an answer stands under now, an older one perhaps
if (was) { was.ids = [...new Set([...was.ids, ...ids])]; was.stop = was.stop || i.severity === 'critical'; was.ok = was.ok && ok; was.hole = was.hole && hole; was.marks.push(mark); continue; }
const p = { text: i.message.replace(/"(Bild \d+)"/g, '$1'), ids, stop: i.severity === 'critical', ok, hole, marks: [mark], ...(i.type === 'rail-weight' ? { weight: true } : {}) };
at.set(i.message, p); list.push(p);
}
const site = window.WandLooseForm && WandLooseForm.read(), gap = window.WandForm ? WandGeo.gap(WandForm.read(site ? site.main.walls[0].id : undefined)) : 0;      // of the row, also when a loose wall is the open one
if (gap > 0) { const was = (state.wall.accepted || {})['room-open']; list.push({ text: `Der Raum ist ${WandUnits.screenLength(gap)} offen.`, ids: [], stop: false, ok: typeof was === 'number' && gap <= was + 0.5, hole: '', room: true, marks: [{ key: 'room-open', now: +gap.toFixed(2) }] }); }
if (window.WandFlatForm && WandWalls.rooms(state).length > 1) {
const f = WandFlatForm.read(), here = (WandWalls.active(state) || {}).roomId, of = id => (f.walls[(f.doors.find(d => d.zoneId === id) || {}).wallId] || {}).roomId;
for (const p of WandFlat.mismatch(f)) {
const two = [of(p.a), of(p.b)], other = f.rooms.find(r => r.id === two.find(id => id !== here)); if (!two.includes(here) || !other) continue;
const key = `door-off:${p.a}`, was = (state.wall.accepted || {})[key], off = Math.abs(p.off);
list.push({ text: `Die Türen zu ${other.name} passen nicht zusammen.`, ids: [], stop: false, ok: typeof was === 'number' && off <= was + 0.5, hole: '', flat: p.roomId, marks: [{ key, now: +off.toFixed(2) }] });
}
}
return list.sort((a, b) => b.stop - a.stop);
};
WandWarn.check = function () {
if (!WandWarn.on()) return;
const was = JSON.stringify(WandWarn._list);
WandWarn._list = state.frames.length ? WandWarn.read() : [];
if (JSON.stringify(WandWarn._list) !== was) { render(); if (WandWarn._page()) WandWarn._fill(); }
if (window.WandWays && WandWays.follow) WandWays.follow();       // "Drucken" is open: it says what is so now
if (window.WandBoden && WandBoden.place) WandBoden.place();      // the pictures on the floor leave the button its room
};
WandWarn._marked = function () {
if (!WandWarn.on() || !WandWarn._list) return [];
const ids = new Set(WandWarn.open_().flatMap(p => p.ids));
return state.frames.filter(f => ids.has(f.id));
};
WandWarn.signs = function (order) {
if (WandWarn._hangs() || !WandWarn.on() || WandWarn._away() || (state.drag && state.drag.active) || (window.WandList && WandList.on())) return WandWarn._numbers(order);
const marked = new Set(WandWarn._marked()), shapes = order.map(f => WandGlow.shapeOf(f)), num = v => +v.toFixed(2);
const sign = (cls, id, t, icon) => (t ? `<g class="${cls}" data-${cls}-for="${escHtml(id)}" pointer-events="none"><circle cx="${num(t.cx)}" cy="${num(t.cy)}" r="${num(t.r)}"/>${WandIcons.at(icon, num(t.cx - t.r * 0.66), num(t.cy - t.r * 0.66), num(t.r * 1.32), 'currentColor')}</g>` : '');
return order.map((f, i) => {
const q = shapes[i], over = shapes.slice(i + 1);
return (f.locked ? sign('lock-sign', f.id, WandGlow.corner(q, over, Math.min(18, Math.min(q.w, q.h) * 0.5), 'left'), 'lock') : '')
+ (marked.has(f) ? sign('warn-sign', f.id, WandGlow.corner(q, over, Math.round(Math.max(14, Math.min(22, q.w * 0.34)))), 'warning') : '');
}).join('');
};
WandWarn._hangs = () => !!window.WandBlatt && !!WandBlatt.route && WandBlatt.route() === 'haengen';
WandWarn._numbers = function (order) {
if (!WandWarn._hangs() || WandWarn._away()) return '';
const no = WandMounting.numbers(), num = v => +v.toFixed(2);
return order.map(f => {
const q = WandGlow.shapeOf(f), k = Math.min(1, Math.min(q.w, q.h) * 0.8 / 24);
return `<g class="hang-no" data-hang-no-for="${escHtml(f.id)}" pointer-events="none" transform="translate(${num(q.x + q.w / 2)} ${num(q.y + Math.min(q.h / 2, scale(7)))}) scale(${k.toFixed(4)})"><circle r="12"/><text text-anchor="middle" dominant-baseline="central">${no.get(f.id)}</text></g>`;
}).join('');
};
WandWarn._page = () => document.getElementById('warn-page');
WandWarn._fill = function () {
const page = WandWarn._page(), list = WandWarn._list || [], open = WandWarn.open_(), n = (page._then ? open.filter(p => !p.stop) : open).length, find = p => p.ids.find(id => getFrame(id) || WandZones.list(state).some(z => z.id === id));
const row = p => {
const at = list.indexOf(p), go = find(p), text = `<span>${escHtml(p.text)}</span>`;
if (page._sure === p.text) return `<li class="warn-sure"><p><b>Trotzdem hier bohren?</b> ${escHtml(p.hole)} Sitzt das Ding im Plan am falschen Ort, verschieb es besser unter „Messen“.</p><div><button type="button" class="btn btn-secondary" data-warn-no>Abbrechen</button><button type="button" class="btn btn-danger" data-warn-ok="${at}">Trotzdem bohren</button></div></li>`;
const act = p.ok ? `<button type="button" class="home-link" data-warn-back="${at}">Rückgängig</button>` : p.hole ? `<button type="button" class="home-link" data-warn-ask="${at}">So lassen</button>` : p.stop ? '' : `<button type="button" class="home-link" data-warn-ok="${at}">So lassen</button>`;
return `<li>${p.flat ? `<button type="button" class="warn-row" data-warn-flat="${escHtml(p.flat)}">${text}</button>` : p.room ? `<button type="button" class="warn-row" data-warn-room>${text}</button>` : go ? `<button type="button" class="warn-row" data-warn-go="${escHtml(go)}"${p.weight ? ' data-warn-weight' : ''}>${text}</button>` : `<p class="warn-row">${text}</p>`}${act}</li>`;
};
const part = (title, some) => (some.length ? `<h3>${title}</h3><ul>${some.map(row).join('')}</ul>` : ''), box = page.querySelector('.warn-list'), top = box.scrollTop;
const st = n ? {} : WandReady.status(), ready = st.ready === true, stay = page._then && open.length, lead = stay && !n ? 'Offenes zeigt dir „Hängen“ nochmals.' : n === 1 ? 'Noch 1 Punkt offen' : n ? `Noch ${n} Punkte offen` : ready ? `Nichts ist offen: ${st.cords ? (st.cords === 1 ? '1 Seil' : `${st.cords} Seile`) : st.holes === 1 ? '1 Loch' : `${st.holes} Löcher`}.` : page._then ? 'Alles geklärt' : 'Alles geklärt. Jetzt fehlen noch Masse.';
const hang = WandPlan.canHang() && WandRail.toScrew(state) ? '<button type="button" class="btn btn-secondary" data-warn-print>Drucken</button><button type="button" class="btn btn-primary" data-warn-hang>Aufhängen</button>' : '<button type="button" class="btn btn-primary" data-warn-print>Drucken</button>';
const none = page._tile && !open.length, todo = none ? WandWarn._unmeasured() : null;
box.innerHTML = `${none ? `<p class="warn-lead" role="status">${todo ? 'Kein Punkt ist offen, nur gemessen ist noch nicht alles.' : 'Nichts ist offen.'}</p>${todo ? '<button type="button" class="hf-row" data-warn-measure><span>Jetzt messen</span></button>' : ''}` : ''}${part('So geht der Plan noch nicht', open.filter(p => p.stop)) + part('Ist das so gewollt?', open.filter(p => !p.stop)) + part('So gelassen', list.filter(p => p.ok))}
    ${WandWarn._note ? `<p class="warn-note is-stop"><b>${escHtml(WandWarn._note)}</b></p>` : ''}<p class="warn-note">${WandWarn._noLoad()}Geprüft ist nur, was du eingetragen hast. Vor dem Bohren hilft ein Ortungsgerät.</p>`;
page.querySelector('footer').innerHTML = `${none ? '' : `<p role="status">${lead}</p>`}${n ? '' : page._then ? '<button type="button" class="btn btn-primary" data-warn-then>Weiter</button>' : ready ? hang : ''}`;
page.toggleAttribute('data-open', !page.querySelector('footer button'));      // nothing to press yet: the points say it themselves
box.scrollTop = top;
};
WandWarn._noLoad = function () {
const h = WandRail.isRail(state) ? WandRail.get(state) : null;
return !h || !state.frames.length || (h.cordMaxKg != null && h.railMaxKgPerM != null) ? '' : h.cordMaxKg == null && h.railMaxKgPerM == null ? 'Die Traglast der Schiene und der Seile ist nicht geprüft. ' : h.cordMaxKg == null ? 'Die Traglast der Seile ist nicht geprüft. ' : 'Die Traglast der Schiene ist nicht geprüft. ';
};
WandWarn._unmeasured = function () {
const todo = state.frames.filter(f => !WandExport.hangs(f, state)), rail = !!window.WandRail && WandRail.isRail(state);
if (!todo.length) return null;
return todo.some(f => WandHang.assumed(f) || !['measured', 'standing', 'glued'].includes(WandHardware.frameStatus(f))) ? 'pictures' : !WandReady.widthSure(state) ? 'width' : rail && !WandRail.sure(state) ? 'rail' : null;
};
WandWarn.accept = function (p, yes) {
const all = { ...state.wall.accepted }, own = `|${state.activeVariantId || ''}|`, marks = (WandWarn._list || []).flatMap(q => q.marks), now = new Set(marks.map(m => m.key));
for (const m of marks) if (m.was && m.was !== m.key) { all[m.key] = typeof all[m.was] === 'number' ? all[m.was] : m.now; delete all[m.was]; }      // answered under an older wording: from now on without it
for (const k of Object.keys(all)) if (!now.has(k) && k.slice(k.indexOf('|')).startsWith(own)) delete all[k];      // what is no longer there in this idea is forgotten
for (const m of p.marks) if (yes) all[m.key] = m.now; else delete all[m.key];      // an older key has gone above
if (Object.keys(all).length) state.wall.accepted = all; else delete state.wall.accepted;
saveToHistory();
refreshUI();
};
WandWarn.open = function (then, back = null, tile = false) {
if (!WandWarn._list) return false;
const page = document.createElement('section'), title = tile ? 'Zu klären' : !WandWarn.open_().length ? 'Plan abschliessen' : then ? 'Zuerst klären' : 'Zu klären';
page.id = 'warn-page'; page.setAttribute('aria-labelledby', 'blatt-title'); page._then = typeof then === 'function' ? then : null; page._tile = tile;
page.innerHTML = '<div class="warn-list"></div><footer></footer>';
let on = false;
const gone = () => { page.remove(); if (page._then) page._then(on); page.dispatchEvent(new Event('close')); };
if (!WandBlatt.page('haengen', title, page, { back, gone, shown: title === 'Zu klären' && !WandBlatt.handy() ? () => 'Offen' : null })) return false;      // named as its tile
WandWarn._fill();
const leave = next => { WandBlatt.rest(); next(); };
page.addEventListener('click', e => {
const b = e.target.closest('button'), d = b ? b.dataset : {}, list = WandWarn._list || [];
if ('warnRoom' in d) { leave(() => WandBlatt.PAGES['messen/waende']()); return; }
if (d.warnFlat) { leave(() => { WandBlatt.PAGES['messen/waende'](); const R = WandRoomUI.sheet(); if (R && R.flat) R.flat(d.warnFlat); }); return; }
if (d.warnGo) { leave(() => { if (!('warnWeight' in d)) { WandWarn.go(d.warnGo); return; } setEditMode('frames'); selectFrame(d.warnGo); WandWarn._field('bild/rueckseite:Gewicht'); }); return; }
if ('warnThen' in d) { on = true; if (back) back(); else WandBlatt.rest(); return; }
if ('warnMeasure' in d) { const what = WandWarn._unmeasured(); leave(() => (what === 'width' ? WandWays.width() : what === 'rail' ? WandWarn._field('einbau/groesse:Schiene ab Decke') : WandWays.measure())); return; }
if ('warnHang' in d) { leave(() => WandHangMode.enter(null)); return; }
if ('warnPrint' in d) { WandExport.openExportModal(); return; }
if (d.warnAsk) { page._sure = list[d.warnAsk].text; WandWarn._fill(); page.querySelector('[data-warn-no]').focus({ preventScroll: true }); page.querySelector('.warn-sure div').scrollIntoView({ block: 'nearest' }); return; }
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
WandWarn._field = async function (key) {
const r = (window.WandFindRows || []).find(q => q.key === key), el = r && await r.go();
if (el) el.focus({ preventScroll: true });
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
WandWarn.check();
})();
