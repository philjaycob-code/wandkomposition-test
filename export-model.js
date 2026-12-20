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
// UNIT CONVERSIONS
// ---------------------------------------------------------------------------

WandExport.cmToMm   = (cm)  => cm  * 10;
WandExport.mmToCm   = (mm)  => mm  / 10;
WandExport.inchToMm = (i)   => i   * 25.4;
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

// ---------------------------------------------------------------------------
// DRILL POINT BUILDER
// ---------------------------------------------------------------------------

/**
 * Build the list of drill points for a frame.
 * Supports multiple mount points per frame.
 * Returns coordinates in mm.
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

  return mounts.map((m, i) => {
    const absXMm = cmToMm(frame.x + m.x);
    const absYMm = cmToMm(frame.y + m.y);
    return {
      id:     `${frame.id}_dp${i}`,
      label:  mounts.length > 1 ? `Bohrpunkt ${i+1}` : 'Bohrpunkt',
      xMm:    cmToMm(m.x),
      yMm:    cmToMm(m.y),
      absXMm,
      absYMm,
      fromFloorMm:      cmToMm(wallHeightCm) - absYMm,
      fromRightWallMm:  cmToMm(wallWidthCm)  - absXMm,
      fromLeftWallMm:   absXMm,
      fromTopWallMm:    absYMm,
      fromFrameLeftMm:  cmToMm(m.x),
      fromFrameTopMm:   cmToMm(m.y),
      fromFrameRightMm: cmToMm(frame.width - m.x),
      // 'measured' | 'estimated' | 'unmeasured' | 'invalid' — only
      // 'measured' is a real drill position; the rest are marked "~".
      hardwareStatus:   status,
    };
  });
};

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
  const { cmToMm } = WandExport;
  const { selectedOnly = false, onWarn = console.warn, onError = console.error } = options;

  if (!appState.frames || appState.frames.length === 0) {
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
  const wallH = appState.wall.height;
  const room = (() => {
    const id = window.WandRoom ? WandRoom.idOf(appState) : null, root = id ? WandRoom.root(appState) : null;
    if (!id || !WandRoom.row(root, id)) return null;
    const n = WandRoom.neighbours(root, id), w = WandWalls.list(root).find(q => q.id === id), side = q => q ? { letter: WandRoom.letter(root, q.wallId), angle: q.angle } : null;
    return { letter: WandRoom.letter(root, id), name: w.name, left: side(n.left), right: side(n.right) };
  })();

  const frames = framesToExport.map(f => {
    const ft = appState.frameTypes ? appState.frameTypes.find(t => t.id === f.frameTypeId) : null;

    // Sanity checks
    if (f.x < 0 || f.y < 0 || f.x + f.width > wallW || f.y + f.height > wallH) {
      onWarn(`"${f.name}" liegt teilweise ausserhalb der Wand.`);
    }
    const mounts = (window.WandHardware && !WandHardware.hasDrillPoints(f, appState)) ? []
      : (f.mounts && f.mounts.length > 0) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
    for (const m of mounts) {
      if (m.x < 0 || m.x > f.width || m.y < 0 || m.y > f.height) {
        onWarn(`"${f.name}": Halterung liegt ausserhalb des Rahmens.`);
        break;
      }
    }

    const drillPoints = WandExport.getFrameDrillPointsMm(f, wallW, wallH, appState);

    // Resolve shape: prefer instance-level (V1 spec: copied at apply-time),
    // fall back to type-level shape, default 'rectangle'.
    const shape = f.shape || (ft && ft.shape) || 'rectangle';

    return {
      id:            f.id,
      name:          f.name,
      widthMm:       cmToMm(f.width),
      heightMm:      cmToMm(f.height),
      xMm:           cmToMm(f.x),
      yMm:           cmToMm(f.y),
      color:         f.color || '#4361ee',
      orientation:   f.orientation,
      shape,
      frameTypeName: ft ? ft.name : null,
      mountOffsetMm: cmToMm(f.mountOffset),
      standsOn: (l => l ? l.id : null)(window.WandLedge ? WandLedge.under(f, appState) : null),
      hardware: {
        type:   f.hardware ? f.hardware.type : null,
        status: window.WandHardware ? WandHardware.frameStatus(f, appState) : 'measured',
      },
      drillPoints,
    };
  });

  const model = {
    wall: {
      widthMm:  cmToMm(wallW),
      heightMm: cmToMm(wallH),
    },
    // Keep-clear zones (zones.js) — always the whole wall, also for a
    // selected-only export: they are part of the room, not the selection.
    zones: (window.WandZones ? WandZones.list(appState) : []).map(z => ({
      id: z.id, kind: z.kind, label: z.label,
      blocks: WandZones.kindOf(z).blocks,
      xMm: cmToMm(z.x), yMm: cmToMm(z.y), widthMm: cmToMm(z.width), heightMm: cmToMm(z.height),
      clearanceMm: cmToMm(z.clearanceCm || 0),
      ...(WandZones.kindOf(z).cables ? { cables: z.cables || 'vertical' } : {}),
    })),
    // Datum lines (datums.js): extra references the drill table measures from.
    datums: (window.WandDatums ? WandDatums.list(appState) : []).map(d => ({
      id: d.id, kind: d.kind, label: d.label, orientation: d.orientation, positionMm: cmToMm(d.positionCm),
    })),
    frames,
    // The ledges these pictures stand on (ledge.js): they have to be put up first.
    ledges: (window.WandLedge ? WandLedge.list(appState) : []).filter(z => frames.some(f => f.standsOn === z.id) || (!selectedOnly && WandLedge.screws(z).length)).map(z => ({
      id: z.id, label: z.label, xMm: cmToMm(z.x), yMm: cmToMm(z.y), widthMm: cmToMm(z.width), heightMm: cmToMm(z.height),
      // Its screw holes, when entered (same fields as a frame's drill points).
      drillPoints: WandLedge.screws(z).map(p => { const x = cmToMm(p.x), y = cmToMm(p.y);
        return { xMm: x - cmToMm(z.x), yMm: y - cmToMm(z.y), fromFrameLeftMm: x - cmToMm(z.x), fromFrameTopMm: y - cmToMm(z.y), fromFrameRightMm: cmToMm(z.x + z.width) - x, absXMm: x, absYMm: y, fromLeftWallMm: x, fromRightWallMm: cmToMm(wallW) - x, fromTopWallMm: y, fromFloorMm: cmToMm(wallH) - y }; }) })),
    // Bohrplan only when every exported frame has valid hardware (spec §6).
    plan: (() => {
      if (!window.WandHardware) return { kind: 'drill', title: 'Bohrplan', summary: '' };
      const s = WandHardware.planSummary(framesToExport, appState);
      return { kind: s.kind, title: WandHardware.planTitle(s.kind), summary: WandHardware.summaryText(s),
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
  };
  // The wall this model was made from: the open one, or a parked wall of the
  // room (room.js). Sheets that draw furniture or check cables read it here,
  // never the global state. Not enumerable: the model's JSON stays as it was.
  Object.defineProperty(model, 'source', { value: appState });
  return model;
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
  const e = WandChecks.evaluate(appState);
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
      failures: c.failures.map(f => ({ message: f.message, residualMm: mm(f.residual) })),
    })),
    // How the composition carries round the corners (room.js cornerReport). Absent for a wall on its own.
    ...(c => (c.length ? { corners: c } : {}))(window.WandRoom && WandRoom.idOf(appState) ? WandRoom.cornerReport(appState, null, e.toleranceCm) : []),
  };
};
