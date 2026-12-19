// ============================================================
// WANDKOMPOSITION – Privacy-First Event Layer (V1)
// ============================================================
// Local-only event counting. Zero network calls. No PII.
//
// V1 semantics:
//   - Remote telemetry is DISABLED by default. There is also no remote
//     code path in this version — setEnabled() persists a preference
//     for future use but never causes a fetch.
//   - Local statistics are ENABLED by default. Counts are kept in
//     localStorage under WandConstants.LS_KEYS.LOCAL_STATS.
//   - Only allowlisted event names and allowlisted payload keys are
//     recorded. Numeric payload values are bucketed before storage.
//   - No project names, frame names, image names, file names, exact
//     wall dimensions, user text, or device fingerprinting are stored.
//
// See docs/ANALYTICS_PRIVACY.md for the full privacy contract.
// ============================================================

window.WandEvents = window.WandEvents || {};

// ---------------------------------------------------------------------------
// STORAGE KEYS (resolved through WandConstants.LS_KEYS when available)
// ---------------------------------------------------------------------------

const _EV_LSK = (window.WandConstants && WandConstants.LS_KEYS) || {};
const _LSK_STATS         = _EV_LSK.LOCAL_STATS              || 'wandkomposition.localStats';
const _LSK_REMOTE_ENABLED = _EV_LSK.ANALYTICS_REMOTE_ENABLED || 'wandkomposition.analytics.remoteEnabled';
const _LSK_LOCAL_ENABLED  = _EV_LSK.ANALYTICS_LOCAL_ENABLED  || 'wandkomposition.analytics.localEnabled';

const STATS_VERSION = 1;

// ---------------------------------------------------------------------------
// ALLOWLISTS — the single source of truth for what V1 records.
// ---------------------------------------------------------------------------
//
// Payload allowlist format:
//   '<event-name>': { '<key>': { type: 'enum'|'bucket', values?: […], buckets?: […] } }
//
// Values not on the enum list are dropped. Numbers outside any bucket are
// dropped. Anything not in the keys list is dropped.
// ---------------------------------------------------------------------------

const ASPECT_ENUM = ['portrait', 'landscape', 'square'];
const SHAPE_ENUM  = ['rectangle', 'square', 'circle', 'oval'];
const MODE_ENUM   = ['simple', 'pro'];
// Export format identifiers — match the names used by the central export
// dispatcher in export-modal.js so wiring stays explicit.
const FORMAT_ENUM = ['blueprint', 'smart_drill_cards', 'a4_tiled', 'no_print_guide', 'calibration', 'unknown'];
const RESULT_ENUM = ['ok', 'error', 'cancelled'];

// Buckets for any future numeric payload (kept ready, none used in V1).
const COUNT_BUCKETS = [
  { max: 1,    label: '1' },
  { max: 5,    label: '2-5' },
  { max: 10,   label: '6-10' },
  { max: 25,   label: '11-25' },
  { max: 100,  label: '26-100' },
  { max: Infinity, label: '100+' },
];

const EVENT_SCHEMA = Object.freeze({
  // Core lifecycle
  'project.created':         {},
  'frame.created':           { shape: { type: 'enum', values: SHAPE_ENUM } },
  'image.uploaded':          { aspect: { type: 'enum', values: ASPECT_ENUM } },
  'image.applied_to_frame':  {},

  // Exports
  'export.started':          { format: { type: 'enum', values: FORMAT_ENUM } },
  'export.completed':        { format: { type: 'enum', values: FORMAT_ENUM } },
  'export.failed':           { format: { type: 'enum', values: FORMAT_ENUM },
                               result: { type: 'enum', values: RESULT_ENUM } },

  // Feature usage flags (no payload — just "this feature was touched")
  'feature.used.group':            {},
  'feature.used.distance_lock':    {},
  'feature.used.staircase':        {},
  'feature.used.frame_library':    {},
  'feature.used.image_pool':       {},

  // User mode toggle
  'mode.changed':            { mode: { type: 'enum', values: MODE_ENUM } },
});

WandEvents.ALLOWED_EVENT_NAMES = Object.freeze(Object.keys(EVENT_SCHEMA));

// ---------------------------------------------------------------------------
// PAYLOAD SANITISATION
// ---------------------------------------------------------------------------

function _bucket(num) {
  if (typeof num !== 'number' || !isFinite(num)) return null;
  for (const b of COUNT_BUCKETS) if (num <= b.max) return b.label;
  return null;
}

/**
 * Strip any keys not in the per-event allowlist; coerce values to the
 * allowed enum / bucket. Returns a NEW object — never mutates input.
 */
