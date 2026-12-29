// ============================================================
// NOKKOU – what holds a picture: a frame, nothing (a poster) or a stretcher (canvas) (job 30)
// ============================================================
// `f.kind`: absent = a frame, as every one before; 'poster' | 'canvas'. A picture is always content of one of
// these, never alone on the wall. A poster and a canvas end where the picture ends: no moulding, no passepartout,
// so `f.width` × `f.height` is the picture itself.
// A poster is glued: hardware 'edge-only', no hole, its two upper corners are what counts.
// Or it hangs in a poster rail: hardware 'poster-rail', one nail in the middle, above the picture (hardware.js).
// Loaded in every app (a project may be opened in each); only Zuhause and Gratis make one.
// ============================================================

window.WandKind = window.WandKind || {};

WandKind.ALL = ['frame', 'poster', 'canvas'];
WandKind.WORD = { frame: 'Rahmen', poster: 'Poster', canvas: 'Leinwand' };
WandKind.DEPTH_CM = { poster: 0.3, canvas: 2 };
/** How far it stands out from the wall (cm): set for this picture (`f.depthCm`, home-back.js), else what its kind or its frame type says, else 2. */
WandKind.depth = function (f, types) {
  const kind = WandKind.of(f), t = f.frameTypeId ? (types || []).find(q => q.id === f.frameTypeId) || (typeof getFrameType === 'function' ? getFrameType(f.frameTypeId) : null) : null;
  return kind === 'poster' ? WandKind.DEPTH_CM.poster : f.depthCm || WandKind.DEPTH_CM[kind] || (t && t.depthCm) || 2;
};
/** Usual sizes (cm), short side first; [w, h, name]. In an inch project the usual ones there. */
WandKind.SIZES = {
  poster: [[21, 29.7, 'A4'], [29.7, 42, 'A3'], [30, 40], [40, 50], [50, 70], [61, 91.5], [70, 100]],
  canvas: [[20, 30], [30, 30], [30, 40], [40, 60], [50, 70], [60, 80], [80, 120]],
};

WandKind.of = f => (f && (f.kind === 'poster' || f.kind === 'canvas') ? f.kind : 'frame');
/** No moulding and no passepartout around it. */
WandKind.bare = f => WandKind.of(f) !== 'frame';
/** Glued to the wall: nothing is drilled for it. */
WandKind.glued = f => WandKind.of(f) === 'poster' && !!f.hardware && f.hardware.type === 'edge-only';

/** What a picture has as this kind, before anything is measured. The size is left to the caller. */
WandKind.dress = function (f, kind) {
  if (kind === 'frame') delete f.kind; else f.kind = kind;
  f.frameTypeId = null; f.mounts = null; delete f.depthCm;
  f.mountOffset = Math.min(10, Math.round(f.height / 4));
  f.hardware = kind === 'poster' ? { type: 'edge-only', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false } : null;
  if (kind !== 'frame') {
    delete f.look; delete f.matHex; delete f.mouldingHex;
    f.shape = Math.abs(f.width - f.height) < 0.01 ? 'square' : 'rectangle';
  }
  return f;
};

/** Glued or in a poster rail: another way to fix it, the picture stays where it is. One undo step. */
WandKind.fix = function (f, rail) {
  if (!f || f.locked || WandKind.of(f) !== 'poster' || rail === WandHardware.above(f)) return false;
  if (WandKind._done(f)) return false;
  f.mounts = null; f.mountOffset = rail ? -10 : Math.min(10, Math.round(f.height / 4));
  f.hardware = { type: rail ? 'poster-rail' : 'edge-only', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
  saveToHistory(); refreshUI();
  return true;
};
/** Its hole is made or marked: said, and nothing changes. */
WandKind._done = function (f) {
  if (!WandExport.hangs(f, state) && !(window.WandMounting && WandMounting.get(state).marks[f.id])) return false;
  showRuleToast(`${WandChecks.called(f)} ist schon angezeichnet oder hängt. Nimm es zuerst unter „Hängen“ zurück.`);
  return true;
};

/** After loading: only known kinds, and nothing around a bare one. */
WandKind.sanitize = function (f) {
  if (WandKind.of(f) === 'poster' || !(Number(f.depthCm) > 0 && Number(f.depthCm) <= 20)) delete f.depthCm; else f.depthCm = Number(f.depthCm);
  if (!WandKind.bare(f)) { delete f.kind; return; }
  delete f.look; delete f.matHex; delete f.mouldingHex; f.frameTypeId = null;
  if (f.kind === 'poster' && !(f.hardware && ['edge-only', 'poster-rail'].includes(f.hardware.type))) WandKind.dress(f, 'poster');
  if (f.kind === 'canvas' && WandHardware.above(f)) f.hardware = null;
};

/**
 * Another kind for a picture that is there: the picture keeps its size and its middle, only what is around it comes
 * or goes. The hanger counts as not measured again. One undo step.
 * @returns {boolean}
 */
WandKind.change = function (f, kind) {
  if (!f || f.locked || !WandKind.ALL.includes(kind) || WandKind.of(f) === kind) return false;
  // Its hole is made or marked: another outside would move the edge, another hanger the hole.
  if (WandKind._done(f)) return false;
  const back = _noteFrames(), p = WandCard.picture(f), size = p.width >= 1 && p.height >= 1 ? p : { width: f.width, height: f.height }, open = !!window.WandHang && WandHang.assumed(f), cx = f.x + f.width / 2, cy = f.y + f.height / 2;
  WandKind.dress(f, kind);
  const edge = 2 * WandCard.look(f).bar;
  f.width = Math.round((size.width + edge) * 100) / 100; f.height = Math.round((size.height + edge) * 100) / 100;
  f.mountOffset = Math.min(10, Math.round(f.height / 4));
  if (open) f.assumedSize = { width: f.width, height: f.height }; else delete f.assumedSize;
  f.x = cx - f.width / 2; f.y = cy - f.height / 2;
  _fitOnWall(f, back.at.get(f.id));
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit([f.id]);
  if (_refusedSize(f, back)) return false;
  saveToHistory(); refreshUI(); _flyBack(back.at);
  const dim = WandUnits.formatDimensions(size.width, size.height);
  WandImagePool.showUndoToast({ poster: `Jetzt ein Poster, ${dim}. Es wird geklebt, ohne Loch.`, canvas: `Jetzt eine Leinwand, ${dim}. Miss den Aufhänger neu.`, frame: `Jetzt im Rahmen, das Bild misst ${dim}. Miss den Aufhänger neu.` }[kind], () => undo(), 6000);
  return true;
};
