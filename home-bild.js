window.WandBild = window.WandBild || {};
(function () {
const card = document.getElementById('home-card');
if (!window.WandHome || !WandHome.on() || !card || !window.WandMenue) return;
const P = WandBild, B = WandBlatt, M = WandMenue, byId = id => document.getElementById(id), $ = (q, e = document) => e.querySelector(q), ic = (n, s = 20) => WandIcons.svg(n, s);
const frame = () => WandCard.frame(), tape = () => WandUnits.compact() && WandUnits.isImperial(), unit = () => (tape() ? '' : WandUnits.unitLabel());
P.on = () => true;
P.away = () => M.on();
const head = (text, end = '', sign = '') => `<h3>${sign && ic(sign)}<span>${text}</span>${end}</h3>`;
const chip = (attrs, on, text, sign = '') => `<button type="button" class="bi-chip" ${attrs}${on == null ? '' : ` aria-pressed="${!!on}"`}>${sign}<span>${text}</span></button>`;
const dot = c => `<i class="bi-dot" style="--c:${c}" aria-hidden="true"></i>`;
const own = '<i class="bi-dot is-own" aria-hidden="true"></i>';
const figure = (key, word, name, cm, { lo = 0, hi = Infinity, dead = false, sign = '', id = '' } = {}) => `<div class="bi-row" role="group" aria-label="${name}">${sign && ic(sign)}<span>${word}</span><div class="bi-step"><button type="button" data-bi-step="-1" data-bi="${key}" data-key="${key}-less" aria-label="${name}: weniger"${dead || cm <= lo + 0.001 ? ' disabled' : ''}>−</button><label><input ${WandUnits.figureAttrs(cm)}${id ? ` id="${id}"` : ''} data-bi-field="${key}" data-key="${key}-field" aria-label="${name}"${dead ? ' disabled' : ''}><small>${unit()}</small></label><button type="button" data-bi-step="1" data-bi="${key}" data-key="${key}-more" aria-label="${name}: mehr"${dead || cm >= hi - 0.001 ? ' disabled' : ''}>+</button></div></div>`;
const toggle = (attrs, word, on, sign, dead, about = '') => `<button type="button" class="bi-row" role="switch" ${attrs} aria-checked="${!!on}"${dead ? ' disabled' : ''}>${sign ? ic(sign) : ''}<span>${word}</span>${about && `<small>zu ${escHtml(about)}</small>`}<i class="hf-switch" aria-hidden="true"></i></button>`;
function write(box, html) {
if (box._html === html) return;
const at = document.activeElement, key = box.contains(at) && at.dataset.key;
box.innerHTML = box._html = html;
if (key) $(`[data-key="${CSS.escape(key)}"]`, box)?.focus({ preventScroll: true });
}
P.look = function (f) {
const l = WandCard.look(f), col = (WandCard.moulding(f) || '#26262a').toLowerCase(), paper = (f.matHex ? WandCard.mat(f) : WandCard.MAT_COLORS[0][0]).toLowerCase(), shut = WandCard._matShut(f), [bar, mat] = [WandCard.LIMITS.bar, WandCard.LIMITS.mat];
const mine = (list, c) => !list.some(([x]) => x === c);
return `${head('Farbe')}<div id="hc-colors" class="bi-wahl" style="--n:6" role="group" aria-label="Rahmenfarbe">${WandCard.COLORS.map(([c, n]) => chip(`data-key="c-${c}" data-color="${c}" aria-label="Rahmen ${n}"`, c === col, n, dot(c))).join('')}${chip('data-key="own-c" data-own="c" aria-label="Rahmen: Eigene Farbe"', mine(WandCard.COLORS, col), 'Eigene', mine(WandCard.COLORS, col) ? dot(col) : own)}</div>
      ${figure('bar', 'Breite der Leiste', 'Breite der Leiste', l.bar, { lo: bar[0], hi: bar[1], dead: f.locked })}
      ${head('Passepartout')}<div id="hc-mat-colors" class="bi-wahl is-mat" style="--n:6" role="group" aria-label="Farbe des Passepartouts">${chip(`data-key="mat-0" data-look="mat" data-value="0" aria-label="Ohne Passepartout"${f.locked ? ' disabled' : ''}`, !(l.mat > 0), 'Ohne', '<i class="bi-dot is-none" aria-hidden="true"></i>')}${WandCard.MAT_COLORS.map(([c, n]) => chip(`data-key="pc-${c}" data-mat-color="${c}" aria-label="Passepartout ${n}"${shut ? ' disabled' : ''}`, l.mat > 0 && c === paper, n, dot(c))).join('')}${chip(`data-key="own-pc" data-own="pc" aria-label="Passepartout: Eigene Farbe"${shut ? ' disabled' : ''}`, l.mat > 0 && mine(WandCard.MAT_COLORS, paper), 'Eigene', l.mat > 0 && mine(WandCard.MAT_COLORS, paper) ? dot(paper) : own)}</div>
      ${figure('mat', 'Breite des Passepartouts', 'Breite des Passepartouts', l.mat, { lo: mat[0], hi: mat[1], dead: f.locked })}`;
};
const pages = {}, WORDS = { 'hc-left': ['Von links'], 'hc-right': ['Von rechts'], 'hc-top': ['Bis zur Decke', 'Bis zur Schräge'], 'hc-bottom': ['Bis zum Boden'], 'hc-centre': ['Mitte ab Boden'] };
for (const [id, of] of [['aussehen', 'rahmen'], ['groesse', 'rahmen'], ['lage', 'lage'], ['foto', 'bild']]) {
const e = pages[id] = document.createElement('div');
e.className = 'bi'; e.dataset.bi = id; e.hidden = true;
e._pane = byId(`hc-pane-${of}`);
}
const lend = (e, box) => box.append(e);
const slot = (html, box) => { const t = document.createElement('template'); t.innerHTML = html; const e = t.content.firstElementChild; box.append(t.content); return e; };
const words = () => { for (const [id, [label, slope]] of Object.entries(WORDS)) { const d = WandCard.FIELDS[id]; d.label = label; if (slope) d.slope = slope; byId(id).closest('label').firstElementChild.textContent = label; } };
let seated = false, desk = null, mid = null;
P.seat = function () {
if (seated && desk === B.pc()) return;
desk = B.pc();
if (desk && seated) P.back.gone();
if (!seated) {
seated = true;
for (const e of Object.values(pages)) e._pane.append(e);
const { aussehen: a, groesse: g, lage: l, foto: o } = pages;
lend(byId('hc-look'), a);
a.insertAdjacentHTML('beforeend', head('Art')); lend(byId('hc-kind'), a);
const form = slot(`<div data-bi-framed>${head('Form')}<div class="bi-wahl" style="--n:2" role="group" aria-label="Form"></div></div>`, a);
for (const b of card.querySelectorAll('#hc-pane-rahmen .hc-tile[data-look="round"]')) lend(b, form.lastElementChild);
slot(`<div data-bi-framed data-bi-others>${head('Für alle Bilder')}<div class="bi-wahl is-fit" style="--n:3" role="group" aria-label="Für alle Bilder">${[['bar', 'Leiste', 'diese Leiste', 'hc-all'], ['mat', 'Passepartout', 'dieses Passepartout', 'hc-all-mat'], ['round', 'Form', 'diese Form', 'hc-all-round']].map(([k, w, t, id]) => chip(`id="${id}" data-all="${k}" aria-label="${w} für alle Bilder" aria-description="Alle Bilder bekommen ${t}"`, null, w)).join('')}</div></div>`, a);
lend(byId('hc-size'), g);
g.insertAdjacentHTML('beforeend', head('Übliche Grössen')); lend(byId('hc-formats'), g);
g.insertAdjacentHTML('beforeend', head('Mit Rahmen').replace('<h3', '<h3 data-bi-framed')); lend(card.querySelector('[data-sec="groesse"] .hc-figures'), g);
g.insertAdjacentHTML('beforeend', head('Hoch oder quer').replace('<h3', '<h3 class="is-seen"'));
slot(`<div class="bi-wahl" style="--n:2" role="group" aria-label="Hoch oder quer">${chip('data-bi-turn="up"', false, 'Hoch')}${chip('data-bi-turn="wide"', false, 'Quer')}</div>`, g);
lend(card.querySelector('.hc-look-sum'), g);
const sides = card.querySelector('[data-sec="abstand"] .hc-figures'), step = id => byId(id).closest('.hc-step');
lend(sides, l);
for (const id of ['hc-left', 'hc-bottom', 'hc-top', 'hc-right']) lend(step(id), sides);      // the order of the draft
lend(card.querySelector('[data-sec="mitte"] .hc-figures'), l);
mid = slot('<div class="bi-wahl is-rows" style="--n:2" role="group" aria-label="In die Mitte"></div>', l);
lend(byId('hc-eye'), mid); lend(byId('hc-middle'), mid);
slot('<div id="bi-hold"></div>', l);
lend(byId('hc-stand'), l); if (byId('hc-corner')) lend(byId('hc-corner'), l); lend(byId('hc-across'), l); lend(byId('hc-ties'), l);
const strip = slot(`<div id="bi-own">${head('Deine Bilder')}<div class="bi-strip"></div></div>`, o);
byId('hc-pool').querySelector('span').textContent = 'Alle';
lend(byId('hc-pool'), strip.querySelector('h3'));
o.insertAdjacentHTML('beforeend', head('Museum')); lend(byId('hc-museum'), o);
const acts = slot('<div class="bi-wahl is-acts" role="group" aria-label="Foto"></div>', o);
for (const id of ['hc-own', 'hc-crop', 'hc-out']) lend(byId(id), acts);
for (const [id, box] of [['size', g], ['place', l], ['back', byId('hc-pane-haengen')]]) box.append(desks[id]);
words();
}
for (const e of Object.values(desks)) e.hidden = !desk;
if (!desk) for (const e of Object.values(desks)) write(e, '');
for (const h of card.querySelectorAll('[data-bi-desk]')) h.hidden = !desk;
if (desk) desks.size.after(card.querySelector('.hc-look-sum')); else desks.size.before(card.querySelector('.hc-look-sum'));
byId('bi-hold')[desk ? 'after' : 'before'](mid);      // the order of the draft
byId('hc-own').querySelector('span').textContent = desk ? 'Neues Foto' : 'Eigenes Foto';
byId('hc-pane-haengen').classList.toggle('bi', desk);
byId('hc-look')._html = null;
WandCard.update();
};
P.show = function () {
if (!seated) return;
pages.groesse.hidden = !(pages.aussehen.hidden = WandCard.sub.rahmen === 'groesse');
pages.lage.hidden = pages.foto.hidden = false;
};
const desks = Object.fromEntries(['size', 'place', 'back'].map(k => [k, Object.assign(document.createElement('div'), { className: 'bi-desk' })]));
P.depth = f => figure('depth', 'Tiefe', 'Tiefe', WandKind.depth(f), { lo: 0.5, hi: WandBack.MAX_DEPTH, id: 'bi-depth' });
const go = (attrs, word, now = '') => `<button type="button" class="bi-row" ${attrs}><span>${word}</span>${now && `<small>${escHtml(now)}</small>`}</button>`;
function drawDesk(f) {
const a = document.activeElement;
if (!desk || (a && a.closest('.bi-desk') && a.matches('input') && a.value !== a.defaultValue)) return;      // a figure half typed stays
const others = state.frames.length > 1, tied = frameHasDistanceRule(f.id) ? getDistanceClusterForFrame(f.id) : [], group = getGroupForFrame(f.id), paper = WandKind.of(f) === 'poster';
write(desks.size, `${head('Rahmentyp')}<div class="bi-wahl is-type" style="--n:2" role="group" aria-label="Rahmentyp">${[...byId('fe-type').options].map(o => { const t = o.value && getFrameType(o.value), long = t ? o.textContent.trim() : 'Keiner'; return chip(`data-key="type-${escHtml(o.value)}" data-bi-type="${escHtml(o.value)}" aria-label="${escHtml(long)}" title="${escHtml(long)}"`, o.value === (f.frameTypeId || ''), escHtml(t ? t.name : long)); }).join('')}</div>`);
write(desks.place, (group ? go('data-key="group" data-bi-group', 'Ganze Gruppe', group.name) : '')
+ (tied.length < 2 ? '' : go('data-key="tied" data-bi-tied', 'Verbundene auswählen', String(tied.length)) + (tied.some(id => getGroupForFrame(id)) ? '' : go('data-key="tied-group" data-bi-tied-group', 'Als Gruppe speichern'))));
const nail = byId('fe-drill-info').innerHTML.trim();
write(desks.back, (paper ? '' : P.depth(f))
+ `<label class="bi-row"><span>Gewicht</span><b class="bi-field"><input type="text" inputmode="decimal" id="bi-weight" data-key="weight" autocomplete="off" placeholder="Offen" aria-label="Gewicht in Kilogramm" value="${f.weightKg != null ? String(f.weightKg).replace('.', ',') : ''}"><small>kg</small></b></label>`
+ (paper || !others ? '' : go('data-key="others" data-back="others"', 'Für andere Bilder') + go('data-key="others-deep" data-bi-deep', 'Tiefe für andere Bilder'))
+ (nail ? `<div class="bi-row is-nail"><div><span>Nagel an der Wand</span>${nail}</div></div>` : ''));
}
const rules = (f, is) => (state.constraints || []).filter(c => c.enabled !== false && is(c) && WandRules.referencesAny(c, new Set([f.id])));
const HOLD = { eye: c => c.type === 'CENTER_AT_FLOOR', top: c => c.type === 'MIN_DIST_EDGE' && c.edge === 'top' }, held = c => HOLD.eye(c) || HOLD.top(c), gap = c => /^GAP_[HV]$/.test(c.type);
const near = f => { const n = WandFocus.around({ id: f.id, box: f, zone: false }).filter(q => q.other && q.cm != null).sort((a, b) => a.cm - b.cm)[0], o = n && getFrame(n.other); return o && canCreateDistanceRule([f, o]).ok ? o : null; };
P.covers = (f, id) => seated && rules(f, c => held(c) || gap(c)).some(c => c.id === id);
P.draw = function (f) {
if (!seated) return;
const bare = WandKind.bare(f), many = state.frames.length > 1;
for (const e of card.querySelectorAll('.bi [data-bi-framed]')) e.hidden = bare || ('biOthers' in e.dataset && !many);
for (const b of pages.groesse.querySelectorAll('[data-bi-turn]')) { const up = b.dataset.biTurn === 'up'; b.setAttribute('aria-pressed', String(up ? f.height > f.width : f.width > f.height)); b.disabled = !!f.locked || f.width === f.height; }
const hold = rules(f, held)[0], now = !hold ? 'free' : HOLD.eye(hold) ? 'eye' : 'top', gaps = rules(f, gap), other = gaps.length ? null : near(f);
const frees = c => (c ? ` data-tie="rule" data-tie-id="${escHtml(c.id)}"` : '');      // where a rule is loosened: "Finden" leads there
write(byId('bi-hold'), `${gaps.length || other ? toggle(`data-key="gap" data-bi-gap${frees(gaps[0])}`, 'Abstand halten', gaps.length, '', false, other ? WandChecks.title(other) : '') : ''}
      ${head('Höhe halten')}<div class="bi-wahl is-fit" style="--n:3" role="group" aria-label="Höhe halten">${chip(`data-key="hold-free" data-bi-hold="free"${frees(hold)}`, now === 'free', 'Frei')}${chip('data-key="hold-eye" data-bi-hold="eye"', now === 'eye', 'Augenhöhe')}${chip('data-key="hold-top" data-bi-hold="top"', now === 'top', 'Decke')}</div>
      ${desk ? '' : toggle('data-key="lock" data-bi-lock', 'Sperren', f.locked, '')}`);      // on a computer it stands in the menu at the picture
byId('hc-stand').hidden = !WandLedge.list(state).length || !!WandLedge.under(f);
byId('hc-ties').hidden = !byId('hc-ties').childElementCount;
drawDesk(f);
const list = [...(state.imageAssets || [])].reverse().slice(0, desk ? 8 : 40);
byId('bi-own').hidden = !list.length;
write($('#bi-own .bi-strip'), list.map(a => `<button type="button" class="bi-pic" data-key="pic-${escHtml(a.id)}" data-bi-asset="${escHtml(a.id)}" aria-pressed="${a.id === f.imageAssetId}" aria-label="${escHtml(a.displayName || 'Bild')}">${a.thumbnailDataUrl ? `<img src="${escHtml(a.thumbnailDataUrl)}" alt="" draggable="false" loading="lazy">` : ic('photo', 26)}</button>`).join(''));
};
function setHold(f, kind) {
const before = rules(f, held);
if (kind === 'free') { releaseRules(before.map(c => c.id)); return; }
if (before.some(HOLD[kind])) return;
for (const c of before) c.enabled = false;
if (kind === 'eye') createCenterAtRule([f]); else createMinEdgeRule([f], 'top');
if (!rules(f, HOLD[kind]).length) for (const c of before) { const x = state.constraints.find(q => q.id === c.id); if (x) x.enabled = true; }      // it can not be: what held before holds on
WandCard.update();
}
const STEP = { bar: 0.5, mat: 0.5, depth: 0.5 };
function setFigure(f, key, cm) {
if (key === 'depth') return WandBack.setDepth(f, cm);
const [lo, hi] = WandCard.LIMITS[key], ok = WandCard.setLook(key, cm, false, f);
if (!ok && !(cm >= lo && cm <= hi)) showRuleToast(key === 'bar' ? 'Eine Leiste ist 0,5 bis 20 cm breit.' : 'Ein Passepartout ist 0 bis 30 cm breit.');
return ok;
}
function clicked(e) {
const f = frame(), q = s => e.target.closest(s), step = q('[data-bi-step]');
if (!f) return;
if (step) {
const k = step.dataset.bi, now = k === 'depth' ? WandKind.depth(f) : WandCard.look(f)[k], [lo, hi] = WandCard.LIMITS[k] || [0.5, WandBack.MAX_DEPTH], d = WandUnits.isImperial() ? 0.635 : STEP[k];
setFigure(f, k, Math.max(lo, Math.min(hi, Math.round((now + Number(step.dataset.biStep) * d) * 1000) / 1000)));
} else if (q('[data-bi-turn]')) { if (q('[data-bi-turn]').getAttribute('aria-pressed') !== 'true') byId('hc-turn').click(); }
else if (q('[data-bi-hold]')) setHold(f, q('[data-bi-hold]').dataset.biHold);
else if (q('[data-bi-gap]')) { const ids = rules(f, gap).map(c => c.id), o = ids.length ? null : near(f); if (ids.length) releaseRules(ids); else if (o) createGapRuleFromSelection([f, o]); WandCard.update(); }
else if (q('[data-bi-lock]')) toggleSelectedFramesLocked();
else if (q('[data-bi-rename]')) naming(true);
else if (q('[data-bi-types]')) { allTypes = f.id; P.general.draw(); $('#bi-type [aria-pressed="true"]', plain)?.focus({ preventScroll: true }); }
else if (q('[data-bi-deep]')) _wbOthers(f, true);
else if (q('[data-bi-type]')) { const s = byId('fe-type'), to = q('[data-bi-type]').dataset.biType; if (s.value !== to) { s.value = to; s.dispatchEvent(new Event('change', { bubbles: true })); } }
else if (q('[data-bi-asset]')) {
const id = q('[data-bi-asset]').dataset.biAsset;
if (id !== f.imageAssetId && WandImagePool.applyAssetToFrame(id, f.id)) { refreshUI(); WandImagePool.showUndoToast(`Das Bild ist jetzt in ${WandChecks.called(f)}.`, () => undo(), 6000); }
} else if (q('[data-bi-group]')) { B.close(); WandFull.groupPress(); }
else if (q('[data-bi-tied]')) selectEntireDistanceCluster();
else if (q('[data-bi-tied-group]')) saveDistanceClusterAsGroup();
}
function typed(e) {
const i = e.target, f = frame();
if (!f) return;
if (i.id === 'bi-weight') { if (!setFrameWeight(i.value)) i.value = i.defaultValue; return; }
const key = i.dataset.biField;
if (!key) return;
const back = () => { i.value = i.defaultValue; }, no = WandUnits.unread(i);
if (!no && (i.value.trim() === '' || i.value === i.defaultValue)) { back(); return; }
if (no) { showRuleToast(WandUnits.unreadText()); back(); return; }
setFigure(f, key, WandUnits.getInputValueOr(i, NaN));
if (i.isConnected) back();                                      // refused, or the same: the figure in force again
}
card.addEventListener('click', clicked); card.addEventListener('change', typed);
const side = e => {
const f = frame(), pane = e.target.closest('#hc-pane-haengen');
if (!desk || !f || !pane) return;
const to = e.target.closest('[data-bi="depth"], #bi-depth') && WandKind.of(f) !== 'poster' ? 'tiefe' : 'haken';
if (WandCard.sub.haengen !== to) { WandCard.sub.haengen = to; WandBack.sync(); }
};
card.addEventListener('focusin', side); card.addEventListener('pointerdown', side);
const plain = document.createElement('div');
plain.className = 'bi';
plain.innerHTML = `<button type="button" class="bi-row" data-bi-rename>${ic('edit')}<span>Umbenennen</span></button><div class="bi-row" hidden>${ic('edit')}<span>Name</span><b data-mn-name></b></div><div></div>`;
function naming(on) {
const [say, row] = plain.children, field = byId('hc-name'), had = row.contains(document.activeElement);
if (row.hidden === !on) return;
say.hidden = on; row.hidden = !on;
if (on) { field.focus(); field.select(); } else if (had) say.focus({ preventScroll: true });
}
plain.addEventListener('focusout', e => { if (e.target.id === 'hc-name' && document.hasFocus()) setTimeout(() => { if (document.activeElement !== byId('hc-name')) naming(false); }, 0); });
let allTypes = null;                                          // the picture whose list of types was opened whole
function types(f) {
const all = [...byId('fe-type').options].map(o => [o.value, o.value ? o.textContent.trim() : 'Keiner']), now = f.frameTypeId || '', few = all.length <= 6 || allTypes === f.id;
const list = few ? all : all.filter(([v], i) => i < 5 || v === now).slice(0, 5 + (all.findIndex(([v]) => v === now) > 4 ? 1 : 0)), n = all.length > 4 || all.some(([, t]) => t.length > 8) ? 2 : all.length;
return `${head('Rahmentyp', '', 'sheets')}<div id="bi-type" class="bi-wahl" style="--n:${n}" role="group" aria-label="Rahmentyp">${list.map(([v, t]) => chip(`data-key="type-${escHtml(v)}" data-bi-type="${escHtml(v)}" aria-label="${escHtml(t)}" title="${escHtml(t)}"`, v === now, escHtml((getFrameType(v) || {}).name || t))).join('')}${few ? '' : chip('data-key="types" data-bi-types', null, 'Alle Typen')}</div>`;
}
plain.addEventListener('click', clicked); plain.addEventListener('change', typed);
const SEL = { Umbenennen: '#mn-box [data-bi-rename]', Sperren: '#mn-box [data-bi-lock]', Rahmentyp: '#bi-type', Tiefe: '#bi-depth', Gewicht: '#bi-weight', 'Ganze Gruppe': '#mn-box [data-bi-group]', 'Verbundene auswählen': '#mn-box [data-bi-tied]', Nagel: '#mn-box .is-nail' };
P.general = {
sel: word => SEL[word] || '',
node() { plain.querySelector('[data-mn-name]').append(byId('hc-name')); naming(false); this.draw(); return plain; },
draw() {
const f = frame(), paper = f && WandKind.of(f) === 'poster', a = document.activeElement, tied = f && frameHasDistanceRule(f.id) ? getDistanceClusterForFrame(f.id) : [];
if (!f || (plain.contains(a) && a.id !== 'hc-name' && a.matches('input') && a.value !== a.defaultValue)) return;      // a figure half typed stays
write(plain.lastElementChild, toggle('data-key="lock" data-bi-lock', 'Sperren', f.locked, 'lock')
+ `${types(f)}${paper ? '' : figure('depth', 'Tiefe', 'Tiefe', WandKind.depth(f), { lo: 0.5, hi: WandBack.MAX_DEPTH, sign: 'leinwand', id: 'bi-depth' })}
          <label class="bi-row">${ic('weight')}<span>Gewicht</span><b class="bi-field"><input type="text" inputmode="decimal" id="bi-weight" data-key="weight" autocomplete="off" placeholder="Offen" aria-label="Gewicht in Kilogramm" value="${f.weightKg != null ? String(f.weightKg).replace('.', ',') : ''}"><small>kg</small></b></label>`
+ (getGroupForFrame(f.id) ? `<button type="button" class="bi-row" data-key="group" data-bi-group>${ic('group')}<span>Ganze Gruppe</span></button>` : '')
+ (tied.length < 2 ? '' : `<button type="button" class="bi-row" data-key="tied" data-bi-tied>${ic('fixed')}<span>Verbundene auswählen</span><small>${tied.length}</small></button>${tied.some(id => getGroupForFrame(id)) ? '' : `<button type="button" class="bi-row" data-key="tied-group" data-bi-tied-group>${ic('group')}<span>Als Gruppe speichern</span></button>`}`)
+ `<div class="bi-row is-nail">${ic('drill-card')}<div><span>Nagel an der Wand</span>${byId('fe-drill-info').innerHTML}</div></div>`);
},
};
const behind = document.createElement('div'), pane = byId('hc-pane-haengen');
behind.className = 'bi bi-back';
let home = null;
P.back = {
node() {
if (!home) home = [pane.parentNode, pane.nextSibling];
behind.append(pane);
WandCard.sub.haengen = 'haken'; WandCard.showTab('haengen');
WandBack.want = true;
return behind;
},
draw() { if (behind.isConnected && WandBack.want && !document.body.dataset.back) WandCard.update(); },
gone() {
if (!home) return;
home[0].insertBefore(pane, home[1]); home = null;
WandBack.want = false;
if (WandCard.tab === 'haengen') WandCard.showTab('rahmen');      // unless another page is what let it go
},
};
P.behind = () => M.tab() === 'bild Rückseite';
P.toBack = function () {
if (!P.behind()) { M.quiet(); M.more('bild', 'Rückseite'); }
WandBack.want = true; WandCard.update();
};
const ids = () => new Set(getSelectedFrames().map(f => f.id)), of = type => { const s = ids(); return (state.constraints || []).filter(c => c.enabled !== false && c.type.startsWith(type) && WandRules.referencesAny(c, s)); };
const RULE = { gap: ['GAP_', () => createGapRuleFromSelection(getSelectedFrames())], h: ['EQUAL_GAPS_H', () => createEqualGapsRules(getSelectedFrames(), 'h')], v: ['EQUAL_GAPS_V', () => createEqualGapsRules(getSelectedFrames(), 'v')], mirror: ['SYMMETRIC_H', () => createSymmetryRule(getSelectedFrames())] };
P.holds = k => of(RULE[k][0]).length > 0;
P.rule = k => { if (k === 'off') { releaseRules([...of(RULE.h[0]), ...of(RULE.v[0])].map(c => c.id)); B.sync(); return; } const l = of(RULE[k][0]); if (l.length) releaseRules(l.map(c => c.id)); else RULE[k][1](); B.sync(); };
const at = (page, i, text, name) => { const t = B.SUB[page][i]; return chip(`data-tile="${page}:${i}"${name ? ` aria-label="${name}"` : ''}${page.endsWith('verteilen') && getSelectedFrames().length < 3 ? ' disabled' : ''}`, null, text || t[0]); };
const line = (n, inner, name) => `<div class="bi-wahl" style="--n:${n}" role="group" aria-label="${name}">${inner}</div>`;
const PAGES = {
'mehrere/ausrichten': p => `${head('In der Höhe')}${line(3, at(p, 4) + at(p, 5, '', 'Mitte, in der Höhe') + at(p, 6), 'In der Höhe')}${head('Seitlich')}${line(3, at(p, 0) + at(p, 1, '', 'Mitte, seitlich') + at(p, 2), 'Seitlich')}<button type="button" class="bi-row" data-tile="${p}:3"><span>Auf Wandmitte</span></button>${!B.handy() && isStaircaseWall() ? `<button type="button" class="bi-row" data-tile="${p}:7"><span>Auf eine Treppe legen</span></button>` : ''}`,
'mehrere/verteilen': p => `${head('Gleiche Lücken')}${line(2, at(p, 0, 'Quer', 'Nebeneinander verteilen') + at(p, 1, 'Hoch', 'Übereinander verteilen'), 'Gleiche Lücken')}${getSelectedFrames().length < 3 ? '<p class="bi-note">Dafür braucht es drei Bilder.</p>' : ''}<button type="button" class="bi-row" data-bi-same><span>Gleich gross</span></button>`,
'mehrere/abstand': () => { const n = getSelectedFrames().length; return `${toggle('data-bi-rule="gap"', 'Abstand halten', P.holds('gap'), '', !P.holds('gap') && n !== 2)}${n !== 2 ? '<p class="bi-note">Den Abstand halten genau zwei Bilder.</p>' : ''}${head('Gleiche Abstände')}${line(3, chip('data-bi-rule="off"', !P.holds('h') && !P.holds('v'), 'Aus') + chip(`data-bi-rule="h" aria-label="Gleiche Abstände nebeneinander"${!P.holds('h') && n < 3 ? ' disabled' : ''}`, P.holds('h'), 'Quer') + chip(`data-bi-rule="v" aria-label="Gleiche Abstände übereinander"${!P.holds('v') && n < 3 ? ' disabled' : ''}`, P.holds('v'), 'Hoch'), 'Gleiche Abstände')}${n < 3 ? '<p class="bi-note">Dafür braucht es drei Bilder.</p>' : ''}${B.handy() ? '' : toggle('data-bi-rule="mirror"', 'Symmetrisch', P.holds('mirror'), '', !P.holds('mirror') && n > 3) + (B.SUB['mehrere/abstand'][4][3].when() ? '<button type="button" class="bi-row" data-tile="mehrere/abstand:4"><span>Regeln lösen</span></button>' : '')}`; },      // a phone has both in "Mehr"
'mehrere/gruppe': () => {
const g = getGroupMatchingSelection(), free = g ? state.frames.filter(f => !getGroupForFrame(f.id)) : [];
return toggle('id="bi-group" data-bi-group-on', 'Zusammen bewegen', !!g, '')
+ (!g ? '<p class="bi-note">Wer eines davon verschiebt, nimmt die anderen mit.</p>' : `<button type="button" class="bi-row" data-bi-group-name><span>Name der Gruppe</span><small>${escHtml(g.name)}</small></button>`)
+ (free.length ? `${head('Bild dazunehmen')}<div class="bi-wahl" style="--n:${Math.min(2, free.length)}">${free.map(f => chip(`data-bi-join="${escHtml(f.id)}"`, null, escHtml(WandChecks.title(f)))).join('')}</div>` : '');
},
};
P.many = key => (P.on() && PAGES[key] ? `<div class="bi" data-bi="${key}">${PAGES[key](key)}</div>` : '');
byId('blatt').addEventListener('click', e => {
const q = s => e.target.closest(s), g = getGroupMatchingSelection();
if (q('[data-bi-same]')) { WandSelect.sameSize(); B.sync(); }
else if (q('[data-bi-rule]')) P.rule(q('[data-bi-rule]').dataset.biRule);
else if (q('[data-bi-group-on]')) { if (g) ungroupSelected(); else createGroupFromSelection(); B.sync(); }
else if (q('[data-bi-group-name]') && g) askGroupName(g.id);
else if (q('[data-bi-join]') && g) { addFramesToGroup([q('[data-bi-join]').dataset.biJoin], g.id); selectGroup(g.id); B.go('mehrere/gruppe'); }
});
P.picking = false;
const strip = byId('image-strip');
const pick = on => { if (P.picking === on) return; P.picking = on; if (!on) WandImagePool.clearSelection(); WandImagePool.renderStrip(); };
document.addEventListener('click', e => { if (e.target.closest('[data-pool-pick]')) { pick(!P.picking); $('[data-pool-pick]')?.focus({ preventScroll: true }); } });
if (strip && window.IntersectionObserver) new IntersectionObserver(l => { if (!l[l.length - 1].isIntersecting) pick(false); }).observe(strip);
P.seat(); P.show(); B.sync();
})();
