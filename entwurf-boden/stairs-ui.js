// ============================================================
// WANDKOMPOSITION — the stair as a piece in front of the wall (T1)
// ============================================================
// Owner, 21.12.2026: "Treppe als Möbelstück … überall, an Nebenwänden,
// links und rechts, an der Hauptwand … immer die einfachsten und die
// wichtigsten Informationen". Four inputs and the handrail:
//
//   which way it rises · where it begins (cm from the left) · its length on
//   the floor · its height, or the number of steps · a handrail on this wall
//
// The stair stays what the plan and its checks already know: the line of
// the step edges (state.wall.staircase, staircase.js), here always from the
// floor. A landing is noted (off by default). Riser and going are computed
// and checked against the usual range (a hint, not a rule). Any wall can
// have a stair, also one joined at a corner (room.js).
// ============================================================

window.WandStairs = window.WandStairs || {};

WandStairs.RISER = [14, 21];        // cm: outside, the sheet says "ungewöhnlich" (BFU 17–19, DIN 14–20)
WandStairs.GOING = [22, 37];        // cm: the same for the depth of a step
WandStairs.HANDRAIL_CM = 90;        // above the step edges (CH and DE 90, US 34–38 in)
// Pictures over a stair — rules of thumb, no norm (docs/research: Austin Gallery, Frame It Easy; to be checked, BUGS.md):
WandStairs.CENTRE_CM = 145;         // the middle of a picture above the line of the step edges, 145–155
WandStairs.ABOVE_RAIL_CM = 15;      // with a handrail on this wall: the lower edge at least this far above it
WandStairs.NO_RAIL_BOTTOM_CM = 95;  // without one: the lower edge at least this far above the steps. No source; our own value.

/** How far above the line of the step edges a picture's lower edge must stay (cm). */
WandStairs.clearance = sc => (sc && sc.handrail ? (sc.handrailCm || WandStairs.HANDRAIL_CM) + WandStairs.ABOVE_RAIL_CM : WandStairs.NO_RAIL_BOTTOM_CM);

/**
 * The stair of a wall as drawn (plan, printed plan), in wall cm, y down: the outline of the steps under the line of
 * the step edges, that line, the handrail (cut where it would leave the wall at the top) and the line the lower
 * edges keep. Null without a stair.
 */
WandStairs.shape = function (wall) {
  const sc = wall && wall.staircase;
  if (!wall || wall.type !== 'staircase' || !sc || !Number.isFinite(sc.startXcm)) return null;
  const ep = { x1: sc.startXcm, y1: sc.startYcm, x2: sc.endXcm, y2: sc.endYcm }, H = wall.height;
  const low = ep.y1 >= ep.y2 ? { x: ep.x1, y: ep.y1 } : { x: ep.x2, y: ep.y2 }, high = low.x === ep.x1 ? { x: ep.x2, y: ep.y2 } : { x: ep.x1, y: ep.y1 };
  const n = Math.max(2, sc.steps || Math.round((low.y - high.y) / 17.5)), sx = Math.sign(high.x - low.x) || 1, g = Math.abs(high.x - low.x) / n, r = (low.y - high.y) / n;
  const steps = [[low.x, H], [low.x, low.y - r]];
  for (let i = 1; i < n; i++) steps.push([low.x + sx * i * g, low.y - i * r], [low.x + sx * i * g, low.y - (i + 1) * r]);
  steps.push([high.x, high.y], [high.x, H]);
  const cut = (xa, ya, xb, yb) => ya >= 0 ? [xa, ya] : [xa + (xb - xa) * (0 - ya) / (yb - ya), 0];      // where a line leaves the wall at the top
  const along = d => { const y1 = ep.y1 - d, y2 = ep.y2 - d; if (y1 < 0 && y2 < 0) return null; return [...cut(ep.x1, y1, ep.x2, y2), ...cut(ep.x2, y2, ep.x1, y1)]; };
  return { steps, line: [ep.x1, ep.y1, ep.x2, ep.y2], rail: sc.handrail ? along(sc.handrailCm || WandStairs.HANDRAIL_CM) : null, clear: along(WandStairs.clearance(sc)) };
};