function _sanitizePayload(eventName, payload) {
  const schema = EVENT_SCHEMA[eventName];
  if (!schema) return null; // unknown event — caller should reject upstream
  const out = {};
  if (!payload || typeof payload !== 'object') return out;
  for (const key of Object.keys(schema)) {
    const rule = schema[key];
    const raw = payload[key];
    if (raw === undefined || raw === null) continue;
    if (rule.type === 'enum') {
      if (rule.values.includes(raw)) out[key] = raw;
    } else if (rule.type === 'bucket') {
      const b = _bucket(raw);
      if (b) out[key] = b;
    }
    // Any other type → silently dropped.
  }
  return out;
}

// ---------------------------------------------------------------------------
// STATE FLAGS
// ---------------------------------------------------------------------------

WandEvents.isEnabled = function() {
  // Remote telemetry flag. Default FALSE. Never causes network calls in V1.
  try {
    return localStorage.getItem(_LSK_REMOTE_ENABLED) === 'true';
  } catch (e) { return false; }
};

WandEvents.setEnabled = function(enabled) {
  try {
    localStorage.setItem(_LSK_REMOTE_ENABLED, enabled ? 'true' : 'false');
    return true;
  } catch (e) { return false; }
};

WandEvents.isLocalStatsEnabled = function() {
  // Default TRUE — local-only counts are part of the product's diagnostic UX.
  try {
    const raw = localStorage.getItem(_LSK_LOCAL_ENABLED);
    if (raw === 'false') return false;
    return true;
  } catch (e) { return true; }
};

WandEvents.setLocalStatsEnabled = function(enabled) {
  try {
    localStorage.setItem(_LSK_LOCAL_ENABLED, enabled ? 'true' : 'false');
    return true;
  } catch (e) { return false; }
};

// ---------------------------------------------------------------------------
// LOCAL STATS STORE
// ---------------------------------------------------------------------------

function _emptyStats() {
  return { version: STATS_VERSION, startedAt: new Date().toISOString(), events: {} };
}

function _readStats() {
  try {
    const raw = localStorage.getItem(_LSK_STATS);
    if (!raw) return _emptyStats();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.events) return _emptyStats();
    if (parsed.version !== STATS_VERSION) {
      // Future migration could go here. For now: reset.
      return _emptyStats();
    }
    return parsed;
  } catch (e) {
    return _emptyStats();
  }
}

function _writeStats(stats) {
  try {
    localStorage.setItem(_LSK_STATS, JSON.stringify(stats));
    return true;
  } catch (e) {
    // Quota or storage unavailable — fail silently. Events are diagnostic.
    return false;
  }
}

WandEvents.getLocalStats = function() {
  return _readStats();
};

WandEvents.clearLocalStats = function() {
  try { localStorage.removeItem(_LSK_STATS); return true; }
  catch (e) { return false; }
};

// ---------------------------------------------------------------------------
// TRACK
// ---------------------------------------------------------------------------

/**
 * Record an event. Drops anything that isn't on the allowlist.
 *
 *   WandEvents.track('frame.created', { shape: 'circle' });
 *
 * Side effects:
 *   - When local stats are enabled (default), increments the per-event count
 *     and merges sanitised payload buckets in localStorage.
 *   - When remote telemetry is enabled (NEVER true by default in V1),
 *     this would forward to a remote sink in a future release. V1 is a
 *     no-op here — there is no fetch / XHR / sendBeacon in this file.
 *
 * Returns:
 *   - true  if the event was accepted and recorded locally
 *   - false if the event was dropped (unknown name, sanitation failure,
 *           or local stats disabled)
 */
WandEvents.track = function(eventName, payload = {}) {
  if (typeof eventName !== 'string' || !EVENT_SCHEMA.hasOwnProperty(eventName)) {
    // Unknown event name — drop silently. Privacy by default.
    return false;
  }
  const safePayload = _sanitizePayload(eventName, payload);
  if (!WandEvents.isLocalStatsEnabled()) return false;

  const stats = _readStats();
  if (!stats.events[eventName]) stats.events[eventName] = { count: 0, lastAt: null };
  const slot = stats.events[eventName];
  slot.count += 1;
  slot.lastAt = new Date().toISOString();

  // Merge each sanitised payload key as a sub-counter (e.g. byShape, byMode)
  for (const [k, v] of Object.entries(safePayload)) {
    const subKey = 'by_' + k;
    if (!slot[subKey] || typeof slot[subKey] !== 'object') slot[subKey] = {};
    slot[subKey][v] = (slot[subKey][v] || 0) + 1;
  }
  _writeStats(stats);

  // V1 GUARANTEE: no remote dispatch path exists. The flag below is
  // persisted for forward compatibility but is intentionally inert here.
  // (Search this file for "fetch" / "XMLHttpRequest" / "sendBeacon" — none exist.)
  // if (WandEvents.isEnabled()) { /* future remote dispatch goes here */ }

  return true;
};
