window.WandTouch = window.WandTouch || {};
WandTouch.TAP_PX = 8;
WandTouch.DOUBLE_MS = 320;
(function initTouch() {
const plan = document.getElementById('wall-svg');
if (!plan) return;
const OBJECT = '[data-frame-id], [data-zone-handle], [data-zone-id], .gap-label-click, [data-guide-id], [data-room-add], [data-room-seam], [data-room-strip], [data-room-pill]';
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
let way = null, bare = null;                              // the finger's speed, the view it began with; what a tap found
const pan = (dx, dy) => { state.view.panX += dx; state.view.panY += dy; state.view.userAdjusted = true; };
const once = fn => e => { if (e._wandTouch) return; e._wandTouch = true; fn(e); };
const follow = el => {
if (el === plan || el._wandFollowed) return;
el._wandFollowed = true;
el.addEventListener('touchmove', move, { passive: false });
el.addEventListener('touchend', end, { passive: false });
el.addEventListener('touchcancel', end, { passive: false });
};
plan.addEventListener('touchstart', e => {
e.preventDefault();                                   // no page zoom, no second, emulated click
follow(e.target);
if (window.cancelCameraAnimation) cancelCameraAnimation();
if (phone()) WandFull.freeze();                       // a gliding wall stands still under the finger
if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
if (e.touches.length > 1) {
if (mode === 'pan' && phone()) WandFull.letGo({ x: 0, y: 0 });
if (mode === 'mouse') { if (state.drag) cancelFrameDrag(); cancelZoneDrag(); fire('mouseup', plan, e.touches[0]); }
mode = 'pinch'; last = pair(e);
pinchFrom = { view: { ...state.view }, at: last };          // each step from here: a hold in between does not add up
return;
}
const t = e.touches[0];
start = { id: t.identifier, clientX: t.clientX, clientY: t.clientY, target: e.target };
last = local(t); moved = false;
way = { from: { ...state.view }, x: t.clientX, y: t.clientY, track: WandFeel.track() };
way.track.add(t.clientX, t.clientY);
bare = phone() && WandHome.view() === 'start' && !WandHome._sheet;
if (window.WandSelect && WandSelect.on) { mode = 'select'; return; }          // home-select.js: a tap ticks, a drawn finger makes a rectangle
mode = e.target.closest && e.target.closest(OBJECT) ? 'mouse' : 'wait';
if (mode === 'mouse') fire('mousedown', e.target, t);
}, { passive: false });
const move = once(e => {
e.preventDefault();
const t = held(e.touches) || e.touches[0];
if (mode === 'pinch' && e.touches.length > 1) {
const p = pair(e), a = pinchFrom.at;
Object.assign(state.view, pinchFrom.view);
zoomAtPoint(a.x, a.y, p.d / a.d);
pan(p.x - a.x, p.y - a.y);
if (window.WandFull) WandFull.afterFinger();
last = p;
if (window.WandGlow) WandGlow.viewMoves();          // no blur until the fingers let go (home-glow.js)
render();
return;
}
if (!start) return;
if (Math.hypot(t.clientX - start.clientX, t.clientY - start.clientY) > WandTouch.TAP_PX) moved = true;
if (mode === 'mouse') { if (moved) fire('mousemove', plan, t); return; }
if (mode === 'select') { if (moved) WandSelect.draw({ x: start.clientX, y: start.clientY }, { x: t.clientX, y: t.clientY }); return; }
if (mode === 'wait' && moved) mode = 'pan';
if (mode === 'pan' && phone()) { way.track.add(t.clientX, t.clientY); WandFull.push(way.from, t.clientX - way.x, t.clientY - way.y); return; }
if (mode === 'pan') { const p = local(t); pan(p.x - last.x, p.y - last.y); if (window.WandFull) WandFull.afterFinger(); last = p; if (window.WandGlow) WandGlow.viewMoves(); render(); }
});
const end = once(e => {
e.preventDefault();
if (e.touches.length && (['pinch', 'done', null].includes(mode) || !held(e.changedTouches))) { if (mode === 'pinch') { mode = 'done'; if (window.WandGlow) WandGlow.viewRests(); } return; }     // a finger left over from a pinch does nothing
const t = held(e.changedTouches) || e.changedTouches[0];
if (mode === 'select') {
WandSelect.draw(null);
if (e.type !== 'touchcancel') { if (moved) WandSelect.rect({ x: start.clientX, y: start.clientY }, { x: t.clientX, y: t.clientY }); else WandSelect.tap(start.target); }
} else if (mode === 'pan' && phone()) {
WandFull.letGo(e.type === 'touchcancel' ? { x: 0, y: 0 } : way.track.speed());
} else if (mode === 'mouse') {
if (e.type === 'touchcancel') { if (state.drag) cancelFrameDrag(); cancelZoneDrag(); }
fire('mouseup', plan, t);
if (!moved && e.type !== 'touchcancel') { fire('click', start.target, t); if (window.WandFocus) WandFocus.tapped(); }
} else if (mode === 'wait' && e.type !== 'touchcancel') {
const onThing = bare && !!_zoneAt(local(t));                                    // a window opens nothing (zones-ui.js), and the buttons stay
fire('mousedown', plan, t); fire('mouseup', plan, t); fire('click', plan, t);
const now = performance.now();
if (window.WandFocus && WandFocus.tapped()) lastTap = 0;                       // twice on a piece of furniture
else if (now - lastTap < WandTouch.DOUBLE_MS) { if (phone()) { WandFull.bare(false); WandFull.look('ganz'); } else fitViewAnimated(); lastTap = 0; }
else { lastTap = now; if (bare) WandFull.bare(onThing ? false : undefined); }      // nothing chosen: the buttons go or come back
}
if (window.WandGlow) WandGlow.viewRests();
mode = null; start = null;
});
plan.addEventListener('touchmove', move, { passive: false });
plan.addEventListener('touchend', end, { passive: false });
plan.addEventListener('touchcancel', end, { passive: false });
})();
