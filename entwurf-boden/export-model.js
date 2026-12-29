// ============================================================
// WANDKOMPOSITION – Export Model & Unit Utilities
// ============================================================
// All export geometry uses millimetres internally.
// PDF points are only computed inside the PDF rendering layer.
// ============================================================

window.WandExport = window.WandExport || {};

// Shared internal helper – converts '#rrggbb' to [r, g, b] in 0–1 range
WandExport._hexToRgb01 = function(hex) {
  const c = (hex || '#4361ee').replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16) / 255,
    parseInt(c.slice(2, 4), 16) / 255,
    parseInt(c.slice(4, 6), 16) / 255,
  ];
};
// Backward-compat alias
window._hexToRgb01 = WandExport._hexToRgb01;

// ---------------------------------------------------------------------------
// PDF-LIB LAZY LOADER
// ---------------------------------------------------------------------------
// pdf-lib (vendored, ~525 KB) is only needed when a PDF is generated, so it
// is not part of the initial page load. Every PDF entry point awaits this
// before touching `window.PDFLib`. Idempotent: the <script> is injected once
// and concurrent callers share the same promise. A failed load clears the
// cached promise so the next export can retry.
WandExport.PDF_LIB_SRC = 'pdf-lib.min.js';
WandExport._pdfLibPromise = null;

WandExport.ensurePdfLib = function() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (WandExport._pdfLibPromise) return WandExport._pdfLibPromise;
  WandExport._pdfLibPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = WandExport.PDF_LIB_SRC;
    script.async = true;
    script.onload = () => {
      if (window.PDFLib) resolve(window.PDFLib);
      else fail();
    };
    script.onerror = fail;
    function fail() {
      script.remove();
      WandExport._pdfLibPromise = null;
      reject(new Error('pdf-lib ist nicht geladen.'));
    }
    document.head.appendChild(script);
  });
  return WandExport._pdfLibPromise;
};

// Warm the cache once the app is idle so the first export does not wait on
// the network. Purely an optimisation — exports still await ensurePdfLib().
(function prefetchPdfLibWhenIdle() {
  const start = () => { WandExport.ensurePdfLib().catch(() => {}); };
  const idle = () => {
    if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 5000 });
    else setTimeout(start, 2000);
  };
  if (document.readyState === 'complete') idle();
  else window.addEventListener('load', idle, { once: true });
})();

// ---------------------------------------------------------------------------
// THE PLAN'S SCRIPTS, LOADED LATER (job 12)
// ---------------------------------------------------------------------------
// The plan's dialog and the files it makes are needed only when the plan is
// opened, so they are not part of the first load (on a slow line the wall
// stands about half a second sooner). This file stays: the hole helpers above
// are read while the wall is drawn. `WandExport.load()` adds the scripts in
// their order once; opening the plan waits for it; once the page is idle they
// are fetched anyway, so the first opening does not wait. Under ?test=1 they
// load right after the page's own scripts (before the load event), so tests
// see the full WandExport; ?lazy=1 keeps the real behaviour for its own test.
WandExport.LATER = [
  'export-bounds.js', 'export-strategy.js', 'export-smart-cards.js', 'export-printshop.js',
  'export-check-report.js', 'export-type.js', 'export-install.js', 'export-plan.js', 'export-no-print.js',
  'export-print-preview.js', 'export-preflight.js', 'export-room.js', 'export-modal.js', 'home-export.js',
];
WandExport._laterPromise = null;
WandExport._laterRan = new Set();       // scripts that ran: a second try adds only the others (their consts are declared once)
WandExport.ready = false;

WandExport.load = function () {
  if (WandExport.ready) return Promise.resolve();
  if (WandExport._laterPromise) return WandExport._laterPromise;
  WandExport._laterPromise = new Promise((resolve, reject) => {
    const todo = WandExport.LATER.filter(f => !WandExport._laterRan.has(f));
    let left = todo.length, failed = false;
    const settle = () => {
      if (--left > 0) return;
      if (failed) { WandExport._laterPromise = null; reject(new Error('Der Plan liess sich nicht laden.')); return; }
      WandExport.ready = true;
      if (WandExport.initExportModal) WandExport.initExportModal();
      resolve();
    };
    for (const src of todo) {
      const s = document.createElement('script');
      s.src = src; s.async = false;                           // run in the listed order
      s.onload = () => { WandExport._laterRan.add(src); settle(); };
      s.onerror = () => { failed = true; s.remove(); settle(); };
      document.head.appendChild(s);
    }
  });
  return WandExport._laterPromise;
};

