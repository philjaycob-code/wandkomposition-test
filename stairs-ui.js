window.WandStairs = window.WandStairs || {};
WandStairs.RISER = [14, 21];        // cm: outside, the sheet says "ungewöhnlich" (BFU 17–19, DIN 14–20)
WandStairs.GOING = [22, 37];        // cm: the same for the depth of a step
WandStairs.HANDRAIL_CM = 90;        // above the step edges (CH and DE 90, US 34–38 in)
WandStairs.CENTRE_CM = 145;         // the middle of a picture above the line of the front edges, 145–155
WandStairs.ABOVE_RAIL_CM = 15;      // with a handrail on this wall: the lower edge at least this far above it
WandStairs.NO_RAIL_BOTTOM_CM = 95;  // without one: the lower edge at least this far above the steps. No source; our own value.
WandStairs.clearance = sc => (sc && sc.handrail ? (sc.handrailCm || WandStairs.HANDRAIL_CM) + WandStairs.ABOVE_RAIL_CM : WandStairs.NO_RAIL_BOTTOM_CM);
WandStairs.shape = wall => WandStairs.visible(wall);
WandStairs.on = () => !!(window.state && state.wall && state.wall.type === 'staircase');
WandStairs.figures = function () {
const sc = state.wall.staircase || {}, x1 = Math.min(sc.startXcm, sc.endXcm), x2 = Math.max(sc.startXcm, sc.endXcm);
const rise = Math.abs((sc.endYcm || 0) - (sc.startYcm || 0)), length = Math.max(1, x2 - x1), q = WandStairs.geo(state.wall);
const steps = sc.steps || WandStairs.guessSteps(rise), landing = !!sc.landing;
return { right: (sc.direction || 'ascending') === 'ascending', left: x1, out: Math.max(0, -x1), length, rise, steps, riser: rise / steps, going: q ? q.g : length / steps,
handrail: !!sc.handrail, handrailCm: sc.handrailCm || WandStairs.HANDRAIL_CM, landing, landingStep: landing ? sc.landingStep ?? null : null, landingCm: landing ? sc.landingLengthCm ?? null : null,
guessed: [...(sc.assumed || []).filter(k => (landing || !k.startsWith('landing')) && (sc.handrail || k !== 'handrailCm')), ...(sc.steps ? [] : ['steps'])] };
};
WandStairs.range = function (k) {
const f = WandStairs.figures(), L = WandStairs.LIMITS, { width: W, height: H } = state.wall, see = WandStairs.SEEN_CM, known = f.landing && f.landingCm != null && f.landingStep != null;
const [lo, hi] = { left: [see - f.length, W - see], out: [0, Math.max(0, f.length - see)], length: [Math.max(L.length[0], see - f.left, known ? f.landingCm + (f.steps - 1) * 5 : 0), Math.max(L.length[1], W)], rise: [L.rise[0], Math.max(L.rise[1], H)],
steps: [known ? Math.max(L.steps[0], f.landingStep + 1) : L.steps[0], L.steps[1]], handrailCm: L.handrailCm,
landingStep: [1, f.steps - 1], landingCm: [L.landingCm[0], Math.max(L.landingCm[0], Math.min(L.landingCm[1], f.length - (f.steps - 1) * 5))] }[k], now = f[k];
return Number.isFinite(now) ? [Math.min(lo, now), Math.max(hi, now)] : [lo, hi];
};
WandStairs.change = function (k, v) {
if (k === 'out') { k = 'left'; v = -v; }
const sc = state.wall.staircase, f = WandStairs.figures(), first = sc.startXcm <= sc.endXcm, a = first ? 'start' : 'end', b = first ? 'end' : 'start', cm = n => Math.round(n * 1e4) / 1e4;      // a: the end on the left
if (k === 'left') { const by = v - sc[`${a}Xcm`]; sc.startXcm = cm(sc.startXcm + by); sc.endXcm = cm(sc.endXcm + by); }
else if (k === 'length') sc[`${b}Xcm`] = cm(sc[`${a}Xcm`] + v);
else if (k === 'right') { if (v !== f.right) [sc.startYcm, sc.endYcm] = [sc.endYcm, sc.startYcm]; }
else if (k === 'rise') sc[`${f.right ? b : a}Ycm`] = cm(sc[`${f.right ? a : b}Ycm`] - v);
else if (k === 'landingStep') sc.landingStep = v;
else if (k === 'landingCm') sc.landingLengthCm = v;
else sc[k] = v;
sc.assumed = (sc.assumed || []).filter(q => q !== k);
if (k === 'landing' && v) WandStairs._landing(sc);
computeFullStaircaseState(sc);
saveToHistory();
refreshUI();
};
WandStairs._landing = function (sc) {
const f = WandStairs.figures(), set = (k, name, v) => { if (sc[k] == null) { sc[k] = v; sc.assumed = [...new Set([...(sc.assumed || []), name])]; } };
set('landingStep', 'landingStep', Math.min(f.steps - 1, Math.max(1, Math.round(f.steps / 2))));
set('landingLengthCm', 'landingCm', Math.max(WandStairs.LIMITS.landingCm[0], Math.min(WandStairs.LANDING_CM, Math.round(f.length - (f.steps - 1) * 5))));
};
WandStairs.beside = function (yes) {
if (yes === WandStairs.figures().left < 0) return;
const sc = state.wall.staircase, to = yes ? -Math.min(50, WandStairs.range('out')[1]) : 0, by = to - WandStairs.figures().left;
sc.startXcm += by; sc.endXcm += by;
sc.assumed = [...new Set([...(sc.assumed || []), 'left'])];
computeFullStaircaseState(sc);
saveToHistory();
refreshUI();
};
WandStairs.confirm = function (keys = null) {
const sc = state.wall.staircase, f = WandStairs.figures(), these = f.guessed.filter(k => !keys || keys.includes(k));
if (!these.length) return;
if (these.includes('steps')) sc.steps = f.steps;
sc.assumed = (sc.assumed || []).filter(k => !these.includes(k));
saveToHistory();
refreshUI();
};
WandStairs.refuse = function (k, v, near = 0) {
const [lo, hi] = WandStairs.range(k), L = WandStairs.LIMITS, count = k === 'steps' || k === 'landingStep', say = q => (count ? `${q}` : WandUnits.screenLength(q));
if (v >= lo - near && v <= hi + near) return '';
if ((k === 'length' || k === 'rise') && v > L[k][1]) return `${k === 'length' ? 'So lang' : 'So hoch'} ist keine Treppe. ${_wzSay('Miss nochmals.', 'Bitte nochmals prüfen.')}`;
return `Möglich ist hier ${say(lo)} bis ${say(hi)}.`;
};
WandStairs.says = function (f = WandStairs.figures()) {
const L = WandUnits.screenLength, odd = [], range = ([a, b]) => (WandUnits.isImperial() ? `${L(a)} bis ${L(b)}` : `${a} bis ${b} cm`);
if (f.riser < WandStairs.RISER[0] || f.riser > WandStairs.RISER[1]) odd.push(`Stufenhöhe ${L(f.riser)}`);
if (f.going < WandStairs.GOING[0] || f.going > WandStairs.GOING[1]) odd.push(`Stufentiefe ${L(f.going)}`);
return {
step: `Stufe: ${L(f.riser)} hoch, ${L(f.going)} tief`,
odd: odd.length ? `Ungewöhnlich: ${odd.join(', ')}. ${_wzSay(`Üblich: ${range(WandStairs.RISER)} hoch, ${range(WandStairs.GOING)} tief.`, `Üblich sind ${range(WandStairs.RISER)} hoch und ${range(WandStairs.GOING)} tief.`)}` : '',
rules: [f.handrail ? `Die Unterkante der Bilder liegt mindestens ${L(WandStairs.ABOVE_RAIL_CM)} über dem Handlauf.` : `Die Unterkante der Bilder liegt mindestens ${L(WandStairs.NO_RAIL_BOTTOM_CM)} über den Stufen, damit niemand sie streift.`,
`Die Bildmitte liegt etwa ${L(WandStairs.CENTRE_CM)} über der Stufe darunter.`],
tip: _wzSay(`Tipp: Rahmen höchstens ${WandUnits.isImperial() ? L(10) : '10 cm'} tief, Acrylglas statt Glas, jedes Bild an zwei Löchern.`, `Tipp: Rahmen nicht tiefer als ${WandUnits.isImperial() ? L(10) : '10 cm'}, an zwei Punkten befestigen, Acrylglas statt Glas.`),
guess: WandStairs.guessText(f), seen: WandStairs.seenText(), advice: WandStairs.advice(f),
};
};
WandStairs.guessText = function (f = WandStairs.figures()) {
const again = _wzSay('Miss nach.', 'Bitte nachmessen.'), g = f.guessed, names = { left: 'Anfang', length: 'Länge', rise: 'Höhe', steps: 'Zahl der Stufen', landingStep: 'Lage des Podests', landingCm: 'Länge des Podests', handrailCm: 'Höhe des Handlaufs' };
return !g.length ? '' : g.length === 1 && g[0] === 'steps' ? 'Die Zahl der Stufen ist angenommen.' : ['length', 'rise', 'steps'].every(k => g.includes(k)) ? `Die Masse der Treppe sind angenommen. ${again}` : `Angenommen: ${g.map(k => names[k]).join(', ')}. ${again}`;
};
WandStairs.seenText = function (wall = state.wall) {
const { left, right, top } = WandStairs.beyond(wall), L = WandUnits.screenLength, out = [];
if (!WandStairs.shape(wall)) return 'Von der Treppe liegt nichts vor dieser Wand.';
if (left || right) out.push(left && right ? `Die Treppe geht links ${L(left)} und rechts ${L(right)} neben der Wand weiter.` : `Die Treppe geht ${left ? 'links' : 'rechts'} ${L(left || right)} neben der Wand weiter.`);
if (top) out.push('Du siehst sie bis zur Decke.');
if (out.length) out.push('Deine Masse bleiben.');
return out.join(' ');
};
WandStairs.advice = function (f = WandStairs.figures()) {
const known = f.landing && f.landingCm != null && f.landingStep != null;
if (f.landing && !WandStairs.geo(state.wall).landing) return known ? 'Das Podest hat so keinen Platz. Prüf Länge, Stufen und Podest.' : 'Das Podest hat noch keine Masse und ist darum nicht zu sehen.';
if (f.going < WandStairs.GOING[0]) return known ? 'Stufen sehr kurz. Die Länge zählt mit Podest, auch der Teil neben der Wand.' : 'Stufen sehr kurz. Miss die ganze Länge, auch den Teil neben der Wand.';
if (f.going > 33) return 'Stufen sehr tief. Miss die Länge waagrecht, nicht der Schräge nach.';
if (Math.abs(f.rise - state.wall.height) < 0.5) return 'Ist das die Raumhöhe? Die Treppe reicht bis zum oberen Boden.';
return f.riser < WandStairs.RISER[0] || f.riser > WandStairs.RISER[1] ? 'Stufenhöhe ungewöhnlich. Stimmen Höhe und Anzahl Stufen?' : '';
};
WandStairs.set = function (p) {
const H = state.wall.height, sc = state.wall.staircase || (state.wall.staircase = {}), hand = WandStairs.LIMITS.handrailCm;
sc.inputMode = 'points';
sc.startXcm = p.left; sc.endXcm = p.left + p.length;
if (p.right) { sc.startYcm = H; sc.endYcm = H - p.rise; } else { sc.startYcm = H - p.rise; sc.endYcm = H; }
sc.steps = p.steps ? Math.max(2, Math.min(40, Math.round(p.steps))) : null;
sc.handrail = !!p.handrail; sc.handrailCm = Math.max(hand[0], Math.min(hand[1], p.handrailCm || WandStairs.HANDRAIL_CM)); sc.landing = !!p.landing;
sc.landingStep = p.landingStep ?? null; sc.landingLengthCm = p.landingCm ?? null; sc.assumed = [...(p.assumed || [])];
if (sc.landing) WandStairs._landing(sc);
computeFullStaircaseState(sc);
state.wall.type = 'staircase';
saveToHistory();
refreshUI();
};
WandStairs.fresh = function () {
if (!WandStairs.on()) {
const W = state.wall.width, H = state.wall.height, length = Math.max(20, Math.min(265, W * 0.6)), rise = Math.max(20, Math.min(175, H - 40));
WandStairs.set({ right: true, left: Math.max(0, W - length - 20), length, rise, handrail: false, landing: false, assumed: ['left', 'length', 'rise', 'handrailCm'] });
}
};
WandStairs.add = function () {
WandStairs.fresh();
WandStairs.open();
};
WandStairs.remove = function () {
setWallType('flat');
WandStairs.close();
refreshUI();
};
WandStairs._render = function () {
const f = WandStairs.figures(), u = WandUnits.fieldUnit(), says = WandStairs.says(f);
const field = (id, label, cm) => `<label class="stairs-field"><span>${label}</span><span class="stairs-value"><input ${WandUnits.figureAttrs(cm)} id="${id}"><span>${u}</span></span></label>`;
const L = WandUnits.screenLength, rules = `${f.handrail ? `Unterkante mindestens ${L(WandStairs.ABOVE_RAIL_CM)} über dem Handlauf.` : `Unterkante mindestens ${L(WandStairs.NO_RAIL_BOTTOM_CM)} über den Stufen, damit niemand mit Kopf oder Schulter streift.`} Die Bildmitte etwa ${L(WandStairs.CENTRE_CM)} über der Stufe darunter.`;
document.getElementById('stairs-body').innerHTML = `
    <p class="stairs-q" id="stairs-dir-label">Wohin steigt sie?</p>
    <div class="stairs-seg" role="group" aria-labelledby="stairs-dir-label">${[['right', 'Nach rechts'], ['left', 'Nach links']].map(([v, t]) => `<button type="button" data-stairs-dir="${v}" aria-pressed="${(v === 'right') === f.right}">${t}</button>`).join('')}</div>
    <div class="stairs-grid">${field('stairs-left', 'Beginnt ab links', f.left)}${field('stairs-length', 'Länge am Boden', f.length)}
      ${field('stairs-rise', 'Höhe', f.rise)}<label class="stairs-field"><span>oder Stufen zählen</span><span class="stairs-value"><input type="number" step="1" inputmode="numeric" id="stairs-steps" value="${f.steps}"><span>Stufen</span></span></label></div>
    <p class="stairs-calc" id="stairs-calc">${says.step}<small>gerechnet aus deinen Angaben</small></p>
    ${says.odd ? `<p class="stairs-odd" role="status">${says.odd} Stimmen die Masse?</p>` : ''}
    <div class="stairs-toggles">
      <label class="stairs-toggle"><input type="checkbox" id="stairs-landing"${f.landing ? ' checked' : ''}> Podest</label>
      <label class="stairs-toggle"><input type="checkbox" id="stairs-handrail"${f.handrail ? ' checked' : ''}> Handlauf an dieser Wand</label>
    </div>
    ${f.handrail ? `<div class="stairs-grid">${field('stairs-handrail-cm', 'Handlauf über den Stufen', f.handrailCm)}</div>` : ''}
    <div class="stairs-rules"><p><b>Bilder darüber</b> <span>Faustregel, keine Norm</span></p>
      <p>${rules}</p>
      <p class="stairs-tips">${says.tip}</p></div>
    <button type="button" class="home-link stairs-remove" id="btn-stairs-remove">Treppe entfernen</button>`;
};
WandStairs._read = function (changed) {
const el = document.getElementById(changed), k = { 'stairs-left': 'left', 'stairs-length': 'length', 'stairs-rise': 'rise', 'stairs-steps': 'steps', 'stairs-landing': 'landing', 'stairs-handrail': 'handrail', 'stairs-handrail-cm': 'handrailCm' }[changed];
if (!WandUnits.sayUnread(el) && k) {                                       // what counts stands there again
const v = el.type === 'checkbox' ? el.checked : k === 'steps' ? Math.round(Number(el.value)) : WandUnits.getInputValueOr(el, WandStairs.figures()[k]), no = typeof v === 'boolean' ? '' : WandStairs.refuse(k, v, 0.01);
if (no) showRuleToast(no); else if (v !== WandStairs.figures()[k]) WandStairs.change(k, v);
}
WandStairs._render();
document.getElementById(changed)?.focus();
};
WandStairs.open = function () {
if (window.WandRoomPage && WandRoomPage.on) { WandRoomPage.chooseStairs(); return; }   // in there they stand in its own sheet, so nothing lies over it
WandStairs._render();
document.getElementById('stairs-overlay').style.display = 'flex';
document.querySelector('#stairs-body [aria-pressed="true"]')?.focus();
};
WandStairs.close = function () { const ov = document.getElementById('stairs-overlay'); if (ov) ov.style.display = 'none'; };
(function initStairs() {
const ov = document.createElement('div');
ov.id = 'stairs-overlay'; ov.className = 'print-overlay'; ov.style.display = 'none';
ov.innerHTML = `<div class="print-content stairs-dialog" role="dialog" aria-labelledby="stairs-title"><div class="print-header"><h1 id="stairs-title">Treppe</h1><button type="button" id="btn-stairs-close" class="btn btn-secondary btn-close" aria-label="Fertig" title="Fertig">${WandIcons.svg('close', 18)}</button></div><div id="stairs-body"></div></div>`;
document.body.append(ov);
document.getElementById('btn-stairs-close').addEventListener('click', WandStairs.close);
ov.addEventListener('click', e => {
if (e.target === ov) return WandStairs.close();
const dir = e.target.closest('[data-stairs-dir]');
if (dir) { WandStairs.change('right', dir.dataset.stairsDir === 'right'); WandStairs._render(); return document.querySelector(`[data-stairs-dir="${dir.dataset.stairsDir}"]`).focus(); }
if (e.target.closest('#btn-stairs-remove')) WandStairs.remove();
});
ov.addEventListener('change', e => { if (e.target.id && e.target.id.startsWith('stairs-')) WandStairs._read(e.target.id); });
})();
