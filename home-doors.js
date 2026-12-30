(function () {
const D = window.WandDoors = {}, FF = () => window.WandFlatForm, say = n => { if (n.text) WandProjects._showToast(n.text, 5000); return n.ok; };
D.twin = id => (FF() && WandWalls.rooms(state).length > 1 ? WandFlat.twin(FF().read(), id) : null);
D.size = (id, w, h) => say(FF().doorSize(id, w, h));
D.change = function (id, f, raw) {
if (!['width', 'height'].includes(f) || !D.twin(id)) return null;
const cm = WandUnits.parseInput(String(raw));
return Number.isFinite(cm) && cm >= 0.5 ? D.size(id, f === 'width' ? cm : null, f === 'height' ? cm : null) : false;
};
D.typed = function (id, alone) {
if (!D.twin(id)) return;
if (alone) FF().doorSure(id); else FF().apply(WandFlat.setDoorSure(FF().read(), id, true), { step: false, quiet: true });
};
D.gone = id => FF().doorDelete(id).ok;
})();
