// ============================================================
// WANDKOMPOSITION — Rule conflicts + decision log
// ============================================================
// Detects when the enabled HARD rules (P1/P2) cannot all hold, names the
// minimal set of rules involved (WandSolver.findMinimalConflict), builds
// 2–4 concrete ways out with their consequences, applies the user's
// choice and records it in `state.decisions` (persisted, in the PDF).
//
// Detection is an ANALYSIS of the rules with the Cassowary engine and
// works whichever solver the project uses (legacy or kiwi).
//
// Feasibility depends only on rule types, values, priorities, enabled
// flags and frame sizes — never on positions — so `afterCommit` only
// re-checks when that signature changes (dragging costs nothing).
//
// UI lives in app.js (dialog, check-report banner, decision list); this
// module holds no DOM code.
// ============================================================

window.WandConflicts = window.WandConflicts || {};

function _wcRuleKey(c) {
  return [c.id, c.type, c.frameA, c.frameB || '', c.frameC || '', c.frameD || '', c.edge || '',
          c.value, c.priority, c.enabled !== false].join('|');
}

WandConflicts.signature = function (s) {
  const hard = (s.constraints || []).filter(c => c && c.enabled !== false && c.priority <= 2);
  const ids = new Set(hard.flatMap(c => WandRules.frameIds(c)));
  const sizes = (s.frames || []).filter(f => ids.has(f.id)).map(f => `${f.id}:${f.width}x${f.height}`);
  return hard.map(_wcRuleKey).join(';') + '#' + sizes.join(',') + '#' + (s.wall ? s.wall.width + 'x' + s.wall.height : '');
};

WandConflicts.isAvailable = function () {
  return !!(window.WandSolver && WandSolver.isKiwiAvailable && WandSolver.isKiwiAvailable());
};

/** Minimal conflicting set of hard rule ids, [] when consistent. */
WandConflicts.findConflict = function (s) {
  if (!WandConflicts.isAvailable()) return [];
  return WandSolver.findMinimalConflict(s);
};

/**
 * Called at the end of every applyAndCommit. Returns
 *   { conflict: string[], changed: boolean, autoOpen: boolean, newestId }
 * and remembers the result in s.ui._conflict (transient).
 * autoOpen: a USER change turned a consistent rule set into a conflict
 * (not on the first check after load / project switch).
 */
WandConflicts.afterCommit = function (s) {
  s.ui = s.ui || {};
  const prev = s.ui._conflict || null;
  const projectId = s.project ? s.project.currentProjectId : null;
  const sig = WandConflicts.signature(s);
  if (prev && prev.sig === sig && prev.projectId === projectId) {
    return { conflict: prev.conflict, changed: false, autoOpen: false, newestId: prev.newestId };
  }
  const conflict = WandConflicts.findConflict(s);
  // Newest changed rule = last rule whose key is new compared to the
  // previous check (added, edited, re-enabled or re-prioritised).
  let newestId = null;
  if (prev && prev.projectId === projectId && conflict.length) {
    const before = new Set(prev.keys);
    for (const c of s.constraints) if (conflict.includes(c.id) && !before.has(_wcRuleKey(c))) newestId = c.id;
  }
  const autoOpen = !!(prev && prev.projectId === projectId && prev.conflict.length === 0 && conflict.length > 0);
  s.ui._conflict = { sig, projectId, conflict, newestId,
                     keys: (s.constraints || []).map(_wcRuleKey) };
  return { conflict, changed: true, autoOpen, newestId };
};

WandConflicts.current = function (s) {
  return (s.ui && s.ui._conflict) ? s.ui._conflict.conflict : [];
};

function _wcLabel(s, id) {
  const c = s.constraints.find(x => x.id === id);
  if (!c) return id;
  if (c.userLabel) return c.userLabel;
  return (typeof describeConstraint === 'function') ? describeConstraint(c) : c.type;
}

function _wcFmt(cm) {
  return (window.WandUnits && WandUnits.formatLength) ? WandUnits.formatLength(Math.abs(cm)) : `${Math.abs(cm).toFixed(1)} cm`;
}

