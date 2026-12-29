// Das eine Verzeichnis: jede Funktion hat genau ein Zuhause. Blätter, volle Listen und die Suche entstehen daraus.
// Zeile: Name ; Nummern im Bestand ; Bedienung (c: Auswahl, * = heute; n: Zahl; s: Schalter; a: Handlung; i: Erklärung; k: Kacheln) ; andere Wörter
window.ORTE = {
'bild': ['Bild', 'Direkt', `
Fokus ; b78 ; a ; gross zeigen heranholen
Umbenennen ; b29 ; a ; name titel
Kopie ; b61 ; a ; duplizieren verdoppeln
Sperren ; b54 b42 ; s:0 ; fest schloss
Verschieben ; b24 b23 b58 ; i:Bild ziehen oder Lage ; bewegen
Löschen ; b62 ; a ; entfernen weg`],
'bild/tauschen': ['Bild', 'Tauschen', `
Deine Bilder ; b25 b27 ; k:pool ; ersetzen wechseln foto
Museum ; b26 ; k:museum ; kunst werk
Neues Foto ; b27 ; a ; hochladen eigenes
Ausschnitt ; b40 ; c:Füllen*,Einpassen,Zuschneiden ; zuschneiden beschneiden crop
Herausnehmen ; b28 ; a ; leerer rahmen`],
'bild/rahmen': ['Bild', 'Rahmen', `
Farbe ; b30 b31 ; c:Schwarz,Eiche*,Weiss,Eigene ; rahmenfarbe leiste holz
Breite der Leiste ; b32 ; n:2 cm ; dick schmal rahmenbreite
Passepartout ; b33 b31 ; c:Ohne,Weiss*,Creme,Schwarz,Eigene ; karton
Breite des Passepartouts ; b33 ; n:5 cm ; karton rand
Art ; b37 ; c:Rahmen*,Poster,Leinwand ; ohne rahmen
Form ; b37 ; c:Eckig*,Rund ; oval kreis
Für alle Bilder ; b39 ; a ; überall gleich übernehmen`],
'bild/groesse': ['Bild', 'Grösse', `
Übliche Grössen ; b34 ; c:30×40*,40×50,50×70,70×100 ; format standard
Breite ; b34 b35 b36 ; n:30 cm ; bildbreite
Höhe ; b34 b35 b36 ; n:40 cm ; bildhöhe
Hoch oder quer ; b38 b42 ; c:Hoch*,Quer ; drehen querformat hochformat
Rahmentyp ; b41 ; c:Keiner*,A4,A3,Eigene ; ikea typ
Grösse stimmt ; w40 ; s:1 ; gemessen bestätigen`],
'bild/lage': ['Bild', 'Lage', `
Von links ; b48 b49 ; n:62 cm ; abstand wand
Bis zum Boden ; b48 b49 ; n:140 cm ; höhe
Bis zur Decke ; b48 b49 ; n:70 cm ; abstand decke
Von rechts ; b48 b49 ; n:308 cm ; abstand wand
Abstand zum Nachbarn ; b84 b56 ; n:6 cm ; abstand messen lücke
Abstand halten ; b56 ; s:0 ; fixieren fest binden
Höhe halten ; b57 b50 ; c:Frei*,Augenhöhe,Decke ; regel fix deckenabstand
Auf Augenhöhe ; b50 ; a ; bildmitte 150
Auf Wandmitte ; b51 ; a ; zentrieren mitte
Andere Wand ; b52 ; c:Hier*,Wand B ; umziehen
Auf die Bilderleiste ; b63 ; a ; leiste stellen
Unter die Schräge ; b64 ; a ; dachschräge treppe zurück
Regeln lösen ; b55 ; a ; bindung auflösen`],
'bild/regeln': ['Bild', 'Zwei Regeln', `
Welche Regel gilt ; b55 b57 ; k:konflikt ; widerspruch passt nicht zusammen`],
'bild/rueckseite': ['Bild', 'Rückseite', `
Aufhänger ; b43 ; c:Einer*,Zwei,Draht,Nichts ; haken öse
Von oben ; b44 ; n:6 cm ; aufhänger messen
Von der linken Kante ; b44 ; n:15 cm ; aufhänger messen
In die Mitte ; b44 ; a ; aufhänger zentrieren
Spiegeln ; b44 ; a ; aufhänger andere seite
Noch ein Aufhänger ; b44 ; a ; dazu
Tiefe ; b47 ; n:2 cm ; dicke wie dick
Gewicht ; b42 h51 ; n:1.5 kg ; schwer kilo
Für andere Bilder ; b46 b39 ; a ; aufhänger übernehmen gleich
Nächstes Bild ; b45 ; a ; weiter
Bohrdaten kopieren ; b58 ; a ; zwischenablage`],
'mehrere': ['Mehrere Bilder', 'Direkt', `
Kopie ; b59 ; a ; duplizieren
Sperren ; b59 ; s:0 ; fest schloss
Löschen ; b59 ; a ; entfernen`],
'mehrere/ausrichten': ['Mehrere Bilder', 'Ausrichten', `
In der Höhe ; b66 b71 ; c:Oben,Mitte,Unten ; linie bündig
Seitlich ; b66 b71 ; c:Links,Mitte,Rechts ; bündig
Auf Wandmitte ; b59 ; a ; zentrieren`],
'mehrere/verteilen': ['Mehrere Bilder', 'Verteilen', `
Gleiche Lücken ; b67 b71 ; c:Quer,Hoch ; gleichmässig
Gleich gross ; b67 b71 ; a ; angleichen
Auf eine Treppe legen ; b59 ; a ; stufen`],
'mehrere/abstand': ['Mehrere Bilder', 'Abstand', `
Abstand halten ; b56 ; s:0 ; fixieren fest zwei
Gleiche Abstände ; b57 ; c:Aus*,Quer,Hoch ; regel
Symmetrisch ; b57 ; s:0 ; spiegeln mitte regel
Regeln lösen ; b55 ; a ; auflösen`],
'mehrere/gruppe': ['Mehrere Bilder', 'Gruppe', `
Zusammen bewegen ; b68 b69 b70 ; s:0 ; gruppieren auflösen
Name der Gruppe ; b71 ; a ; umbenennen
Breite und Höhe ; b71 ; n:180 cm ; gruppe grösse
Bild dazunehmen ; b70 ; a ; hinzufügen entfernen`],
'moebel': ['Möbel', 'Direkt', `
Fokus ; r47 ; a ; gross zeigen
Kopie ; neu ; a ; duplizieren verdoppeln
Löschen ; r46 ; a ; entfernen`],
'moebel/groesse': ['Möbel', 'Grösse', `
Breite ; r44 ; n:210 cm ; sofa breit
Höhe ; r44 ; n:82 cm ; lehne
Tiefe ; r44 ; n:92 cm ; tief
Sitze ; r44 ; n:3 ; plätze
Masse von IKEA ; r43 ; a ; ikea sofa`],
'moebel/modell': ['Möbel', 'Modell', `
Modell ; r44 ; c:Klassisch*,Leicht,Lounge ; form design
Türen und Beine ; r44 ; n:3 ; schublade boden
Schrauben ; h52 ; n:2 ; bilderleiste löcher`],
'moebel/farbe': ['Möbel', 'Farbe', `
Farbe ; r44 ; c:Olive*,Creme,Rost,Nachtblau,Eigene ; stoff holz`],
'moebel/lage': ['Möbel', 'Lage', `
Von links ; r45 ; n:40 cm ; abstand
Von rechts ; r45 ; n:150 cm ; abstand
Bis zum Boden ; r45 ; n:0 cm ; hängend
Luft bis zum Bild ; r45 ; n:15 cm ; bildabstand`],
'einbau': ['Fenster, Tür und mehr', 'Direkt', `
Fokus ; r27 ; a ; gross zeigen
Kopie ; neu ; a ; duplizieren verdoppeln
Löschen ; r25 ; a ; entfernen`],
'einbau/groesse': ['Fenster, Tür und mehr', 'Grösse', `
Breite ; r25 ; n:90 cm ; fensterbreite
Höhe ; r25 ; n:120 cm ; fensterhöhe
Tiefe ; r14 r18 ; n:15 cm ; nische heizkörper`],
'einbau/lage': ['Fenster, Tür und mehr', 'Lage', `
Von links ; r25 ; n:295 cm ; abstand
Bis zum Boden ; r25 ; n:90 cm ; brüstung
Luft bis zum Bild ; r12 ; n:10 cm ; bildabstand
Name ; r22 r23 ; a ; fläche beschriften`],
'einbau/form': ['Fenster, Tür und mehr', 'Form', `
Form ; r12 r13 ; c:Glatt,Sprossen*,Oberlicht,Bogen ; flügel füllung glas
Richtung der Treppe ; r15 ; c:Rechts*,Links ; handlauf podest stufen
Bilder darin ; r14 ; s:0 ; nische`],
'einbau/farbe': ['Fenster, Tür und mehr', 'Farbe', `
Farbe ; r24 ; c:Weiss*,Creme,Grau,Anthrazit,Eiche,Eigene ; fensterfarbe türfarbe`],
'einbau/leitung': ['Fenster, Tür und mehr', 'Leitung', `
Leitung ; r16 r17 r18 r19 ; c:Senkrecht*,Auch quer,Keine ; strom kabel rohr
Kaminzug ; r20 ; c:Bis zur Decke*,Keiner ; cheminée`],
'plus': ['Plus', 'Direkt', ``],
'plus/bilder': ['Plus', 'Bilder', `
Deine Bilder ; b1 b3 b5 b13 ; k:pool ; vorrat fotos aufhängen platzieren
Neue Fotos ; b2 ; a ; hochladen kamera
Aufhängen als ; b4 ; c:Im Rahmen*,Als Poster,Auf Leinwand ; art
Zeigen ; b7 b6 ; c:Alle*,Ab 4 Sternen,5 Sterne,Noch frei ; sterne filter bewerten
Suchen ; b8 ; a ; finden name
Gross ansehen ; b11 b12 b13 ; a ; vorschau sterne umbenennen löschen
Mehrere wählen ; b10 b9 ; a ; löschen bewerten`],
'plus/museum': ['Plus', 'Museum', `
Werke ; b15 ; k:museum ; kunst gemälde
Thema ; b15 ; c:Alle*,Blumen,Landschaft,Abstrakt,Japan,Muster ; filter
Leere Rahmen füllen ; b16 ; a ; alle`],
'plus/rahmen': ['Plus', 'Rahmen', `
Leerer Rahmen ; b17 b18 ; k:rahmen ; neu grösse eigene
IKEA-Rahmen ; b19 ; a ; ribba knoppäng serie
Neuer Rahmentyp ; b20 ; a ; eigene typ anlegen`],
'plus/typ': ['Plus', 'Rahmentyp', `
Name des Typs ; b20 ; t:Eiche schmal ; bezeichnung
Form des Typs ; b20 ; c:Rechteck*,Quadrat,Kreis,Oval ; rund
Aussen breit ; b20 ; n:34 cm ; aussenmass
Aussen hoch ; b20 ; n:44 cm ; aussenmass
Bild breit ; b20 ; n:30 cm ; bildmass
Bild hoch ; b20 ; n:40 cm ; bildmass
Aufhänger des Typs ; b20 ; c:Einer*,Zwei,Draht,Nichts ; haken
Gewicht des Typs ; b20 ; n:1.5 kg ; schwer
Am Rahmen gemessen ; b20 ; s:0 ; geprüft
Gilt für ; b20 ; c:Dieses Projekt*,Alle Projekte ; bibliothek
Typ sichern ; b20 ; a ; speichern`],
'plus/poster': ['Plus', 'Poster', `
Poster ; b21 ; k:poster ; plakat ohne rahmen`],
'plus/leinwand': ['Plus', 'Leinwand', `
Leinwand ; b22 ; k:leinwand ; keilrahmen canvas`],
'plus/moebel': ['Plus', 'Möbel', `
Möbel ; r42 ; k:moebel ; sofa tisch bett regal
IKEA-Möbel ; r43 ; a ; masse übernehmen
Bilderleiste ; h52 ; a ; leiste brett`],
'plus/einbauen': ['Plus', 'Einbauen', `
Öffnungen ; r12 r13 r14 r15 r26 ; k:oeffnung ; fenster tür nische treppe
Technik ; r16 r17 r18 r19 ; k:technik ; steckdose schalter heizkörper lavabo waschbecken
Weiteres ; r20 r21 r22 r23 h50 ; k:weiteres ; cheminée kamin galerieschiene nicht bohren frei halten`],
'plus/vorlagen': ['Plus', 'Vorlagen', `
Vorlagen ; b72 b73 ; k:vorlagen ; komposition anordnung layout
Bilder ; b73 b74 ; n:5 ; anzahl
Abstand ; b72 b74 ; n:6 cm ; lücke
Wo ; b74 ; c:Freie Wand*,Über dem Möbel,Um den Fernseher,Treppe ; platz
Über die Ecke ; r34 ; a ; zwei wände reihe
Beispiel ansehen ; w30 w38 ; a ; probieren start`],
'wand': ['Wand', 'Direkt', `
Masse zeigen ; b80 w27 h40 ; s:0 ; zahlen abstände
Mehrere wählen ; w26 b65 ; a ; auswählen alle
Ganze Wand zeigen ; b79 r51 b60 w43 ; a ; zoom einpassen grösser kleiner
Wand leeren ; w31 ; a ; alles löschen neu`],
'wand/farbe': ['Wand', 'Farbe', `
Wandfarbe ; r40 r41 ; k:wandfarbe ; streichen anstrich
Farbcode ; r41 ; a ; hex rgb hsl hlc eigene
Für ; r40 ; c:Diese Wand*,Alle Wände ; überall`],
'wand/boden': ['Wand', 'Boden', `
Boden ; neu ; k:boden ; holz fussboden parkett fliesen teppich beton`],
'wand/linien': ['Wand', 'Linien', `
Augenhöhe ; b50 b53 ; n:150 cm ; bildmitte höhe
Linie zeigen ; b53 ; c:Augenhöhe,Mitte,Rand,Keine* ; hilfslinie
Neue Linie ; b53 ; c:Waagrecht,Senkrecht ; hilfslinie eigene
Linie lösen ; b55 b53 ; a ; entfernen`],
'wand/ansicht': ['Wand', 'Ansicht', `
Bilder ; b81 w28 ; s:1 ; ausblenden
Bohrpunkte ; b81 w28 ; s:0 ; löcher
Hilfen beim Schieben ; b81 w28 ; s:1 ; layout smart abstände magnet
Linien ; b81 w28 ; s:1 ; hilfslinien`],
'messen': ['Messen', 'Direkt', `
Schutz ; r2 r1 ; i:Nur durch Tippen ; sperre schloss entsperren festhalten`],
'messen/groesse': ['Messen', 'Grösse', `
Breite ; r3 r4 w5 w37 w39 h34 ; n:400 cm ; wandbreite
Höhe ; r3 r4 w5 w37 ; n:250 cm ; wandhöhe raumhöhe`],
'messen/decke': ['Messen', 'Decke', `
Decke ; r28 ; c:Gerade*,Links,Rechts,Giebel ; dachschräge schräge
Höhe am Ende ; r28 ; n:180 cm ; kniestock
Neigung ; r28 ; n:35 ° ; winkel grad`],
'messen/waende': ['Messen', 'Wände', `
Von oben ; r29 ; k:grundriss ; plan grundriss zeichnen
Wand dazu ; r30 r31 ; c:Links,Rechts ; anfügen neue
Ecke ; r32 ; c:Zimmerecke*,Vorsprung,Schräg ; winkel grad
Raum schliessen ; r36 ; s:0 ; öffnen
Raum dazu ; neu ; a ; zimmer wohnung mehrere räume tür
Wand abtrennen ; r33 ; a ; einzeln lösen
Abstand zur Ecke ; r35 ; a ; angleichen beide seiten`],
'messen/material': ['Messen', 'Material', `
Woraus ist die Wand ; r6 r4 w5 ; c:Massiv,Gipskarton*,Unklar ; beton ziegel klopfprobe trockenbau
Ständer suchen ; r7 r8 ; a ; dübel hohl
Abstand der Ständer ; r9 ; c:40.6 cm,62.5 cm*,Unklar ; raster
Art der Ständer ; r10 ; c:Holz,Metall*,Unklar ; profil
Bilder auf Ständer rücken ; r11 ; a ; halt tragfähig`],
'messen/einheit': ['Messen', 'Einheit', `
Einheit ; r5 w6 ; c:cm*,Zoll ; inch fuss`],
'ort': ['Wo du bist', 'Direkt', `
Ganzer Raum ; r39 w29 ; a ; alle wände nebeneinander`],
'ort/waende': ['Wo du bist', 'Wände', `
Wand ; r37 r38 w42 ; k:waende ; wechseln andere
Neuer Raum ; r37 ; a ; zimmer
Umbenennen ; r37 ; a ; wand raum name
Wand löschen ; r37 ; a ; raum entfernen`],
'ort/ideen': ['Wo du bist', 'Ideen', `
Idee ; b75 w42 ; k:ideen ; variante entwurf
Vergleichen ; b77 ; a ; nebeneinander
Umbenennen ; b76 ; a ; name
Idee löschen ; b76 ; a ; variante entfernen`],
'ort/projekte': ['Wo du bist', 'Projekte', `
Projekt ; w10 w12 ; k:projekte ; öffnen wechseln
Neues Projekt ; w11 ; a ; anlegen
Umbenennen ; w13 ; a ; name
Kopie daneben ; w14 ; a ; duplizieren
Als Kopie weiter ; w15 ; a ; speichern unter
Projekt löschen ; w17 ; a ; entfernen`],
'ort/sichern': ['Wo du bist', 'Sichern', `
Gespeichert ; w8 w9 ; i:Zuletzt um 14:05, von selbst ; stand konflikt
Jetzt speichern ; w16 ; a ; sofort
Als Datei sichern ; w18 ; a ; exportieren herunterladen
Mit allen Bildern sichern ; w20 ; a ; backup
Datei öffnen ; w19 w21 ; a ; importieren zurückholen wiederherstellen
Platz für Bilder ; w22 ; a ; speicher voll bereinigen`],
'ort/einstellungen': ['Wo du bist', 'Einstellen', `
Aussehen ; w32 ; c:Wie das Gerät*,Hell,Dunkel ; dunkel nacht
Nutzung messen ; w33 w34 w47 ; s:0 ; statistik bericht ansehen
Datenschutz ; w35 ; a ; daten
Schritt der Pfeiltasten ; w48 ; n:1 cm ; tastatur
Prüftoleranz ; w49 ; n:0.5 cm ; genau profil löser
Werkliste ; w49 ; a ; csv tabelle import`],
'ort/hilfe': ['Wo du bist', 'Hilfe', `
Ausprobieren ; w7 ; a ; tour anleitung
Tasten ; w44 b14 b85 r52 ; a ; tastatur kürzel
Startseite ; w46 ; a ; preise fragen`],
'ort/pass': ['Wo du bist', 'Pass', `
Der Pass ; w36 ; k:pass ; gratis sperre preis kosten`],
'kopf': ['Immer da', 'Oben und unten', `
Rückgängig ; b82 w2 w41 ; a ; zurück
Wiederholen ; b83 w3 ; a ; nochmals vor
Zurück-Geste ; w45 w4 ; i:Schliesst zuerst das Blatt, dann den Schritt ; wischen
Messen, Gestalten, Hängen ; w1 ; i:Unten, in jedem Zustand ; modus wechseln`],
'3d': ['3D', 'Ansicht', `
3D ; r48 ; a ; raum räumlich
Umschauen ; r50 ; a ; bewegen sensor
Von vorn ; r49 ; a ; drehen zurück`],
'haengen': ['Hängen', 'Direkt', `
Loslegen ; h1 h2 h29 w25 h33 ; a ; aufhängen bohren montage start
Gerade? ; h24 ; a ; wasserwaage`],
'haengen/drucken': ['Hängen', 'Drucken', `
Plan mit allen Massen ; h36 h38 w23 ; a ; pdf laden exportieren drucker
Bohrkarten ; h41 w24 ; a ; schablone
Schablone 1:1 ; h42 w24 ; a ; druckerei plot gross
Messanleitung ; h43 w24 ; a ; pdf
Tabelle ; h44 w24 ; a ; csv excel bohrtabelle
Seile und Haken ; h48 h49 ; a ; montageblatt galerieschiene seilliste
Welche Wände ; h47 ; c:Diese*,Alle ; raum
Nur gewählte Bilder ; h45 ; s:0 ; auswahl
Land ; h46 ; c:Schweiz*,Deutschland,Österreich,Andere ; sicherheit regeln`],
'haengen/masse': ['Hängen', 'Masse', `
Alle Masse ; h39 h40 ; k:masse ; ohne drucker bildschirm liste`],
'haengen/womit': ['Hängen', 'Womit', `
Befestigung ; h3 h6 ; c:Nagel*,Schraube,Bilderhaken ; dübel
Mass des Hakens ; h4 ; n:2 cm ; mulde
Tragkraft der Schiene ; h51 ; n:20 kg ; seil`],
'haengen/hoehe': ['Hängen', 'Höhe', `
Höhe mit ; h5 h6 ; c:Wasserwaage*,Laser ; werkzeug
Laserlinie ; h20 ; a ; einstellen`],
'haengen/vorher': ['Hängen', 'Prüfen', `
Breite der Wand ; h9 h10 w39 h34 ; c:Offen*,Stimmt,Anders ; bestätigen treffen
Sofa ; h7 h8 ; c:Offen*,Steht so,Anders ; möbel fehlt`],
'haengen/reihenfolge': ['Hängen', 'Ablauf', `
Reihenfolge ; h53 ; c:Aus der Mitte*,Von links ; montage`],
'haengen/offen': ['Hängen', 'Offen', `
Offene Punkte ; b86 h30 h32 h35 h37 w25 ; k:offen ; warnung prüfen fehler
So lassen ; h31 ; a ; ignorieren gewollt`],
'haengen/schritte': ['Hängen', 'In den Schritten', `
Anzeichnen ; h11 h12 h13 h14 h15 h16 h19 ; i:Drei grosse Zahlen je Loch ; kreuz masse
Kontrollieren ; h21 h22 ; i:Alle Kreuze auf einen Blick ; prüfen stimmt nicht
Bohren ; h23 h26 h25 ; i:Loch bohren, kleben oder stellen ; hängt poster
Hier nicht bohren ; h17 ; i:Erscheint, wenn eine Leitung nah ist ; strom gefahr
Hängt schon ; h18 ; i:Beim Bild im Schritt ; fertig
Später ; h27 h28 ; i:Bleibt in der Liste, bis alles hängt ; zurückgestellt`]
};
window.FUNKTIONEN = [];
for (const [ort, [ding, seite, text]] of Object.entries(ORTE)) for (const z of text.trim().split('\n')) {
  if (!z.trim()) continue;
  const [name, ids, spec, auch = ''] = z.split(' ; ').map(t => t.trim());
  FUNKTIONEN.push({ name, ids: ids.split(' ').filter(Boolean), spec, auch, ort, ding, seite, key: ort + ':' + name });
}
