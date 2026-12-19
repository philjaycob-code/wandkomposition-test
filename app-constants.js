// ============================================================
// WANDKOMPOSITION – Constants Registry (additive, no behaviour)
// ============================================================
// Central registry for localStorage keys and product action names.
//
// IMPORTANT — this file does NOT replace the existing strings scattered
// through the codebase. Migrating each call site is a follow-up
// (project-storage.js, canvas-tools.js, image-strip.js, frame-types.js,
// user-mode.js). Adopting the registry now would touch many files at
// once; this pass keeps changes minimal.
// ============================================================

window.WandConstants = window.WandConstants || {};

// ---------------------------------------------------------------------------
// LOCALSTORAGE KEYS
// ---------------------------------------------------------------------------
// Naming convention: 'wandkomposition.<area>.<name>'
// - Project scope:   'wandkomposition.project.<id>'
// - Index / pointer: 'wandkomposition.projects.index', '.lastProjectId'
// - UI prefs:        'wandkomposition.ui.*'
// - Tool prefs:      'wandkomposition.canvasHelpers.*'
// - Libraries:       'wandkomposition.userFrameTypes'
// ---------------------------------------------------------------------------

// IMPORTANT — these strings MUST match exactly what callers persist today.
// Renaming any of these would orphan existing user data. If you ever need
// to migrate a key, treat it as a versioned data migration, not a string
// rename here.
WandConstants.LS_KEYS = Object.freeze({
  // Project storage (project-storage.js)
  PROJECT_INDEX:        'wandkomposition.projects.index',
  PROJECT_PREFIX:       'wandkomposition.project.',         // append <id>
  LAST_PROJECT_ID:      'wandkomposition.lastProjectId',
  AUTOSAVE:             'wandkomposition.autosave',

  // UI preferences — cross-project (canvas-tools.js, image-strip.js, user-mode.js)
  UI_USER_MODE:         'wandkomposition.ui.userMode',
  UI_IMAGE_STRIP_OPEN:  'wandkomposition.imageStripExpanded',
  UI_NUDGE:             'wandkomposition.ui.nudge',
  UI_FAST_ZOOM:         'wandkomposition.ui.fastZoom',
  UI_CANVAS_TOOL:       'wandkomposition.ui.canvasTool',
  UI_SHOW_GRID:         'wandkomposition.ui.showGrid',
  UI_SNAP_ENABLED:      'wandkomposition.ui.snapEnabled',
  UI_SMART_SPACING:     'wandkomposition.ui.smartSpacingEnabled',

  // Inspector collapse state — local UI preference, cross-project. Stores a
  // JSON-stringified array of section keys (data-section-key attributes) that
  // are currently collapsed. Default = all open. Never written to project JSON.
  UI_INSPECTOR_COLLAPSED: 'wandkomposition.ui.inspectorCollapsed',

  // Last-used GENERAL export modal options — device/user preference, NOT
  // project data. Stores
  //   { workflow, tiledOrientation, selectedOnly, includeCalibration }
  // so the modal opens in the user's preferred workflow context. Each
  // field is validated independently on restore (workflow against the
  // known radio values, orientation against {auto,portrait,landscape},
  // booleans strict-typed); unknown / out-of-range / corrupted entries
  // silently fall back to the HTML defaults. Owned by export-modal.js.
  // Sibling of UI_EXPORT_PRINTSHOP_OPTIONS below — kept in a separate
  // key so a future refactor that drops one set doesn't disturb the
  // other.
  UI_EXPORT_OPTIONS:           'wandkomposition.export.options',

  // Last-used printshop export options — device/user preference, NOT project
  // data. Stores `{ formatId, customRollWidthMm }` so the export modal can
  // restore the user's chosen format + roll width on next open. Values are
  // validated against the live `#export-ps-format` option list and
  // `isValidCustomRollWidthMm` at restore time; unknown / corrupted entries
  // silently fall back to defaults. Owned by export-modal.js.
  UI_EXPORT_PRINTSHOP_OPTIONS: 'wandkomposition.export.printshopOptions',

  // Global asset libraries (frame-types.js)
  USER_FRAME_TYPES:     'wandkomposition.userFrameTypes',

  // Privacy-first analytics (events.js) — no remote calls in V1
  LOCAL_STATS:                'wandkomposition.localStats',
  ANALYTICS_REMOTE_ENABLED:   'wandkomposition.analytics.remoteEnabled',
  ANALYTICS_LOCAL_ENABLED:    'wandkomposition.analytics.localEnabled',
});

