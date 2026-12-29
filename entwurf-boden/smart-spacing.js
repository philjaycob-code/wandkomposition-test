// ============================================================
// WANDKOMPOSITION – Smart Spacing Suggestions
// ============================================================
// Illustrator/Figma-style equal-spacing detection and snapping.
// Temporary drag assistance – does NOT auto-create constraints.
// ============================================================

// ---------------------------------------------------------------------------
// STATE INITIALIZATION
// ---------------------------------------------------------------------------

function ensureSmartSpacingState() {
  if (!window.state) return;
  if (!state.smartSpacing) {
    state.smartSpacing = {
      active: true,
      snapToleranceCm: null,   // null = the shared screen-pixel tolerance
      minGapCm: 1,
      maxGapCm: 100,
      currentSuggestions: [],
      activeSnap: null,
    };
  }
}

// ---------------------------------------------------------------------------
// FRAME GEOMETRY HELPERS
// ---------------------------------------------------------------------------

function getFrameBox(frame) {
  return {
    id: frame.id,
    left: frame.x,
    top: frame.y,
    right: frame.x + frame.width,
    bottom: frame.y + frame.height,
    centerX: frame.x + frame.width / 2,
    centerY: frame.y + frame.height / 2,
    width: frame.width,
    height: frame.height,
  };
}

function getSelectionBounds(frames) {
  if (!frames.length) return null;
  const left   = Math.min(...frames.map(f => f.x));
  const top    = Math.min(...frames.map(f => f.y));
  const right  = Math.max(...frames.map(f => f.x + f.width));
  const bottom = Math.max(...frames.map(f => f.y + f.height));
  return {
    id: '__selection__',
    left, top, right, bottom,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
    width: right - left,
    height: bottom - top,
  };
}

// ---------------------------------------------------------------------------
// GAP MEASUREMENT
// ---------------------------------------------------------------------------

/** Vertical overlap ratio (0-1) of two boxes, relative to the smaller height. */
function verticalOverlapRatio(a, b) {
  const overlapTop = Math.max(a.top, b.top);
  const overlapBot = Math.min(a.bottom, b.bottom);
  if (overlapBot <= overlapTop) return 0;
  const minH = Math.min(a.height, b.height);
  return minH > 0 ? (overlapBot - overlapTop) / minH : 0;
}

/** Horizontal overlap ratio (0-1) of two boxes, relative to the smaller width. */
function horizontalOverlapRatio(a, b) {
  const overlapLeft  = Math.max(a.left, b.left);
  const overlapRight = Math.min(a.right, b.right);
  if (overlapRight <= overlapLeft) return 0;
  const minW = Math.min(a.width, b.width);
  return minW > 0 ? (overlapRight - overlapLeft) / minW : 0;
}

function getHorizontalGap(boxLeft, boxRight) {
  return boxRight.left - boxLeft.right;
}

function getVerticalGap(boxTop, boxBottom) {
  return boxBottom.top - boxTop.bottom;
}

// ---------------------------------------------------------------------------
// EXISTING GAP COLLECTION
// ---------------------------------------------------------------------------

/** Zuhause: a distance counts between neighbours only, not across a thing that lies in between. */
function _ssBetween(boxes, a, b, vertical) {
  if (!WandMagnet.on()) return false;
  const [s, e, lo, hi] = vertical ? ['top', 'bottom', 'left', 'right'] : ['left', 'right', 'top', 'bottom'];
  const from = Math.max(a[lo], b[lo]), to = Math.min(a[hi], b[hi]);
  return boxes.some(c => c !== a && c !== b && c[e] > a[e] && c[s] < b[s] && c[lo] < to && c[hi] > from);
}

