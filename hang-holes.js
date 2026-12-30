window.WandHoles = window.WandHoles || {};
const _WH_OPEN = ['ask', 'wire', 'two', 'outside', 'again', 'copy'];      // WandNail.kind: something has to be measured first
const _whGround = (s, width) => ({ s, width, g: WandSafety.ground(s), sides: WandExport.sides({ room: WandExport.roomOf(s) }), studs: window.WandStuds && WandStuds.on() ? WandStuds.list(s) : [] });
function _whHole({ s, width, g, sides, studs }, x, y, owner, extra) {
const H = s.wall.height, stairs = s.wall.type === 'staircase', at = studs.length ? WandStuds.at(x, studs) : null;
return {
left: x, right: width - x, floor: H - y,
top: stairs || WandShape.slope(s.wall) ? null : y,    // the plan's ceiling is the top of the full wall: under a slope that is not where the tape ends
stairs,                                               // "vom Boden" is then the lowest edge of the wall, not the step below
leftEdge: sides.leftEdge, rightEdge: sides.rightEdge,
findings: WandSafety.atHole(g, x, y, owner),          // each with its reason and the id of the outlet or area; [] is not "safe": see NOTHING_KNOWN
stud: at && { level: at.level, d: at.d, c: at.stud ? at.stud.c : null, found: !!(at.stud && at.stud.found) },
fixing: at && WandStuds.fixing(at, WandStuds.of(s)),
...extra,
};
}
WandHoles.of = function (f, s, hookCm = 0, width) {
s = WandMounting.asMeasured(s); width ??= s.wall.width;
const kind = WandNail.kind(f, s), out = { open: null, none: null, holes: [] };
if (['rail', 'standing', 'none'].includes(kind)) return { ...out, none: kind };
if (WandNail.later(f, s)) return { ...out, open: 'size' };
if (_WH_OPEN.includes(kind)) return { ...out, open: kind };
const ground = _whGround(s, width), points = WandNail.points(f, s).sort((a, b) => a.left - b.left || b.floor - a.floor);      // hole 1: the left one, the upper of two above each other
out.holes = points.map((p, i) => _whHole(ground, p.left, s.wall.height - p.floor - hookCm, f.id, { no: i + 1, count: points.length, drop: p.drop }));
if (WandHardware.above(f)) for (const h of out.holes) for (const q of WandHardware.covers(f, h.left, s.wall.height - h.floor, s.frames)) h.findings.push({ level: 'warn', reason: 'behind', zoneId: null, text: 'Das Loch liegt hinter einem anderen Bild.' });
return WandHoles._onWall(out, f, s, width);
};
WandHoles.slope = function (item, s) {
s = WandMounting.asMeasured(s);
const m = window.WandShape ? WandShape.misfit(item, s.wall) : null, ledge = !!(window.WandLedge && WandLedge.is(item));
return m ? { level: 'danger', reason: 'slope', zoneId: null, text: WandShape.misfitText(m, ledge ? 'Die Bilderleiste' : 'Das Bild', ledge) } : null;
};
WandHoles.outside = function (item, s, width = WandMounting.asMeasured(s).wall.width) {
const [h] = WandChecks.outside([item], { ...s.wall, width }, ['slope']), who = window.WandLedge && WandLedge.is(item) ? 'Die Bilderleiste' : 'Das Bild';
return h ? { level: h.whole ? 'danger' : 'warn', reason: h.whole ? 'off-wall' : 'outside', zoneId: null, ...(h.measured ? { measured: h.measured, ...(h.also ? { also: true } : {}) } : {}), text: WandChecks.outsideText([{ ...h, measured: undefined }], WandUnits.screenLength, () => who) } : null;
};
WandHoles._onWall = function (out, item, s, width) {
const q = out.holes.length && WandHoles.slope(item, s), o = out.holes.length && WandHoles.outside(item, s, width);
const off = (h, w) => !WandShape.onWall(h.left, s.wall.height - h.floor, { width: w, height: s.wall.height }), plan = s.wall.plannedWidth;
const steps = out.holes.length && window.WandStairs && !(window.WandLedge && WandLedge.is(item)) && WandStairs.into(item, s.wall) > 0.05;
for (const h of out.holes) {
if (steps) h.findings.unshift({ level: 'warn', reason: 'stairs', zoneId: null, text: 'Das Bild ragt im Plan in die Treppe.' });
if (q) h.findings.unshift(q);
if (o) h.findings.unshift(o);
if (off(h, width)) h.findings.unshift({ level: 'danger', reason: 'off-wall', zoneId: null, ...(plan != null && plan !== width && !off(h, plan) ? { measured: width } : {}), text: 'Das Loch liegt ausserhalb der Wand.' });
}
return out;
};
WandHoles.ofLedge = function (z, s, width) {
s = WandMounting.asMeasured(s); width ??= s.wall.width;
const ground = _whGround(s, width), points = WandLedge.screws(z);
return WandHoles._onWall({ open: points.length ? null : 'screws', none: null, holes: points.map((p, i) => _whHole(ground, p.x, p.y, z.id, { no: i + 1, count: points.length, drop: p.y - z.y })) }, z, s, width);
};
WandHoles.noWall = findings => findings.some(h => h.reason === 'slope' || h.reason === 'off-wall');
WandHoles.blocked = hole => hole.findings.some(h => h.level === 'danger');
WandHoles.NOTHING_KNOWN = 'Keine bekannte Leitungszone. Prüf mit einem Ortungsgerät.';      // never "safe"
WandHoles.NOT_CHECKED = 'Noch nicht geprüft.';
