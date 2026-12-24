// Nokkou: die Werte der Marke (Entwurf, 24.12.2026, Fassung 2 nach der Prüfung).
// Nur Daten. entwurf-brandbook.html zeichnet alles daraus.
// Im Projekt stehen die Werte als CSS-Variablen (theme-home.css), von Hand gepflegt. Diese Datei zieht nicht ins Projekt um.
// stand: 'gebaut' = so steht es im Code (fe147c8). Alles andere ist ein Vorschlag. neu: true = ein einzelner Wert, den es noch nicht gibt.
// art: grund · text (4.5 zu 1) · gross (nur grosse Schrift, 3 zu 1) · linie (3 zu 1) · flaeche (trägt Schrift in der Farbe «mit») · schmuck (trägt nie eine Information)
window.NOKKOU_WERTE = {
  stand: '24.12.2026',
  fassung: 2,
  code: 'fe147c8',

  welten: [
    {
      id: 'werkzeug', name: 'Werkzeug', satz: 'Wo du an der Wand planst.',
      regel: 'Neutrales Grau und ein Blau. Die Farbe gehört den Bildern.',
      wo: ['Bilder-Seite', 'Blätter und Leiste', 'Menüs, Projekte, Export', 'Hinweise und Fragen, auch «Der Pass ist bald erhältlich»'],
      modi: ['hell', 'dunkel'], kurz: { hell: 'Hell', dunkel: 'Dunkel' },
      titel: { hell: 'Helles Gerät', dunkel: 'Dunkles Gerät' },
      stand: { hell: 'gebaut', dunkel: 'Vorschlag. Die App ist heute nur hell, Dunkel kommt mit «Dunkel nach dem Gerät».' },
      grund: 'card', text: 'ink',
      farben: [
        { id: 'shell', css: '--shell', name: 'Grund', hell: '#ececef', dunkel: '#1f1f20', art: 'grund', job: 'hinter Dialogen und beim Start' },
        { id: 'board', css: '--board', name: 'Brett', hell: '#d9d9dc', dunkel: '#1a1a1b', art: 'grund', job: 'Fläche um die Wand' },
        { id: 'card', css: '--card', name: 'Karte', hell: '#fbfbfc', dunkel: '#262627', art: 'grund', job: 'Kopf, Leiste, Blatt, Spalte' },
        { id: 'quiet', css: '--quiet', name: 'Ruhig', hell: '#f0f0f2', dunkel: '#343436', art: 'grund', job: 'Felder und zweiter Knopf' },
        { id: 'border', css: '--border', name: 'Trennlinie', hell: '#dedee2', dunkel: '#3b3b3e', art: 'schmuck', job: 'trennt Gruppen' },
        { id: 'ink', css: '--ink', name: 'Tinte', hell: '#19191b', dunkel: '#f0f0f1', art: 'text', auf: 'card', job: 'alles, was man liest' },
        { id: 'muted', css: '--text-muted', name: 'Leiser Text', hell: '#5c5c63', dunkel: '#a9a9ae', art: 'text', auf: 'quiet', job: 'Einheiten, Beschriftungen, Erklärungen' },
        { id: 'blue', css: '--blue', name: 'Blau', hell: '#3a3cf0', dunkel: '#7a8cff', art: 'text', auf: 'card', job: 'das Gewählte, Links, Fokus' },
        { id: 'fill', css: '--fill', neu: true, name: 'Blau als Fläche', hell: '#3a3cf0', dunkel: '#4f60f5', art: 'flaeche', mit: '#ffffff', job: 'der Hauptknopf. Heute dieselbe Variable wie Blau, im Dunkeln braucht sie einen eigenen Wert.' },
        { id: 'pick', css: '--pick', name: 'Grund des Gewählten', hell: '#ecedfe', dunkel: '#23264a', art: 'flaeche', mitId: 'blue', job: 'gewählte Option' }
      ]
    },
    {
      id: 'raum', name: 'Dein Raum', satz: 'Was schon gebaut ist.',
      regel: 'Immer der blaue Bauplan, auf hellen und dunklen Geräten.',
      wo: ['Einbauen', 'Masse', 'Decke', 'Farbe', 'Wände'],
      modi: ['immer'], titel: { immer: 'Immer' },
      stand: { immer: 'Entwurf freigegeben, noch nicht gebaut' },
      grund: 'blatt', text: 'text',
      farben: [
        { id: 'plan', name: 'Plan', immer: '#0e2851', art: 'grund', job: 'Fläche um die Wand' },
        { id: 'blatt', name: 'Blatt', immer: '#15346a', art: 'grund', job: 'Kopf, Blatt, Leiste' },
        { id: 'wand', name: 'Wand', immer: '#1b437f', art: 'grund', job: 'die Wand selbst' },
        { id: 'knopf', name: 'Knopf', immer: '#1c3e74', art: 'grund', job: 'Knöpfe und Felder' },
        { id: 'text', name: 'Weiss', immer: '#ffffff', art: 'text', auf: 'blatt', job: 'Schrift und Linien' },
        { id: 'leise', name: 'Leiser Text', immer: '#b9cbea', art: 'text', auf: 'knopf', job: 'Einheiten, Beschriftungen' },
        { id: 'wahl', name: 'Gewählte Option', immer: '#3e66a8', art: 'flaeche', mit: '#ffffff', job: 'der gewählte Reiter, die gewählte Auswahl' },
        { id: 'haupt', name: 'Hauptknopf', immer: '#ffffff', art: 'flaeche', mit: '#0f2c5c', job: '«Fertig», oben rechts' },
        { id: 'gelb', name: 'Gelb', immer: '#ffc93c', art: 'text', auf: 'wand', job: 'das gewählte Ding, seine Masslinien, der Fokus' },
        { id: 'hilf', name: 'Hilfslinie', immer: '#ff9f87', art: 'linie', auf: 'wand', job: 'Linien beim Einrasten' }
      ]
    },
    {
      id: 'aufhaengen', name: 'Aufhängen', satz: 'Wo du mit Meter und Bohrer an der Wand stehst.',
      regel: 'Immer dunkel, auf jedem Gerät. Zwei Farben für die zwei Richtungen, eine für Stopp.',
      wo: ['die Schritte von «Aufhängen»', 'die Wasserwaage'],
      modi: ['heute', 'gruen'], kurz: { heute: 'Heute', gruen: 'Grün' },
      titel: { heute: 'Heute', gruen: 'Dunkelgrün' },
      stand: { heute: 'gebaut', gruen: 'Vorschlag, noch offen' },
      grund: 'grund', text: 'text',
      farben: [
        { id: 'grund', name: 'Grund', heute: '#19191b', gruen: '#0a1710', art: 'grund', job: 'der ganze Bildschirm' },
        { id: 'tafel', name: 'Tafel', heute: '#1f2026', gruen: '#12472f', art: 'grund', job: 'Knöpfe und Karten' },
        { id: 'wand', name: 'Wand', heute: '#26272e', gruen: '#10301f', art: 'grund', job: 'die Wand in der Zeichnung' },
        { id: 'text', name: 'Schrift', heute: '#ffffff', gruen: '#f3eee1', art: 'text', auf: 'grund', job: 'Titel und Sätze' },
        { id: 'leise', name: 'Leiser Text', heute: '#b3b6c1', gruen: '#b9c9bf', art: 'text', auf: 'tafel', job: 'Schritte, Erklärungen' },
        { id: 'waag', name: 'Waagrecht', heute: '#ffc93c', gruen: '#f08bb4', art: 'text', auf: 'grund', job: 'Zahl und Linie von der Seite' },
        { id: 'senk', name: 'Senkrecht', heute: '#a5aaff', gruen: '#f3eee1', art: 'text', auf: 'grund', job: { heute: 'Zahl und Linie vom Boden', gruen: 'Zahl und Linie vom Boden. Sie hätte hier die Farbe der Schrift.' } },
        { id: 'stopp', name: 'Stopp', heute: '#ff5a36', gruen: '#f04e2e', art: 'flaeche', mit: { heute: '#19191b', gruen: '#141414' }, job: '«Hier nicht bohren.»' },
        { id: 'haupt', name: 'Hauptknopf', heute: '#ffffff', gruen: '#f3eee1', art: 'flaeche', mit: { heute: '#19191b', gruen: '#12472f' }, job: '«Hängt», «Stimmt», «Fertig»' }
      ]
    },
    {
      id: 'marke', name: 'Marke', satz: 'Wo Nokkou dich anspricht.',
      regel: 'Die Farben des Zeichens. Höchstens ein Wort in der kursiven Schrift. Immer ein ganzer Bildschirm, nie ein Blatt über der Wand.',
      wo: ['Startseite und Partner-Seite', 'Begrüssung beim ersten Start', 'Preise', 'Schluss von «Aufhängen», wenn alles hängt', 'Kopf der gedruckten Seiten und des Teilen-Bilds'],
      modi: ['hell', 'dunkel'], kurz: { hell: 'Hell', dunkel: 'Grün' },
      titel: { hell: 'Auf Weiss und Hellrosa', dunkel: 'Auf Dunkelgrün' },
      stand: { hell: 'Vorschlag. Das Zeichen und seine Farben sind entschieden, die Seiten haben sie noch nicht.', dunkel: 'Vorschlag, für den Schluss von «Aufhängen»' },
      grund: 'grund', text: 'gruen',
      farben: [
        { id: 'grund', name: 'Grund', hell: '#ffffff', dunkel: '#12472f', art: 'grund', job: 'die Seite' },
        { id: 'hellrosa', name: 'Hellrosa', hell: '#f8d3df', nur: 'hell', art: 'grund', job: 'ruhige Karte, Wand im Startbild' },
        { id: 'gruen', name: 'Text', hell: '#12472f', dunkel: '#f3eee1', art: 'text', auf: 'grund', job: 'Dunkelgrün; auf Grün cremeweiss' },
        { id: 'leise', name: 'Leiser Text', hell: '#44604f', dunkel: '#c5d3c9', art: 'text', auf: { hell: 'hellrosa', dunkel: 'grund' }, job: 'Erklärungen' },
        { id: 'knopf', name: 'Hauptknopf', hell: '#12472f', dunkel: '#f3eee1', art: 'flaeche', mit: { hell: '#ffffff', dunkel: '#12472f' }, job: 'eine Handlung je Bildschirm' },
        { id: 'satz', name: 'Grosser Satz', hell: '#12472f', dunkel: '#f08bb4', art: 'gross', auf: { hell: 'hellrosa', dunkel: 'grund' }, job: 'der eine Satz mit dem kursiven Wort' },
        { id: 'rosa', name: 'Rosa', hell: '#f08bb4', dunkel: '#f08bb4', art: 'flaeche', mit: { hell: '#12472f', dunkel: '#12472f' }, job: 'laute Karte' },
        { id: 'rot', name: 'Rot', hell: '#f04e2e', dunkel: '#f04e2e', art: 'flaeche', mit: { hell: '#141414', dunkel: '#141414' }, job: 'laute Karte, nur mit fast schwarzer Schrift' },
        { id: 'messing', name: 'Messing', hell: '#c8923e', dunkel: '#c8923e', art: 'schmuck', job: 'Boden im Startbild, feine Linie' }
      ]
    }
  ],

  // Meldungen im Werkzeug. Zwei sind neutral, zwei haben eine Farbe.
  meldungen: [
    { name: 'Rückmeldung', bild: 'check', aktion: 'Rückgängig', text: { hell: '#ffffff', dunkel: '#19191b' }, grund: { hell: '#19191b', dunkel: '#f0f0f1' }, satz: 'Bild gelöscht.', wann: 'nach jeder Handlung, die man zurücknehmen kann', stand: { hell: 'gebaut', dunkel: 'Vorschlag' } },
    { name: 'Hinweis', bild: 'info', text: { hell: '#19191b', dunkel: '#f0f0f1' }, grund: { hell: '#f0f0f2', dunkel: '#343436' }, satz: 'Halte ein Bild gedrückt, dann kannst du es ziehen.', wann: 'erklärt etwas und bleibt stehen', stand: { hell: 'Vorschlag', dunkel: 'Vorschlag' } },
    { name: 'Achtung', bild: 'warning', text: { hell: '#7a4f00', dunkel: '#ffd98a' }, grund: { hell: '#fff0cc', dunkel: '#3a2b08' }, satz: 'Hier läuft oft ein Kabel. Prüfe die Stelle, bevor du bohrst.', wann: 'etwas ist offen oder braucht Vorsicht', stand: { hell: 'gebaut', dunkel: 'Vorschlag' } },
    { name: 'Fehler', bild: 'close', text: { hell: '#b3261e', dunkel: '#ffb3a8' }, grund: { hell: '#ffe9e4', dunkel: '#3b1512' }, satz: 'Das Bild konnte nicht gelesen werden. Wähle ein JPG oder PNG.', wann: 'etwas ist nicht gegangen', stand: { hell: 'Vorschlag', dunkel: 'Vorschlag' } }
  ],
  meldungRegeln: [
    'Erfolg hat keine eigene Farbe. «Gespeichert» ist eine Rückmeldung. Wenn wirklich etwas fertig ist, spricht die Marke.',
    'Ein Fehler in einem Feld steht als rote Schrift direkt darunter, ohne Fläche. So ist es gebaut.',
    'Löschen ist rote Schrift ohne Fläche (#b3261e).'
  ],

  zeichenNeu: { info: ['M4 4h16v16H4z', 'M10.9 7.3h2.2v2.2h-2.2zM10.9 10.9h2.2v5.8h-2.2z'] },

  // Was auf der Wand liegt. Die Farbe der Wand wählt der Benutzer frei.
  wand: {
    farben: [['Helle Wand', '#f5f3ee'], ['Schiefer', '#4a5560'], ['Blau', '#3a3cf0'], ['Schwarz', '#141414']],
    regeln: [
      { t: 'Masslinie: dunkel mit hellem Rand.', st: 'gebaut' },
      { t: 'Zahl: immer in einem weissen Schild.', st: 'gebaut' },
      { t: 'Auswahl: blauer Ring mit weissem Rand aussen. Heute verschwindet der Ring auf einer blauen Wand.', st: 'Vorschlag' },
      { t: 'Name und Grösse im leeren Rahmen: dunkel auf heller Wand, hell auf dunkler. Heute verschwinden sie auf einer dunklen Wand.', st: 'Vorschlag' },
      { t: 'Bohrpunkt: gemessen rot und durchgezogen, angenommen bernsteinfarben und gestrichelt.', st: 'gebaut' },
      { t: 'Bohrpunkt mit hellem Rand, damit er auch auf einer roten Wand zu sehen ist.', st: 'Vorschlag' }
    ]
  },

  nie: [
    'Nie eine Markenfarbe neben Bildern, an denen jemand arbeitet.',
    'Nie die Farbe allein. Zu jeder Meldung gehören ein Zeichen und ein Satz.',
    'Nie grüne oder weisse Schrift auf Rot (2.96 und 3.60 zu 1). Auf Rot steht fast schwarze Schrift.',
    'Nie Schrift auf Messing (3.88 zu 1).',
    'Nie etwas ohne hellen Rand oder eigenen Grund auf die Wand legen.',
    'Im Werkzeug bedeutet Rot immer Fehler oder Löschen. Nie Schmuck.'
  ],

  schrift: {
    familie: 'Onest', kursiv: 'Bodoni Moda',
    gewichte: [{ wert: 400, job: 'Text' }, { wert: 500, job: 'was führt: Knöpfe, Reiter, Zahlen' }, { wert: 600, job: 'Titel' }],
    gewichtNotiz: 'Die App nennt heute zwei Gewichte, 400 und 500. Zehn neuere Titel sind trotzdem 600. Vorschlag: 600 gilt, aber nur für Titel.',
    werkzeug: [
      { px: 12, css: '--fs-xs', name: 'Beschriftung', job: 'unter einem Symbol, Einheiten', probe: 'Rahmen' },
      { px: 13, css: '--fs-sm', name: 'Eng', job: 'nur wo vier Dinge nebeneinander auf ein Handy müssen', probe: 'Verbunden · Abstände · Bildmitte' },
      { px: 14, css: '--fs-md', name: 'Text', job: 'Sätze und Knöpfe', probe: 'Zwei Bilder sind verbunden.' },
      { px: 16, css: '--fs-lg', name: 'Feld', job: 'alles, in das man tippt', probe: '171.5' },
      { px: 18, neu: true, name: 'Titel', job: 'Titel eines Blatts oder einer Gruppe', probe: 'Abstände', w: 600 },
      { px: 22, css: '--fs-xl', name: 'Zahl', job: 'die Zahl, um die es gerade geht', probe: '268 cm', w: 500 },
      { px: 32, bis: 44, groesse: 'clamp(32px, 9vw, 44px)', name: 'Grosser Titel', job: 'einer je Bildschirm; wächst mit der Breite', probe: 'Wie gross ist deine Wand?', w: 600 }
    ],
    aufhaengen: [
      { px: 15, name: 'Schritt', job: 'wo man gerade ist', probe: 'Messen · Bohren · Hängen' },
      { px: 17, name: 'Text', job: 'Sätze und Knöpfe', probe: 'Miss von der linken Wand.' },
      { px: 20, name: 'Hauptknopf', job: 'die eine Handlung', probe: 'Hängt', w: 500 },
      { px: 28, name: 'Titel', job: 'was jetzt gilt', probe: 'Alles hängt.', w: 500 },
      { px: 46, bis: 88, groesse: 'clamp(46px, min(17vw, 9.5dvh), 88px)', name: 'Zahl', job: 'von der Leiter gelesen; wächst mit dem Bildschirm', probe: '112.5', w: 500, farbe: '#ffc93c', tab: false, eng: '-.04em' }
    ],
    marke: [
      { px: 15, name: 'Klein', job: 'Zusätze unter einem Knopf', probe: 'Ohne Konto, direkt im Browser.' },
      { px: 17, name: 'Text', job: 'Absätze', probe: 'Stell deine Bilder über dein Sofa, in echten Massen.' },
      { px: 20, name: 'Vorspann', job: 'der erste Absatz', probe: 'Danach zeigt dir Nokkou, wo jedes Loch hinkommt.' },
      { px: 34, groesse: 'clamp(26px, 5vw, 34px)', name: 'Überschrift', job: 'je Abschnitt', probe: 'Vom leeren Zimmer zur Wand', w: 500 },
      { px: 48, groesse: 'clamp(28px, 6vw, 48px)', name: 'Grosser Satz', job: 'einmal je Seite, ein Wort darf kursiv sein', probe: 'Erst hier. Dann an die Wand.', w: 500, kursiv: 'Dann' }
    ],
    zahl: [
      { t: 'Gewicht 500, Ziffern gleich breit.', st: 'gebaut' },
      { t: 'Die Einheit steht dahinter, kleiner und leiser. Heute nur beim Aufhängen.', st: 'Vorschlag' },
      { t: 'Dezimalstellen mit Punkt, wie die App sie heute zeigt: 171.5 cm. Felder nehmen auch 171,5 an.', st: 'gebaut' },
      { t: 'Keine Null am Ende: 60 cm, nicht 60.0 cm.', st: 'gebaut' },
      { t: 'An der Wand steht jede Zahl in einem Schild.', st: 'gebaut' }
    ]
  },

  ecken: [
    { px: 0, name: 'Eckig', job: 'was an der Wand hängt oder steht; Leisten am Rand des Bildschirms' },
    { px: 6, name: 'Klein', job: 'das Innere eines Knopfs, kleine Marken' },
    { px: 10, name: 'Bedienung', job: 'Knöpfe, Felder, Reiter. Heute 8 bis 13.' },
    { px: 14, name: 'Karte', job: 'Karten, Gruppen, Dialoge. Heute 14 und 16.' },
    { px: 22, name: 'Blatt', job: 'Blätter oben, schwebende Leisten. Heute 20 bis 26.' },
    { px: 999, name: 'Rund', job: 'runde Knöpfe, Farbtupfer, Schalter' }
  ],
  eckenRegeln: [
    'Ein Bild ist auch als kleines Vorschaubild eckig. Rund ist es nur, wenn jemand es so gewählt hat.',
    'Ein Farbtupfer ist rund, damit er nicht wie ein Kästchen zum Ankreuzen aussieht.'
  ],
  ringe: [
    { name: 'Gewählt', css: 'inset 0 0 0 1.5px #3a3cf0', grund: '#ecedfe', job: 'die gewählte Option: Ring und hellblauer Grund', st: 'gebaut' },
    { name: 'Fokus', umriss: '2px solid #3a3cf0', job: 'wo die Tastatur steht: Ring mit etwas Abstand', st: 'gebaut' }
  ],
  schatten: [
    { name: 'Liegt', css: '0 1px 2px #00000022', job: 'Karte auf dem Brett, die Wand' },
    { name: 'Schwebt', css: '0 6px 16px #00000026', job: 'Werkzeuge über der Wand, Menü' },
    { name: 'Blatt', css: '0 10px 30px #00000033', job: 'Blatt und Dialog' },
    { name: 'Angehoben', css: '0 14px 34px #00000038', job: 'ein Bild, das man gerade zieht' }
  ],
  abstand: [4, 8, 12, 16, 20, 24, 32],

  bewegung: [
    { name: 'Schnell', ms: 120, kurve: 'cubic-bezier(.2,0,0,1)', job: 'was auf eine Berührung antwortet' },
    { name: 'Normal', ms: 220, kurve: 'cubic-bezier(.2,0,0,1)', job: 'was erscheint oder geht' },
    { name: 'Federnd', ms: 300, kurve: 'linear(0, 0.12 4%, 0.43 12%, 0.79 22%, 1.03 33%, 1.08 41%, 1.06 50%, 1.01 63%, 0.995 78%, 1)', job: 'was landet, mit einem kleinen Überschwingen' },
    { name: 'Gleiten', ms: 460, kurve: 'cubic-bezier(.2,0,0,1)', job: 'was den Platz wechselt oder dem Finger folgt' }
  ],

  sprache: {
    regeln: [
      'Du, nie Sie.',
      'Kurze, ganze Sätze. Ein Gedanke je Satz.',
      'Ein Knopf sagt, was er tut, und womit: «Bild hinzufügen», «Plan drucken». Nie «OK».',
      'Zahlen stehen mit ihrer Einheit.',
      'Ein Wort je Ding, überall dasselbe.',
      'Keine Ausrufezeichen, keine Emojis, kein Fachwort ohne Erklärung.',
      'Schweizer Schreibweise: gross, Masse, heisst.',
      'Jedes Ding wird auf einem Bildschirm einmal gesagt.'
    ],
    paare: [
      { so: 'Bild hinzufügen', nicht: 'OK', warum: 'Der Knopf sagt, was passiert.' },
      { so: 'Die Wand ist nur 240 cm hoch. Gib höchstens 240 ein.', nicht: 'Ungültiger Wert!', warum: 'Was ist passiert, was hilft.' },
      { so: 'Alles hängt.', nicht: 'Glückwunsch, du hast es geschafft!', warum: 'Ruhig. Das Ergebnis spricht.' },
      { so: '268 cm', nicht: '268', warum: 'Eine Zahl ohne Einheit ist nur eine Annahme.' },
      { so: 'Noch keine Bilder. Wähle eines aus deinen Fotos.', nicht: 'Keine Daten vorhanden', warum: 'Ein leerer Ort sagt, wie es weitergeht.' }
    ],
    woerter: [
      { wort: 'Wand', nicht: 'Layout, Canvas, Arbeitsfläche', schon: true },
      { wort: 'Deine Bilder', nicht: 'Bildpool, Assets', schon: true },
      { wort: 'Idee', nicht: 'Variante, Version', schon: true },
      { wort: 'Rahmen', nicht: 'Frame' },
      { wort: 'Dein Raum', nicht: 'Raumeinstellungen, Zonen' },
      { wort: 'Aufhängen', nicht: 'Bohr-Guide, Montage' },
      { wort: 'Fokus', nicht: 'Lupe, Zoom-Modus' }
    ]
  },

  preise: [['1 Monat', 'CHF 9', '#f08bb4', '#12472f'], ['2 Monate', 'CHF 15', '#f04e2e', '#141414'], ['3 Monate', 'CHF 19', '#12472f', '#f3eee1']],

  partner: {
    darf: ['Name und Zeichen', 'die eine Farbe des Werkzeugs (heute Blau) und die Schrift darauf, geprüft auf Kontrast'],
    bleibt: ['der Aufbau', 'Schrift und Stufen', 'Symbole', 'Bewegung', 'Sprache', 'die Farben für Achtung, Fehler, Stopp und Bohrpunkt', 'das Blau von «Dein Raum»'],
    offen: ['Wie der Schluss bei einem Partner aussieht. Vorschlag: sein Zeichen auf dunklem, neutralem Grund.', 'Heute darf ein Partner auch Rot und Gelb ersetzen. Beide warnen beim Aufhängen und im Bohrplan.']
  },

  quelle: [
    'Die Werte stehen als CSS-Variablen im Projekt. Niemand tippt sie ein zweites Mal ab.',
    'Die Regeln in Worten stehen in docs/DESIGN.md. Diese Seite zeigt dasselbe als Bild.',
    'Zwei Tests halten es fest: Die Kopie in brand.js stimmt mit dem CSS überein. Und die Zahl der festen Werte darf nur sinken.',
    'Keine neue Datei mit Werten, kein Generator. Erst wenn die PDFs es wirklich brauchen.'
  ],
  weg: [
    { wann: 'Jetzt', was: 'Neue Regeln im Studio-Look schreiben Farben, Grössen und Ecken als Variablen, auch wenn ein Wert noch vorläufig ist. Dazu die zwei Tests. Am Bildschirm ändert sich nichts.' },
    { wann: 'Mit «Dunkel nach dem Gerät»', was: 'Jede Farbe des Werkzeugs wird eine Rolle mit einem Paar für hell und dunkel. Vorher ein Prüflauf im dunklen Modus.' },
    { wann: 'Mit «Bilder ziehen»', was: 'Die Regel «Auf der Wand»: heller Rand um Auswahlring und Bohrpunkt, die Schrift im leeren Rahmen wechselt mit der Wand.' },
    { wann: 'Mit dem neuen Start', was: 'Begrüssung mit Schriftzug und grünem Knopf. Die vier bunten Knöpfe und die Frage nach dem Material fallen weg, wie im freigegebenen Entwurf.' },
    { wann: 'Mit «Aufhängen»', was: 'Der Schluss «Alles hängt» bekommt das Zeichen und den Satz in der kursiven Schrift, und das Bohrkreuz bekommt eine Form. Ob das ganze Aufhängen dunkelgrün wird, ist offen.' },
    { wann: 'Bildschirm für Bildschirm', was: 'Schrift, Ecken und Abstände ziehen um, wenn ein Auftrag den Bildschirm sowieso neu baut: Dein Raum, Ziehen an Ecken und Zahlen, die vier Orte, Poster.' },
    { wann: 'Mit der Startseite', was: 'Startseite, Partner-Seite und Preise bekommen die Farben des Zeichens und neue Bilder der App.' },
    { wann: 'Am Schluss', was: 'Ein Durchgang für den Rest, wenn «Alle Einstellungen» aufgelöst ist.' }
  ],

  // Gezählt am Stand fe147c8 in theme-home.css, wenn nichts anderes steht. Zuhause lädt zuerst style.css, dann theme-home.css.
  heute: [
    { was: 'Schriftgrössen', ist: '21 feste Grössen an 210 Stellen. Fünf Stufen gibt es schon als Variablen: 12, 13, 14, 16, 22.', soll: 'die Stufen dieser Seite, als Variablen', wo: 'theme-home.css' },
    { was: 'Gewichte', ist: 'die Regel nennt 400 und 500, zehn neuere Titel sind 600', soll: 'drei Gewichte, 600 nur für Titel', wo: 'theme-home.css' },
    { was: 'Ecken', ist: 'über 20 Werte an 126 Stellen, am häufigsten 10, 14, 16 und 12', soll: '6 Stufen', wo: 'theme-home.css' },
    { was: 'Schatten', ist: '10 verschiedene Schatten für die Höhe', soll: '4', wo: 'theme-home.css' },
    { was: 'Abstände', ist: 'die sieben Schritte stehen 116 Mal in der ersten Hälfte der Datei und 6 Mal in der zweiten', soll: 'überall die sieben Schritte', wo: 'theme-home.css' },
    { was: 'Farbwerte', ist: '55 verschiedene Werte im CSS, dazu rund 300 Zeilen mit Farben in den Skripten (Wand, PDF, 3D)', soll: 'Rollen mit einem Paar für hell und dunkel', wo: 'theme-home.css, app.js, export-plan.js und weitere' },
    { was: 'Rot', ist: 'fünf Töne: #ff5a36, #b3261e, #c22a12, #d6321f und #e63946', soll: 'Fehlerrot, Stopp und Bohrpunkt als drei benannte Rollen', wo: 'theme-home.css, app.js' },
    { was: 'Blau', ist: 'fünf Töne: #3a3cf0, #2a2bd0, #2b3bff, #2b2bff und #4361ee', soll: 'eines je Modus, dazu ein dunkleres beim Überfahren', wo: 'theme-home.css, brand.js, app.js' },
    { was: 'Hauptknopf beim Überfahren', ist: 'wird dunkelgrau (#34343c), ein Rest von früher', soll: 'dunkleres Blau (#2a2bd0)', wo: 'theme-home.css, Zeile 106' },
    { was: 'Gewähltes', ist: 'teils Blau, teils Schwarz (Reiter im Blatt eines Bildes)', soll: 'Blau', wo: 'theme-home.css' },
    { was: 'Auf dunkler Wand', ist: 'Name und Grösse leerer Rahmen verschwinden; auf einer blauen Wand verschwindet der Auswahlring', soll: 'heller Rand, Schrift wechselt mit der Wand', wo: 'app.js' },
    { was: 'Bohrkreuz', ist: 'zwei Formen: Kreis mit Kreuz an der Wand, hellblaues Schild mit Kreuz beim Aufhängen', soll: 'eine Form', wo: 'app.js, hang-mode.js' },
    { was: 'Erster Start', ist: 'noch die alte Seite, mit vier bunten Knöpfen und der Frage nach dem Material', soll: 'der freigegebene Entwurf: Begrüssung, dann die Wand', wo: 'home-first.js' },
    { was: 'Druck', ist: 'das PDF druckt Blau #2b2bff und Schwarz #0c0c0f, der Bildschirm zeigt #3a3cf0 und #19191b', soll: 'in Zuhause dieselben Werte. Galerie und Profi-Planer bleiben, wie sie sind.', wo: 'brand.js, export-plan.js' },
    { was: 'Name im Menü', ist: 'in der Schrift Onest getippt', soll: 'der Schriftzug als Bild', wo: 'home-ui.js, Menü «Mehr»' },
    { was: 'Startseite', ist: 'Wand #f6d9d6, Sofa #2d6a4f, Boden #d9a441; Karten und Preise in Rot, Blau, Gelb', soll: 'Hellrosa #f8d3df, Dunkelgrün #12472f, Messing #c8923e; Karten und Preise in den Farben des Zeichens', wo: 'start.css, start.html' },
    { was: 'Partner-Seite', ist: 'Gelb, Rot, Blau', soll: 'die Farben des Zeichens', wo: 'partner.html' },
    { was: 'Zeichen für Hinweis', ist: 'fehlt im Satz der 66 Symbole', soll: 'ein Zeichen, gebaut wie das für Achtung', wo: 'design/icons/icons.json' }
  ]
};
