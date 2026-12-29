// ============================================================
// WANDKOMPOSITION — choosing several pictures on a phone (F2)
// ============================================================
// Wireframe 7: "Auswählen" as in Photos, from the menu or with a finger that
// rests on a picture (touch.js; owner 28.12.: "Mehrere wählen"). A tap ticks a picture, a finger
// drawn over the wall ticks what the rectangle touches. Below, the bar says
// how many are chosen and offers Ausrichten, Verteilen, Gleich gross, Gruppe,
// Abstand, Kopie, Sperren, Löschen; "Alle" ticks all, "Fertig" ends it. Everything is one undo step
// and works on the same selection as the computer (state.selectedFrameIds).
// Zuhause and Gratis only; the touch code (touch.js) asks WandSelect.on.
// ============================================================

window.WandSelect = window.WandSelect || {};
WandSelect.on = false;
WandSelect._order = [];                  // in the order they were ticked: "Gleich gross" takes the first one's size

WandSelect.ids = () => [...(state.selectedFrameIds || [])].filter(id => getFrame(id));

function _wsSet(ids) {
  state.selectedFrameIds = new Set(ids);
  WandSelect._order = WandSelect._order.filter(id => ids.includes(id)).concat(ids.filter(id => !WandSelect._order.includes(id)));
  state.selectedGroupId = null;
  refreshUI();
  WandSelect._bar();
}

WandSelect.start = function () {
  WandSelect._view = document.body.dataset.homeView === 'settings' ? 'settings' : 'start';      // the card closes; the wall keeps its place
  WandSelect.on = true; WandSelect._order = [];
  document.body.dataset.homeSelect = 'on';
  WandSelect._place(); requestAnimationFrame(WandSelect._place);
  document.getElementById('btn-home-select-wide')?.setAttribute('aria-pressed', 'true');
  _wsSet([]);
};

WandSelect.stop = function () {
  WandSelect.on = false;
  delete document.body.dataset.homeSelect;
  document.getElementById('btn-home-select-wide')?.setAttribute('aria-pressed', 'false');
  WandSelect._closeAlign();
  _wsSet([]);
};

/** A tap on the wall: a picture is ticked or unticked; elsewhere nothing happens. */
WandSelect.tap = function (target) {
  const g = target && target.closest && target.closest('[data-frame-id]');
  if (!g) return;
  const id = g.dataset.frameId, now = WandSelect.ids();
  _wsSet(now.includes(id) ? now.filter(x => x !== id) : [...now, id]);
};

/** The choice changed from elsewhere (a step back, a copy, another idea): the card says so. */
WandSelect.follow = function () {
  const now = WandSelect.ids().map(getFrame).map(f => f.id + !!f.locked).join();
  if (now === WandSelect._seen) return;
  WandSelect._seen = now;
  WandSelect._bar();
};

/** A rectangle on the screen (client px): the pictures it touches are ticked too. */
WandSelect.rect = function (a, b) {
  const r = { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) };
  const hit = [...document.querySelectorAll('#wall-svg [data-frame-id]')].filter(g => {
    const q = (g.querySelector('rect, ellipse') || g).getBoundingClientRect();
    return q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom;
  }).map(g => g.dataset.frameId);
  _wsSet([...new Set([...WandSelect.ids(), ...hit])]);
};

/** The rectangle while the finger draws it. */
WandSelect.draw = function (a, b) {
  let el = document.getElementById('home-select-rect');
  if (!b) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'home-select-rect'; document.body.append(el); }
  Object.assign(el.style, { left: `${Math.min(a.x, b.x)}px`, top: `${Math.min(a.y, b.y)}px`, width: `${Math.abs(a.x - b.x)}px`, height: `${Math.abs(a.y - b.y)}px` });
};

/**
 * The ticks when several are chosen, drawn after all pictures so that none can cover one (app.js; `order`: as they
 * are drawn, the topmost last). Where a tick sits: WandGlow.tick. "Auswählen" begins with an empty circle on every
 * picture, so it is plain what a tap does; with the first tick only the chosen ones carry a sign.
 */
WandSelect.ticks = function (order) {
  const ids = state.selectedFrameIds, n = ids ? ids.size : 0;
  if (!window.WandGlow || !WandGlow.on() || !(WandSelect.on || n > 1)) return '';
  const shapes = order.map(f => WandGlow.shapeOf(f)), num = v => +v.toFixed(3);
  return order.map((f, i) => {
    const on = n > 0 && ids.has(f.id), t = on || !n ? WandGlow.tick(shapes[i], shapes.slice(i + 1)) : null;
    if (!t) return '';
    const h = WandGlow.inHand(f), s = shapes[i], z = h ? 1 + 2 * h.lift : 1;       // in the hand: along with the lifted picture
    const at = (p, mid, give) => num(mid + (p - mid) * z + give);
    return `<g class="select-tick${on ? '' : ' is-empty'}" data-tick-for="${escHtml(f.id)}" pointer-events="none"><g transform="translate(${at(t.cx, s.x + s.w / 2, h ? h.x : 0)} ${at(t.cy, s.y + s.h / 2, h ? h.y : 0)}) scale(${num(t.k)})"><circle r="8"/>${on ? '<path d="M-3.4 .2-1 2.6 3.6-2.4"/>' : ''}</g></g>`;
  }).join('');
};

