window.WandKeyboard = window.WandKeyboard || {};
WandKeyboard.isEditableTarget = function(target) {
if (!target) return false;
if (target.isContentEditable === true) return true;
const tag = target.tagName;
if (!tag) return false;
return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
};
WandKeyboard.eventIsFromEditableTarget = function(e) {
return WandKeyboard.isEditableTarget(e && e.target);
};
