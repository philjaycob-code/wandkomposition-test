// ============================================================
// WANDKOMPOSITION — Free tier ("Gratis") and its limits
// ============================================================
// The free tier is a PAGE: gratis.html, generated from index.html by
// tools/build_apps.py, carries <html data-plan="free">. Every other page
// has no data-plan and no limits — all functions below then say yes.
// Owner's decisions and values: docs/PRODUCT_PLAN.md.
//
// Rules:
//   - Locked things stay visible; using one opens a short explanation.
//   - A limit never destroys work: the action is refused, nothing is
//     deleted or cut. A bigger project from elsewhere opens completely.
//   - Saving, and exporting the project file / backup, is never limited.
//
// This runs in the browser and can be bypassed. What must really be safe
// is checked on the server once accounts exist.
// ============================================================

window.WandPlan = window.WandPlan || {};

WandPlan.FREE = {
  frames: 9,
  wallWidthCm: 500,
  wallHeightCm: 300,
  projects: 1,
  templates: ['row-3', 'anchor-stack-3', 'grid-2x2', 'centre-line-row-5', 'grid-2x3', 'salon-7', 'mosaic-8', 'grid-3x3'],
};

WandPlan.isFree = () => document.documentElement.dataset.plan === 'free';

/** May the mode "Aufhängen" open? Only a question, opens nothing; the server's answer goes here later. */
WandPlan.canHang = () => !WandPlan.isFree();

/** What the dialog says, per limit. */
WandPlan.TEXT = {
  frames: () => ['Mehr als 9 Bilder', `Gratis hat eine Wand Platz für ${WandPlan.FREE.frames} Bilder. Mit dem Pass platzierst du so viele, wie du willst.`],
  wall: () => ['Grössere Wand', `Gratis planst du Wände bis ${WandUnits.formatLength(WandPlan.FREE.wallWidthCm, 0)} Breite und ${WandUnits.formatLength(WandPlan.FREE.wallHeightCm, 0)} Höhe. Mit dem Pass gibt es diese Grenze nicht.`],
  walls: () => ['Mehrere Wände und Räume', 'Gratis planst du eine Wand. Mit dem Pass planst du die ganze Wohnung, Raum für Raum.'],
  variants: () => [WandWords.say('Varianten vergleichen'), 'Mit dem Pass probierst du mehrere Ideen für dieselbe Wand und vergleichst sie gross nebeneinander.'],
  templates: () => ['Diese Vorlage', `Gratis gibt es ${WandPlan.FREE.templates.length} Vorlagen. Mit dem Pass nutzt du alle ${window.WandTemplates ? WandTemplates.LIST.length : ''}, bis 15 Bilder.`],
  images: () => ['Deine eigenen Bilder', 'Mit dem Pass siehst du deine eigenen Fotos an deiner Wand. Gratis stehen dir die Motive aus Museen offen.'],
  export: () => ['Vom Plan an die Wand', 'Mit dem Pass bekommst du den Plan, die Bohrtabelle und eine Schablone in Originalgrösse für die Druckerei. Alle Masse siehst du auch gratis am Bildschirm.'],
  hang: () => ['Schritt für Schritt aufhängen', 'Mit dem Pass führt dich die App an der Wand: anzeichnen, kontrollieren, bohren. Alle Masse siehst du auch gratis am Bildschirm.'],
  projects: () => ['Mehrere Projekte', 'Gratis hast du ein Projekt. Mit dem Pass legst du beliebig viele an. Für einen Neuanfang kannst du das bestehende unter „Projekte“ löschen.'],
};

/** Refuse: explain, change nothing. Always returns false. */
WandPlan.refuse = function (kind) {
  if (window.WandEvents) WandEvents.track('limit.shown', { kind });
  if (window.WandOrt && WandOrt.pass && WandOrt.pass(kind)) return false;      // Zuhause, Gratis: a page of the sheet, unless something lies over it
  const [title, text] = WandPlan.TEXT[kind]();
  document.getElementById('pass-title').textContent = title;
  document.getElementById('pass-text').textContent = text;
  document.getElementById('pass-overlay').style.display = 'flex';
  return false;
};

/** Features that are locked as a whole: walls, variants, images, export. */
WandPlan.allow = kind => !WandPlan.isFree() || WandPlan.refuse(kind);

/** May `add` more pictures go on the open wall? (`replace`: instead of the present ones) */
WandPlan.allowFrames = function (add, replace) {
  const total = (replace ? 0 : state.frames.length) + add;
  return !WandPlan.isFree() || total <= WandPlan.FREE.frames || WandPlan.refuse('frames');
};

/** A wall may always shrink, also one that is already over the limit. */
WandPlan.allowWallSize = function (width, height) {
  const f = WandPlan.FREE, w = state.wall;
  const ok = width <= Math.max(f.wallWidthCm, w.width) && height <= Math.max(f.wallHeightCm, w.height);
  return !WandPlan.isFree() || ok || WandPlan.refuse('wall');
};

WandPlan.hasTemplate = id => !WandPlan.isFree() || WandPlan.FREE.templates.includes(id) || /^stairs-\d$/.test(id);      // up a stair: part of the stair, free like it
WandPlan.allowTemplate = id => WandPlan.hasTemplate(id) || WandPlan.refuse('templates');

/** Another project next to the saved ones? */
WandPlan.allowNewProject = function () {
  return !WandPlan.isFree() || WandProjects.getProjectIndex().length < WandPlan.FREE.projects || WandPlan.refuse('projects');
};

(function initPlan() {
  document.getElementById('btn-pass-close')?.addEventListener('click', () => {
    document.getElementById('pass-overlay').style.display = 'none';
  });
})();
