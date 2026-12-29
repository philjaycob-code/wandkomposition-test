// ============================================================
// WANDKOMPOSITION — Work data (Werkdaten) of a picture
// ============================================================
// What a gallery writes on a label and in a hanging list, kept on the
// frame that carries the work:
//
//   frame.work = { artist, title, year, medium, inventoryNo, credit, note } | null
//                                                              (schema 12)
//
// All plain text, all optional; null = no work data. Never used for
// measuring. Text from a file is untrusted: cleaned here, escaped where it
// reaches innerHTML.
//
// Also here: the work list as CSV (out) and the import of a work list
// (in). Pure functions of their arguments; UI in works-ui.js.
// ============================================================

window.WandWorks = window.WandWorks || {};

WandWorks.MAX_LEN = 300;
WandWorks.MAX_IMPORT_ROWS = 200;

// key, German label, CSV header written on export, headers accepted on import (lower case).
WandWorks.FIELDS = [
  { key: 'artist',      label: 'Künstler/in',   header: 'Künstler',  accept: ['künstler', 'künstlerin', 'künstler/in', 'kuenstler', 'artist', 'urheber'] },
  { key: 'title',       label: 'Titel',         header: 'Titel',     accept: ['titel', 'title', 'werktitel'] },
  { key: 'year',        label: 'Jahr',          header: 'Jahr',      accept: ['jahr', 'year', 'datierung', 'datum', 'date'] },
  { key: 'medium',      label: 'Technik',       header: 'Technik',   accept: ['technik', 'material', 'medium', 'technik/material'] },
  { key: 'inventoryNo', label: 'Inventar-Nr.',  header: 'Inventar',  accept: ['inventar', 'inventarnummer', 'inventar-nr.', 'inventar-nr', 'inv.-nr.', 'inv', 'inventory', 'inventory number', 'nr.'] },
  { key: 'credit',      label: 'Sammlung / Leihgeber', header: 'Sammlung', accept: ['sammlung', 'leihgeber', 'sammlung / leihgeber', 'credit', 'provenienz', 'collection', 'lender'] },
  { key: 'note',        label: 'Notiz',         header: 'Notiz',     accept: ['notiz', 'notizen', 'bemerkung', 'note', 'notes', 'kommentar'] },
];
const _WW_NAME = ['bild', 'name', 'rahmen', 'frame'];
const _WW_WIDTH = ['breite', 'width', 'b'];
const _WW_HEIGHT = ['höhe', 'hoehe', 'height', 'h'];

function _wwText(v) {
  if (v == null) return '';
  // Control characters out, whitespace collapsed, length capped.
  return String(v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, WandWorks.MAX_LEN);
}

/** Clean a loaded / imported work object. Empty → null. */
WandWorks.sanitize = function (w) {
  if (!w || typeof w !== 'object') return null;
  const out = {};
  let any = false;
  for (const f of WandWorks.FIELDS) { out[f.key] = _wwText(w[f.key]); if (out[f.key]) any = true; }
  return any ? out : null;
};

WandWorks.empty = function () {
  const out = {};
  for (const f of WandWorks.FIELDS) out[f.key] = '';
  return out;
};

/** "Künstler, Titel, Jahr" for lists; '' without work data. */
WandWorks.caption = function (frame) {
  const w = frame && frame.work;
  if (!w) return '';
  return [w.artist, w.title, w.year].filter(Boolean).join(', ');
};

// ------------------------------------------------------------
// CSV
// ------------------------------------------------------------

