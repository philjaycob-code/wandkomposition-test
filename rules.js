window.WandRules = window.WandRules || {};
WandRules.FRAME_KEYS = ['frameA', 'frameB', 'frameC', 'frameD'];
WandRules.frameIds = function (c) {
if (!c) return [];
return WandRules.FRAME_KEYS.map(k => c[k]).filter(Boolean);
};
WandRules.referencesAny = function (c, ids) {
const has = ids instanceof Set ? (id => ids.has(id)) : (id => ids.includes(id));
return WandRules.frameIds(c).some(has);
};
WandRules.EDGES = ['top', 'bottom', 'left', 'right'];
WandRules.EDGE_LABEL = { top: 'Decke', bottom: 'Boden', left: 'linker Wand', right: 'rechter Wand' };
WandRules.axis = function (c, ct) {
if (c && c.type === 'MIN_DIST_EDGE') return (c.edge === 'left' || c.edge === 'right') ? 'x' : 'y';
const def = ct && ct[c.type];
return def ? def.axis : null;
};
WandRules.KIWI_ONLY = new Set(['EQUAL_GAPS_H', 'EQUAL_GAPS_V', 'SYMMETRIC_H', 'MIN_DIST_EDGE']);