function collectExistingHorizontalGaps(frames, excludeIds) {
  const MIN_OVERLAP = 0.20;
  const boxes = frames.filter(f => !excludeIds.has(f.id)).map(getFrameBox);
  const gaps = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (verticalOverlapRatio(a, b) < MIN_OVERLAP) continue;
      const [left, right] = a.right <= b.left ? [a, b] : b.right <= a.left ? [b, a] : [null, null];
      if (!left || !right) continue;
      if (_ssBetween(boxes, left, right, false)) continue;
      const gap = getHorizontalGap(left, right);
      if (gap < (state.smartSpacing?.minGapCm ?? 1) || gap > (state.smartSpacing?.maxGapCm ?? 100)) continue;
      gaps.push({
        direction: 'horizontal',
        gapCm: Math.round(gap * 10) / 10,
        leftBox: left,
        rightBox: right,
        midY: (Math.max(left.top, right.top) + Math.min(left.bottom, right.bottom)) / 2,
      });
    }
  }
  return gaps;
}

function collectExistingVerticalGaps(frames, excludeIds) {
  const MIN_OVERLAP = 0.20;
  const boxes = frames.filter(f => !excludeIds.has(f.id)).map(getFrameBox);
  const gaps = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (horizontalOverlapRatio(a, b) < MIN_OVERLAP) continue;
      const [top, bot] = a.bottom <= b.top ? [a, b] : b.bottom <= a.top ? [b, a] : [null, null];
      if (!top || !bot) continue;
      if (_ssBetween(boxes, top, bot, true)) continue;
      const gap = getVerticalGap(top, bot);
      if (gap < (state.smartSpacing?.minGapCm ?? 1) || gap > (state.smartSpacing?.maxGapCm ?? 100)) continue;
      gaps.push({
        direction: 'vertical',
        gapCm: Math.round(gap * 10) / 10,
        topBox: top,
        bottomBox: bot,
        midX: (Math.max(top.left, bot.left) + Math.min(top.right, bot.right)) / 2,
      });
    }
  }
  return gaps;
}

/** Deduplicate near-identical gaps (within 0.3 cm). Returns unique gap values. */
function deduplicateGapValues(gaps) {
  const vals = [...new Set(gaps.map(g => g.gapCm))].sort((a, b) => a - b);
  const merged = [];
  for (const v of vals) {
    if (merged.length && Math.abs(v - merged[merged.length - 1].value) < 0.3) {
      merged[merged.length - 1].sources.push(v);
    } else {
      merged.push({ value: v, sources: [v] });
    }
  }
  return merged.map(m => {
    const avg = m.sources.reduce((s, v) => s + v, 0) / m.sources.length;
    return Math.round(avg * 10) / 10;
  });
}

// ---------------------------------------------------------------------------
// SMART SPACING SUGGESTIONS
// ---------------------------------------------------------------------------

function findHorizontalSpacingSuggestions(movingBox, otherFrames, existingHGaps) {
  const tol = state.smartSpacing?.snapToleranceCm ?? WandMagnet.tol();
  const uniqueGapValues = deduplicateGapValues(existingHGaps);
  const suggestions = [];
  const otherBoxes = otherFrames.map(getFrameBox);
  const MIN_OVERLAP = 0.20;

  for (const other of otherBoxes) {
    if (verticalOverlapRatio(movingBox, other) < MIN_OVERLAP) continue;

    // Case 1: moving box to the right of other
    if (movingBox.left >= other.right - tol * 2) {
      const currentGap = movingBox.left - other.right;
      for (const targetGap of uniqueGapValues) {
        const delta = Math.abs(currentGap - targetGap);
        if (delta <= tol) {
          const snapX = other.right + targetGap;
          const sourceGap = existingHGaps.find(g => Math.abs(g.gapCm - targetGap) < 0.3);
          if (!sourceGap) continue;
          suggestions.push({
            id: `ss_h_r_${other.id}_${targetGap}`,
            direction: 'horizontal',
            gapCm: currentGap,
            matchedGapCm: targetGap,
            deltaCm: delta,
            sourcePair: { frameAId: sourceGap.leftBox.id, frameBId: sourceGap.rightBox.id },
            targetPair: { frameAId: other.id, frameBId: movingBox.id },
            snapX: snapX,
            snapY: null,
            sourceGap,
            targetGapLine: {
              x1: other.right, y1: (Math.max(movingBox.top, other.top) + Math.min(movingBox.bottom, other.bottom)) / 2,
              x2: snapX, y2: (Math.max(movingBox.top, other.top) + Math.min(movingBox.bottom, other.bottom)) / 2,
            },
          });
        }
      }
    }

    // Case 2: moving box to the left of other
    if (movingBox.right <= other.left + tol * 2) {
      const currentGap = other.left - movingBox.right;
      for (const targetGap of uniqueGapValues) {
        const delta = Math.abs(currentGap - targetGap);
        if (delta <= tol) {
          const snapX = other.left - targetGap - movingBox.width;
          const sourceGap = existingHGaps.find(g => Math.abs(g.gapCm - targetGap) < 0.3);
          if (!sourceGap) continue;
          suggestions.push({
            id: `ss_h_l_${other.id}_${targetGap}`,
            direction: 'horizontal',
            gapCm: currentGap,
            matchedGapCm: targetGap,
            deltaCm: delta,
            sourcePair: { frameAId: sourceGap.leftBox.id, frameBId: sourceGap.rightBox.id },
            targetPair: { frameAId: movingBox.id, frameBId: other.id },
            snapX: snapX,
            snapY: null,
            sourceGap,
            targetGapLine: {
              x1: snapX + movingBox.width, y1: (Math.max(movingBox.top, other.top) + Math.min(movingBox.bottom, other.bottom)) / 2,
              x2: other.left, y2: (Math.max(movingBox.top, other.top) + Math.min(movingBox.bottom, other.bottom)) / 2,
            },
          });
        }
      }
    }
  }
  return suggestions;
}