/** Parse CSV text: ";" or "," (the one more frequent in the header line), quotes, BOM. */
WandWorks.parseCsv = function (text) {
  text = String(text == null ? '' : text).replace(/^\ufeff/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const delim = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
};

function _wwCm(raw, unit) {
  const t = String(raw == null ? '' : raw).trim();
  if (t === '') return null;
  const cm = WandUnits.parseInput(t, unit === 'imperial' ? 'imperial' : 'metric');      // as in a field; a unit written along counts ("60 cm" in a list in inches was 60 inches)
  return cm >= 1 && cm <= 500 ? Math.round(cm * 100) / 100 : NaN;
}

/**
 * Read a work list. The first row names the columns (see FIELDS.accept;
 * also "Bild"/"Name", "Breite", "Höhe"). Unknown columns are ignored.
 * @param opts.units 'metric' (cm) | 'imperial' (inches) for Breite / Höhe
 * @returns {{items:{name, work, widthCm, heightCm, line}[], skipped:{line, reason}[],
 *            columns:string[], ignoredColumns:string[], error:string|null}}
 */
WandWorks.readList = function (text, opts = {}) {
  const rows = WandWorks.parseCsv(text);
  const res = { items: [], skipped: [], columns: [], ignoredColumns: [], error: null };
  if (rows.length < 2) { res.error = 'Die Datei enthält keine Zeilen unter der Kopfzeile.'; return res; }
  const map = rows[0].map(h => {
    const k = _wwText(h).toLowerCase().replace(/\s*\((cm|in)\)$/, '');
    if (_WW_NAME.includes(k)) return 'name';
    if (_WW_WIDTH.includes(k)) return 'width';
    if (_WW_HEIGHT.includes(k)) return 'height';
    const f = WandWorks.FIELDS.find(x => x.accept.includes(k));
    return f ? f.key : null;
  });
  rows[0].forEach((h, i) => { (map[i] ? res.columns : res.ignoredColumns).push(_wwText(h)); });
  if (!map.some(k => k === 'name' || k === 'title')) {
    res.error = 'Keine Spalte „Titel“ oder „Bild“ gefunden. Die erste Zeile muss die Spalten benennen.';
    return res;
  }
  const body = rows.slice(1);
  if (body.length > WandWorks.MAX_IMPORT_ROWS) {
    res.error = `Zu viele Zeilen (${body.length}). Höchstens ${WandWorks.MAX_IMPORT_ROWS} Werke pro Import.`;
    return res;
  }
  body.forEach((r, idx) => {
    const line = idx + 2;
    const get = k => { const i = map.indexOf(k); return i >= 0 ? r[i] : undefined; };
    const raw = {};
    for (const f of WandWorks.FIELDS) raw[f.key] = get(f.key);
    const work = WandWorks.sanitize(raw);
    const name = _wwText(get('name')) || (work ? work.title : '');
    if (!name) { res.skipped.push({ line, reason: 'ohne Titel und ohne Bildnamen' }); return; }
    const w = _wwCm(get('width'), opts.units), h = _wwCm(get('height'), opts.units);
    if (Number.isNaN(w) || Number.isNaN(h)) { res.skipped.push({ line, reason: `„${name}“: Breite oder Höhe unlesbar` }); return; }
    res.items.push({ name: name.slice(0, 80), work, widthCm: w, heightCm: h, line });
  });
  return res;
};

/**
 * Plan how a read list meets the frames on the wall: an item whose name
 * equals a frame's name (case-insensitive, first unused match) updates that
 * frame's work data; the others become new frames.
 * @returns {{updates:{frameId, item}[], creates:object[]}}
 */
WandWorks.planImport = function (items, frames) {
  const used = new Set(), updates = [], creates = [];
  for (const it of items) {
    const key = it.name.toLowerCase();
    const f = (frames || []).find(x => !used.has(x.id) && String(x.name || '').toLowerCase() === key);
    if (f) { used.add(f.id); updates.push({ frameId: f.id, item: it }); } else creates.push(it);
  }
  return { updates, creates };
};

/**
 * One cell of any table file (work list, drill table, cord list). A text starting with = + - @ would run as a
 * formula in Excel: a ' before it makes it text. A plain figure ("-12,5") stays a figure.
 */
WandWorks.csvCell = function (v) {
  let t = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(t) && !/^[+-]?\d+([.,]\d+)?$/.test(t)) t = "'" + t;
  return /[";\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};

/**
 * The work list of the wall as CSV: one row per picture, left to right
 * then top to bottom, with what an installer reads off a hanging list
 * (centre and top edge above the floor, left edge from the left wall edge).
 */
WandWorks.csv = function (s, opts = {}) {
  s = s || window.state;
  const imp = opts.units === 'imperial', u = imp ? 'in' : 'cm';
  const num = cm => (Math.round((imp ? cm / 2.54 : cm) * 10) / 10).toFixed(1).replace('.', ',');
  const H = s.wall.height;
  const frames = [...(s.frames || [])].sort((a, b) => a.x - b.x || a.y - b.y);
  const lines = [['Nr', 'Bild', ...WandWorks.FIELDS.map(f => f.header), `Breite (${u})`, `Höhe (${u})`,
    `Mitte ab Boden (${u})`, `Oberkante ab Boden (${u})`, `Links ab Wandkante (${u})`].map(WandWorks.csvCell).join(';')];
  frames.forEach((f, i) => {
    const w = f.work || {};
    lines.push([i + 1, f.name, ...WandWorks.FIELDS.map(x => w[x.key] || ''), num(f.width), num(f.height),
      num(H - (f.y + f.height / 2)), num(H - f.y), num(f.x)].map(WandWorks.csvCell).join(';'));
  });
  return '\ufeff' + lines.join('\r\n') + '\r\n';
};
