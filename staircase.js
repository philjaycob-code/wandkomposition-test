function isStaircaseWall() {
return state.wall.type === 'staircase';
}
function createDefaultStaircaseConfig(wallWidth, wallHeight) {
const startXcm = 0;
const startYcm = wallHeight * 0.75;  // 75% down from top
const endXcm = wallWidth;
const endYcm = startYcm - wallWidth * 0.3;  // 30% slope ascending
return computeFullStaircaseState({
inputMode: 'points',
startXcm, startYcm, endXcm, endYcm,
safetyDistanceCm: 20,
showSafetyLine: true, showSafetyBand: true, snapToSafetyLine: true,
});
}
function computeFullStaircaseState(sc) {
const dx = (sc.endXcm || 0) - (sc.startXcm || 0);
const dy = (sc.endYcm || 0) - (sc.startYcm || 0);
sc.runCm = Math.abs(dx);
sc.riseCm = Math.abs(dy);
sc.diagonalLengthCm = Math.round(Math.sqrt(dx * dx + dy * dy) * 10) / 10;
sc.risePercent = sc.runCm > 0 ? Math.round(sc.riseCm / sc.runCm * 1000) / 10 : 0;
const leftY = sc.startXcm <= sc.endXcm ? sc.startYcm : sc.endYcm;
const rightY = sc.startXcm <= sc.endXcm ? sc.endYcm : sc.startYcm;
if (sc.runCm < 0.01) {
sc.direction = sc.direction || 'ascending';
} else {
sc.direction = rightY < leftY ? 'ascending' : 'descending';
}
if (sc.safetyDistanceCm === undefined) sc.safetyDistanceCm = 20;
if (sc.showSafetyLine === undefined) sc.showSafetyLine = true;
if (sc.showSafetyBand === undefined) sc.showSafetyBand = true;
if (sc.snapToSafetyLine === undefined) sc.snapToSafetyLine = true;
if (!sc.inputMode) sc.inputMode = 'points';
return sc;
}
function migrateOldStaircaseData(wall) {
const sc = wall.staircase;
if (!sc) return;
if (sc.startXcm !== undefined) return; // already migrated
const slope = (sc.slopePercent || 30) / 100;
const totalRise = wall.width * slope;
const midY = wall.height / 2;
const halfRise = totalRise / 2;
if (sc.direction === 'descending') {
sc.startXcm = 0;
sc.startYcm = midY - halfRise;
sc.endXcm = wall.width;
sc.endYcm = midY + halfRise;
} else {
sc.startXcm = 0;
sc.startYcm = midY + halfRise;
sc.endXcm = wall.width;
sc.endYcm = midY - halfRise;
}
if (sc.snapBottomCenterToSafetyLine !== undefined) {
sc.snapToSafetyLine = sc.snapBottomCenterToSafetyLine;
}
sc.inputMode = 'points';
computeFullStaircaseState(sc);
}
function recomputeStaircaseEndpoints(sc) {
if (sc.inputMode === 'points') {
computeFullStaircaseState(sc);
return;
}
const startX = sc.startXcm || 0;
const startY = sc.startYcm || (state.wall.height * 0.75);
sc.startXcm = startX;
sc.startYcm = startY;
let runCm, riseCm;
if (sc.inputMode === 'percent') {
runCm = sc.runCm || state.wall.width;
riseCm = runCm * (sc.risePercent || 30) / 100;
} else if (sc.inputMode === 'runRise') {
runCm = sc.runCm || state.wall.width;
riseCm = sc.riseCm || 0;
} else if (sc.inputMode === 'diagonal') {
const diag = sc.diagonalLengthCm || state.wall.width;
riseCm = sc.riseCm || 0;
if (diag <= riseCm) {
runCm = 1; // fallback to avoid NaN
} else {
runCm = Math.sqrt(diag * diag - riseCm * riseCm);
}
}
sc.endXcm = startX + runCm;
if (sc.direction === 'descending') {
sc.endYcm = startY + riseCm;
} else {
sc.endYcm = startY - riseCm;
}
computeFullStaircaseState(sc);
}
function getStaircaseYAtX(xCm, w = state.wall) {
const sc = w.staircase;
if (!sc || sc.startXcm === undefined) return w.height / 2;
if (sc.landing) return WandStairs.lineY(w, xCm);
const dx = sc.endXcm - sc.startXcm;
if (Math.abs(dx) < 0.001) return sc.startYcm;
const t = (xCm - sc.startXcm) / dx;
return sc.startYcm + t * (sc.endYcm - sc.startYcm);
}
function getStaircaseLineEndpoints() {
const sc = state.wall.staircase;
if (!sc || sc.startXcm === undefined) {
return { x1: 0, y1: state.wall.height / 2, x2: state.wall.width, y2: state.wall.height / 2 };
}
return { x1: sc.startXcm, y1: sc.startYcm, x2: sc.endXcm, y2: sc.endYcm };
}
function isXWithinStaircaseSegment(xCm) { return _stairHasX(xCm, state.wall); }      // one argument only: it is handed to filter()
function _stairHasX(xCm, w) {
const sc = w.staircase;
if (!sc || sc.startXcm === undefined) return false;
const minX = Math.min(sc.startXcm, sc.endXcm);
const maxX = Math.max(sc.startXcm, sc.endXcm);
return xCm >= minX - 0.01 && xCm <= maxX + 0.01;
}
function isFrameOverStaircaseSegment(f, w = state.wall) {
const sc = w.staircase;
if (!sc || sc.startXcm === undefined) return false;
const segMinX = Math.min(sc.startXcm, sc.endXcm);
const segMaxX = Math.max(sc.startXcm, sc.endXcm);
return f.x < segMaxX + 0.01 && (f.x + f.width) > segMinX - 0.01;
}
function snapFrameCenterToStaircase(f, proposedX) {
const centerX = proposedX + f.width / 2;
const lineY = getStaircaseYAtX(centerX);
return lineY - f.height / 2;
}
function alignFrameToStaircase(frameId) {
const f = getFrame(frameId);
if (!f || !isStaircaseWall()) return;
f.y = snapFrameCenterToStaircase(f, f.x);
f.y = Math.max(0, Math.min(state.wall.height - f.height, f.y));
}
function alignSelectedToStaircase() {
if (!isStaircaseWall()) return;
const frames = state.frames.filter(f => state.selectedFrameIds.has(f.id) && !f.locked);
if (frames.length === 0) return;
for (const f of frames) {
alignFrameToStaircase(f.id);
}
applyAndCommit(frames.map(f => f.id), true, true);       // a rule may hold them; others stay
saveToHistory();
refreshUI();
}
function getStaircaseSettings(w = state.wall) {
const sc = w.staircase;
if (!sc) return createDefaultStaircaseConfig(w.width, w.height);
if (window.WandStairs && window.WandHome && WandHome.on()) return { ...sc, safetyDistanceCm: WandStairs.clearance(sc) };
return sc;
}
function getYOnStaircaseSafetyLine(xCm) {
const sc = getStaircaseSettings();
return _stairRuleY(xCm) - (sc.safetyDistanceCm || 20);
}
const _stairRuleY = (xCm, w = state.wall) => (w.type === 'staircase' ? WandStairs.ruleY(w, xCm) : getStaircaseYAtX(xCm, w));
function _stairPlace(f, w = state.wall) {
const { startXcm: a, endXcm: b } = w.staircase;
return Math.max(Math.min(a, b), Math.min(Math.max(a, b), getCriticalStaircaseCorner(f, w).x));
}
function getFrameBottomCenter(f) {
return { x: f.x + f.width / 2, y: f.y + f.height };
}
function getFrameBottomCorners(f) {
return {
left:  { x: f.x, y: f.y + f.height },
right: { x: f.x + f.width, y: f.y + f.height },
};
}
function getCriticalStaircaseCorner(f, w = state.wall) {
const sc = getStaircaseSettings(w);
const corners = getFrameBottomCorners(f);
return sc.direction === 'ascending' ? corners.right : corners.left;
}
function getFrameStaircaseDistances(f, w = state.wall) {
if (w.type !== 'staircase') return null;
const sc = getStaircaseSettings(w);
const safetyDist = sc.safetyDistanceCm || 20;
if (!isFrameOverStaircaseSegment(f, w)) {
return {
bottomCenterDistanceCm: Infinity,
bottomLeftDistanceCm: Infinity,
bottomRightDistanceCm: Infinity,
minBottomCornerDistanceCm: Infinity,
criticalCornerDistanceCm: Infinity,
criticalCornerSide: sc.direction === 'ascending' ? 'right' : 'left',
requiredSafetyDistanceCm: safetyDist,
isSafe: true,
outsideSegment: true,
};
}
const bc = getFrameBottomCenter(f);
const corners = getFrameBottomCorners(f);
const critical = getCriticalStaircaseCorner(f, w);
const stairYAtCenter = _stairRuleY(bc.x, w);
const stairYAtLeft   = _stairRuleY(corners.left.x, w);
const stairYAtRight  = _stairRuleY(corners.right.x, w);
const stairYAtCritical = _stairRuleY(critical.x, w);
const bcInSegment = _stairHasX(bc.x, w);
const leftInSegment = _stairHasX(corners.left.x, w);
const rightInSegment = _stairHasX(corners.right.x, w);
const critInSegment = _stairHasX(critical.x, w);
const bottomCenterDistanceCm    = bcInSegment ? stairYAtCenter - bc.y : Infinity;
const bottomLeftDistanceCm      = leftInSegment ? stairYAtLeft - corners.left.y : Infinity;
const bottomRightDistanceCm     = rightInSegment ? stairYAtRight - corners.right.y : Infinity;
const highestDistanceCm         = _stairRuleY(_stairPlace(f, w), w) - critical.y;
const minBottomCornerDistanceCm = Math.min(bottomLeftDistanceCm, bottomRightDistanceCm, highestDistanceCm);
const criticalCornerDistanceCm  = critInSegment ? stairYAtCritical - critical.y : Infinity;
const allTestedDistances = [bottomCenterDistanceCm, bottomLeftDistanceCm, bottomRightDistanceCm, highestDistanceCm].filter(d => d !== Infinity);
const isSafe = allTestedDistances.length === 0 || allTestedDistances.every(d => d >= safetyDist);
return {
bottomCenterDistanceCm:    bcInSegment ? Math.round(bottomCenterDistanceCm * 10) / 10 : Infinity,
bottomLeftDistanceCm:      leftInSegment ? Math.round(bottomLeftDistanceCm * 10) / 10 : Infinity,
bottomRightDistanceCm:     rightInSegment ? Math.round(bottomRightDistanceCm * 10) / 10 : Infinity,
minBottomCornerDistanceCm: minBottomCornerDistanceCm === Infinity ? Infinity : Math.round(minBottomCornerDistanceCm * 10) / 10,
criticalCornerDistanceCm:  critInSegment ? Math.round(criticalCornerDistanceCm * 10) / 10 : Infinity,
criticalCornerSide:        sc.direction === 'ascending' ? 'right' : 'left',
requiredSafetyDistanceCm:  safetyDist,
isSafe,
outsideSegment: false,
};
}
function isFrameAboveStaircaseSafetyLine(f) {
const d = getFrameStaircaseDistances(f);
return d ? d.isSafe : true;
}
function getFrameStaircaseViolation(f, w = state.wall) {
const d = getFrameStaircaseDistances(f, w);
if (!d || d.isSafe) return null;
const severity = d.minBottomCornerDistanceCm < 0 ? 'error' : 'warning';
const msg = severity === 'error'
? _wzSay(`${_wzWho(f.name)} ragt in die Treppe. Nötig sind mindestens ${WandUnits.screenLength(d.requiredSafetyDistanceCm)} Abstand.`, `"${f.name}" ragt in die Treppenzone (${d.minBottomCornerDistanceCm.toFixed(1)} cm). Mindestabstand: ${d.requiredSafetyDistanceCm} cm.`)
: _wzSay(`${_wzWho(f.name)} liegt ${WandUnits.screenLength(d.minBottomCornerDistanceCm)} über der Treppe. Nötig sind mindestens ${WandUnits.screenLength(d.requiredSafetyDistanceCm)}.`, `"${f.name}" liegt zu nah an der Treppenlinie (${d.minBottomCornerDistanceCm.toFixed(1)} cm). Mindestabstand: ${d.requiredSafetyDistanceCm} cm.`);
return {
frameId: f.id,
frameName: f.name,
severity,
message: msg,
bottomCenterDistanceCm:    d.bottomCenterDistanceCm,
minBottomCornerDistanceCm: d.minBottomCornerDistanceCm,
requiredSafetyDistanceCm:  d.requiredSafetyDistanceCm,
};
}
function getSelectedFramesStaircaseStatus(frames) {
if (!isStaircaseWall()) return { violations: [], safeCount: 0, unsafeCount: 0 };
const violations = [];
let safeCount = 0, unsafeCount = 0;
for (const f of frames) {
const v = getFrameStaircaseViolation(f);
if (v) { violations.push(v); unsafeCount++; }
else safeCount++;
}
return { violations, safeCount, unsafeCount };
}
function getDeltaToMoveFrameToStaircaseSafetyLine(f) {
if (!isFrameOverStaircaseSegment(f)) return 0; // outside segment, no movement
const safetyY = getYOnStaircaseSafetyLine(_stairPlace(f));
return safetyY - f.y - f.height; // negative delta = move frame up
}
function moveFrameToStaircaseSafetyLine(f) {
const dy = getDeltaToMoveFrameToStaircaseSafetyLine(f);
f.y += dy;
f.y = Math.max(0, Math.min(state.wall.height - f.height, f.y));
}
function alignSelectedFramesToStaircaseSafetyLine() {
if (!isStaircaseWall()) return;
const frames = state.frames.filter(f => state.selectedFrameIds.has(f.id) && !f.locked);
if (frames.length === 0) { showRuleToast(_wzSay(state.selectedFrameIds.size ? 'Entsperr zuerst, was gesperrt ist.' : 'Wähl zuerst ein Bild.', 'Keine bewegbaren Bilder ausgewählt.')); return; }
let skipped = 0;
const ids = [];
for (const f of frames) {
if (!isFrameOverStaircaseSegment(f)) { skipped++; continue; }
moveFrameToStaircaseSafetyLine(f);
ids.push(f.id);
}
const moved = ids.length;
if (moved === 0) {
showRuleToast(_wzSay('Von der Auswahl lässt sich nichts rücken.', 'Auswahl liegt ausserhalb der Treppenlinie.'));
return;
}
const onto = _ontoNow();
applyAndCommit(ids, true, true);
saveToHistory();
refreshUI();
let msg = _wzSay(moved === 1 ? 'Ein Bild an der Treppe ausgerichtet.' : `${moved} Bilder an der Treppe ausgerichtet.`, `${moved === 1 ? 'Bild' : moved + ' Bilder'} an Sicherheitslinie ausgerichtet.`);
if (skipped > 0) msg += _wzSay(skipped === 1 ? ' Eines ist nicht über der Treppe.' : ` ${skipped} sind nicht über der Treppe.`, ` ${skipped} ausserhalb.`);
sayAfter([msg, onto()].filter(Boolean).join(' '));
}
function findNearestStaircaseSafetySnap(f, proposedX, proposedY) {
if (!isStaircaseWall()) return null;
const sc = getStaircaseSettings();
if (!sc.snapToSafetyLine && !sc.snapBottomCenterToSafetyLine) return null;
const cornerY = proposedY + f.height;
const at = { ...f, x: proposedX, y: proposedY };
if (!isFrameOverStaircaseSegment(at)) return null;
const safetyY = getYOnStaircaseSafetyLine(_stairPlace(at));
const s = state.view.pxPerCm * state.view.zoom;
const thresh = 12 / s;
if (Math.abs(cornerY - safetyY) <= thresh) {
return { snapped: true, newY: safetyY - f.height, safetyY: safetyY };
}
return null;
}
function enforceStaircaseLineLock(f) {
if (!f.staircaseLineLocked || !isStaircaseWall()) return;
const corner = getCriticalStaircaseCorner(f);
if (!isXWithinStaircaseSegment(corner.x)) return; // outside segment
const safetyY = getYOnStaircaseSafetyLine(corner.x);
f.y = safetyY - f.height;
f.y = Math.max(0, Math.min(state.wall.height - f.height, f.y));
}
function toggleFrameStaircaseLock(frameId) {
const f = getFrame(frameId);
if (!f) return;
if (!isStaircaseWall()) {
showRuleToast(_wzSay('An dieser Wand ist keine Treppe.', 'Nur bei Treppenwänden verfügbar.'));
return;
}
if (f.locked) {
showRuleToast(_wzSay('Das Bild ist gesperrt. Entsperr es.', 'Bild ist gesperrt.'));
return;
}
if (!f.staircaseLineLocked) { fixToStaircaseSafetyLine([f]); return; }
f.staircaseLineLocked = false;
showRuleToast(_wzSay('Abstand zur Treppe gelöst.', 'Fixierung gelöst.'));
saveToHistory();
refreshUI();
}
function fixToStaircaseSafetyLine(frames) {
const back = _noteFrames(), left = [], one = _wzSay('Das Bild hält den Abstand zur Treppe.', 'An Sicherheitslinie fixiert.');
let put = frames, said = null, text = '';
for (;;) {
for (const f of put) { f.staircaseLineLocked = true; moveFrameToStaircaseSafetyLine(f); }
const onto = _ontoNow();
applyAndCommit(put.map(f => f.id), true, true);
const off = put.filter(f => _offLine(f));
if (!off.length) { text = [put.length === 1 ? one : _wzSay(`${put.length} Bilder halten den Abstand zur Treppe.`, `${put.length} Bilder an Sicherheitslinie fixiert.`), onto()].filter(Boolean).join(' '); break; }
said = said || applyAndCommit.said;
back();
left.push(...off); put = put.filter(f => !off.includes(f));
if (!put.length) break;
}
if (put.length) { saveToHistory(); refreshUI(); }
if (left.length && put.length === 1) text = text.replace(one, `${_named([put[0].id])} ${_wzSay('hält den Abstand zur Treppe.', 'ist an der Sicherheitslinie fixiert.')}`);
if (!left.length) { sayAfter(text); return; }
sayHeld({ rules: said ? said.rules : [], text: [text, `${_named(left.map(f => f.id))} ${_wzSay(left.length === 1 ? 'kann den Abstand zur Treppe hier nicht halten.' : 'können den Abstand zur Treppe hier nicht halten.', left.length === 1 ? 'lässt sich hier nicht fixieren.' : 'lassen sich hier nicht fixieren.')}`, said && said.text].filter(Boolean).join(' ') });
}
function releaseAllStaircaseLineLocks() {
for (const f of state.frames) {
f.staircaseLineLocked = false;
}
}
function enforceAllStaircaseLineLocks() {
if (!isStaircaseWall()) return;
for (const f of state.frames) {
if (f.staircaseLineLocked && !f.locked) {                // a locked picture never moves
enforceStaircaseLineLock(f);
}
}
}
function _stairsLongest(parts) {
let best = null;
for (const part of parts) for (let i = 1; i < part.length; i++) { const a = toSvg(...part[i - 1]), b = toSvg(...part[i]), long = Math.hypot(b.x - a.x, b.y - a.y); if (!best || long > best.long) best = { a, b, long }; }
return best;
}
function _stairsLabel({ a, b, long }, size, look, wide) {
const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2 - 6, angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
const text = ['Unterkanten ab hier · Faustregel', 'Unterkanten ab hier', 'Faustregel'].find(t => t.length * wide + 12 <= long);
return text ? `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" ${look} transform="rotate(${angle}, ${x}, ${y})" class="staircase-safety-label">${text}</text>` : '';
}
function _renderHomeStairs(sc) {
const shape = WandStairs.visible(state.wall);
if (!shape) return '';
const at = p => { const q = toSvg(...p); return [q.x, q.y]; }, pts = list => list.map(p => at(p).join(',')).join(' '), way = (parts, cls, look) => (parts.length ? `<path class="${cls}" d="${WandStairs.path(parts, at)}" fill="none" ${look}/>` : '');
let html = `<g pointer-events="none" class="staircase-line-group"><polygon class="staircase-steps${WandStairs.figures().guessed.some(k => k !== 'handrailCm' && k !== 'steps') ? ' is-guess' : ''}" points="${pts(shape.steps)}" fill="#b4a185" stroke="#8f7c62" stroke-width="0.8"/>`;
if (shape.rail) html += way(shape.rail, 'staircase-handrail', 'stroke="#5f5446" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"');
const up = sc.safetyDistanceCm;
if (sc.showSafetyBand) html += `<clipPath id="stairs-clip"><polygon points="${pts(WandShape.outline(state.wall))}"/></clipPath>`;      // it ends under the ceiling
if (sc.showSafetyBand) for (const part of shape.line) html += `<polygon clip-path="url(#stairs-clip)" points="${pts([...part.map(([x, y]) => [x, y - up]), ...[...part].reverse()])}" fill="rgba(245,158,11,0.06)" stroke="none" class="staircase-safety-band"/>`;
html += way(shape.line, 'staircase-line', 'stroke="#6366f1" stroke-width="1.5" stroke-dasharray="8,4" opacity="0.45"');
if (sc.showSafetyLine && shape.clear.length) {
html += way(shape.clear, 'staircase-safety-line', 'stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="6,4" opacity="0.6"');
const best = _stairsLongest(shape.clear);
html += window.WandRoomPage && WandRoomPage.plan() ? _stairsLabel(best, 11, '', 6.4) : _stairsLabel(best, 9, 'fill="#d97706" opacity="0.7"', 5.2);      // "Dein Raum": larger
}
return html + '</g>';
}
function renderStaircaseLine() {
if (!isStaircaseWall()) return '';
const sc = getStaircaseSettings();
if (window.WandHome && WandHome.on()) return _renderHomeStairs(sc);
const ep = getStaircaseLineEndpoints();
const p1 = toSvg(ep.x1, ep.y1);
const p2 = toSvg(ep.x2, ep.y2);
const safetyDist = sc.safetyDistanceCm || 20;
let html = '<g pointer-events="none" class="staircase-line-group">';
if (sc.showSafetyBand) {
const sb1Top = toSvg(ep.x1, ep.y1 - safetyDist);
const sb1Bot = toSvg(ep.x1, ep.y1);
const sb2Top = toSvg(ep.x2, ep.y2 - safetyDist);
const sb2Bot = toSvg(ep.x2, ep.y2);
html += `<polygon points="${sb1Top.x},${sb1Top.y} ${sb2Top.x},${sb2Top.y} ${sb2Bot.x},${sb2Bot.y} ${sb1Bot.x},${sb1Bot.y}" fill="rgba(245,158,11,0.06)" stroke="none" class="staircase-safety-band"/>`;
}
const q = WandStairs.geo(state.wall), bends = q && q.landing ? [...new Set([0, q.at(q.landing.step), q.at(q.landing.step) + Math.min(q.g, q.landing.cm), q.at(q.landing.step + 1), q.length])].sort((a, b) => a - b).map(q.x) : null;
const bent = up => `<path d="${bends.map((x, i) => { const p = toSvg(x, getStaircaseYAtX(x) - up); return `${i ? 'L' : 'M'}${p.x} ${p.y}`; }).join('')}" fill="none"`;
html += bends ? `${bent(0)} stroke="#6366f1" stroke-width="1.5" stroke-dasharray="8,4" opacity="0.45" class="staircase-line"/>` : `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="#6366f1" stroke-width="1.5" stroke-dasharray="8,4" opacity="0.45" class="staircase-line"/>`;
if (sc.showSafetyLine) {
const sp1 = toSvg(ep.x1, ep.y1 - safetyDist);
const sp2 = toSvg(ep.x2, ep.y2 - safetyDist);
html += bends ? `${bent(safetyDist)} stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="6,4" opacity="0.6" class="staircase-safety-line"/>` : `<line x1="${sp1.x}" y1="${sp1.y}" x2="${sp2.x}" y2="${sp2.y}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="6,4" opacity="0.6" class="staircase-safety-line"/>`;
const smx = (sp1.x + sp2.x) / 2;
const smy = (sp1.y + sp2.y) / 2;
const sAngle = Math.atan2(sp2.y - sp1.y, sp2.x - sp1.x) * (180 / Math.PI);
html += `<text x="${smx}" y="${smy - 6}" text-anchor="middle" font-size="9" fill="#d97706" opacity="0.7" transform="rotate(${sAngle}, ${smx}, ${smy - 6})" class="staircase-safety-label">Sicherheitslinie · ${safetyDist} cm</text>`;
}
const dir = sc.direction || 'ascending';
const arrowSize = 8;
const endPt = dir === 'ascending' ? p2 : p1;
const fromPt = dir === 'ascending' ? p1 : p2;
const angle = Math.atan2(endPt.y - fromPt.y, endPt.x - fromPt.x);
const ax1 = endPt.x - arrowSize * Math.cos(angle - 0.4);
const ay1 = endPt.y - arrowSize * Math.sin(angle - 0.4);
const ax2 = endPt.x - arrowSize * Math.cos(angle + 0.4);
const ay2 = endPt.y - arrowSize * Math.sin(angle + 0.4);
html += `<polygon points="${endPt.x},${endPt.y} ${ax1},${ay1} ${ax2},${ay2}" fill="#6366f1" opacity="0.45" class="staircase-arrow"/>`;
const startPt = toSvg(sc.startXcm || ep.x1, sc.startYcm || ep.y1);
const endPtSvg = toSvg(sc.endXcm || ep.x2, sc.endYcm || ep.y2);
html += `<circle cx="${startPt.x}" cy="${startPt.y}" r="3" fill="#6366f1" opacity="0.5" class="staircase-end"/>`;
html += `<circle cx="${endPtSvg.x}" cy="${endPtSvg.y}" r="3" fill="#6366f1" opacity="0.5" class="staircase-end"/>`;
const slopePct = sc.risePercent || sc.slopePercent || 30;
const midX = (p1.x + p2.x) / 2;
const midY = (p1.y + p2.y) / 2;
const labelAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
html += `<text x="${midX}" y="${midY + 12}" text-anchor="middle" font-size="9" fill="#6366f1" opacity="0.5" transform="rotate(${labelAngle}, ${midX}, ${midY + 12})" class="staircase-label">${typeof slopePct === 'number' ? slopePct.toFixed(1) : slopePct}% Steigung</text>`;
html += '</g>';
return html;
}
window.isStaircaseWall                    = isStaircaseWall;
window.createDefaultStaircaseConfig       = createDefaultStaircaseConfig;
window.computeFullStaircaseState          = computeFullStaircaseState;
window.migrateOldStaircaseData            = migrateOldStaircaseData;
window.recomputeStaircaseEndpoints        = recomputeStaircaseEndpoints;
window.getStaircaseYAtX                   = getStaircaseYAtX;
window.getStaircaseLineEndpoints          = getStaircaseLineEndpoints;
window.isXWithinStaircaseSegment          = isXWithinStaircaseSegment;
window.isFrameOverStaircaseSegment        = isFrameOverStaircaseSegment;
window.snapFrameCenterToStaircase         = snapFrameCenterToStaircase;
window.alignFrameToStaircase              = alignFrameToStaircase;
window.alignSelectedToStaircase           = alignSelectedToStaircase;
window.getStaircaseSettings               = getStaircaseSettings;
window.getYOnStaircaseSafetyLine          = getYOnStaircaseSafetyLine;
window.getFrameBottomCenter               = getFrameBottomCenter;
window.getFrameBottomCorners              = getFrameBottomCorners;
window.getCriticalStaircaseCorner         = getCriticalStaircaseCorner;
window.getFrameStaircaseDistances         = getFrameStaircaseDistances;
window.isFrameAboveStaircaseSafetyLine    = isFrameAboveStaircaseSafetyLine;
window.getFrameStaircaseViolation         = getFrameStaircaseViolation;
window.getSelectedFramesStaircaseStatus   = getSelectedFramesStaircaseStatus;
window.getDeltaToMoveFrameToStaircaseSafetyLine = getDeltaToMoveFrameToStaircaseSafetyLine;
window.moveFrameToStaircaseSafetyLine     = moveFrameToStaircaseSafetyLine;
window.alignSelectedFramesToStaircaseSafetyLine = alignSelectedFramesToStaircaseSafetyLine;
window.findNearestStaircaseSafetySnap     = findNearestStaircaseSafetySnap;
window.enforceStaircaseLineLock           = enforceStaircaseLineLock;
window.toggleFrameStaircaseLock           = toggleFrameStaircaseLock;
window.releaseAllStaircaseLineLocks       = releaseAllStaircaseLineLocks;
window.enforceAllStaircaseLineLocks       = enforceAllStaircaseLineLocks;
window.renderStaircaseLine                = renderStaircaseLine;
