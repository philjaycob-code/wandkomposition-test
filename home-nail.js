window.WandNail = window.WandNail || {};
WandNail._edit = null;         // id of the picture whose measured figure is being changed
WandNail._typed = {};          // figures of a picture's points typed so far: { frameId: { "0.y": 8 } }
const _NAIL_MARK = '<svg class="nail-mark" viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 1v22M1 12h22"/></g></svg>';
WandNail.kind = function (f, s = state) {
if (window.WandRail && WandRail.isRail(s)) return 'rail';
const st = WandHardware.frameStatus(f, s);
if (st === 'standing' || st === 'measured') return st;
if (st === 'edge-only') return 'none';
if (getFrameDrillMounts(f, s).length > 1) return 'two';
return st === 'invalid' ? 'outside' : f.hardware && f.hardware.type === 'wire' ? 'wire' : 'ask';      // a wire is measured pulled up, also after a turn
};
WandNail.later = (f, s = state) => !!(window.WandHang && WandHang.assumed(f)) && !['rail', 'standing', 'none'].includes(WandNail.kind(f, s));
WandNail.points = (f, s = state) => (WandNail.kind(f, s) !== 'measured' || WandNail.later(f, s) ? [] : getFrameDrillMounts(f, s).map(m => ({ left: f.x + m.x, floor: s.wall.height - f.y - m.y, drop: m.y })));
WandNail.measure = function (f, cm) {
if (!f || !(cm > 0 && cm < f.height)) return false;
const m = getFrameDrillMounts(f)[0], middle = !m || Math.abs(m.x - f.width / 2) < 0.05, wire = !!f.hardware && f.hardware.type === 'wire';
f.mountOffset = cm;
f.mounts = middle ? null : [{ x: m.x, y: cm }];
f.hardware = { type: wire ? 'wire' : middle ? 'sawtooth' : 'custom-points', dropCm: cm, insetCm: null, measured: true, measuredUnderLoad: wire };
saveToHistory();
refreshUI();
return true;
};
const _nlBig = (cm, what) => `<div><span class="nail-figure">${WandUnits.compact() && WandUnits.isImperial() ? WandUnits.feetInches(cm) : `${WandUnits.formatValue(cm, 1)} <small>${WandUnits.unitLabel()}</small>`}</span><span class="nail-what">${what}</span></div>`;
WandNail.figures = p => `<div class="nail-figures">${_nlBig(p.left, 'von der linken Wand')}${_nlBig(p.floor, 'ab Boden')}</div>`;
function _nlAsk(title, text, value) {
return `<div class="nail-box is-open"><h2>${_NAIL_MARK}${title}</h2><p id="nail-how">${text}</p>
    <form class="nail-form" id="nail-form" novalidate><label class="nail-field"><input type="number" step="0.1" id="hc-drop" aria-label="Von der Oberkante bis zum Aufhänger" aria-describedby="nail-how" placeholder="z. B. 8" value="${value}"><span>${WandUnits.fieldUnit()}</span></label>
      <button type="submit" class="btn btn-primary">Fertig</button></form>
    <button type="button" class="home-link nail-more-link" data-nail="exact">Zwei Aufhänger oder keiner?</button></div>`;
}
WandNail.html = function (f) {
const kind = WandNail.kind(f), how = 'Miss am Rahmen von der Oberkante bis zum Aufhänger.';
if (kind === 'standing' || WandNail.later(f)) return '';                   // the size question above comes first                                        // the ledge line above says it
if (kind === 'rail') return '<div class="nail-box"><p>Das Bild hängt an der Galerieschiene und braucht keinen eigenen Nagel.</p></div>';
if (kind === 'none') return '<div class="nail-box"><p>Ohne Aufhänger geplant: Es zählt nur die Bildkante.</p><button type="button" class="home-link nail-more-link" data-nail="exact">Aufhänger angeben</button></div>';
if (kind === 'two') return `<div class="nail-box is-open"><h2>${_NAIL_MARK}Wo kommen die Nägel hin?</h2><p>Dieses Bild hat mehrere Aufhänger. Miss jeden einzeln am Rahmen.</p><button type="button" class="btn btn-primary" data-nail="exact">Aufhänger messen</button></div>`;
if (kind === 'outside') return _nlAsk('Miss den Aufhänger neu', `Er liegt nach der letzten Änderung ausserhalb des Bildes. ${how}`, '');
if (kind === 'wire') return _nlAsk('Wo kommt der Nagel hin?', 'Das Bild hängt an einem Draht. Zieh ihn nach oben, so wie er hängt, und miss von der Oberkante bis zum Draht.', '');
if (kind === 'ask') return _nlAsk('Wo kommt der Nagel hin?', how, '');
const all = WandNail.points(f);
if (WandNail._edit === f.id && all.length === 1) return _nlAsk('Aufhänger ändern', how, WandUnits.formatInputValue(all[0].drop));      // as every field: 8, 8.5
if (all.length > 1) return `<div class="nail-box"><h2>${_NAIL_MARK}${all.length} Nägel</h2>${all.map((p, i) => `<p class="nail-no">Nagel ${i + 1}</p>${WandNail.figures(p)}`).join('')}<button type="button" class="home-link nail-more-link" data-nail="exact">Aufhänger ändern</button></div>`;
return `<div class="nail-box"><h2>${_NAIL_MARK}Nagel</h2>${WandNail.figures(all[0])}<button type="button" class="home-link nail-more-link" data-nail="edit">Aufhänger ${WandUnits.screenLength(all[0].drop)} unter der Oberkante</button></div>`;
};
WandNail.unknown = function (f) {
if (WandNail.later(f)) return 'Zuerst die Grösse bestätigen.';
return { measured: null, rail: 'Galerieschiene, kein eigener Nagel.', standing: 'Steht auf der Leiste, kein eigenes Bohrloch.', none: 'Ohne Aufhänger geplant, kein Nagel.' }[WandNail.kind(f)] ?? (WandNail.kind(f) === 'measured' ? null : 'Noch nicht gemessen.');
};
WandNail.knows = function (f, i, field) {
if (f.hardware && f.hardware.measured) return true;
const t = (WandNail._typed[f.id] || {})[`${i}.${field}`], m = getFrameMounts(f)[i];
return t != null && !!m && Math.abs(m[field] - t) < 1e-6;
};
WandNail.typed = function (f, i, field) {
const mounts = getFrameMounts(f), T = WandNail._typed[f.id] = WandNail._typed[f.id] || {};
T[`${i}.${field}`] = mounts[i][field];
const all = mounts.every((m, k) => WandNail.knows(f, k, 'y') && (mounts.length === 1 || WandNail.knows(f, k, 'x')));
f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: all, measuredUnderLoad: false };
};
WandNail.keep = function (f, before, map) {
const T = {};
getFrameMounts(f).forEach((m, k) => { const from = map(k); if (from == null) return; for (const a of ['x', 'y']) if (before[from] && before[from][a]) T[`${k}.${a}`] = m[a]; });
WandNail._typed[f.id] = T;
f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
const n = getFrameMounts(f).length;
if (getFrameMounts(f).every((m, k) => T[`${k}.y`] != null && (n === 1 || T[`${k}.x`] != null))) f.hardware.measured = true;
};
(function initNail() {
if (!window.WandHome || !WandHome.on() || !document.getElementById('home-card')) return;
const box = document.createElement('div');
box.id = 'hc-nail';
(document.getElementById('hc-hang') || document.getElementById('hc-size')).append(box);      // the tab Aufhängen (home-card.js)
WandNail.update = function (f) {
if (WandNail._edit && WandNail._edit !== f.id) WandNail._edit = null;
const html = WandNail.html(f), key = f.id + html;
if (box._key === key) return;                          // keep a half typed figure
box._key = key; box.innerHTML = html;
};
const exact = () => {
const sec = document.getElementById('fe-mounts-section'), btn = sec.querySelector('.inspector-section-toggle');
WandCard._exact = true; WandCard.update();
if (btn.getAttribute('aria-expanded') !== 'true') btn.click();
sec.scrollIntoView({ block: 'center' }); btn.focus({ preventScroll: true });
};
box.addEventListener('click', e => {
const b = e.target.closest('[data-nail]'), f = WandCard.frame();
if (!b || !f) return;
if (b.dataset.nail === 'exact') exact();
else { WandNail._edit = f.id; WandNail.update(f); document.getElementById('hc-drop').select(); }
});
box.addEventListener('submit', e => {
e.preventDefault();
const f = WandCard.frame(), i = document.getElementById('hc-drop'), cm = WandUnits.getInputValue(i);
if (!(cm > 0 && cm < f.height)) {
WandHome.fieldError(i, `Der Aufhänger liegt zwischen der Oberkante und der Unterkante, also unter ${WandUnits.formatLength(f.height)}.`, '.nail-form');
i.select();
return;
}
WandNail._edit = null;
WandNail.measure(f, cm);
box.querySelector('[data-nail="edit"]')?.focus({ preventScroll: true });
});
box.addEventListener('keydown', e => { if (e.key === 'Escape' && WandNail._edit) { e.stopPropagation(); const f = WandCard.frame(); WandNail._edit = null; WandNail.update(f); box.querySelector('[data-nail="edit"]')?.focus(); } });
WandCard.update();
})();
