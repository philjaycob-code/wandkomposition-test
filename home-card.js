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
WandCard.TABS = [['bild', 'Bild'], ['rahmen', 'Rahmen'], ['haengen', 'Aufhängen'], ['lage', 'Lage']];
WandCard.tab = 'rahmen';
WandCard.showTab = function (id) {
if (!WandCard.TABS.some(([t]) => t === id)) return;
WandCard.tab = id;
for (const [t] of WandCard.TABS) {
const b = document.getElementById(`hc-tab-${t}`), p = document.getElementById(`hc-pane-${t}`);
if (!b || !p) continue;
b.setAttribute('aria-selected', String(t === id)); b.tabIndex = t === id ? 0 : -1; p.hidden = t !== id;
}
};
WandCard.reveal = function (el) {
const p = el && el.closest && el.closest('.hc-pane');
if (p) WandCard.showTab(p.id.replace('hc-pane-', ''));
return el;
};
WandCard.FIELDS = {
'hc-width':  { label: 'Breite', get: f => f.width },
'hc-height': { label: 'Höhe', get: f => f.height },
'hc-centre': { label: 'Bildmitte ab Boden', get: f => state.wall.height - f.y - f.height / 2 },
'hc-left':   { label: 'Bildkante ab links', get: f => f.x },
};
WandCard.setFigure = function (id, cm) {
const f = WandCard.frame();
if (!f || !Number.isFinite(cm)) return false;
if (id === 'hc-width' || id === 'hc-height') {
if (cm < 1 || cm > 500) return false;
const k = window.WandHang && WandHang.assumed(f) ? cm / (id === 'hc-width' ? f.width : f.height) : null, set = (side, at, v) => { f[at] += (f[side] - v) / 2; f[side] = Math.round(v * 100) / 100; };
if (k && Math.max(f.width, f.height) * k > 500) return false;
if (id === 'hc-width' || k) set('width', 'x', id === 'hc-width' ? cm : f.width * k);
if (id === 'hc-height' || k) set('height', 'y', id === 'hc-height' ? cm : f.height * k);
delete f.assumedSize;
if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
applyAndCommit([f.id]);
} else {
const can = canNudgeSelection([f]);
if (f.locked || !can.ok) { if (!f.locked) showSelectionBlockedToast(can); return false; }
const dx = id === 'hc-left' ? cm - f.x : 0;
const dy = id === 'hc-centre' ? (state.wall.height - cm - f.height / 2) - f.y : 0;
f.x += dx; f.y += dy;
const moved = [f.id];
for (const [cid, d] of Object.entries(computeDistanceClusterCoMovement(moved, dx, dy))) {
const c = getFrame(cid);
if (!c || c.locked || moved.includes(cid)) continue;
c.x += d.dx; c.y += d.dy; moved.push(cid);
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
}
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
document.getElementById('hc-turn').textContent = f.width > f.height ? 'Hoch drehen' : 'Quer drehen';
document.getElementById('hc-turn').disabled = !!f.locked || f.width === f.height;
document.getElementById('hc-swap').innerHTML = frameHasImage(f) ? `${WandIcons.svg('swap', 17)} Bild tauschen` : `${WandIcons.svg('motif', 17)} Motiv wählen`;
for (const el of card.querySelectorAll('[data-unit]')) el.textContent = WandUnits.compact() && WandUnits.isImperial() ? '' : WandUnits.unitLabel();      // 4′ 9″ carries its own signs
const colors = WandCard.COLORS.slice();
if (own && !colors.some(c => c[0] === own.toLowerCase())) colors.push([own, 'Aktuelle Farbe']);
document.getElementById('hc-colors').innerHTML = colors.map(([c, n]) =>
`<button type="button" class="hc-color" style="background:${c}" data-color="${c}" aria-label="Rahmen ${n}" title="${n}" aria-pressed="${c === (own || '#26262a').toLowerCase()}"></button>`).join('');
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
if (other && document.querySelector('#hc-size .nail-box')) WandCard.showTab('rahmen');
document.getElementById('hc-tab-haengen').classList.toggle('has-open', !!document.querySelector('#hc-nail .nail-box.is-open'));
WandCard.figures();
};
(function initCard() {
if (!window.WandHome || !WandHome.on()) return;
const editor = document.getElementById('frame-editor'), single = document.getElementById('fe-single-content');
const card = document.createElement('div');
card.id = 'home-card'; card.hidden = true;
let seen = null;
try { seen = localStorage.getItem(WandCard.SEEN_KEY); } catch { /* private mode */ }
const fields = ids => `<div class="hc-figures">${ids.map(id => [id, WandCard.FIELDS[id]]).map(([id, d]) =>
`<label><span>${d.label}</span><span class="hc-value"><input type="number" step="0.1" id="${id}"><span data-unit></span></span></label>`).join('')}</div>`;
card.innerHTML = `<div class="hc-head"><div class="hc-title"><input type="text" id="hc-name" aria-label="Name des Bildes" maxlength="80"><button type="button" class="home-link hc-done" data-home="start">Fertig</button></div>
      <div id="hc-sub"></div>
      <div class="hc-tabs" role="tablist" aria-label="Bild einstellen">${WandCard.TABS.map(([id, t]) => `<button type="button" role="tab" id="hc-tab-${id}" data-hc-tab="${id}" aria-controls="hc-pane-${id}">${t}</button>`).join('')}</div></div>
    <div id="hc-stairs"></div>
    <div id="hc-notes"></div>
    <div class="hc-pane" id="hc-pane-bild" role="tabpanel" aria-labelledby="hc-tab-bild">
      <div class="hc-stage"><img id="hc-img" alt=""></div>
      <div class="hc-row"><button type="button" class="btn btn-secondary" id="hc-swap"></button><button type="button" class="btn btn-secondary" id="hc-own">${WandIcons.svg('photo', 17)} Eigenes Foto</button></div>
    </div>
    <div class="hc-pane" id="hc-pane-rahmen" role="tabpanel" aria-labelledby="hc-tab-rahmen">
      <div class="hc-frame"><span>Farbe</span><div id="hc-colors" role="group" aria-label="Rahmenfarbe"></div></div>
      ${fields(['hc-width', 'hc-height'])}
      <div class="hc-row"><button type="button" class="btn btn-secondary" id="hc-turn"></button><button type="button" class="btn btn-secondary" id="hc-all">Für alle übernehmen</button></div>
      <div id="hc-size"></div>
    </div>
    <div class="hc-pane" id="hc-pane-haengen" role="tabpanel" aria-labelledby="hc-tab-haengen">
      <div id="hc-hang"></div>
      <div class="hc-ledge" id="hc-ledge" hidden><span></span><button type="button" class="btn btn-secondary" id="hc-stand">Auf die Leiste stellen</button></div>
    </div>
    <div class="hc-pane" id="hc-pane-lage" role="tabpanel" aria-labelledby="hc-tab-lage">
      ${fields(['hc-centre', 'hc-left'])}
      <div id="hc-gaps"></div>
      ${seen ? '' : `<p id="hc-hint">Abstand messen: <kbd>${window._isMac ? '⌥' : 'Alt'}</kbd> halten und auf ein anderes Bild zeigen.</p>`}
    </div>
    <div class="hc-row"><button type="button" class="btn btn-secondary" id="hc-copy">${WandIcons.svg('copy', 17)} Duplizieren</button><button type="button" class="btn btn-secondary hc-delete" id="hc-delete">${WandIcons.svg('trash', 17)} Löschen</button></div>
    <button type="button" id="hc-exact" aria-expanded="false" aria-controls="fe-single-content"><span>Genauer einstellen<small>Rahmentyp, Format, Aufhängung, Gewicht</small></span></button>`;
editor.insertBefore(card, single);
document.getElementById('hc-notes').append(document.getElementById('fe-warnings'));
document.getElementById('hc-gaps').append(document.getElementById('fe-distance-rules-section'));
const on = (id, type, fn) => document.getElementById(id).addEventListener(type, fn);
for (const id of Object.keys(WandCard.FIELDS)) on(id, 'change', e => {
const f = WandCard.frame();
if (!f) return;
const before = WandCard.FIELDS[id].get(f), cm = WandUnits.getInputValueOr(e.target, before);
const size = id === 'hc-width' ? 'Breite' : id === 'hc-height' ? 'Höhe' : null;
WandHome.fieldError(e.target, size && (cm < 1 || cm > 500) ? `Die ${size} muss zwischen ${WandUnits.formatLength(1, 0)} und ${WandUnits.formatLength(500, 0)} liegen.` : null, '.hc-figures');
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
card.querySelector('.hc-tabs').addEventListener('click', e => { const b = e.target.closest('[data-hc-tab]'); if (b) WandCard.showTab(b.dataset.hcTab); });
card.querySelector('.hc-tabs').addEventListener('keydown', e => {
const i = WandCard.TABS.findIndex(([t]) => t === WandCard.tab), n = WandCard.TABS.length;
const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
if (to < 0) return;
e.preventDefault(); WandCard.showTab(WandCard.TABS[to][0]); document.getElementById(`hc-tab-${WandCard.tab}`).focus();
});
on('hc-turn', 'click', () => {                                            // the same picture turned: width and height change places
const f = WandCard.frame(); if (!f || f.locked) return;
const cx = f.x + f.width / 2, cy = f.y + f.height / 2;
[f.width, f.height] = [f.height, f.width];
f.orientation = f.width > f.height ? 'landscape' : 'portrait';
f.x = Math.max(0, Math.min(state.wall.width - f.width, cx - f.width / 2)); f.y = Math.max(0, Math.min(state.wall.height - f.height, cy - f.height / 2));
applyAndCommit([f.id]); saveToHistory(); refreshUI();
});
on('hc-own', 'click', () => { if (WandPlan.allow('images')) document.getElementById('fe-image-file').click(); });
on('hc-stand', 'click', () => placeFramesOnLedge([WandCard.frame()]));
on('hc-copy', 'click', () => duplicateSelectedFrames());
on('hc-delete', 'click', () => deleteSelectedFrames());
on('hc-colors', 'click', e => { const b = e.target.closest('[data-color]'); if (b) WandCard.setColor(b.dataset.color); });
on('hc-all', 'click', () => {
const f = WandCard.frame();
if (f && WandCard.setColor(WandCard.moulding(f) || '#26262a', true)) showRuleToast('Alle Bilder haben jetzt diese Rahmenfarbe.');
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
