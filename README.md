# Chefbüro (`jhmod-buero`)

Ein Büro für Jihads Agenten: Figuren am Schreibtisch mit eigener Rolle und Stimme, echte Arbeit, gespielte Persönlichkeit.

**Stand: Anfang.** Fünf Figuren eines Demo-Teams sitzen im Büro, tippen, dösen, jubeln und streiken. Echte Agenten, Stimmen und
Aktionen kommen noch; was wann, steht im [Bauplan](docs/BAUPLAN.md).

## Ausprobieren

```
node probe/dienen.mjs
```

Dann `http://127.0.0.1:8137/` öffnen. Die Knöpfe oben schalten alle Figuren um, ein Klick auf ein Namensschild nur die eine.

## Was hier liegt

| Teil | Ort |
|---|---|
| Modul: Zustand, Liste fürs Handy | [`src/`](src/lib.rs), [`jhmod.json`](jhmod.json) |
| Oberfläche: Zeichner, Figuren, Haltungen | [`ui/`](ui/app.js) |
| Demo-Team und Zustände | [`daten/`](daten/demo-team.json) |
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
