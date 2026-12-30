window.WandImagePool = window.WandImagePool || {};
WandImagePool.removeImageAsset = function(assetId, opts = {}) {
const asset = WandImagePool.getAsset(assetId);
if (!asset) return { removed: false };
const usage = WandImagePool.getImageAssetUsage(assetId);
if (usage.count > 0 && !opts.confirm) {
return { removed: false, needsConfirm: true, usage };
}
for (const fid of usage.frameIds) {
const f = state.frames.find(fr => fr.id === fid);
if (!f) continue;
f.imageAssetId    = null;
f.imageId         = null;
f.imageDataUrl    = null;
f.thumbnailDataUrl = null;
delete f.crop;
}
state.imageAssets = state.imageAssets.filter(a => a.id !== assetId);
if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
if (opts.silent !== true) {
if (typeof render === 'function') render();
if (typeof updateFrameEditor === 'function') updateFrameEditor();
WandImagePool.renderStrip();
}
return { removed: true, usage };
};
WandImagePool.deleteAssets = function(assetIds, opts = {}) {
if (!Array.isArray(assetIds) || assetIds.length === 0) return { removed: 0 };
const ids = new Set(assetIds);
let removed = 0;
const frames = window.WandWalls ? WandWalls.allFrames(state) : state.frames;
for (const f of frames) {
let detach = false;
if (f.imageAssetId && ids.has(f.imageAssetId)) detach = true;
if (!detach && f.imageId) {
for (const aid of ids) {
const a = WandImagePool.getAsset(aid);
if (a && a.imageId && a.imageId === f.imageId) { detach = true; break; }
}
}
if (detach) {
f.imageAssetId    = null;
f.imageId         = null;
f.imageDataUrl    = null;
f.thumbnailDataUrl = null;
delete f.crop;
}
}
const before = state.imageAssets.length;
state.imageAssets = state.imageAssets.filter(a => !ids.has(a.id));
removed = before - state.imageAssets.length;
WandImagePool.clearSelection();
if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
if (opts.silent !== true) {
if (typeof render === 'function') render();
if (typeof updateFrameEditor === 'function') updateFrameEditor();
WandImagePool.renderStrip();
}
return { removed };
};
WandImagePool._usedInOtherVariants = function(assetIds) {
if (!window.WandVariants) return false;
const ids = new Set(assetIds);
const imageIds = new Set(assetIds.map(id => (WandImagePool.getAsset(id) || {}).imageId).filter(Boolean));
const live = new Set(state.frames);
for (const f of (window.WandWalls ? WandWalls.allFrames(state) : WandVariants.allFrames(state))) {
if (live.has(f) || !f) continue;
if ((f.imageAssetId && ids.has(f.imageAssetId)) || (f.imageId && imageIds.has(f.imageId))) return true;
}
return false;
};
WandImagePool.deleteSelectedAssets = function() {
WandImagePool._ensureSelectionState();
const ids = [...state.ui.selectedAssetIds];
if (ids.length === 0) return { removed: 0, confirmed: false };
let usedCount = 0;
for (const aid of ids) {
const u = WandImagePool.getImageAssetUsage(aid);
if (u.count > 0) usedCount++;
}
const total = ids.length;
let msg;
if (total === 1 && usedCount === 0) {
msg = 'Bild aus dem Bildpool löschen?';
} else if (total === 1 && usedCount === 1) {
msg = 'Dieses Bild wird aktuell in einem Rahmen verwendet. Trotzdem aus dem Bildpool löschen?\n\nDer Rahmen bleibt bestehen, die Bildzuweisung wird entfernt.';
} else if (usedCount === 0) {
msg = `${total} Bilder aus dem Bildpool löschen?`;
} else {
msg = `${total} Bilder aus dem Bildpool löschen?\n${usedCount} davon ${usedCount === 1 ? 'wird' : 'werden'} aktuell in Rahmen verwendet. Die Rahmen bleiben bestehen, die Bildzuweisung wird entfernt.`;
}
const elsewhere = WandImagePool._usedInOtherVariants(ids);
if (elsewhere) {
msg += '\n\nAuch in einer anderen Variante oder Wand verwendet — dort wird die Bildzuweisung ebenfalls entfernt (nicht rückgängig zu machen).';
}
if (WandWords.home && elsewhere) {                     // the title asks; here stands what is lost
const frames = ids.reduce((n, id) => n + WandImagePool.getImageAssetUsage(id).count, 0), empty = frames === 1 ? 'Dort bleibt ein leerer Rahmen.' : 'Dort bleiben leere Rahmen.';
msg = (!usedCount ? '' : total === 1 ? `Das Bild ist an dieser Wand. ${empty}\n\n` : usedCount === 1 ? `Eines der ${total} Bilder ist an dieser Wand. ${empty}\n\n` : `${usedCount} der ${total} Bilder sind an dieser Wand. ${empty}\n\n`)
+ (total === 1 ? 'Das Bild verschwindet auch an einer anderen Wand oder Idee.' : 'Mindestens eines verschwindet auch an einer anderen Wand oder Idee.') + ' Das lässt sich nicht rückgängig machen.';
}
const quiet = !elsewhere && !!(window.WandHome && WandHome.on());
if (!quiet) {
let done = null;                                                 // a test's window.confirm answers at once
WandDialogs.ask(msg, { title: total === 1 ? 'Bild löschen?' : `${total} Bilder löschen?`, buttons: [{ id: 'ok', label: total === 1 ? 'Bild löschen' : `${total} Bilder löschen`, kind: 'danger' }] },
a => { done = a === 'ok' ? _ipDelete(ids) : { removed: 0, confirmed: false }; });
return done || { removed: 0, confirmed: false, asking: true };
}
return _ipDelete(ids);
};
function _ipDelete(ids) {
const result = WandImagePool.deleteAssets(ids);
const undoFn = (typeof undo === 'function') ? undo : null;
const message = result.removed === 1 ? 'Bild gelöscht' : `${result.removed} Bilder gelöscht`;
if (undoFn) {
WandImagePool.showUndoToast(message, undoFn);
} else {
WandImagePool._toast(message + '.');
}
return { ...result, confirmed: true };
}