function findVerticalSpacingSuggestions(movingBox, otherFrames, existingVGaps) {
  const tol = state.smartSpacing?.snapToleranceCm ?? WandMagnet.tol();
  const uniqueGapValues = deduplicateGapValues(existingVGaps);
  const suggestions = [];
  const otherBoxes = otherFrames.map(getFrameBox);
  const MIN_OVERLAP = 0.20;

  for (const other of otherBoxes) {
    if (horizontalOverlapRatio(movingBox, other) < MIN_OVERLAP) continue;

    // Case 1: moving box below other
    if (movingBox.top >= other.bottom - tol * 2) {
      const currentGap = movingBox.top - other.bottom;
      for (const targetGap of uniqueGapValues) {
        const delta = Math.abs(currentGap - targetGap);
        if (delta <= tol) {
          const snapY = other.bottom + targetGap;
          const sourceGap = existingVGaps.find(g => Math.abs(g.gapCm - targetGap) < 0.3);
          if (!sourceGap) continue;
          suggestions.push({
            id: `ss_v_b_${other.id}_${targetGap}`,
            direction: 'vertical',
            gapCm: currentGap,
            matchedGapCm: targetGap,
            deltaCm: delta,
            sourcePair: { frameAId: sourceGap.topBox.id, frameBId: sourceGap.bottomBox.id },
            targetPair: { frameAId: other.id, frameBId: movingBox.id },
            snapX: null,
            snapY: snapY,
            sourceGap,
            targetGapLine: {
              x1: (Math.max(movingBox.left, other.left) + Math.min(movingBox.right, other.right)) / 2,
              y1: other.bottom,
              x2: (Math.max(movingBox.left, other.left) + Math.min(movingBox.right, other.right)) / 2,
              y2: snapY,
            },
          });
        }
      }
    }

    // Case 2: moving box above other
    if (movingBox.bottom <= other.top + tol * 2) {
      const currentGap = other.top - movingBox.bottom;
      for (const targetGap of uniqueGapValues) {
        const delta = Math.abs(currentGap - targetGap);
        if (delta <= tol) {
          const snapY = other.top - targetGap - movingBox.height;
          const sourceGap = existingVGaps.find(g => Math.abs(g.gapCm - targetGap) < 0.3);
          if (!sourceGap) continue;
          suggestions.push({
            id: `ss_v_t_${other.id}_${targetGap}`,
            direction: 'vertical',
            gapCm: currentGap,
            matchedGapCm: targetGap,
            deltaCm: delta,
            sourcePair: { frameAId: sourceGap.topBox.id, frameBId: sourceGap.bottomBox.id },
            targetPair: { frameAId: movingBox.id, frameBId: other.id },
            snapX: null,
            snapY: snapY,
            sourceGap,
            targetGapLine: {
              x1: (Math.max(movingBox.left, other.left) + Math.min(movingBox.right, other.right)) / 2,
              y1: snapY + movingBox.height,
              x2: (Math.max(movingBox.left, other.left) + Math.min(movingBox.right, other.right)) / 2,
              y2: other.top,
            },
          });
        }
      }
    }
  }
  return suggestions;
}