/** "Gleich gross": every picture takes the size of the one ticked first, around its own middle; not the locked ones, nor whoever would push a locked one, or somebody out of the wall or onto a window (_putSizes). One undo step. */
WandSelect.sameSize = function () {
  const ids = WandSelect.ids(), first = getFrame(WandSelect._order.find(id => ids.includes(id)) || ids[0]);
  if (!first || ids.length < 2) return;
  let again = false, went = [];
  const others = ids.map(getFrame).filter(f => f && f !== first), free = others.filter(f => !f.locked);
  if (!free.length) { showRuleToast(others.length === 1 ? `${WandChecks.called(others[0])} ist gesperrt und bleibt, wie es ist.` : 'Die anderen Bilder sind gesperrt und bleiben, wie sie sind.'); return; }      // GX-2: nobody is there to get it
  const put = some => { again = false; went = []; for (const f of some) {
    const cx = f.x + f.width / 2, cy = f.y + f.height / 2, was = { x: f.x, y: f.y, width: f.width, height: f.height }, w0 = f.width, turn = (f.width - f.height) * (first.width - first.height) < 0;
    f.width = first.width; f.height = first.height; f.orientation = first.orientation;
    const open = window.WandHang && WandHang.assumed(first);
    if (turn) again = WandHardware.turned(f, w0) || again;                  // upright became sideways: another edge on top
    if (open) f.assumedSize = { ...first.assumedSize }; else delete f.assumedSize;      // as sure as the one it was taken from
    f.x = cx - f.width / 2; f.y = cy - f.height / 2;
    if (_fitOnWall(f, was)) went.push(f);
  } };
  const places = _framePlaces(), about = some => ids.filter(id => !free.includes(getFrame(id)) || some.includes(getFrame(id))), left = _putSizes(free, put, about);
  if (left.length && left.length === free.length) { showRuleToast(_stayAsTheyAre(left)); return; }
  applyAndCommit(about(free.filter(f => !left.includes(f)))); saveToHistory(); refreshUI(); _flyBack(places);
  const said = applyAndCommit.said;
  sayHeld({ rules: [], ...said, text: _andOver(`${free.length < others.length ? 'Alle ausser den gesperrten' : 'Alle'} haben jetzt ${WandUnits.formatDimensions(first.width, first.height)}, wie „${first.name}“${_butNot(left)}.${again ? ' Bei gedrehten Bildern den Aufhänger neu messen.' : ''}${went.length ? ` ${_backText(went)}` : ''}${said ? ` ${said.text}` : ''}`) });
};

/** One word beside its sign, three in a row: height first, then side to side. The last entry is read out and is the tooltip ("Mitte" stands in both rows). */
WandSelect.ALIGN = [['ALIGN_TOP', 'Oben', 'align-top', 'Oben bündig'], ['ALIGN_CENTER_V', 'Mitte', 'align-middle', 'Mitte, in einer Reihe'], ['ALIGN_BOTTOM', 'Unten', 'align-bottom', 'Unten bündig'],
  ['ALIGN_LEFT', 'Links', 'align-left', 'Links bündig'], ['ALIGN_CENTER_H', 'Mitte', 'align-center', 'Mitte, untereinander'], ['ALIGN_RIGHT', 'Rechts', 'align-right', 'Rechts bündig']];

WandSelect._closeAlign = function () { const m = document.getElementById('home-select-align'); if (m) m.hidden = true; document.querySelector('[data-select="align"]')?.setAttribute('aria-expanded', 'false'); };

WandSelect.act = function (what) {
  const n = WandSelect.ids().length;
  if (what === 'all') return _wsSet(state.frames.map(f => f.id));
  if (what === 'done') return WandSelect.stop();
  if (n < 2 && !['delete', 'copy', 'lock'].includes(what)) return showRuleToast('Dafür braucht es mindestens zwei Bilder.');
  if (what === 'align') {
    const m = document.getElementById('home-select-align'); m.hidden = !m.hidden;
    document.querySelector('[data-select="align"]').setAttribute('aria-expanded', String(!m.hidden));
    if (!m.hidden) m.querySelector('button').focus();
    return;
  }
  if (what === 'spread') {
    if (n < 3) return showRuleToast('Zum Verteilen braucht es mindestens drei Bilder.');
    const f = getSelectedFrames(), wide = Math.max(...f.map(q => q.x + q.width)) - Math.min(...f.map(q => q.x)) >= Math.max(...f.map(q => q.y + q.height)) - Math.min(...f.map(q => q.y));
    return distributeSelectedFramesOnce(wide ? 'h' : 'v');
  }
  if (what === 'size') return WandSelect.sameSize();
  if (what === 'group') { createGroupFromSelection(); return WandSelect._bar(); }
  if (what === 'gap') return WandBlatt.go('mehrere/abstand');               // its page in the one sheet, over the card
  if (what === 'copy') return duplicateSelectedFrames();
  if (what === 'lock') return toggleSelectedFramesLocked();
  if (what === 'delete') { if (!n) return; deleteSelectedFrames(); return _wsSet([]); }
};

