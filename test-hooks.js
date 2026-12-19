// =============================================================================
// Wandkomposition — test-mode hooks
// =============================================================================
// Browser-side helpers used by the Playwright smoke harness. Loaded by
// index.html unconditionally, but completely inert unless the page is
// opened with `?test=1`. In normal app mode the global `window.WandTest`
// is never created and no production code path is altered.
//
// Why a separate file:
//   • Keeps testing concerns out of `image-strip.js` (core protection rule).
//   • Lets Playwright drive deterministic seeding without going through the
//     native file picker / IndexedDB blob roundtrip — those flows are too
//     slow and too platform-flaky to anchor a smoke harness on.
//   • One more script tag, but added at the very end of index.html so the
//     namespaces (`WandImagePool`, `state`, `render`, `saveToHistory`,
//     `createFrame`) are guaranteed to exist when our helpers are wired up.
//
// Public API exposed only in test mode:
//   WandTest.resetProject()          — wipe assets + frames + UI selections
//   WandTest.seedBildpoolSmoke()     — load the canonical 6-asset / 3-frame
//                                       fixture (idempotent, deterministic ids)
//   WandTest.seedExportSmoke()       — wall + 3 frames for export-generation
//                                       smoke (preflight-clean)
//   WandTest.seedExportSmokeTileEdgeWarning()
//                                    — 1 frame whose drill point sits ~2 mm
//                                      from an A4 tile safe-area edge, used
//                                      by the visual-regression suite to
//                                      capture the tiled-warning state
//   WandTest.buildExportModel()      — { model, warnings } from current state
//   WandTest.getSummary()            — { assetCount, frameCount, ratings, ... }
//   WandTest.getVisibleAssetIds()    — current visible cards in strip order
//   WandTest.getAssetRatings()       — { assetId: rating }
//   WandTest.getSelectedAssetIds()   — current Bildpool selection ids
//   WandTest.getFilterState()        — { filterId, ratingMin }
//   WandTest.selectAssets(ids)       — set Bildpool selection
//   WandTest.focusAsset(id)          — programmatic focus (sync, not rAF)
//   WandTest.clickHeaderStar(n)      — invoke header star n (1..5)
//   WandTest.openFilterDropdown()    — open the filter menu
//   WandTest.selectFilter(id)        — set filter id + close menu
//
// Seed contract — `seedBildpoolSmoke()` always produces:
//   asset-land-5     800x600  landscape  rating 5  used in 2 frames (f1, f2)
//   asset-land-4     800x600  landscape  rating 4  unused
//   asset-port-3     600x800  portrait   rating 3  used in 1 frame  (f3)
//   asset-port-1     600x800  portrait   rating 1  unused
//   asset-square-0   600x600  square     rating 0  unused
//   asset-square-0b  600x600  square     rating 0  unused
//
// Multiple calls reset to the same state — every smoke spec calls
// `seedBildpoolSmoke()` in `beforeEach` so tests never depend on each other.
// =============================================================================
(function () {
  const params = new URLSearchParams(window.location.search);
  if (params.get('test') !== '1') return;   // <-- production no-op gate

  // ---------------------------------------------------------------------------
  // Tiny PNG data URLs as deterministic thumbnails.
  //
  // We can't go through the normal upload pipeline (it writes blobs into
  // IndexedDB asynchronously and depends on the launcher sandbox). A 1×1
  // PNG is enough — `getImageAssetStatus()` only checks that
  // `thumbnailDataUrl` is non-empty before falling through to "used"/
  // "unused" based on frame usage. We don't actually need to render the
  // image content.
  // ---------------------------------------------------------------------------
  const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

  // Spec for the 6-asset fixture. Order matters: first call to render
  // produces this card order in the strip.
  const SEED_ASSETS = [
    { id: 'asset-land-5',    fileName: 'asset-land-5.png',    w: 800, h: 600, rating: 5 },
    { id: 'asset-land-4',    fileName: 'asset-land-4.png',    w: 800, h: 600, rating: 4 },
    { id: 'asset-port-3',    fileName: 'asset-port-3.png',    w: 600, h: 800, rating: 3 },
    { id: 'asset-port-1',    fileName: 'asset-port-1.png',    w: 600, h: 800, rating: 1 },
    { id: 'asset-square-0',  fileName: 'asset-square-0.png',  w: 600, h: 600, rating: 0 },
    { id: 'asset-square-0b', fileName: 'asset-square-0b.png', w: 600, h: 600, rating: 0 },
  ];

  // Frame count must match the smoke contract.
  const SEED_FRAMES = 3;

  // Map: which asset ids are placed on which frame index (0-based).
  // asset-land-5 used in f1 AND f2 — multi-used.
  // asset-port-3 used in f3.
  // Other 4 assets remain unused.
  const SEED_USAGE = [
    { assetId: 'asset-land-5', frameIndex: 0 },
    { assetId: 'asset-land-5', frameIndex: 1 },
    { assetId: 'asset-port-3', frameIndex: 2 },
  ];

  // ---------------------------------------------------------------------------
  // Internal helpers.
  // ---------------------------------------------------------------------------
  function ensureNamespace() {
    if (!window.state) throw new Error('WandTest: state not initialized yet');
    if (!window.WandImagePool) throw new Error('WandTest: WandImagePool not loaded');
    WandImagePool.ensureState();
  }

  function makeAsset(spec) {
    const now = new Date('2025-01-01T00:00:00Z').toISOString();
    return {
      id:               spec.id,
      imageId:          'img-' + spec.id,
      fileName:         spec.fileName,
      displayName:      spec.fileName.replace(/\.[^.]+$/, ''),
      mimeType:         'image/png',
      sizeBytes:        100,
      widthPx:          spec.w,
      heightPx:         spec.h,
      aspectRatio:      spec.w / spec.h,
      thumbnailDataUrl: TINY_PNG,
      rating:           spec.rating,
      createdAt:        now,
      updatedAt:        now,
    };
  }

  function clearHistoryQuiet() {
    if (window.state) {
      state.history = [];
      state.historyIndex = -1;
    }
  }

  // ---------------------------------------------------------------------------
  // WandTest API
  // ---------------------------------------------------------------------------
  const WandTest = {
    /**
     * Wipe all project data (frames, assets, selections, filters, history).
     * Useful between tests that need a hard reset.
     */
    resetProject() {
      ensureNamespace();
      state.frames = [];
      state.imageAssets = [];
      state.selectedFrameId = null;
      state.selectedFrameIds = new Set();
      state.nextFrameId = 1;
      state.violations = [];
      WandImagePool.clearSelection?.();
      WandImagePool._ensureSelectionState?.();
      state.ui.imageStripFilter = 'all';
      state.ui.imageStripRatingMin = 0;
      state.ui.imageStripExpanded = true;   // smoke runs against expanded strip
      clearHistoryQuiet();
      if (typeof render === 'function') render();
      WandImagePool.renderStrip?.();
    },

    /**
     * Idempotent — multiple calls reset to the same canonical fixture.
     * See SEED_ASSETS / SEED_USAGE above.
     */
    seedBildpoolSmoke() {
      this.resetProject();

      // Seed assets
      state.imageAssets = SEED_ASSETS.map(makeAsset);

      // Seed frames using the production helper so frame defaults stay in sync.
      for (let i = 0; i < SEED_FRAMES; i++) {
        // Measured sawtooth so the seed is a healthy "Bohrplan" (hardware.js).
        const f = createFrame({ x: 20 + i * 80, y: 20,
          hardware: { type: 'sawtooth', dropCm: 10, insetCm: null, measured: true, measuredUnderLoad: false } });
        state.frames.push(f);
      }

      // Apply asset-to-frame placement deterministically.
      for (const u of SEED_USAGE) {
        const frame = state.frames[u.frameIndex];
        if (!frame) continue;
        WandImagePool.applyAssetToFrame(u.assetId, frame.id);
      }

      // History reset so undo doesn't roll back into seed state.
      clearHistoryQuiet();
      if (typeof saveToHistory === 'function') saveToHistory();

      if (typeof render === 'function') render();
      WandImagePool.renderStrip?.();
    },

    /**
     * Seed a deterministic wall + frame geometry for export-generation smoke
     * tests. Pure geometry — no images, no Bildpool state — because the
     * exporters don't read image data. Keeps the wall well-padded so the
     * preflight stays clean (no off-wall / near-edge warnings polluting
     * the byte-size assertions).
     *
     * Layout (cm):
     *   wall: 200 × 150
     *   f1: 30 × 40 at (20, 30)              single mount, centred + 5 cm down
     *   f2: 40 × 30 at (70, 30)              two mounts (left + right)
     *   f3: 25 × 25 at (130, 30)             single mount, centred + 4 cm down
     */
    seedExportSmoke() {
      ensureNamespace();
      state.wall = { ...(state.wall || {}), width: 200, height: 150 };
      state.frames = [];
      state.selectedFrameId = null;
      state.selectedFrameIds = new Set();
      state.nextFrameId = 1;
      state.violations = [];

      const mkFrame = (x, y, w, h, mounts, name) => ({
        id:           'f' + state.nextFrameId++,
        name:         name,
        x, y, width: w, height: h,
        color:        '#4361ee',
        orientation:  w >= h ? 'landscape' : 'portrait',
        shape:        'rectangle',
        frameTypeId:  null,
        mountOffset:  5,
        mounts:       mounts,
        // Typed drill points = measured free points (hardware.js).
        hardware:     { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false },
      });

      state.frames.push(
        mkFrame(20,  30, 30, 40, [{ x: 15, y: 5 }],                 'Rahmen 1'),
        mkFrame(70,  30, 40, 30, [{ x: 8, y: 5 }, { x: 32, y: 5 }], 'Rahmen 2'),
        mkFrame(130, 30, 25, 25, [{ x: 12.5, y: 4 }],               'Rahmen 3'),
      );

      clearHistoryQuiet();
      if (typeof saveToHistory === 'function') saveToHistory();
      if (typeof render === 'function') render();
    },

    /**
     * Seed a geometry where ONE drill point sits within the tile-edge
     * warning threshold (< 15 mm of an A4 safe-area edge). Used by the
     * visual-regression suite to capture the "tiled-warning" state
     * deterministically.
     *
     * Math:
     *   - paddingMm = 40 (renderA4TiledWallTemplatePdf default)
     *   - bounds.minX = -40
     *   - A4 portrait safe width = 210 - 2×15 = 180 mm
     *   - tile 0 safePrintMaxX in world coordinates = -40 + 180 = 140
     *   - drill point absXMm = 138 → distance to safe-area edge = 2 mm
     *     (well below the 15 mm threshold)
     */
    seedExportSmokeTileEdgeWarning() {
      ensureNamespace();
      state.wall = { ...(state.wall || {}), width: 200, height: 150 };
      state.frames = [{
        id:          'f-edge',
        name:        'Edge Frame',
        x:           0,
        y:           5,
        width:       30,
        height:      15,
        color:       '#4361ee',
        orientation: 'landscape',
        shape:       'rectangle',
        frameTypeId: null,
        mountOffset: 5,
        // absX = 13.8 cm = 138 mm → 2 mm from tile-0 safe edge → fires warning.
        mounts:      [{ x: 13.8, y: 5 }],
        hardware:    { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false },
      }];
      state.selectedFrameId = null;
      state.selectedFrameIds = new Set();
      state.nextFrameId = 2;
      state.violations = [];
      clearHistoryQuiet();
      if (typeof saveToHistory === 'function') saveToHistory();
      if (typeof render === 'function') render();
    },

    /**
     * Convenience: build an export model from current state with the same
     * defaults `_doExport` uses for template workflows. Returns null and
     * collects warnings in the returned array on error. Used by the
     * generation smoke specs to feed the renderers without wiring the
     * modal.
     */
    buildExportModel() {
      ensureNamespace();
      const warnings = [];
      const model = WandExport.createExportModelFromState(state, {
        selectedOnly: false,
        onWarn: (m) => warnings.push(m),
        onError: () => {},
      });
      return { model, warnings };
    },

    getSummary() {
      ensureNamespace();
      return {
        assetCount: state.imageAssets.length,
        frameCount: state.frames.length,
        ratings: state.imageAssets.map(a => a.rating),
        assetIds: state.imageAssets.map(a => a.id),
        frameIds: state.frames.map(f => f.id),
        usage: state.imageAssets.map(a => ({
          id: a.id,
          count: WandImagePool.getImageAssetUsage(a.id).count,
          status: WandImagePool.getImageAssetStatus(a.id),
        })),
      };
    },

    /** Cards in DOM order, filtered by visibility. */
    getVisibleAssetIds() {
      return Array.from(document.querySelectorAll('.image-asset-card[data-asset-id]'))
        .filter(c => c.offsetParent !== null && c.getBoundingClientRect().width > 0)
        .map(c => c.dataset.assetId);
    },

    getAssetRatings() {
      ensureNamespace();
      const out = {};
      for (const a of state.imageAssets) out[a.id] = a.rating;
      return out;
    },

    getSelectedAssetIds() {
      ensureNamespace();
      return [...(state.ui.selectedAssetIds || new Set())];
    },

    getFilterState() {
      ensureNamespace();
      return {
        filterId: state.ui.imageStripFilter,
        ratingMin: state.ui.imageStripRatingMin,
      };
    },

    selectAssets(ids) {
      ensureNamespace();
      WandImagePool.setSelectedAssets(ids || []);
      WandImagePool.renderStrip();
    },

    /**
     * Synchronous focus — bypasses focusAsset()'s rAF deferral so tests
     * don't need to await a frame before dispatching keyboard events.
     */
    focusAsset(id) {
      const card = document.querySelector(`.image-asset-card[data-asset-id="${id}"]`);
      card?.focus({ preventScroll: true });
      return !!card;
    },

    /**
     * Click the header star with rank n (1..5). Resolves via data-testid
     * which is guaranteed stable for the smoke harness.
     */
    clickHeaderStar(n) {
      const btn = document.querySelector(`[data-testid="bildpool-star-${n}"]`);
      if (!btn) throw new Error(`WandTest: bildpool-star-${n} not found`);
      btn.click();
    },

    openFilterDropdown() {
      const btn = document.querySelector('[data-testid="bildpool-filter-button"]');
      if (!btn) throw new Error('WandTest: bildpool-filter-button not found');
      btn.click();
    },

    /**
     * Set filter id directly through state, then re-render. Avoids needing
     * the dropdown to be open (which is fragile under headless click timing).
     */
    selectFilter(id) {
      ensureNamespace();
      state.ui.imageStripFilter = id;
      WandImagePool.renderStrip();
    },
  };

  window.WandTest = WandTest;

  // Camera glides (zoom buttons, Fit) are off in test mode so view state is
  // final right after the call; a test that checks the glide turns it on
  // (`state.ui.cameraAnimation = true`).
  if (window.state) {
    window.state.ui = window.state.ui || {};
    window.state.ui.cameraAnimation = false;
  }

  // Tiny console marker so smoke runs can assert test mode is actually
  // active. Cheap, only fires in `?test=1`.
  // eslint-disable-next-line no-console
  console.log('[WandTest] hooks loaded');
})();