function chooseBestSmartSpacingSuggestion(suggestions, direction) {
  const filtered = suggestions.filter(s => s.direction === direction);
  if (!filtered.length) return null;
  return filtered.reduce((best, s) => s.deltaCm < best.deltaCm ? s : best);
}

/**
 * Main entry point: find smart spacing suggestions for the current drag.
 * movingBox: { id, left, top, right, bottom, width, height }
 * excludeIds: Set of frame IDs being dragged
 */
function findSmartSpacingSuggestionsForBox(movingBox, excludeIds) {
  ensureSmartSpacingState();
  if (!state.smartSpacing.active) return { suggestions: [], bestH: null, bestV: null };
  const all = [...state.frames, ...WandMagnet.things()];                 // Zuhause: the furniture too (magnet.js)
  if (all.length < 2) return { suggestions: [], bestH: null, bestV: null };

  const otherFrames = all.filter(f => !excludeIds.has(f.id));
  if (otherFrames.length < 1) return { suggestions: [], bestH: null, bestV: null };

  const hGaps = collectExistingHorizontalGaps(all, excludeIds);
  const vGaps = collectExistingVerticalGaps(all, excludeIds);


  const hSuggestions = hGaps.length ? findHorizontalSpacingSuggestions(movingBox, otherFrames, hGaps) : [];
  const vSuggestions = vGaps.length ? findVerticalSpacingSuggestions(movingBox, otherFrames, vGaps) : [];

  const found = [...hSuggestions, ...vSuggestions, ...WandMagnet.halfway(movingBox, otherFrames.map(getFrameBox))];
  const bestH = chooseBestSmartSpacingSuggestion(found, 'horizontal');
  const bestV = chooseBestSmartSpacingSuggestion(found, 'vertical');

  return { suggestions: found, bestH, bestV };
}

/**
 * Apply smart spacing snap to proposed position.
 * Returns { x, y, snappedH, snappedV }
 */
function applySmartSpacingSnap(proposedX, proposedY, bestH, bestV, movingWidth, movingHeight) {
  let x = proposedX, y = proposedY;
  let snappedH = null, snappedV = null;

  if (bestH && bestH.snapX !== null) {
    // For multi-select: snapX is the left edge of the bounding box
    x = bestH.snapX;
    snappedH = bestH;
  }
  if (bestV && bestV.snapY !== null) {
    y = bestV.snapY;
    snappedV = bestV;
  }

  return { x, y, snappedH, snappedV };
}

// ---------------------------------------------------------------------------
// SVG RENDERING
// ---------------------------------------------------------------------------

function renderSmartSpacingSuggestions() {
  ensureSmartSpacingState();
  const suggestions = state.smartSpacing.currentSuggestions;
  if (!suggestions || !suggestions.length) return '';
  if (!state.drag && !state.zoneDrag) return '';

  const COLOR = '#e639d5';
  const OPACITY = '0.85';
  let html = `<g class="smart-spacing-hints" pointer-events="none" font-family="system-ui">`;

  for (const s of suggestions) {
    html += renderSpacingMeasurementLine(s, COLOR, OPACITY, true);  // source pair
    html += renderSpacingMeasurementLine(s, COLOR, OPACITY, false); // target pair
  }

  html += '</g>';
  return html;
}

