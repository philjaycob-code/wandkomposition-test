window.WandStuds = {};
WandStuds.STANDARD = [{ cm: 40.6, note: 'USA, 16 Zoll' }, { cm: 61, note: 'USA, 24 Zoll' }, { cm: 62.5, note: 'Schweiz, oft' }];
WandStuds.on = () => document.documentElement.dataset.app === 'home';
WandStuds.MATERIALS = [['solid', 'Massiv'], ['drywall', 'Gipskarton'], ['unknown', 'Unklar']];
WandStuds.materialWord = m => (m === 'solid' || m === 'drywall' ? WandStuds.MATERIALS.find(q => q[0] === m)[1] : null);
const _snR = v => Math.round(v * 10) / 10;
const _snNum = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
WandStuds.sanitize = function (v) {
if (!v || typeof v !== 'object') return null;
const one = (x, list) => (list.includes(x) ? x : null);
const found = (Array.isArray(v.found) ? v.found : []).filter(q => q && _snNum(q.c, 0, 5000) != null).slice(0, 40)
.map(q => ({ c: _snR(q.c), w: _snNum(q.w, 1, 30), alone: q.alone === true }));
return {
material: one(v.material, ['solid', 'drywall', 'unknown']), guess: v.guess === true,
kind: one(v.kind, ['wood', 'metal', 'unknown']), by: v.by === 'edges' ? 'edges' : 'center', found,
spacing: v.spacing === 0 ? 0 : _snNum(v.spacing, 10, 200), snap: v.snap === true, width: _snNum(v.width, 1, 30),
missing: (Array.isArray(v.missing) ? v.missing : []).filter(c => _snNum(c, -100, 5100) != null).slice(0, 60).map(_snR),
};
};
WandStuds.of = (s = state) => (s && s.wall && s.wall.studs) || null;
WandStuds.blank = () => WandStuds.sanitize({});
WandStuds.standard = cm => WandStuds.STANDARD.find(q => cm != null && Math.abs(q.cm - cm) <= 0.8) || null;
WandStuds.measured = function (st) {
const c = [...new Set(WandStuds.anchors(st).map(q => q.c))].sort((a, b) => a - b);
if (c.length < 2) return null;
let d = Math.min(...c.slice(1).map((x, i) => x - c[i]).filter(x => x > 10));
if (!Number.isFinite(d)) return null;
if (d > 66) {
const fit = [...Array(11)].map((_, i) => i + 2).flatMap(n => WandStuds.STANDARD.map(q => ({ n, e: Math.abs(d / n - q.cm) }))).filter(q => q.e <= 1.5).sort((a, b) => a.e - b.e)[0];
if (fit) d /= fit.n;
}
const n = Math.max(1, Math.round((c[c.length - 1] - c[0]) / d));
return _snR((c[c.length - 1] - c[0]) / n);
};
WandStuds.spacing = function (st) {
if (!st) return null;
const m = WandStuds.measured(st);
if (m != null) return st.snap && WandStuds.standard(m) ? WandStuds.standard(m).cm : m;
return st.spacing || null;
};
WandStuds.anchors = st => (st.found.some(q => !q.alone) ? st.found.filter(q => !q.alone) : st.found);
WandStuds.usualWidth = function (st) {
if (st.kind === 'metal') return 5;
const s = WandStuds.spacing(st);
return s != null && [40.6, 61].some(x => Math.abs(s - x) <= 1) ? 3.8 : 6;
};
WandStuds.list = function (s = state) {
const st = WandStuds.of(s);
if (!st || st.material !== 'drywall' || !st.found.length) return [];
const W = s.wall.width, sp = WandStuds.spacing(st), w0 = st.width || WandStuds.usualWidth(st);
const found = [...st.found].sort((a, b) => a.c - b.c).map(q => ({ c: q.c, w: q.w || w0, found: true, measured: !!q.w }));
const out = [...found];
if (sp) {
const add = c => {
if (c < -0.01 || c > W + 0.01 || st.missing.some(m => Math.abs(m - c) < 2) || out.some(o => Math.abs(o.c - c) < sp / 2)) return;
out.push({ c: _snR(c), w: w0, found: false, measured: false });
};
const cs = [...new Set(WandStuds.anchors(st).map(q => q.c))].sort((a, b) => a - b);
for (let x = cs[0] - sp; x >= -0.01; x -= sp) add(x);
for (let i = 0; i < cs.length - 1; i++) { const n = Math.round((cs[i + 1] - cs[i]) / sp); for (let k = 1; k < n; k++) add(cs[i] + k * (cs[i + 1] - cs[i]) / n); }
for (let x = cs[cs.length - 1] + sp; x <= W + 0.01; x += sp) add(x);
}
return out.sort((a, b) => a.c - b.c);
};
WandStuds.at = function (x, studs) {
let best = null;
for (const t of studs) { const d = Math.abs(x - t.c); if (!best || d < best.d) best = { stud: t, d }; }
if (!best) return { level: 'off', stud: null, d: null };
const half = best.stud.w / 2;
return { ...best, d: _snR(best.d), level: best.d <= half - 1.3 + 1e-9 ? 'good' : best.d <= half - 0.6 + 1e-9 ? 'tight' : 'off' };
};
const _snXs = f => ((window.WandNail && WandNail.later(f)) || (window.WandHardware && !WandHardware.hasDrillPoints(f, state)) ? [] : getFrameDrillMounts(f).map(m => f.x + m.x));
WandStuds.nails = function () {
const no = WandMounting.numbers();
return [...state.frames].sort((a, b) => no.get(a.id) - no.get(b.id)).map(f => ({ f, no: no.get(f.id), xs: _snXs(f) })).filter(q => q.xs.length);
};
WandStuds.verdict = function (q, studs) {
const rank = { good: 0, tight: 1, off: 2 };
return q.xs.map(x => WandStuds.at(x, studs)).sort((a, b) => rank[b.level] - rank[a.level] || (b.stud && !b.stud.found) - (a.stud && !a.stud.found))[0];
};
WandStuds.WHAT = 'Massiv ist Beton oder Ziegel, auch verputzt.';
WandStuds.KNOCK = 'Klopf an mehreren Stellen. Klingt es hohl und federt leicht, ist es wahrscheinlich Gipskarton. Klingt es dumpf und bleibt hart, ist es wahrscheinlich Beton oder Ziegel. Bist du unsicher, frag die Verwaltung oder eine Fachperson.';
WandStuds.KNOCK_SHORT = 'Hohl ist wahrscheinlich Gipskarton, dumpf wahrscheinlich Beton oder Ziegel. Unsicher? Frag die Verwaltung oder eine Fachperson.';      // under the heading "Klopf an mehreren Stellen"
WandStuds.due = (s = state) => WandStuds.on() && !(WandStuds.of(s) || {}).material;
WandStuds.made = function (material, guess = false, wall = null) {
if (!wall || wall === state.wall) { WandStuds.change(st => { st.material = material; st.guess = guess; }); return; }
wall.studs = WandStuds.sanitize({ ...(wall.studs || {}), material, guess });
saveToHistory();
};
WandStuds.word = function (s = state) {
const st = WandStuds.of(s), q = st && WandStuds.MATERIALS.find(m => m[0] === st.material);
return !q ? '' : st.material === 'unknown' ? 'Wand unklar' : st.guess ? `${q[1]}?` : q[1];
};
const _snMade = st => (st.material === 'drywall' ? (st.guess ? 'Nach der Klopfprobe wahrscheinlich Gipskarton.' : 'Die Wand ist aus Gipskarton.') : st.guess ? 'Nach der Klopfprobe wahrscheinlich Beton oder Ziegel.' : 'Die Wand ist massiv, aus Beton oder Ziegel.');
WandStuds.sheetText = function (s = state) {
const st = WandStuds.on() ? WandStuds.of(s) : null;
return !st || !st.material ? '' : st.material === 'unknown' ? 'Woraus die Wand ist, ist noch unklar. Klär das, bevor du bohrst.' : _snMade(st);
};
WandStuds.advice = function (holes, kind, s = state) {
const st = WandStuds.on() ? WandStuds.of(s) : null;
if (!st || !st.material || st.material === 'unknown') return 'Woraus die Wand ist, ist noch unklar. Davon hängt ab, was hält.';
const short = `${st.guess ? 'Wahrscheinlich ' : ''}${st.material === 'drywall' ? 'Gipskarton' : 'Beton oder Ziegel'}.`;
if (st.material === 'solid') return kind === 'screw' ? `${short} Nimm Dübel dafür und beachte das Gewicht auf der Packung.` : '';
const said = [...new Set(holes.map(h => h.fixing).filter(Boolean).map(f => `${f.title}. ${f.text}`))];
return said.length ? said.join(' ') : `${short} Nimm Dübel dafür und beachte das Gewicht auf der Packung.`;
};
WandStuds.fixing = function (r, st) {
const len = _snLen;
const where = r.d != null ? `${r.d === 0 ? 'Genau in der' : `${len(r.d)} neben der`} Mitte${r.stud && !r.stud.measured ? ', Breite angenommen' : ''}` : '';
const board = { title: 'Nur Gipskarton', text: 'Dübel für Gipskarton nehmen, Gewicht auf der Packung beachten.' };
if (r.level === 'off') return board;
if (r.level === 'tight') return { title: 'Knapp am Rand des Ständers', text: `${where}. Sicherer: zur Mitte rücken oder Dübel für Gipskarton.` };
if (!r.stud.found) return { title: 'Ständer nur berechnet', text: 'Vor dem Bohren dort nachsuchen.' };
if (st.kind === 'metal') return { title: 'Schraube im Metallständer', text: 'Leichtes Bild: Schnellbauschraube. Schweres Bild: Hohlraumdübel aus Metall.' };
if (st.kind === 'wood') return { title: 'Holzschraube im Ständer', text: `Sitzt gut, ${where.charAt(0).toLowerCase()}${where.slice(1)}.` };
return { title: 'Schraube im Ständer', text: `Sitzt gut. Holz oder Metall? Davon hängt die Schraube ab.` };
};
WandStuds.suggest = function () {
const studs = WandStuds.list(), nails = WandStuds.nails();
if (!studs.length || !nails.length) return null;
const free = state.frames.filter(f => !f.locked), ids = free.map(f => f.id);
const good = by => nails.filter(q => q.xs.every(x => WandStuds.at(x + by(q.f), studs).level === 'good')).length, now = good(() => 0);
if (now === nails.length || !free.length) return null;
const rules = state.constraints.some(c => c.enabled !== false) || WandZones.list(state).some(z => WandZones.kindOf(z).blocks === 'frame'), way = dx => { const at = wouldGo(ids, dx); return f => (at.has(f.id) ? at.get(f.id) - f.x : 0); };
const right = rules && way(1), left = rules && way(-1), loose = rules ? free.filter(f => right(f) > 0.5 || left(f) < -0.5) : free, goes = new Set(loose);
if (!loose.length) return null;
const hits = dx => good(f => (goes.has(f) ? dx : 0));
const lim = Math.round(((WandStuds.spacing(WandStuds.of()) || 60) / 2) * 10), lo = Math.min(...loose.map(f => f.x)), hi = Math.max(...loose.map(f => f.x + f.width));
let best = { dx: 0, n: now };
const reach = dx => { const go = way(dx); return Math.max(0, ...loose.map(f => go(f) * Math.sign(dx))) + 0.005; }, most = rules ? [reach(-lim / 10), reach(lim / 10)] : [Infinity, Infinity];
for (let k = -lim; k <= lim; k++) {
const dx = k / 10;
if (-dx > most[0] || dx > most[1]) continue;
if (lo + dx < 0 || hi + dx > state.wall.width) continue;
const n = hits(dx);
if (n > best.n || (n === best.n && n > now && Math.abs(dx) < Math.abs(best.dx))) best = { dx, n };
}
if (best.n > now && rules) best.n = good(way(best.dx));                    // a rule may let a picture go only a part of the way
return best.n > now ? { dx: best.dx, hits: best.n, now, total: nails.length, ruled: loose.length < free.length } : null;
};
WandStuds.unsure = function () {
const studs = WandStuds.list(), out = new Map();
for (const q of WandStuds.nails()) for (const x of q.xs) { const r = WandStuds.at(x, studs); if (r.level !== 'off' && !r.stud.found) out.set(r.stud.c, r.stud); }
return [...out.values()].sort((a, b) => a.c - b.c);
};
WandStuds._asking = null;     // middle of a computed stud that was not there: where is the next one?
WandStuds._draft = {};        // edges typed so far: the stud they belong to → { l, r }. The stud (its saved middle, or 'new'), not its row: another stud may come before it
WandStuds.rows = st => [...st.found].sort((a, b) => a.c - b.c);
const _snKey = i => { const st = WandStuds.of(), r = st && WandStuds.rows(st)[i]; return r ? String(r.c) : 'new'; };
WandStuds.draft = i => WandStuds._draft[_snKey(i)] || {};
WandStuds.waiting = () => { const st = WandStuds.of(); return !!st && Array.from({ length: st.found.length + 1 }, (_, i) => WandStuds.draft(i)).some(d => d.l != null || d.r != null); };
WandStuds.change = function (fn) {
const st = WandStuds.of() || WandStuds.blank();
fn(st);
state.wall.studs = WandStuds.sanitize(st);
saveToHistory(); refreshUI();
if (window.WandHome) WandHome.update();
};
WandStuds.unsettled = function (pane) {
const wrong = [...pane.querySelectorAll('.studs [aria-invalid]')], st = WandStuds.of(), where = `Zwischen 0 und ${_snLen(state.wall.width)} von links.`;
const word = [...pane.querySelectorAll('.studs input[data-stud-edge]')].find(i => i.value.trim() && i.value !== i.defaultValue && !_snOn(_snRead(i))), bad = wrong.find(i => !i.dataset.studEdge);
if (word) return [`[data-stud-edge="${word.dataset.studEdge}"]`, _snRead(word) == null ? WandUnits.unreadText() : where, '.studs-edges'];
if (bad) return bad.hasAttribute('data-stud-c') ? [`[data-stud-c="${bad.dataset.studC}"]`, where, _snBox(bad)] : ['[data-stud-width]', _snWide(), _snBox(bad)];
if (!st || st.material !== 'drywall' || st.by !== 'edges') return null;
const rows = WandStuds.rows(st), take = [];
for (let i = 0; i <= rows.length; i++) {
const d = WandStuds.draft(i), r = rows[i];
if (d.l == null && d.r == null) continue;                                 // nothing typed, or emptied again
const l = d.l ?? (r && r.w ? r.c - r.w / 2 : null), rr = d.r ?? (r && r.w ? r.c + r.w / 2 : null), other = d.l == null ? 'l' : 'r', one = d.l == null || d.r == null;
const at = side => `[data-stud-edge="${i}:${side}"]`, miss = [at(other), `Miss auch die ${other === 'l' ? 'linke' : 'rechte'} Kante dieses Ständers.`, '.studs-edges'];
if (l == null || rr == null || (one && !_snFits(l, rr))) return miss;     // the saved edge does not go with the new one: the stud is somewhere else, both edges are
const a = Math.min(l, rr), b = Math.max(l, rr);
if (!_snOn(a) || !_snOn(b)) return [at(_snOn(l) ? 'r' : 'l'), where, '.studs-edges'];
if (!_snFits(a, b)) return [at('r'), `${_snWide()} Miss beide Kanten desselben Ständers.`, '.studs-edges'];
take.push([r || null, { c: _snR((a + b) / 2), w: _snR(b - a) }]);
}
WandStuds._draft = {};
if (take.length) WandStuds.change(now => { for (const [r, q] of take) { const i = r ? now.found.indexOf(r) : -1; if (i >= 0) now.found[i] = q; else now.found.push(q); } });
return null;
};
WandStuds.shift = function (dx) {
const loose = state.frames.filter(f => !f.locked), all = loose.map(f => f.id);
if (!all.length) return;
for (const f of loose) f.x = Math.round((f.x + dx) * 100) / 100;
applyAndCommit(all, undefined, undefined, all); saveToHistory(); refreshUI();      // all of them are meant, whichever is chosen
if (window.WandHome) WandHome.update();
};
WandStuds.svg = function () {
if (!WandStuds.on()) return '';
const studs = WandStuds.list(), unsure = new Set(WandStuds.unsure().map(t => t.c));
if (!studs.length) return '';
const top = toSvg(0, 0).y, h = scale(state.wall.height), apart = !!window.WandRoomPage && WandRoomPage.seeking();      // then the signs come after the line that looks for a stud (`signs`)
return `<g class="studs-layer" pointer-events="none" aria-hidden="true">${studs.map(t => {
const x = toSvg(t.c - t.w / 2, 0).x, w = Math.max(2, scale(t.w));
const strip = t.found ? `<rect class="stud-found" x="${x}" y="${top}" width="${w}" height="${h}" style="fill:var(--blue)" fill-opacity="0.32"/>`
: `<rect class="stud-guess" x="${x}" y="${top}" width="${w}" height="${h}" style="fill:var(--blue);stroke:var(--blue)" fill-opacity="0.07" stroke-width="1" stroke-dasharray="4 4" stroke-opacity="0.6"/>`;
return strip + (apart ? '' : _snSign(t, unsure));
}).join('')}</g>`;
};
function _snSign(t, unsure) {
const ask = !t.found && unsure.has(t.c), top = toSvg(0, 0).y, cx = toSvg(t.c - t.w / 2, 0).x + Math.max(2, scale(t.w)) / 2;
if (!t.found && !ask) return '';
const tag = `${WandUnits.compact() ? WandStuds.figure(t.c) : WandUnits.formatValue(t.c, 1)}${ask ? '?' : ''}`, tw = tag.length * 6 + 12;
return `<rect x="${cx - tw / 2}" y="${top + 6}" width="${tw}" height="16" rx="8" style="fill:${ask ? 'var(--yellow)' : 'var(--blue)'}"/><text x="${cx}" y="${top + 17.5}" text-anchor="middle" font-size="10" font-weight="600" fill="${ask ? '#0c0c0f' : '#fff'}">${tag}</text>`;
}
WandStuds.signs = function () {
const unsure = new Set(WandStuds.unsure().map(t => t.c));
return WandStuds.on() ? `<g class="studs-layer" pointer-events="none" aria-hidden="true">${WandStuds.list().map(t => _snSign(t, unsure)).join('')}</g>` : '';
};
WandStuds.nailSvg = function () {
if (!WandStuds.on()) return '';
const studs = WandStuds.list();
if (!studs.length) return '';
let out = '';
for (const q of WandStuds.nails()) for (const m of getFrameHoles(q.f)) {
const r = WandStuds.at(q.f.x + m.x, studs), p = toSvg(q.f.x + m.x, q.f.y + m.y);
out += r.level === 'good' && r.stud.found ? `<circle cx="${p.x}" cy="${p.y}" r="7" style="fill:var(--blue)" stroke="#fff" stroke-width="1.5"/><path d="M${p.x - 3} ${p.y}l2 2.2 4-4.4" fill="none" stroke="#fff" stroke-width="1.6"/>`
: r.level === 'good' ? `<circle cx="${p.x}" cy="${p.y}" r="7" fill="#fff" style="stroke:var(--blue)" stroke-width="2"/>`
: r.level === 'tight' ? `<circle cx="${p.x}" cy="${p.y}" r="7" style="fill:var(--yellow)" stroke="#0c0c0f" stroke-width="1"/>`
: `<circle cx="${p.x}" cy="${p.y}" r="7" fill="#fff" stroke="#0c0c0f" stroke-width="1"/><circle cx="${p.x}" cy="${p.y}" r="2.4" fill="#0c0c0f"/>`;
}
return `<g class="studs-nails" pointer-events="none" aria-hidden="true">${out}</g>`;
};
const _snOn = v => v != null && v >= 0 && v <= state.wall.width + 0.02;                       // on the wall; the last hundredth of an inch may round up
const _snFits = (l, r) => _snR(r - l) >= 1 && _snR(r - l) <= 20;                              // two edges of one stud
const _snIn = () => WandUnits.isImperial();
const _snU = () => (_snIn() ? 'Zoll' : 'cm');
const _snV = cm => (_snIn() ? String(+WandUnits.formatValue(cm, 1)) : WandUnits.formatValue(cm, 1));
const _snF = cm => (_snIn() ? String(+WandUnits.formatValue(cm, 2)) : _snV(cm));                  // in a field: an eighth of an inch survives
const _snKind = () => (_snIn() ? 'type="text" inputmode="text" data-figure autocomplete="off"' : 'type="number" step="0.1" inputmode="decimal"');
const _snLen = cm => `${_snV(cm)} ${_snU()}`;
const _snNote = q => (_snIn() ? q.note.replace(/, \d+ Zoll/, '') : q.note);       // beside "16 Zoll" only "USA"
const _snWide = () => (_snIn() ? 'Ein Ständer ist 0.4 bis 7.8 Zoll breit.' : 'Ein Ständer ist 1 bis 20 cm breit.');
const _snBox = el => (el.closest('.rp-fig-in') ? '.rp-fig-in' : '.studs-field');
WandStuds.unit = _snU;
WandStuds.kind = () => `type="text" ${_snIn() ? 'inputmode="text" data-figure' : 'inputmode="decimal"'} autocomplete="off"`;      // as `_snKind`, a text field in cm, too: what is no figure is answered
WandStuds.figure = cm => String(+WandUnits.formatValue(cm, _snIn() ? 2 : 1));
WandStuds.short = cm => `${+WandUnits.formatValue(cm, 1)} ${_snU()}`;
WandStuds.note = _snNote;
WandStuds.usual = () => (_snIn() ? 'Üblich sind in den USA 16 und 24 Zoll, in der Schweiz oft 24.6 Zoll.' : 'Üblich sind in den USA 40.6 cm (16 Zoll) und 61 cm (24 Zoll), in der Schweiz oft 62.5 cm.');
WandStuds.HELP = () => [
['Mit einem starken Magneten', 'Fahr langsam über die Wand. Er bleibt an den Schrauben hängen. Sie sitzen nicht immer in der Mitte.'],
['Darüber nochmals suchen', `Hält er auch ${_snIn() ? '12 Zoll' : '30 cm'} höher an derselben Stelle, ist es wohl ein Ständer.`],
['Holz oder Metall erkennen', 'Holz: Er hält nur an einzelnen Punkten. Metall: Er hält auf der ganzen Höhe.'],
['Die Mitte prüfen', 'Stich mit einem dünnen Nagel dort ein, wo später das Bild hängt. Vorher auf Leitungen prüfen.'],
['Den nächsten suchen', `Oft ${_snIn() ? '16 oder 24 Zoll' : '40, 60 oder 62.5 cm'} daneben. Miss immer von Mitte zu Mitte.`],
];
WandStuds.cardsHtml = function () {
const st = WandStuds.of();
if (!WandStuds.on() || !st || st.material !== 'drywall') return '';
const studs = WandStuds.list(), nails = WandStuds.nails(), len = _snLen;
if (!studs.length || !nails.length) return '';
let html = '';
if (WandStuds._asking != null) html += `<form class="studs-card is-warn" id="studs-ask" novalidate><h3>Bei ${len(WandStuds._asking)} ist kein Ständer</h3><p>Such links und rechts davon. Wo ist der nächste?</p>
    <label class="studs-field"><input ${_snKind()} id="studs-next" placeholder="z. B. ${_snV(Math.round(WandStuds._asking + 3))}" aria-label="Mitte des nächsten Ständers in ${_snU()} von links"><span>${_snU()} von links</span></label>
    <div class="studs-row"><button type="submit" class="btn btn-primary">Eintragen</button><button type="button" class="btn btn-secondary" data-studs="ask:none">Keinen gefunden</button></div></form>`;
const s = WandStuds._asking == null && WandStuds.suggest();
if (s) {
const dir = s.dx < 0 ? 'links' : 'rechts', far = len(Math.abs(s.dx));
html += `<div class="studs-card is-warn"><h3>${s.now ? `${s.now} von ${s.total} Bildern ${s.now === 1 ? 'trifft' : 'treffen'} einen Ständer` : 'Kein Nagel trifft einen Ständer'}</h3><p>Rück alle Bilder ${far} nach ${dir}, dann passt es bei ${s.hits} von ${s.total}. ${s.ruled ? 'Was gesperrt ist oder von einer Regel gehalten wird, bleibt.' : state.frames.some(f => f.locked) ? 'Gesperrte Bilder bleiben, wo sie sind.' : 'Die Abstände bleiben gleich.'}</p>
      <button type="button" class="btn btn-primary" data-studs="shift:${s.dx}">${far} nach ${dir} rücken</button></div>`;
}
const unsure = WandStuds._asking == null ? WandStuds.unsure() : [];
if (unsure.length) html += `<div class="studs-card is-warn"><h3>Ist dort wirklich ein Ständer?</h3><p>Nur berechnet, von links gemessen. Such dort nach.</p>${unsure.map(t => `<div class="studs-check"><span>${len(t.c)}</span><button type="button" class="btn btn-secondary" data-studs="gone:${t.c}" aria-label="Bei ${len(t.c)} ist kein Ständer">Nicht da</button><button type="button" class="btn btn-secondary" data-studs="there:${t.c}" aria-label="Bei ${len(t.c)} ist ein Ständer">Gefunden</button></div>`).join('')}</div>`;
html += `<div class="studs-card"><h3>Woran hängt was?</h3><ol class="studs-hold">${nails.map(q => { const fx = WandStuds.fixing(WandStuds.verdict(q, studs), st); return `<li><span class="studs-no">${q.no}</span><span><b>${fx.title}</b><small>${fx.text}</small></span></li>`; }).join('')}</ol></div>`;
return html;
};
const _snRead = el => { const v = WandUnits.getInputValue(el); return Number.isFinite(v) ? v : null; };
const _snAgain = sel => { const el = document.querySelector(sel); if (el) el.focus({ preventScroll: true }); };
WandStuds.typed = function (t, go) {
const v = _snRead(t), again = sel => { if (go) _snAgain(sel); }, none = v == null && (!!t.value.trim() || WandUnits.unread(t));      // letters are no figure, and not an emptied field either (a number field then says it is empty): no stud goes for them
if (t.matches('[data-stud-c]')) {
const i = Number(t.dataset.studC);
if (none || (v != null && !_snOn(v))) { WandHome.fieldError(t, `Zwischen 0 und ${_snLen(state.wall.width)} von links.`, _snBox(t)); return false; }
WandStuds.change(st => { const rows = [...st.found].sort((a, b) => a.c - b.c); if (v == null) rows.splice(i, 1); else rows[i] = { c: v, w: null }; st.found = rows; });
again(`[data-stud-c="${v == null ? i : Math.min(i + 1, 11)}"]`);
} else if (t.matches('[data-stud-edge]')) {
const [i, side] = t.dataset.studEdge.split(':'), key = _snKey(i), r = WandStuds.rows(WandStuds.of() || WandStuds.blank())[i], other = side === 'l' ? 'r' : 'l';
if (none || (v != null && !_snOn(v))) {
if (WandStuds._draft[key]) delete WandStuds._draft[key][side];           // what was typed there before it does not count any more
WandHome.fieldError(t, none ? WandUnits.unreadText() : `Zwischen 0 und ${_snLen(state.wall.width)} von links.`, '.studs-edges'); return false;
}
const d = WandStuds._draft[key] = { ...(WandStuds._draft[key] || {}), [side]: v }, twin = t.closest('.studs-edges').querySelector(`[data-stud-edge="${i}:${other}"]`), both = d.l != null && d.r != null;
let l = d.l, rr = d.r;
if (!both && v != null && r && r.w && twin && _snOn(_snRead(twin))) {      // one edge of a measured stud is corrected: the other one is known
const [a, b] = side === 'l' ? [v, r.c + r.w / 2] : [r.c - r.w / 2, v];
if (_snFits(a, b)) { l = a; rr = b; }                                   // else the whole stud is somewhere else: it waits for the other edge
}
if (l != null && rr != null) {
const a = Math.min(l, rr), b = Math.max(l, rr);
if (!_snFits(a, b)) { WandHome.fieldError(t, `${_snWide()} Miss beide Kanten desselben Ständers.`, '.studs-edges'); return false; }
delete WandStuds._draft[key];
WandStuds.change(st => { const rows = WandStuds.rows(st); rows[Number(i)] = { c: _snR((a + b) / 2), w: _snR(b - a) }; st.found = rows; });
again(!both && side === 'l' ? `[data-stud-edge="${i}:r"]` : `[data-stud-edge="${Math.min(Number(i) + 1, 11)}:l"]`);
}
} else if (t.matches('[data-stud-width]')) {
if (v == null || v < 1 || v > 20) { WandHome.fieldError(t, _snWide(), _snBox(t)); return false; }
WandStuds.change(st => { st.width = v; });
}
return true;
};
(function initStuds() {
if (!WandStuds.on()) return;
const num = _snRead, again = _snAgain;
document.addEventListener('click', e => {
const b = e.target.closest('[data-studs]');
if (!b) return;
e.preventDefault();
const [key, raw] = b.dataset.studs.split(':'), v = raw;
const sel = `[data-studs="${b.dataset.studs}"]`;
if (key === 'shift') { WandStuds.shift(Number(v)); return; }
if (key === 'ask') { WandStuds._asking = null; WandHome.update(); return; }
WandStuds.change(st => {
if (key === 'material') { st.material = v; st.guess = false; }
else if (key === 'knock') { st.material = v; st.guess = true; }
else if (key === 'by') { st.by = v; WandStuds._draft = {}; if (v === 'center') st.found = st.found.map(q => ({ c: q.c, w: null })); }
else if (key === 'spacing') st.spacing = Number(v);
else if (key === 'snap') st.snap = v === '1';
else if (key === 'kind') st.kind = v;
else if (key === 'drop') { const i = st.found.findIndex(q => q.c === Number(v)); if (i >= 0) st.found.splice(i, 1); delete WandStuds._draft[String(Number(v))]; }      // "Dein Raum": a found stud goes
else if (key === 'gone') { st.missing.push(Number(v)); WandStuds._asking = Number(v); }
else if (key === 'there') st.found.push({ c: Number(v), w: null });
});
if (key === 'gone') again('#studs-next'); else again(sel);
});
document.addEventListener('change', e => { if (!e.target.closest('#room-page')) WandStuds.typed(e.target, true); });      // in "Dein Raum" a figure counts when the press that left its field is over (room-page.js)
document.addEventListener('submit', e => {
if (e.target.id !== 'studs-ask') return;
e.preventDefault(); e.stopPropagation();       // not the wall's size form
const i = document.getElementById('studs-next'), v = num(i);
if (v == null || v < 0 || v > state.wall.width) { WandHome.fieldError(i, `Zwischen 0 und ${_snLen(state.wall.width)} von links.`, '.studs-field'); return; }
WandStuds._asking = null;
WandStuds.change(st => st.found.push({ c: v, w: null, alone: true }));
}, true);
})();
