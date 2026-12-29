// ============================================================
// WANDKOMPOSITION — Motif library (free museum works)
// ============================================================
// Data in motifs-data.js (generated), pictures in motifs/. Works released
// CC0 / public domain by the museums; sources in docs/MOTIFS.md.
//
// A motif becomes an ordinary pool image: its file is read from the app's
// own folder (no museum is contacted) and stored like an upload. The asset
// remembers `motifId`, so the same motif is not added twice. "Leere Rahmen
// füllen" gives every empty frame of the open wall the unused motif whose
// proportions lose the least to cropping — one undo step.
// ============================================================

window.WandMotifs = window.WandMotifs || {};

WandMotifs.list = function () {
  return (window.WandMotifData && Array.isArray(WandMotifData.motifs)) ? WandMotifData.motifs : [];
};
WandMotifs.find = id => WandMotifs.list().find(m => m.id === id) || null;
WandMotifs.inCategory = cat => WandMotifs.list().filter(m => !cat || cat === 'alle' || m.cat === cat);

/** The pool asset made from a motif, or null. */
WandMotifs.assetOf = function (id) {
  return (state.imageAssets || []).find(a => a && a.motifId === id) || null;
};

/** Put a motif into the pool (or return the asset already there). No undo step. When it cannot be stored: null, and `onError` tells it. */
WandMotifs.ensureAsset = async function (id, onError = msg => WandImagePool._toast(msg)) {
  const m = WandMotifs.find(id);
  if (!m) return null;
  const have = WandMotifs.assetOf(id);
  if (have) return have;
  const res = await fetch(`motifs/${m.id}.jpg`);
  if (!res.ok) throw new Error(`motifs/${m.id}.jpg: ${res.status}`);
  const file = new File([await res.blob()], `${m.id}.jpg`, { type: 'image/jpeg' });
  return WandImagePool.addImageFromFile(file, {
    commitHistory: false, motifId: m.id, displayName: `${m.artist}: ${m.title}`,
    onError,
  });
};

WandMotifs.emptyFrames = function () {
  return (state.frames || []).filter(f => !f.imageAssetId && !f.imageId && !f.imageDataUrl);
};

