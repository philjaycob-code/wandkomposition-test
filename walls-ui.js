function wallPreviewSvg(data, width) {
const W = data.wall.width, H = data.wall.height;
const vw = width, vh = Math.max(20, Math.min(width, Math.round(vw * H / W)));
const k = Math.min(vw / W, vh / H);
const n = v => (v * k).toFixed(1);
let out = `<svg class="variant-preview" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" aria-hidden="true">`;
out += `<rect x="0" y="0" width="${n(W)}" height="${n(H)}" fill="#fff" stroke="#cfd6df"/>`;
for (const z of (Array.isArray(data.wall.zones) ? data.wall.zones : [])) {
out += `<rect x="${n(z.x)}" y="${n(z.y)}" width="${n(z.width)}" height="${n(z.height)}" fill="#f1ece4" stroke="#d8cdbd" stroke-width="0.6"/>`;
}
for (const f of drawOrder(data.frames || [])) {
const c = /^#[0-9a-fA-F]{6}$/.test(f.color || '') ? f.color : '#4361ee';
out += `<rect x="${n(f.x)}" y="${n(f.y)}" width="${n(f.width)}" height="${n(f.height)}" fill="${hexToRgba(c, 0.22)}" stroke="${c}" stroke-width="0.8"/>`;
}
return out + '</svg>';
}
function _wallMetaText(w) {
const m = WandWalls.summary(state, w);
const f1 = x => WandUnits.formatValue(x, WandUnits.isImperial() ? 1 : 0);
let t = `${f1(m.width)} × ${f1(m.height)} ${WandUnits.unitLabel()} · ${m.frames} ${m.frames === 1 ? 'Bild' : 'Bilder'}`;
if (m.variants > 1) t += WandWords.say(` · ${m.variants} Varianten`);
return t;
}
function renderWallsPanel() {
const tree = document.getElementById('wall-tree');
if (!tree) return;
const walls = WandWalls.list(state), rooms = WandWalls.rooms(state);
const addWall = document.getElementById('btn-wall-new');
if (addWall) addWall.disabled = walls.length >= WandWalls.MAX_WALLS;
const addRoom = document.getElementById('btn-room-new');
if (addRoom) addRoom.disabled = rooms.length >= WandWalls.MAX_ROOMS || walls.length >= WandWalls.MAX_WALLS;
if (!walls.length) {
tree.innerHTML = `<p class="variant-empty">${WandWords.say('Bisher eine Wand. Weitere teilen sich Rahmentypen und Bildpool.')}</p>`;
return;
}
if (tree.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
tree.innerHTML = rooms.map(r => {
const items = WandWalls.wallsOf(state, r.id).map(w => {
const active = w.id === state.activeWallId;
return `<li class="variant-item wall-item${active ? ' active' : ''}" data-wall-id="${escHtml(w.id)}"${active ? ' aria-current="true"' : ''}>
        ${wallPreviewSvg(WandWalls.dataOf(state, w), 56)}
        <div class="variant-body">
          <input class="variant-name-input wall-name-input" value="${escHtml(w.name)}" aria-label="Name der Wand" maxlength="60">
          <div class="variant-meta">${active ? '<span class="variant-badge">geöffnet</span> ' : ''}${escHtml(_wallMetaText(w))}</div>
        </div>
        ${active ? '' : `<button class="variant-open btn btn-small btn-secondary" data-action="open" aria-label="Wand „${escHtml(w.name)}“ öffnen">Öffnen</button>`}
        <button class="variant-del" data-action="delete" aria-label="Wand „${escHtml(w.name)}“ löschen" title="Wand löschen"${walls.length < 2 ? ' disabled' : ''}>×</button>
      </li>`;
}).join('');
return `<div class="wall-room" data-room-id="${escHtml(r.id)}">
      <div class="wall-room-head">
        <input class="wall-room-name" value="${escHtml(r.name)}" aria-label="Name des Raums" maxlength="60">
        <button class="variant-del" data-action="delete-room" aria-label="Raum „${escHtml(r.name)}“ mit allen Wänden löschen" title="Raum löschen"${rooms.length < 2 ? ' disabled' : ''}>×</button>
      </div>
      <ul class="variant-list" aria-label="Wände in ${escHtml(r.name)}">${items}</ul>
    </div>`;
}).join('');
}
function _afterWallSwap() {
forgetVariantHistories();                                // they belong to the wall that was open
if (window.fitView) fitView();
_afterVariantSwap();
}
function _shownWithout() { if (window.WandFull && WandFull.on()) { refreshUI(); WandFull.arrive(); } }
function _wallToast(msg) {
if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(msg);
}
function _wallRoomName(w) {
const r = WandWalls.rooms(state).find(x => x.id === w.roomId);
return r ? r.name : '';
}
function createWall(roomId) {
if (!WandPlan.allow('walls')) return null;
WandRoomUI._ensure();                                    // the steps so far say which wall they were taken on
const w = WandWalls.create(state, { roomId });
if (!w) { _wallToast(`Höchstens ${WandWalls.MAX_WALLS} Wände pro Projekt.`); return null; }
WandUndo.keep(_afterWallSwap, 'step');
_wallToast(_wzSay(`„${w.name}“ ist da, leer und so gross wie die vorige.`, `„${w.name}“ in „${_wallRoomName(w)}“ angelegt — leere Wand in der Grösse der vorigen.`));
return w;
}
function createRoom() {
if (!WandPlan.allow('walls')) return null;
WandRoomUI._ensure();
const r = WandWalls.createRoom(state);
if (!r) { _wallToast(`Höchstens ${WandWalls.MAX_ROOMS} Räume und ${WandWalls.MAX_WALLS} Wände pro Projekt.`); return null; }
WandUndo.keep(_afterWallSwap, 'step');
_wallToast(_wzSay(`„${r.room.name}“ ist da, mit „${r.wall.name}“.`, `„${r.room.name}“ mit „${r.wall.name}“ angelegt.`));
return r;
}
function switchWall(id, quiet) {
const to = window.WandHome && WandHome.on() && WandWalls.list(state).find(x => x.id === id), said = to ? WandHome.wallName(to) : '';      // Zuhause: the words of its card, told before it is the open one
if (!WandWalls.switchTo(state, id)) return false;
WandUndo.keep(_afterWallSwap, 'replace');                // no step of its own; undo later opens the wall a change was made on
const w = WandWalls.active(state);
if (!quiet) _wallToast(said || `„${_wallRoomName(w)} · ${w.name}“ ist geöffnet.`);
return true;
}
const _wallsNoted = list => list.some(w => {
const { mounting: m, studs } = WandWalls.dataOf(state, w).wall;
return (m && [m.marks, m.putOff, m.hung].some(q => q && Object.keys(q).length)) || (studs && (studs.found || []).length);
});
const _NOTED = 'Was du hier markiert, aufgehängt oder gefunden hast, geht mit. Rückgängig geht nur, solange die App offen ist.';
function _deleteNow(list, take, said) {
const open = list.some(w => w.id === state.activeWallId);
if (window.WandFlatForm && WandFlatForm.leaving) WandFlatForm.leaving(list.map(w => w.id));      // rooms that lie behind one of them stay where they are
if (!take()) return false;
WandUndo.keep(() => { if (open) _afterWallSwap(); }, 'step');
if (!open) { renderWallsPanel(); _shownWithout(); }
const step = state.history[state.historyIndex];
if (window.WandImagePool && WandImagePool.showUndoToast) WandImagePool.showUndoToast(said, () => { if (state.history[state.historyIndex] === step) undo(); }, 8000);
return true;
}
function deleteWall(id, skipConfirm, after) {
const w = WandWalls.list(state).find(x => x.id === id);
if (!w || WandWalls.list(state).length < 2) return false;
if (!skipConfirm && _wallsNoted([w])) {
let gone = false;                                      // a test's window.confirm answers at once
WandDialogs.confirm(`Wand „${w.name}“ löschen?\n\n${_NOTED}`, { ok: 'Wand löschen', danger: true }, () => { gone = deleteWall(id, true, after); });
return gone;
}
return _deleteNow([w], () => { const ok = WandWalls.remove(state, id); if (ok && after) after(); return ok; }, `„${window.WandHome && WandHome.on() ? WandHome.wallName(w) : w.name}“ gelöscht.`);
}
function deleteRoom(id, skipConfirm) {
const r = WandWalls.rooms(state).find(x => x.id === id), walls = WandWalls.wallsOf(state, id);
if (!r || WandWalls.rooms(state).length < 2) return false;
if (!skipConfirm && _wallsNoted(walls)) {
let gone = false;
WandDialogs.confirm(`Raum „${r.name}“ löschen?\n\n${_NOTED}`, { ok: 'Raum löschen', danger: true }, () => { gone = deleteRoom(id, true); });
return gone;
}
return _deleteNow(walls, () => WandWalls.removeRoom(state, id), `„${r.name}“ gelöscht.`);
}
function renameWall(id, name) {
const ok = WandWalls.rename(state, id, name);
if (ok && window.WandProjects) WandProjects.markProjectDirty();
else if (!ok && String(name || '').trim()) _wallToast('Diesen Namen hat schon eine andere Wand in diesem Raum.');
const w = WandWalls.list(state).find(x => x.id === id);
const li = [...document.querySelectorAll('#wall-tree .wall-item')].find(el => el.dataset.wallId === id);
if (!w || !li) { renderWallsPanel(); return ok; }
const input = li.querySelector('.wall-name-input');
if (input && input.value !== w.name) input.value = w.name;
li.querySelector('[data-action="open"]')?.setAttribute('aria-label', `Wand „${w.name}“ öffnen`);
li.querySelector('[data-action="delete"]')?.setAttribute('aria-label', `Wand „${w.name}“ löschen`);
return ok;
}
function renameRoom(id, name) {
const ok = WandWalls.renameRoom(state, id, name);
if (ok && window.WandProjects) WandProjects.markProjectDirty();
else if (!ok && String(name || '').trim()) _wallToast('Diesen Namen hat schon ein anderer Raum.');
const r = WandWalls.rooms(state).find(x => x.id === id);
const box = [...document.querySelectorAll('#wall-tree .wall-room')].find(el => el.dataset.roomId === id);
if (!r || !box) { renderWallsPanel(); return ok; }
const input = box.querySelector('.wall-room-name');
if (input && input.value !== r.name) input.value = r.name;
box.querySelector('[data-action="delete-room"]')?.setAttribute('aria-label', `Raum „${r.name}“ mit allen Wänden löschen`);
box.querySelector('ul')?.setAttribute('aria-label', `Wände in ${r.name}`);
return ok;
}
function initWallsUI() {
const tree = document.getElementById('wall-tree');
if (!tree) return;
document.getElementById('btn-wall-new')?.addEventListener('click', () => createWall());
document.getElementById('btn-room-new')?.addEventListener('click', createRoom);
tree.addEventListener('click', e => {
const action = e.target.closest('[data-action]');
if (!action) return;
if (action.dataset.action === 'delete-room') { deleteRoom(action.closest('.wall-room').dataset.roomId); return; }
const li = action.closest('.wall-item');
if (!li) return;
if (action.dataset.action === 'delete') deleteWall(li.dataset.wallId);
else if (action.dataset.action === 'open') switchWall(li.dataset.wallId);
});
tree.addEventListener('change', e => {
if (e.target.classList.contains('wall-room-name')) renameRoom(e.target.closest('.wall-room').dataset.roomId, e.target.value);
else if (e.target.classList.contains('wall-name-input')) renameWall(e.target.closest('.wall-item').dataset.wallId, e.target.value);
});
renderWallsPanel();
}
initWallsUI();