/** Opening the plan before its scripts are there: load them, then open (export-modal.js puts the real one here). */
WandExport.LATER_FAILED = 'Der Plan lässt sich gerade nicht öffnen. Prüfe die Verbindung und versuche es noch einmal.';
WandExport.openExportModal = function (...args) {
  return WandExport.load().then(() => {
    // 12a: a try that works takes away the message of the one before (it would stand over the open plan)
    const t = document.getElementById('wand-toast-pool');
    if (t && t.textContent === WandExport.LATER_FAILED && window.WandImagePool && WandImagePool._toastDismiss) WandImagePool._toastDismiss();
    return WandExport.openExportModal(...args);
  }, () => {
    if (window.showRuleToast) showRuleToast(WandExport.LATER_FAILED);
  });
};

// "Export / Drucken" answers before its scripts are there (export-modal.js binds it again once they are).
document.addEventListener('click', e => {
  if (!WandExport.ready && e.target.closest && e.target.closest('#btn-export-open')) WandExport.openExportModal();
});

(function loadLater() {
  const q = new URLSearchParams(location.search), now = q.has('test') && !q.has('lazy');
  const start = () => { WandExport.load().catch(() => {}); };
  if (now) {                                                  // tests: after the page's own scripts, before the load event
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
    return;
  }
  const idle = () => { if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 5000 }); else setTimeout(start, 2000); };
  if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
})();

// ---------------------------------------------------------------------------
// UNIT CONVERSIONS
// ---------------------------------------------------------------------------

WandExport.cmToMm   = (cm)  => cm  * 10;
WandExport.mmToCm   = (mm)  => mm  / 10;
WandExport.mmToInch = (mm)  => mm  / 25.4;
WandExport.mmToPt   = (mm)  => mm  * 72 / 25.4;
WandExport.ptToMm   = (pt)  => pt  * 25.4 / 72;

/**
 * Format a millimetre value for display.
 * mode: 'metric' (default) | 'imperial' | 'auto' (uses project setting)
 * precision: 'cm' | 'mm' (metric only)
 */
WandExport.formatMeasurement = function(mm, mode = 'auto', precision = 'mm') {
  // 'auto' uses the project's unit system
  if (mode === 'auto' && window.WandUnits) mode = WandUnits.getSystem();
  if (mode === 'imperial') {
    const inches = WandExport.mmToInch(mm);
    return `${inches.toFixed(2)}"`;
  }
  if (precision === 'cm') {
    return `${(mm / 10).toFixed(1)} cm`;
  }
  return `${mm.toFixed(1)} mm`;
};

/**
 * Everything a 1:1 template has to cover: the pictures and, when their holes are
 * entered, the picture ledges (ledge.js) with those holes. Boxes in mm.
 */
WandExport.printItems = function (model) {
  return [...model.frames, ...(model.ledges || []).filter(l => l.drillPoints.length).map(l => {
    const top = Math.min(l.yMm, ...l.drillPoints.map(d => d.absYMm)), low = Math.max(l.yMm + l.heightMm, ...l.drillPoints.map(d => d.absYMm));
    return { ...l, name: l.label, yMm: top, heightMm: low - top };
  })];
};
/**
 * The same boxes with every hole in them: what the paper, its sheets and its bounds have to cover. The nail of a picture hook can lie above
 * the picture (its hanger is nearer to the top edge than the hook is long); the picture's own edges stay with printItems.
 */
WandExport.printBoxes = model => WandExport.printItems(model).map(f => {
  const ys = WandExport.knownHoles(f).map(d => d.absYMm), top = Math.min(f.yMm, ...ys), low = Math.max(f.yMm + f.heightMm, ...ys);
  return top < f.yMm || low > f.yMm + f.heightMm ? { ...f, yMm: top, heightMm: low - top } : f;
});

/**
 * Does this picture or ledge hang already ("Hängt", mounting.js), where the plan has it now? Then nothing is drilled for
 * it any more: no cross, no figure, no finding about its hole on any sheet. One the plan has moved since gets its hole
 * again: there somebody wants to drill once more. On a gallery rail no picture has a hole anyway.
 */
WandExport.hangs = function (item, s) {
  if (!window.WandMounting || !WandMounting.get(s).hung[item.id]) return false;
  if (window.WandRail && WandRail.isRail(s) && !(window.WandLedge && WandLedge.is(item))) return false;
  return !WandMounting.status(item, s).changed;
};

/** On a wall with a gallery rail: the wall as the sheets with holes see it (WandRail.toScrew), when a ledge is still to be put up there and they have something to show. Else null. */
WandExport.screwWall = function (s) {
  if (!window.WandRail || !WandRail.isRail(s)) return null;
  const d = WandRail.toScrew(s);
  return d && WandLedge.list(s).some(z => !WandExport.hangs(z, s) && (WandLedge.screws(z).length || WandLedge.standing(z, s.frames).length)) ? d : null;
};
WandExport.isRailFlow = workflow => ['rail', 'railcsv'].includes(workflow);
/** The wall a format is made from: the rail sheet and its list see all of it, every other format what is screwed. */
WandExport.sheetWall = (s, workflow) => (WandExport.isRailFlow(workflow) ? s : WandExport.screwWall(s) || s);