function renderSpacingMeasurementLine(suggestion, color, opacity, isSource) {
  let x1, y1, x2, y2, label, midX, midY;
  const tickLen = Math.max(4, scale(1.2));

  if (isSource) {
    const sg = suggestion.sourceGap;
    if (!sg) return '';
    if (suggestion.direction === 'horizontal') {
      x1 = sg.leftBox.right; x2 = sg.rightBox.left;
      y1 = y2 = sg.midY;
    } else {
      x1 = x2 = sg.midX;
      y1 = sg.topBox.bottom; y2 = sg.bottomBox.top;
    }
    label = WandUnits.formatLength(suggestion.matchedGapCm);
  } else {
    const tg = suggestion.targetGapLine;
    if (!tg) return '';
    x1 = tg.x1; y1 = tg.y1; x2 = tg.x2; y2 = tg.y2;
    label = `= ${WandUnits.formatLength(suggestion.matchedGapCm)}`;
  }

  // Convert to SVG coordinates
  const p1 = toSvg(x1, y1), p2 = toSvg(x2, y2);
  const isHorz = suggestion.direction === 'horizontal';
  midX = (p1.x + p2.x) / 2;
  midY = (p1.y + p2.y) / 2;

  let html = '';

  // Main dashed line
  html += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"
    stroke="${color}" stroke-width="1.5" stroke-dasharray="4,3" opacity="${opacity}"/>`;

  // Tick marks at ends
  if (isHorz) {
    html += `<line x1="${p1.x}" y1="${p1.y - tickLen}" x2="${p1.x}" y2="${p1.y + tickLen}" stroke="${color}" stroke-width="1.5" opacity="${opacity}"/>`;
    html += `<line x1="${p2.x}" y1="${p2.y - tickLen}" x2="${p2.x}" y2="${p2.y + tickLen}" stroke="${color}" stroke-width="1.5" opacity="${opacity}"/>`;
  } else {
    html += `<line x1="${p1.x - tickLen}" y1="${p1.y}" x2="${p1.x + tickLen}" y2="${p1.y}" stroke="${color}" stroke-width="1.5" opacity="${opacity}"/>`;
    html += `<line x1="${p2.x - tickLen}" y1="${p2.y}" x2="${p2.x + tickLen}" y2="${p2.y}" stroke="${color}" stroke-width="1.5" opacity="${opacity}"/>`;
  }

  // Label badge
  const fs = Math.max(9, scale(2.2));
  const labelW = Math.max(fs * label.length * 0.55, 50);
  const labelH = fs + 8;
  let lx, ly;
  if (isHorz) {
    lx = midX - labelW / 2;
    ly = midY - labelH - 2;
  } else {
    lx = midX + 4;
    ly = midY - labelH / 2;
  }

  html += `<rect x="${lx}" y="${ly}" width="${labelW}" height="${labelH}" rx="4"
    fill="${color}" opacity="0.9"/>`;
  html += `<text x="${lx + labelW/2}" y="${ly + labelH/2 + 1}" text-anchor="middle" dominant-baseline="middle"
    font-size="${fs}" fill="white" font-weight="600">${label}</text>`;

  return html;
}

// ---------------------------------------------------------------------------
// "ABSTAND FIXIEREN" ACTION
// ---------------------------------------------------------------------------

function showSmartSpacingFixAction(suggestion) {
  if (!suggestion) return;
  if (!getFrame(suggestion.targetPair.frameAId) || !getFrame(suggestion.targetPair.frameBId)) return;   // a distance to furniture cannot be kept as a rule
  const bar = document.getElementById('selection-action-bar');
  if (!bar) return;

  // Keep existing content and append smart spacing action
  const existing = bar.innerHTML;
  const dirLabel = suggestion.direction === 'horizontal' ? 'H' : 'V';
  const gapLabel = WandUnits.formatLength(suggestion.matchedGapCm);

  // Check if we already have a smart-spacing action
  if (bar.querySelector('.sab-smart-spacing')) return;

  const actionHtml = `<span class="sab-smart-spacing" style="margin-left:8px;display:inline-flex;align-items:center;gap:4px;">
    <span style="color:#e639d5;font-weight:600;font-size:11px;">= ${gapLabel}</span>
    <button class="sab-btn" style="background:#e639d5;color:white;border:none;"
      onclick="createGapFromSmartSpacing()">Abstand fixieren</button>
  </span>`;

  bar.insertAdjacentHTML('beforeend', actionHtml);
  bar.style.display = 'flex';
}

function createGapFromSmartSpacing() {
  const snap = state.smartSpacing?.activeSnap;
  if (!snap) return;

  const suggestion = snap.snappedH || snap.snappedV;
  if (!suggestion) return;

  const cType = suggestion.direction === 'horizontal' ? 'GAP_H' : 'GAP_V';
  const pair  = suggestion.targetPair;
  const value = suggestion.matchedGapCm;

  // Determine frame A and B by position
  let frameAId, frameBId;
  if (suggestion.direction === 'horizontal') {
    const fA = getFrame(pair.frameAId), fB = getFrame(pair.frameBId);
    if (!fA || !fB) return;
    [frameAId, frameBId] = fA.x < fB.x ? [fA.id, fB.id] : [fB.id, fA.id];
  } else {
    const fA = getFrame(pair.frameAId), fB = getFrame(pair.frameBId);
    if (!fA || !fB) return;
    [frameAId, frameBId] = fA.y < fB.y ? [fA.id, fB.id] : [fB.id, fA.id];
  }

  const fA = getFrame(frameAId), fB = getFrame(frameBId);
  const label = `${fA.name} → ${fB.name}: ${WandUnits.formatLength(value)}`;

  const tried = _ruleTried();
  state.constraints.push({
    id: 'c' + state.nextConstraintId++,
    type: cType, priority: 2,
    frameA: frameAId, frameB: frameBId,
    value: parseFloat(value.toFixed(1)),
    userLabel: label, enabled: true,
  });

  applyAndCommit();
  if (tried()) return;
  saveToHistory();
  refreshAll();
  showRuleToast(`Abstand fixiert: ${WandUnits.formatLength(value)}`);

  // Clear the snap state
  state.smartSpacing.activeSnap = null;
}

// ---------------------------------------------------------------------------
// CLEANUP
// ---------------------------------------------------------------------------

function clearSmartSpacingSuggestions() {
  if (!state.smartSpacing) return;
  state.smartSpacing.currentSuggestions = [];
  // Don't clear activeSnap here — it's needed for "Abstand fixieren"
}

function clearSmartSpacingFull() {
  if (!state.smartSpacing) return;
  state.smartSpacing.currentSuggestions = [];
  state.smartSpacing.activeSnap = null;
  // Remove fix-action button if present
  const el = document.querySelector('.sab-smart-spacing');
  if (el) el.remove();
}

// ---------------------------------------------------------------------------
// INIT
// ---------------------------------------------------------------------------

function initSmartSpacing() {
  ensureSmartSpacingState();

  // Toggle handler — syncs with floating bar helper button
  const toggle = document.getElementById('toggle-smart-spacing');
  if (toggle) {
    toggle.checked = state.smartSpacing.active;
    toggle.onchange = (e) => {
      state.smartSpacing.active = e.target.checked;
      if (!e.target.checked) clearSmartSpacingFull();
      // Sync with canvas helper preference
      if (state.ui) {
        state.ui.smartSpacingEnabled = e.target.checked;
        if (window.saveCanvasHelperPreferences) saveCanvasHelperPreferences();
        if (window.updateCanvasHelperButtons) updateCanvasHelperButtons();
      }
    };
  }
}

// ---------------------------------------------------------------------------
// EXPOSE
// ---------------------------------------------------------------------------

window.ensureSmartSpacingState = ensureSmartSpacingState;
window.findSmartSpacingSuggestionsForBox = findSmartSpacingSuggestionsForBox;
window.applySmartSpacingSnap = applySmartSpacingSnap;
window.renderSmartSpacingSuggestions = renderSmartSpacingSuggestions;
window.clearSmartSpacingSuggestions = clearSmartSpacingSuggestions;
window.clearSmartSpacingFull = clearSmartSpacingFull;
window.showSmartSpacingFixAction = showSmartSpacingFixAction;
window.createGapFromSmartSpacing = createGapFromSmartSpacing;
window.initSmartSpacing = initSmartSpacing;
window.getSelectionBounds = getSelectionBounds;
window.getFrameBox = getFrameBox;
