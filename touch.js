window.WandTouch = window.WandTouch || {};
WandTouch.TAP_PX = 8;
WandTouch.DOUBLE_MS = 320;
WandTouch.LONG_MS = 500;
(function initTouch() {
const plan = document.getElementById('wall-svg');
if (!plan) return;
const OBJECT = '[data-frame-id], [data-corner], [data-zone-handle], [data-zone-id], .gap-label-click, [data-guide-id], [data-rail], [data-stairs], [data-room-add], [data-room-seam], [data-room-strip]';
const ROOM = '[data-room-add], [data-room-seam], [data-room-strip]', inRoom = () => !!window.WandRoomPage && WandRoomPage.on;      // "Dein Raum": pictures and furniture do not react, the chosen built-in thing does
const inPlan = ROOM + ', [data-wall-size], [data-zone-handle], [data-zone-id], [data-rail], [data-stairs], [data-stud-seek]';
let mode = null;          // 'mouse' | 'wait' | 'pan' | 'pinch'
let start = null, last = null, moved = false, lastTap = 0, pinchFrom = null;
const local = t => { const r = plan.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; };
const fire = (type, target, t) => (target.isConnected ? target : plan).dispatchEvent(new MouseEvent(type, {
bubbles: true, cancelable: true, view: window, button: 0, buttons: type === 'mouseup' ? 0 : 1, detail: 1, clientX: t.clientX, clientY: t.clientY,
}));
const pair = e => {
const a = local(e.touches[0]), b = local(e.touches[1]);
return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
};
const held = list => [...list].find(t => start && t.identifier === start.id);      // the finger that began here, among others that may lie anywhere on the page
const phone = () => !!window.WandFull && WandFull.on();
let way = null;                                           // the finger's speed, the view it began with
let before = null;
let rest = 0;                                             // the clock of a finger that rests on a picture
const long = id => {
if (mode !== 'mouse' || moved || !start || !getFrame(id) || !WandHome.on() || inRoom() || (window.WandHangMode && WandHangMode.on())) return;
const t = start, back = () => { if (state.drag) cancelFrameDrag(); fire('mouseup', plan, t); };
if (phone()) WandFocus.still(back); else back();
before = null; mode = 'picked';                         // what this finger does now is nothing any more; the next tap ticks
if (window.WandHome && WandHome._sheet) WandHome.tool(null);
WandSelect.start(); WandSelect.tap(t.target.isConnected ? t.target : plan.querySelector(`[data-frame-id="${CSS.escape(id)}"]`));
if (navigator.vibrate) navigator.vibrate(12);
};
const chosen = () => ({ zone: getEditMode() === 'zones' ? state.ui.selectedZoneId : null, ids: [...state.selectedFrameIds], id: state.selectedFrameId, group: state.selectedGroupId, whole: WandFull.wholeGroup, built: WandRoomPage.railOn() ? 'rail' : WandRoomPage.stairsOn() ? 'stairs' : null });
const keepChosen = () => {
const was = before; before = null;
if (!was || (!was.zone && !was.built && !was.ids.length) || JSON.stringify(was) === JSON.stringify(chosen())) return;
if (was.zone) { selectZone(was.zone); return; }
if (was.built) { if (was.built === 'rail') WandRoomPage.chooseRail(); else WandRoomPage.chooseStairs(); return; }
if (getEditMode() === 'zones') setEditMode('frames');
state.selectedFrameIds = new Set(was.ids.filter(getFrame)); state.selectedFrameId = getFrame(was.id) ? was.id : null; state.selectedGroupId = was.group; WandFull.wholeGroup = was.whole;
refreshUI();
};
const pan = (dx, dy) => { state.view.panX += dx; state.view.panY += dy; state.view.userAdjusted = true; };
const under = (e, t) => {
const el = e.target, id = phone() && getEditMode() === 'zones' && state.ui && state.ui.selectedZoneId;
if (!id || !el.closest || !el.closest('[data-room-strip], [data-room-seam]')) return el;
const all = document.elementsFromPoint(t.clientX, t.clientY).filter(x => plan.contains(x) && x.dataset.zoneId === id);
return all.find(x => x.dataset.zoneHandle) || all[0] || el;
};
const once = fn => e => { if (e._wandTouch) return; e._wandTouch = true; fn(e); };
const follow = el => {
if (el === plan || el._wandFollowed) return;
el._wandFollowed = true;
el.addEventListener('touchmove', move, { passive: false });
el.addEventListener('touchend', end, { passive: false });
el.addEventListener('touchcancel', end, { passive: false });
};
const larger = () => !!window.WandHome && WandHome.on() && !!window.visualViewport && visualViewport.scale > 1.02;
if (window.WandHome && WandHome.on() && window.visualViewport) visualViewport.addEventListener('resize', () => document.documentElement.toggleAttribute('data-page-larger', larger()));
plan.addEventListener('touchstart', e => {
if (larger() && (!mode || mode === 'page' || mode === 'done')) { mode = 'page'; start = null; clearTimeout(rest); return; }
e.preventDefault();                                   // no page zoom, no second, emulated click
follow(e.target);
clearTimeout(rest);
if (window.cancelCameraAnimation) cancelCameraAnimation();
if (phone()) WandFull.freeze();                       // a gliding wall stands still under the finger
if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
if (e.touches.length > 1) {
if (mode === 'pan' && phone()) WandFull.letGo({ x: 0, y: 0 }, true);
if (mode === 'mouse') {
const back = () => { if (state.drag) cancelFrameDrag(); cancelZoneDrag(); fire('mouseup', plan, e.touches[0]); keepChosen(); };
if (phone()) WandFocus.still(back); else back();      // the wall was stopped above: no new glide of "Fokus" under the fingers
}
mode = 'pinch'; last = pair(e);
pinchFrom = { view: { ...state.view }, at: last };          // each step from here: a hold in between does not add up
return;
}
const t = e.touches[0], target = under(e, t);
start = { id: t.identifier, clientX: t.clientX, clientY: t.clientY, target };
last = local(t); moved = false;
way = { from: { ...state.view }, x: t.clientX, y: t.clientY, track: WandFeel.track() };
way.track.add(t.clientX, t.clientY);
if (window.WandSelect && WandSelect.on) { mode = 'select'; return; }          // home-select.js: a tap ticks, a drawn finger makes a rectangle
const seam = phone() && !!target.closest && !!target.closest('[data-room-seam], [data-wall-size]');      // the line at a corner and the wall's own figures lie on the wall: a tap opens it, a finger that moves pushes the wall
start.seam = seam;
mode = !seam && target.closest && target.closest(inRoom() ? inPlan : OBJECT) ? 'mouse' : 'wait';
before = mode === 'mouse' && phone() && !inRoom() ? chosen() : null;
const on = mode === 'mouse' && window.WandSelect && window.WandHome && target.closest('[data-frame-id]'), id = on && on.dataset.frameId;
if (mode === 'mouse') fire('mousedown', target, t);
if (id) rest = setTimeout(() => long(id), WandTouch.LONG_MS);
}, { passive: false });
const move = once(e => {
if (mode === 'page') return;
e.preventDefault();
const t = held(e.touches) || e.touches[0];
if (mode === 'pinch' && e.touches.length > 1) {
const p = pair(e), a = pinchFrom.at;
Object.assign(state.view, pinchFrom.view);
zoomAtPoint(a.x, a.y, p.d / a.d);
pan(p.x - a.x, p.y - a.y);
if (window.WandFull) WandFull.afterFinger(true);
last = p;
if (window.WandGlow) WandGlow.viewMoves();          // no blur until the fingers let go (home-glow.js)
render();
return;
}
if (!start) return;
if (Math.hypot(t.clientX - start.clientX, t.clientY - start.clientY) > WandTouch.TAP_PX) { moved = true; clearTimeout(rest); }
if (mode === 'mouse') { if (moved) fire('mousemove', plan, t); return; }
if (mode === 'select') { if (moved) WandSelect.draw({ x: start.clientX, y: start.clientY }, { x: t.clientX, y: t.clientY }); return; }
if (mode === 'wait' && moved) mode = 'pan';
if (mode === 'pan' && phone()) { way.track.add(t.clientX, t.clientY); WandFull.push(way.from, t.clientX - way.x, t.clientY - way.y); return; }
if (mode === 'pan') { const p = local(t); pan(p.x - last.x, p.y - last.y); if (window.WandFull) WandFull.afterFinger(); last = p; if (window.WandGlow) WandGlow.viewMoves(); render(); }
});
const goOn = e => {
const t = e.touches.length === 1 && e.touches[0];
if (!t || !(plan.contains(t.target) || t.target._wandFollowed) || (window.WandSelect && WandSelect.on) || !WandFull.far()) return;
start = { id: t.identifier, clientX: t.clientX, clientY: t.clientY, target: t.target, rest: true };
last = local(t); moved = false; mode = 'wait';
way = { from: { ...state.view }, x: t.clientX, y: t.clientY, track: WandFeel.track() };
way.track.add(t.clientX, t.clientY);
};
const end = once(e => {
if (mode === 'page') { if (!e.touches.length) mode = null; return; }
e.preventDefault();
clearTimeout(rest);
if (e.touches.length && (['pinch', 'done', null].includes(mode) || !held(e.changedTouches))) { if (mode === 'pinch') { mode = 'done'; if (window.WandGlow) WandGlow.viewRests(); if (phone()) { WandFocus.pinched(); if (!WandFull.comeHome()) goOn(e); } } return; }     // a finger left over from a pinch does nothing
const t = held(e.changedTouches) || e.changedTouches[0];
if (mode === 'select') {
WandSelect.draw(null);
if (e.type !== 'touchcancel') { if (moved) WandSelect.rect({ x: start.clientX, y: start.clientY }, { x: t.clientX, y: t.clientY }); else WandSelect.tap(start.target); }
} else if (mode === 'pan' && phone()) {
WandFull.letGo(e.type === 'touchcancel' ? { x: 0, y: 0 } : way.track.speed());
} else if (mode === 'pinch' && phone()) {
WandFocus.pinched(); WandFull.comeHome();                                      // both fingers up at once
} else if (mode === 'mouse') {
if (e.type === 'touchcancel') { if (state.drag) cancelFrameDrag(); cancelZoneDrag(); }
fire('mouseup', plan, t);
if (!moved && e.type !== 'touchcancel') { fire('click', start.target, t); if (window.WandFocus) WandFocus.tapped(); }
} else if (mode === 'wait' && start.rest) {
lastTap = 0;
} else if (mode === 'wait' && start.seam) {
if (e.type !== 'touchcancel') { fire('mousedown', start.target, t); fire('mouseup', plan, t); fire('click', start.target, t); if (window.WandFocus) WandFocus.tapped(); }
lastTap = 0;
} else if (mode === 'wait' && e.type !== 'touchcancel') {
fire('mousedown', plan, t); fire('mouseup', plan, t); fire('click', plan, t);
const now = performance.now();
if (window.WandFocus && WandFocus.tapped()) lastTap = 0;                       // twice on a piece of furniture
else if (now - lastTap < WandTouch.DOUBLE_MS) { if (phone()) WandFull.look('ganz'); else fitViewAnimated(); lastTap = 0; }
else lastTap = now;
}
if (window.WandGlow) WandGlow.viewRests();
mode = null; start = null;
});
plan.addEventListener('touchmove', move, { passive: false });
plan.addEventListener('touchend', end, { passive: false });
plan.addEventListener('touchcancel', end, { passive: false });
})();