/** What is still drilled on a wall, for the safety check: pictures whose hole is known, ids of the ledges, and the names of those nobody knows yet. */
WandExport.toDrill = s => ({ frames: s.frames.filter(f => !WandExport.hangs(f, s) && WandExport.holeKnown(f, s)), unknown: s.frames.filter(f => !WandExport.holeKnown(f, s)).map(f => f.name),
  ledges: (window.WandLedge ? WandLedge.list(s) : []).filter(z => !WandExport.hangs(z, s)).map(z => z.id) });

/** On a wall with a gallery rail a sheet with holes leaves the pictures on cords out (WandRail.toScrew): it says so, or '' when there are none. */
WandExport.railText = model => { const s = WandExport.sourceOf(model); return s && s.allFrames && s.allFrames.length > s.frames.length ? 'Bilder an der Galerieschiene brauchen kein Loch und sind hier nicht gezeichnet.' : ''; };

/** A picture that was hung and that the plan has elsewhere since: its hole is a new one, and every place that gives it says so (KW-6, SW-1): each cross of a sheet in real size as well, somebody may hold only that sheet. */
WandExport.hungElsewhere = (item, s) => !!window.WandMounting && !!WandMounting.get(s).hung[item.id] && !(window.WandRail && WandRail.isRail(s) && !(window.WandLedge && WandLedge.is(item))) && WandMounting.status(item, s).changed === 'plan';
/** The one sentence about it, beside its hole and its figures, on paper and in the app. */
WandExport.ELSEWHERE = 'Hängt schon, im Plan aber an einer anderen Stelle';
WandExport.elsewhereText = names => (names.length ? `${WandExport.ELSEWHERE}: ${names.join(', ')}. Hier steht der neue Platz.` : '');
/** Sentence for a sheet about what hangs already, or ''. Without it somebody would look for a missing hole. */
WandExport.hungText = model => (model.hung ? `Hängt schon, darum ohne Bohrloch: ${model.hung.join(', ')}.` : '');

/**
 * With a picture hook the nail goes in higher than the picture hangs. The drill points of the model ARE the holes, that is the nails
 * (getFrameDrillPointsMm), so every cross and every height of every sheet is where to drill, as in "Aufhängen". Each sheet says so in one short
 * sentence, or '' without a hook. It only informs: nobody has to add anything.
 */
WandExport.hookLen = (model, units) => (model && model.hookMm ? (units === 'imperial' ? _ioLen(model.hookMm, units) : `${String(+(model.hookMm / 10).toFixed(2)).replace('.', ',')} cm`) : '');
WandExport.hookText = (model, units) => (model && model.hookMm ? `Bilderhaken ${WandExport.hookLen(model, units)} eingerechnet.` : '');
/** After the sum to fill in for a hanger nobody has measured: the figure that is given (edgeFloorMm, edgeTopMm) has the hook in it, and the result is the nail. */
WandExport.hookInSum = (model, units) => (model && model.hookMm ? ` Der Bilderhaken (${WandExport.hookLen(model, units)}) ist in der vorgegebenen Zahl schon drin.` : '');

/** Which pictures lie on each other in the plan, for a sheet, or ''. Whoever holds only the sheet must not take it for a mistake. id: only what concerns this one. */
WandExport.overlapNote = function (model, id = null) {
  const said = WandChecks.overlapTexts(WandChecks.overlapPairs(model.frames.map(f => ({ id: f.id, name: f.name, x: f.xMm / 10, y: f.yMm / 10, width: f.widthMm / 10, height: f.heightMm / 10, widthMm: f.widthMm })), id && [id]));
  return said.length ? `${said.join(' ')} So sind sie im Plan.` : '';
};

/**
 * Did somebody say "Hier nicht bohren" about this picture or ledge in the mode "Aufhängen" (mounting.js putOff)? Only that:
 * what was left for later there is not kept at all. Its crosses and measures stay on every sheet (owner), each with the note
 * of noDrillText beside it. As in the mode itself it is over once the picture moves in the plan or hangs, and back when the
 * move is taken back; another nail or hook changes nothing.
 */
