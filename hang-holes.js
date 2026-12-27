window.WandHoles = window.WandHoles || {};
const _WH_OPEN = ['ask', 'wire', 'two', 'outside', 'again', 'copy'];      // WandNail.kind: something has to be measured first
const _whGround = s => ({ s, g: WandSafety.ground(s), sides: WandExport.sides({ room: WandExport.roomOf(s) }), studs: window.WandStuds && WandStuds.on() ? WandStuds.list(s) : [] });
function _whHole({ s, g, sides, studs }, x, y, owner, extra) {
const H = s.wall.height, stairs = s.wall.type === 'staircase', at = studs.length ? WandStuds.at(x, studs) : null;
return {
left: x, right: s.wall.width - x, floor: H - y,
top: stairs || WandShape.slope(s.wall) ? null : y,    // the plan's ceiling is the top of the full wall: under a slope that is not where the tape ends
stairs,                                               // "vom Boden" is then the lowest edge of the wall, not the step below
leftEdge: sides.leftEdge, rightEdge: sides.rightEdge,
findings: WandSafety.atHole(g, x, y, owner),          // each with its reason and the id of the outlet or area; [] is not "safe": see NOTHING_KNOWN
stud: at && { level: at.level, d: at.d, c: at.stud ? at.stud.c : null, found: !!(at.stud && at.stud.found) },
fixing: at && WandStuds.fixing(at, WandStuds.of(s)),
...extra,
};
}
WandHoles.of = function (f, s, hookCm = 0) {
const kind = WandNail.kind(f, s), out = { open: null, none: null, holes: [] };
if (['rail', 'standing', 'none'].includes(kind)) return { ...out, none: kind };
if (WandNail.later(f, s)) return { ...out, open: 'size' };
if (_WH_OPEN.includes(kind)) return { ...out, open: kind };
const ground = _whGround(s), points = WandNail.points(f, s).sort((a, b) => a.left - b.left || b.floor - a.floor);      // hole 1: the left one, the upper of two above each other
out.holes = points.map((p, i) => _whHole(ground, p.left, s.wall.height - p.floor - hookCm, f.id, { no: i + 1, count: points.length, drop: p.drop }));
return WandHoles._underSlope(out, f, s);
};
WandHoles.slope = function (item, s) {
const m = window.WandShape ? WandShape.misfit(item, s.wall) : null, ledge = !!(window.WandLedge && WandLedge.is(item));
return m ? { level: 'danger', reason: 'slope', zoneId: null, text: WandShape.misfitText(m, ledge ? 'Die Leiste' : 'Das Bild', ledge) } : null;
};
WandHoles._underSlope = function (out, item, s) {
const q = out.holes.length && WandHoles.slope(item, s);
if (q) for (const h of out.holes) h.findings.unshift(q);
return out;
};
WandHoles.ofLedge = function (z, s) {
const ground = _whGround(s), points = WandLedge.screws(z);
return WandHoles._underSlope({ open: points.length ? null : 'screws', none: null, holes: points.map((p, i) => _whHole(ground, p.x, p.y, z.id, { no: i + 1, count: points.length, drop: p.y - z.y })) }, z, s);
};
WandHoles.noWall = findings => findings.some(h => h.reason === 'slope');
WandHoles.blocked = hole => hole.findings.some(h => h.level === 'danger');
WandHoles.NOTHING_KNOWN = 'Keine bekannte Leitungszone. Mit dem Ortungsgerät prüfen.';      // never "safe"
WandHoles.NOT_CHECKED = 'Noch nicht geprüft.';