WandStairs.on = () => !!(window.state && state.wall && state.wall.type === 'staircase');

/** The four figures of the stair on the open wall (cm), and what follows from them. */
WandStairs.figures = function () {
  const sc = state.wall.staircase || {}, x1 = Math.min(sc.startXcm, sc.endXcm), x2 = Math.max(sc.startXcm, sc.endXcm);
  const rise = Math.abs((sc.endYcm || 0) - (sc.startYcm || 0)), length = Math.max(1, x2 - x1);
  const steps = sc.steps || Math.max(2, Math.round(rise / 17.5));
  return { right: (sc.direction || 'ascending') === 'ascending', left: x1, length, rise, steps, riser: rise / steps, going: length / steps,
    handrail: !!sc.handrail, handrailCm: sc.handrailCm || WandStairs.HANDRAIL_CM, landing: !!sc.landing };
};

/** What each figure can be in "Dein Raum" on the open wall now (cm; `steps`: a number). "Ab links" only moves them, so it ends where their end meets the wall; stairs that reach over it already go no further out. */
WandStairs.range = function (k) {
  const { left, length } = WandStairs.figures(), W = state.wall.width;
  return { left: [0, Math.max(0, W - length, left)], length: [20, Math.max(20, W - left)], rise: [20, state.wall.height - 20], steps: [2, 40], handrailCm: [60, 120] }[k];
};
/**
 * One figure or answer changes and nothing else does (`set` writes the stairs anew from all of them): old stairs whose line begins above the floor, or that
 * are longer than a wall made narrower, stay as they are, and a number of steps that is only assumed stays assumed. Only a new height stands on the floor, as its
 * field says, and counts the steps anew where they were counted; a new count keeps the height. One undo step.
 */
WandStairs.change = function (k, v) {
  const sc = state.wall.staircase, right = WandStairs.figures().right, first = sc.startXcm <= sc.endXcm, a = first ? 'start' : 'end', b = first ? 'end' : 'start', cm = n => Math.round(n * 1e4) / 1e4;      // a: the end on the left
  if (k === 'left') { const by = v - sc[`${a}Xcm`]; sc.startXcm = cm(sc.startXcm + by); sc.endXcm = cm(sc.endXcm + by); }
  else if (k === 'length') sc[`${b}Xcm`] = cm(sc[`${a}Xcm`] + v);
  else if (k === 'right') { if (v !== right) [sc.startYcm, sc.endYcm] = [sc.endYcm, sc.startYcm]; }
  else if (k === 'rise') {
    sc[`${right ? a : b}Ycm`] = state.wall.height; sc[`${right ? b : a}Ycm`] = cm(state.wall.height - v);
    if (sc.steps) sc.steps = Math.max(2, Math.min(40, Math.round(v / 17.5)));
  } else sc[k] = v;
  computeFullStaircaseState(sc);
  saveToHistory();
  refreshUI();
};

/** What "Dein Raum" (room-page.js) says about the stair, in whole sentences; the sheet of the full app says the same but for `rules` (rules of thumb, no norm). `odd`: '' when it is usual. */
WandStairs.says = function (f = WandStairs.figures()) {
  const L = WandUnits.screenLength, odd = [], range = ([a, b]) => (WandUnits.isImperial() ? `${L(a)} bis ${L(b)}` : `${a} bis ${b} cm`);
  if (f.riser < WandStairs.RISER[0] || f.riser > WandStairs.RISER[1]) odd.push(`Stufenhöhe ${L(f.riser)}`);
  if (f.going < WandStairs.GOING[0] || f.going > WandStairs.GOING[1]) odd.push(`Stufentiefe ${L(f.going)}`);
  return {
    step: `Stufe: ${L(f.riser)} hoch, ${L(f.going)} tief`,
    odd: odd.length ? `Ungewöhnlich: ${odd.join(', ')}. Üblich sind ${range(WandStairs.RISER)} hoch und ${range(WandStairs.GOING)} tief.` : '',
    rules: [f.handrail ? `Die Unterkante der Bilder liegt mindestens ${L(WandStairs.ABOVE_RAIL_CM)} über dem Handlauf.` : `Die Unterkante der Bilder liegt mindestens ${L(WandStairs.NO_RAIL_BOTTOM_CM)} über den Stufen, damit niemand sie streift.`,
      `Die Bildmitte liegt etwa ${L(WandStairs.CENTRE_CM)} über der Stufe darunter.`],
    tip: `Tipp: Rahmen nicht tiefer als ${WandUnits.isImperial() ? L(10) : '10 cm'}, an zwei Punkten befestigen, Acrylglas statt Glas.`,
  };
};