WandExport.noDrill = function (item, s) {
  if (!window.WandMounting || !WandMounting.get(s).putOff[item.id]) return false;
  if (!(window.WandLedge && WandLedge.is(item)) && ((window.WandRail && WandRail.isRail(s)) || !WandHardware.hasDrillPoints(item, s))) return false;      // no hole of its own
  return WandMounting.status(item, s).state === 'putOff';
};
/** The one note beside such a hole, the same on every sheet and in the app; '' for all others. q: a picture or ledge of the model, or a row. */
WandExport.noDrillText = q => (!q || !q.noDrill ? '' : q.nr ? `Nr. ${q.nr}: Hier nicht bohren` : 'Hier nicht bohren');
/** The names of those pictures and ledges in a model. */
WandExport.noDrillNames = model => [...(model.ledges || []).filter(l => l.noDrill && l.drillPoints.length).map(l => l.label), ...model.frames.filter(f => f.noDrill).map(f => f.name)];
/** How far the nearest of `others` lies outside the box around `holes` ([x, y] each), sideways or up and down; negative: inside it. */
const _emReach = (holes, others) => { const xs = holes.map(p => p[0]), ys = holes.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return Math.min(...others.map(([x, y]) => Math.max(x0 - x, x - x1, y0 - y, y - y1))); };
/**
 * The frames around those crosses in a small plan (k: pt per mm): id → how far the frame reaches from the cross. Never so far that
 * the cross of another picture lies in it, where drilling is fine; without room for a frame there is no entry, the names say it.
 */
WandExport.noDrillFrames = function (model, k) {
  const at = hs => hs.map(d => [d.absXMm * k, d.absYMm * k]), items = [...model.frames.map(f => ({ q: f, holes: at(WandExport.shownHoles(f)), base: 6 })), ...(model.ledges || []).map(l => ({ q: l, holes: at(l.drillPoints || []), base: 5 }))].filter(i => i.holes.length), out = new Map();
  const others = items.filter(i => !i.q.noDrill).flatMap(i => i.holes);
  for (const { q, holes, base } of items) if (q.noDrill) {
    const half = Math.min(base, _emReach(holes, others) - 3);      // 3: the other one's circle
    if (half >= base - 2) out.set(q.id, half);
  }
  return out;
};
/** Frames that lie on each other become one, so no edge runs through a cross; not when a cross where drilling is fine (`fine`, [x, y] each) would come to lie in it. boxes: [x0, y0, x1, y1]. */
WandExport.joinBoxes = function (boxes, fine, clear = 3) {
  const all = boxes.map(b => [...b]), free = b => !fine.some(([x, y]) => x > b[0] - clear && x < b[2] + clear && y > b[1] - clear && y < b[3] + clear);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], u = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
    if (a[0] < b[2] + 1 && b[0] < a[2] + 1 && a[1] < b[3] + 1 && b[1] < a[3] + 1 && free(u)) { all[i] = u; all.splice(j, 1); i = -1; break; }
  }
  return all;
};
/**
 * The same frames on the screen, px: one around all crosses of a picture or ledge, never with the cross of another one in it where
 * drilling is fine; without room there is none. items: every drawn cross, [{ off, holes: [[x, y], …], half, arm }].
 */
WandExport.noDrillBoxes = function (items) {
  const with_ = items.filter(i => i.holes.length), fine = with_.filter(i => !i.off), out = [];
  for (const i of with_) if (i.off) {
    const half = Math.min(i.half, ...fine.map(q => _emReach(i.holes, q.holes) - q.arm - 1));
    if (half < i.half * 0.7) continue;
    const xs = i.holes.map(p => p[0]), ys = i.holes.map(p => p[1]); out.push([Math.min(...xs) - half, Math.min(...ys) - half, Math.max(...xs) + half, Math.max(...ys) + half]);
  }
  return WandExport.joinBoxes(out, fine.flatMap(q => q.holes), Math.max(0, ...fine.map(q => q.arm)));
};
/** Is every one of them framed in a plan drawn with this k? Only then a sheet may say so. */
WandExport.allFramed = (model, k) => WandExport.noDrillFrames(model, k).size === WandExport.noDrillNames(model).length;
/** The same for a whole sheet, with who said so, or ''. ring: the sheet has a plan where all these holes are framed (allFramed). */
WandExport.noDrillNote = (names, ring = false) => (!names.length ? '' : `${WandExport.noDrillText({ noDrill: true })}: ${names.join(', ')}. So hast du es beim Aufhängen festgelegt.${ring ? ' Ihre Kreuze sind im Plan schwarz umrandet.' : ''}`);

/**
 * Why the hole of a picture is NOT known, or null when it is: 'size' (nobody confirmed the size) or 'hanger' (not
 * measured, measured without load, or outside the picture). The one rule for every format: where something is
 * missing there is no drill cross. Screws of a ledge are entered by hand and always known.
 */
WandExport.nailGap = f => (f.hangs ? null : f.sizeAssumed ? 'size' : (f.drillPoints || []).some(d => d.hardwareStatus && d.hardwareStatus !== 'measured') ? 'hanger' : null);

/** The same as a sentence for a template, where the cross would be. */
WandExport.noCrossText = function (f) {
  if (f.hangs) return 'Hängt schon, darum kein Bohrkreuz.';
  const gap = WandExport.nailGap(f);
  if (!gap) return '';
  if (gap === 'size') return 'Grösse nur angenommen, darum kein Bohrkreuz.';
  if (f.hardware && f.hardware.type === 'poster-rail') return 'Schnur nicht gemessen, darum kein Bohrkreuz.';
  return f.hardware && f.hardware.status === 'estimated' ? 'Draht nicht unter Last gemessen, darum kein Bohrkreuz.' : 'Aufhänger nicht gemessen, darum kein Bohrkreuz.';
};

