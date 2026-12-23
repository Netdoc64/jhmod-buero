# Bauplan: Chefbüro

Deine Agenten sitzen als Figuren im Büro. Die Arbeit ist echt, die Persönlichkeit gespielt. Du kannst sie loben, anschreien
und mit Papierkugeln bewerfen. Sie merken sich das und schlagen zurück.

Das Modul ist freiwillig. Wer es nicht installiert, merkt nichts davon; das Team arbeitet ohne Büro genauso.

## 1. Zwei Schichten je Agent

| | Arbeit | Rolle |
|---|---|---|
| Inhalt | Anweisung, Werkzeuge, Aufträge, Gedächtnis | Name, Aussehen, Stimme, Macke, Laune, Vorgeschichte |
| Gehört | dem Host | diesem Modul |
| Kündigung | arbeitet unverändert weiter | ist weg; eine neue Rolle bewirbt sich auf den Platz |
| Modul gelöscht | bleibt | ist weg |

## 2. Regeln

| Nr. | Regel |
|---|---|
| R1 | **Das Spiel ändert nie die Arbeit.** Aktionen und Szenen gehen nicht in Anweisung, Auftrag oder Gedächtnis eines Agenten |
| R2 | **Berichte sind echt, aber grob.** Das Modul bekommt vom Host nur die grobe Fassung („ein Angebot für einen Kunden“). Was es nicht hat, kann keine Figur ausplaudern. Fehlt die grobe Fassung, heißt es „eine Aufgabe“. Den echten Titel zeigt der Host selbst, in seiner eigenen Team-Karte |
| R3 | **Die Szenen-KI weiß, dass es Show ist, und spielt mit.** Sie bekommt Rolle, Laune, Szene und grobe Fassung, aber keine Werkzeuge |
| R4 | **Die Show hat ihr eigenes Token-Budget**, sichtbar und einstellbar; das Modul zählt es selbst, weil die Grenze des Hosts für alle Module zusammen gilt. Der Denker, mit dem der Host selbst arbeitet, ist nie die Vorgabe: er zahlt aus dem Budget der echten Arbeit. Ist es verbraucht, spielt das Büro mit fertigen Sprüchen weiter und sagt das |
| R5 | **Ein „Ja“ in einer Szene ist nie eine Freigabe.** Braucht ein Agent wirklich etwas, winkt die Figur; geantwortet wird beim Host |
| R6 | Keine Stimme und kein Gesicht einer echten Person ab Werk |
| R7 | Jede Einstellung und Aktion kann auch Jihad ausführen: das Modul bietet sie als Werkzeuge an |
| R8 | Ohne echte Agenten spielt ein Demo-Team, deutlich als Demo gekennzeichnet |
| R9 | **Alles Sichtbare ist Daten.** Kein Möbelstück, keine Haltung und keine Szene steht im Code. Das Büro ist nur eine Szene von vielen |

## 3. Bühnenbild: alles ist Daten

| Datei in `daten/` | Inhalt |
|---|---|
| `szenen.json` | mitgelieferte Szenen: Farben, Licht, Himmel, Kamera, Plätze, Dinge |
| `moebel.json` | alle Stücke: Formen, Leuchten, durchsichtige Bildschirme, Bewegung |
| `bilder.json` | was auf den Bildschirmen läuft; Texte mit `{name}`, `{stand}`, `{uhr}` … |
| `aussehen.json` | Frisuren und Zubehör |
| `zustaende.json` | Haltung, Bewegung, Bildschirminhalt und Farbe je Zustand |
| `regeln.json` | welche Felder es gibt, mit welchen Grenzen |

`regeln.json` gilt dreifach: Das Modul prüft jede Szene dagegen, der Baukasten macht daraus seine Regler, und eine KI liest dort, was
geht. Eigene Möbel und Bildschirminhalte bringt eine Szene unter `moebel` und `bilder` selbst mit.

| Wer baut | Wie |
|---|---|
| Mensch | Knopf „Umbauen“: dazustellen, mit der Maus ziehen, färben, Licht und Kamera stellen, speichern, als Text weitergeben |
| Jihad | Werkzeuge `buero_*` ([Schnittstelle](../schnittstellen/buero-1.json), [Anleitung](../ki.md)) |

Eine fremde Szene wird erst geprüft, dann gezeichnet. Mitgelieferte Szenen lassen sich nicht überschreiben. Kurven und Zahlen auf
den Bildschirmen sind Zierde; echte Angaben kommen nur in grober Fassung (R2).

## 4. Eine Spielszene

1. **Auslöser:** ein echter Bericht, eine Aktion des Menschen oder ein Szenario.
2. **Text:** Die Szenen-KI schreibt wenige Zeilen, je Zeile Sprecher, Satz und Haltung. Kleine Reaktionen („Aua!“) kommen aus
   fertigen Listen und kosten nichts.
