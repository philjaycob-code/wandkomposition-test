// Draft: "Umschauen" in the 3D view. The phone is a window into the room:
// turn or tilt it and the camera turns with it, as if you stood in the room.
// Uses only the browser's device orientation; no new library.
import * as THREE from 'three';

const btn = document.createElement('button');
btn.type = 'button'; btn.id = 'btn-look'; btn.textContent = 'Umschauen';
btn.style.cssText = 'pointer-events:auto;margin-right:auto;height:44px;padding:0 16px;border:0;border-radius:14px;background:#2b2bff;color:#fff;font:700 15px Onest,system-ui;display:none;box-shadow:0 4px 14px rgba(0,0,0,.18)';
const tip = document.createElement('div');
tip.style.cssText = 'position:absolute;z-index:80;left:50%;top:12px;translate:-50% 0;background:#0c0c0f;color:#fff;font:600 13px Onest,system-ui;padding:8px 14px;border-radius:14px;display:none;max-width:90%;text-align:center';
const area = () => document.querySelector('.canvas-area');

let on = false, saved = null, qStart = null, qLook = null, last = null, dragLook = null;
const zee = new THREE.Vector3(0, 0, 1), euler = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function deviceQuat(e) {
  const orient = THREE.MathUtils.degToRad(screen.orientation ? screen.orientation.angle : (window.orientation || 0));
  euler.set(THREE.MathUtils.degToRad(e.beta || 0), THREE.MathUtils.degToRad(e.alpha || 0), -THREE.MathUtils.degToRad(e.gamma || 0), 'YXZ');
  const q = new THREE.Quaternion().setFromEuler(euler);
  q.multiply(q1); q.multiply(q0.setFromAxisAngle(zee, -orient));
  return q;
}
function say(t, ms) { tip.textContent = t; tip.style.display = 'block'; clearTimeout(say.t); if (ms) say.t = setTimeout(() => tip.style.display = 'none', ms); }

function standInRoom(v) {
  // Stand in the room, eye height, a few steps from the wall, looking at its middle.
  const m = v._model, W = m.wall.width, H = m.wall.height, depth = (m.room && m.room.depth) || 400;
  const eye = Math.min(165, H * 0.7), away = Math.min(depth * 0.8, Math.max(220, W * 0.55));
  v.camera.position.set(W / 2, eye, away);
  v.camera.fov = 62; v.camera.updateProjectionMatrix();
  v.camera.lookAt(W / 2, eye - 10, 0);
  qLook = v.camera.quaternion.clone();
}
function onTurn(e) {
  const v = window.Wand3D && Wand3D.view; if (!on || !v || e.alpha == null && e.beta == null) return;
  const q = deviceQuat(e);
  if (!qStart) qStart = q.clone().invert();                 // the way you hold it now = looking at the wall
  v.camera.quaternion.copy(qLook).multiply(qStart.clone().multiply(q));
  v.invalidate(); last = Date.now();
}
function start() {
  const v = window.Wand3D && Wand3D.view; if (!v) return;
  on = true; qStart = null; last = null;
  saved = { update: v.controls.update, enabled: v.controls.enabled, fov: v.camera.fov };
  v.controls.enabled = false; v.controls.update = () => false;   // the phone steers, not the fingers
  standInRoom(v); v.invalidate();
  btn.textContent = 'Fertig'; btn.style.background = '#0c0c0f';
  say('Handy drehen und neigen. Tippen auf die Wand: wieder geradeaus.', 3500);
  addEventListener('deviceorientation', onTurn);
  // No sensor answer within a second: look with one finger instead.
  setTimeout(() => { if (on && !last) say('Kein Bewegungssensor: mit dem Finger ziehen zum Umschauen.', 4000); }, 1200);
}
function stop() {
  const v = window.Wand3D && Wand3D.view; on = false;
  removeEventListener('deviceorientation', onTurn);
  if (v && saved) { v.controls.update = saved.update; v.controls.enabled = saved.enabled; v.camera.fov = saved.fov; v.camera.updateProjectionMatrix(); v.resetView(); v.invalidate(); }
  btn.textContent = 'Umschauen'; btn.style.background = '#2b2bff'; tip.style.display = 'none';
}
btn.addEventListener('click', async () => {
  if (on) return stop();
  // iPhone (Safari, Chrome, every browser there): ask once, from this tap.
  const ask = window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission;
  if (ask) {
    try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') return say('Ohne Erlaubnis geht Umschauen nicht. Mit dem Finger geht es weiter.', 4000); }
    catch (err) { return say('Das Handy hat die Frage nicht gezeigt. Seite neu laden und nochmals tippen.', 4000); }
  }
  start();
});
// Inside the look: a tap re-centres; a finger drag turns too (phones without sensor, desktop).
addEventListener('pointerdown', e => { if (!on || !e.target.closest('.canvas-area canvas')) return; dragLook = { x: e.clientX, y: e.clientY, q: Wand3D.view.camera.quaternion.clone(), moved: false }; });
addEventListener('pointermove', e => {
  if (!on || !dragLook) return; const v = Wand3D.view, dx = e.clientX - dragLook.x, dy = e.clientY - dragLook.y;
  if (Math.hypot(dx, dy) > 6) dragLook.moved = true;
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.005);
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * 0.005);
  v.camera.quaternion.copy(yaw).multiply(dragLook.q).multiply(pitch); qLook = v.camera.quaternion.clone(); qStart = null; v.invalidate();
});
addEventListener('pointerup', () => { if (on && dragLook && !dragLook.moved) { standInRoom(Wand3D.view); qStart = null; Wand3D.view.invalidate(); } dragLook = null; });

// Show the button only in 3D.
setInterval(() => {
  const a = area(), bar = a && a.querySelector('.full-small');
  if (bar && btn.parentElement !== bar) { bar.prepend(btn); if (getComputedStyle(a).position === 'static') a.style.position = 'relative'; a.append(tip); }
  if (bar) for (const x of bar.children) if (x !== btn) x.style.visibility = on ? 'hidden' : '';
  const show = !!(window.Wand3D && Wand3D.active && Wand3D.view);
  btn.style.display = show ? 'block' : 'none';
  if (!show && on) stop();
}, 400);
window.WandLook = { start, stop, get on() { return on; } };
