const _inRoom = () => !!window.WandRoomPage && WandRoomPage.on;
const _isFixed = z => !!z && !!window.WandHome && WandHome.on() && !_inRoom() && WandZones.builtIn(z) && !(window.WandRoomPage && WandRoomPage.hosts());
const _aboutRoom = () => !!window.WandRoomPage && !!WandRoomPage.live && WandRoomPage.live();
const _zoneChosen = () => {
const z = getEditMode() === 'zones' && WandZones.list(state).find(x => x.id === state.ui.selectedZoneId);
return z && !_isFixed(z) ? z : null;
};
function getEditMode() {
return (state.ui && state.ui.editMode) === 'zones' ? 'zones' : 'frames';
}
function setEditMode(mode) {
mode = mode === 'zones' ? 'zones' : 'frames';
if (mode === 'frames' && !_inRoom() && _aboutRoom()) WandRoomPage.take();      // a figure half typed counts, as on the way out of "Messen"
state.ui = state.ui || {};
const changed = getEditMode() !== mode, forgot = mode === 'frames' && !!window.WandRoomPage && !!WandRoomPage.forget && WandRoomPage.forget();      // the rail and the stairs are no zones, and are let go of the same way
state.ui.editMode = mode;
state.zoneDrag = null;
if (changed && mode === 'zones') {
state.drag = null;
state.marquee = null;
state.selectedGuideId = null;
selectFrame(null);
}
if (changed && mode === 'frames') state.ui.selectedZoneId = null;
_syncEditModeUI();
if (changed || forgot) { render(); renderZonesPanel(); }
}
function letGoOfZone() {
if (!state.ui) return;
state.zoneDrag = null;
if (window.WandHome && WandHome.on()) { state.ui.selectedZoneId = null; if (getEditMode() === 'zones') setEditMode('frames'); }      // the choice first: what was typed about it is not for what is on screen now
else if (!WandZones.list(state).some(z => z.id === state.ui.selectedZoneId)) state.ui.selectedZoneId = null;
}
function renderZoneInspector() {
if (_inRoom()) { WandRoomPage.draw(); return; }                         // "Dein Raum" has the figures in its own sheet
if (_aboutRoom()) {                                                     // the same page in "Gestalten"; the card of furniture is not for it
document.getElementById('inspector-empty-zone')?.replaceChildren();
WandRoomPage.draw();
if (!(state.zoneDrag && state.zoneDrag.moved)) { WandFull.bar(); WandBlatt.sync(); }
return;
}
_renderZoneInspector();
if (window.WandFull) WandFull.bar();                                    // a phone's bar: Grösse, Lage (home-full.js)
}
function _renderZoneInspector() {
const text = document.getElementById('inspector-empty-text');
const box = document.getElementById('inspector-empty-zone');
const actions = document.getElementById('inspector-empty-actions');
if (!text || !box) return;
const zones = getEditMode() === 'zones';
if (actions) actions.style.display = zones ? 'none' : '';
const icon = document.querySelector('#frame-edit-hint .inspector-empty-icon');
if (icon) icon.style.display = zones ? 'none' : '';
if (!zones) {
box.hidden = true;
text.hidden = false;
text.textContent = 'Wähle einen Rahmen auf der Wand oder in den Ebenen.';
return;
}
const z = WandZones.list(state).find(x => x.id === (state.ui && state.ui.selectedZoneId));
if (!z) {
box.hidden = true;
text.hidden = false;
text.textContent = WandZones.list(state).length
? 'Sperrzonen-Modus: Klicke eine Zone auf der Wand an, um sie zu verschieben oder ihre Grösse zu ändern.'
: 'Sperrzonen-Modus: Lege links unter „Sperrzonen“ mit „+ Zone“ ein Fenster, eine Tür oder ein Möbel an.';
return;
}
const k = WandZones.kindOf(z);
const f = cm => WandUnits.formatLength(Math.max(0, cm));
const W = state.wall.width, H = state.wall.height;
text.hidden = true;
box.hidden = false;
const home = !!(window.WandHome && WandHome.on());
if (home && window.WandDinge && WandDinge.on()) { WandDinge.inspector(z, box); return; }      // phone and tablet have pages of their own (home-dinge.js)
box._html = null;
box.innerHTML = `<div class="iez-title"><span class="iez-swatch" style="background:${k.color}"></span><span class="iez-name">${escHtml(z.label)}</span>${home ? `<span class="iez-size only-phone">${WandUnits.formatDimensions(z.width, z.height)}</span>` : ''}</div>
    ${home ? _ledgeSlope(z) : ''}
    ${home ? `<div class="iez-fields" data-zone-card="${escHtml(z.id)}">${_zoneCardFields(z)}</div>` : `<dl>
      <dt>Art</dt><dd>${escHtml(k.label)}</dd>
      <dt>Breite × Höhe</dt><dd>${f(z.width)} × ${f(z.height)}</dd>
      <dt>Abstand links</dt><dd>${f(z.x)}</dd>
      <dt>Abstand rechts</dt><dd>${f(W - z.x - z.width)}</dd>
      <dt>Abstand Decke</dt><dd>${f(z.y)}</dd>
      <dt>Über Boden</dt><dd>${f(H - z.y - z.height)}</dd>
    </dl>`}
    ${WandZones.isFlue(z) ? `<label class="iez-cables">Kaminzug in der Wand <select data-zone-cables="${escHtml(z.id)}">${_cableOptions(z)}</select><span>Vermutung, kein Messwert: vor dem Bohren klären, wo er verläuft, am besten mit einer Fachperson.</span></label>`
: k.cables ? `<label class="iez-cables">Leitung in der Wand <select data-zone-cables="${escHtml(z.id)}">${_cableOptions(z)}</select><span>Vermutung, kein Messwert: vor dem Bohren mit einem Ortungsgerät prüfen.</span></label>` : ''}
    ${WandFurniture.openingOf(z) ? `<div class="iez-furniture" data-furniture-zone="${escHtml(z.id)}">${home ? '' : `<div class="zone-grid">${_openingOptions(z)}</div>`}${WandFurnitureUI.colourButtons(z.kind, WandFurniture.openingOf(z).colorHex)}</div>` : ''}
    ${z.furniture ? `<div class="iez-furniture" data-furniture-zone="${escHtml(z.id)}">${home ? '' : `<div class="zone-grid">${_furnitureOptions(z)}</div>`}${WandFurnitureUI.colourButtons(z.furniture.model, z.furniture.colorHex)}</div>` : ''}
    ${WandLedge.is(z) ? `<div class="iez-hint">${_ledgeText(z)}</div>` : ''}
    ${home ? `<button type="button" class="btn btn-secondary hc-delete" data-zone-delete="${escHtml(z.id)}">${WandIcons.svg('trash', 17)} Löschen</button>` : ''}
    <div class="iez-hint">${home ? 'Zieh es auf der Wand oder tipp die Masse ein.' : 'Werte genau eingeben: links unter „Sperrzonen“. Esc = zurück zu Bildern.'}</div>`;
}
function _syncEditModeUI() {
const zones = getEditMode() === 'zones';
document.getElementById('btn-mode-frames')?.setAttribute('aria-pressed', String(!zones));
document.getElementById('btn-mode-zones')?.setAttribute('aria-pressed', String(zones));
const home = !!(window.WandHome && WandHome.on());                     // Zuhause: nothing is locked, a tap on a picture chooses the picture
document.getElementById('svg-wrapper')?.classList.toggle('is-zone-mode', zones && !home);
if (window.WandHome) WandHome.update();
const banner = document.getElementById('zone-mode-banner');
if (banner) banner.hidden = !zones;
renderZoneInspector();
}
const _zoneLength = v => (WandUnits.tape() ? WandUnits.figureAttrs(v) : `type="number" step="${WandUnits.inputStep()}" value="${v == null ? '' : WandUnits.formatValue(v, 1)}"`);
function _furnitureOptions(z) {
const model = z.furniture && z.furniture.model;
if (!model) return '';
const P = z.furniture.params, styles = WandFurniture.DESIGNS[model];
const select = (label, field, options, value) => `<label>${label} <select data-f="${field}">${options.map(([v, t]) =>
`<option value="${v}"${v === value ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
const style = styles ? select('Modell', 'design', styles, P.design || styles[0][0]) : '';
const numbers = (WandFurniture.OPTIONS[model] || []).map(([p, lbl]) => {
const cm = p.endsWith('Cm'), v = P[p] == null ? '' : P[p], [min, max] = WandFurniture.limits(p);
return `<label><span>${lbl}${cm ? ` <span class="zone-unit">(${WandUnits.fieldUnit()})</span>` : ''}</span><input ${cm ? _zoneLength(P[p]) : `type="number" min="${min}" max="${max}" step="1" value="${v}"`} data-f="param:${p}"></label>`;
}).join('');
if (/tisch$/.test(model)) return select('Platte', 'round', [['', 'Eckig'], ['1', 'Rund']], P.round ? '1' : '');
if (model === 'tv') {
const inch = WandFurniture.tvInch(z);
return select('Bildschirm', 'inch', [...(inch ? [] : [['', 'Eigene Masse']]), ...WandFurniture.TV_INCHES.map(i => [i, `${i} Zoll`])], inch || '');
}
if (model === 'bilderleiste' && P.screws) {
const mode = select(_wzSay(P.screws > 1 ? 'Lage der Löcher' : 'Lage des Lochs', 'Lochabstände'), 'screwMode', [['', P.screws > 1 ? 'Gleichmässig' : 'In der Mitte'], ['own', 'Einzeln']], P.screwAt ? 'own' : ''), unit = `<span class="zone-unit">(${WandUnits.fieldUnit()})</span>`;
if (!P.screwAt && P.screws > 1) return numbers + mode;
const [min, max] = WandFurniture.limits('screws'), num = (f, lbl, cm) => `<label><span>${lbl} ${unit}</span><input ${_zoneLength(cm)} data-f="${f}"></label>`;
return `<label><span>Schrauben</span><input type="number" data-f="param:screws" min="${min}" max="${max}" step="1" value="${P.screws}"></label>${mode}${num('param:screwDownCm', 'Loch von oben', P.screwDownCm)}`
+ (P.screwAt || []).map((v, i) => num(`screwAt:${i}`, `Loch ${i + 1} ab links`, v)).join('');
}
return style + (model === 'wandregal' ? select('Bretter', 'boards', [1, 2, 3, 4, 5, 6].map(i => [i, i]), P.boards || 1) : numbers);
}
function _openingOptions(z) {
const look = WandFurniture.openingOf(z);
if (!look) return '';
const o = WandFurniture.OPENINGS[z.kind], door = z.kind === 'door', [min, max] = WandFurniture.sashRange(z.kind, look.design);
const select = (label, field, options, value) => `<label>${label} <select data-f="${field}">${options.map(([v, t]) =>
`<option value="${v}"${v === value ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
return select('Modell', 'look:design', o.designs, look.design)
+ select('Flügel', 'look:sashes', Array.from({ length: max - min + 1 }, (_, i) => [min + i, min + i]), look.sashes)
+ (WandFurniture.hasGlass(z.kind, look.design) ? select('Glas', 'look:glass', [['klar', 'Klar'], ['matt', _wzSay('Matt', 'Milchglas')]], look.glass) : '')
+ (door && look.sashes === 1 ? select(_wzSay('Scharnier', 'Anschlag'), 'look:hinge', [['left', 'Links'], ['right', 'Rechts']], look.hinge) : '');
}
function _ledgeSlope(z) {
const out = WandLedge.is(z) ? WandShape.over(z, WandMounting.asMeasured(state).wall) : { cm: 0 };
if (out.cm && WandExport.hangs(z, state)) return `<div class="nail-box" role="status"><p>${escHtml(WandChecks.hungSlopeText(z, out))}</p></div>`;
return !out.cm ? '' : `<div class="nail-box is-open hc-stairs-low hc-slope-out iez-slope" role="alert"><h2>Ragt über die Schräge</h2><p>${WandShape.overText(z, out)} So kann die ${_wzSay('Bilderleiste', 'Leiste')} nicht hängen.</p><button type="button" class="btn btn-primary" data-slope-under>Unter die Schräge schieben</button></div>`;
}
function _ledgeStand(n, go) {
if (go === n) return n === 1 ? 'Ein Bild steht darauf und kommt beim Verschieben mit.' : `${n} Bilder stehen darauf und kommen beim Verschieben mit.`;
if (n === 1) return 'Ein Bild steht darauf. Es ist gesperrt und bleibt beim Verschieben, wo es ist.';
return go ? `${n} Bilder stehen darauf. Gesperrte bleiben beim Verschieben, wo sie sind.` : `${n} Bilder stehen darauf. Sie sind gesperrt und bleiben beim Verschieben, wo sie sind.`;
}
function _ledgeText(z) {
const on = WandLedge.standing(z, state.frames), n = on.length, go = on.filter(f => !f.locked).length;
const stand = `${n === 1 ? 'Ein Bild steht' : n + ' Bilder stehen'} darauf`, come = m => `${m === 1 ? 'kommt' : 'kommen'} beim Verschieben mit`;
const up = WandExport.hangs(z, state), went = WandExport.hungElsewhere(z, state) ? ` ${WandExport.ELSEWHERE}.` : '';
return `${WandExport.noDrill(z, state) ? `<b class="off-note">${WandExport.noDrillText({ noDrill: true })}</b> ` : ''}${n ? (_WZ_HOME ? _ledgeStand(n, go) : go === n ? `${stand} und ${come(n)}.` : go ? `${stand}, ${go === 1 ? 'eines' : go} davon ${come(go)}. Gesperrte Bilder bleiben, wo sie sind.` : `${stand}. ${n === 1 ? 'Es ist' : 'Sie sind'} gesperrt und ${n === 1 ? 'bleibt' : 'bleiben'} beim Verschieben an der Wand.`) : 'Zieh ein Bild an die Oberkante, dann steht es darauf.'}${went} ${up ? 'Hängt schon, kein Loch nötig.' : WandShape.noHoles(z) ? (window.WandHome && WandHome.on() && _ledgeSlope(z) ? '' : escHtml(WandShape.noHoles(z))) : WandLedge.screws(z).length ? _wzSay('Die App prüft die Löcher mit.', 'Die Schraublöcher werden mitgeprüft und stehen im Montageplan.') : z.furniture.params.screws && z.furniture.params.screwDownCm != null && (z.furniture.params.screwAt ? !z.furniture.params.screwAt.includes(null) : z.furniture.params.screws === 1 || z.furniture.params.screwEndCm != null) ? _wzSay('Die Löcher passen nicht auf die Bilderleiste und sind nicht geprüft. Miss nach.', 'Die Löcher passen so nicht auf die Leiste und werden nicht geprüft.') : 'Trag alle Masse der Schrauben ein, dann prüft die App auch diese Löcher.'}`;
}
function setZoneBoards(z, n) {
const b = WandFurniture.boardsOf(z.furniture.params, z.height), bottom = z.y + z.height;
z.furniture = WandFurniture.sanitize({ ...z.furniture, params: { ...z.furniture.params, boards: n, boardCm: b.t } });
z.height = Math.min(state.wall.height, z.furniture.params.boardCm + (n - 1) * (b.step || 30));
z.y = Math.max(0, bottom - z.height);
}
function byIdOf() { return Object.fromEntries(_ZONE_FIELDS.map(x => [x[0], x])); }
function _zoneCardFields(z) {
const unit = `(${WandUnits.fieldUnit()})`;
const field = ([f, lbl], v) => `<label><span>${lbl} <span class="zone-unit">${unit}</span></span><input ${WandUnits.compact() ? WandUnits.figureAttrs(v) : `type="number" inputmode="decimal" step="${WandUnits.inputStep()}" value="${WandUnits.formatValue(v, 1)}"`} data-f="${f}"></label>`;
const depth = z.kind === 'furniture' ? field(['depth', 'Tiefe'], z.furniture ? z.furniture.depthCm : Wand3D.DEFAULTS.furnitureDepthCm)
: z.kind === 'niche' ? field(['depth', 'Tiefe'], z.niche.depthCm) : '';
if (z.kind === 'niche') return `<div class="zone-grid">${field(['left', 'Beginnt ab links'], z.x)}${field(['width', 'Breite'], _zoneFieldValue(z, 'width'))}${field(['bottom', 'Unterkante ab Boden'], _zoneFieldValue(z, 'bottom'))}${field(['height', 'Höhe'], _zoneFieldValue(z, 'height'))}${depth}</div>
    <label class="stairs-toggle iez-niche"><input type="checkbox" data-f="pictures"${z.niche.pictures ? ' checked' : ''}> Bilder in der Nische erlauben<small>sonst bleibt sie frei wie ein Fenster</small></label>`;
const byId = byIdOf(), s = WandZones.sides(z, state.wall), door = z.kind === 'door';      // a door reaches the floor: nobody measures it from the ceiling ("Dein Raum" does not either)
return `<div class="zone-grid">${['width', 'height'].map(f => field(byId[f], _zoneFieldValue(z, f))).join('')}${depth}${field(byId.left, s.left)}${field(['right', 'Rechts'], s.right)}${door ? '' : field(['top', s.slope ? 'Bis Schräge' : 'Bis Decke'], s.top)}${field(['bottom', 'Bis Boden'], s.bottom)}${field(['clearance', 'Bildabstand'], z.clearanceCm)}${_furnitureOptions(z)}${_openingOptions(z)}</div>`;
}
function _cableLanesSvg(z) {
const flue = WandZones.flueLane(z, state.wall);
return (flue ? [flue] : WandZones.cableLanes(z, state.wall)).map(l => {
const p = toSvg(l.x, l.y);
return `<rect class="zone-cable${flue ? ' zone-flue' : ''}" data-cable-of="${escHtml(z.id)}" x="${p.x}" y="${p.y}" width="${scale(l.width)}" height="${scale(l.height)}" ` +
`fill="${hexToRgba(flue ? WandZones.FLUE_COLOR : '#f9a825', 0.13)}" stroke="${flue ? WandZones.FLUE_COLOR : '#c77f00'}" stroke-width="1" stroke-dasharray="2 5" opacity="0.9" pointer-events="none"/>`;
}).join('');
}
const _ZONE_FINGER_PX = 44;
function _zoneFinger() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
function _zoneNearest(pt) {
let best = null, bestD = Infinity;
for (const z of WandZones.list(state)) {
const p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height), cx = p.x + w / 2, cy = p.y + h / 2;
const hw = Math.max(w, _ZONE_FINGER_PX) / 2, hh = Math.max(h, _ZONE_FINGER_PX) / 2;
if (Math.abs(pt.x - cx) > hw || Math.abs(pt.y - cy) > hh) continue;
const d = Math.hypot(pt.x - cx, pt.y - cy);
if (d < bestD) { bestD = d; best = z; }
}
return best;
}
const _ZONE_GRIP_FROM_PX = 20;
function _zoneGripsSvg(z, p, w, h, sel, editing) {
const k = WandZones.kindOf(z);
let out = '';
const finger = editing && _zoneFinger();
const A = finger ? { x: p.x + Math.min(0, (w - _ZONE_FINGER_PX) / 2), y: p.y + Math.min(0, (h - _ZONE_FINGER_PX) / 2), w: Math.max(w, _ZONE_FINGER_PX), h: Math.max(h, _ZONE_FINGER_PX) } : { x: p.x, y: p.y, w, h };
if (finger && (A.w > w || A.h > h)) out += `<rect class="zone-hit" data-zone-id="${escHtml(z.id)}" x="${A.x}" y="${A.y}" width="${A.w}" height="${A.h}" fill="transparent"/>`;
if (editing && sel && !(_aboutRoom() && Math.min(w, h) < _ZONE_GRIP_FROM_PX)) {
const hs = finger ? 14 : 9, unseen = !!(window.WandHome && WandHome.on());      // Zuhause: a soft glow marks what is chosen, the corners are only felt (job 112)
if (!unseen && finger && (A.w > w || A.h > h)) out += `<rect class="zone-box" x="${A.x}" y="${A.y}" width="${A.w}" height="${A.h}" fill="none" stroke="${k.color}" stroke-width="1" stroke-dasharray="3 3" pointer-events="none"/>`;
for (const [hid, hx, hy] of [['nw', A.x, A.y], ['ne', A.x + A.w, A.y], ['sw', A.x, A.y + A.h], ['se', A.x + A.w, A.y + A.h]]) {
if (finger || unseen) {
const G = finger ? _ZONE_FINGER_PX : 16, inn = 8, gx = hid.includes('e') ? hx - inn : hx - G + inn, gy = hid.includes('s') ? hy - inn : hy - G + inn;
out += `<rect class="zone-grip${unseen ? ` zone-handle-${hid}` : ''}" data-zone-handle="${hid}" data-zone-id="${escHtml(z.id)}" x="${gx}" y="${gy}" width="${G}" height="${G}" fill="transparent"/>`;
}
if (!unseen) out += `<rect class="zone-handle zone-handle-${hid}" data-zone-handle="${hid}" data-zone-id="${escHtml(z.id)}" ` +
`x="${hx - hs / 2}" y="${hy - hs / 2}" width="${hs}" height="${hs}" rx="${finger ? 3 : 0}" fill="#fff" stroke="${k.color}" stroke-width="1.5"${finger ? ' pointer-events="none"' : ''}/>`;
}
}
return out;
}
function _zoneKeySvg(z, p, w, h, sel) {
const fixed = _isFixed(z);                                                // Enter only says where it is changed: no choice, nothing to be pressed
return `<rect class="zone-key" data-key-for="${escHtml(z.id)}" tabindex="0" role="button"${fixed ? '' : ` aria-pressed="${sel}"`} x="${p.x}" y="${p.y}" width="${w}" height="${h}" fill="none" pointer-events="none" aria-label="${escHtml(fixed ? `${z.label}, gehört zum Raum` : `${z.label}, ${WandUnits.formatDimensions(z.width, z.height)}`)}"/>`;
}
const _ZONE_ORDER = ['niche', 'outlet', 'switch', 'window', 'door', 'furniture'];      // a niche is part of the wall: behind everything
function _zoneGlow(z, p, w, h, name) {
if (!window.WandGlow) return { svg: '', behind: false };
const own = z.kind === 'furniture' || z.kind === 'window' ? WandFurniture.shapeSvg(z, p.x, p.y, w, h) : '';
return { svg: WandGlow.thing({ x: p.x, y: p.y, w, h }, name, own), behind: !!own };
}
function _roomZonesSvg(zones) {
const sel = WandRoomPage.thing(), coloured = WandRoomPage.coloured(), body = !coloured || WandRoomPage.column();      // upright nothing is pulled at its colour: without a body a finger there pushes the wall (touch.js)
let out = `<g class="wall-zones"><g pointer-events="none">${zones.map(_cableLanesSvg).join('')}</g>`, glow = '', top = '';
for (const z of WandRoomPage.order(zones)) {
const p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height), rect = `x="${p.x}" y="${p.y}" width="${w}" height="${h}"`;
const shine = z === sel ? _zoneGlow(z, p, w, h, 'thing') : null;
if (shine && shine.behind) out += shine.svg; else if (shine) glow = shine.svg;
out += `<g pointer-events="none">${WandRoomPage.thingSvg(z, p.x, p.y, w, h)}</g>`;
if (!WandZones.builtIn(z)) continue;
if (z !== sel) { out += `<rect class="zone-tap" data-zone-tap="${escHtml(z.id)}" ${rect} fill="transparent"/>`; top += _zoneKeySvg(z, p, w, h, false); continue; }
const r = z.clearanceCm > 0 ? WandZones.clipToWall(WandZones.expanded(z), state.wall) : null;
if (r && !coloured && WandHome.shows('keep')) { const q = toSvg(r.x, r.y); top += `<rect class="zone-clear" pointer-events="none" x="${q.x}" y="${q.y}" width="${scale(r.width)}" height="${scale(r.height)}" fill="none" stroke-width="1" stroke-dasharray="4 3"/>`; }
top += (body ? `<rect class="wall-zone" data-zone-id="${escHtml(z.id)}" ${rect} fill="transparent"/>` : '') + _zoneKeySvg(z, p, w, h, true) + (body ? _zoneGripsSvg(z, p, w, h, !WandRoomPage.held(z.id, 'size') && !coloured, true) : '');      // measured: a body for the finger, no corners
}
return out + glow + top + '</g>';
}
function _homeZonesSvg(zones) {
if (_inRoom()) return _roomZonesSvg(zones);
const calm = WandHome.calm(), selId = (_zoneChosen() || {}).id;
const seen = z => _ZONE_ORDER.includes(z.kind);
const holes = !calm ? []
: [...WandZones.framesForCheck(state.frames), ...(window.WandLedge ? WandLedge.asFrames(state) : [])].flatMap(f => f.drillPoints);
const hit = z => holes.some(p => WandZones.nearCable([z], state.wall, p.x, p.y, WandZones.HOLE_TOL_CM) || WandZones.nearFlue([z], state.wall, p.x, p.y, WandZones.HOLE_TOL_CM));
let out = `<g class="wall-zones"><g pointer-events="none">${zones.filter(z => !calm || z.id === selId || hit(z)).map(_cableLanesSvg).join('')}</g>`;
const shown = zones.filter(z => seen(z) || !calm || z.id === selId).sort((a, b) => _ZONE_ORDER.indexOf(a.kind) - _ZONE_ORDER.indexOf(b.kind));
let top = '', glow = '';
for (const z of shown) {
const k = WandZones.kindOf(z), p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height), sel = z.id === selId;
const r = z.clearanceCm > 0 && (!seen(z) || (sel && (!calm || WandHome.shows('keep')))) ? WandZones.clipToWall(WandZones.expanded(z), state.wall) : null;
if (r) {
const q = toSvg(r.x, r.y);
top += `<rect class="zone-clear" pointer-events="none" x="${q.x}" y="${q.y}" width="${scale(r.width)}" height="${scale(r.height)}" fill="none" stroke="${k.color}" stroke-width="1" stroke-dasharray="4 3" opacity="0.75"/>`;
}
if (sel || z.id === _zoneSaid) {                                      // said: the message on screen is about this one
const g = _zoneGlow(z, p, w, h, sel ? 'thing' : 'said');
if (g.behind) out += g.svg; else glow += g.svg;
}
if (seen(z)) out += `<g class="zone-look" data-look="${escHtml(z.id)}" pointer-events="none">${z.kind === 'niche' ? WandShape.nicheSvg(p.x, p.y, w, h) : WandFurniture.frontSvg(z, p.x, p.y, w, h)}</g>`;
if (sel) top += `<rect class="wall-zone" data-zone-id="${escHtml(z.id)}" x="${p.x}" y="${p.y}" width="${w}" height="${h}" fill="${seen(z) ? 'transparent' : hexToRgba(k.color, 0.16)}" stroke="${seen(z) ? 'none' : k.color}" stroke-width="1.2"/>`;      // no ring: it glows (home-glow.js)
else out += `<rect class="zone-tap" data-zone-tap="${escHtml(z.id)}" x="${p.x}" y="${p.y}" width="${w}" height="${h}" fill="${seen(z) ? 'transparent' : hexToRgba(k.color, 0.16)}" stroke="${seen(z) ? 'none' : k.color}" stroke-width="1.2"/>`;
if (!seen(z)) top += `<text x="${p.x + 4}" y="${h >= 19 ? p.y + 14 : p.y - 4}" font-size="11" font-family="system-ui" fill="${k.color}" font-weight="600" pointer-events="none">${escHtml(z.label)}</text>`;
if (state.showDrillPoints && screwsShown(z)) for (const s of _noHoles(z) ? [] : WandLedge.screws(z)) {
const q = toSvg(s.x, s.y);
top += `<path class="ledge-screw" d="M${q.x - 4} ${q.y}h8M${q.x} ${q.y - 4}v8" fill="none" stroke="#e63946" stroke-width="1.5" pointer-events="none"/>`;
}
top += _zoneKeySvg(z, p, w, h, sel) + (sel ? _zoneGripsSvg(z, p, w, h, !(WandZones.builtIn(z) && WandRoomPage.held(z.id, 'size')), true) : '');
}
return out + glow + top + '</g>';
}
function screwsShown(z) { return !(window.WandHome && WandHome.on() && WandHome.calm()) || (getEditMode() === 'zones' && state.ui.selectedZoneId === z.id); }
function renderZonesSvg() {
const zones = WandZones.list(state);
if (!zones.length) return '';
if (window.WandHome && WandHome.on()) return _homeZonesSvg(zones);
const selId = state.ui && state.ui.selectedZoneId;
const editing = getEditMode() === 'zones';
let out = `<g class="wall-zones"${editing ? '' : ' pointer-events="none"'}>` + zones.map(_cableLanesSvg).join('');
for (const z of zones) {
const k = WandZones.kindOf(z);
const p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height);
const sel = z.id === selId;
const r = z.clearanceCm > 0 ? WandZones.clipToWall(WandZones.expanded(z), state.wall) : null;
if (r) {
const q = toSvg(r.x, r.y);
out += `<rect x="${q.x}" y="${q.y}" width="${scale(r.width)}" height="${scale(r.height)}" fill="none" ` +
`stroke="${k.color}" stroke-width="1" stroke-dasharray="4 3" opacity="0.75"/>`;
}
let fill = hexToRgba(k.color, 0.16);
if (k.blocks === 'drill') {
const pid = `zone-hatch-${escHtml(z.id)}`;
out += `<defs><pattern id="${pid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
`<rect width="8" height="8" fill="${hexToRgba(k.color, 0.12)}"/>` +
`<line x1="0" y1="0" x2="0" y2="8" stroke="${k.color}" stroke-width="2" opacity="0.55"/></pattern></defs>`;
fill = `url(#${pid})`;
}
out += `<rect class="wall-zone" data-zone-id="${escHtml(z.id)}" x="${p.x}" y="${p.y}" width="${w}" height="${h}" ` +
`fill="${fill}" stroke="${k.color}" stroke-width="${sel ? 2.5 : 1.2}"/>`;
const fs = 11;
const inside = h >= fs + 8 && w >= Math.min(140, z.label.length * fs * 0.6 + 8);
const ty = inside ? p.y + fs + 3 : p.y - 4;
out += `<text x="${p.x + 4}" y="${ty}" font-size="${fs}" font-family="system-ui" fill="${k.color}" ` +
`font-weight="${sel ? 700 : 600}" pointer-events="none">${escHtml(z.label)}</text>`;
if (state.showDrillPoints) for (const s of _noHoles(z) ? [] : WandLedge.screws(z)) {
const q = toSvg(s.x, s.y);
out += `<path class="ledge-screw" d="M${q.x - 4} ${q.y}h8M${q.x} ${q.y - 4}v8" fill="none" stroke="#e63946" stroke-width="1.5" pointer-events="none"/>`;
}
out += _zoneGripsSvg(z, p, w, h, sel, editing);
}
return out + '</g>';
}
function renderZoneDimsSvg() {
if (window.WandFocus && WandHome.on() && WandHome.calm()) return '';      // Zuhause: home-focus.js
const z = _zoneChosen();
if (!z) return '';
const W = state.wall.width, H = state.wall.height;
const color = WandZones.kindOf(z).color;
const fmt = cm => WandUnits.screenLength(Math.max(0, cm));                 // Zuhause, Gratis: whole cm (units.js)
const midX = z.x + z.width / 2, midY = z.y + z.height / 2;
let out = '<g class="zone-dims" pointer-events="none" font-family="system-ui" font-size="11">';
const label = (cm, at, kind, c) => {
const text = fmt(cm);
const w = text.length * 6.2 + 10, h = 16;
return `<g class="zone-dim-label" data-dim="${kind}">` +
`<rect x="${at.x - w / 2}" y="${at.y - h / 2}" width="${w}" height="${h}" rx="3" fill="#fff" stroke="${c}" stroke-width="1"/>` +
`<text x="${at.x}" y="${at.y + 4}" text-anchor="middle" fill="${c}" font-weight="600">${escHtml(text)}</text></g>`;
};
const dist = (kind, x1, y1, x2, y2) => {
if (Math.abs(x2 - x1) + Math.abs(y2 - y1) < 0.05) return '';
const a = toSvg(x1, y1), b = toSvg(x2, y2), t = 4;
const vert = x1 === x2;
const tick = p => vert ? `<line x1="${p.x - t}" y1="${p.y}" x2="${p.x + t}" y2="${p.y}" stroke="#495057"/>`
: `<line x1="${p.x}" y1="${p.y - t}" x2="${p.x}" y2="${p.y + t}" stroke="#495057"/>`;
return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#495057" stroke-width="1" stroke-dasharray="4 3"/>` +
tick(a) + tick(b) + label(vert ? Math.abs(y2 - y1) : Math.abs(x2 - x1), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, kind, '#343a40');
};
out += dist('left', 0, midY, z.x, midY);
out += dist('right', z.x + z.width, midY, W, midY);
out += dist('top', midX, 0, midX, z.y);
out += dist('bottom', midX, z.y + z.height, midX, H);
const top = toSvg(midX, z.y), right = toSvg(z.x + z.width, midY);
out += label(z.width, { x: top.x, y: top.y }, 'width', color);
out += label(z.height, { x: right.x, y: right.y }, 'height', color);
return out + '</g>';
}
const _ZONE_MIN_CM = 1;
const _ZONE_SNAP_PX = 8;
function _zoneRound(v) { return Math.round(v * 10) / 10; }
function _zoneRoundMoved(v, was) { return v === was ? was : _zoneRound(v); }
function _zoneSnap(v, targets, tol) {
for (const t of targets) if (Math.abs(v - t) <= tol) return t;
return v;
}
function zoneDragRect(orig, handle, dx, dy, wall, tol = 0) {
const W = wall.width, H = wall.height;
if (!handle) {
let x = Math.min(Math.max(0, orig.x + dx), Math.max(0, W - orig.width));
let y = Math.min(Math.max(0, orig.y + dy), Math.max(0, H - orig.height));
x = _zoneSnap(x, [0, W - orig.width], tol);
y = _zoneSnap(y, [0, H - orig.height], tol);
return { x: _zoneRoundMoved(x, orig.x), y: _zoneRoundMoved(y, orig.y), width: orig.width, height: orig.height };
}
let left = orig.x, top = orig.y, right = orig.x + orig.width, bottom = orig.y + orig.height;
const L = Math.min(0, left), T = Math.min(0, top), R = Math.max(W, right), B = Math.max(H, bottom);      // an edge outside a wall typed too small goes no further out, and does not jump in: wider would become 1 cm (MR-3)
if (handle.includes('w')) left = Math.min(Math.max(L, _zoneSnap(left + dx, [0], tol)), right - _ZONE_MIN_CM);
if (handle.includes('e')) right = Math.max(Math.min(R, _zoneSnap(right + dx, [W], tol)), left + _ZONE_MIN_CM);
if (handle.includes('n')) top = Math.min(Math.max(T, _zoneSnap(top + dy, [0], tol)), bottom - _ZONE_MIN_CM);
if (handle.includes('s')) bottom = Math.max(Math.min(B, _zoneSnap(bottom + dy, [H], tol)), top + _ZONE_MIN_CM);
const right0 = orig.x + orig.width, bottom0 = orig.y + orig.height, size = v => Math.round(v * 1e4) / 1e4;
left = _zoneRoundMoved(left, orig.x); top = _zoneRoundMoved(top, orig.y); right = _zoneRoundMoved(right, right0); bottom = _zoneRoundMoved(bottom, bottom0);
return { x: left, y: top, width: left === orig.x && right === right0 ? orig.width : size(right - left), height: top === orig.y && bottom === bottom0 ? orig.height : size(bottom - top) };
}
function _zoneRect(z, orig, handle, dx, dy, tol = 0) {
if (!_doorStays(z)) return zoneDragRect(orig, handle, dx, dy, state.wall, tol);
const up = !!handle && handle.includes('n'), r = zoneDragRect(orig, handle && handle.replace('s', ''), dx, up ? dy : 0, state.wall, tol);
if (up) r.height = Math.round((orig.y + orig.height - r.y) * 1e4) / 1e4; else { r.y = orig.y; r.height = orig.height; }
return r;
}
function _doorStays(z) { return _aboutRoom() && z.kind === 'door'; }
function _zoneAt(pt) {
const pad = _zoneFinger() ? _ZONE_FINGER_PX : 24, selId = (_zoneChosen() || {}).id;
if (_inRoom()) return !WandRoomPage.tinted() ? _zoneAtInRoom(pt, pad) : null;
let all = WandZones.list(state).filter(z => _ZONE_ORDER.includes(z.kind) || !WandHome.calm() || z.id === selId).map(z => {
const p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height), dx = Math.abs(pt.x - p.x - w / 2), dy = Math.abs(pt.y - p.y - h / 2);
return { z, d: Math.hypot(dx, dy), inside: dx <= w / 2 && dy <= h / 2, near: dx <= Math.max(w, pad) / 2 && dy <= Math.max(h, pad) / 2 };
});
if (all.some(q => q.inside && q.z.kind === 'furniture' && !WandZones.builtIn(q.z))) all = all.filter(q => !WandZones.builtIn(q.z));
const first = list => (list.sort((a, b) => a.d - b.d)[0] || {}).z || null, small = q => q.z.kind === 'outlet' || q.z.kind === 'switch';
return first(all.filter(q => small(q) && q.near)) || (all.find(q => q.inside && q.z.id === selId) || {}).z
|| (all.filter(q => q.inside).sort((a, b) => _ZONE_ORDER.indexOf(b.z.kind) - _ZONE_ORDER.indexOf(a.z.kind))[0] || {}).z || first(all.filter(q => q.near));
}
function _zoneAtInRoom(pt, pad) {
const near = WandZones.list(state).filter(z => WandZones.builtIn(z)).map(z => {
const p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height), dx = Math.abs(pt.x - p.x - w / 2), dy = Math.abs(pt.y - p.y - h / 2);
return { z, d: Math.hypot(dx, dy), area: z.width * z.height, tiny: w < pad && h < pad, near: dx <= Math.max(w, pad) / 2 && dy <= Math.max(h, pad) / 2 };
}).filter(q => q.near);
const tiny = near.filter(q => q.tiny).sort((a, b) => a.d - b.d)[0];
return (tiny || near.sort((a, b) => a.area - b.area || a.d - b.d)[0] || {}).z || null;
}
function _homeZonePress(e) {
if (e.button !== 0 || (window.WandSelect && WandSelect.on)) return false;
if (e.target.closest('[data-wall-size]')) return false;                       // the wall's own figure lies over whatever is there (room-page.js)
if (_inRoom()) { if (WandRoomPage.tinted()) return false; WandRoomPage.take(); const a = document.activeElement; if (a && a !== document.body) a.blur(); }      // a figure half typed in the sheet counts first; then the arrow keys are for the wall, whatever had the focus before
else if (_aboutRoom()) { WandRoomPage.take(); const a = document.activeElement; if (a && a !== document.body) a.blur(); }
if (_inRoom() && WandRoomPage.seeking() && WandRoomPage.seekPress(e)) return true;      // a stud is looked for: the whole wall is for its line
const grip = e.target.closest('[data-zone-handle]'), z = grip || e.target.closest('[data-frame-id]') ? null : _zoneAt(getSvgPoint(e));
const built = _inRoom() || (!!window.WandRoomPage && WandRoomPage.hosts() && !e.target.closest('[data-frame-id], .gap-label-click') && !e.shiftKey && !e.altKey);      // a picture, and the figure beside it, come first
if (built && !grip && WandRoomPage.railAt(getSvgPoint(e), z)) return WandRoomPage.railPress(e);      // the rail is no zone (room-page.js)
if (built && !grip && !z && WandRoomPage.stairsAt(getSvgPoint(e))) return WandRoomPage.stairsPress(e);      // nor are the stairs; a door on the landing comes first
const sel = _zoneChosen();
if (sel && z === sel && _inRoom() && WandRoomPage.coloured()) {            // at its colour it is not moved; in the column, where all parts are to be seen, a press on it leads back to its figures
if (!WandRoomPage.column()) return false;
WandRoomPage.showPart('mass', true);
}
if (sel && (grip || z === sel) && _aboutRoom() && WandRoomPage.held(sel.id, grip ? 'size' : 'place')) {      // it is measured, so it stays; a pull says so (onZoneMouseMove)
e.preventDefault();
state.zonePress = { id: sel.id, held: true, x: e.clientX, y: e.clientY };
return true;
}
if (sel && (grip || z === sel)) {
e.preventDefault();
const pt = getSvgPoint(e);
state.zoneDrag = { id: sel.id, handle: grip ? grip.dataset.zoneHandle : null, start: toWall(pt.x, pt.y),
orig: { x: sel.x, y: sel.y, width: sel.width, height: sel.height }, moved: false };
return true;
}
if (z && !e.shiftKey && !e.altKey) { state.zonePress = { id: z.id, x: e.clientX, y: e.clientY }; return _zoneFinger(); }      // with a mouse a pull from here still draws the frame around pictures
if (sel || getEditMode() === 'zones') setEditMode('frames');
else if (_inRoom() || _aboutRoom()) WandRoomPage.unpick();                                  // beside everything: the rail, too
return false;
}
function onZoneSvgMouseDown(e) {
state.zonePress = null;
if (window.WandHome && WandHome.on()) return _homeZonePress(e);
if (getEditMode() !== 'zones' || e.button !== 0) return false;
e.preventDefault();
const el = e.target.closest('[data-zone-id]');
if (!el) { selectZone(null); return true; }
let z = WandZones.list(state).find(x => x.id === el.dataset.zoneId);
if (z && !el.dataset.zoneHandle && _zoneFinger()) z = _zoneNearest(getSvgPoint(e)) || z;
if (!z) return true;
selectZone(z.id);
const pt = getSvgPoint(e);
state.zoneDrag = {
id: z.id, handle: el.dataset.zoneHandle || null,
start: toWall(pt.x, pt.y), orig: { x: z.x, y: z.y, width: z.width, height: z.height }, moved: false,
};
return true;
}
function onZoneMouseMove(e) {
if (state.zonePress && Math.hypot(e.clientX - state.zonePress.x, e.clientY - state.zonePress.y) >= 3) {
const held = state.zonePress.held;
state.zonePress = null;
if (held && _aboutRoom()) WandRoomPage.no();                // a pull at a thing; a finger that moves the wall never comes here (touch.js)
}
const d = state.zoneDrag;
if (!d) return false;
if (d.rail) return WandRoomPage.railMove(e);
if (d.stairs) return WandRoomPage.stairsMove(e);
if (d.seek) return WandRoomPage.seekMove(e);
if (d.pull) return true;                                                  // a figure is pulled in the sheet (figure-pull.js), not the thing on the wall
const z = WandZones.list(state).find(x => x.id === d.id);
if (!z) { state.zoneDrag = null; return false; }
const pt = getSvgPoint(e);
const w = toWall(pt.x, pt.y);
const dx = w.x - d.start.x, dy = w.y - d.start.y;
if (!d.moved && Math.hypot(scale(dx), scale(dy)) < 3) return true;   // click, not drag
d.moved = true;
if (WandMagnet.on() && !d.handle) {
const r = _zoneRect(z, d.orig, null, dx, dy), stays = _doorStays(z);
const on = (state.ui && state.ui._ledge) || {};                      // pictures on a ledge go with it: they must not pull it
if (isSnapEnabled() && !e.altKey) {
const p = WandMagnet.pullZone(z, r.x, r.y, Object.keys(on).filter(id => on[id].ledge === z.id), d.orig);
r.x = _zoneRoundMoved(p.x, r.x); if (!stays) r.y = _zoneRoundMoved(p.y, r.y);
state.snapGuides = { x: p.guideX, y: stays ? null : p.guideY };
state.smartSpacing.currentSuggestions = stays ? p.suggestions.filter(s => s.direction !== 'vertical') : p.suggestions;
_snapSignal();
} else WandMagnet.clear();
Object.assign(z, r);
} else if (_aboutRoom()) {                                                 // a corner in "Dein Raum": it clicks onto the other things, too; Alt lets go of everything
const free = !isSnapEnabled() || e.altKey, r = _zoneRect(z, d.orig, d.handle, dx, dy, free ? 0 : _ZONE_SNAP_PX / scale(1));
WandMagnet.clear();
if (!free) { const g = WandMagnet.pullCorner(z, r, d.handle, _doorStays(z)); state.snapGuides = { x: g.guideX, y: g.guideY }; _snapSignal(); }
Object.assign(z, r);
} else Object.assign(z, _zoneRect(z, d.orig, d.handle, dx, dy, _ZONE_SNAP_PX / scale(1)));
if (window.WandLedge) WandLedge.follow(state);
render();
renderZonesPanel();   // the panel's numbers follow too
renderZoneInspector();
return true;
}
let _zoneSaid = null;      // the built-in thing the message on screen is about: it glows as long as the message stands, and so does "Raum"
const _ZONE_ROOM_SAYS = { window: 'Das Fenster gehört zum Raum.', door: 'Die Tür gehört zum Raum.', outlet: 'Die Steckdose gehört zum Raum.', switch: _wzSay('Der Schalter gehört zum Raum.', 'Der Lichtschalter gehört zum Raum.'), niche: 'Die Nische gehört zum Raum.',
lavabo: 'Das Lavabo gehört zum Raum.', heizkoerper: 'Der Heizkörper gehört zum Raum.', cheminee: 'Das Cheminée gehört zum Raum.', 'no-drill': 'Die Fläche „Nicht bohren“ gehört zum Raum.', custom: 'Die Fläche „Frei halten“ gehört zum Raum.' };
function _builtInTap(z, keys = false) {
if (getEditMode() === 'zones') setEditMode('frames');
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
WandImagePool.showUndoToast(_ZONE_ROOM_SAYS[z.kind === 'furniture' ? z.furniture.model : z.kind], () => {
WandRoomPage.enter('ein', z.id);
}, 5000, 'Im Raum ändern');
_zoneSaid = z.id;
const step = document.getElementById('btn-step-room');
if (step) step.classList.add('is-meant');
const button = document.querySelector('#wand-toast-pool .wand-pool-toast-action'), back = () => document.querySelector(`#wall-svg .zone-key[data-key-for="${CSS.escape(z.id)}"]`)?.focus({ preventScroll: true });
button.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); WandImagePool._toastDismiss(); back(); } });
WandImagePool._toastGone = () => {
if (keys && document.activeElement === button) back();
_zoneSaid = null; if (step) step.classList.remove('is-meant'); document.querySelector('#wall-svg [data-glow="said"]')?.remove();      // no new drawing: a finger may be on the wall
};
render();
if (keys) button.focus({ preventScroll: true });
}
function zoneSaidCheck() {
if (_zoneSaid && !WandZones.list(state).some(z => z.id === _zoneSaid)) WandImagePool._toastDismiss();
}
function onZoneMouseUp() {
if (state.zonePress) {
const { id, rail, stairs } = state.zonePress;
state.zonePress = null; state.marquee = null;
document.getElementById('svg-wrapper')?.classList.remove('is-marquee');
if (rail) { WandRoomPage.chooseRail(); return true; }
if (stairs) { WandRoomPage.chooseStairs(); return true; }
const z = WandZones.list(state).find(x => x.id === id);
if (_isFixed(z)) { _builtInTap(z); return true; }
selectZone(id);
return true;
}
const d = state.zoneDrag;
if (!d) return false;
if (d.rail) return WandRoomPage.railUp();
if (d.stairs) return WandRoomPage.stairsUp();
if (d.seek) return WandRoomPage.seekUp();
if (d.pull) return true;
state.zoneDrag = null;
WandMagnet.clear();
if (d.moved) { const z = WandZones.list(state).find(x => x.id === d.id); if (z) WandZones.dragged(z, d.orig, state.wall); _commitZones(); } else renderZonesPanel();
if (_aboutRoom()) {
const z = WandZones.list(state).find(x => x.id === d.id), at = !d.moved && d.handle && _zoneAt(toSvg(d.start.x, d.start.y));
if (d.moved && z) WandRoomPage.said(z, d.orig);
else if (at && at !== z) selectZone(at.id);                 // a tap on a corner's 44 px that lie over a neighbour means the neighbour
}
return true;
}
function cancelZoneDrag() {
const d = state.zoneDrag, z = d && WandZones.list(state).find(x => x.id === d.id);
if (state.zonePress && state.zonePress.seek) state.zonePress = null;        // a second finger: no tap
if (!d) return;
if (d.corner) { WandCorners.cancel(); return; }
if (d.pull) { WandPull.cancel(); return; }
if (d.seek) WandRoomPage.seekBack(d);
if (d.rail) state.wall.hanging = { ...WandRail.get(state), railYCm: d.orig };
if (d.stairs) Object.assign(state.wall.staircase, d.orig);
if (z) Object.assign(z, d.orig);
if (window.WandLedge) WandLedge.follow(state);
state.zoneDrag = null;
WandMagnet.clear();
render();
if (_aboutRoom()) WandRoomPage.draw();                                    // its figures go back, too
}
function _onZoneKeyDown(e) {
const t = e.target, home = !!(window.WandHome && WandHome.on());
if (state.zoneDrag && (e.key.startsWith('Arrow') || e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); e.stopImmediatePropagation(); return; }      // in the middle of a pull, on the wall or at a figure: a pull is one step
if (_aboutRoom() && t && t.matches && !t.matches('body, #wall-svg, .zone-key, .frame-key')) return;      // "Dein Raum": a tab, a button, a colour, or on the wall a corner or the neighbour wall has the focus, so its keys are not for the chosen thing (Escape: room-page.js)
if (_inRoom() && WandRoomPage.tinted()) return;
if (_inRoom() && WandRoomPage.coloured() && !((e.key === 'Enter' || e.key === ' ') && t && t.matches && t.matches('.zone-key'))) return;      // at its colour nothing is moved or taken away by a key; another thing, the rail, the stairs are chosen as with a tap
if (!_inRoom() && _aboutRoom() && WandRoomPage.part === 'farbe' && WandBlatt.level() === 'page' && (e.key.startsWith('Arrow') || e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); e.stopImmediatePropagation(); return; }      // the same for a guest at its colour
if (_inRoom() && WandRoomPage.seekKey(e)) return;                                      // the line that looks for a stud
if (home && (_inRoom() || WandRoomPage.hosts()) && (WandRoomPage.railKey(e) || WandRoomPage.stairsKey(e))) return;       // the rail or the stairs have the focus, or are chosen
if (home && t && t.closest && t.closest('.frame-key')) return;                       // a picture has the focus: its own keys
const key = t && t.closest && t.closest('.zone-key'), fixed = key && WandZones.list(state).find(x => x.id === key.dataset.keyFor && _isFixed(x));
const del = e.key === 'Delete' || e.key === 'Backspace', own = e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow') || del;      // the keys a thing with the focus takes for itself
if (getEditMode() !== 'zones' && !fixed && !(home && key && own)) return;
if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
if (fixed && (e.key.startsWith('Arrow') || del)) {      // part of the room: these do nothing, and none goes on to a chosen picture (app.js), also not with Ctrl or Cmd
if (!e.metaKey && !e.ctrlKey) e.preventDefault();
e.stopImmediatePropagation();
return;
}
if (e.metaKey || e.ctrlKey) return;   // undo / redo etc. stay global
if (window.WandDialogs && WandDialogs.overWall()) return;
const open = el => el && getComputedStyle(el).display !== 'none';
if ([...document.querySelectorAll('.print-overlay, .nudge-modal-overlay, .inline-edit-overlay')].some(open)) return;
if (fixed && (e.key === 'Enter' || e.key === ' ')) {
e.preventDefault(); e.stopImmediatePropagation();
_builtInTap(fixed, true);
return;
}
if (getEditMode() !== 'zones' && !own) return;
let fresh = false;
if (key && own && (getEditMode() !== 'zones' || key.dataset.keyFor !== (state.ui && state.ui.selectedZoneId))) {
fresh = true;
e.preventDefault(); e.stopImmediatePropagation();
selectZone(key.dataset.keyFor);
if (e.key === 'Enter' || e.key === ' ') return;
} else if (key && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
const z = WandZones.list(state).find(x => x.id === (state.ui && state.ui.selectedZoneId));
if (e.key === 'Escape') {
e.preventDefault(); e.stopImmediatePropagation();
if (state.zoneDrag) {
cancelZoneDrag();
return;
}
setEditMode('frames');
return;
}
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
if (arrows[e.key]) {
e.preventDefault(); e.stopImmediatePropagation();
if (!z) return;
const step = e.shiftKey ? 10 : 1, [ax, ay] = arrows[e.key], was = { x: z.x, y: z.y, width: z.width, height: z.height };
if (e.altKey) Object.assign(z, _zoneRect(z, was, ax ? 'e' : 'n', ax * step, ay * step));
else Object.assign(z, _zoneRect(z, was, null, ax * step, ay * step));
WandZones.dragged(z, was, state.wall);
_commitZones();
if (_aboutRoom()) WandRoomPage.said(z, was);
return;
}
if (del) {
e.preventDefault(); e.stopImmediatePropagation();   // never deletes frames in this mode
if (fresh) return;
if (z && window.WandHome && WandHome.on()) { deleteZone(z.id); WandImagePool.showUndoToast(_wzSay(`„${z.label}“ gelöscht.`, `„${z.label}“ ist weg.`), () => undo(), 7000); }      // H5: back with one tap
else if (z) WandDialogs.confirm(`„${z.label}“ löschen?`, { ok: 'Löschen', danger: true }, () => deleteZone(z.id));
}
}
function _zoneKindOptions(selected) {
return WandZones.KIND_IDS.map(id =>
`<option value="${id}"${id === selected ? ' selected' : ''}>${escHtml(WandZones.KINDS[id].label)}</option>`).join('');
}
function _cableOptions(z) {
const flue = WandZones.isFlue(z), now = flue && z.cables !== 'none' ? 'vertical' : z.cables || 'vertical';      // "both", said about a lamp before, means one flue
return Object.entries(flue ? WandZones.FLUES : WandZones.CABLES).map(([id, label]) =>
`<option value="${id}"${id === now ? ' selected' : ''}>${label}</option>`).join('');
}
function _zoneFieldValue(z, field) {
if (field === 'left') return z.x;
if (field === 'bottom') return state.wall.height - (z.y + z.height);
if (field === 'width') return z.width;
if (field === 'height') return z.height;
if (field === 'clearance') return z.clearanceCm;
return '';
}
const _ZONE_FIELDS = [
['left', 'Links'], ['bottom', 'Über Boden'], ['width', 'Breite'], ['height', 'Höhe'], ['clearance', 'Abstand'],
];
function _zoneHitCounts() {
const counts = { cables: {}, body: {}, off: {} };
if (!window.WandChecks) return counts;
for (const c of WandChecks.evaluate(state).implicit) {
if (c.check === 'cable-lanes' || c.check === 'flue-lanes') for (const f of c.failures) counts.cables[f.zoneId] = (counts.cables[f.zoneId] || 0) + f.holes;
if (c.check !== 'zones-frames' && c.check !== 'zones-drill') continue;
for (const f of c.failures) { const to = c.check !== 'zones-drill' || f.at === 'near' ? counts : f.at === 'off' ? counts.off : counts.body; to[f.zoneId] = (to[f.zoneId] || 0) + (f.holes || 1); }
}
return counts;
}
function renderZonesPanel() {
const list = document.getElementById('zone-list');
if (!list) return;
const zones = WandZones.list(state);
const held = getEditMode() === 'zones' && zones.find(z => z.id === state.ui.selectedZoneId);
if (_isFixed(held)) selectZone(held.id);                                  // put in or made part of the room in this list, or by a step back: the wall lets go of it, its row stays marked
const selId = state.ui && state.ui.selectedZoneId;
if (!zones.length) {
list.innerHTML = `<li class="zone-empty">${_wzSay('Noch nichts da. Trag Möbel, Fenster oder Steckdosen ein, dann prüft die App den Abstand.', 'Keine Sperrzonen. Möbel, Fenster oder Steckdosen hier eintragen, damit Bilder und Bohrlöcher Abstand halten.')}</li>`;
return;
}
if (list.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
const hits = _zoneHitCounts();
const unit = WandUnits.unitLabelParen();
list.innerHTML = zones.map(z => {
const k = WandZones.kindOf(z);
const n = hits[z.id] || 0;
const what = k.reach ? 'Konflikt' : k.blocks === 'drill' ? 'Bohrpunkt' : 'Rahmen';
const soft = z.kind === 'furniture' && WandChecks.onlyWarns();             // Zuhause: it is only said
const hit = n ? `<div class="zone-status zone-status-${soft ? 'warn' : 'fail'}">${WandIcons.svg(soft ? 'warning' : 'close', soft ? 13 : 12)} ${_wzSay(k.blocks === 'drill' ? (n > 1 ? `${n} Löcher liegen hier` : '1 Loch liegt hier') : `${n > 1 ? `${n} Bilder liegen` : '1 Bild liegt'} ${k.blocks === 'edge' ? 'über dem Rand' : 'hier'}`, `${n} ${what}${n > 1 ? (k.blocks === 'drill' ? 'e' : '') : ''} ${k.blocks === 'edge' ? 'über dem Rand' : 'in der Zone'}`)}</div>` : '';
const near = hits.cables[z.id] ? `<div class="zone-status zone-status-warn">${WandIcons.svg('warning', 13)} ${_wzSay(`${hits.cables[z.id] > 1 ? `${hits.cables[z.id]} Löcher liegen` : '1 Loch liegt'} ${WandZones.isFlue(z) ? 'vor dem Kaminzug' : 'bei der Leitung'}`, `${hits.cables[z.id]} ${hits.cables[z.id] > 1 ? 'Bohrpunkte' : 'Bohrpunkt'} ${WandZones.isFlue(z) ? 'vor dem Kaminzug' : 'bei der Leitung'}`)}</div>` : '';
const inside = hits.body[z.id] ? `<div class="zone-status zone-status-fail">${WandIcons.svg('close', 12)} ${_wzSay(hits.body[z.id] > 1 ? `${hits.body[z.id]} Löcher liegen hier` : '1 Loch liegt hier', `${hits.body[z.id]} ${hits.body[z.id] > 1 ? 'Bohrpunkte' : 'Bohrpunkt'} in der Zone`)}</div>` : '';
const off = hits.off[z.id] ? `<div class="zone-status zone-status-fail">${WandIcons.svg('close', 12)} ${_wzSay(hits.off[z.id] > 1 ? `${hits.off[z.id]} Löcher liegen daneben, das Bild hier` : '1 Loch liegt daneben, das Bild hier', `${hits.off[z.id]} ${hits.off[z.id] > 1 ? 'Bohrpunkte' : 'Bohrpunkt'} ausserhalb, das Bild in der Zone`)}</div>` : '';
const status = inside + off + hit + near || `<div class="zone-status zone-status-ok">${WandIcons.svg('check', 13)} frei</div>`;
return `<li class="zone-item${z.id === selId ? ' selected' : ''}" data-zone-id="${escHtml(z.id)}">
      <div class="zone-head">
        <span class="zone-swatch" style="background:${k.color}" aria-hidden="true"></span>
        <input class="zone-label-input" data-f="label" value="${escHtml(z.label)}" aria-label="Name der Sperrzone" maxlength="60">
        <button class="zone-del" data-action="delete" aria-label="Sperrzone „${escHtml(z.label)}“ löschen" title="Löschen">×</button>
      </div>
      <div class="zone-grid">
        <label class="zone-kind">Art <select data-f="kind">${_zoneKindOptions(z.kind)}</select></label>
        ${_ZONE_FIELDS.map(([f, lbl]) =>
`<label><span>${lbl} <span class="zone-unit">${unit}</span></span><input type="number" data-f="${f}" step="${WandUnits.inputStep()}" ` +
`value="${WandUnits.formatValue(_zoneFieldValue(z, f), 1)}"></label>`).join('')}
      </div>
      ${k.cables ? `<div class="zone-grid"><label class="zone-kind">${WandZones.isFlue(z) ? 'Kaminzug' : 'Leitung'} <select data-f="cables">${_cableOptions(z)}</select></label></div>` : ''}
      ${WandFurniture.openingOf(z) ? `<div class="zone-grid zone-furniture">${_openingOptions(z)}</div>${WandFurnitureUI.colourButtons(z.kind, WandFurniture.openingOf(z).colorHex)}` : ''}
      ${z.kind === 'furniture' ? `<div class="zone-grid zone-furniture">
        <label>Form (3D) <select data-f="model">
          <option value=""${z.furniture ? '' : ' selected'}>Einfach</option>
          ${WandFurniture.MODEL_IDS.map(id => `<option value="${id}"${z.furniture && z.furniture.model === id ? ' selected' : ''}>${escHtml(WandFurniture.MODELS[id].label)}</option>`).join('')}
        </select></label>
        <label><span>Tiefe <span class="zone-unit">${unit}</span></span><input type="number" data-f="depth" step="${WandUnits.inputStep()}" ` +
`value="${WandUnits.formatValue(z.furniture ? z.furniture.depthCm : Wand3D.DEFAULTS.furnitureDepthCm, 1)}"></label>
        ${_furnitureOptions(z)}
      </div>${z.furniture ? WandFurnitureUI.colourButtons(z.furniture.model, z.furniture.colorHex) : ''}${z.furniture && z.furniture.catalog && z.furniture.catalog.url
? `<div class="zone-hint">${escHtml(z.furniture.catalog.name || z.furniture.catalog.series)} · <a href="${escHtml(z.furniture.catalog.url)}" target="_blank" rel="noopener noreferrer">IKEA-Produktseite ${WandIcons.svg('external', 12)}</a></div>` : ''}` : ''}
      <div class="zone-hint">${k.reach ? _wzSay('Hier kommt kein Bild und kein Loch hin.', 'Kein Bild davor, Bohrpunkte müssen ausserhalb bleiben.') : k.blocks === 'drill' ? _wzSay('Hier kommt kein Loch hin.', 'Bohrpunkte müssen ausserhalb bleiben.') : WandLedge.is(z) ? _ledgeText(z) : _wzSay(z.kind !== 'furniture' ? 'Hier kommt kein Bild hin.' : ((WandFurniture.MODELS[(z.furniture || {}).model] || {}).free ? 'Dahinter haben auch Bilder Platz.' : 'Liegt ein Bild davor, meldet es die App.'), 'Rahmen müssen ausserhalb bleiben.')}</div>
      ${status}
    </li>`;
}).join('');
}
function _rideAll(rode) {
if (!rode.length) return null;
const ids = rode.map(([f]) => f.id), at = state.frames.map(f => [f, f.x, f.y]), last = state.ui._lastSolvedPos;
WandLedge.follow(state);
const lost = moved => { const { pos } = solve(moved); state.ui._lastSolvedPos = last; return rode.filter(([f, id]) => { const z = WandLedge.list(state).find(q => q.id === id), p = pos[f.id] || f; return Math.abs(p.y + f.height - z.y) > 0.05; }).length; };
const a = lost(ids), b = a ? lost([]) : 0;
for (const [f, x, y] of at) { f.x = x; f.y = y; }
return a > b ? null : ids;
}
let _pictureStay = false;      // something built in is deleted as a guest: by the time it is written down nothing is chosen any more
function _commitZones(more = () => '') {
const left = WandLedge.leaves(state), real = WandMounting.asMeasured(state).wall, on = (state.ui && state.ui._ledge) || {}, was = _then.at,                    // locked pictures a moved ledge leaves behind; who stood where, and where all hung
rode = state.frames.filter(f => { const m = on[f.id], z = m && !f.locked && WandLedge.list(state).find(q => q.id === m.ledge); return !!z && (z.x !== m.zx || z.y !== m.zy || z.width !== m.zw); }).map(f => [f, on[f.id].ledge]), goes = _rideAll(rode);
if (_aboutRoom() || _pictureStay) {                                       // "Dein Raum": the pictures stay where they are, whatever is built in changes (the room says which one is in front of it)
const were = state.frames.map(f => [f, f.x, f.y]);
applyAndCommit(null, false, false);                                     // without a word: what it would bring back does not come
for (const [f, x, y] of were) { f.x = x; f.y = y; }
WandLedge.remember(state); rememberRules();                             // where they hang now is where the next step begins, or it would take them for moved by hand
} else applyAndCommit(goes);
saveToHistory();
refreshUI();
renderZoneInspector();
const high = _tooHigh(state.frames.filter(f => {
const m = on[f.id], z = m && WandLedge.under(f, state), w = was.get(f.id);
return (z && z.id === m.ledge && (z.x !== m.zx || z.y !== m.zy || z.width !== m.zw)) || (w && Math.hypot(f.x - w.x, f.y - w.y) > 0.05 && window.WandShape && !WandShape.over({ ...f, x: w.x, y: w.y }, real).cm);
})), off = _aboutRoom() || _pictureStay ? [] : rode.filter(([f, id]) => { const z = WandLedge.under(f, state); return !z || z.id !== id; }).map(([f]) => f);
const said = [!off.length ? '' : `${_named(off.map(f => f.id))} ${off.length === 1 ? 'steht' : 'stehen'} nicht mehr auf der ${_wzSay('Bilderleiste', 'Leiste')}.${high || !_tooHigh(off) ? '' : ` ${_tooHigh(off)}`}`, high, more()].filter(Boolean).join(' ');
if (left.length) sayAfter(`${_named(left.map(f => f.id))} ${_wzSay(left.length === 1 ? 'ist gesperrt und bleibt, wo es ist.' : 'sind gesperrt und bleiben, wo sie sind.', left.length === 1 ? 'ist gesperrt und bleibt an der Wand.' : 'sind gesperrt und bleiben an der Wand.')}${said && ` ${said}`}`);
else if (said) _sayWith(said);
}
function _tooHigh(frames) {
const real = WandMounting.asMeasured(state).wall, ids = !window.WandShape ? [] : frames.filter(f => WandShape.over(f, real).cm)      // the ceiling the card asks
.map(f => f.id);
return ids.length ? `${_named(ids)} ${ids.length === 1 ? 'ragt' : 'ragen'} hier über die Schräge.` : '';
}
function addZone(kind, { model = null, free = false, label = null } = {}) {
if (!Array.isArray(state.wall.zones)) state.wall.zones = [];
const z = model ? WandFurniture.createZone({ model }, { ...state.wall, zones: [] }) : WandZones.create(kind, state.wall);
if (label) z.label = label;
if (free) {
const names = state.wall.zones.map(q => q.label), name = z.label;
for (let n = 2; names.includes(z.label); n++) z.label = `${name} ${n}`;
z.x = WandZones.freeX(z, state.wall, state.frames);
}
state.wall.zones.push(z);
state.ui = state.ui || {};
state.ui.selectedZoneId = z.id;
setEditMode('zones');
_commitZones();                                                          // on the wall of Zuhause what is built in is let go of here (renderZonesPanel)
return z;
}
function placeFramesOnLedge(frames) {
const back = _noteFrames(), { placed, full } = WandLedge.place(frames);
if (!placed.length) {
showRuleToast(full.length ? _wzSay('Dort hat es keinen Platz.', 'Auf der Leiste ist kein Platz mehr.') : _wzSay('Entsperr zuerst, was gesperrt ist.', 'Das Bild ist gesperrt.'));
return placed;
}
const ids = placed.map(f => f.id), asked = _askedNow(ids);
applyAndCommit(ids, undefined, undefined, ids);          // these are meant, whichever are chosen
if (placed.some(f => !WandLedge.under(f))) {
const { said } = applyAndCommit;
back();                                                // all of them: a rule may have brought others along
sayHeld(_heldText(ids, asked) || said || { text: _wzSay('Eine Regel hält ein Bild an seiner Stelle. Lös sie zuerst.', 'Eine Regel hält das Bild an seiner Stelle. Löse sie zuerst.') });
return [];
}
saveToHistory(); refreshUI();
const high = _tooHigh(placed);
if (high) _sayWith(high);
if (full.length) showRuleToast(`${high && `${high} `}${full.length === 1 ? 'Ein Bild hat' : full.length + ' Bilder haben'} ${_wzSay('auf der Bilderleiste keinen Platz', 'auf der Leiste keinen Platz mehr')}.`);
return placed;
}
function deleteZone(id) {
if (window.WandDoors && WandDoors.twin(id) && WandDoors.gone(id)) return;        // a door between two rooms goes on both sides, in one step
_pictureStay = _aboutRoom();
state.wall.zones = WandZones.list(state).filter(z => z.id !== id);
if (state.ui && state.ui.selectedZoneId === id) {
state.ui.selectedZoneId = null;
if (window.WandHome && WandHome.on()) setEditMode('frames');
}
try { _commitZones(); } finally { _pictureStay = false; }
}
function selectZone(id) {
state.ui = state.ui || {};
if (id !== state.ui.selectedZoneId && !_inRoom() && _aboutRoom()) WandRoomPage.take();      // from one thing to the next
if (_isFixed(WandZones.list(state).find(z => z.id === id))) {
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
setEditMode('frames');
} else if (id) setEditMode('zones');
if (state.ui.selectedZoneId === id) return;
state.ui.selectedZoneId = id;
render();
document.querySelectorAll('#zone-list .zone-item').forEach(li =>
li.classList.toggle('selected', li.dataset.zoneId === id));
renderZoneInspector();
}
const _ZONE_COLOURS = { colour: z => { const look = WandFurniture.openingOf(z); return look ? look.colorHex : z.furniture ? z.furniture.colorHex : null; } };
const zoneColourOf = (z, part = 'colour') => _ZONE_COLOURS[part](z);
function zoneOwnColour(box, id, part = 'colour') {
const z = WandZones.list(state).find(x => x.id === id), now = z && zoneColourOf(z, part);
if (!now) return false;
if (box._colour) { box._colour.set(now); return true; }
WandColour.mount(box, {
value: now, label: `Farbe, ${z.label}`,
onInput: hex => { if (updateZoneField(id, part, hex)) render(); },
onDone: hex => { updateZoneField(id, part, hex); _commitZones(); },
});
return true;
}
function _zoneTo(z, side, cm) {
const wall = state.wall, was = { x: z.x, y: z.y, width: z.width, height: z.height }, to = { ...was }, round = v => Math.round(v * 1e4) / 1e4;
WandZones.place(to, side, cm, wall);
const up = to.y - WandZones.sides(to, wall).top, low = wall.height - z.height, under = (side === 'top' || side === 'bottom') && up <= low ? up : 0;      // up and down it ends at the slope, as at the ceiling (VA-7)
const x = Math.max(0, Math.min(to.x, wall.width - z.width)), y = Math.max(under, Math.min(to.y, low));
if (side === 'left' || side === 'right') z.x = round(x); else z.y = round(y);
if (z.from) WandZones.measured(z, wall, { left: { right: false }, right: { right: true }, bottom: { top: false }, top: { top: true } }[side], was);      // what is built in remembers where it was measured from; furniture does not
if (Math.abs(x - to.x) > 0.01 || Math.abs(y - to.y) > 0.01) showRuleToast(`„${z.label}“ steht jetzt am Rand der Wand, weiter geht es nicht.`);
return true;
}
function updateZoneField(id, field, raw) {
const z = WandZones.list(state).find(x => x.id === id);
if (!z) return false;
if (field === 'label') {
const t = String(raw).trim().slice(0, 60);
z.label = t || WandZones.kindOf(z).label;
} else if (field === 'model') {
if (z.kind !== 'furniture') return false;
const lanes = WandZones.kindOf(z).lanes;
if (!raw) { z.furniture = null; if (z.cables !== 'both') delete z.cables; return true; }
if (!WandFurniture.MODELS[raw]) return false;
const keep = z.furniture || {};
z.furniture = WandFurniture.sanitize({ model: raw, depthCm: keep.depthCm, colorHex: keep.model ? keep.colorHex : null,
params: keep.model === raw ? keep.params : raw === 'wandregal' && z.height > 12 ? { boards: Math.min(6, Math.max(2, Math.round(z.height / 30) + 1)) } : null,
catalog: keep.model === raw ? keep.catalog : null });
if (raw === 'bilderleiste' && z.height > 12) z.height = WandFurniture.MODELS.bilderleiste.h;      // its top edge stays
const now = WandZones.kindOf(z).lanes;
if (z.cables !== 'both') { if (!now) delete z.cables; else if (now !== lanes) z.cables = 'vertical'; }
} else if (field === 'depth' && z.kind === 'niche') {                      // a niche (W2): 1 to 100 cm deep
const v = WandUnits.parseNumberInput(raw);
if (!Number.isFinite(v) || v < 1 || v > 100) return false;
z.niche = { ...z.niche, depthCm: v };
} else if (field === 'pictures') {
if (z.kind !== 'niche') return false;
z.niche = { ...z.niche, pictures: raw === true || raw === 'true' };
} else if (field === 'depth') {
if (z.kind !== 'furniture') return false;
const v = WandUnits.parseNumberInput(raw);
if (!Number.isFinite(v) || v < 1 || v > 400) return false;
z.furniture = WandFurniture.sanitize({ ...(z.furniture || { model: 'sideboard' }), depthCm: v });
} else if (field.startsWith('look:') || (field === 'colour' && WandFurniture.openingOf(z))) {
const key = field === 'colour' ? 'colorHex' : field.slice(5), now = WandFurniture.openingOf(z);
if (!now || !(key in now)) return false;
const value = key === 'sashes' ? Number(raw) : raw, next = WandFurniture.sanitizeLook(z.kind, { ...now, [key]: value });
if (next[key] !== value || value === now[key]) return false;          // refused by the sanitiser, or nothing new
z.look = next;
} else if (field === 'colour') {
if (!z.furniture || !/^#[0-9a-f]{6}$/.test(raw) || raw === z.furniture.colorHex) return false;
z.furniture.colorHex = raw;
} else if (field === 'inch') {
const inch = Number(raw);
if (!z.furniture || z.furniture.model !== 'tv' || !WandFurniture.TV_INCHES.includes(inch)) return false;
const s = WandFurniture.tvSize(inch), was = WandFurniture.tvInch(z);
if (was && z.label === `Fernseher ${was} Zoll`) z.label = `Fernseher ${inch} Zoll`;
z.x += (z.width - s.widthCm) / 2; z.y += (z.height - s.heightCm) / 2;
z.width = s.widthCm; z.height = s.heightCm;
} else if (field === 'boards') {
const n = Number(raw);
if (!z.furniture || z.furniture.model !== 'wandregal' || !Number.isInteger(n) || n < 1 || n > 6) return false;
setZoneBoards(z, n);
} else if (field === 'design') {
if (!z.furniture || !(WandFurniture.DESIGNS[z.furniture.model] || []).some(([d]) => d === raw)) return false;
z.furniture = WandFurniture.sanitize({ ...z.furniture, params: { ...z.furniture.params, design: raw } });
if (raw === 'versetzt' && (z.furniture.params.boards || 1) < 2) setZoneBoards(z, 3);
} else if (field === 'round') {
if (!z.furniture) return false;
z.furniture.params.round = raw === '1';
} else if (field === 'screwMode') {
const P = WandLedge.is(z) && z.furniture.params;
if (!P || !P.screws || !!raw === !!P.screwAt) return false;
if (raw) { const now = WandLedge.screws(z); P.screwAt = Array.from({ length: P.screws }, (_, i) => now[i] ? Math.round((now[i].x - z.x) * 100) / 100 : null); } else delete P.screwAt;
} else if (field.startsWith('screwAt:')) {
const at = WandLedge.is(z) && z.furniture.params.screwAt, i = Number(field.slice(8)), v = WandUnits.parseNumberInput(raw);
if (!at || !(i in at) || raw === '' || !Number.isFinite(v) || v < 0 || v > z.width || v === at[i]) return false;
at[i] = v;
} else if (field === 'param:screws' && raw === '' && z.furniture && z.furniture.params.screws != null) {
delete z.furniture.params.screws; delete z.furniture.params.screwAt;      // not entered again: the app stops checking them
} else if (field.startsWith('param:')) {
const p = field.slice(6), range = WandFurniture.limits(p);
if (!z.furniture || !range || !(WandFurniture.OPTIONS[z.furniture.model] || []).some(([o]) => o === p)) return false;
const v = p.endsWith('Cm') ? WandUnits.parseNumberInput(raw) : Number(raw);
if (raw === '' || !Number.isFinite(v) || v < range[0] || v > range[1] || (!p.endsWith('Cm') && !Number.isInteger(v))) return false;
z.furniture.params[p] = v;
if (p === 'screws' && z.furniture.params.screwAt) z.furniture.params.screwAt = Array.from({ length: v }, (_, i) => z.furniture.params.screwAt[i] ?? null);
} else if (field === 'kind') {
if (!WandZones.KINDS[raw]) return false;
const old = WandZones.kindOf(z);
if (z.label === old.label) z.label = WandZones.KINDS[raw].label;
if (z.clearanceCm === old.clearanceCm) z.clearanceCm = WandZones.KINDS[raw].clearanceCm;
const wasFurniture = z.kind === 'furniture';
z.kind = raw;
if (raw !== 'furniture') delete z.furniture;
if (WandFurniture.OPENINGS[raw]) z.look = null; else delete z.look;
if (!WandZones.KINDS[raw].cables) { if (z.cables !== 'both') delete z.cables; }      // "both" stays, without a lane, for the next lamp or outlet
else if (!z.cables || (z.cables === 'none' && wasFurniture)) z.cables = 'vertical';      // said about the lamp, not about the outlet in its place
} else if (field === 'cables') {
if (!WandZones.kindOf(z).cables || !WandZones.CABLES[raw]) return false;
z.cables = raw;
} else {
const v = WandUnits.parseNumberInput(raw);
if (!Number.isFinite(v)) return false;
if (window.WandHome && WandHome.on() && ['left', 'right', 'top', 'bottom'].includes(field)) return _zoneTo(z, field, v);
if (['left', 'bottom', 'width', 'height'].includes(field)) {
const H = state.wall.height, from = z.from || {}, bottom = H - (z.y + z.height), was = { x: z.x, y: z.y, width: z.width, height: z.height };
if ((field === 'width' || field === 'height') && v < 0.5) return false;
if (field === 'left') z.x = v;
else if (field === 'bottom') z.y = H - z.height - v;
else if (field === 'width' ? 'right' in from || 'left' in from || 'top' in from : 'top' in from || 'bottom' in from) {      // measured from the right or the ceiling: that figure stays, also after one typed too large (GM-1)
WandZones.place(z, field, v, state.wall);
if (field === 'width' && v <= state.wall.width && 'right' in from) z.x = Math.max(0, z.x);                   // the wall may be too small for that figure just now: at its end, not outside (GM-2)
if (v <= H && 'top' in from) z.y = Math.min(H - z.height, z.y);
}
else if (field === 'width') z.width = v;                                                    // else the left edge
else { z.height = v; z.y = H - bottom - v; }                                                // and the bottom one
if (z.from) WandZones.measured(z, state.wall, field === 'left' ? { right: false } : field === 'bottom' ? { top: false } : {}, field === 'width' ? undefined : was);
} else if (field === 'clearance') { if (v < 0 || v > 200) return false; z.clearanceCm = v; }
else return false;
}
return true;
}
let _zoneLate = null;
function zoneFigureNow() {
const take = _zoneLate;
_zoneLate = null;
return !take || take();
}
function initZonesUI() {
const sel = document.getElementById('zone-kind-select');
const btn = document.getElementById('btn-add-zone');
const list = document.getElementById('zone-list');
if (!sel || !btn || !list) return;
sel.innerHTML = _zoneKindOptions('furniture');
btn.addEventListener('click', () => addZone(sel.value));
const box = document.getElementById('inspector-empty-zone');
box?.addEventListener('click', e => {
if (e.target.closest('[data-slope-under]')) { const z = WandZones.list(state).find(q => q.id === (state.ui || {}).selectedZoneId); if (z) _commitZones(WandShape.tuckLedge(z)); return; }
const c = e.target.closest('[data-colour]'), own = e.target.closest('[data-furniture-zone]');
if (!c || !own || !updateZoneField(own.dataset.furnitureZone, 'colour', c.dataset.colour)) return;
_commitZones();
box.querySelector(`[data-colour="${c.dataset.colour}"]`)?.focus();
});
box?.addEventListener('change', e => {
if (window.WandDinge && WandDinge.on()) { WandDinge.typed(e.target); return; }
if (e.target.dataset.zoneCables && updateZoneField(e.target.dataset.zoneCables, 'cables', e.target.value)) _commitZones();
const own = e.target.closest('[data-zone-card], [data-furniture-zone]'), field = e.target.dataset.f, value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
if (!own || !field) return;
const lost = WandUnits.sayUnread(e.target);            // no figure: never "emptied", which means something (screws)
zoneFigureNow();                                       // one before it that is still on its way
_zoneLate = () => {
const at = box.contains(document.activeElement) ? document.activeElement.dataset.f : null;
const id = own.dataset.zoneCard || own.dataset.furnitureZone, both = !lost && window.WandDoors ? WandDoors.change(id, field, value) : null;
if (!lost && both === null && updateZoneField(id, field, value)) _commitZones(); else renderZoneInspector();
const next = at && box.querySelector(`[data-f="${at}"]`);
if (next) { next.focus(); if (next.select) next.select(); }
return !lost;
};
setTimeout(zoneFigureNow, 0);
});
document.getElementById('btn-mode-frames')?.addEventListener('click', () => setEditMode('frames'));
document.getElementById('btn-mode-zones')?.addEventListener('click', () => setEditMode('zones'));
document.addEventListener('keydown', _onZoneKeyDown, true);
_syncEditModeUI();
document.addEventListener('click', e => {              // the card of Zuhause; undo brings it back, so no question
const b = e.target.closest('[data-zone-delete]'), z = b && WandZones.list(state).find(x => x.id === b.dataset.zoneDelete);
if (!z) return;
deleteZone(z.id);
WandImagePool.showUndoToast(_wzSay(`„${z.label}“ gelöscht.`, `„${z.label}“ ist weg.`), () => undo(), 7000);
});
list.addEventListener('click', e => {
const li = e.target.closest('.zone-item');
if (!li) return;
if (e.target.closest('[data-action="delete"]')) { deleteZone(li.dataset.zoneId); return; }
selectZone(li.dataset.zoneId);
});
list.addEventListener('click', e => {
const b = e.target.closest('[data-colour]'), li = e.target.closest('.zone-item');
if (!b || !li || !updateZoneField(li.dataset.zoneId, 'colour', b.dataset.colour)) return;
_commitZones();
list.querySelector(`[data-zone-id="${CSS.escape(li.dataset.zoneId)}"] [data-colour="${b.dataset.colour}"]`)?.focus();
});
list.addEventListener('focusin', e => {
const li = e.target.closest('.zone-item');
if (li) selectZone(li.dataset.zoneId);
});
list.addEventListener('change', e => {
const li = e.target.closest('.zone-item');
const field = e.target.dataset.f;
if (!li || !field) return;
const lost = WandUnits.sayUnread(e.target), both = !lost && window.WandDoors ? WandDoors.change(li.dataset.zoneId, field, e.target.value) : null, ok = !lost && both === null && updateZoneField(li.dataset.zoneId, field, e.target.value);
if (lost) { _zoneLate = () => false; setTimeout(zoneFigureNow, 0); }      // saving right then stops, its message would cover this one
e.target.blur();   // let the panel rebuild with the stored value
if (ok) _commitZones(); else renderZonesPanel();
});
if (window.WandFurnitureUI) renderZonesPanel(); else document.addEventListener('DOMContentLoaded', renderZonesPanel);
}
initZonesUI();
