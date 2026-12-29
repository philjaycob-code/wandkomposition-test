// ============================================================
// WANDKOMPOSITION — The words of Zuhause
// ============================================================
// People at home have ideas and pictures, not variants, layouts and a pool.
// index.html and galerie.html keep the trade's words; zuhause.html and
// gratis.html say it the way the start cards do (docs/DESIGN.md, "Words").
//
//   page texts    changed once, here, while the page is still as written:
//                 this file runs before anything a user typed is shown
//   later texts   WandWords.say('… Variante …') around OUR sentence, before
//                 a name is put in: WandWords.say('Variante') + name, never
//                 WandWords.say(`Variante ${name}`)
// ============================================================

window.WandWords = {};

// Longest first: a phrase with its little words, then the bare word. Every pair keeps gender and case.
WandWords.HOME = [
  ['Kopie des aktuellen Layouts als neue Variante', 'Kopie deiner Wand als neue Idee'],
  ['Kopie des bisherigen Layouts', 'eine Kopie zum Weiterprobieren'],
  ['Trotzdem aus dem Bildpool löschen', 'Trotzdem aus deinen Bildern löschen'],
  ['Bilder im Bildpool bleiben erhalten', 'das Bild bleibt in deinen Bildern'],
  ['bleibt im Bildpool erhalten', 'bleibt in deinen Bildern'],
  ['Bild wählen oder aus Bildpool ziehen', 'Bild wählen oder aus deinen Bildern ziehen'],
  ['Bild aus Bildpool', 'Aus deinen Bildern'],
  ['aus dem Bildpool', 'aus deinen Bildern'], ['Aus dem Bildpool', 'Aus deinen Bildern'], ['Aus Bildpool', 'Aus deinen Bildern'],
  ['in den Bildpool legen', 'zu deinen Bildern legen'], ['im Bildpool', 'in deinen Bildern'],
  ['Bildpool öffnen', 'Deine Bilder öffnen'], ['Bildpool Aktionen', 'Was mit diesem Bild'],
  ['Rahmentypen und Bildpool', 'Rahmentypen und deine Bilder'], ['Bildpool', 'Deine Bilder'],
  ['Layout-Prüfung', 'Prüfung'], ['Layout-Hilfen', 'Hilfen'], ['Layout-Regeln', 'Regeln'], ['Layout-Regel', 'Regel'], ['Layout-Warnungen', 'Warnungen'],
  ['Varianten', 'Ideen'], ['Variante', 'Idee'],
];

WandWords.home = document.documentElement.dataset.app === 'home';

/** One of OUR sentences in the words of this app. */
WandWords.say = text => (WandWords.home ? WandWords.HOME.reduce((s, [a, b]) => s.split(a).join(b), text) : text);

(function applyWords() {
  if (!WandWords.home) return;
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    if (n.parentNode.closest('script, style')) continue;
    const said = WandWords.say(n.nodeValue);
    if (said !== n.nodeValue) n.nodeValue = said;
  }
  for (const a of ['title', 'aria-label', 'placeholder']) for (const el of document.querySelectorAll(`[${a}]`)) {
    const said = WandWords.say(el.getAttribute(a));
    if (said !== el.getAttribute(a)) el.setAttribute(a, said);
  }
})();
