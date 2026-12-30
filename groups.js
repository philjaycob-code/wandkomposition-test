function ensureGroupState() {
if (!state.groups) state.groups = [];
if (!state.nextGroupId) state.nextGroupId = 1;
if (state.selectedGroupId === undefined) state.selectedGroupId = null;
}
function getGroupById(groupId) {
ensureGroupState();
return state.groups.find(g => g.id === groupId);
}
function getGroupForFrame(frameId) {
ensureGroupState();
return state.groups.find(g => g.frameIds.includes(frameId));
}
function isFrameFast(f) {
return !!f && (!!f.locked || (state.groups || []).some(g => g.locked && g.frameIds.includes(f.id)));
}
function getFramesInGroup(groupId) {
const g = getGroupById(groupId);
if (!g) return [];
return g.frameIds.map(id => getFrame(id)).filter(Boolean);
}
function generateGroupId() {
ensureGroupState();
return 'g' + state.nextGroupId++;
}
function generateGroupName() {
ensureGroupState();
const existing = state.groups.map(g => g.name);
let i = state.groups.length + 1;
let name = `Gruppe ${i}`;
while (existing.includes(name)) { i++; name = `Gruppe ${i}`; }
return name;
}
function cleanupInvalidGroups() {
ensureGroupState();
const validIds = new Set(state.frames.map(f => f.id));
for (const g of state.groups) {
g.frameIds = g.frameIds.filter(id => validIds.has(id));
}
state.groups = state.groups.filter(g => g.frameIds.length >= 2);
}
function getGroupBounds(groupId) {
const frames = getFramesInGroup(groupId);
if (frames.length === 0) return null;
const minX = Math.min(...frames.map(f => f.x));
const minY = Math.min(...frames.map(f => f.y));
const maxX = Math.max(...frames.map(f => f.x + f.width));
const maxY = Math.max(...frames.map(f => f.y + f.height));
return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
function createGroupFromSelection() {
const frames = getSelectedFrames();
if (frames.length < 2) {
showRuleToast(_zh('Eine Gruppe braucht mindestens zwei Bilder.', 'Wähle mindestens 2 Bilder aus, um eine Gruppe zu erstellen.'));
return null;
}
for (const f of frames) {
const existing = getGroupForFrame(f.id);
if (existing) {
showRuleToast(_zh('Ein Bild ist schon in einer Gruppe. Lös sie zuerst auf.', 'Einige Bilder sind bereits in einer Gruppe. Entferne sie zuerst.'));
return null;
}
}
const group = {
id: generateGroupId(),
name: generateGroupName(),
frameIds: frames.map(f => f.id),
locked: false,
collapsed: false,
color: frames[0].color || '#4361ee',
};
state.groups.push(group);
state.selectedGroupId = group.id;
saveToHistory();
refreshUI();
showRuleToast('Gruppe erstellt.');
return group;
}
function ungroupById(groupId) {
ensureGroupState();
state.groups = state.groups.filter(g => g.id !== groupId);
if (state.selectedGroupId === groupId) state.selectedGroupId = null;
saveToHistory();
refreshUI();
showRuleToast(_zh('Gruppe aufgelöst. Die Bilder bleiben.', 'Gruppe aufgelöst.'));
}
function ungroupSelected() {
if (!state.selectedGroupId) {
const group = getGroupMatchingSelection();
if (group) { ungroupById(group.id); return; }
return;
}
ungroupById(state.selectedGroupId);
}
function getGroupMatchingSelection() {
ensureGroupState();
const selIds = [...state.selectedFrameIds].sort().join(',');
return state.groups.find(g => [...g.frameIds].sort().join(',') === selIds);
}
function deleteGroupWithFrames(groupId) {
const g = getGroupById(groupId);
if (!g) return;
WandDialogs.confirm(`Gruppe „${g.name}“ und alle ${g.frameIds.length} Bilder löschen?`, { ok: 'Gruppe und Bilder löschen', danger: true }, () => _deleteGroupNow(groupId, g));
}
function _deleteGroupNow(groupId, g) {
const idsToDelete = new Set(g.frameIds);
state.frames = state.frames.filter(f => !idsToDelete.has(f.id));
state.constraints = state.constraints.filter(c => !WandRules.referencesAny(c, idsToDelete));
if (state.guideLocks) state.guideLocks = state.guideLocks.filter(l => !idsToDelete.has(l.frameId));
state.groups = state.groups.filter(g2 => g2.id !== groupId);
if (state.selectedGroupId === groupId) state.selectedGroupId = null;
state.selectedFrameId = null;
state.selectedFrameIds = new Set();
saveToHistory();
refreshUI();
showRuleToast('Gruppe und Bilder gelöscht.');
}
function renameGroup(groupId, newName) {
const g = getGroupById(groupId);
if (!g) return;
const name = newName.trim();
if (!name || name === g.name) return;
g.name = name;
saveToHistory();
refreshUI();
}
function askGroupName(groupId) {
const g = getGroupById(groupId);
if (!g) return;
WandDialogs.ask(`„${g.name}“ umbenennen`, {
buttons: [{ id: 'ok', label: 'Speichern', kind: 'primary' }],
field: { label: 'Name', value: g.name, max: 60, check: t => (t && state.groups.some(q => q !== g && q.name === t) ? 'Diesen Namen hat schon eine andere Gruppe.' : '') },
}, (answer, typed) => { if (answer === 'ok') renameGroup(groupId, typed || ''); });
}
function toggleGroupLocked(groupId) {
const g = getGroupById(groupId);
if (!g) return;
g.locked = !g.locked;
saveToHistory();
refreshUI();
showRuleToast(g.locked ? 'Gruppe gesperrt.' : 'Gruppe entsperrt.');
}
function selectGroup(groupId) {
const g = getGroupById(groupId);
if (!g) return;
state.selectedGroupId = groupId;
state.selectedFrameIds = new Set(g.frameIds);
state.selectedFrameId = g.frameIds[0] || null;
refreshUI();
}
function clearSelectedGroup() {
state.selectedGroupId = null;
}
function isGroupSelected(groupId) {
return state.selectedGroupId === groupId;
}
function getSelectedGroup() {
if (!state.selectedGroupId) return null;
return getGroupById(state.selectedGroupId);
}
function addUngroupedSelectionToActiveGroup() {
const activeGroup = state.selectedGroupId ? getGroupById(state.selectedGroupId) : null;
if (!activeGroup) return;
const frames = getSelectedFrames();
const ungrouped = frames.filter(f => !activeGroup.frameIds.includes(f.id) && !getGroupForFrame(f.id));
if (ungrouped.length === 0) return;
addFramesToGroup(ungrouped.map(f => f.id), activeGroup.id);
const updated = getGroupById(activeGroup.id);
if (updated) {
state.selectedFrameIds = new Set(updated.frameIds);
state.selectedFrameId = updated.frameIds[0] || null;
}
refreshUI();
}
function mergeGroups(groupIds, extraFrameIds) {
if (!groupIds || groupIds.length < 2) return;
const primary = getGroupById(groupIds[0]);
if (!primary) return;
const allFrameIds = new Set(primary.frameIds);
for (let i = 1; i < groupIds.length; i++) {
const g = getGroupById(groupIds[i]);
if (!g) continue;
for (const fid of g.frameIds) allFrameIds.add(fid);
state.groups = state.groups.filter(g2 => g2.id !== g.id);
if (state.selectedGroupId === g.id) state.selectedGroupId = null;
}
if (extraFrameIds) {
for (const fid of extraFrameIds) allFrameIds.add(fid);
}
primary.frameIds = [...allFrameIds];
state.selectedGroupId = primary.id;
state.selectedFrameIds = new Set(primary.frameIds);
state.selectedFrameId = primary.frameIds[0] || null;
saveToHistory();
refreshUI();
showRuleToast(_zh('Das ist jetzt eine einzige Gruppe.', 'Gruppen zusammengeführt.'));
}
function addFramesToGroup(frameIds, groupId) {
const g = getGroupById(groupId);
if (!g) return;
for (const fid of frameIds) {
const existing = getGroupForFrame(fid);
if (existing) {
showRuleToast(_zh('Ein Bild ist schon in einer Gruppe. Lös sie zuerst auf.', 'Einige Bilder sind bereits in einer Gruppe. Entferne sie zuerst.'));
return;
}
}
for (const fid of frameIds) {
if (!g.frameIds.includes(fid)) g.frameIds.push(fid);
}
saveToHistory();
refreshUI();
showRuleToast(_zh('Das gehört jetzt zur Gruppe.', 'Auswahl zur Gruppe hinzugefügt.'));
}
function removeFramesFromGroup(frameIds, groupId) {
const g = getGroupById(groupId);
if (!g) return;
g.frameIds = g.frameIds.filter(id => !frameIds.includes(id));
if (g.frameIds.length < 2) {
state.groups = state.groups.filter(g2 => g2.id !== groupId);
if (state.selectedGroupId === groupId) state.selectedGroupId = null;
showRuleToast(_zh('Gruppe aufgelöst. Die Bilder bleiben.', 'Gruppe wurde aufgelöst.'));
} else {
showRuleToast(_zh('Aus der Gruppe genommen. Das Bild bleibt.', 'Bilder aus Gruppe entfernt.'));
}
saveToHistory();
refreshUI();
}
function canMoveGroup(groupId) {
const g = getGroupById(groupId);
if (!g) return { ok: false, message: _zh('Diese Gruppe gibt es nicht mehr.', 'Gruppe nicht gefunden.') };
if (g.locked) return { ok: false, message: _zh('Die Gruppe ist gesperrt. Entsperr sie zuerst.', 'Gruppe ist gesperrt.') };
const frames = getFramesInGroup(groupId);
const lockedFrames = frames.filter(f => f.locked);
if (lockedFrames.length > 0) return { ok: false, message: _zh('Entsperr zuerst, was in der Gruppe gesperrt ist.', 'Diese Gruppe enthält gesperrte Bilder. Entsperre sie zuerst.') };
const groupFrameIds = new Set(g.frameIds);
const clusterIds = getDistanceClusterForFrames([...groupFrameIds], getBindingDistanceRules(groupFrameIds));
const outsideCluster = clusterIds.filter(id => !groupFrameIds.has(id));
if (outsideCluster.length > 0) {
return { ok: false, message: _zh('Die Gruppe hält Abstand nach aussen. Lös ihn zuerst.', 'Diese Gruppe ist durch fixierte Abstände mit Bildern ausserhalb der Gruppe verbunden. Löse die Abstands-Regel oder füge die verbundenen Bilder zur Gruppe hinzu.') };
}
return { ok: true };
}
function duplicateGroup(groupId) {
const g = getGroupById(groupId);
if (!g || !WandPlan.allowFrames(g.frameIds.length)) return;
const oldToNew = {}, order = drawOrder().map(f => f.id);
const offset = 10; // cm offset
for (const fid of g.frameIds) {
const f = getFrame(fid);
if (!f) continue;
const cloned = JSON.parse(JSON.stringify(f));
delete cloned.id; // let createFrame assign a new id
if (_asksForNail()) cloned.hardware = WandHardware.copied(cloned.hardware);      // as a single copy (pasteFrames)
const nf = createFrame({
...cloned,
name: f.name + ' (Kopie)',
x: f.x + offset,
y: f.y + offset,
});
state.frames.push(nf);
oldToNew[fid] = nf.id;
}
const newGroup = {
id: generateGroupId(),
name: g.name + ' (Kopie)',
frameIds: g.frameIds.map(id => oldToNew[id]).filter(Boolean),
locked: false,
collapsed: false,
color: g.color,
};
state.groups.push(newGroup);
_stackCopies(order.filter(id => oldToNew[id]).map(id => getFrame(oldToNew[id])));      // what lies on top in the group lies on top in the copy
state.selectedGroupId = newGroup.id;
state.selectedFrameIds = new Set(newGroup.frameIds);
state.selectedFrameId = newGroup.frameIds[0] || null;
saveToHistory();
refreshUI();
showRuleToast('Gruppe dupliziert.');
}
function renderGroupsPanel() {
const container = document.getElementById('groups-list');
if (!container) return;
ensureGroupState();
if (state.groups.length === 0) {
container.innerHTML = '<span class="text-muted">Noch keine Gruppen.</span>';
return;
}
let html = '';
for (const g of state.groups) {
const isSel = state.selectedGroupId === g.id;
const bounds = getGroupBounds(g.id);
const sizeStr = bounds ? WandUnits.formatDimensions(bounds.width, bounds.height) : '';
const lockIcon = g.locked ? ' ' + WandIcons.svg('lock', 12) : '';
html += `<div class="group-item${isSel ? ' group-item-selected' : ''}" data-group-id="${escHtml(g.id)}">`;
html += `  <div class="group-item-header" onclick="selectGroup(${jsArg(g.id)})">`;
html += `    <span class="group-item-color" style="background:${escHtml(g.color)}"></span>`;
html += `    <span class="group-item-name">${escHtml(g.name)}${lockIcon}</span>`;
html += `    <span class="group-item-count">${g.frameIds.length} Bilder</span>`;
html += `  </div>`;
if (isSel) {
html += `<div class="group-item-details">`;
html += `  <div class="group-item-size">${sizeStr}</div>`;
html += `  <div class="group-item-actions">`;
html += `    <button class="btn btn-tiny" onclick="event.stopPropagation(); toggleGroupLocked(${jsArg(g.id)})">${g.locked ? 'Entsperren' : 'Sperren'}</button>`;
html += `    <button class="btn btn-tiny" onclick="event.stopPropagation(); duplicateGroup(${jsArg(g.id)})">Duplizieren</button>`;
html += `    <button class="btn btn-tiny" onclick="event.stopPropagation(); ungroupById(${jsArg(g.id)})">Auflösen</button>`;
html += `    <button class="btn btn-tiny btn-danger-subtle" onclick="event.stopPropagation(); deleteGroupWithFrames(${jsArg(g.id)})">Löschen</button>`;
html += `  </div>`;
html += `</div>`;
}
html += `</div>`;
}
container.innerHTML = html;
}
function renderGroupOverlays() {
ensureGroupState();
let html = '';
const isDeepSelect = (typeof isDeepSelectedGroupChild === 'function')
? isDeepSelectedGroupChild()
: (state.selectedFrameIds && state.selectedFrameIds.size === 1
&& !state.selectedGroupId && state.selectedFrameId);
for (const g of state.groups) {
const isSel = state.selectedGroupId === g.id;
const isContextForChild = !isSel
&& isDeepSelect
&& g.frameIds.includes(state.selectedFrameId);
if (!isSel && !isContextForChild) continue;
const bounds = getGroupBounds(g.id);
if (!bounds) continue;
const pad = 4; // cm padding around group
const p = toSvg(bounds.x - pad, bounds.y - pad);
const w = scale(bounds.width + pad * 2);
const h = scale(bounds.height + pad * 2);
const color   = isSel ? '#4361ee' : escHtml(g.color || '#888');
const sw      = isSel ? 1.5 : 1;
const opacity = isSel ? 0.7 : 0.45;
const dash    = isSel ? '6 3' : '4 4';
const cls     = isSel ? 'group-sel-outline' : 'group-context-outline';
const clsAttr = cls ? ` class="${cls}"` : '';
html += window.WandGlow && WandGlow.on() ? (isSel ? '' : WandGlow.group({ x: p.x, y: p.y, w, h })) : `<rect${clsAttr} x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="6" ry="6" fill="none" stroke="${color}" stroke-width="${sw}" stroke-dasharray="${dash}" opacity="${opacity}" pointer-events="none"/>`;
const fontSize = Math.max(9, Math.min(12, scale(3)));
html += `<text x="${p.x + 4}" y="${p.y - 4}" font-size="${fontSize}" fill="${color}" opacity="${opacity}" class="${isSel ? 'group-sel-label' : 'group-context-label'}" pointer-events="none">${escHtml(g.name)}</text>`;
}
return html;
}
window.ensureGroupState                    = ensureGroupState;
window.getGroupById                        = getGroupById;
window.getGroupForFrame                    = getGroupForFrame;
window.getFramesInGroup                    = getFramesInGroup;
window.cleanupInvalidGroups                = cleanupInvalidGroups;
window.getGroupBounds                      = getGroupBounds;
window.createGroupFromSelection            = createGroupFromSelection;
window.ungroupById                         = ungroupById;
window.ungroupSelected                     = ungroupSelected;
window.getGroupMatchingSelection           = getGroupMatchingSelection;
window.deleteGroupWithFrames               = deleteGroupWithFrames;
window.renameGroup                         = renameGroup;
window.askGroupName                        = askGroupName;
window.toggleGroupLocked                   = toggleGroupLocked;
window.isFrameFast                         = isFrameFast;
window.selectGroup                         = selectGroup;
window.clearSelectedGroup                  = clearSelectedGroup;
window.isGroupSelected                     = isGroupSelected;
window.getSelectedGroup                    = getSelectedGroup;
window.addUngroupedSelectionToActiveGroup  = addUngroupedSelectionToActiveGroup;
window.mergeGroups                         = mergeGroups;
window.addFramesToGroup                    = addFramesToGroup;
window.removeFramesFromGroup               = removeFramesFromGroup;
window.canMoveGroup                        = canMoveGroup;
window.duplicateGroup                      = duplicateGroup;
window.renderGroupsPanel                   = renderGroupsPanel;
window.renderGroupOverlays                 = renderGroupOverlays;