/** The holes that may be drawn as a cross. */
WandExport.knownHoles = f => (WandExport.nailGap(f) ? [] : f.drillPoints || []);

/**
 * Zuhause and Gratis: the sheets have gaps to fill in where something was not measured, never an assumed figure. The
 * Galerie keeps its own way: the standard value, marked "~" and explained.
 */
WandExport.fillIn = () => document.documentElement.dataset.app === 'home';
/** A name the app gave on upload, "Bild 3": a number of its own, not one the user chose. */
WandExport.autoName = name => WandChecks.autoName(name);
/** The holes a sheet that is not 1:1 shows. */
WandExport.shownHoles = f => (WandExport.fillIn() ? WandExport.knownHoles(f) : f.drillPoints || []);
/** Pictures of the model whose nail is still unknown (none in the Galerie, see above). */
WandExport.openFrames = model => (WandExport.fillIn() ? model.frames.filter(WandExport.nailGap) : []);
/** The same question for a frame of the state: can the safety check say something about its hole? Nothing is open about one that hangs. */
WandExport.holeKnown = (f, s) => !WandExport.fillIn() || WandExport.hangs(f, s) || !WandZones.guessed(f, s);
/** "Bei Bild 2 und Bild 3 …" or '' */
WandExport.unknownText = names => (!names.length ? '' : `Noch nicht geprüft: ${names.join(', ')}. Dort steht noch nicht fest, wo der Nagel hinkommt.`);

// ---------------------------------------------------------------------------
// DRILL POINT BUILDER
// ---------------------------------------------------------------------------

/**
 * Build the list of drill points for a frame.
 * Supports multiple mount points per frame.
 * Returns coordinates in mm.
 *
 * A drill point is the HOLE, the same one WandHoles.of names: with a picture hook the nail, one hook length above the hanger. Here and nowhere
 * else the hook is taken off, so no sheet can forget it and none may add it again. hangerMm (only with a hook): how far the hanger itself lies
 * below the top edge of the picture, what somebody measures at the frame (WandExport.hangerMm).
 */
WandExport.getFrameDrillPointsMm = function(frame, wallWidthCm, wallHeightCm, s) {
  const { cmToMm } = WandExport;

  // Frames without hanging hardware have no drill point (hardware.js).
  if (window.WandHardware && !WandHardware.hasDrillPoints(frame, s)) return [];
  const status = window.WandHardware ? WandHardware.frameStatus(frame, s) : 'measured';

  // Resolve mount points: use frame.mounts if available, else legacy single mount
  const mounts = (frame.mounts && frame.mounts.length > 0)
    ? frame.mounts
    : [{ x: frame.width / 2, y: frame.mountOffset }];

  const hook = window.WandMounting ? WandMounting.hookCm(s || window.state) : 0;
  return mounts.map((m, i) => {
    const absXMm = cmToMm(frame.x + m.x);
    const absYMm = cmToMm(frame.y + m.y - hook);
    return {
      id:     `${frame.id}_dp${i}`,
      label:  mounts.length > 1 ? `Bohrpunkt ${i+1}` : 'Bohrpunkt',
      xMm:    cmToMm(m.x),
      yMm:    cmToMm(m.y - hook),
      absXMm,
      absYMm,
      fromFloorMm:      cmToMm(wallHeightCm) - absYMm,
      fromRightWallMm:  cmToMm(wallWidthCm)  - absXMm,
      fromLeftWallMm:   absXMm,
      fromTopWallMm:    absYMm,
      fromFrameLeftMm:  cmToMm(m.x),
      fromFrameTopMm:   cmToMm(m.y - hook),
      fromFrameRightMm: cmToMm(frame.width - m.x),
      ...(hook ? { hangerMm: cmToMm(m.y) } : {}),
      // 'measured' | 'estimated' | 'unmeasured' | 'invalid' — only
      // 'measured' is a real drill position; the rest are marked "~".
      hardwareStatus:   status,
    };
  });
};

/** From the top edge of the picture down to its hanger (mm), whatever holds it. */
WandExport.hangerMm = d => d.hangerMm ?? d.fromFrameTopMm;

// ---------------------------------------------------------------------------
// EXPORT MODEL ADAPTER
// ---------------------------------------------------------------------------

/**
 * options:
 *   selectedOnly: boolean  – if true, export only state.selectedFrameIds
 *   onWarn: fn(msg)        – called with any non-fatal warnings
 *   onError: fn(msg)       – called with blocking errors; returns null on error
 */
