//! Eigene Szenen und die gewaehlte Szene, ueber Neustarts hinweg. Ansicht und Werkzeugrufe laufen getrennt und teilen nur
//! diese Ablage; darum liest jeder Vorgang sie frisch.

use jhmod_modul::{json, speicher, Value};

use crate::szene::{als_ablage, id, Katalog};

const SCHLUESSEL: &str = "szenen";

/// Warum etwas nicht ging: `code` fuer Programme, `text` fuer Menschen, `next` der Ausweg.
#[derive(Debug, PartialEq)]
pub struct Nein {
    pub code: &'static str,
    pub text: String,
    pub next: &'static str,
}

fn nein(code: &'static str, text: impl Into<String>, next: &'static str) -> Nein {
    Nein { code, text: text.into(), next }
}

/// Was gespeichert ist.
#[derive(Default)]
pub struct Ablage {
    pub eigene: Vec<Value>,
    pub gewaehlt: String,
}

impl Ablage {
    /// Unlesbares wird gemeldet und nie ueberschrieben.
    pub fn lesen() -> Result<Ablage, Nein> {
        let kaputt = || {
            nein(
                "ablage_unlesbar",
                "Deine gespeicherten Szenen lassen sich gerade nicht lesen. Es wird nichts überschrieben.",
                "Das Hauptfenster neu starten. Hilft das nicht, den Fehler melden.",
            )
        };
        let Some(text) = speicher::lesen(SCHLUESSEL).map_err(|_| kaputt())? else { return Ok(Ablage::default()) };
        let v: Value = text.parse().map_err(|_| kaputt())?;
        let eigene = v["szenen"].as_array().cloned().ok_or_else(kaputt)?;
        Ok(Ablage { eigene, gewaehlt: v["gewaehlt"].as_str().unwrap_or_default().into() })
    }

    fn schreiben(&self) -> Result<(), Nein> {
        speicher::schreiben(SCHLUESSEL, &als_ablage(&self.eigene, &self.gewaehlt).to_string()).map_err(|_| {
            nein(
                "speichern_fehlgeschlagen",
                "Das Speichern hat nicht geklappt. Es ist alles wie vorher.",
                "Noch einmal versuchen oder eine alte eigene Szene löschen.",
            )
        })
    }

    pub fn finden<'a>(&'a self, k: &'a Katalog, gesucht: &str) -> Option<&'a Value> {
        k.szenen.iter().chain(&self.eigene).find(|s| id(s) == gesucht)
    }

    /// Die Szene, die gerade steht; gibt es die gewaehlte nicht mehr, die erste mitgelieferte.
    pub fn jetzige<'a>(&'a self, k: &'a Katalog) -> &'a Value {
        self.finden(k, &self.gewaehlt).unwrap_or(&k.szenen[0])
    }

    /// Kennung, Name und ob es eine eigene ist.
    pub fn liste(&self, k: &Katalog) -> Vec<Value> {
        let zeile = |s: &Value, eigen: bool| json!({ "id": id(s), "titel": s["titel"], "eigen": eigen });
        k.szenen.iter().map(|s| zeile(s, false)).chain(self.eigene.iter().map(|s| zeile(s, true))).collect()
    }

    pub fn waehlen(k: &Katalog, gesucht: &str) -> Result<Ablage, Nein> {
        let mut a = Ablage::lesen()?;
        if a.finden(k, gesucht).is_none() {
            return Err(unbekannt());
        }
        a.gewaehlt = gesucht.into();
        a.schreiben()?;
        Ok(a)
    }

    /// Prueft, speichert und zeigt eine Szene. Mitgelieferte bleiben heil; eine eigene wird nur mit `ersetzen` ersetzt.
    pub fn sichern(k: &Katalog, szene: Value, ersetzen: bool) -> Result<Ablage, Nein> {
        k.pruefen(&szene).map_err(|t| {
            nein("szene_ungueltig", t, "Die Stelle ändern und noch einmal speichern. Alle Felder stehen in den Regeln.")
        })?;
        let mut a = Ablage::lesen()?;
        if k.szenen.iter().any(|s| id(s) == id(&szene)) {
            return Err(nein(
                "szene_mitgeliefert",
                "Diese Szene gehört zum Modul und bleibt, wie sie ist.",
                "Unter einer anderen Kennung speichern.",
            ));
        }
        a.gewaehlt = id(&szene).into();
        match a.eigene.iter().position(|s| id(s) == id(&szene)) {
            Some(i) if ersetzen => a.eigene[i] = szene,
            Some(_) => {
                return Err(nein(
                    "szene_vorhanden",
                    "Eine eigene Szene mit dieser Kennung gibt es schon.",
                    "Eine andere Kennung nehmen oder ausdrücklich ersetzen.",
                ))
            }
            None if a.eigene.len() >= k.grenze("szenen") => {
                return Err(nein(
                    "szenen_voll",
                    format!("Mehr als {} eigene Szenen passen nicht.", k.grenze("szenen")),
                    "Erst eine eigene Szene löschen.",
                ))
            }
            None => a.eigene.push(szene),
        }
        a.schreiben()?;
        Ok(a)
    }

    /// Loescht eine eigene Szene.
    pub fn loeschen(k: &Katalog, gesucht: &str) -> Result<Ablage, Nein> {
        let mut a = Ablage::lesen()?;
        if k.szenen.iter().any(|s| id(s) == gesucht) {
            return Err(nein(
                "szene_mitgeliefert",
                "Mitgelieferte Szenen lassen sich nicht löschen.",
                "Eine andere Szene wählen.",
            ));
        }
        let i = a.eigene.iter().position(|s| id(s) == gesucht).ok_or_else(unbekannt)?;
        a.eigene.remove(i);
        a.schreiben()?;
        Ok(a)
    }
}

fn unbekannt() -> Nein {
    nein("szene_unbekannt", "Diese Szene gibt es nicht.", "Die Liste der Szenen ansehen.")
}