3. **Spielen:** Jede Figur spricht mit ihrer Stimme; Haltung und Sprechblase laufen mit.

Unbekannte Sprecher oder Haltungen in der Antwort der KI werden verworfen, nicht geraten.

## 5. Szenarien

Ein Mensch denkt sich mit Jihad ein Szenario aus („Der Drucker brennt, und keiner will schuld sein“). Daraus werden Daten:
Rollen, Ablauf, Wendungen, Ende. Sie lassen sich proben, ändern, speichern und weitergeben. Ein Szenario ist nie Code, und ein
fremdes gilt als fremder Inhalt.

## 6. Technik

| Frage | Entscheidung | Grund |
|---|---|---|
| Wo wird gezeichnet? | eigene Oberfläche des Moduls (`ui/`) mit WebGL2 | geht ohne Änderung am Host |
| Womit? | eigener kleiner Zeichner, keine Bibliothek | JavaScript läuft dort ohne JIT; Rechenarbeit gehört auf die Grafikkarte |
| Woraus? | ein einziges Netz: der abgerundete Quader. Kugel, Kapsel und Platte sind dasselbe mit anderen Maßen | vier Zeichenaufrufe je Bild: Schatten, Himmel, Teile, Glas |
| Bildschirme | Inhalt wird auf eine Leinwand gemalt, zwei Schirme je Bild reihum; Durchsicht, Wölbung, Farbe und Schein macht die Grafikkarte | viele bewegte Schirme kosten fast nichts |
| Bewegung | Haltungen als Zahlen (`daten/zustaende.json`), weich überblendet, dazu eine Schwingung | neue Haltung = ein Eintrag |
| Kein 3D oder weniger Bewegung gewünscht | Liste statt Bild; Standbild statt Bewegung | bleibt bedienbar |
| Handy | die gewöhnliche Ansicht des Moduls | dort läuft keine eigene Oberfläche |

**Gemessen** am 23.12.2026 mit `probe/messen.mjs`, 5 Figuren, 1280 × 720, ohne JIT, Grafik im Prozessor (Radeon 780M): 33 Bilder je
Sekunde, 2,0 ms Rechenzeit je Bild (höchstens 3,1 ms), 320 Teile und 17 Bildschirme. Die Rechenzeit ist die von JavaScript, nicht die der
Grafikkarte. Noch nicht geprüft: die Oberfläche im echten Hauptfenster statt in der Probeseite.

## 7. Was der Host dafür bietet

| Bedarf | Stand |
|---|---|
| Szenen-KI | vorhanden: Fähigkeit `denken` (der Mensch wählt den Denker, der Host hält Schlüssel und eine Grenze für alle Module zusammen) |
| Stimme je Figur | vorhanden: Fähigkeit `stimme`, Stimme je Satz wählbar |
| Team: wer da ist, was er tut, grobe Fassung der Arbeit | fehlt |
| Im Stream sichtbar sein | vorhanden: der Mensch gibt das Modul im Auftritt-Modus frei. Weil immer nur Grobes ankommt, muss das Modul nicht wissen, ob gestreamt wird |
| Clip aus dem Büro | offen, §9 |

## 8. Pakete

| Paket | Inhalt | Braucht vom Host |
|---|---|---|
| **B0 Zeichner** | 5 Figuren, 7 Haltungen, Demo-Team, Probe. **Gebaut** | nichts |
| **B0b Bühnenbild** | Szenen, Möbel, Bildschirme als Daten; vier Szenen; Baukasten; Werkzeuge für Jihad. **Gebaut** | nichts |
| **B1 Spielbar** | Rollen, Laune, vier Aktionen (loben, anschreien, Kaffee, Papierkugel), Streik, Kündigung mit Nachfolger, Stimmen, Szenen-KI mit Budget | nichts Neues |
| B2 Echt | eigene Agenten statt Demo-Team, Figur je Agent, Berichte als Szene | Team in grober Fassung |
| B3 Szenarien | mit Jihad ausdenken, proben, speichern, weitergeben | nichts Neues |
| B4 Clip | die letzten 30 Sekunden als Hochkant-Video | §9 |
| B5 Figuren-Editor | Aussehen, Rolle und Stimme je Figur selbst einstellen | nichts Neues |

**B1 ist fertig, wenn** jemand ohne Erklärung in zwei Minuten einen Streik ausgelöst und dabei gelacht hat.

## 9. Offen

| Nr. | Frage | Vorschlag |
|---|---|---|
| O1 | Wie kommt der Clip aus dem Büro? | zuerst über die vorhandene Aufnahme mit OBS; ein eigener Weg nur, wenn das zu umständlich ist |
| O2 | Bewegt sich der Mund genau zum Ton? | erst nur im Takt der Dauer; genau erst, wenn der Host die Lautstärke meldet |
| O3 | Wie viele Figuren höchstens? | bei 8 nachmessen |
