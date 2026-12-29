// ============================================================
// CONTEXT MENU + FLOATING MENU SYSTEM
// ============================================================
// Extracted from app.js. Provides the viewport-aware floating
// menu system, right-click context menus, and shared constants
// (_modKey, _isMac, _alignIcons) used by both menus and the
// selection alignment panel in app.js.
// ============================================================

// Shared constants (var for cross-file global scope access)
var _modKey = navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+';
var _isMac = navigator.platform.includes('Mac');

var _alignIcons = {
  alignLeft:    WandIcons.svg('align-left'),
  alignCenterX: WandIcons.svg('align-center'),
  alignRight:   WandIcons.svg('align-right'),
  alignTop:     WandIcons.svg('align-top'),
  alignCenterY: WandIcons.svg('align-middle'),
  alignBottom:  WandIcons.svg('align-bottom'),
  distribH:     WandIcons.svg('distribute-h'),
  distribV:     WandIcons.svg('distribute-v'),
  centerH:      WandIcons.svg('align-center'),
  centerV:      WandIcons.svg('align-middle'),
  gap:          WandIcons.svg('fixed'),
};

// ---------------------------------------------------------------------------
// VIEWPORT-AWARE FLOATING MENU SYSTEM
// ---------------------------------------------------------------------------


/** Returns true if the event target is a text input — shortcuts should not fire.
 *  Delegates to the shared WandKeyboard.isEditableTarget helper so every
 *  gate in the app shares one canonical answer. Inline fallback keeps
 *  this safe even if keyboard-helpers.js fails to load. */
