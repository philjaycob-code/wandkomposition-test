window.WandMade = window.WandMade || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const M = WandMade, NAMES = ['plan', 'noprint', 'noprintpdf', 'printshop'];      // these say which plug to take (WandExport.DRILL_DISCLAIMER); a card and a table do not
M.walls = function () {
const drills = s => !!s && [...s.frames, ...WandLedge.list(s)].some(i => !WandExport.hangs(i, s)), rail = WandRail.isRail(state);
if (WandExport._allWalls()) return WandExport.holeWalls(state).walls.filter(w => drills(w.src)).map(w => ({ s: WandRoom.stateOf(state, w.wallId), letter: w.letter })).filter(w => WandStuds.due(w.s)).map(w => ({ wall: w.s.wall, letter: w.letter }));
return drills(rail ? WandExport.screwWall(state) : state) && WandStuds.due() ? [{ wall: state.wall, letter: '' }] : [];
};
M.gate = function (workflow, back = null) {
const walls = NAMES.includes(workflow) ? M.walls() : [];
if (!walls.length) return true;
return new Promise(done => { if (!M.open(walls, done, back)) done(false); });
};
M.open = function (walls, then, back = null) {
const page = document.createElement('section');
page.id = 'made-page'; page.className = 'or-page';
let at = 0, knock = false, on = false;
const name = () => (walls[at].letter ? `Woraus ist Wand ${walls[at].letter}?` : 'Woraus ist die Wand?');
const answers = (list, label) => `<div class="studs-seg or-picks" role="group" aria-label="${label}">${list.map(([k, t]) => `<button type="button" class="studs-opt" data-made="${k}">${t}</button>`).join('')}</div>`;
const draw = () => {
page.innerHTML = knock ? `${answers([['knock:drywall', 'Hohl'], ['knock:solid', 'Dumpf'], ['stay', 'Unklar']], 'Wie klingt die Wand?')}<p class="or-say">${WandStuds.KNOCK}</p>`
: `${answers(WandStuds.MATERIALS, escHtml(name()))}<p class="or-say">${escHtml(name())} Davon hängt ab, welcher Dübel hält. ${WandStuds.WHAT}</p>`;
};
const title = () => (knock ? 'Klopfprobe' : walls[at] && walls[at].letter ? `Material, Wand ${walls[at].letter}` : 'Material');      // short: it stands between the way back and "Fertig"
const gone = () => { page.remove(); then(on); };
const lay = () => { draw(); return WandBlatt.page('haengen', title(), page, { back, gone, shown: () => title() }); };
if (!lay()) return false;
page.addEventListener('click', e => {
const b = e.target.closest('[data-made]'), k = b && b.dataset.made;
if (!k) return;
if (k !== 'stay') WandStuds.made(k.replace('knock:', ''), k.startsWith('knock:'), walls[at].wall);
knock = k === 'unknown';
if (!knock) at++;
if (at < walls.length) { draw(); WandBlatt.sync(); document.getElementById('blatt-title')?.focus({ preventScroll: true }); return; }
on = true;
if (back) back(); else WandBlatt.rest();
});
return true;
};
})();