/** Motif per frame: least cropping first, each motif once while they last. */
WandMotifs.match = function (frames, motifs) {
  const out = [];
  let left = [];
  for (const f of frames) {
    if (!left.length) left = motifs.slice();
    if (!left.length) break;
    const want = Math.log(f.width / f.height);
    const loss = m => Math.abs(Math.log(m.width / m.height) - want);
    const best = left.reduce((a, b) => (loss(b) < loss(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    out.push({ frameId: f.id, motifId: best.id });
  }
  return out;
};

function _moAfter() {
  if (!(window.WandHang && WandHang.on())) state.ui.imageStripExpanded = true;
  if (typeof saveToHistory === 'function') saveToHistory();
  refreshUI();
  WandImagePool.renderStrip();
  if (WandMotifs.isOpen()) WandMotifs._render();
}

/** Add one motif; with a frame id it is also hung in that frame. */
WandMotifs.add = async function (id, frameId) {
  const asset = await WandMotifs.ensureAsset(id);
  if (!asset) return null;
  if (frameId) WandImagePool.applyAssetToFrame(asset.id, frameId, { commitHistory: false, silent: true });
  _moAfter();
  return asset;
};

/** Fill the empty frames of the open wall; those that stay empty for want of room are told once. @returns {Promise<number>} frames filled */
WandMotifs.fillEmpty = async function (cat) {
  const plan = WandMotifs.match(WandMotifs.emptyFrames(), WandMotifs.inCategory(cat));
  const ready = [];
  for (const p of plan) ready.push({ ...p, asset: await WandMotifs.ensureAsset(p.motifId, () => {}) });
  let n = 0;
  for (const p of ready) {
    if (p.asset && WandImagePool.applyAssetToFrame(p.asset.id, p.frameId, { commitHistory: false, silent: true })) n++;
  }
  const failed = ready.filter(p => !p.asset).length;
  if (ready.length > failed) _moAfter();
  if (failed) WandImagePool._toast(WandImagePool.notStoredText(failed).trim());
  return n;
};

// ---- Dialog ------------------------------------------------

WandMotifs._cat = 'alle';
WandMotifs._busy = false;

WandMotifs.isOpen = () => document.getElementById('motifs-overlay')?.style.display === 'flex';

const _moHome = () => !!window.WandHang && WandHang.on();

function _moTarget() {
  const ids = [...(state.selectedFrameIds || [])];
  return ids.length === 1 ? state.frames.find(f => f.id === ids[0]) || null : null;
}

WandMotifs._render = function () {
  const tabs = document.getElementById('motifs-tabs'), list = document.getElementById('motifs-list');
  if (!tabs || !list) return;
  const cats = [['alle', 'Alle'], ...((window.WandMotifData && WandMotifData.categories) || [])];
  tabs.innerHTML = cats.map(([id, label]) =>
    `<button type="button" role="tab" class="furniture-tab" data-cat="${escHtml(id)}" aria-selected="${id === WandMotifs._cat}">${escHtml(label)}</button>`).join('');
  const target = _moTarget();
  list.innerHTML = WandMotifs.inCategory(WandMotifs._cat).map(m => {
    const inPool = !!WandMotifs.assetOf(m.id);
    const hang = window.WandHang && WandHang.on(), done = !target && (hang ? inPool && WandImagePool.getImageAssetUsage(WandMotifs.assetOf(m.id).id).count > 0 : inPool);
    const label = target ? 'In den Rahmen' : hang ? (done ? 'Platziert' : 'Platzieren') : (inPool ? 'Im Bildpool' : 'In den Bildpool');
    return `<li class="motif-card" data-motif-id="${escHtml(m.id)}">
      <img src="motifs/thumb/${escHtml(m.id)}.jpg" alt="" loading="lazy">
      <div class="motif-title">${escHtml(m.title)}</div>
      <div class="motif-meta">${escHtml(m.artist)}, ${escHtml(m.year)}<br><a href="${escHtml(m.page)}" target="_blank" rel="noopener noreferrer">${escHtml(m.museum)} ${WandIcons.svg('external', 12)}</a></div>
      <button type="button" class="btn btn-small btn-secondary" data-action="add" aria-label="${escHtml(`${label}: ${m.title}`)}"${done ? ' disabled' : ''}>${done ? WandIcons.svg('check', 13) + ' ' : ''}${label}</button>
    </li>`;
  }).join('');
  const n = WandMotifs.emptyFrames().length;
  const fill = document.getElementById('btn-motifs-fill');
  fill.disabled = !n || WandMotifs._busy;
  if (_moHome()) {                                              // a row like the others; without an empty frame there is nothing to fill
    fill.innerHTML = `<span>Leere Rahmen füllen</span><small>${n}</small>`;
    fill.hidden = !n;
  } else fill.textContent = n ? `${n} ${n === 1 ? 'leeren' : 'leere'} Rahmen füllen` : 'Keine leeren Rahmen';
  document.getElementById('motifs-target').textContent = target
    ? `Das gewählte Motiv kommt in „${target.name}“.`
    : _moHome() ? '' : 'Motive landen im Bildpool. Von dort ziehst du sie in einen Rahmen.';
};

WandMotifs.open = function () {
  const ov = document.getElementById('motifs-overlay');
  if (!ov) return;
  WandMotifs._render();
  ov.style.display = 'flex';
};

WandMotifs.close = function () {
  const ov = document.getElementById('motifs-overlay');
  if (ov) ov.style.display = 'none';
};

async function _moRun(job) {
  if (WandMotifs._busy) return;
  WandMotifs._busy = true;
  try { await job(); }
  catch (e) {
    console.warn('[Motive]', e);
    showRuleToast('Das Motiv konnte nicht geladen werden. Bitte die Seite neu laden und nochmals versuchen.');
  } finally {
    WandMotifs._busy = false;
    if (WandMotifs.isOpen()) WandMotifs._render();
  }
}

(function initMotifsUI() {
  if (!document.getElementById('motifs-overlay')) return;
  if (document.documentElement.dataset.app === 'home') { document.getElementById('btn-motifs-fill').className = 'hf-row'; document.querySelector('.motifs-bar').classList.add('pl-rows'); }
  document.getElementById('btn-motifs-close').addEventListener('click', () => WandMotifs.close());
  document.getElementById('btn-motifs')?.addEventListener('click', () => WandMotifs.open());
  document.getElementById('motifs-tabs').addEventListener('click', e => {
    const t = e.target.closest('[data-cat]');
    if (!t) return;
    WandMotifs._cat = t.dataset.cat;
    WandMotifs._render();
    document.getElementById('motifs-list').scrollTop = 0;
    document.querySelector(`#motifs-tabs [data-cat="${t.dataset.cat}"]`)?.focus();
  });
  document.getElementById('motifs-list').addEventListener('click', e => {
    const li = e.target.closest('.motif-card');
    if (!li || !e.target.closest('[data-action="add"]')) return;
    const target = _moTarget();
    if (!target && window.WandHang && WandHang.on()) {
      if (!WandMotifs.emptyFrames().length && !WandPlan.allowFrames(1)) return;
      _moRun(async () => {
        const asset = await WandMotifs.ensureAsset(li.dataset.motifId);
        if (asset) { WandMotifs.close(); WandHang.hang([asset]); }
      });
      return;
    }
    _moRun(async () => {
      if (await WandMotifs.add(li.dataset.motifId, target && target.id) && target) WandMotifs.close();
    });
  });
  document.getElementById('btn-motifs-fill').addEventListener('click', () => _moRun(async () => {
    const n = await WandMotifs.fillEmpty(WandMotifs._cat);
    if (!n) return;
    WandMotifs.close();
    showRuleToast(`${n} Rahmen mit Motiven gefüllt. Rückgängig nimmt alle wieder heraus.` + WandImagePool.notStoredText(WandMotifs.emptyFrames().length));
  }));
})();
