// ============================================================
// DISTANCE CLUSTER — Rule graph, co-movement, selection safety
// ============================================================
// Extracted from app.js. Depends on global `state` and
// functions from app.js (getFrame, getSelectedFrames,
// detectGapDirection, showRuleToast, refreshUI).
// ============================================================

// ---------------------------------------------------------------------------
// DISTANCE CLUSTER SYSTEM
// ---------------------------------------------------------------------------

function isDistanceRule(rule) {
  return rule.type === 'GAP_H' || rule.type === 'GAP_V';
}

function getDistanceRules() {
  return state.constraints.filter(c => isDistanceRule(c) && c.enabled);
}

function getDistanceRulesForFrame(frameId) {
  return getDistanceRules().filter(c => c.frameA === frameId || c.frameB === frameId);
}

function getDistanceRulesForFrames(frameIds) {
  const ids = new Set(frameIds);
  return getDistanceRules().filter(c => ids.has(c.frameA) || ids.has(c.frameB));
}

/** `on`: the one that is switched on (that distance is fixed), false: one that was released. */
function findExistingDistanceRuleBetween(frameAId, frameBId, direction, on = true) {
  const cType = direction === 'h' ? 'GAP_H' : 'GAP_V';
  return state.constraints.find(c =>
    c.type === cType && (c.enabled !== false) === on &&
    ((c.frameA === frameAId && c.frameB === frameBId) ||
     (c.frameA === frameBId && c.frameB === frameAId))
  );
}

// Build adjacency map from active distance rules
function buildDistanceRuleGraph(rules = getDistanceRules()) {
  const adj = {};
  for (const c of rules) {
    if (!adj[c.frameA]) adj[c.frameA] = new Set();
    if (!adj[c.frameB]) adj[c.frameB] = new Set();
    adj[c.frameA].add(c.frameB);
    adj[c.frameB].add(c.frameA);
  }
  return adj;
}

/**
 * The distances that tie in a step that moves these pictures: the fixed ones, and the soft ones that are met. A soft one that is
 * not met brings nobody along; after the step the app brings a picture back to it if it can (app.js _fetchBack).
 */
function getBindingDistanceRules(movedIds) {
  const { rules } = _rulesNow([...movedIds]);
  return getDistanceRules().filter(c => rules.includes(c));
}

// BFS to get all connected frame IDs from a starting frame
function getDistanceClusterForFrame(frameId, rules) {
  const adj = buildDistanceRuleGraph(rules);
  if (!adj[frameId]) return [frameId];
  const visited = new Set();
  const queue = [frameId];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (visited.has(curr)) continue;
    visited.add(curr);
    const neighbors = adj[curr];
    if (neighbors) for (const n of neighbors) {
      if (!visited.has(n)) queue.push(n);
    }
  }
  return [...visited];
}

// Get the merged cluster for a set of frame IDs (`rules`: by these distances only)
function getDistanceClusterForFrames(frameIds, rules) {
  const visited = new Set();
  for (const fid of frameIds) {
    if (visited.has(fid)) continue;
    const cluster = getDistanceClusterForFrame(fid, rules);
    for (const c of cluster) visited.add(c);
  }
  return [...visited];
}

function isEntireDistanceClusterSelected(selectedFrameIds, clusterFrameIds) {
  for (const cid of clusterFrameIds) {
    if (!selectedFrameIds.has(cid)) return false;
  }
  return true;
}

function frameHasDistanceRule(frameId) {
  return getDistanceRules().some(c => c.frameA === frameId || c.frameB === frameId);
}

/**
 * Co-movement for an "Abstands-Verbund": every frame connected to the dragged
 * frames through fixed distances (GAP_H / GAP_V, transitively) moves with
 * them as one rigid block — the full dx AND dy, whatever axis a rule fixes.
 * A–B fixed horizontally and A–C fixed vertically: dragging A, B or C moves
 * all three. (It used to propagate only the rule's axis, so C stayed behind
 * when A moved sideways, and B could jump when C was dragged.) A rigid move
 * keeps every gap, so the rules stay satisfied under both solvers. Only distances
 * that tie now count (getBindingDistanceRules).
 * Returns { frameId: { dx, dy } } for the connected frames that are not
 * dragged themselves; locked frames are left out (the move is blocked
 * before it starts, see getSelectionModificationStatus).
 */
function computeDistanceClusterCoMovement(draggedIds, dx, dy) {
  const dragged = new Set(draggedIds);
  if (getDistanceRules().length === 0) return {};
  const result = {};
  for (const fid of getDistanceClusterForFrames([...dragged], getBindingDistanceRules(dragged))) {
    if (dragged.has(fid)) continue;
    const f = getFrame(fid);
    if (!f || f.locked) continue;
    result[fid] = { dx, dy };
  }
  return result;
}

