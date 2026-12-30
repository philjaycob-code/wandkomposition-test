window.WandFrameList = window.WandFrameList || {};
(function () {
const L = WandFrameList;
L.MAX = 200; L.BYTES = 1024 * 1024;
L.decode = function (buffer) {
const b = new Uint8Array(buffer), as = (code, fatal) => new TextDecoder(code, { fatal: !!fatal }).decode(b);
if (b[0] === 0xff && b[1] === 0xfe) return as('utf-16le');
if (b[0] === 0xfe && b[1] === 0xff) return as('utf-16be');
try { return as('utf-8', true); } catch { /* an older kind of file */ }
const count = set => b.reduce((n, x) => n + (set.includes(x) ? 1 : 0), 0);
return as(count([0x8a, 0x9a, 0x9f, 0x80, 0x85, 0x86]) > count([0xe4, 0xf6, 0xfc, 0xc4, 0xd6, 0xdc]) ? 'macintosh' : 'windows-1252');
};
function divider(line) {
const n = { ';': 0, '\t': 0, ',': 0 };
let quoted = false;
for (const c of line) { if (c === '"') quoted = !quoted; else if (!quoted && c in n) n[c]++; }
return n['\t'] && n['\t'] >= n[';'] ? '\t' : n[';'] ? ';' : ',';
}
L.parse = function (text) {
text = String(text == null ? '' : text).replace(/^\ufeff/, '');
let line = 1, by = '';
const said = text.match(/^sep=(.)\r?\n/i);                     // a line Excel writes for itself
if (said) { by = said[1]; text = text.slice(said[0].length); line = 2; }
if (!by) by = divider((text.match(/^\s*\n*([^\r\n]*)/) || ['', ''])[1]);
const rows = [];
let cells = [], cell = '', quoted = false, was = false, from = line, opened = 0;
const next = () => { cells.push(cell.trim()); cell = ''; was = false; };
const end = () => { next(); if (cells.some(Boolean)) rows.push({ line: from, cells }); cells = []; };
for (let i = 0; i < text.length; i++) {
const c = text[i];
if (quoted) {
if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
else { if (c === '\n' || (c === '\r' && text[i + 1] !== '\n')) line++; cell += c; }
} else if (c === '"' && !cell.trim() && !was) { quoted = was = true; cell = ''; opened = line; }
else if (c === by) next();
else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; end(); from = ++line; }
else cell += c;
}
if (quoted) return { rows: [], error: `Ab Zeile ${opened} fehlt ein Anführungszeichen am Ende.` };
end();
return { rows, error: null };
};
const plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/([aou])e/g, '$1');
const COLUMNS = {
name:   'name bezeichnung rahmen rahmentyp rahmenname typ artikel artikelname produkt titel frame framename frametype type product title',
brand:  'marke hersteller brand manufacturer maker', model: 'modell model serie series',
width:  'breite b aussenbreite breiteaussen aussenmassbreite width w outerwidth outsidewidth framewidth widthouter',
height: 'hohe h aussenhohe hoheaussen aussenmasshohe height outerheight outsideheight frameheight heightouter',
size:   'grosse aussenmass aussenmasse aussengrosse masse format size outersize framesize dimensions',
imageW: 'bildbreite breitebild innenbreite motivbreite imagewidth picturewidth innerwidth artwidth',
imageH: 'bildhohe hohebild innenhohe motivhohe imageheight pictureheight innerheight artheight',
image:  'bildmass bildmasse bildgrosse bildformat innenmass innenmasse imagesize picturesize innersize',
depth:  'tiefe rahmentiefe depth framedepth', bar: 'leiste leistenbreite profil profilbreite moulding mouldingwidth molding moldingwidth profile profilewidth',
drop:   'aufhanger aufhangerabobenkante aufhangeraboberkante aufhangervonoben aufhangung hanger hangerfromtop hangerdrop',
weight: 'gewicht weight', colour: 'farbe farbcode farbton color colour hex', shape: 'form shape',
note:   'notiz notizen bemerkung bemerkungen hinweis note notes comment comments remark remarks',
};
const KNOWN = new Map(Object.entries(COLUMNS).flatMap(([k, words]) => words.split(' ').map(w => [plain(w), k])));
const IN_CM = { mm: 0.1, cm: 1, m: 100, in: 2.54, ft: 30.48 }, LENGTHS = ['width', 'height', 'size', 'imageW', 'imageH', 'image', 'depth', 'bar', 'drop'];
function unitOf(head) {
const t = head.toLowerCase(), m = t.match(/(?:^|[\s([/,])(mm|cm|zoll|inch(?:es)?|kg|lbs?|ft|feet|fuss)(?=$|[\s)\].,])/) || t.match(/[([]\s*(in|m|g|"|″)\.?\s*[)\]]/) || t.match(/\s(in|"|″)\.?$/);
const u = m && m[1];
return !u ? '' : /^(zoll|inch|in$|"|″)/.test(u) ? 'in' : /^(ft|feet|fuss)/.test(u) ? 'ft' : /^lb/.test(u) ? 'lb' : u;
}
const word = head => plain(head.replace(/[([].*?[)\]]/g, ' ').replace(/(^|\s)(in\s+)?(mm|cm|zoll|inch(es)?|kg|lbs?|ft|feet|fuss)(?=\s|$)/gi, ' ')).replace(/[^a-z0-9]/g, '');
function cm(text, unit) {
const t = text.replace(/[\u00a0\u202f]/g, ' ').trim(), bare = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(t);
const v = bare && unit !== 'in' ? Number(t.replace(',', '.')) * IN_CM[unit] : WandUnits.parseInput(t, unit === 'in' ? 'imperial' : 'metric');
return Math.round(v * 100) / 100;
}
const HEX = /^#?([0-9a-f]{6})$/i;
const SHAPES = { rechteck: 'rectangle', rechteckig: 'rectangle', rectangle: 'rectangle', rectangular: 'rectangle', quadrat: 'square', quadratisch: 'square', square: 'square', kreis: 'circle', rund: 'circle', circle: 'circle', round: 'circle', oval: 'oval' };
const clip = (t, n) => String(t || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const HEADS = 'Die erste Zeile muss die Spalten benennen: Name, Breite und Höhe.';
L.read = function (text, system = WandUnits.getSystem()) {
const out = { items: [], wrong: [], unread: [], error: null }, { rows, error } = L.parse(text);
if (error) return { ...out, error };
if (!rows.length) return { ...out, error: 'In dieser Datei steht nichts.' };
const heads = rows[0].cells.map(h => ({ h, key: KNOWN.get(word(h)) || null, unit: unitOf(h) })), at = {};
heads.forEach((q, i) => {
if (q.key && !(q.key in at)) at[q.key] = i;
else if (q.h) out.unread.push(clip(q.h, 40));
});
const named = 'name' in at || 'model' in at || 'brand' in at;
if (!named || !('size' in at || ('width' in at && 'height' in at))) return { ...out, error: HEADS };
if (rows.length < 2) return { ...out, error: 'Unter der ersten Zeile steht noch kein Rahmen.' };
if (rows.length - 1 > L.MAX) return { ...out, error: `In der Datei stehen ${rows.length - 1} Rahmen. Höchstens ${L.MAX} gehen auf einmal.` };
const lengths = heads.filter(q => LENGTHS.includes(q.key) && IN_CM[q.unit]), unit = k => (IN_CM[heads[at[k]].unit] ? heads[at[k]].unit : lengths.length ? lengths[0].unit : system === 'imperial' ? 'in' : 'cm');
for (const { line, cells } of rows.slice(1)) {
const cell = k => (k in at ? cells[at[k]] || '' : ''), no = [];
const length = (k, what, lo, hi, must) => {
const t = cell(k);
if (!t) { if (must) no.push(`${what} fehlt`); return null; }
const v = cm(t, unit(k));
if (!Number.isFinite(v)) { no.push(`${what} „${clip(t, 20)}“ ist keine Zahl`); return null; }
if (v < lo || v > hi) { no.push(`${what} muss zwischen ${WandUnits.formatLength(lo)} und ${WandUnits.formatLength(hi)} liegen`); return null; }
return v;
};
const both = (k, what) => {
const t = cell(k);
if (!t) return [null, null];
const m = t.split(/\s*[x×*]\s*/i), tail = (m[1] || '').match(/(mm|cm|zoll|inch(?:es)?|in|"|″)\.?$/i), pair = m.length === 2 ? [cm(tail && !/[a-z"″]\s*$/i.test(m[0]) ? `${m[0]} ${tail[1]}` : m[0], unit(k)), cm(m[1], unit(k))] : [NaN, NaN];
if (pair.every(v => v >= 1 && v <= 500)) return pair;
no.push(`${what} „${clip(t, 20)}“ ist kein Mass wie 40 x 50`);
return [null, null];
};
if (cells.slice(heads.length).some(Boolean)) { out.wrong.push({ line, why: 'mehr Felder als Spalten. Steht ein Komma in einer Zahl?' }); continue; }
const name = clip(cell('name') || [cell('brand'), cell('model')].filter(Boolean).join(' '), 80);
if (!name) no.push('Name fehlt');
let w, h, iw, ih;
if ('width' in at && 'height' in at && (cell('width') || cell('height') || !cell('size'))) { w = length('width', 'Breite', 1, 500, true); h = length('height', 'Höhe', 1, 500, true); } else [w, h] = both('size', 'Aussenmass');
if (w == null && !no.length) no.push('Breite und Höhe fehlen');
if (cell('imageW') || cell('imageH')) { iw = length('imageW', 'Bildbreite', 0.5, 500, true); ih = length('imageH', 'Bildhöhe', 0.5, 500, true); } else [iw, ih] = both('image', 'Bildmass');
if ((w && iw > w) || (h && ih > h)) no.push('das Bild ist grösser als der Rahmen');
const depth = length('depth', 'Tiefe', 0.1, 30), bar = length('bar', 'Leiste', 0.1, 20), drop = length('drop', 'Aufhänger', 0.1, 500);
if (h && drop >= h) no.push('der Aufhänger liegt nicht im Rahmen');
let kg = null;
if (cell('weight')) {
const m = cell('weight').replace(',', '.').match(/^(\d*\.?\d+)\s*(kg|g|lbs?)?$/i), u = m && (m[2] || heads[at.weight].unit || 'kg').toLowerCase();
kg = m && WandRail.kg(m[1] * (u === 'g' ? 0.001 : /^lb/.test(u) ? 0.45359237 : 1));
if (!kg) no.push(`Gewicht „${clip(cell('weight'), 20)}“ geht nicht`);
}
const shape = cell('shape') ? SHAPES[plain(cell('shape')).trim()] : 'rectangle';
if (!shape) no.push(`Form „${clip(cell('shape'), 20)}“ kennt die App nicht`);
if ((shape === 'square' || shape === 'circle') && w && h && Math.abs(w - h) > 0.01) no.push('Quadrat und Kreis brauchen gleiche Breite und Höhe');
if (no.length) { out.wrong.push({ line, why: `${no.join(', ')}.` }); continue; }
const hex = cell('colour').match(HEX);                       // a colour only told in words is kept as a note
out.items.push({ line, name, brand: clip(cell('brand'), 80), model: clip(cell('model'), 80), shape, w, h, iw, ih, depth, bar, drop, kg, hex: hex ? `#${hex[1].toLowerCase()}` : null,
note: clip([cell('note'), cell('colour') && !hex ? `Farbe: ${cell('colour')}` : ''].filter(Boolean).join(' · '), 300) });
}
return out;
};
L.sort = function (read, types) {
const key = (n, w, h) => `${String(n).toLowerCase()}|${Math.round(w * 10)}|${Math.round(h * 10)}`, have = new Set(types.map(t => key(t.name, t.outerWidthCm, t.outerHeightCm))), seen = new Set(), items = [], wrong = [...read.wrong];
for (const q of read.items) {
const k = key(q.name, q.w, q.h);
if (have.has(k)) wrong.push({ line: q.line, why: `„${q.name}“ gibt es schon.` }); else if (seen.has(k)) wrong.push({ line: q.line, why: `„${q.name}“ steht weiter oben schon.` }); else { seen.add(k); items.push(q); }
}
return { items, wrong: wrong.sort((a, b) => a.line - b.line) };
};
L.type = q => ({ source: 'project', name: q.name, brand: q.brand, model: q.model, shape: q.shape, shortSide: q.w, longSide: q.h, outerWidthCm: q.w, outerHeightCm: q.h, imageWidthCm: q.iw ?? null, imageHeightCm: q.ih ?? null,
depthCm: q.depth, profileCm: q.bar, colorHex: q.hex, weightKg: q.kg, notes: q.note, hardware: { type: 'sawtooth', dropCm: q.drop || Math.min(10, Math.round(q.h / 3 * 10) / 10), insetCm: null, measured: false, measuredUnderLoad: false } });
L.example = function (system = WandUnits.getSystem()) {
const inch = system === 'imperial', u = inch ? 'in' : 'cm', n = v => String(v).replace('.', ',');
const lines = [['Name', `Breite (${u})`, `Höhe (${u})`, `Bildbreite (${u})`, `Bildhöhe (${u})`, 'Gewicht (kg)', 'Farbe', 'Notiz'],
...(inch ? [['Eiche schmal', 16.5, 20.5, 16, 20, 1.2, '#c9a57a', 'mit Glas'], ['Schwarz gross', 20.5, 28.5, 19.75, 27.5, 2.4, '#1c1c1c', '']] : [['Eiche schmal', 41.5, 51.5, 40, 50, 1.2, '#c9a57a', 'mit Glas'], ['Schwarz gross', 52, 72, 50, 70, 2.4, '#1c1c1c', '']]).map(r => r.map(v => (typeof v === 'number' ? n(v) : v)))];
return '\ufeff' + lines.map(r => r.join(';')).join('\r\n') + '\r\n';
};
if (!window.WandHome || !WandHome.on()) return;
let now = null, plan = null;                                     // what was read: { read } or { error }, and for which project
const own = () => _whTypes(), many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const exact = (w, h) => (WandUnits.isImperial() ? `${WandUnits.feetInches(w)} × ${WandUnits.feetInches(h)}` : `${w} × ${h} cm`);
L.leave = () => { now = null; };
L.html = function () {
if (plan !== WandProjects._opened) now = null;                 // another project
const row = (act, word) => `<button type="button" class="hf-row" data-ort="${act}"><span>${word}</span></button>`;
if (!now || now.error) return `<p class="or-say"${now ? ' role="alert"' : ''}>${now ? escHtml(now.error) : 'Eine Tabelle als CSV, mit Name, Breite und Höhe aussen. Übernommen wird erst, was du bestätigst.'}</p><div class="or-rows">${row('list-file', now ? 'Andere Datei wählen' : 'Datei wählen')}${row('list-example', 'Beispiel sichern')}</div>`;
const { items, wrong } = L.sort(now.read, own()), unread = now.read.unread;
return `<h3 class="or-h" role="status">${items.length ? 'Das kommt dazu' : 'Hier kommt nichts dazu'}</h3>${items.length ? `<button type="button" class="btn btn-primary li-take" data-ort="list-take">${many(items.length, 'Rahmen', 'Rahmen')} übernehmen</button>` : ''}
      ${wrong.length ? `<div class="li-out"><h3 class="or-h">${many(wrong.length, 'Zeile bleibt', 'Zeilen bleiben')} draussen</h3><ul>${wrong.map(q => `<li><b>Zeile ${q.line}:</b> ${escHtml(q.why)}</li>`).join('')}</ul></div>` : ''}
      ${items.length ? `<ul class="li-in" aria-label="Rahmen aus der Datei">${items.map(q => `<li><span>${escHtml(q.name)}</span><small>${escHtml(exact(q.w, q.h))}</small></li>`).join('')}</ul><p class="or-say is-small">Wo der Aufhänger sitzt, misst du am Rahmen.</p>` : ''}
      ${unread.length ? `<p class="or-say is-small">Nicht gelesen: ${escHtml(unread.join(', '))}.</p>` : ''}<div class="or-rows">${row('list-file', 'Andere Datei wählen')}</div>`;
};
L.open = function (read) { plan = WandProjects._opened; now = read; WandOrt.draw(); };
const input = document.createElement('input');
input.type = 'file'; input.id = 'frame-list-file'; input.hidden = true; input.accept = '.csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain'; input.setAttribute('aria-label', 'Rahmenliste wählen');
document.body.append(input);
input.addEventListener('change', async () => {
const f = input.files[0], at = WandProjects._opened;
input.value = '';
if (!f) return;
let read;
if (f.size > L.BYTES) read = { error: 'Diese Datei ist zu gross für eine Rahmenliste.' };
else if (/\.(xlsx?|numbers|ods)$/i.test(f.name)) read = { error: 'Diese Datei ist keine CSV. Sichere die Tabelle zuerst als CSV.' };
else try { const r = L.read(L.decode(await f.arrayBuffer())); read = r.error ? { error: r.error } : { read: r }; } catch (e) { console.warn('[Rahmenliste]', e); read = { error: 'Die Datei konnte nicht gelesen werden.' }; }
if (WandProjects._opened === at) L.open(read);
});
L.pick = () => input.click();
L.sample = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([L.example()], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = 'rahmenliste-beispiel.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); };
L.take = function () {
if (!now || !now.read || plan !== WandProjects._opened) return;
const { items } = L.sort(now.read, own());
if (!items.length) return;
state.frameTypes.push(...items.map(q => createFrameType(L.type(q))));
now = null;
saveToHistory(); refreshUI(); populateTypeSelects(); updateFrameTypeList();
WandOrt.listDone();
WandImagePool.showUndoToast(`${many(items.length, 'Rahmen ist', 'Rahmen sind')} jetzt in diesem Projekt.`, () => { undo(); WandOrt.typesNew(); }, 7000);
};
})();
