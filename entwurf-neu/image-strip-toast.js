window.WandImagePool = window.WandImagePool || {};
WandImagePool._toastEnsureNode = function() {
let el = document.getElementById('wand-toast-pool');
if (!el) {
el = document.createElement('div');
el.id = 'wand-toast-pool';
el.className = 'wand-pool-toast';
el.setAttribute('role', 'status');
el.setAttribute('aria-live', 'polite');
el.setAttribute('aria-atomic', 'true');
document.body.appendChild(el);
el.addEventListener('mouseenter', () => WandImagePool._toastPause());
el.addEventListener('mouseleave', () => WandImagePool._toastResume());
el.addEventListener('focusin',    () => WandImagePool._toastPause());
el.addEventListener('focusout',   (e) => {
if (!el.contains(e.relatedTarget)) WandImagePool._toastResume();
});
}
return el;
};
WandImagePool._toastSchedule = function(durationMs) {
clearTimeout(WandImagePool._toastTimer);
WandImagePool._toastEnds();                                  // another message takes its place
WandImagePool._toastPlace();
WandImagePool._toastDuration = durationMs;
WandImagePool._toastDeadline = Date.now() + durationMs;
WandImagePool._toastPaused   = false;
WandImagePool._toastTimer = setTimeout(() => WandImagePool._toastDismiss(), durationMs);
};
WandImagePool._toastPlace = function() {
const el = WandImagePool._toastEnsureNode();
const wall = document.documentElement.dataset.app === 'home' && document.querySelector('.canvas-area');
if (wall) {
const r = wall.getBoundingClientRect(), bar = wall.querySelector('.canvas-toolbar');
const room = window.WandFull && WandFull.on() ? WandFull.insets(true) : null;                 // between the header and the bar or the sheet, and left of a column or a bar on the right
const end = r.right - (room ? room.right - 14 : 0), wide = end - r.left;                       // a message belongs over the wall, never on the column beside it
el.style.setProperty('--toast-w', `${Math.round(Math.min(Math.max(280, wide - 32), wide - 16))}px`);      // not wider than the wall it is centred on
el.classList.remove('is-tall');
el.removeAttribute('data-narrow');
const above = window.WandRoomPage && WandRoomPage.fromAbove() && document.getElementById('room-above');
if (above && above.childElementCount) {                                     // the room from above: the walls stay in sight, the new one first of all
const most = parseFloat(el.style.getPropertyValue('--toast-w')), top = Math.max(r.top + room.top - 8, WandFull.headEnd()) + 8;
const spot = WandRoomUI.noteSpot(above, { left: r.left + 8, top, right: end - 8, bottom: r.bottom - room.bottom + 14 - 8 }, w => {
el.style.setProperty('--toast-w', `${Math.min(most, w)}px`); el.toggleAttribute('data-narrow', w < 240);
return [el.offsetWidth, el.offsetHeight];
});
if (spot) { el.style.setProperty('--toast-x', `${spot.x}px`); el.style.setProperty('--toast-y', `${spot.y}px`); return; }
}
const h = el.offsetHeight || 56, w = el.offsetWidth || 340;
const row = [...document.querySelectorAll('.view-more button, #rp-walk button:not([data-off]), #home-task-guard')].filter(e => e.checkVisibility && e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(q => q.height);
const task = window.WandFull && WandFull.on() ? WandFull.task(true) : null;
if (task) row.push(task);
const floor = Math.min(r.bottom - (room ? room.bottom - 14 : 0), ...row.map(q => q.top).filter(y => y > r.top + r.height / 2));
const phone = room ? Math.max(r.top + room.top - 8, WandFull.headEnd()) : 0;
const top = Math.max(r.top, phone, bar ? bar.getBoundingClientRect().bottom : 0) + 8, bottom = floor - 8 - h;
const x = Math.max(r.left + w / 2 + 8, Math.min(end - w / 2 - 8, r.left + wide / 2));          // whole over the wall's area, whatever the width
const in3d = !!(window.Wand3D && Wand3D.active);
const frames = (in3d ? [] : [...document.querySelectorAll('#wall-svg :is([data-frame-id], .rp-pale)')]).filter(g => !g.closest('.rp-next')).map(g => g.getBoundingClientRect()).concat(row);
const on = (f, y, at = x) => f.left < at + w / 2 && at - w / 2 < f.right && f.top < y + h && y < f.bottom;
const free = y => !frames.some(f => on(f, y));
const clear = y => !task || !on(task, y);
const spots = [top, ...(in3d ? row.map(q => q.bottom + 8) : []), bottom, ...(task ? [task.bottom + 8, task.top - 8 - h] : []), ...row.flatMap(q => [q.bottom + 8, q.top - 8 - h])].filter(y => y >= top && y + h <= floor + 8);      // under the header, and at most up to the sheet's edge
let y = spots.find(free) ?? spots.find(v => !row.some(f => on(f, v))) ?? spots.find(clear) ?? (task ? task.bottom + 8 : top), left = x;
const thing = (window.zoneSaidBox && zoneSaidBox()) || (window.WandRoomPage && WandRoomPage.chosenBox()) || null;
if (thing) {
const ys = [...spots, thing.bottom + 8, thing.top - 8 - h].filter(v => v >= top && v + h <= floor);
const xs = [x, thing.right + 8 + w / 2, thing.left - 8 - w / 2].filter(v => v === x || (v - w / 2 >= r.left + 8 && v + w / 2 <= end - 8));
const places = xs.flatMap(a => ys.map(b => ({ x: a, y: b }))).filter(p => !on(thing, p.y, p.x));
const best = places.find(p => !frames.some(f => on(f, p.y, p.x))) || places.find(p => !row.some(f => on(f, p.y, p.x)));
if (!best && room && WandFull.stepAside(true)) return;                     // "Fokus" went down to the edge and had the message placed again
if (best) { y = best.y; left = best.x; }
}
if (y < 4 || y + h > innerHeight - 4 || h > floor - top) {
el.style.setProperty('--toast-w', `${innerWidth - 16}px`); left = innerWidth / 2;
el.classList.toggle('is-tall', innerWidth < 480);
const tall = el.offsetHeight, half = el.offsetWidth / 2, off = task && left - half < task.right && task.left < left + half, most = innerHeight - 4 - tall;
y = [top, ...(off ? [task.bottom + 8, task.top - 8 - tall] : [])].find(v => v >= 4 && v <= most && !(off && v < task.bottom && task.top < v + tall)) ?? Math.max(4, Math.min(y, most));
}
el.style.setProperty('--toast-x', `${left}px`);
el.style.setProperty('--toast-y', `${y}px`);
}
};
WandImagePool._toastPause = function() {
if (WandImagePool._toastPaused) return;
if (!WandImagePool._toastTimer) return;
const remaining = Math.max(0, WandImagePool._toastDeadline - Date.now());
WandImagePool._toastRemainingMs = remaining;
WandImagePool._toastPaused = true;
clearTimeout(WandImagePool._toastTimer);
WandImagePool._toastTimer = null;
};
WandImagePool._toastResume = function() {
if (!WandImagePool._toastPaused) return;
WandImagePool._toastPaused = false;
const remaining = Math.max(0, WandImagePool._toastRemainingMs || 0);
if (remaining <= 0) { WandImagePool._toastDismiss(); return; }
WandImagePool._toastDeadline = Date.now() + remaining;
WandImagePool._toastTimer = setTimeout(() => WandImagePool._toastDismiss(), remaining);
};
WandImagePool._toastGone = null;
WandImagePool._toastEnds = function() {
const gone = WandImagePool._toastGone;
WandImagePool._toastGone = null;
if (gone) gone();
};
WandImagePool._toastDismiss = function() {
WandImagePool._toastEnds();
const el = document.getElementById('wand-toast-pool');
clearTimeout(WandImagePool._toastTimer);
WandImagePool._toastTimer = null;
WandImagePool._toastPaused = false;
WandImagePool._toastRemainingMs = 0;
if (el) {
el.classList.remove('show');
el.classList.remove('has-action');
}
if (window.WandFull && WandFull.stepAside) WandFull.stepAside(false);
};
WandImagePool._toast = function(msg, ms = 0) {
const el = WandImagePool._toastEnsureNode();
msg = WandImagePool._toastLess(WandImagePool._toastAlso(msg));
if (!msg) { WandImagePool._toastDismiss(); return; }
el.textContent = String(msg || '');
el.classList.add('show');
el.classList.remove('has-action');
WandImagePool._toastSchedule(Math.max(ms, WandImagePool._toastDurationFor(msg)));
};
WandImagePool._toastAlso = msg => msg;
WandImagePool._toastLess = msg => msg;
WandImagePool._toastDurationFor = function(msg) {
const words = String(msg || '').trim().split(/\s+/).filter(Boolean).length;
return Math.min(8000, Math.max(2500, 2000 + 60 * words));
};
window.showAppToast = function(msg, ms) { WandImagePool._toast(msg, ms); };
WandImagePool.showUndoToast = function(message, onUndo, timeout = 4500, label = '') {
const el = WandImagePool._toastEnsureNode();
el.classList.add('has-action');
el.innerHTML = '';
const span = document.createElement('span');
span.className = 'wand-pool-toast-msg';
const all = String(WandImagePool._toastAlso(message) || '');
span.textContent = WandImagePool._toastLess(all) || all;      // beside a button something has to stand
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'wand-pool-toast-action';
btn.textContent = label || 'Rückgängig';
if (!label) btn.setAttribute('aria-label', 'Letzte Aktion rückgängig machen');
el.appendChild(span);
el.appendChild(btn);
el.classList.add('show');
btn.addEventListener('click', () => {
if (typeof onUndo === 'function') onUndo();
WandImagePool._toastDismiss();
});
WandImagePool._toastSchedule(timeout);
};
