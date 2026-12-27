(function () {
'use strict';
const T = {};
const root = document.documentElement;
const KEY = (window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.UI_TONE) || 'wandkomposition.ui.tone';
const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
T.on = () => root.dataset.app === 'home' && (!window.WandBrand || WandBrand.ours) && !root.hasAttribute('data-partner');
let held = null;                                                                   // a choice the storage refused: it holds until the page closes
T.get = function () {
if (held) return held;
let v = null;
try { v = localStorage.getItem(KEY); } catch (e) { /* private mode: like the device */ }
return v === 'light' || v === 'dark' ? v : 'device';
};
T.shown = function () {
if (!T.on()) return 'light';
const v = T.get();
return v === 'device' ? (media && media.matches ? 'dark' : 'light') : v;
};
T.set = function (v) {
const want = v === 'light' || v === 'dark' ? v : 'device';
try { if (want === 'device') localStorage.removeItem(KEY); else localStorage.setItem(KEY, want); held = null; } catch (e) { held = want; }
T.apply();
return T.shown();
};
T.apply = function () {
if (!T.on()) { delete root.dataset.tone; return; }
const dark = T.shown() === 'dark';
if (dark) root.dataset.tone = 'dark'; else delete root.dataset.tone;
const cs = getComputedStyle(root);
const bar = document.querySelector('meta[name="theme-color"]'), shell = cs.getPropertyValue('--shell').trim();
if (bar && shell) bar.setAttribute('content', shell);
const view = window.Wand3D && Wand3D.view;                       // the live 3D view only: a PDF builds its own, light one
if (view && view.scene && view.scene.background && view.scene.background.set) {
if (!view._groundLight) view._groundLight = '#' + view.scene.background.getHexString();
const board = cs.getPropertyValue('--board').trim();
view.scene.background.set(dark && board && !(view._model && view._model.row) ? board : view._groundLight);      // a row's floor and ceiling go on beyond its walls: a dark ground would stand between them as a black bar (DW-3)
if (view.renderOnce) view.renderOnce();
}
};
if (media) {
const again = () => T.apply();
if (media.addEventListener) media.addEventListener('change', again); else if (media.addListener) media.addListener(again);
}
window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { T.apply(); if (window.WandHome && WandHome.toneMark) WandHome.toneMark(); } });
window.WandTone = T;
T.apply();
})();
