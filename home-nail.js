window.WandNail = window.WandNail || {};
WandNail._edit = null;         // id of the picture whose measured figure is being changed
WandNail._typed = {};          // figures of a picture's points typed so far: { frameId: { "60 × 80": { "0.y": 8 } } }, by frame size
const _NAIL_MARK = '<svg class="nail-mark" viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 1v22M1 12h22"/></g></svg>';
WandNail.kind = function (f, s = state) {
if (WandKind.glued(f) && !(window.WandLedge && WandLedge.under(f, s))) return 'none';      // on a wall with a rail, too: nobody hangs paper on a cord
if (window.WandRail && WandRail.isRail(s)) return window.WandLedge && WandLedge.under(f, s) ? 'standing' : 'rail';      // it stands on a ledge there, as "Aufhängen" says
const st = WandHardware.frameStatus(f, s);
if (st === 'standing' || st === 'measured') return st;
if (st === 'edge-only') return 'none';
if (st === 'unmeasured' && f.hardware && f.hardware.measured) return f.hardware.at === 'copy' ? 'copy' : 'again';
if (getFrameDrillMounts(f, s).length > 1) return 'two';
return st === 'invalid' ? 'outside' : f.hardware && f.hardware.type === 'wire' ? 'wire' : 'ask';      // a wire is measured pulled up, also after a turn
};
WandNail.later = (f, s = state) => !!(window.WandHang && WandHang.assumed(f)) && !['standing', 'none'].includes(WandNail.kind(f, s));
WandNail.points = (f, s = state) => (WandNail.kind(f, s) !== 'measured' || WandNail.later(f, s) ? [] : getFrameDrillMounts(f, s).map(m => ({ left: f.x + m.x, floor: s.wall.height - f.y - m.y, drop: m.y, nail: s.wall.height - f.y - m.y + WandMounting.hookCm(s) })));
WandNail.side = function (f) {
if (!f.mounts || !f.mounts.length) return null;                        // no point of its own: always in the middle, whatever the size
const m = getFrameMounts(f), at = f.hardware && f.hardware.at, off = w => Math.abs(m[0].x - w / 2) > 0.05;
return m.length === 1 && off(at && at.w ? at.w : f.width) ? m[0].x : null;      // what counts is the size it was measured at: in its middle is in the middle
};
WandNail.measure = function (f, cm, side) {
if (WandHardware.above(f)) {                               // the cord of a poster rail: up from the top edge, always in the middle
if (!(cm > 0 && cm < WandHardware.CORD_CM)) return false;
f.mounts = null; f.mountOffset = -cm;
f.hardware = { type: 'poster-rail', dropCm: cm, insetCm: null, measured: true, measuredUnderLoad: false };
saveToHistory(); refreshUI();
return true;
}
if (!f || !(cm > 0 && cm < f.height) || (side != null && !(side > 0 && side < f.width)) || (side === undefined && WandNail.side(f) != null)) return false;
const middle = side == null || Math.abs(side - f.width / 2) < 0.05, wire = !!f.hardware && f.hardware.type === 'wire';
f.mountOffset = cm;
f.mounts = middle ? null : [{ x: side, y: cm }];
f.hardware = { type: wire ? 'wire' : middle ? 'sawtooth' : 'custom-points', dropCm: cm, insetCm: null, measured: true, measuredUnderLoad: wire };
saveToHistory();
refreshUI();
return true;
};
WandNail.still = function (f) {
const m = f.mounts;
if (m && m.length === 1 && WandNail.side(f) == null) f.mounts = [{ ...m[0], x: f.width / 2 }];
else if (m) { const by = WandHardware.shift(f); if (by) f.mounts = m.map(p => ({ ...p, x: p.x + by })); }      // the figure stays, and it counts from the left as seen from behind
const { at, ...hw } = f.hardware;
f.hardware = hw;
saveToHistory();
refreshUI();
};
WandNail.said = (f, len = WandUnits.screenLength) => (f.mounts && f.mounts.length > 1 ? f.mounts.map(m => [WandBack.seen(f, m.x + WandHardware.shift(f)), m.y]).map(([x, y], i) => `Aufhänger ${i + 1}: ${len(y)} von oben, ${len(x)} von links.`) : []);
WandNail.question = function (f, show = WandUnits.screenLength) {
if (WandHardware.above(f)) return { title: `Reicht die Schnur ${WandNail.kind(f) === 'copy' ? 'auch hier' : 'noch'} ${show(-f.mountOffset).replace(' ', '\u00a0')} über die Oberkante?`, text: WandNail.kind(f) === 'copy' ? 'Das Mass stammt vom kopierten Bild.' : 'Das Poster ist jetzt anders gross als beim Messen.', yes: 'Stimmt' };
const len = cm => show(cm).replace(' ', '\u00a0'), drop = len(getFrameMounts(f)[0].y), side = WandNail.side(f), many = WandNail.said(f).length, copy = WandNail.kind(f) === 'copy';
const title = many ? (copy ? 'Sitzen die Aufhänger hier am gleichen Ort?' : 'Sitzen die Aufhänger so, von hinten gesehen?')
: side != null ? `Sitzt der Aufhänger ${copy ? 'auch hier ' : ''}${drop} unter der Oberkante und auf der Rückseite ${len(WandBack.seen(f, side + WandHardware.shift(f)))} von links?` : `Sitzt der Aufhänger ${copy ? 'auch hier' : 'noch'} ${drop} unter der Oberkante?`;
return { title, text: copy ? 'Das Mass stammt vom kopierten Bild.' : WandKind.bare(f) ? 'Das Bild ist jetzt anders gross als beim Messen.' : 'Der Rahmen ist jetzt anders gross als beim Messen.', yes: 'Stimmt' };
};
const _nlBig = (cm, what) => `<div><span class="nail-figure">${WandUnits.compact() && WandUnits.isImperial() ? WandUnits.feetInches(cm) : `${WandUnits.formatValue(cm, 1)} <small>${WandUnits.unitLabel()}</small>`}</span><span class="nail-what">${what}</span></div>`;
WandNail.figures = p => `<div class="nail-figures">${_nlBig(p.left, 'von links')}${_nlBig(p.nail, 'ab Boden')}</div>${p.nail - p.floor > 0.001 ? `<p class="nail-hook">Bilderhaken ${WandUnits.screenLength(p.nail - p.floor)} eingerechnet.</p>` : ''}`;
WandNail.CORD = 'Halt die Posterleiste an der Schnur hoch. Miss von ihrer Oberkante hinauf bis zur Schnur.';
function _nlAsk(title, value, went) {      // value: cm, or null for an empty field
return `<div class="nail-box is-open is-ask"><div class="nail-say"><h2>${_NAIL_MARK}${title}</h2>${went}<p id="nail-how">${WandNail.CORD}</p></div>
    <form class="nail-form" id="nail-form" novalidate><label class="nail-field"><input ${WandUnits.figureAttrs(value)} id="hc-drop" aria-label="Von der Oberkante bis zur Schnur" aria-describedby="nail-how" placeholder="z. B. 12"><span>${WandUnits.fieldUnit()}</span></label>
      <button type="submit" class="btn btn-primary">Übernehmen</button></form></div>`;
}
WandNail.html = function (f) {
const cord = WandNail.kind(f) === 'rail', kind = cord ? WandBack.kind(f) : WandNail.kind(f);      // on a cord nothing is drilled, but the hook needs the same figures
const rail = WandHardware.above(f);
const went = WandExport.hungElsewhere(f, state) ? `<p class="nail-went"><b>${WandExport.ELSEWHERE}.</b></p>` : '';      // whatever is measured: the figures are those of a second hole (SW-1, HM-3)
if (WandNail.later(f) && !rail) return `<div class="nail-box is-open"><div class="nail-say">${went}<p>Zuerst die Grösse: Misst das Bild${WandKind.bare(f) ? '' : ' mit Rahmen'} ${escHtml(WandUnits.formatDimensions(f.width, f.height))}?</p></div><div class="nail-acts"><button type="button" class="btn btn-primary" data-nail="size">Stimmt</button><button type="button" class="home-link nail-more-link" data-nail="other-size">Ändern</button></div></div>`;
if (kind === 'standing' || WandNail.later(f)) return went && `<div class="nail-box is-line"><div class="nail-say">${went}</div></div>`;      // the ledge line or the size question above says the rest
if (cord && kind === 'measured' && WandNail._edit !== f.id) {
const m = getFrameMounts(f), at = WandUnits.screenLength(Math.abs(m[0].y));
return `<div class="nail-box"><div class="nail-say"><p>Wand mit Schiene: Das Bild braucht kein eigenes Loch.</p></div><button type="button" class="home-link nail-more-link" data-nail="${m.length > 1 ? 'exact' : 'edit'}">${rail ? `Schnur ${at} über der Oberkante` : m.length > 1 ? 'Aufhänger ändern' : `Aufhänger ${at} ab Oberkante`}</button></div>`;
}
if (kind === 'none' && WandKind.glued(f)) return `<div class="nail-box"><div class="nail-say"><h2>Geklebt</h2><p>Kein Loch nötig. Wähl die Klebestreifen nach der Packung und teste sie zuerst an einer versteckten Stelle.</p></div></div>`;
if (kind === 'none') return `<div class="nail-box"><div class="nail-say">${went}<p>Ohne Aufhänger geplant: Es zählt nur die Bildkante.</p></div><button type="button" class="home-link nail-more-link" data-nail="exact">Aufhänger angeben</button></div>`;
const one = getFrameMounts(f).length === 1;
if (WandExport.hangs(f, state) && WandNail._edit !== f.id) return `<div class="nail-box"><div class="nail-say"><h2>${_NAIL_MARK}${one ? 'Loch' : 'Löcher'}</h2><p>Hängt schon, kein Loch nötig.</p></div><button type="button" class="home-link nail-more-link" data-nail="${one ? 'edit' : 'exact'}">${kind !== 'measured' ? 'Aufhänger messen' : one ? `Aufhänger ${WandUnits.screenLength(getFrameMounts(f)[0].y)} ab Oberkante` : 'Aufhänger ändern'}</button></div>`;
if (kind === 'again' || kind === 'copy') {
const q = WandNail.question(f), m = getFrameMounts(f)[0];
if (rail && WandNail._edit === f.id) return _nlAsk('Schnur neu messen', Math.abs(m.y), went);
return `<div class="nail-box is-open"><div class="nail-say"><h2>${_NAIL_MARK}${q.title}</h2>${went}<p>${q.text}</p>${WandNail.said(f).map(t => `<p class="nail-said">${t}</p>`).join('')}</div>
      <div class="nail-acts"><button type="button" class="btn btn-primary" data-nail="still">${q.yes}</button><button type="button" class="home-link nail-more-link" data-nail="${one ? 'edit' : 'exact'}">Neu messen</button></div></div>`;
}
if (rail && kind !== 'measured') return _nlAsk(cord ? 'Wie hoch ist die Schnur?' : 'Wo kommt das Loch hin?', null, went);
const all = WandNail.points(f), high = WandNail._edit === f.id ? '' : WandShape.noHoles(f), off = WandExport.noDrill(f, state) ? `<b class="off-note">${WandExport.noDrillText({ noDrill: true })}</b>` : '';
if (rail && WandNail._edit === f.id) return _nlAsk('Schnur ändern', Math.abs(getFrameMounts(f)[0].y), went);
if (high) return `<div class="nail-box"><div class="nail-say"><h2>${_NAIL_MARK}${all.length > 1 ? `${all.length} Löcher` : 'Loch'}${off}</h2>${went}<p>${escHtml(high)}</p></div><button type="button" class="home-link nail-more-link" data-nail="${all.length > 1 ? 'exact' : 'edit'}">Aufhänger ${all.length > 1 ? 'ändern' : `${WandUnits.screenLength(all[0].drop)} ab Oberkante`}</button></div>`;
if (all.length > 1) return `<div class="nail-box"><div class="nail-say"><h2>${_NAIL_MARK}${all.length} Löcher${off}</h2>${went}${all.map((p, i) => `<p class="nail-no">Loch ${i + 1}</p>${WandNail.figures(p)}`).join('')}</div><button type="button" class="home-link nail-more-link" data-nail="exact">Aufhänger ändern</button></div>`;
return `<div class="nail-box"><div class="nail-say"><h2>${_NAIL_MARK}Loch${off}</h2>${went}${WandNail.figures(all[0])}</div><button type="button" class="home-link nail-more-link" data-nail="edit">${rail ? `Schnur ${WandUnits.screenLength(-all[0].drop)} über der Oberkante` : `Aufhänger ${WandUnits.screenLength(all[0].drop)} ab Oberkante`}</button></div>`;
};
WandNail.unknown = function (f) {
if (WandNail.later(f)) return 'Bestätige zuerst die Grösse.';
return { measured: null, rail: 'Wand mit Schiene, kein eigenes Loch.', standing: 'Steht auf der Bilderleiste, kein eigenes Loch.', none: WandKind.glued(f) ? 'Wird geklebt, kein Loch.' : 'Ohne Aufhänger geplant, kein Loch.' }[WandNail.kind(f)] ?? (WandNail.kind(f) === 'measured' ? null : 'Noch nicht gemessen.');
};
function _nlTyped(f, fresh) {
const all = WandNail._typed[f.id] = WandNail._typed[f.id] || {}, size = `${f.width} × ${f.height}`;
return (all[size] = fresh || all[size] || {});
}
WandNail.knows = function (f, i, field) {
const t = _nlTyped(f)[`${i}.${field}`], m = getFrameMounts(f)[i];
if (m && !WandHardware.inside(f, m, field)) return false;              // cut to the edge, nobody measured that
if (WandHardware.isMeasured(f)) return true;
return t != null && !!m && Math.abs(m[field] - t) < 1e-6;
};
WandNail.typed = function (f, i, field) {
const mid = field === 'y' && getFrameMounts(f).length === 1 && WandNail.side(f) == null;
if (mid) f.mounts = [{ x: f.width / 2, y: getFrameMounts(f)[0].y }];
const mounts = getFrameMounts(f), T = _nlTyped(f);
T[`${i}.${field}`] = mounts[i][field];
const all = mounts.every((m, k) => WandNail.knows(f, k, 'y') && (mid || (mounts.length === 1 && WandNail.side(f) == null) || WandNail.knows(f, k, 'x')));
f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: all, measuredUnderLoad: false };
};
WandNail.keep = function (f, before, map) {
const T = {};
getFrameMounts(f).forEach((m, k) => { const from = map(k); if (from == null) return; for (const a of ['x', 'y']) if (before[from] && before[from][a]) T[`${k}.${a}`] = m[a]; });
_nlTyped(f, T);
f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
const n = getFrameMounts(f).length;
if (getFrameMounts(f).every((m, k) => T[`${k}.y`] != null && ((n === 1 && WandNail.side(f) == null) || T[`${k}.x`] != null))) f.hardware.measured = true;
};
(function initNail() {
if (!window.WandHome || !WandHome.on() || !document.getElementById('home-card')) return;
const box = document.createElement('div');
box.id = 'hc-nail';
(document.getElementById('hc-hang') || document.getElementById('hc-size')).append(box);      // the tab Aufhänger (home-card.js)
WandNail.update = function (f) {
if (WandNail._edit && WandNail._edit !== f.id) WandNail._edit = null;
const fix = WandKind.of(f) === 'poster' && WandNail.kind(f) !== 'standing' ? `<div class="hs-seg nail-fix" role="group" aria-label="Befestigen">${[[0, 'Kleben'], [1, 'Posterleiste']].map(([r, t]) => `<button type="button" data-fix="${r}" aria-pressed="${WandHardware.above(f) === !!r}"${f.locked ? ' disabled' : ''}>${t}</button>`).join('')}</div>` : '';
if (window.WandBack && WandBack.asks && WandBack.asks(f)) { WandBack.page(box, f); return; }
const next = window.WandBack && WandBack.has(f) && !WandNail.later(f) && !['again', 'copy'].includes(WandBack.kind(f)) ? WandBack.nextButton(f) : '';
const html = fix + (next ? WandNail.html(f).replace(/(<button type="button" class="home-link nail-more-link"(?:(?!<button)[^])*<\/button>)<\/div>$/, (m, link) => `<div class="nail-acts">${link.replace(/>[^<]*<\/button>$/, t => ` aria-label="${t.slice(1, -9)}">Ändern</button>`)}${next}</div></div>`) : WandNail.html(f)), key = f.id + html;
if (box._key === key) return;                          // keep a half typed figure
box._key = key; box.innerHTML = html;
};
box.addEventListener('click', e => {
const b = e.target.closest('[data-nail]'), f = WandCard.frame(), fix = e.target.closest('[data-fix]');
if (fix && f) { WandNail._edit = null; WandKind.fix(f, fix.dataset.fix === '1'); box.querySelector(`[data-fix="${fix.dataset.fix}"]`)?.focus({ preventScroll: true }); return; }
if (!b || !f) return;
const cord = WandHardware.above(f), kind = WandBack.kind(f);
if (b.dataset.nail === 'kind') return;                     // home-back.js
if (b.dataset.nail === 'size') { WandHang.confirm([f]); return; }
if (b.dataset.nail === 'other-size') { WandCard.reveal(document.getElementById('hc-width')); document.getElementById('hc-width').focus({ preventScroll: true }); return; }
if (['edit', 'exact'].includes(b.dataset.nail) && !cord) {
WandBack._of = f.id; WandBack.want = true;
if (kind === 'none') WandBack.free(f); else if (kind === 'again' || kind === 'copy' || kind === 'outside') WandBack.again(f); else { WandBack.sel = 0; WandCard.update(); }
return;
}
if (b.dataset.nail === 'still') { WandNail.still(f); box.querySelector('[data-nail="edit"]')?.focus({ preventScroll: true }); }
else { WandNail._edit = f.id; WandNail.update(f); document.getElementById('hc-drop').select(); }
});
box.addEventListener('submit', e => {
e.preventDefault();
const f = WandCard.frame(), i = document.getElementById('hc-drop'), cm = WandUnits.readFigure(i);
if (WandHardware.above(f) && !(cm > 0 && cm < WandHardware.CORD_CM)) { WandHome.fieldError(i, `Die Schnur misst weniger als ${WandUnits.formatLength(WandHardware.CORD_CM)}.`, '.nail-form'); i.select(); return; }
WandNail._edit = null;
WandNail.measure(f, cm);
box.querySelector('[data-nail="edit"]')?.focus({ preventScroll: true });
});
box.addEventListener('keydown', e => { if (e.key === 'Escape' && WandNail._edit) { e.stopPropagation(); const f = WandCard.frame(); WandNail._edit = null; WandNail.update(f); box.querySelector('[data-nail="edit"]')?.focus(); } });
WandCard.update();
})();
