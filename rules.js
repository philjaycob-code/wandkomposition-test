// ============================================================
// WANDKOMPOSITION — Rule helpers shared by every module
// ============================================================
// A rule (state.constraints[i]) references up to four frames:
//   frameA, frameB           — most types
//   frameC, frameD           — EQUAL_GAPS_* (gap C→D) and SYMMETRIC_H
//                              (frameC = optional mirror-axis frame)
// Code that deletes, copies, sanitises or groups frames must use
// WandRules.frameIds(c) instead of reading frameA/frameB directly, or
// rules with more frames keep dangling references.
// Loaded early (before project-storage.js) because the sanitizer uses it.
// ============================================================

window.WandRules = window.WandRules || {};

WandRules.FRAME_KEYS = ['frameA', 'frameB', 'frameC', 'frameD'];

/** All frame ids a rule references, in key order, without empties. */
WandRules.frameIds = function (c) {
  if (!c) return [];
  return WandRules.FRAME_KEYS.map(k => c[k]).filter(Boolean);
};

/** True if the rule references any id in `ids` (Set or array). */
WandRules.referencesAny = function (c, ids) {
  const has = ids instanceof Set ? (id => ids.has(id)) : (id => ids.includes(id));
  return WandRules.frameIds(c).some(has);
};

// Edges a MIN_DIST_EDGE rule can refer to.
WandRules.EDGES = ['top', 'bottom', 'left', 'right'];
WandRules.EDGE_LABEL = { top: 'Decke', bottom: 'Boden', left: 'linker Wand', right: 'rechter Wand' };

/** Axis a rule constrains ('x' | 'y'). MIN_DIST_EDGE depends on its edge. */
WandRules.axis = function (c, ct) {
  if (c && c.type === 'MIN_DIST_EDGE') return (c.edge === 'left' || c.edge === 'right') ? 'x' : 'y';
  const def = ct && ct[c.type];
  return def ? def.axis : null;
};

// Rule types only the Cassowary solver applies (legacy propagation can
// only copy one known coordinate to one unknown).
WandRules.KIWI_ONLY = new Set(['EQUAL_GAPS_H', 'EQUAL_GAPS_V', 'SYMMETRIC_H', 'MIN_DIST_EDGE']);