/** Set the stair from its figures: the line of the step edges from the floor; one undo step. */
WandStairs.set = function (p) {
  const W = state.wall.width, H = state.wall.height, sc = state.wall.staircase || (state.wall.staircase = {});
  const left = Math.max(0, Math.min(W - 20, p.left)), length = Math.max(20, Math.min(W - left, p.length)), rise = Math.max(20, Math.min(H - 20, p.rise));
  sc.inputMode = 'points';
  sc.startXcm = left; sc.endXcm = left + length;
  if (p.right) { sc.startYcm = H; sc.endYcm = H - rise; } else { sc.startYcm = H - rise; sc.endYcm = H; }
  sc.steps = Math.max(2, Math.min(40, Math.round(p.steps || rise / 17.5)));
  sc.handrail = !!p.handrail; sc.handrailCm = Math.max(60, Math.min(120, p.handrailCm || WandStairs.HANDRAIL_CM)); sc.landing = !!p.landing;
  computeFullStaircaseState(sc);
  state.wall.type = 'staircase';
  saveToHistory();
  refreshUI();
};

/** A new stair on the open wall: rising to the right over the right half, 10 steps of 17.5 cm. One undo step; a wall that has one keeps it. */
WandStairs.fresh = function () {
  if (!WandStairs.on()) {
    const W = state.wall.width, H = state.wall.height, length = Math.min(265, W * 0.6), rise = Math.min(175, H - 40);
    WandStairs.set({ right: true, left: Math.max(0, W - length - 20), length, rise, steps: Math.round(rise / 17.5), handrail: false, landing: false });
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
  // This sheet is the full app's: its two rules keep their words ("Dein Raum" has its own in `says`); figures and limits are the same.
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

/** Read the sheet and set the stair; a changed height re-counts the steps, a changed count keeps the height. */
WandStairs._read = function (changed) {
  const f = WandStairs.figures(), v = (id, now) => { const cm = WandUnits.getInputValueOr(document.getElementById(id), now); return Number.isFinite(cm) ? cm : now; };
  if (WandUnits.sayUnread(document.getElementById(changed))) { WandStairs._render(); document.getElementById(changed)?.focus(); return; }      // what counts stands there again
  const rise = v('stairs-rise', f.rise), steps = changed === 'stairs-rise' ? Math.round(rise / 17.5) : Math.round(Number(document.getElementById('stairs-steps').value) || f.steps);
  const rail = document.getElementById('stairs-handrail-cm');
  WandStairs.set({ right: f.right, left: v('stairs-left', f.left), length: v('stairs-length', f.length), rise, steps,
    landing: document.getElementById('stairs-landing').checked, handrail: document.getElementById('stairs-handrail').checked,
    handrailCm: rail ? v('stairs-handrail-cm', f.handrailCm) : f.handrailCm });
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
    if (dir) { const f = WandStairs.figures(); WandStairs.set({ ...f, right: dir.dataset.stairsDir === 'right' }); WandStairs._render(); return document.querySelector(`[data-stairs-dir="${dir.dataset.stairsDir}"]`).focus(); }
    if (e.target.closest('#btn-stairs-remove')) WandStairs.remove();
  });
  ov.addEventListener('change', e => { if (e.target.id && e.target.id.startsWith('stairs-')) WandStairs._read(e.target.id); });
})();