// Solve a variant of the rule set with kiwi from the current positions.
function _wcSolve(s, constraints) {
  const at = new Map(s.frames.map(f => [f.id, f]));        // as applyAndCommit reckons it: what is met now stays met
  const hold = new Set(constraints.filter(c => c.enabled !== false && _evaluateRule(c, at, s.wall, 0.05).pass).map(c => c.id));
  const { pos } = WandSolver.solveInWall({ ...s, constraints: constraints.filter(c => c.priority <= 2 || hold.has(c.id)) }, { hold });
  const frames = s.frames.map(f => ({ ...f, ...pos[f.id] })), { hung } = WandMounting.get(s);
  return { ...pos, ...WandSolver.fetchBack({ ...s, frames, constraints }, { stays: id => !!hung[id], fits: _mayComeBack }).pos };       // a soft rule: after the step, as the app does it
}

function _wcConsequences(s, basePos, pos, tol) {
  const out = [];
  for (const f of s.frames) {
    const a = basePos[f.id], b = pos[f.id];
    if (!a || !b) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    const parts = [];
    if (Math.abs(dy) > tol) parts.push(`${_wcFmt(dy)} ${dy < 0 ? 'höher' : 'tiefer'}`);
    if (Math.abs(dx) > tol) parts.push(`${_wcFmt(dx)} weiter ${dx < 0 ? 'links' : 'rechts'}`);
    if (parts.length) out.push({ frameId: f.id, name: f.name, dx, dy, text: `${f.name} hängt ${parts.join(' und ')}` });
  }
  return out;
}

/**
 * Ways out of a conflict, each with consequences relative to the layout
 * WITHOUT the newest rule (what the user had before the change).
 * @returns {{ base:Object, options: object[] }}
 */
WandConflicts.buildOptions = function (s, conflictIds, newestId) {
  const tol = window.WandChecks ? WandChecks.getToleranceCm(s) : 0.05;
  const enabled = (s.constraints || []).filter(c => c.enabled !== false);
  const baseRules = newestId ? enabled.filter(c => c.id !== newestId) : enabled;
  const base = _wcSolve(s, baseRules);

  const measureResidual = (pos, id) => {
    const c = s.constraints.find(x => x.id === id);
    if (!c || !window.WandChecks) return null;
    const frames = s.frames.map(f => ({ ...f, x: pos[f.id].x, y: pos[f.id].y }));
    const r = WandChecks.evaluate({ ...s, frames, constraints: [c] }).rules[0];
    return r ? r.residual : null;
  };

  const soften = (id) => {
    const rules = enabled.map(c => c.id === id ? { ...c, priority: 3 } : c);
    const pos = _wcSolve(s, rules);
    const residual = measureResidual(pos, id);
    const consequences = _wcConsequences(s, base, pos, tol);
    if (residual != null && Math.abs(residual) > tol) {
      consequences.unshift({ frameId: null, text: `„${_wcLabel(s, id)}“ wird um ${_wcFmt(residual)} verfehlt` });
    }
    return { kind: 'soften', constraintId: id, title: `„${_wcLabel(s, id)}“ wird weich (Priorität 3)`,
             pos, consequences, cost: consequences.reduce((a, k) => a + Math.abs(k.dx || 0) + Math.abs(k.dy || 0), 0) };
  };

  const options = [];
  if (newestId) {
    options.push({ kind: 'remove', constraintId: newestId, title: `Neue Regel „${_wcLabel(s, newestId)}“ verwerfen`,
                   pos: base, consequences: [{ frameId: null, text: 'Alles bleibt wie vor der Änderung.' }], cost: 0 });
    options.push(soften(newestId));
  }
  const others = conflictIds.filter(id => id !== newestId).map(soften).sort((a, b) => a.cost - b.cost);
  for (const o of others) { if (options.length >= 4) break; options.push(o); }
  return { base, options };
};

/** Apply an option, record the decision. Returns the decision. */
WandConflicts.applyOption = function (s, conflictIds, option, note) {
  const c = s.constraints.find(x => x.id === option.constraintId);
  const conflict = conflictIds.map(id => ({ id, label: _wcLabel(s, id) }));
  if (option.kind === 'remove') s.constraints = s.constraints.filter(x => x.id !== option.constraintId);
  else if (option.kind === 'soften' && c) c.priority = 3;
  const decision = {
    id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    at: new Date().toISOString(),
    conflict,
    chosen: option.title,
    action: { kind: option.kind, constraintId: option.constraintId },
    consequences: (option.consequences || []).map(k => k.text),
    note: note || null,
  };
  s.decisions = Array.isArray(s.decisions) ? s.decisions : [];
  s.decisions.push(decision);
  return decision;
};