WandExport.createExportModelFromState = function(appState, options = {}) {
  // As wide as the wall was measured, also where the plan kept another width: from here on every sheet, figure, drawing and check has that wall.
  if (window.WandMounting) appState = WandMounting.asMeasured(appState);
  const { cmToMm } = WandExport;
  const { selectedOnly = false, onWarn = console.warn, onError = console.error } = options;

  if (!appState.frames || (appState.frames.length === 0 && !appState.allFrames)) {
    onError('Keine Bilder vorhanden. Bitte zuerst Bilder hinzufügen.');
    return null;
  }

  // Frame selection
  let framesToExport = appState.frames;
  if (selectedOnly) {
    const ids = appState.selectedFrameIds;
    if (ids && ids.size > 0) {
      framesToExport = appState.frames.filter(f => ids.has(f.id));
    } else {
      onWarn('Keine Bilder ausgewählt – alle Bilder werden exportiert.');
    }
  }

  const wallW = appState.wall.width;
  const wallH = appState.wall.height, planned = appState.wall.plannedWidth ?? wallW;
  const room = WandExport.roomOf(appState);

  // Zuhause: a name the app gave on upload ("Bild 13") counts in the order of the upload, the numbers on paper and
  // in the app from the left. On paper such a picture is called by its number, so no other number stands beside it.
  const no = WandExport.fillIn() ? WandMounting.numbers(appState) : null;
  const label = f => (no && WandExport.autoName(f.name) ? `Bild ${no.get(f.id)}` : f.name);
  const frames = framesToExport.map(f => {
    const ft = appState.frameTypes ? appState.frameTypes.find(t => t.id === f.frameTypeId) : null;

    // Sanity checks
    if (f.x < 0 || f.y < 0 || f.x + f.width > wallW || f.y + f.height > wallH) {
      onWarn(`"${f.name}" liegt teilweise ausserhalb der Wand.`);
    }
    const mounts = (window.WandHardware && !WandHardware.hasDrillPoints(f, appState)) ? []
      : (f.mounts && f.mounts.length > 0) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
    for (const m of window.WandHardware && WandHardware.above(f) ? [] : mounts) {
      if (m.x < 0 || m.x > f.width || m.y < 0 || m.y > f.height) {
        onWarn(`"${f.name}": Halterung liegt ausserhalb des Rahmens.`);
        break;
      }
    }

    const hangs = WandExport.hangs(f, appState), drillPoints = hangs ? [] : WandExport.getFrameDrillPointsMm(f, wallW, wallH, appState);

    // Resolve shape: prefer instance-level (V1 spec: copied at apply-time),
    // fall back to type-level shape, default 'rectangle'.
    const shape = f.shape || (ft && ft.shape) || 'rectangle';

    return {
      id:            f.id,
      name:          label(f), ...(no ? { no: no.get(f.id) } : {}),
      widthMm:       cmToMm(f.width),
      heightMm:      cmToMm(f.height),
      xMm:           cmToMm(f.x),
      yMm:           cmToMm(f.y),
      color:         f.color || '#4361ee',
      orientation:   f.orientation,
      shape,
      frameTypeName: ft ? ft.name : null,
      mountOffsetMm: cmToMm(f.mountOffset),
      ...(hangs ? { hangs } : WandExport.hungElsewhere(f, appState) ? { elsewhere: true } : {}), ...(!hangs && WandExport.noDrill(f, appState) ? { noDrill: true } : {}),
      sizeAssumed: !hangs && !!(window.WandHang && WandHang.assumed(f)),      // nobody confirmed the size (home-hang.js)
      standsOn: (l => l ? l.id : null)(window.WandLedge ? WandLedge.under(f, appState) : null),
      hardware: {
        type:   f.hardware ? f.hardware.type : null,
        status: hangs ? 'hung' : window.WandHardware ? WandHardware.frameStatus(f, appState) : 'measured',
      },
      drillPoints,
    };
  });

  // What hangs already, by name, for the sentence on the sheets (hungText). Absent otherwise.
  const hungLedges = (window.WandLedge ? WandLedge.list(appState) : []).filter(z => WandExport.hangs(z, appState)), hung = [...hungLedges.map(z => z.label), ...frames.filter(f => f.hangs).map(f => f.name)];

  const hookMm = window.WandMounting && frames.some(f => f.drillPoints.length) ? cmToMm(WandMounting.hookCm(appState)) : 0;
  const model = {
    ...(hookMm ? { hookMm } : {}),
    wall: {
      widthMm:  cmToMm(wallW),
      heightMm: cmToMm(wallH),
      ...(planned !== wallW ? { plannedMm: cmToMm(planned) } : {}),      // the plan's width, where the wall was measured otherwise (widthText)
    },
    // Keep-clear zones (zones.js) — always the whole wall, also for a
    // selected-only export: they are part of the room, not the selection.
    zones: (window.WandZones ? WandZones.list(appState) : []).map(z => ({
      id: z.id, kind: z.kind, label: z.label,
      blocks: WandZones.kindOf(z).blocks,
      xMm: cmToMm(z.x), yMm: cmToMm(z.y), widthMm: cmToMm(z.width), heightMm: cmToMm(z.height), ...(z.orY === undefined ? {} : { orYMm: cmToMm(z.orY) }), ...(z.moved ? { moved: { xMm: cmToMm(z.moved.x), yMm: cmToMm(z.moved.y), toMm: cmToMm(z.moved.to) } } : {}),      // orY: another height it may have (WandZones.places); moved: where the plan has it (WandZones.inPlan)
      clearanceMm: cmToMm(z.clearanceCm || 0),
      ...(WandZones.kindOf(z).cables ? { cables: WandZones.cablesOf(z) } : {}),
      // kindOf needs these again when the pre-flight and the drill table check the holes: without them a lamp, a
      // basin or a radiator has no lane there.
      ...(z.furniture ? { furniture: z.furniture } : {}),
      ...(z.niche ? { niche: z.niche } : {}),
    })),
    // Datum lines (datums.js): extra references the drill table measures from.
    datums: (window.WandDatums ? WandDatums.list(appState) : []).map(d => ({
      id: d.id, kind: d.kind, label: d.label, orientation: d.orientation, positionMm: cmToMm(d.positionCm),
    })),
    frames,
    // The ledges these pictures stand on (ledge.js): they have to be put up first.
    ledges: (window.WandLedge ? WandLedge.list(appState) : []).filter(z => !hungLedges.includes(z) && (frames.some(f => f.standsOn === z.id) || (!selectedOnly && WandLedge.screws(z).length))).map(z => ({
      ...(WandExport.hungElsewhere(z, appState) ? { elsewhere: true } : {}),
      id: z.id, label: z.label, ...(WandExport.noDrill(z, appState) ? { noDrill: true } : {}), xMm: cmToMm(z.x), yMm: cmToMm(z.y), widthMm: cmToMm(z.width), heightMm: cmToMm(z.height),
      // Its screw holes, when entered (same fields as a frame's drill points).
      drillPoints: WandLedge.screws(z).map(p => { const x = cmToMm(p.x), y = cmToMm(p.y);
        return { xMm: x - cmToMm(z.x), yMm: y - cmToMm(z.y), fromFrameLeftMm: x - cmToMm(z.x), fromFrameTopMm: y - cmToMm(z.y), fromFrameRightMm: cmToMm(z.x + z.width) - x, absXMm: x, absYMm: y, fromLeftWallMm: x, fromRightWallMm: cmToMm(wallW) - x, fromTopWallMm: y, fromFloorMm: cmToMm(wallH) - y }; }) })),
    // Bohrplan only when every exported frame has valid hardware (spec §6).
    plan: (() => {
      if (!window.WandHardware) return { kind: 'drill', title: 'Bohrplan', summary: '' };
      const s = WandHardware.planSummary(framesToExport.filter(f => !WandExport.hangs(f, appState)), appState), up = frames.filter(f => f.hangs).length;
      if (up) { if (!s.total) s.kind = 'drill'; s.counts.hung = up; }
      return { kind: s.kind, title: WandHardware.planTitle(s.kind), summary: !up ? WandHardware.summaryText(s) : [s.total ? WandHardware.summaryText(s) : '', up === 1 ? '1 hängt schon' : `${up} hängen schon`].filter(Boolean).join(' · '),
               counts: s.counts, problems: s.problems };
    })(),
    checks: WandExport.buildChecksForExport(appState),
    decisions: JSON.parse(JSON.stringify(Array.isArray(appState.decisions) ? appState.decisions : [])),
    // Layout variant on the wall (variants.js) — named on every sheet.
    variant: (() => {
      const v = window.WandVariants ? WandVariants.active(appState) : null;
      return v ? { id: v.id, name: v.name } : null;
    })(),
    generatedAt: new Date().toISOString(),
    // A wall joined to others at corners (room.js): its letter and what lies behind each corner. Absent otherwise.
    ...(room ? { room } : {}),
    ...(hung.length ? { hung } : {}),
  };
  if (!model.frames.length && !model.ledges.length && !hungLedges.length) { onError('Keine Bilder vorhanden. Bitte zuerst Bilder hinzufügen.'); return null; }
  // The wall this model was made from: the open one, or a parked wall of the
  // room (room.js). Sheets that draw furniture or check cables read it here,
  // never the global state. Not enumerable: the model's JSON stays as it was.
  Object.defineProperty(model, 'source', { value: appState });
  return model;
};

