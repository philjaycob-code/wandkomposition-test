// ============================================================
// WANDKOMPOSITION — Centre line (Mittellinie) of the project
// ============================================================
// Galleries hang every work with its centre on ONE height above the
// floor, but there is no single standard (roughly 140–155 cm; 57 in is
// 145 cm). The height is therefore a project setting:
//
//   state.projectSettings.centreLineCm   (optional; absent = DEFAULT_CM)
//
// It is the height of the "Augenhöhe" guide, of new "Mitte auf
// Augenhöhe" rules, of composition templates on a free wall, and of
// "Auf Mittellinie setzen". Existing rules keep the height they were
// created with — a rule stores its own value.
// Read through WandCentreLine.get (cleans the stored value on read, like
// the check tolerance). Loaded before every module that uses it.
// ============================================================

window.WandCentreLine = window.WandCentreLine || {};

WandCentreLine.DEFAULT_CM = 145;
WandCentreLine.MIN_CM = 50;
WandCentreLine.MAX_CM = 250;
WandCentreLine.PRESETS_CM = [140, 145, 150, 155];

/** A usable centre-line height in cm, or null. */
WandCentreLine.clean = function (v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) && n >= WandCentreLine.MIN_CM && n <= WandCentreLine.MAX_CM ? Math.round(n * 100) / 100 : null;
};

/** The project's centre line above the floor, in cm. */
WandCentreLine.get = function (s) {
  s = s || window.state;
  const v = WandCentreLine.clean(s && s.projectSettings ? s.projectSettings.centreLineCm : null);
  return v == null ? WandCentreLine.DEFAULT_CM : v;
};

/** y (wall coordinates, from the top) that puts a frame's centre on the line. */
WandCentreLine.yFor = function (frame, s) {
  s = s || window.state;
  return s.wall.height - WandCentreLine.get(s) - frame.height / 2;
};

// ------------------------------------------------------------
// Actions (one undo step each)
// ------------------------------------------------------------

/** Change the project's centre line. The "Augenhöhe" guide follows. */
function setCentreLine(raw, opts = {}) {
  const cm = opts.cm ? WandCentreLine.clean(raw) : WandCentreLine.clean(WandUnits.parseNumberInput(raw));
  if (cm == null || cm >= state.wall.height) {
    showRuleToast(`Mittellinie zwischen ${WandUnits.formatLength(WandCentreLine.MIN_CM, 0)} und ` +
      `${WandUnits.formatLength(Math.min(WandCentreLine.MAX_CM, state.wall.height), 0)} angeben.`);
    updateCentreLineUI(true);
    return false;
  }
  if (cm === WandCentreLine.get(state)) { updateCentreLineUI(true); return false; }
  state.projectSettings = { ...(state.projectSettings || { unitSystem: 'metric' }), centreLineCm: cm };
  for (const g of (state.guides || [])) {
    if (g.type === 'eye-level') { g.position = state.wall.height - cm; g.name = `Augenhöhe (${WandUnits.formatLength(cm, 0)})`; }
  }
  applyAndCommit();
  saveToHistory();
  refreshUI();
  if (typeof renderGuidesPanel === 'function') renderGuidesPanel();
  updateCentreLineUI(true);
  return true;
}

/**
 * Move each given frame so that ITS centre sits on the centre line (no
 * rule is created). Locked frames stay. Rules still win: the result says
 * how many frames ended up on the line.
 */
function placeFramesOnCentreLine(frames) {
  frames = (frames || []).filter(Boolean);
  if (!frames.length) { showRuleToast('Zuerst Bilder auswählen.'); return null; }
  const movable = frames.filter(f => !f.locked);
  if (!movable.length) { showRuleToast('Alle gewählten Bilder sind gesperrt.'); return { moved: 0, onLine: 0, locked: frames.length }; }
  for (const f of movable) f.y = WandCentreLine.yFor(f, state);
  applyAndCommit(movable.map(f => f.id));
  saveToHistory();
  refreshUI();
  const onLine = movable.filter(f => Math.abs(f.y - WandCentreLine.yFor(f, state)) < 0.05).length;
  const h = WandUnits.formatLength(WandCentreLine.get(state), 0);
  const locked = frames.length - movable.length;
  const said = applyAndCommit.said, ruled = !!said && said.held;
  let msg = onLine === movable.length
    ? `${onLine} Bild${onLine === 1 ? '' : 'er'} mit der Mitte auf ${h} gesetzt.`
    : `${onLine} von ${movable.length} Bildern liegen auf ${h}. ${ruled ? 'Die übrigen werden von Regeln gehalten.' : 'Die übrigen haben dort keinen Platz.'}`;
  if (locked) msg += ` ${locked} gesperrt.`;
  sayAfter(msg, movable.length > 1);                     // of several it says how many are on the line, for one the rule in words
  return { moved: movable.length, onLine, locked };
}

function placeSelectionOnCentreLine() {
  return placeFramesOnCentreLine(typeof getSelectedFrames === 'function' ? getSelectedFrames() : []);
}

// ------------------------------------------------------------
// UI (Projekt → Einstellungen)
// ------------------------------------------------------------

function updateCentreLineUI(force) {
  const cm = WandCentreLine.get(state);
  const inp = document.getElementById('centre-line-input');
  if (inp && (force || document.activeElement !== inp)) WandUnits.setInputValue(inp, cm);
  const box = document.getElementById('centre-line-presets');
  if (box) {
    // Built once per unit system, then only toggled: rebuilding the buttons
    // while one is being clicked (the field's blur fires a change first)
    // would swallow the click.
    const unit = WandUnits.getSystem();
    if (box.dataset.unit !== unit) {
      box.dataset.unit = unit;
      box.innerHTML = WandCentreLine.PRESETS_CM.map(p =>
        `<button type="button" class="btn btn-tiny btn-secondary centre-line-preset" data-cm="${p}" ` +
        `onclick="setCentreLine(${p}, { cm: true })">${WandUnits.formatLength(p, 0)}</button>`).join('');
    }
    for (const b of box.children) {
      const on = Number(b.dataset.cm) === cm;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  const btn = document.getElementById('btn-centre-line-apply');
  if (btn) {
    const n = typeof getSelectedFrames === 'function' ? getSelectedFrames().length : 0;
    btn.disabled = n === 0;
    btn.textContent = n > 1 ? `${n} Bilder auf Mittellinie` : 'Auswahl auf Mittellinie';
  }
  document.querySelectorAll('[data-eye-level-title]').forEach(b => {
    b.title = `Augenhöhe (${WandUnits.formatLength(cm, 0)} v. Boden)`;
  });
}