function _isTyping(e) {
  if (!e) return false;
  if (window.WandKeyboard && typeof WandKeyboard.eventIsFromEditableTarget === 'function') {
    return WandKeyboard.eventIsFromEditableTarget(e);
  }
  const t = e.target;
  if (!t) return false;
  if (t.isContentEditable === true) return true;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

let _activeMenu = null;

function closeFloatingMenus() {
  if (_activeMenu) {
    _activeMenu.remove();
    _activeMenu = null;
  }
}

/**
 * Open a viewport-aware floating menu portaled to document.body.
 * @param {HTMLElement} anchorEl - The trigger button
 * @param {Array} items - Array of { label, shortcut?, action?, disabled?, toggle?, toggled? } or 'divider'
 * @param {Object} [opts] - Options: { align: 'center'|'left'|'right', minWidth }
 */
function openFloatingMenu(anchorEl, items, opts = {}) {
  closeFloatingMenus();

  const portal = document.createElement('div');
  portal.className = 'fm-portal';

  // Backdrop for outside click
  const backdrop = document.createElement('div');
  backdrop.className = 'fm-backdrop';
  backdrop.onclick = () => closeFloatingMenus();
  portal.appendChild(backdrop);

  // Menu element
  const menu = document.createElement('div');
  menu.className = 'fm-menu';
  if (opts.minWidth) menu.style.minWidth = opts.minWidth + 'px';

  for (const item of items) {
    if (item === 'divider') {
      const div = document.createElement('div');
      div.className = 'fm-divider';
      menu.appendChild(div);
      continue;
    }
    const btn = document.createElement('button');
    btn.className = 'fm-item' + (item.disabled ? ' fm-disabled' : '');

    const labelSpan = document.createElement('span');
    labelSpan.className = 'fm-item-label';
    labelSpan.textContent = item.label;
    btn.appendChild(labelSpan);

    if (item.shortcut) {
      const sc = document.createElement('span');
      sc.className = 'fm-shortcut';
      sc.textContent = item.shortcut;
      btn.appendChild(sc);
    }

    if (item.toggle !== undefined) {
      const tog = document.createElement('span');
      tog.className = 'fm-toggle' + (item.toggled ? ' fm-toggle-on' : '');
      btn.appendChild(tog);
    }

    if (item.action && !item.disabled) {
      btn.onclick = () => {
        if (item.toggle !== undefined) {
          // Toggle items: call action but don't close menu
          item.action();
          // Update toggle visual
          const togEl = btn.querySelector('.fm-toggle');
          if (togEl) togEl.classList.toggle('fm-toggle-on');
          return;
        }
        closeFloatingMenus();
        item.action();
      };
    }
    menu.appendChild(btn);
  }

  portal.appendChild(menu);

  // Escape key
  const escHandler = (e) => {
    if (e.key === 'Escape') { closeFloatingMenus(); e.stopPropagation(); }
  };
  document.addEventListener('keydown', escHandler, true);

  // Store cleanup ref
  const origRemove = portal.remove.bind(portal);
  portal.remove = () => {
    document.removeEventListener('keydown', escHandler, true);
    origRemove();
    if (_activeMenu === portal) _activeMenu = null;
  };

  document.body.appendChild(portal);
  _activeMenu = portal;

  // Position after DOM insertion so we can measure
  positionFloatingMenu(menu, anchorEl, opts);

  // Reposition on resize
  const resizeHandler = () => {
    if (_activeMenu === portal) positionFloatingMenu(menu, anchorEl, opts);
  };
  window.addEventListener('resize', resizeHandler);
  const origRemove2 = portal.remove;
  portal.remove = () => {
    window.removeEventListener('resize', resizeHandler);
    origRemove2();
  };
}

function positionFloatingMenu(menuEl, anchorEl, opts = {}) {
  const pad = opts.viewportPaddingPx || 12;
  const gap = opts.offsetPx || 6;
  const align = opts.align || 'center';
  const anchor = anchorEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Measure menu
  menuEl.style.visibility = 'hidden';
  menuEl.style.position = 'fixed';
  menuEl.style.left = '0';
  menuEl.style.top = '0';
  const mw = menuEl.offsetWidth;
  const mh = menuEl.offsetHeight;
  menuEl.style.visibility = '';

  // Vertical: prefer above anchor
  let top;
  const spaceAbove = anchor.top - gap;
  const spaceBelow = vh - anchor.bottom - gap;
  if (spaceAbove >= mh + pad) {
    top = anchor.top - gap - mh;
  } else if (spaceBelow >= mh + pad) {
    top = anchor.bottom + gap;
  } else {
    // Not enough space either way — clamp
    top = Math.max(pad, Math.min(vh - mh - pad, anchor.top - gap - mh));
  }

  // Horizontal
  let left;
  if (align === 'left') {
    left = anchor.left;
  } else if (align === 'right') {
    left = anchor.right - mw;
  } else {
    left = anchor.left + anchor.width / 2 - mw / 2;
  }
  // Clamp to viewport
  left = Math.max(pad, Math.min(vw - mw - pad, left));
  top = Math.max(pad, Math.min(vh - mh - pad, top));

  menuEl.style.position = 'fixed';
  menuEl.style.left = left + 'px';
  menuEl.style.top = top + 'px';
}

// --- Zoom menu ---
function openZoomMenu(triggerEl) {
  const hasSel = getSelectedFrames().length > 0;
  openFloatingMenu(triggerEl, [
    { label: 'Reinzoomen', shortcut: _modKey + '+', action: () => zoomIn() },
    { label: 'Rauszoomen', shortcut: _modKey + '−', action: () => zoomOut() },
    'divider',
    { label: 'Zoom 100%', shortcut: _modKey + '0', action: () => setZoomTo100() },
    { label: 'Wand einpassen', shortcut: _modKey + '1', action: () => fitView() },
    { label: 'Auswahl heranholen', shortcut: _modKey + '2', action: () => centerSelectionInView(), disabled: !hasSel },
    'divider',
    { label: 'Schnellzoom', toggle: true, toggled: !!(state.ui && state.ui.fastZoom), action: () => toggleFastZoom() },
    'divider',
    { label: 'Schrittweite…', action: () => openNudgeModal() },
  ], { minWidth: 240 });
}

// --- Align menu ---
function openAlignMenu(triggerEl) {
  openFloatingMenu(triggerEl, [
    { label: 'Oberkante', action: () => alignSelectedFramesOnce('ALIGN_TOP') },
    { label: 'Unterkante', action: () => alignSelectedFramesOnce('ALIGN_BOTTOM') },
    { label: 'Linke Kante', action: () => alignSelectedFramesOnce('ALIGN_LEFT') },
    { label: 'Rechte Kante', action: () => alignSelectedFramesOnce('ALIGN_RIGHT') },
    { label: 'Horizontal mittig', action: () => alignSelectedFramesOnce('ALIGN_CENTER_H') },
    { label: 'Vertikal mittig', action: () => alignSelectedFramesOnce('ALIGN_CENTER_V') },
  ]);
}

// --- Distribute menu ---
function openDistributeMenu(triggerEl) {
  openFloatingMenu(triggerEl, [
    { label: 'Horizontal verteilen', action: () => distributeSelectedFramesOnce('h') },
    { label: 'Vertikal verteilen', action: () => distributeSelectedFramesOnce('v') },
  ]);
}

function renderFloatingControls() {
  renderCanvasToolToggle();
  updateCanvasHelperButtons();
  renderFloatingViewControls();
  renderFloatingSelectionActions();
}

// Keep backward compat alias
function renderSelectionActionBar() {
  renderFloatingControls();
}

// ---------------------------------------------------------------------------
// RIGHT-CLICK CONTEXT MENU
// ---------------------------------------------------------------------------

let _contextMenuEl = null;

function isContextMenuOpen() { return !!_contextMenuEl; }

function closeContextMenu() {
  if (_contextMenuEl) {
    _contextMenuEl.remove();
    _contextMenuEl = null;
  }
}

function positionMenuWithinViewport(menuEl, clientX, clientY, pad) {
  pad = pad || 12;
  document.body.appendChild(menuEl);
  // Render off-screen first to measure
  menuEl.style.left = '-9999px';
  menuEl.style.top = '-9999px';
  const rect = menuEl.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight;
  let x = clientX, y = clientY;
  if (x + rect.width + pad > vw) x = vw - rect.width - pad;
  if (y + rect.height + pad > vh) y = vh - rect.height - pad;
  if (x < pad) x = pad;
  if (y < pad) y = pad;
  menuEl.style.left = x + 'px';
  menuEl.style.top = y + 'px';
}

function _renderCtxItem(item, menu) {
  const btn = document.createElement('button');
  btn.className = 'ctx-item';
  if (item.disabled) btn.classList.add('disabled');
  if (item.danger) btn.classList.add('danger');

  const lbl = document.createElement('span');
  lbl.textContent = item.label;
  btn.appendChild(lbl);

  if (item.shortcut) {
    const sc = document.createElement('span');
    sc.className = 'ctx-shortcut';
    sc.textContent = item.shortcut;
    btn.appendChild(sc);
  }

  if (item.action && !item.disabled) {
    btn.onclick = () => {
      closeContextMenu();
      item.action();
    };
  }
  menu.appendChild(btn);
}

function openContextMenu(clientX, clientY, items, header) {
  closeContextMenu();
  closeFloatingMenus();

  const menu = document.createElement('div');
  menu.className = 'ctx-menu';

  // Header
  if (header) {
    const hdr = document.createElement('div');
    hdr.className = 'ctx-header';
    hdr.innerHTML = `<div class="ctx-header-title">${escHtml(header.title)}</div>`;
    if (header.meta) hdr.innerHTML += `<div class="ctx-header-meta">${escHtml(header.meta)}</div>`;
    menu.appendChild(hdr);
  }

  for (const item of items) {
    if (item === 'divider') {
      const d = document.createElement('div');
      d.className = 'ctx-divider';
      menu.appendChild(d);
      continue;
    }
    if (item.section) {
      const s = document.createElement('div');
      s.className = 'ctx-section-label';
      s.textContent = item.section;
      menu.appendChild(s);
      continue;
    }

    // --- Icon grid (alignment icons) ---
    if (item.iconGrid) {
      const grid = document.createElement('div');
      grid.className = 'ctx-icon-grid';
      for (const ic of item.iconGrid) {
        const b = document.createElement('button');
        b.className = 'ctx-icon-btn';
        if (ic.disabled) b.classList.add('disabled');
        b.innerHTML = ic.icon;
        b.title = ic.tooltip;
        b.setAttribute('aria-label', ic.tooltip);
        if (ic.action && !ic.disabled) {
          b.onclick = () => { closeContextMenu(); ic.action(); };
        }
        grid.appendChild(b);
      }
      menu.appendChild(grid);
      continue;
    }

    // --- Pill row (compact action buttons in a row) ---
    if (item.pillRow) {
      const row = document.createElement('div');
      row.className = 'ctx-pill-row';
      for (const p of item.pillRow) {
        const b = document.createElement('button');
        b.className = 'ctx-pill-btn';
        if (p.disabled) b.classList.add('disabled');
        if (p.icon) b.innerHTML = `<span class="ctx-pill-icon">${p.icon}</span>`;
        const lbl = document.createElement('span');
        lbl.textContent = p.label;
        b.appendChild(lbl);
        if (p.shortcut) {
          const sc = document.createElement('span');
          sc.className = 'ctx-shortcut';
          sc.textContent = p.shortcut;
          b.appendChild(sc);
        }
        if (p.tooltip) b.title = p.tooltip;
        if (p.action && !p.disabled) {
          b.onclick = () => { closeContextMenu(); p.action(); };
        }
        row.appendChild(b);
      }
      menu.appendChild(row);
      continue;
    }

    // --- Standard text item ---
    _renderCtxItem(item, menu);
  }

  // Escape closes
  const escHandler = (e) => {
    if (e.key === 'Escape') { closeContextMenu(); e.stopPropagation(); }
  };
  document.addEventListener('keydown', escHandler, true);

  // Click outside closes
  const outsideHandler = (e) => {
    if (!menu.contains(e.target)) {
      closeContextMenu();
    }
  };
  // Delay so the contextmenu event itself doesn't trigger close
  setTimeout(() => document.addEventListener('pointerdown', outsideHandler, true), 0);

  // Attach cleanup
  const origRemove = menu.remove.bind(menu);
  menu.remove = () => {
    document.removeEventListener('keydown', escHandler, true);
    document.removeEventListener('pointerdown', outsideHandler, true);
    origRemove();
  };

  _contextMenuEl = menu;
  positionMenuWithinViewport(menu, clientX, clientY);
}

function getSelectionBoundsCm(frames) {
  if (!frames.length) return null;
  const minX = Math.min(...frames.map(f => f.x));
  const minY = Math.min(...frames.map(f => f.y));
  const maxX = Math.max(...frames.map(f => f.x + f.width));
  const maxY = Math.max(...frames.map(f => f.y + f.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function duplicateSelectedFrames() {
  // One picture of a group. Zuhause: a tap chooses it, so it is copied like
  // any other and the copy hangs outside the group, as with copy and paste
  // (VIER-2). The other apps still refuse: their inspector hides the button
  // in this state, the keyboard and the context menu come through here.
  if (!(window.WandHome && WandHome.on()) && typeof isDeepSelectedGroupChild === 'function' && isDeepSelectedGroupChild()) {
    if (typeof showRuleToast === 'function') {
      showRuleToast('Duplizieren innerhalb einer Gruppe kommt später.');
    }
    return;
  }
  copySelectedFrames();
  pasteFrames();
}

function toggleSelectedFramesLocked() {
  const frames = getSelectedFrames();
  if (!frames.length) return;
  const allLocked = frames.every(f => f.locked);
  for (const f of frames) f.locked = !allLocked;
  saveToHistory();
  refreshUI();
  showRuleToast(allLocked ? 'Entsperrt' : 'Gesperrt');
}

function copyDrillDataForSelection() {
  const frames = getSelectedFrames();
  if (!frames.length || !WandPlan.allow('export')) return;
  let text = '';
  for (const f of frames) {
    const holes = getFrameHoles(f), mounts = holes.length ? holes : getFrameMounts(f);      // where to drill: a picture hook is counted in
    const e = frameEdges(f);
    text += `${f.name} (${WandUnits.formatDimensions(f.width, f.height)})\n`;
    if (WandExport.noDrill(f, state)) text += `  ${WandExport.noDrillText({ noDrill: true })}\n`;
    // Above a sloped ceiling: no wall there; not measured: nobody knows. Either way no figures. Where the nail is asked for, an assumed one is not judged, only the picture itself; a point somebody set, now outside the picture, is.
    const unknown = WandNail.unknown(f), high = unknown && _asksForNail() && WandHardware.frameStatus(f) !== 'invalid' && !WandShape.over(f).cm ? '' : WandShape.noHoles(f);
    if (WandExport.hangs(f, state)) {
      text += '  Hängt schon, kein Loch nötig\n';
    } else if (high) {
      text += `  ${high}\n`;
    } else if (unknown) {
      text += `  ${unknown === 'Noch nicht gemessen.' ? 'Aufhänger noch nicht gemessen.' : unknown}\n`;
    } else if (mounts.length > 0) {
      mounts.forEach((m, i) => {
        const fromLeft = WandUnits.formatLength(e.left + m.x);
        const fromBottom = WandUnits.formatLength(state.wall.height - (e.top + m.y));
        text += `  P${i+1}: ${fromLeft} ab links, ${fromBottom} ab Boden\n`;
      });
    } else {
      text += `  Bohrpunkt: ${WandUnits.formatLength(e.drillX)} ab links, ${WandUnits.formatLength(drillFromFloor(f))} ab Boden\n`;
    }
    if (!high && WandExport.hungElsewhere(f, state)) text += `  ${WandExport.ELSEWHERE}.\n`;
    if (holes.length && !high && !unknown && !WandExport.hangs(f, state) && WandMounting.hookCm(state) && WandHardware.hasDrillPoints(f, state)) text += `  Bilderhaken ${WandUnits.formatLength(WandMounting.hookCm(state))} eingerechnet.\n`;
    text += '\n';
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text.trim())
      .then(() => showRuleToast('Bohrdaten kopiert.'))
      .catch(() => showRuleToast('Kopieren fehlgeschlagen.'));
  } else {
    showRuleToast('Zwischenablage nicht verfügbar.');
  }
}

function addFrameAtCanvasPosition(xCm, yCm) {
  if (!WandPlan.allowFrames(1)) return;
  const f = createFrame({ x: Math.max(0, xCm - 25), y: Math.max(0, yCm - 35) });
  state.frames.push(f);
  selectFrame(f.id);
  saveToHistory();
  refreshAll();
}

function buildSingleFrameMenu(f) {
  const locked = f.locked;
  const header = {
    title: f.name,
    meta: WandUnits.formatDimensions(f.width, f.height) + (locked ? ' · Gesperrt' : ''),
  };
  const items = [
    { label: 'Details öffnen', action: () => {
      expandPanelAndScrollToSection('left', 'frame-editor');
    }},
    { label: 'Bild ersetzen', action: () => {
      expandPanelAndScrollToSection('left', 'frame-editor');
      setTimeout(() => document.getElementById('fe-image-upload-label')?.click(), 300);
    }},
    { label: 'Duplizieren', shortcut: _modKey + 'D', action: duplicateSelectedFrames },
    { label: locked ? 'Entsperren' : 'Sperren', shortcut: _modKey + 'L', action: toggleSelectedFramesLocked },
    'divider',
    { label: 'Auf Wandmitte (H)', action: () => centerFrameOnWallOnce(f.id) },
    { label: 'Auf Wandmitte (V)', action: () => centerFrameOnWallVerticalOnce(f.id) },
    { label: `Auf Mittellinie setzen (${WandUnits.formatLength(WandCentreLine.get(state), 0)})`, action: () => placeFramesOnCentreLine([f]) },
    ...(WandLedge.list(state).length ? [{ label: 'Auf die Bilderleiste stellen', action: () => placeFramesOnLedge([f]) }] : []),
    { label: `Mitte auf Augenhöhe halten (${WandUnits.formatLength(WandCentreLine.get(state), 0)})`, action: () => createCenterAtRule([f]) },
    { label: 'Deckenabstand halten', action: () => createMinEdgeRule([f], 'top') },
    { label: 'In Ansicht zentrieren', shortcut: _modKey + '2', action: centerSelectionInView },
  ];
  // Staircase alignment action (only visible for staircase walls)
  if (isStaircaseWall()) {
    items.push({ label: 'An Treppenlinie ausrichten', action: () => {
      alignFrameToStaircase(f.id);
      applyAndCommit([f.id], true, true);                  // a rule may hold it; others stay
      saveToHistory();
      refreshUI();
    }});
    items.push({ label: 'An Sicherheitslinie ausrichten', action: () => {
      if (f.locked) { showRuleToast('Bild ist gesperrt.'); return; }
      moveFrameToStaircaseSafetyLine(f);
      const onto = _ontoNow();
      applyAndCommit([f.id], true, true);
      saveToHistory();
      refreshUI();
      sayAfter(['Bild an Sicherheitslinie ausgerichtet.', onto()].filter(Boolean).join(' '));
    }});
    items.push({ label: f.staircaseLineLocked ? 'Fixierung an Sicherheitslinie lösen' : 'An Sicherheitslinie fixieren',
      action: () => toggleFrameStaircaseLock(f.id),
      disabled: f.locked,
    });
  }
  items.push('divider');
  items.push({ label: 'Bohrdaten kopieren', action: copyDrillDataForSelection });
  // Group actions
  const frameGroup = getGroupForFrame(f.id);
  if (frameGroup) {
    items.push('divider');
    items.push({ label: `Gruppe "${frameGroup.name}" auswählen`, action: () => selectGroup(frameGroup.id) });
    items.push({ label: 'Aus Gruppe entfernen', action: () => removeFramesFromGroup([f.id], frameGroup.id) });
    items.push({ label: 'Gruppe auflösen', action: () => ungroupById(frameGroup.id) });
  }
  items.push('divider');
  items.push({ label: 'Löschen', shortcut: _isMac ? '⌫' : 'Del', danger: true, action: deleteSelectedFrames });
  return { header, items };
}

function buildMultiFrameMenu(frames) {
  const n = frames.length;
  const bounds = getSelectionBoundsCm(frames);
  const header = {
    title: `${n} Bilder ausgewählt`,
    meta: bounds ? `${WandUnits.formatDimensions(bounds.width, bounds.height)} Auswahl` : '',
  };
  const items = [];

  // Safety checks for distance-lock awareness
  const alignStatus = canAlignSelection(frames);
  const alignBlocked = !alignStatus.ok && alignStatus.reason === 'distanceRulesBlockAlignment';

  // --- Section 1: Alignment icon grid (2 rows × 3) ---
  items.push({ section: 'Ausrichten' });
  items.push({ iconGrid: [
    { icon: _alignIcons.alignLeft,    tooltip: alignBlocked ? 'Fixierte Abstände blockieren Ausrichtung' : 'Linke Kanten ausrichten',      disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_LEFT') },
    { icon: _alignIcons.alignCenterX, tooltip: alignBlocked ? 'Fixierte Abstände blockieren Ausrichtung' : 'Horizontal mittig ausrichten', disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_CENTER_H') },
    { icon: _alignIcons.alignRight,   tooltip: alignBlocked ? 'Fixierte Abstände blockieren Ausrichtung' : 'Rechte Kanten ausrichten',     disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_RIGHT') },
    { icon: _alignIcons.alignTop,     tooltip: alignBlocked ? 'Fixierte Abstände blockieren Ausrichtung' : 'Oberkanten ausrichten',        disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_TOP') },
    { icon: _alignIcons.alignCenterY, tooltip: alignBlocked ? 'Fixierte Abstände blockieren Ausrichtung' : 'Vertikal mittig ausrichten',   disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_CENTER_V') },
    { icon: _alignIcons.alignBottom,  tooltip: alignBlocked ? 'Fixierte Abstände blockieren Ausrichtung' : 'Unterkanten ausrichten',       disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_BOTTOM') },
  ]});

  // --- Section 2: Distribute (3+ frames only) ---
  if (n >= 3) {
    items.push({ section: 'Verteilen' });
    items.push({ pillRow: [
      { icon: _alignIcons.distribH, label: 'Horizontal', tooltip: alignBlocked ? 'Fixierte Abstände blockieren Verteilung' : 'Horizontal verteilen', disabled: alignBlocked, action: () => distributeSelectedFramesOnce('h') },
      { icon: _alignIcons.distribV, label: 'Vertikal',   tooltip: alignBlocked ? 'Fixierte Abstände blockieren Verteilung' : 'Vertikal verteilen',   disabled: alignBlocked, action: () => distributeSelectedFramesOnce('v') },
    ]});
  }

  // --- Section 3: Layout ---
  items.push({ section: 'Layout' });
  if (n === 2) {
    const gapStatus = canCreateDistanceRule(frames);
    if (gapStatus.ok) {
      items.push({ pillRow: [
        { icon: _alignIcons.gap, label: 'Abstand fixieren', tooltip: 'Aktuellen Abstand als Layout-Regel speichern', action: () => createGapRuleFromSelection(getSelectedFrames()) },
      ]});
    } else if (gapStatus.reason === 'duplicateDistanceRule') {
      items.push({ pillRow: [
        { icon: _alignIcons.gap, label: 'Abstand bereits fixiert', tooltip: 'Zwischen diesen Bildern ist bereits ein Abstand fixiert', disabled: true },
      ]});
    } else {
      items.push({ pillRow: [
        { icon: _alignIcons.gap, label: 'Abstand fixieren', tooltip: gapStatus.message, disabled: true },
      ]});
    }
  } else {
    items.push({ pillRow: [
      { icon: _alignIcons.gap, label: 'Abstand fixieren', tooltip: 'Nur für genau 2 Bilder. Für 3+ Bilder: Gruppe erstellen.', disabled: true },
    ]});
  }
  // Persistent rules (Phase 4) — solved by the Cassowary solver.
  items.push({ section: 'Regeln' });
  if (n >= 3) {
    items.push({ pillRow: [
      { label: 'Gleiche Abstände H', tooltip: 'Abstände zwischen den Bildern (links → rechts) dauerhaft gleich halten', action: () => createEqualGapsRules(getSelectedFrames(), 'h') },
      { label: 'Gleiche Abstände V', tooltip: 'Abstände zwischen den Bildern (oben → unten) dauerhaft gleich halten', action: () => createEqualGapsRules(getSelectedFrames(), 'v') },
    ]});
  }
  if (n === 2 || n === 3) {
    items.push({ pillRow: [
      { label: n === 2 ? 'Symmetrisch zur Wandmitte' : 'Äussere symmetrisch um Mitte',
        tooltip: n === 2 ? 'Beide Bilder spiegelbildlich zur Wandmitte halten' : 'Linkes und rechtes Bild spiegelbildlich um das mittlere halten',
        action: () => createSymmetryRule(getSelectedFrames()) },
    ]});
  }
  items.push({ pillRow: [
    { label: 'Je auf Mittellinie', tooltip: `Jedes gewählte Bild einzeln mit seiner Mitte auf ${WandUnits.formatLength(WandCentreLine.get(state), 0)} setzen (ohne Regel)`, action: () => placeFramesOnCentreLine(getSelectedFrames()) },
    ...(WandLedge.list(state).length ? [{ label: 'Auf die Bilderleiste stellen', action: () => placeFramesOnLedge(getSelectedFrames()) }] : []),
    { label: 'Mitte auf Augenhöhe', tooltip: `Mitte der Auswahl ${WandUnits.formatLength(WandCentreLine.get(state), 0)} über dem Boden halten`, action: () => createCenterAtRule(getSelectedFrames()) },
    { label: 'Deckenabstand halten', tooltip: 'Aktuellen Abstand zur Decke als Mindestabstand speichern', action: () => createMinEdgeRule(getSelectedFrames(), 'top') },
  ]});
  items.push({ pillRow: [
    { label: state.selectedGroupId ? 'Gruppe zentrieren' : 'Auswahl zentrieren', action: centerSelectedGroupOnWallOnce },
    { label: 'Ansicht zentrieren', shortcut: _modKey + '2', action: centerSelectionInView },
  ]});

  // Staircase alignment (only for staircase walls)
  if (isStaircaseWall()) {
    items.push({ pillRow: [
      { label: 'An Treppenlinie ausrichten', action: alignSelectedToStaircase },
      { label: 'An Sicherheitslinie ausrichten', action: alignSelectedFramesToStaircaseSafetyLine },
    ]});
    const allLocked = frames.filter(f => !f.locked).every(f => f.staircaseLineLocked);
    const lockLabel = allLocked ? 'Fixierung an Sicherheitslinie lösen' : 'An Sicherheitslinie fixieren';
    items.push({ label: lockLabel, action: () => {
      const movable = frames.filter(f => !f.locked);
      if (movable.length === 0) { showRuleToast('Keine bewegbaren Bilder.'); return; }
      if (!allLocked) { fixToStaircaseSafetyLine(movable); return; }
      for (const f of movable) f.staircaseLineLocked = false;
      applyAndCommit([], true, true);
      saveToHistory();
      refreshUI();
      sayAfter('Fixierung gelöst.');
    }});
  }

  // --- Section 4: Actions ---
  items.push('divider');
  items.push({ pillRow: [
    { label: 'Duplizieren', shortcut: _modKey + 'D', action: duplicateSelectedFrames },
    { label: frames.every(f => f.locked) ? 'Entsperren' : 'Sperren', shortcut: _modKey + 'L', action: toggleSelectedFramesLocked },
  ]});
  items.push({ label: 'Bohrdaten kopieren', action: copyDrillDataForSelection });

  // --- Group actions ---
  const matchingGroup = getGroupMatchingSelection();
  const anyInGroup = frames.some(f => getGroupForFrame(f.id));

  if (matchingGroup) {
    // Selection exactly matches one group
    items.push({ label: 'Gruppe auflösen', shortcut: _modKey + '⇧G', action: () => ungroupById(matchingGroup.id) });
    items.push({ label: 'Gruppe duplizieren', action: () => duplicateGroup(matchingGroup.id) });
  } else if (n >= 2) {
    // Mixed selection: some in group, some not — or all ungrouped
    // Find if selection contains one group + extra frames
    const activeGroup = state.selectedGroupId ? getGroupById(state.selectedGroupId) : null;
    const ungroupedFrames = frames.filter(f => !getGroupForFrame(f.id));
    const groupedFrames = frames.filter(f => getGroupForFrame(f.id));

    // Detect how many distinct groups are in the selection
    const groupsInSelection = new Map(); // groupId → group
    for (const f of frames) {
      const fg = getGroupForFrame(f.id);
      if (fg && !groupsInSelection.has(fg.id)) groupsInSelection.set(fg.id, fg);
    }
    const distinctGroups = [...groupsInSelection.values()];

    if (distinctGroups.length >= 2) {
      // Multiple groups selected → offer merge
      const groupNames = distinctGroups.map(g => escHtml(g.name)).join(' + ');
      const ungroupedIds = ungroupedFrames.map(f => f.id);
      items.push({ label: `Gruppen zusammenführen (${groupNames})`, action: () => {
        mergeGroups(distinctGroups.map(g => g.id), ungroupedIds.length > 0 ? ungroupedIds : null);
      }});
    }

    if (activeGroup && ungroupedFrames.length > 0) {
      // Group is selected + extra ungrouped frames → offer to add them
      items.push({ label: `${ungroupedFrames.length === 1 ? ungroupedFrames[0].name : ungroupedFrames.length + ' Bilder'} zu „${activeGroup.name}" hinzufügen`, action: () => {
        addFramesToGroup(ungroupedFrames.map(f => f.id), activeGroup.id);
        const updated = getGroupById(activeGroup.id);
        if (updated) {
          state.selectedFrameIds = new Set(updated.frameIds);
          state.selectedFrameId = updated.frameIds[0] || null;
        }
        refreshUI();
      }});
    }

    if (!anyInGroup) {
      // All ungrouped → offer to create new group
      items.push({ label: 'Gruppe erstellen', shortcut: _modKey + 'G', action: createGroupFromSelection });
      if (state.groups.length > 0) {
        for (const g of state.groups) {
          items.push({ label: `Zu „${escHtml(g.name)}" hinzufügen`, action: () => addFramesToGroup(frames.map(f => f.id), g.id) });
        }
      }
    } else if (distinctGroups.length < 2 && ungroupedFrames.length > 0 && groupedFrames.length > 0) {
      // One group + ungrouped extras, no active group context
      items.push({ label: 'Neue Gruppe aus Auswahl', shortcut: _modKey + 'G', action: () => {
        for (const f of groupedFrames) {
          const oldGroup = getGroupForFrame(f.id);
          if (oldGroup) removeFramesFromGroup([f.id], oldGroup.id);
        }
        createGroupFromSelection();
      }});
    }
  }

  // --- Section 5: Delete ---
  items.push('divider');
  items.push({ label: `${n} Bilder löschen`, shortcut: _isMac ? '⌫' : 'Del', danger: true, action: deleteSelectedFrames });

  return { header, items };
}

function buildCanvasMenu(wallX, wallY) {
  const insideWall = wallX >= 0 && wallX <= state.wall.width && wallY >= 0 && wallY <= state.wall.height;
  const clampedX = Math.max(0, Math.min(state.wall.width, wallX));
  const clampedY = Math.max(0, Math.min(state.wall.height, wallY));
  const items = [];

  if (insideWall) {
    items.push({ label: 'Rahmen hinzufügen', action: () => addFrameAtCanvasPosition(clampedX, clampedY) });
    items.push('divider');
    if (window.addGuide) {
      items.push({ label: `Vertikale Hilfslinie bei ${WandUnits.formatLength(clampedX, 0)}`, action: () => {
        addGuide('vertical', clampedX); if (window.renderGuidesPanel) renderGuidesPanel(); saveToHistory();
      }});
      items.push({ label: `Horizontale Hilfslinie bei ${WandUnits.formatLength(clampedY, 0)}`, action: () => {
        addGuide('horizontal', clampedY); if (window.renderGuidesPanel) renderGuidesPanel(); saveToHistory();
      }});
      items.push('divider');
    }
  }

  items.push({ label: 'Wand einpassen', shortcut: _modKey + '1', action: fitView });
  items.push({ label: 'Ansicht zurücksetzen', action: resetView });
  if (state.selectedFrameIds.size > 0) {
    items.push({ label: 'Auswahl aufheben', action: () => selectFrame(null) });
  }
  items.push('divider');
  items.push({ label: 'Export / Drucken', shortcut: _modKey + 'E', action: () => {
    if (window.WandExport && WandExport.openExportModal) WandExport.openExportModal();
  }});

  return { header: null, items };
}

function handleCanvasContextMenu(e) {
  e.preventDefault();

  // Cancel any active interactions
  if (state.drag && state.drag.active) cancelFrameDrag(); else state.drag = null;      // pulled already: back to where it hung, or it would stay lifted and without an undo step
  if (state.marquee) { state.marquee = null; const w = document.getElementById('svg-wrapper'); if (w) w.classList.remove('is-marquee'); render(); }
  if (state.isPanning) { state.isPanning = false; state.panStart = null; const w = document.getElementById('svg-wrapper'); if (w) w.classList.remove('is-panning'); if (window.WandGlow) WandGlow.viewRests(); }

  const pt = getSvgPoint(e);
  const wallPt = toWall(pt.x, pt.y);

  // Detect what was right-clicked
  const frameEl = e.target.closest('[data-frame-id]');

  if (frameEl) {
    const fid = frameEl.dataset.frameId;
    const f = getFrame(fid);
    if (!f) return;

    // Right-click selection logic
    if (state.selectedFrameIds.has(fid)) {
      // Already in selection — keep it
      state.selectedFrameId = fid;
    } else {
      // Not in selection — select only this frame
      selectFrame(fid);
    }

    const frames = getSelectedFrames();
    if (frames.length === 1) {
      const { header, items } = buildSingleFrameMenu(frames[0]);
      openContextMenu(e.clientX, e.clientY, items, header);
    } else {
      const { header, items } = buildMultiFrameMenu(frames);
      openContextMenu(e.clientX, e.clientY, items, header);
    }
  } else {
    // Empty canvas
    const { items } = buildCanvasMenu(wallPt.x, wallPt.y);
    openContextMenu(e.clientX, e.clientY, items, null);
  }
}

// Attach context menu to SVG canvas
document.getElementById('wall-svg').addEventListener('contextmenu', handleCanvasContextMenu);

// ---------------------------------------------------------------------------
// Expose on window for cross-module access
// ---------------------------------------------------------------------------
window._modKey                  = _modKey;
window._isMac                   = _isMac;
window._isTyping                = _isTyping;
window.closeFloatingMenus       = closeFloatingMenus;
window.openFloatingMenu         = openFloatingMenu;
window.openZoomMenu             = openZoomMenu;
window.openAlignMenu            = openAlignMenu;
window.openDistributeMenu       = openDistributeMenu;
window.renderFloatingControls   = renderFloatingControls;
window.renderSelectionActionBar = renderSelectionActionBar;
window.isContextMenuOpen        = isContextMenuOpen;
window.closeContextMenu         = closeContextMenu;
window.openContextMenu          = openContextMenu;
window.duplicateSelectedFrames  = duplicateSelectedFrames;
window.toggleSelectedFramesLocked = toggleSelectedFramesLocked;
window.copyDrillDataForSelection = copyDrillDataForSelection;
window.addFrameAtCanvasPosition = addFrameAtCanvasPosition;
window.handleCanvasContextMenu  = handleCanvasContextMenu;
