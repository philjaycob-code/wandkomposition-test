// ============================================================
// WANDKOMPOSITION — What may be counted about the use of the app
// ============================================================
// The ONE way in: WandEvents.track(name, values). Rules (docs/PRIVACY_INSIGHT_PLAN.md,
// docs/ANALYTICS_PRIVACY.md):
//
//   - Off until the user says yes (WandInsight.consent, insight.js). Off means:
//     nothing is taken in, nothing is kept.
//   - Only names in EVENT_SCHEMA and, for each, only the listed values. Everything
//     else is dropped without a word. There is no free text except `term`: a
//     search in OUR catalogues that found nothing, cut and cleaned.
//   - No picture, no name a user typed, no exact size, no account, no id that
//     outlives the visit.
//   - Nothing leaves the device. There is no network code in this file, in
//     insight.js or anywhere else in the app.
//
// Events of the running visit live in memory. A finished visit is written to
// this device only (after the yes), so that "Bericht speichern" can give it to us.
// ============================================================

window.WandEvents = window.WandEvents || {};

const _EV_FORMAT = ['plan', 'cards', 'tiled', 'printshop', 'noprint', 'noprintpdf', 'csv', 'rail', 'railcsv', 'bohrtabelle', 'calibration', 'unknown'];
const _EV_DIALOG = ['export-modal-overlay', 'export-calib-overlay', 'print-overlay', 'project-manager-overlay', 'ikea-catalog-overlay', 'furniture-overlay', 'templates-overlay', 'motifs-overlay', 'pass-overlay', 'room-overlay', 'conflict-overlay', 'variant-compare-overlay'];
const _EV_TIME = [[10, 'bis 10 s'], [30, 'bis 30 s'], [120, 'bis 2 min'], [600, 'bis 10 min'], [Infinity, 'länger']];
const _EV_COUNT = [[0, '0'], [1, '1'], [5, '2-5'], [10, '6-10'], [25, '11-25'], [100, '26-100'], [Infinity, '100+']];

const _any = values => ({ type: 'enum', values }), _time = { type: 'class', steps: _EV_TIME }, _count = { type: 'class', steps: _EV_COUNT }, _place = { type: 'place' };

const EVENT_SCHEMA = Object.freeze({
  // The visit
  'visit.start':        { page: _any(['home', 'gratis', 'galerie', 'all']), device: _any(['phone', 'tablet', 'computer']), input: _any(['touch', 'mouse']) },
  'milestone':          { what: _any(['first-picture', 'first-image', 'first-joined-wall']), after: _time },
  // Clicks
  'click':              { place: _place },
  'click.dead':         { place: _place },
  'click.rage':         { place: _place },
  // Trouble
  'dialog.closed':      { dialog: _any(_EV_DIALOG), used: _any(['yes', 'no']), after: _time },
  'limit.shown':        { kind: _any(['frames', 'wall', 'walls', 'variants', 'templates', 'images', 'export', 'projects']) },
  'struggle':           { kind: _any(['undo', 'move']) },
  'search.empty':       { catalog: _any(['ikea']), term: { type: 'term' } },
  'error':              { kind: _any(['Error', 'TypeError', 'ReferenceError', 'RangeError', 'SyntaxError', 'QuotaExceededError', 'NotFoundError', 'AbortError', 'other']), where: { type: 'source' } },
  // What is made
  'export.started':     { format: _any(_EV_FORMAT) },
  'export.completed':   { format: _any(_EV_FORMAT) },
  'export.failed':      { format: _any(_EV_FORMAT), result: _any(['ok', 'error', 'cancelled']) },
  'visit.end':          { after: _time, pictures: _count, walls: _count },
});

WandEvents.SCHEMA = EVENT_SCHEMA;
WandEvents.ALLOWED_EVENT_NAMES = Object.freeze(Object.keys(EVENT_SCHEMA));

const _evClass = (steps, n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? steps.find(s => n <= s[0])[1] : null);

/**
 * A search term for the report, or null: lower case, at most 30 characters, letters, digits, spaces and
 * a few signs of sizes. Anything that looks like an address, a number to call or a link is dropped whole.
 */
WandEvents.cleanTerm = function (v) {
  const t = String(v == null ? '' : v).toLowerCase().trim();
  if (t.length < 2 || /[@/\\]|www|https?|\d[\d\s.-]{6,}/.test(t)) return null;
  return t.replace(/[^\p{L}\p{N} x.,-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30) || null;
};

/** Only listed keys and values; a new object. */
WandEvents.clean = function (name, values) {
  const out = {}, places = window.WandInsightPlaces || {};
  for (const [k, rule] of Object.entries(EVENT_SCHEMA[name])) {
    const raw = values && typeof values === 'object' ? values[k] : undefined;
    let v = null;
    if (rule.type === 'enum') v = rule.values.includes(raw) ? raw : null;
    else if (rule.type === 'class') v = _evClass(rule.steps, raw);
    else if (rule.type === 'place') v = typeof raw === 'string' && Object.prototype.hasOwnProperty.call(places, raw) ? raw : typeof raw === 'string' && WandEvents.PLAN_PLACES.includes(raw) ? raw : 'unnamed';
    else if (rule.type === 'source') v = /^[a-z0-9-]{1,40}\.js:\d{1,6}$/.test(raw || '') ? raw : null;
    else if (rule.type === 'term') v = WandEvents.cleanTerm(raw);
    if (v != null) out[k] = v;
  }
  return out;
};

/** Places on the drawn wall, where no control has an id. */
WandEvents.PLAN_PLACES = ['plan.picture', 'plan.wall', 'plan.outside', 'plan.zone', 'plan.neighbour', 'plan.label', '3d'];

WandEvents.MAX_EVENTS = 1500;            // per visit; more is a stuck key, not use
WandEvents.visit = null;                 // { events: [{ n, s, ...values }] }; s = seconds since the visit began

/** Is anything taken in at all? */
WandEvents.on = () => !!WandEvents.visit;

/**
 * Take in one event.
 * @returns {boolean} false when measuring is off or the event is not on the list
 */
WandEvents.track = function (name, values) {
  const v = WandEvents.visit;
  if (!v || typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(EVENT_SCHEMA, name) || v.events.length >= WandEvents.MAX_EVENTS) return false;
  v.events.push({ n: name, s: Math.round((performance.now() - v.from) / 1000), ...WandEvents.clean(name, values) });
  if (window.WandInsight && WandInsight.onEvent) WandInsight.onEvent();
  return true;
};