/** Where the wall was measured otherwise than planned: the sentence for every sheet, or ''. */
WandExport.widthText = (model, units) => (model.wall.plannedMm ? WandMounting.widthText(_ioWith(model.wall.widthMm, units), _ioWith(model.wall.plannedMm, units)) : '');

/** Which walls this one is joined to at its corners, or null for a wall on its own. */
WandExport.roomOf = function (s) {
  const id = window.WandRoom ? WandRoom.idOf(s) : null, root = id ? WandRoom.root(s) : null;
  if (!id || !WandRoom.row(root, id)) return null;
  const n = WandRoom.neighbours(root, id), w = WandWalls.list(root).find(q => q.id === id), side = q => q ? { letter: WandRoom.letter(root, q.wallId), angle: q.angle } : null;
  return { letter: WandRoom.letter(root, id), name: w.name, left: side(n.left), right: side(n.right) };
};

/**
 * Words for the two sides of a wall on the sheets. Where a wall is joined at that corner, the corner is
 * the thing to measure from and is named; a wall on its own reads as it always did.
 */
WandExport.sides = function (model) {
  const r = model && model.room, L = r && r.left, R = r && r.right, corner = q => `Ecke ${q.letter}`;
  return {
    left: L ? `ab ${corner(L)}` : 'von links', right: R ? `ab ${corner(R)}` : 'von rechts',
    leftHead: L ? `ab ${corner(L)}` : 'ab links', rightHead: R ? `ab ${corner(R)}` : 'ab rechts',
    leftWall: L ? `zur ${corner(L)}` : 'zur Wand links', rightWall: R ? `zur ${corner(R)}` : 'zur Wand rechts',
    leftEdge: L ? `von der Ecke zu Wand ${L.letter}` : 'von der linken Wandkante', rightEdge: R ? `von der Ecke zu Wand ${R.letter}` : 'von der rechten Wandkante',
    // "Wand B (Sofawand) · links Ecke zu A · rechts Ecke zu C, 135°"
    foot: !r ? '' : [`Wand ${r.letter}${/^Wand \d+$/.test(r.name) ? '' : ` (${r.name})`}`, ...[[L, 'links'], [R, 'rechts']].filter(q => q[0]).map(([q, w]) => `${w} Ecke zu ${q.letter}${q.angle === 90 ? '' : `, ${String(q.angle).replace('.', ',')}°`}`)].join('  ·  '),
  };
};

