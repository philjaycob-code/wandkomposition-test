// ============================================================
// WANDKOMPOSITION — Work data: UI (model in works.js)
// ============================================================
// - Inspector, section "Werk": the selected frame's work data.
// - Projekt → Werkliste: import a work list (CSV), export it (CSV).
// ============================================================

/** Fill the inspector's work fields for the selected frame. */
function updateWorkFields(f) {
  const box = document.getElementById('fe-work-fields');
  if (!box || !window.WandWorks) return;
  if (!box.dataset.built) {
    box.dataset.built = '1';
    box.innerHTML = WandWorks.FIELDS.map(x =>
      `<label for="fe-work-${x.key}">${escHtml(x.label)}</label>` +
      `<input type="text" id="fe-work-${x.key}" data-work-key="${x.key}" maxlength="${WandWorks.MAX_LEN}" autocomplete="off">`).join('');
    box.addEventListener('change', e => {
      const key = e.target && e.target.dataset ? e.target.dataset.workKey : null;
      if (key) setFrameWorkField(key, e.target.value);
    });
  }
  const w = (f && f.work) || WandWorks.empty();
  for (const x of WandWorks.FIELDS) {
    const el = document.getElementById('fe-work-' + x.key);
    // Also the focused field: an undo must not leave its old text standing
    // (a later blur would write it back). Typing never triggers this refresh.
    if (el && el.value !== (w[x.key] || '')) el.value = w[x.key] || '';
  }
  const cap = document.getElementById('fe-work-caption');
  if (cap) cap.textContent = WandWorks.caption(f) || 'Noch keine Werkdaten.';
}

/** One field of the selected frame's work data; one undo step. */
function setFrameWorkField(key, value) {
  const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
  if (!f || !WandWorks.FIELDS.some(x => x.key === key)) return false;
  const next = WandWorks.sanitize({ ...(f.work || {}), [key]: value });
  if (JSON.stringify(next) === JSON.stringify(f.work || null)) { updateWorkFields(f); return false; }
  f.work = next;
  applyAndCommit();
  saveToHistory();
  refreshUI();
  return true;
}

/**
 * Import a work list (CSV text). Rows matching a frame by name fill in its
 * work data; the others become new frames, set down in rows on the centre
 * line. One undo step.
 * @returns the summary also shown to the user, or null when nothing changed
 */
function importWorkList(text) {
  const read = WandWorks.readList(text, { units: WandUnits.getSystem() });
  if (read.error) { showRuleToast(read.error); return { error: read.error }; }
  const plan = WandWorks.planImport(read.items, state.frames);
  if (!plan.updates.length && !plan.creates.length) {
    showRuleToast('Keine verwertbaren Zeilen in der Werkliste.');
    return { updated: 0, created: 0, skipped: read.skipped };
  }
  for (const u of plan.updates) {
    const f = getFrame(u.frameId);
    if (f && u.item.work) f.work = u.item.work;
  }
  // New frames: rows from the left, 10 cm apart. In the first row every
  // work hangs with ITS centre on the centre line (the gallery convention);
  // a row that does not fit continues below, again on one common centre.
  // They may overlap what hangs there — the import does not arrange, it
  // brings the works onto the wall.
  const W = state.wall.width, gap = 10, margin = 10;
  let x = margin, rowCentreY = state.wall.height - WandCentreLine.get(state), rowH = 0;
  const created = [];
  for (const it of plan.creates) {
    const w = it.widthCm || 50, h = it.heightCm || 70;
    if (x > margin && x + w > W - margin) { x = margin; rowCentreY += rowH / 2 + gap + h / 2; rowH = 0; }
    const f = createFrame({ name: it.name, width: w, height: h, x, y: rowCentreY - h / 2, work: it.work,
      orientation: w > h ? 'landscape' : 'portrait' });
    state.frames.push(f);
    created.push(f.id);
    x += w + gap; rowH = Math.max(rowH, h);
  }
  applyAndCommit(created);
  saveToHistory();
  if (created.length) { state.selectedFrameIds = new Set(created); state.selectedFrameId = created.length === 1 ? created[0] : null; }
  refreshUI();
  const parts = [];
  if (plan.updates.length) parts.push(`${plan.updates.length} Bild${plan.updates.length === 1 ? '' : 'er'} ergänzt`);
  if (created.length) parts.push(`${created.length} neu angelegt`);
  if (read.skipped.length) parts.push(`${read.skipped.length} Zeile${read.skipped.length === 1 ? '' : 'n'} übersprungen (${read.skipped.slice(0, 3).map(s => 'Zeile ' + s.line + ': ' + s.reason).join('; ')}${read.skipped.length > 3 ? ' …' : ''})`);
  if (read.ignoredColumns.length) parts.push(`nicht erkannte Spalten: ${read.ignoredColumns.join(', ')}`);
  showRuleToast('Werkliste: ' + parts.join(' · ') + '.');
  return { updated: plan.updates.length, created: created.length, skipped: read.skipped, ignoredColumns: read.ignoredColumns };
}

function onWorkListFile(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { showRuleToast('Die Datei ist zu gross für eine Werkliste (über 2 MB).'); input.value = ''; return; }
  const reader = new FileReader();
  reader.onload = () => { importWorkList(String(reader.result || '')); input.value = ''; };
  reader.onerror = () => { showRuleToast('Die Datei konnte nicht gelesen werden.'); input.value = ''; };
  reader.readAsText(file);
}

function exportWorkList() {
  if (!state.frames.length) { showRuleToast('Keine Bilder auf der Wand.'); return false; }
  const csv = WandWorks.csv(state, { units: WandUnits.getSystem() });
  WandExport.load().then(() => WandExport._downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'werkliste.csv'));      // job 12: the plan's scripts may come later
  return true;
}
