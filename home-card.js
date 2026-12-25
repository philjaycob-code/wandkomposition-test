window.WandCard = window.WandCard || {};
WandCard.COLORS = [['#26262a', 'Schwarz'], ['#c79a5b', 'Eiche'], ['#f4f1ea', 'Weiss']];
WandCard.SEEN_KEY = 'wandkomposition.ui.measureSeen';
WandCard._exact = false;
WandCard.frame = () => (state.selectedFrameIds.size === 1 && getFrame([...state.selectedFrameIds][0])) || null;
WandCard.moulding = function (f) {
const ok = c => /^#[0-9a-fA-F]{6}$/.test(c || '');
const t = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
return ok(f.mouldingHex) ? f.mouldingHex : (t && ok(t.colorHex)) ? t.colorHex : null;
};
WandCard.BARS = [1, 2, 3, 5];
WandCard.MATS = [0, 3, 6, 8];
WandCard.MIN_PICTURE_CM = 5;
WandCard.look = function (f) {
const t = f.frameTypeId && typeof getFrameType === 'function' ? getFrameType(f.frameTypeId) : null, own = f.look || {};
const bar = Number.isFinite(own.barCm) ? own.barCm : (t && t.profileCm) || (window.Wand3D ? Wand3D.DEFAULTS.frameProfileCm : 2);
let mat = Number.isFinite(own.matCm) ? own.matCm : 0;
if (!Number.isFinite(own.matCm) && t && t.imageWidthCm && t.imageHeightCm) {          // the type's opening, turned with the frame
const iw = f.orientation === 'landscape' ? t.imageHeightCm : t.imageWidthCm;
mat = Math.max(0, Math.round(((f.width - iw) / 2 - bar) * 10) / 10);
}
return { bar, mat, round: !!own.round };
};
WandCard.picture = function (f) {
const l = WandCard.look(f), m = 2 * (l.bar + l.mat);
return { width: Math.round((f.width - m) * 10) / 10, height: Math.round((f.height - m) * 10) / 10 };
};
WandCard.roomFor = function (f, id, cm) {
const k = window.WandHang && WandHang.assumed(f) ? cm / (id === 'hc-width' ? f.width : f.height) : null;
const w = id === 'hc-width' ? cm : k ? f.width * k : f.width, h = id === 'hc-height' ? cm : k ? f.height * k : f.height;
const was = WandCard.picture(f), p = WandCard.picture({ ...f, width: w, height: h });
const wOk = p.width >= 1 || p.width >= was.width, hOk = p.height >= 1 || p.height >= was.height;
return k ? wOk && hOk : id === 'hc-width' ? wOk : hOk;
};
WandCard.setLook = function (part, value, all) { return WandCard.setLooks({ [part]: value }, all); };
WandCard.setLooks = function (change, all, colour) {
const f = WandCard.frame();
if (!f) return false;
if ('bar' in change && !(change.bar >= 0.5 && change.bar <= 20)) return false;
if ('mat' in change && !(change.mat >= 0 && change.mat <= 30)) return false;
const sized = 'bar' in change || 'mat' in change;
const frames = (all ? state.frames : [f]).filter(x => !x.locked), moved = new Set(frames.map(x => x.id));
for (const x of frames) {
const was = { x: x.x, y: x.y, w: x.width, h: x.height }, open = !!window.WandHang && WandHang.assumed(x);
const l = WandCard.look(x), p = WandCard.picture(x);
const small = sized && (p.width < WandCard.MIN_PICTURE_CM || p.height < WandCard.MIN_PICTURE_CM);      // too small to say where the picture is
if (colour) x.mouldingHex = colour;
if (small && !('round' in change)) continue;
const next = small ? { ...l, round: change.round } : { ...l, ...change };
if (next.bar === l.bar && next.mat === l.mat && !!next.round === !!l.round) continue;      // as it is: reckoning the frame anew from a rounded size would let it creep
if (sized && !small && (next.bar !== l.bar || next.mat !== l.mat)) {      // corners alone change no size
const cx = x.x + x.width / 2, cy = x.y + x.height / 2, m = 2 * (next.bar + next.mat);
x.width = Math.round((p.width + m) * 10) / 10; x.height = Math.round((p.height + m) * 10) / 10;
if (open) x.assumedSize = { width: x.width, height: x.height };             // another frame around it confirms no size
x.x = Math.max(0, Math.min(state.wall.width - x.width, cx - x.width / 2)); x.y = Math.max(0, Math.min(state.wall.height - x.height, cy - x.height / 2));
}
x.look = { barCm: next.bar, matCm: next.mat, round: !!next.round };
for (const id of WandCard._makeRoom(x, was)) moved.add(id);
}
applyAndCommit([...moved]); saveToHistory(); refreshUI();
return true;
};
WandCard._makeRoom = function (x, was) {
const dw = (x.width - was.w) / 2, dh = (x.height - was.h) / 2, cx = was.x + was.w / 2, cy = was.y + was.h / 2, out = [];
if (Math.abs(dw) < 0.01 && Math.abs(dh) < 0.01) return out;
for (const o of state.frames) {
if (o === x || o.locked) continue;
const ox = o.x + o.width / 2, oy = o.y + o.height / 2;
const row = o.y < was.y + was.h && o.y + o.height > was.y, column = o.x < was.x + was.w && o.x + o.width > was.x;
let mx = 0, my = 0;
if (row && !column) mx = ox > cx ? dw : -dw;
if (column && !row) my = oy > cy ? dh : -dh;
if (!mx && !my) continue;
o.x = Math.max(0, Math.min(state.wall.width - o.width, o.x + mx)); o.y = Math.max(0, Math.min(state.wall.height - o.height, o.y + my));
out.push(o.id);
}
return out;
};
WandCard._preview = function (colour, barCm, matCm) {
const bar = Math.max(2, Math.min(16, barCm * 3)), mat = Math.max(0, Math.min(22, matCm * 2.5, 28 - bar));
return `<i class="hc-prev" aria-hidden="true" style="--col:${colour};--bar:${bar}px;--mat:${mat}px"><b><u><em></em></u></b></i>`;
};
WandCard.SUBS = {
rahmen: [['farbe', 'Farbe'], ['leiste', 'Leiste'], ['mat', 'Passepartout'], ['form', 'Form'], ['breite', 'Breite'], ['hoehe', 'Höhe']],
lage: [['boden', 'Ab Boden'], ['links', 'Ab links'], ['ausrichten', 'Ausrichten']],
};
WandCard.sub = { rahmen: 'farbe', lage: 'boden' };
WandCard.showSub = function (tab, id) {
const list = WandCard.SUBS[tab], pane = document.getElementById(`hc-pane-${tab}`);
if (!list || !pane) return;
if (id && list.some(([s]) => s === id)) WandCard.sub[tab] = id;
const now = WandCard.sub[tab];
for (const b of pane.querySelectorAll('[data-sub]')) {
b.setAttribute('aria-pressed', String(b.dataset.sub === now));
if (b.dataset.sub === now && id && b.offsetParent) {
const row = b.parentElement, left = b.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft, over = left + b.offsetWidth - row.clientWidth + 28;      // 28: the faded edge
row.scrollLeft = left - 12 < row.scrollLeft ? Math.max(0, left - 12) : Math.max(row.scrollLeft, over);
}
}
if (id) for (const i of pane.querySelectorAll('[aria-invalid]')) WandHome.fieldError(i, null, '.hc-figures');
for (const s of pane.querySelectorAll('[data-sec]')) s.classList.toggle('hc-off', !s.dataset.sec.split(' ').includes(now));
};
WandCard._lookHtml = function (f) {
const tape = WandUnits.compact() && WandUnits.isImperial();
const l = WandCard.look(f), p = WandCard.picture(f), len = cm => WandUnits.screenLength(cm), u = tape ? '' : WandUnits.fieldUnit(), colour = WandCard.moulding(f) || '#26262a';
const chips = (part, label, list, now, name) => {
const own = !list.includes(now);
return `<div class="hc-look-row" data-sec="${part === 'bar' ? 'leiste' : 'mat'}" role="group" aria-label="${label}"><span>${label}</span><div class="hc-chips">${list.map(v => `<button type="button" class="hc-opt" data-look="${part}" data-value="${v}" aria-pressed="${!own && v === now}">${WandCard._preview(colour, part === 'bar' ? v : l.bar, part === 'mat' ? v : l.mat)}<span>${name(v)}</span></button>`).join('')}` +
`<label class="hc-look-own${own ? ' is-on' : ''}"><span class="visually-hidden">${label} eigene</span><input ${tape ? 'type="text" autocomplete="off"' : 'type="number" step="0.1" min="0"'} inputmode="decimal" data-look-own="${part}" value="${own ? escHtml(WandUnits.formatInputValue(now)) : ''}" placeholder="Eigene">${u ? `<span>${u}</span>` : ''}</label></div></div>`;
};
return chips('bar', 'Leiste', WandCard.BARS, l.bar, v => len(v)) +
chips('mat', 'Passepartout', WandCard.MATS, l.mat, v => (v ? len(v) : 'Ohne')) +
(p.width >= 1 && p.height >= 1
? `<p class="hc-look-sum" data-sec="leiste mat"><b>Bild ${WandUnits.formatDimensions(p.width, p.height)} · aussen ${WandUnits.formatDimensions(f.width, f.height)}</b><span>Der Plan rechnet mit der Aussengrösse.</span></p>`
: `<p class="hc-look-sum" data-sec="leiste mat"><b>Aussen ${WandUnits.formatDimensions(f.width, f.height)}</b><span>Leiste und Passepartout sind zusammen breiter als der Rahmen. Wähle bei Breite und Höhe ein grösseres Mass.</span></p>`) +
`<div class="hc-look-row" data-sec="form" role="group" aria-label="Ecken"><span>Ecken</span><div class="hc-chips is-two">${[[false, 'Eckig'], [true, 'Rund']].map(([v, t]) => `<button type="button" data-look="round" data-value="${v}" aria-pressed="${l.round === v}">${t}</button>`).join('')}</div></div>`;
};
WandCard.TABS = [['bild', 'Bild'], ['rahmen', 'Rahmen'], ['haengen', 'Aufhänger'], ['lage', 'Lage']];
WandCard.tab = 'rahmen';
WandCard.showTab = function (id) {
if (!WandCard.TABS.some(([t]) => t === id)) return;
if (WandCard.tab !== id) {                                   // another tab begins at its top ("Details" had scrolled the sheet)
for (let e = document.getElementById(`hc-pane-${id}`); e && e !== document.body; e = e.parentElement) if (e.scrollTop) e.scrollTop = 0;      // whichever box scrolls: the pane, the card, the sheet
}
WandCard.tab = id;
for (const [t] of WandCard.TABS) {
const b = document.getElementById(`hc-tab-${t}`), p = document.getElementById(`hc-pane-${t}`);
if (!b || !p) continue;
b.setAttribute('aria-selected', String(t === id)); b.tabIndex = t === id ? 0 : -1; p.hidden = t !== id;
}
};
WandCard.tapTab = function (id) {
const phone = window.WandFull && WandFull.on(), open = document.body.dataset.homeSettings === 'open', same = open && WandCard.tab === id;
WandCard.showTab(id);
if (phone) WandFull.settings(!same);
};
WandCard.reveal = function (el) {
const p = el && el.closest && el.closest('.hc-pane');
if (p) WandCard.showTab(p.id.replace('hc-pane-', ''));
const sec = el && el.closest && el.closest('[data-sec]'), size = el && el.closest && el.closest('#hc-size');
if (p && (sec || size)) WandCard.showSub(p.id.replace('hc-pane-', ''), sec ? sec.dataset.sec.split(' ')[0] : 'breite');
if (p && window.WandFull && WandFull.on()) WandFull.settings(true);
return el;
};
WandCard.FIELDS = {
'hc-width':  { label: 'Breite', get: f => f.width },
'hc-height': { label: 'Höhe', get: f => f.height },
'hc-centre': { label: 'Bildmitte ab Boden', get: f => state.wall.height - f.y - f.height / 2 },
'hc-left':   { label: 'Bildkante ab links', get: f => f.x },
};
WandCard.EDGE = 0.2;
WandCard.range = function (id, f) {
const W = state.wall.width, H = state.wall.height;
if (id === 'hc-left') return [0, Math.max(0, W - f.width)];
if (id === 'hc-centre') return [H - Math.max(0, H - f.height) - f.height / 2, H - f.height / 2];
return [1, 500];
};
WandCard.setFigure = function (id, cm) {
const f = WandCard.frame();
if (!f || !Number.isFinite(cm)) return false;
if (id === 'hc-width' || id === 'hc-height') {
if (cm < 1 || cm > 500 || !WandCard.roomFor(f, id, cm)) return false;
const k = window.WandHang && WandHang.assumed(f) ? cm / (id === 'hc-width' ? f.width : f.height) : null, set = (side, at, v) => { f[at] += (f[side] - v) / 2; f[side] = Math.round(v * 100) / 100; };
if (k && Math.max(f.width, f.height) * k > 500) return false;
if (id === 'hc-width' || k) set('width', 'x', id === 'hc-width' ? cm : f.width * k);
if (id === 'hc-height' || k) set('height', 'y', id === 'hc-height' ? cm : f.height * k);
delete f.assumedSize;
if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
applyAndCommit([f.id]);
} else {
const [lo, hi] = WandCard.range(id, f);
if (cm < lo - WandCard.EDGE || cm > hi + WandCard.EDGE) return false;      // not off the wall
cm = Math.max(lo, Math.min(hi, cm));
const can = canNudgeSelection([f]);
if (f.locked || !can.ok) { if (!f.locked) showSelectionBlockedToast(can); return false; }
const dx = id === 'hc-left' ? cm - f.x : 0;
const dy = id === 'hc-centre' ? (state.wall.height - cm - f.height / 2) - f.y : 0;
f.x += dx; f.y += dy;
const moved = [f.id];
for (const [cid, d] of Object.entries(computeDistanceClusterCoMovement(moved, dx, dy))) {
const c = getFrame(cid);
if (!c || c.locked || moved.includes(cid)) continue;
c.x = Math.max(0, Math.min(state.wall.width - c.width, c.x + d.dx)); c.y = Math.max(0, Math.min(state.wall.height - c.height, c.y + d.dy)); moved.push(cid);
}
applyAndCommit(moved);
}
saveToHistory();
refreshUI();
if (Math.abs(WandCard.FIELDS[id].get(f) - cm) > 0.05) showRuleToast('Eine Regel oder ein Möbel hält das Bild an dieser Stelle.');
return true;
};
WandCard.setColor = function (hex, all) {
const f = WandCard.frame();
if (!f || !/^#[0-9a-fA-F]{6}$/.test(hex || '')) return false;
for (const x of all ? state.frames : [f]) x.mouldingHex = hex.toLowerCase();
saveToHistory();
refreshUI();
return true;
};
function _hcPicture(f) {
const a = f.imageAssetId && window.WandImagePool ? WandImagePool.getAsset(f.imageAssetId) : null;
const m = a && a.motifId ? WandMotifs.find(a.motifId) : null;
const url = getFrameImageUrl(f) || f.thumbnailDataUrl;
return { url, text: m ? `${m.title}, ${m.artist}, ${m.year}` : frameHasImage(f) ? (a && a.displayName) || 'Eigenes Foto' : 'Noch kein Bild' };
}
WandCard.measured = function () {                       // the hint has done its job
try { localStorage.setItem(WandCard.SEEN_KEY, '1'); } catch { /* private mode */ }
document.getElementById('hc-hint')?.remove();
};
WandCard.figures = function () {
const f = WandCard.frame();
if (!f || !document.getElementById('home-card')) return;
for (const [id, d] of Object.entries(WandCard.FIELDS)) {
const el = document.getElementById(id);
const typing = el === document.activeElement && el._wandShown && el.value !== el._wandShown.text;
if (!typing) WandUnits.setInputValue(el, d.get(f));
el.disabled = f.locked && (id === 'hc-centre' || id === 'hc-left');
const size = id === 'hc-width' || id === 'hc-height', to = dir => (window.WandFull && WandFull.stepTo ? WandFull.stepTo(id, dir, f) : d.get(f) + dir);
const dead = dir => (size ? to(dir) < 1 || to(dir) > 500 || !WandCard.roomFor(f, id, to(dir)) : (to(dir) - d.get(f)) * dir < 0.005);
for (const b of document.querySelectorAll(`#home-card [data-step][data-for="${id}"]`)) b.disabled = el.disabled || dead(Number(b.dataset.step));
}
};
WandCard.acrossTo = function (f, side) {
if (!f || f.locked || !window.WandRoom || !window.WandRoomUI) return null;
const n = WandRoom.neighbours(state, state.activeWallId)[side], flat = WandRoomUI.flat();
const u = n && flat && flat.find(q => q.wallId === n.wallId && !q.open);
if (!u || f.width > u.width || f.height > u.height) return null;
const fit = (v, max) => Math.round(Math.max(0, Math.min(max, v)) * 10) / 10;
const fromCorner = side === 'left' ? f.x : state.wall.width - f.x - f.width;
const x = side === 'left' ? u.width - f.width - fromCorner : fromCorner;
return { wallId: n.wallId, letter: WandRoom.letter(state, n.wallId), x: fit(x, u.width - f.width), y: fit(u.height - (state.wall.height - f.y), u.height - f.height) };
};
WandCard.across = function (side) {
const f = WandCard.frame(), t = WandCard.acrossTo(f, side);
if (t) WandRoomUI.moveAcross(f.id, t.wallId, t.x, t.y);
};
WandCard.update = function () {
const card = document.getElementById('home-card'), editor = document.getElementById('frame-editor');
if (!card) return;
const f = WandCard.frame();
card.hidden = !f;
editor.classList.toggle('has-card', !!f);
editor.classList.toggle('is-exact', WandCard._exact);
document.getElementById('hc-exact').setAttribute('aria-expanded', String(WandCard._exact));
if (!f) return;
const other = WandCard._for !== f.id;
if (other) { WandCard._for = f.id; for (const id of ['hc-width', 'hc-height']) WandHome.fieldError(document.getElementById(id), null, '.hc-figures'); }      // another picture: its own errors
const name = document.getElementById('hc-name');
if (name !== document.activeElement) name.value = f.name;
const p = _hcPicture(f), img = document.getElementById('hc-img');
document.getElementById('hc-sub').textContent = p.text;
img.hidden = !p.url;
if (p.url && img.getAttribute('src') !== p.url) img.src = p.url;
img.style.aspectRatio = `${f.width} / ${f.height}`;
const own = WandCard.moulding(f);
img.style.borderColor = own || '#26262a';
const across = document.getElementById('hc-across'), sides = ['left', 'right'].map(side => [side, WandCard.acrossTo(f, side)]).filter(([, t]) => t);
const acrossHtml = sides.map(([side, t]) => `<button type="button" class="btn btn-secondary" data-across="${side}">${escHtml(`An Wand ${t.letter} platzieren`)}</button>`).join('');
if (across._html !== acrossHtml) { across.innerHTML = across._html = acrossHtml; across.hidden = !sides.length; }
document.getElementById('hc-turn').textContent = f.width > f.height ? 'Hoch drehen' : 'Quer drehen';
document.getElementById('hc-turn').disabled = !!f.locked || f.width === f.height;
document.getElementById('hc-pool').hidden = frameHasImage(f) || !(state.imageAssets || []).length;
document.getElementById('hc-swap').innerHTML = frameHasImage(f) ? `${WandIcons.svg('swap', 17)} Bild tauschen` : `${WandIcons.svg('motif', 17)} Motiv wählen`;
for (const el of card.querySelectorAll('[data-unit]')) el.textContent = WandUnits.compact() && WandUnits.isImperial() ? '' : WandUnits.unitLabel();      // 4′ 9″ carries its own signs
const colors = WandCard.COLORS.slice(), lk = WandCard.look(f);
if (own && !colors.some(c => c[0] === own.toLowerCase())) colors.push([own, 'Aktuelle Farbe']);
document.getElementById('hc-colors').innerHTML = colors.map(([c, n]) =>
`<button type="button" class="hc-color hc-opt" data-color="${c}" aria-label="Rahmen ${n}" aria-pressed="${c === (own || '#26262a').toLowerCase()}">${WandCard._preview(c, lk.bar, lk.mat)}<span>${n}</span></button>`).join('');
const look = document.getElementById('hc-look'), lookHtml = WandCard._lookHtml(f);
if (look._html !== lookHtml && !(look.contains(document.activeElement) && document.activeElement.matches('input'))) look.innerHTML = look._html = lookHtml;      // keep a half typed figure
const on = WandLedge.under(f), ledge = document.getElementById('hc-ledge');
ledge.hidden = !WandLedge.list(state).length;
ledge.querySelector('span').textContent = on ? `Steht auf „${on.label}“, kein eigenes Bohrloch.` : '';
document.getElementById('hc-stand').hidden = !!on;
const size = document.getElementById('hc-size'), open = window.WandHang && WandHang.assumed(f) ? WandHang.open().length : 0;
const ask = !open ? '' : `<div class="nail-box is-open"><h2>Grösse angenommen: ${WandUnits.compact() && WandUnits.isImperial() ? WandUnits.formatDimensions(f.width, f.height) : `${WandUnits.formatValue(f.width, 0)} × ${WandUnits.formatValue(f.height, 0)} ${WandUnits.unitLabel()}`}. Stimmt das?</h2>
    <p>Miss das Bild mit Rahmen. Stimmt es nicht, ändere oben Breite oder Höhe.</p>
    <div class="hc-size-acts"><button type="button" class="btn btn-primary" data-size="one">Ja, stimmt</button>${open > 1 ? `<button type="button" class="btn btn-secondary" data-size="all">Stimmt für alle ${open}</button>` : ''}</div></div>`;
if (size._html !== ask) size.innerHTML = size._html = ask;
const low = window.WandStairs && WandStairs.on() && typeof getFrameStaircaseViolation === 'function' ? getFrameStaircaseViolation(f) : null, up = low ? Math.max(1, Math.ceil(-getDeltaToMoveFrameToStaircaseSafetyLine(f))) : 0;
const stairs = !low ? '' : `<div class="nail-box is-open hc-stairs-low" role="status"><h2>Zu tief über der Treppe</h2>
    <p>Unterkante ${WandUnits.screenLength(Math.max(0, Math.round(low.minBottomCornerDistanceCm)))} über ${state.wall.staircase.handrail ? 'den Stufen, der Handlauf liegt dazwischen' : 'den Stufen'}. Frei bleiben sollen ${WandUnits.screenLength(low.requiredSafetyDistanceCm)} (Faustregel, keine Norm).</p>
    <div class="hc-size-acts"><button type="button" class="btn btn-primary" data-stairs-up>${WandUnits.screenLength(up)} hochschieben</button></div></div>`;
const out = window.WandShape ? WandShape.over(f) : { cm: 0 };
const slope = !out.cm ? '' : `<div class="nail-box is-open hc-stairs-low hc-slope-out" role="alert"><h2>Ragt über die Schräge</h2>
    <p>Die Ecke ${out.corner} ragt ${WandUnits.screenLength(Math.ceil(out.cm))} hinaus. So kann das Bild nicht hängen.</p>
    <div class="hc-size-acts"><button type="button" class="btn btn-primary" data-slope-under>Unter die Schräge schieben</button></div></div>`;
const st = document.getElementById('hc-stairs');
if (st && st._html !== slope + stairs) st.innerHTML = st._html = slope + stairs;
if (window.WandNail && WandNail.update) WandNail.update(f);
if (other && document.querySelector('#hc-size .nail-box')) { WandCard.showTab('rahmen'); WandCard.sub.rahmen = 'breite'; }
document.getElementById('hc-tab-haengen').classList.toggle('has-open', !!document.querySelector('#hc-nail .nail-box.is-open'));
for (const tab of Object.keys(WandCard.SUBS)) WandCard.showSub(tab);
WandCard.figures();
};
(function initCard() {
if (!window.WandHome || !WandHome.on()) return;
const editor = document.getElementById('frame-editor'), single = document.getElementById('fe-single-content');
const card = document.createElement('div');
card.id = 'home-card'; card.hidden = true;
let seen = null;
try { seen = localStorage.getItem(WandCard.SEEN_KEY); } catch { /* private mode */ }
const step = (id, d, dir) => `<button type="button" class="hc-pm" data-step="${dir}" data-for="${id}" aria-label="${d.label}: ${dir > 0 ? 'mehr' : 'weniger'}">${dir > 0 ? '+' : '−'}</button>`;
const SEC = { 'hc-width': 'breite', 'hc-height': 'hoehe', 'hc-centre': 'boden', 'hc-left': 'links' };
const subs = tab => `<div class="hc-subs" role="group" aria-label="Thema">${WandCard.SUBS[tab].map(([id, t]) => `<button type="button" data-sub="${id}" data-sub-of="${tab}">${t}</button>`).join('')}</div>`;
const fields = ids => `<div class="hc-figures">${ids.map(id => [id, WandCard.FIELDS[id]]).map(([id, d]) => {
const one = `<label><span>${d.label}</span><span class="hc-value"><input type="number" step="0.1" id="${id}"><span data-unit></span></span></label>`;
return `<div class="hc-step" data-sec="${SEC[id]}">${step(id, d, -1)}${one}${step(id, d, 1)}</div>`;
}).join('')}</div>`;
card.innerHTML = `<div class="hc-head"><div class="hc-title"><input type="text" id="hc-name" aria-label="Name des Bildes" maxlength="80"><button type="button" class="home-link hc-done" data-home="start">Fertig</button></div>
      <div id="hc-sub"></div>
      <div class="hc-tabs" role="tablist" aria-label="Bild einstellen">${WandCard.TABS.map(([id, t]) => `<button type="button" role="tab" id="hc-tab-${id}" data-hc-tab="${id}" aria-controls="hc-pane-${id}">${WandIcons.svg({ bild: 'photo', rahmen: 'portrait', haengen: 'pictures', lage: 'move' }[id], 24)}<span>${t}</span></button>`).join('')}</div></div>
    <div id="hc-stairs"></div>
    <div id="hc-notes"></div>
    <div class="hc-pane" id="hc-pane-bild" role="tabpanel" aria-labelledby="hc-tab-bild">
      <div class="hc-stage"><img id="hc-img" alt=""></div>
      <div class="hc-row"><button type="button" class="btn btn-secondary" id="hc-swap"></button><button type="button" class="btn btn-secondary" id="hc-own">${WandIcons.svg('photo', 17)} Eigenes Foto</button><button type="button" class="btn btn-secondary" id="hc-pool" hidden>${WandIcons.svg('pool', 17)} Aus deinen Bildern</button></div>
    </div>
    <div class="hc-pane" id="hc-pane-rahmen" role="tabpanel" aria-labelledby="hc-tab-rahmen">
      ${subs('rahmen')}
      <div class="hc-frame" data-sec="farbe"><span>Farbe</span><div id="hc-colors" role="group" aria-label="Rahmenfarbe"></div></div>
      <div id="hc-look"></div>
      ${fields(['hc-width', 'hc-height'])}
      <div class="hc-row" data-sec="form"><button type="button" class="btn btn-secondary" id="hc-turn"></button><button type="button" class="btn btn-secondary" id="hc-all" aria-description="Alle Bilder bekommen diesen Rahmen">Für alle</button></div>
      <div id="hc-size"></div>
    </div>
    <div class="hc-pane" id="hc-pane-haengen" role="tabpanel" aria-labelledby="hc-tab-haengen">
      <div id="hc-hang"></div>
      <div class="hc-ledge" id="hc-ledge" hidden><span></span><button type="button" class="btn btn-secondary" id="hc-stand">Auf die Leiste stellen</button></div>
    </div>
    <div class="hc-pane" id="hc-pane-lage" role="tabpanel" aria-labelledby="hc-tab-lage">
      ${subs('lage')}
      ${fields(['hc-centre', 'hc-left'])}
      <div class="hc-row" data-sec="ausrichten"><button type="button" class="btn btn-secondary" id="hc-middle">Auf Wandmitte</button></div>
      <div class="hc-row" data-sec="ausrichten" id="hc-across" hidden></div>
      <div id="hc-gaps" data-sec="ausrichten"></div>
      ${seen ? '' : `<p id="hc-hint" data-sec="ausrichten">Abstand messen: <kbd>${window._isMac ? '⌥' : 'Alt'}</kbd> halten und auf ein anderes Bild zeigen.</p>`}
    </div>
    <div class="hc-row hc-acts"><button type="button" class="btn btn-secondary" id="hc-copy" title="Duplizieren">${WandIcons.svg('copy', 17)}<span>Duplizieren</span></button><button type="button" class="btn btn-secondary hc-delete" id="hc-delete" title="Löschen">${WandIcons.svg('trash', 17)}<span>Löschen</span></button></div>
    <button type="button" id="hc-exact" aria-expanded="false" aria-controls="fe-single-content" aria-description="Rahmentyp, Format, Aufhängung, Gewicht">Details</button>`;
editor.insertBefore(card, single);
document.getElementById('hc-notes').append(document.getElementById('fe-warnings'));
document.getElementById('hc-gaps').append(document.getElementById('fe-distance-rules-section'));
const on = (id, type, fn) => document.getElementById(id).addEventListener(type, fn);
for (const id of Object.keys(WandCard.FIELDS)) on(id, 'change', e => {
const f = WandCard.frame();
if (!f) return;
const before = WandCard.FIELDS[id].get(f), cm = WandUnits.getInputValueOr(e.target, before);
const size = id === 'hc-width' ? 'Breite' : id === 'hc-height' ? 'Höhe' : null;
const [lo, hi] = WandCard.range(id, f), off = !size && cm !== before && (cm < lo - WandCard.EDGE || cm > hi + WandCard.EDGE), L = WandUnits.screenLength;
WandHome.fieldError(e.target, size && (cm < 1 || cm > 500) ? `Die ${size} muss zwischen ${WandUnits.formatLength(1, 0)} und ${WandUnits.formatLength(500, 0)} liegen.`
: size && cm !== before && !WandCard.roomFor(f, id, cm) ? 'So bleibt kein Platz für das Bild: Leiste und Passepartout sind zusammen breiter. Wähle ein grösseres Mass oder zuerst eine schmalere Leiste.'
: off && id === 'hc-left' ? `Die Bildkante muss zwischen ${L(lo)} und ${L(hi)} ab links liegen, sonst hängt das Bild neben der Wand.`
: off ? `Die Bildmitte muss zwischen ${L(lo)} und ${L(hi)} ab Boden liegen, sonst hängt das Bild nicht mehr ganz an der Wand.` : null, '.hc-figures');
e.target._wandShown = null;                          // complete: written out again, also after Enter
if (cm === before || !WandCard.setFigure(id, cm)) WandUnits.setInputValue(e.target, WandCard.FIELDS[id].get(f));
});
on('hc-name', 'change', e => {
const f = WandCard.frame(), v = e.target.value.trim();
if (!f) return;
if (!v || v === f.name) { e.target.value = f.name; return; }
f.name = v; saveToHistory(); refreshUI();
});
on('hc-stairs', 'click', e => {
if (e.target.closest('[data-slope-under]')) { const f = WandCard.frame(); if (f) { WandShape.under(f); applyAndCommit([f.id]); saveToHistory(); refreshUI(); } return; }
if (!e.target.closest('[data-stairs-up]')) return;
const f = WandCard.frame(); if (!f) return;
moveFrameToStaircaseSafetyLine(f); f.y = Math.floor(f.y);                     // whole cm, a little higher rather than lower
applyAndCommit([f.id]); saveToHistory(); refreshUI();
});
on('hc-size', 'click', e => {
const b = e.target.closest('[data-size]'); if (!b) return;
WandHang.confirm(b.dataset.size === 'all' ? WandHang.open() : [WandCard.frame()]);
if (document.querySelector('#hc-nail .nail-box.is-open')) WandCard.showTab('haengen');      // the next question: the nail
});
on('hc-swap', 'click', () => WandMotifs.open());
on('hc-pool', 'click', () => { if (WandHome.small()) WandHome.tool('pictures'); else { WandImagePool.toggleStrip(true); WandHome.update(); document.querySelector('#image-strip .image-asset-card')?.focus(); } });
card.querySelector('.hc-tabs').addEventListener('click', e => { const b = e.target.closest('[data-hc-tab]'); if (b) WandCard.tapTab(b.dataset.hcTab); });
card.querySelector('.hc-tabs').addEventListener('keydown', e => {
const i = WandCard.TABS.findIndex(([t]) => t === WandCard.tab), n = WandCard.TABS.length;
const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
if (to < 0) return;
e.preventDefault(); WandCard.showTab(WandCard.TABS[to][0]); document.getElementById(`hc-tab-${WandCard.tab}`).focus();
});
card.addEventListener('click', e => {
const b = e.target.closest('[data-step]'), s = e.target.closest('[data-sub]');
if (b) { WandHome.fieldError(document.getElementById(b.dataset.for), null, '.hc-figures'); WandFull.step(b.dataset.for, Number(b.dataset.step)); }
if (s) WandCard.showSub(s.dataset.subOf, s.dataset.sub);
});
on('hc-middle', 'click', () => { const f = WandCard.frame(); if (f && !f.locked) centerFrameOnWallOnce(f.id); });      // P1: also in the card, not only in the toolbar
on('hc-across', 'click', e => { const b = e.target.closest('[data-across]'); if (b) WandCard.across(b.dataset.across); });
on('hc-turn', 'click', () => {                                            // the same picture turned: width and height change places
const f = WandCard.frame(); if (!f || f.locked) return;
const cx = f.x + f.width / 2, cy = f.y + f.height / 2;
[f.width, f.height] = [f.height, f.width];
f.orientation = f.width > f.height ? 'landscape' : 'portrait';
const again = WandHardware.turned(f, f.height);                         // job 21: the hanger was measured from another edge
f.x = Math.max(0, Math.min(state.wall.width - f.width, cx - f.width / 2)); f.y = Math.max(0, Math.min(state.wall.height - f.height, cy - f.height / 2));
applyAndCommit([f.id]); saveToHistory(); refreshUI();
if (again) showRuleToast(WandHardware.TURNED);
});
on('hc-own', 'click', () => { if (WandPlan.allow('images')) document.getElementById('fe-image-file').click(); });
on('hc-stand', 'click', () => placeFramesOnLedge([WandCard.frame()]));
on('hc-copy', 'click', () => duplicateSelectedFrames());
on('hc-delete', 'click', () => deleteSelectedFrames());
on('hc-colors', 'click', e => { const b = e.target.closest('[data-color]'); if (b) WandCard.setColor(b.dataset.color); });
on('hc-all', 'click', () => {                                            // colour, moulding, passepartout and corners for every picture
const f = WandCard.frame();
if (!f) return;
const l = WandCard.look(f), colour = (WandCard.moulding(f) || '#26262a').toLowerCase();
const change = { round: l.round };                                       // a type's own figures may lie outside what the card offers: that part is left as it is
if (l.bar >= 0.5 && l.bar <= 20) change.bar = l.bar;
if (l.mat >= 0 && l.mat <= 30) change.mat = l.mat;
WandCard.setLooks(change, true, colour);                                 // one commit: one undo step; locked pictures are left out, colour included
showRuleToast(state.frames.some(x => x.locked && x !== f)
? 'Alle Bilder ausser den gesperrten haben jetzt diesen Rahmen. Die Bilder behalten ihre Grösse.'
: 'Alle Bilder haben jetzt diesen Rahmen. Die Bilder behalten ihre Grösse.');
});
on('hc-look', 'click', e => {
const b = e.target.closest('[data-look]'); if (!b) return;
WandCard.setLook(b.dataset.look, b.dataset.look === 'round' ? b.dataset.value === 'true' : Number(b.dataset.value));
document.querySelector(`#hc-look [data-look="${b.dataset.look}"][data-value="${b.dataset.value}"]`)?.focus();
});
on('hc-look', 'change', e => {
const i = e.target.closest('[data-look-own]'); if (!i) return;
if (i.value.trim() === '') { i.value = i.defaultValue; return; }      // emptied: the value in force again
const part = i.dataset.lookOwn, cm = WandUnits.getInputValueOr(i, NaN);
i.blur();
const ok = WandCard.setLook(part, cm);
if (i.isConnected) i.value = i.defaultValue;      // not redrawn (refused, locked, too small, same value): the value in force again, or empty
if (!ok) showRuleToast(part === 'bar' ? 'Eine Leiste ist 0,5 bis 20 cm breit.' : 'Ein Passepartout ist 0 bis 30 cm breit.');
});
on('hc-exact', 'click', () => {
WandCard._exact = !WandCard._exact;
WandCard.update();
if (WandCard._exact) document.getElementById('hc-exact').scrollIntoView({ block: 'start' });
});
WandCard.showTab(WandCard.tab);
WandCard.update();
if (state.frames.length) render();                       // a saved project was drawn before this file was there, without its frame colours
})();