/** Beside the wall (iPad, phone on its side): the bar's top edge on the wall area's top edge (owner: "alignment?"). */
WandSelect._place = function () {
  const bar = document.getElementById('home-select-bar'), area = document.querySelector('.canvas-area');
  if (!bar || !area || !WandSelect.on) return;
  bar.style.top = '';
  const r = bar.getBoundingClientRect(), a = area.getBoundingClientRect(), wall = document.getElementById('svg-wrapper');
  if (r.top >= a.top + 48) return;                                         // the phone's bottom sheet
  // Beside the wall area: its top edge. Over it (a phone on its side): the wall's top edge, so the toolbar stays free.
  const over = r.left < a.right - 1 && r.right > a.left + 1;
  bar.style.top = `${Math.round(over && wall ? wall.getBoundingClientRect().top : a.top)}px`;
};

/** The bar under the wall: how many, Alle, Fertig, the actions. "Gleich gross" shows as "Gleich"; every button has one line (owner). */
WandSelect._bar = function () {
  const bar = document.getElementById('home-select-bar');
  if (!bar) return;
  const n = WandSelect.ids().length;
  bar.querySelector('.hs-count').textContent = n ? `${n} ausgewählt` : 'Bilder antippen';
  for (const b of bar.querySelectorAll('[data-select]')) if (!['all', 'done'].includes(b.dataset.select)) b.disabled = !n;
  bar.querySelector('[data-select="lock"]').setAttribute('aria-pressed', String(n > 0 && getSelectedFrames().every(f => f.locked)));
  WandSelect._place(); requestAnimationFrame(WandSelect._place);
};

(function initSelect() {
  if (!window.WandHome || !WandHome.on()) return;
  const ic = (n, s = 20) => WandIcons.svg(n, s);
  // iPad and other wide touch screens (P1): "Auswählen" in the toolbar under the wall, where the mouse tools are.
  const fc = document.getElementById('floating-controls');
  if (fc) {
    const zone = document.createElement('div');
    zone.className = 'fc-zone fc-touch-zone';
    zone.innerHTML = `<button type="button" class="fc-btn fc-select-go" id="btn-home-select-wide">${ic('check', 16)}<span>Auswählen</span></button>`;
    fc.prepend(zone);
    zone.querySelector('button').addEventListener('click', () => (WandSelect.on ? WandSelect.stop() : WandSelect.start()));
  }
  const bar = document.createElement('div');
  bar.id = 'home-select-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Ausgewählte Bilder');
  bar.innerHTML = `<div class="hs-head"><span class="hs-count" role="status"></span><button type="button" class="home-link" data-select="all">Alle</button><button type="button" class="btn btn-primary hs-done" data-select="done"><span class="bl-word">Fertig</span>${ic('close', 20)}</button></div>
    <div class="hs-acts">${[['align', 'Ausrichten', 'align-left'], ['spread', 'Verteilen', 'distribute-h'], ['size', 'Gleich', 'fit'], ['group', 'Gruppe', 'grid'], ['gap', 'Abstand', 'fixed'], ['copy', 'Kopie', 'copy'], ['lock', 'Sperren', 'lock'], ['delete', 'Löschen', 'trash']]
      .map(([k, t, i]) => `<button type="button" data-select="${k}"${k === 'delete' ? ' class="is-danger"' : ''}${k === 'size' ? ' aria-label="Gleich gross" title="Gleich gross"' : ''}${k === 'align' ? ' aria-expanded="false" aria-controls="home-select-align"' : ''}>${ic(i)}<span>${t}</span></button>`).join('')}</div>
    <div class="hs-align" id="home-select-align" hidden role="group" aria-label="Ausrichten">${WandSelect.ALIGN.map(([k, t, i, name]) => `<button type="button" data-sel-align="${k}" aria-label="${name}" title="${name}">${ic(i, 18)}<span>${t}</span></button>`).join('')}</div>`;
  document.body.append(bar);
  bar.addEventListener('click', e => {
    const a = e.target.closest('[data-sel-align]');
    if (a) { alignSelectedFramesOnce(a.dataset.selAlign); WandSelect._closeAlign(); return; }
    const b = e.target.closest('[data-select]');
    if (b) WandSelect.act(b.dataset.select);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && WandSelect.on) WandSelect.stop(); });
  // A mouse or a pen while choosing: a click ticks, as a tap does (touch.js handles fingers).
  document.getElementById('wall-svg')?.addEventListener('mousedown', e => {
    if (!WandSelect.on) return;
    e.preventDefault(); e.stopImmediatePropagation(); WandSelect.tap(e.target);
  }, true);
  window.addEventListener('resize', () => WandSelect._place());
  WandSelect._bar();
})();
