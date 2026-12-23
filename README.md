# Chefbüro (`jhmod-buero`)

Ein Büro für Jihads Agenten: Figuren am Schreibtisch mit eigener Rolle und Stimme, echte Arbeit, gespielte Persönlichkeit.

**Stand: Anfang.** Fünf Figuren eines Demo-Teams tippen, dösen, jubeln und streiken: im Leitstand mit durchsichtigen Bildschirmen,
im Raumschiff oder im alten Büro. Echte Agenten, Stimmen und Aktionen kommen noch; was wann, steht im [Bauplan](docs/BAUPLAN.md).

## Eigene Szene bauen

Knopf **Umbauen**: Möbel dazustellen, mit der Maus ziehen, Farben, Licht, Himmel und Kamera stellen, speichern. „Als Text teilen“ gibt
eine Szene weiter. Oder du denkst sie dir mit Jihad aus, er hat dieselben Möglichkeiten. Eine Szene ist nur Daten, Programmieren
musst du nicht.

## Ausprobieren

```
node probe/dienen.mjs
```

Dann `http://127.0.0.1:8137/` öffnen. Die Knöpfe oben schalten alle Figuren um, ein Klick auf ein Namensschild nur die eine.

## Was hier liegt

| Teil | Ort |
|---|---|
| Modul: Zustand, Prüfung, Ablage, Werkzeuge, Liste fürs Handy | [`src/`](src/lib.rs), [`jhmod.json`](jhmod.json) |
| Oberfläche: Zeichner, Figuren, Baukasten | [`ui/`](ui/app.js) |
| Szenen, Möbel, Bildschirme, Regeln, Demo-Team | [`daten/`](daten/szenen.json) |
| Probeseite und Messung | [`probe/`](probe/messen.mjs) |

## Bauen und prüfen

```
cargo test
node --test
cargo build --release --target wasm32-unknown-unknown
```

Gebaut mit dem [JHMOD-SDK](https://github.com/Netdoc64/jhmod-sdk). Coding-Agenten finden ihren Bauplan in `AGENTS.md`.
Messen in einem Browser ohne JIT: `node probe/messen.mjs <chrome.exe> <leerer Ordner>`.

## Lizenz

MIT oder Apache-2.0, nach deiner Wahl.