/** The selection's Abstands-Verbund (≥ 2 frames) or null. */
function getSelectedDistanceCluster() {
  const ids = state.selectedFrameIds ? [...state.selectedFrameIds] : [];
  if (!ids.length || getDistanceRulesForFrames(ids).length === 0) return null;
  const cluster = getDistanceClusterForFrames(ids);
  return cluster.length >= 2 ? cluster : null;
}

/** Dashed outline around the selection's Abstands-Verbund (canvas, frames mode). */
function renderDistanceClusterOverlay() {
  if (state.selectedGroupId) return '';   // a group shows its own outline
  if (window.getEditMode && getEditMode() !== 'frames') return '';
  const cluster = getSelectedDistanceCluster();
  if (!cluster) return '';
  const frames = cluster.map(getFrame).filter(Boolean);
  const x0 = Math.min(...frames.map(f => f.x)), y0 = Math.min(...frames.map(f => f.y));
  const x1 = Math.max(...frames.map(f => f.x + f.width)), y1 = Math.max(...frames.map(f => f.y + f.height));
  const pad = 3;
  const p = toSvg(x0 - pad, y0 - pad);
  const w = scale(x1 - x0 + 2 * pad), h = scale(y1 - y0 + 2 * pad);
  const color = '#d97706';
  return `<g class="distance-cluster-outline" pointer-events="none">` +
    `<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="4" fill="none" stroke="${color}" ` +
    `stroke-width="1.5" stroke-dasharray="6 4"/>` +
    `<text x="${p.x + 4}" y="${p.y - 5}" font-size="11" font-family="system-ui" font-weight="600" fill="${color}">` +
    `Abstands-Verbund · ${frames.length} Bilder</text></g>`;
}

/** Turn the selection's Abstands-Verbund into a named group. */
function saveDistanceClusterAsGroup() {
  const cluster = getSelectedDistanceCluster();
  if (!cluster) return null;
  state.selectedFrameIds = new Set(cluster);
  if (!state.selectedFrameIds.has(state.selectedFrameId)) state.selectedFrameId = cluster[0];
  return createGroupFromSelection();
}

// Central selection safety check
function getSelectionModificationStatus(actionType, selectedFrames) {
  const result = {
    ok: true, reason: null, message: '',
    lockedFrameIds: [], missingClusterFrameIds: [], clusterFrameIds: [], affectedRuleIds: [],
  };

  if (!selectedFrames || selectedFrames.length === 0) {
    result.ok = false;
    result.reason = 'emptySelection';
    return result;
  }

  const selectedIds = new Set(selectedFrames.map(f => f.id));

  // Check locked frames (blocks all layout-changing actions except delete/duplicate)
  if (actionType !== 'delete' && actionType !== 'duplicate') {
    const locked = selectedFrames.filter(f => f.locked);
    if (locked.length > 0) {
      result.ok = false;
      result.reason = 'lockedFrames';
      result.lockedFrameIds = locked.map(f => f.id);
      result.message = 'Diese Auswahl enthält gesperrte Bilder. Entsperre sie zuerst.';
      return result;
    }
    // Zuhause: one picture of a locked group is chosen alone there; it stays as well, by key, by a figure and by "Ausrichten".
    if (window.WandHome && WandHome.on() && selectedFrames.some(f => (getGroupForFrame(f.id) || {}).locked)) {
      result.ok = false;
      result.reason = 'lockedGroup';
      result.message = 'Die Gruppe ist gesperrt. Entsperre sie zuerst.';
      return result;
    }
  }

  // Distance-lock specific checks
  if (actionType === 'distanceLock') {
    if (selectedFrames.length !== 2) {
      result.ok = false;
      result.reason = 'invalidDistanceSelection';
      result.message = 'Abstand fixieren ist nur für genau 2 Bilder möglich.';
      return result;
    }
    const dir = detectGapDirection(selectedFrames[0], selectedFrames[1]);
    const existing = findExistingDistanceRuleBetween(selectedFrames[0].id, selectedFrames[1].id, dir);
    if (existing) {
      result.ok = false;
      result.reason = 'duplicateDistanceRule';
      result.affectedRuleIds = [existing.id];
      result.message = 'Zwischen diesen Bildern ist bereits ein Abstand fixiert.';
      return result;
    }
    return result;
  }

  // For align/distribute: block if any selected frame has distance rules
  if (actionType === 'align' || actionType === 'distribute') {
    const affectedRules = getDistanceRulesForFrames([...selectedIds]);
    if (affectedRules.length > 0) {
      result.ok = false;
      result.reason = 'distanceRulesBlockAlignment';
      result.affectedRuleIds = affectedRules.map(r => r.id);
      result.message = actionType === 'align'
        ? 'Diese Auswahl enthält fixierte Abstände. Löse die Abstand-Regeln, bevor du sie ausrichtest.'
        : 'Diese Auswahl enthält fixierte Abstände. Löse die Abstand-Regeln, bevor du sie verteilst.';
      return result;
    }
    return result;
  }

  // For move/nudge/center: allow movement — the whole Abstands-Verbund
  // moves along as one block (computeDistanceClusterCoMovement)
  if (actionType === 'move' || actionType === 'nudge' || actionType === 'center') {
    // Check if any connected frame is locked (that would block movement)
    const binding = getBindingDistanceRules(selectedIds), fullCluster = getDistanceClusterForFrames([...selectedIds], binding);
    if (binding.some(c => selectedIds.has(c.frameA) || selectedIds.has(c.frameB))) {
      const lockedCluster = fullCluster.filter(fid => !selectedIds.has(fid) && getFrame(fid)?.locked);
      if (lockedCluster.length > 0) {
        result.ok = false;
        result.reason = 'lockedClusterFrames';
        result.lockedFrameIds = lockedCluster;
        result.clusterFrameIds = fullCluster;
        result.message = 'Verbundene Bilder sind gesperrt. Entsperre sie oder löse die Abstands-Regel.';
        return result;
      }
    }
    return result;
  }

  return result;
}

