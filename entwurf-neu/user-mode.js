window.WandUserMode = window.WandUserMode || {};
WandUserMode.MODE_SIMPLE = 'simple';
WandUserMode.MODE_PRO    = 'pro';
const _USER_MODE_LSKEY = (window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.UI_USER_MODE)
|| 'wandkomposition.ui.userMode';
const _DEFAULT_MODE    = WandUserMode.MODE_PRO;
WandUserMode.FEATURE_VISIBILITY = {
simple: {
imagePool:               true,
basicExports:            true,
advancedExports:         false,
blueprintExportOptions:  false,
frameLibrarySources:     false,
groupsPanel:             false,
layoutRulesPanel:        false,
advancedStaircase:       false,
drillPointDetails:       false,
materialList:            false,
projectChecklist:        false,
clientReview:            false,
debugLegacy:             false,
},
pro: {
imagePool:               true,
basicExports:            true,
advancedExports:         true,
blueprintExportOptions:  true,
frameLibrarySources:     true,
groupsPanel:             true,
layoutRulesPanel:        true,
advancedStaircase:       true,
drillPointDetails:       true,
materialList:            true,
projectChecklist:        true,
clientReview:            true,
debugLegacy:             false,
},
};
WandUserMode.getUserMode = function() {
try {
const raw = localStorage.getItem(_USER_MODE_LSKEY);
if (raw === WandUserMode.MODE_SIMPLE || raw === WandUserMode.MODE_PRO) return raw;
} catch (e) { /* ignore */ }
return _DEFAULT_MODE;
};
WandUserMode.setUserMode = function(mode) {
if (mode !== WandUserMode.MODE_SIMPLE && mode !== WandUserMode.MODE_PRO) return false;
try { localStorage.setItem(_USER_MODE_LSKEY, mode); return true; }
catch (e) { console.warn('[WandUserMode] localStorage write failed:', e); return false; }
};
WandUserMode.isSimpleMode = function() { return WandUserMode.getUserMode() === WandUserMode.MODE_SIMPLE; };
WandUserMode.isProMode    = function() { return WandUserMode.getUserMode() === WandUserMode.MODE_PRO; };
WandUserMode.shouldShowFeature = function(featureKey) {
const mode = WandUserMode.getUserMode();
const map  = WandUserMode.FEATURE_VISIBILITY[mode] || WandUserMode.FEATURE_VISIBILITY.pro;
if (Object.prototype.hasOwnProperty.call(map, featureKey)) return !!map[featureKey];
return mode === WandUserMode.MODE_PRO;
};
const _modeListeners = new Set();
WandUserMode.onChange = function(fn) {
if (typeof fn !== 'function') return () => {};
_modeListeners.add(fn);
return () => _modeListeners.delete(fn);
};
const _origSetUserMode = WandUserMode.setUserMode;
WandUserMode.setUserMode = function(mode) {
const before = WandUserMode.getUserMode();
const ok = _origSetUserMode(mode);
if (ok && before !== mode) {
for (const fn of _modeListeners) {
try { fn(mode, before); } catch (e) { console.warn('[WandUserMode] listener error', e); }
}
}
return ok;
};