// ---------------------------------------------------------------------------
// APP ACTIONS
// ---------------------------------------------------------------------------
// Names that future surfaces (toolbar, command palette, onboarding,
// keyboard shortcuts, telemetry-free analytics) can reference.
//
// This is a registry, not a dispatcher. Wiring actions to handlers is a
// separate, larger refactor. For now, this is documentation that lives
// alongside the code.
// ---------------------------------------------------------------------------

WandConstants.APP_ACTIONS = Object.freeze({
  // Frame
  FRAME_CREATE:                    'frame.create',
  FRAME_DUPLICATE:                 'frame.duplicate',
  FRAME_DELETE:                    'frame.delete',
  FRAME_LOCK_TOGGLE:               'frame.lockToggle',
  FRAME_APPLY_TYPE:                'frame.applyType',
  FRAME_APPLY_IMAGE:               'frame.applyImage',
  FRAME_NUDGE:                     'frame.nudge',

  // Group
  GROUP_CREATE:                    'group.create',
  GROUP_UNGROUP:                   'group.ungroup',
  GROUP_DUPLICATE:                 'group.duplicate',
  GROUP_DELETE:                    'group.delete',
  GROUP_LOCK_TOGGLE:               'group.lockToggle',

  // Layout
  LAYOUT_ALIGN_TOP:                'layout.align.top',
  LAYOUT_ALIGN_BOTTOM:             'layout.align.bottom',
  LAYOUT_ALIGN_LEFT:               'layout.align.left',
  LAYOUT_ALIGN_RIGHT:              'layout.align.right',
  LAYOUT_ALIGN_CENTER_H:           'layout.align.centerH',
  LAYOUT_ALIGN_CENTER_V:           'layout.align.centerV',
  LAYOUT_DISTRIBUTE_H:             'layout.distribute.h',
  LAYOUT_DISTRIBUTE_V:             'layout.distribute.v',
  LAYOUT_WALL_CENTER_H:            'layout.wallCenter.h',
  LAYOUT_WALL_CENTER_V:            'layout.wallCenter.v',

  // Distance rule (exactly two frames)
  DISTANCE_RULE_ADD:               'distance.add',
  DISTANCE_RULE_REMOVE:            'distance.remove',

  // Frame type / asset library
  FRAME_TYPE_CREATE:               'frameType.create',
  FRAME_TYPE_EDIT:                 'frameType.edit',
  FRAME_TYPE_DUPLICATE_TO_USER:    'frameType.duplicateToUserLibrary',
  FRAME_TYPE_DUPLICATE_TO_PROJECT: 'frameType.duplicateToProject',

  // Image pool
  IMAGE_UPLOAD:                    'image.upload',
  IMAGE_REMOVE:                    'image.remove',
  IMAGE_RENAME:                    'image.rename',

  // Wall / staircase
  WALL_SET_FLAT:                   'wall.setFlat',
  WALL_SET_STAIRCASE:              'wall.setStaircase',
  WALL_RESIZE:                     'wall.resize',

  // Guides
  GUIDE_ADD:                       'guide.add',
  GUIDE_REMOVE:                    'guide.remove',
  GUIDE_EYE_LEVEL:                 'guide.eyeLevel',

  // Project
  PROJECT_NEW:                     'project.new',
  PROJECT_SAVE:                    'project.save',
  PROJECT_DUPLICATE:               'project.duplicate',
  PROJECT_DELETE:                  'project.delete',
  PROJECT_BACKUP_EXPORT:           'project.backupExport',
  PROJECT_BACKUP_IMPORT:           'project.backupImport',

  // Exports
  EXPORT_PRINTSHOP_BLUEPRINT:      'export.printshopBlueprint',
  EXPORT_SMART_DRILL_CARDS:        'export.smartDrillCards',
  EXPORT_A4_TILED:                 'export.a4Tiled',
  EXPORT_NO_PRINT_GUIDE:           'export.noPrintGuide',
  EXPORT_CALIBRATION_PAGE:         'export.calibrationPage',

  // Mode
  MODE_SET_SIMPLE:                 'mode.setSimple',
  MODE_SET_PRO:                    'mode.setPro',
});
