// ============================================================
// WANDKOMPOSITION — the spirit level (H6)
// ============================================================
// Plan "Glätten und Hochwertigkeit", part 4: hold the phone against the top edge of a
// frame, a bubble shows whether it hangs straight. The angle is how far the phone is
// turned in the plane of its screen from the nearest level position (upright or on its
// side), from gravity (devicemotion). It reads 0,0° when level.
//
// Rules: the button exists only on a touch device that has the motion event; the
// browser is asked for the sensor (iPhone) only after the tap on the button; when no
// reading comes within a second, the device has no sensor: that is said and the button
// goes for this visit. Nothing is stored, nothing is sent.
//
// Its button is "Gerade?" in the mode "Aufhängen" (hang-mode.js) and nowhere else: while
// planning there is nothing to hold it against (owner, 2026-12-23). So not in Gratis.
// ============================================================

window.WandLevel = window.WandLevel || {};
WandLevel.WAIT_MS = 1000;
WandLevel._none = false;          // this device sent nothing: no button for the rest of the visit

/** Is there a level to offer here? */
WandLevel.available = function () {
  return !!(window.WandHome && WandHome.on()) && !WandLevel._none && typeof window.DeviceMotionEvent === 'function'
    && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
};

/** Degrees from level, −45 … 45, from the reading on the screen's axes (x right, y up; at rest it points up).
 *  An iPhone reports both axes the other way round: the angle is the same, the turn by 180° drops out. */
WandLevel.angle = function (gx, gy) {
  if (!Number.isFinite(gx) || !Number.isFinite(gy) || (gx === 0 && gy === 0)) return null;
  const a = Math.atan2(gx, gy) * 180 / Math.PI;                 // 0 when upright and level
  let d = ((a % 90) + 90) % 90;                                  // the nearest of upright, on its side, upside down
  if (d > 45) d -= 90;
  return Math.round(d * 10) / 10;
};

/** "0,0°", "1,5°", "−2,0°" (Swiss comma; the sign of a minus, not a hyphen). */
WandLevel.say = function (d) {
  return `${d < 0 ? '−' : ''}${Math.abs(d).toFixed(1).replace('.', ',')}°`;
};

WandLevel._show = function (d) {
  const ov = document.getElementById('home-level');
  if (!ov || d === null) return;
  const lim = 10, x = Math.max(-lim, Math.min(lim, d)) / lim;    // the bubble runs to the end at 10°
  // The reading points up: a negative angle means the right side is lower, and the bubble goes to the higher side.
  ov.querySelector('.level-bubble').style.transform = `translateX(${(x * 110).toFixed(1)}px)`;
  ov.querySelector('.level-deg').textContent = WandLevel.say(d);
  const flat = Math.abs(d) <= 0.2;
  ov.classList.toggle('is-level', flat);
  ov.querySelector('.level-say').textContent = flat ? 'Gerade.' : d < 0 ? 'Rechts tiefer.' : 'Links tiefer.';
};

WandLevel._onMotion = function (e) {
  const g = e.accelerationIncludingGravity, d = g ? WandLevel.angle(g.x, g.y) : null;
  if (d === null) return;                                         // an event without figures is no sensor
  WandLevel._got = true;
  WandLevel._show(d);
};

WandLevel.open = async function () {
  if (document.getElementById('home-level')) return;
  // The browser asks for the sensor only now, after the tap (iPhone); elsewhere there is nothing to ask.
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    let r = 'denied';
    try { r = await DeviceMotionEvent.requestPermission(); } catch { /* refused or not from a tap */ }
    if (r !== 'granted') { WandImagePool._toast('Ohne Zugriff auf den Lagesensor geht die Wasserwaage nicht. Du kannst ihn in den Einstellungen des Browsers erlauben.'); return; }
  }
  const ov = document.createElement('div');
  ov.id = 'home-level'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'level-title');
  ov.innerHTML = `<div class="level-box">
    <h2 id="level-title">Wasserwaage</h2>
    <p class="level-hint">Halte das Handy an die Oberkante des Rahmens.</p>
    <div class="level-tube" aria-hidden="true"><span class="level-mark"></span><span class="level-bubble"></span></div>
    <p class="level-deg" aria-live="polite">…</p>
    <p class="level-say"></p>
    <button type="button" class="btn btn-primary level-done">Fertig</button></div>`;
  document.body.append(ov);
  ov.querySelector('.level-done').addEventListener('click', WandLevel.close);
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandLevel.close(); } });
  ov.querySelector('.level-done').focus({ preventScroll: true });
  WandLevel._got = false;
  addEventListener('devicemotion', WandLevel._onMotion);
  clearTimeout(WandLevel._wait);
  WandLevel._wait = setTimeout(() => {
    if (WandLevel._got || !document.getElementById('home-level')) return;
    WandLevel._none = true;
    WandLevel.close();
    WandImagePool._toast('Dieses Gerät hat keinen Lagesensor. Die Wasserwaage geht hier nicht.');
    if (WandHangMode.on()) WandHangMode.render('.is-main');       // without the button
  }, WandLevel.WAIT_MS);
};

WandLevel.close = function () {
  removeEventListener('devicemotion', WandLevel._onMotion);
  clearTimeout(WandLevel._wait);
  document.getElementById('home-level')?.remove();
  document.querySelector('#hang-mode [data-hang="level"]')?.focus({ preventScroll: true });
};