function canMoveSelection(selectedFrames) {
  return getSelectionModificationStatus('move', selectedFrames);
}
function canNudgeSelection(selectedFrames) {
  return getSelectionModificationStatus('nudge', selectedFrames);
}
function canAlignSelection(selectedFrames) {
  return getSelectionModificationStatus('align', selectedFrames);
}
function canDistributeSelection(selectedFrames) {
  return getSelectionModificationStatus('distribute', selectedFrames);
}
function canCenterSelectionOnWall(selectedFrames) {
  return getSelectionModificationStatus('center', selectedFrames);
}
function canCreateDistanceRule(selectedFrames) {
  return getSelectionModificationStatus('distanceLock', selectedFrames);
}

function showSelectionBlockedToast(status) {
  if (status.message) showRuleToast(status.message);
}

// Select all frames in the distance cluster connected to current selection
function selectEntireDistanceCluster() {
  const selected = getSelectedFrames();
  if (selected.length === 0) return;
  const cluster = getDistanceClusterForFrames(selected.map(f => f.id));
  state.selectedFrameIds = new Set(cluster);
  if (!state.selectedFrameIds.has(state.selectedFrameId)) {
    state.selectedFrameId = cluster[0] || null;
  }
  refreshUI();
  showRuleToast('Alle verbundenen Bilder ausgewählt.');
}

// ---------------------------------------------------------------------------
// Expose on window for cross-module access
// ---------------------------------------------------------------------------
window.isDistanceRule                      = isDistanceRule;
window.getDistanceRules                    = getDistanceRules;
window.getBindingDistanceRules             = getBindingDistanceRules;
window.getDistanceRulesForFrame            = getDistanceRulesForFrame;
window.getDistanceRulesForFrames           = getDistanceRulesForFrames;
window.findExistingDistanceRuleBetween     = findExistingDistanceRuleBetween;
window.buildDistanceRuleGraph              = buildDistanceRuleGraph;
window.getDistanceClusterForFrame          = getDistanceClusterForFrame;
window.getDistanceClusterForFrames         = getDistanceClusterForFrames;
window.isEntireDistanceClusterSelected     = isEntireDistanceClusterSelected;
window.frameHasDistanceRule                = frameHasDistanceRule;
window.computeDistanceClusterCoMovement    = computeDistanceClusterCoMovement;
window.getSelectedDistanceCluster          = getSelectedDistanceCluster;
window.renderDistanceClusterOverlay        = renderDistanceClusterOverlay;
window.saveDistanceClusterAsGroup          = saveDistanceClusterAsGroup;
window.getSelectionModificationStatus      = getSelectionModificationStatus;
window.canMoveSelection                    = canMoveSelection;
window.canNudgeSelection                   = canNudgeSelection;
window.canAlignSelection                   = canAlignSelection;
window.canDistributeSelection              = canDistributeSelection;
window.canCenterSelectionOnWall            = canCenterSelectionOnWall;
window.canCreateDistanceRule               = canCreateDistanceRule;
window.showSelectionBlockedToast           = showSelectionBlockedToast;
window.selectEntireDistanceCluster         = selectEntireDistanceCluster;