/** Usual cable zones of a wall as the safety check sees them: real corners only, and cables coming round a corner. */
WandExport.safetyLanes = function (model, country) {
  const src = WandExport.sourceOf(model), wall = { width: model.wall.widthMm / 10, height: model.wall.heightMm / 10 }, r = model.room;
  const lanes = WandSafety.lanes(WandZones.list(src), wall, country, r ? { left: !!r.left, right: !!r.right } : undefined);
  return r ? [...lanes, ...WandRoom.neighbourLanes(src, WandRoom.idOf(src), !!WandSafety.COUNTRIES[country].level)] : lanes;
};

/** State behind a model (see above); models made elsewhere mean the open wall. */
WandExport.sourceOf = model => (model && model.source) || window.state;

/**
 * Layout check report (WandChecks) converted to mm for the export model.
 * Always evaluated on the WHOLE wall — a selected-only export still
 * documents every rule. Returns null when layout-checks.js is not loaded.
 */
WandExport.buildChecksForExport = function(appState) {
  if (!window.WandChecks) return null;
  const { cmToMm } = WandExport;
  const mm = v => (v == null ? null : cmToMm(v));
  // The rules are the plan's and are met or not in the plan's wall, as the app says; what cannot hang is asked of the wall as it was measured.
  const e = WandChecks.evaluate(appState), own = Object.hasOwn(appState, 'planned') && WandChecks.evaluate(appState.planned);
  if (own) { e.rules = own.rules; Object.assign(e.summary, { rules: own.summary.rules, rulesPassed: own.summary.rulesPassed, allPass: own.summary.rulesPassed === own.summary.rules && e.summary.implicitPassed === e.summary.implicit }); }
  return {
    toleranceMm: cmToMm(e.toleranceCm),
    summary: e.summary,
    rules: e.rules.map(r => ({
      constraintId: r.constraintId, label: r.label, quantity: r.quantity,
      priority: r.priority, soft: !!r.soft, status: r.status, pass: r.pass,
      targetMm: mm(r.target), actualMm: mm(r.actual), residualMm: mm(r.residual),
      message: r.message || null,
    })),
    implicit: e.implicit.map(c => ({
      check: c.check, label: c.label, status: c.status, pass: c.pass,
      failures: WandZones.once(c.failures).map(f => ({ message: f.message, residualMm: mm(f.residual) })),
    })),
    // How the composition carries round the corners (room.js cornerReport). Absent for a wall on its own.
    ...(c => (c.length ? { corners: c } : {}))(window.WandRoom && WandRoom.idOf(appState) ? WandRoom.cornerReport(appState, null, e.toleranceCm) : []),
  };
};
