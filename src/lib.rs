//! Chefbuero: Jihads Agenten als Figuren in einer Szene, die sich jeder selbst zusammenstellen kann.
//!
//! Alles Sichtbare ist Daten (`daten/`); dieses Modul haelt den Zustand, prueft und speichert Szenen. Die Oberflaeche in
//! `ui/` zeichnet; am Handy und ohne Oberflaeche steht dieselbe Bedienung als Liste da. Plan: docs/BAUPLAN.md.

mod ablage;
mod szene;
mod werkzeuge;

use jhmod_modul::ansicht::{gruppe, knopf, marke, text, Ansicht, Kachel, Ton};
use jhmod_modul::oberflaeche::{self, oberflaeche};
use jhmod_modul::werkbank::schirm;
use jhmod_modul::{angebot, jhmod_ki, jhmod_modul, json, Ereignis, Modul, Value};

use ablage::{Ablage, Nein};
use szene::{id, quelle, Katalog};

/// Das Buero mit seinem Demo-Team.
pub struct Buero {
    katalog: Katalog,
    team: Vec<Value>,
    /// `ruhe` und `zustaende` aus `zustaende.json`
    haltungen: Value,
    /// Hoechste Fassung der Ansicht, die der Host zeichnet (Ereignis `schirm`).
    schirm: u32,
    /// Letzte Meldung an den Menschen; die Nummer steigt, damit die Oberflaeche sie genau einmal zeigt.
    meldung: Option<(u32, String, bool)>,
}

fn wort<'a>(v: &'a Value, feld: &str) -> &'a str {
    v[feld].as_str().unwrap_or_default()
}

impl Buero {
    /// Das Buero mit den eingebetteten Daten.
    pub fn neu() -> Buero {
        Buero {
            katalog: Katalog::neu(),
            team: quelle(include_str!("../daten/demo-team.json"))["team"].as_array().cloned().unwrap_or_default(),
            haltungen: quelle(include_str!("../daten/zustaende.json")),
            schirm: 0,
            meldung: None,
        }
    }

    fn zustaende(&self) -> &[Value] {
        self.haltungen["zustaende"].as_array().map_or(&[], Vec::as_slice)
    }

    /// Antippen: die Figur wechselt in den naechsten Zustand.
    fn antippen(&mut self, wer: &str) {
        let Some(i) = self.team.iter().position(|f| id(f) == wer) else { return };
        let alle = self.zustaende();
        let jetzt = alle.iter().position(|z| id(z) == wort(&self.team[i], "zustand")).unwrap_or(0);
        if let Some(neu) = alle.get((jetzt + 1) % alle.len().max(1)).map(|z| z["id"].clone()) {
            self.team[i]["zustand"] = neu;
        }
    }

    fn sagen(&mut self, r: Result<Ablage, Nein>, gut: &str) {
        let (satz, fehler) = match r {
            Ok(_) => (gut.to_string(), false),
            Err(n) => (format!("{} {}", n.text, n.next), true),
        };
        self.meldung = Some((self.meldung.as_ref().map_or(1, |m| m.0 + 1), satz, fehler));
    }

    /// Eine Meldung der eigenen Oberflaeche.
    fn aus_oberflaeche(&mut self, name: &str, d: &Value) {
        match name {
            "szene_waehlen" => {
                let r = Ablage::waehlen(&self.katalog, wort(d, "id"));
                self.sagen(r, "Umgezogen.");
            }
            "szene_sichern" => {
                let r = Ablage::sichern(&self.katalog, d["szene"].clone(), d["ersetzen"] == json!(true));
                self.sagen(r, "Deine Szene ist gespeichert.");
            }
            "szene_loeschen" => {
                let r = Ablage::loeschen(&self.katalog, wort(d, "id"));
                self.sagen(r, "Die Szene ist gelöscht.");
            }
            _ => {}
        }
    }

    /// Alles, was die Oberflaeche zum Zeichnen braucht.
    fn daten(&self, a: &Ablage) -> Value {
        let k = &self.katalog;
        json!({
            "demo": true,
            "team": self.team,
            "ruhe": self.haltungen["ruhe"],
            "zustaende": self.haltungen["zustaende"],
            "katalog": { "moebel": k.moebel, "bilder": k.bilder, "aussehen": k.aussehen },
            "regeln": k.regeln,
            "szene": a.jetzige(k),
            "szenen": a.liste(k),
            "meldung": self.meldung.as_ref().map(|(nr, text, fehler)| json!({ "nr": nr, "text": text, "fehler": fehler })),
        })
    }

    fn als_liste(&self, a: &Ablage) -> Vec<Value> {
        let tut = |f: &Value| {
            let z = wort(f, "zustand");
            self.zustaende().iter().find(|x| id(x) == z).map_or(z, |x| wort(x, "text")).to_string()
        };
        let team = self
            .team
            .iter()
            .map(|f| {
                Kachel {
                    id: format!("figur:{}", id(f)),
                    titel: wort(f, "name").into(),
                    untertitel: Some(wort(f, "rolle").into()),
                    marken: vec![marke(tut(f), Ton::Info)],
                    fakten: vec![],
                    knoepfe: vec![knopf(format!("antippen:{}", id(f)), "Antippen")],
                }
                .wert()
            })
            .collect();
        let jetzt = id(a.jetzige(&self.katalog));
        let szenen = a
            .liste(&self.katalog)
            .iter()
            .map(|s| {
                let steht = id(s) == jetzt;
                Kachel {
                    id: format!("szenenkarte:{}", id(s)),
                    titel: wort(s, "titel").into(),
                    untertitel: None,
                    marken: if steht { vec![marke("steht gerade", Ton::Ok)] } else { vec![] },
                    fakten: vec![],
                    knoepfe: if steht { vec![] } else { vec![knopf(format!("szene:{}", id(s)), "Hierhin umziehen")] },
                }
                .wert()
            })
            .collect();
        vec![gruppe("team", "Demo-Team", false, None, &[], team), gruppe("szenen", "Szenen", false, None, &[], szenen)]
    }
}

impl Modul for Buero {
    fn ereignis(&mut self, e: Ereignis) {
        if let Some(f) = schirm(&e) {
            self.schirm = f;
            return;
        }
        match e {
            Ereignis::Knopf { id } => {
                if let Some(wer) = id.strip_prefix("antippen:") {
                    self.antippen(wer);
                } else if let Some(s) = id.strip_prefix("szene:") {
                    let r = Ablage::waehlen(&self.katalog, s);
                    self.sagen(r, "Umgezogen.");
                }
            }
            Ereignis::Eingabe { id, wert } if werkzeuge::NAMEN.contains(&id.as_str()) => {
                let a = werkzeuge::rufen(&self.katalog, &id, &angebot::argumente(&wert));
                angebot::antworten(id, a);
            }
            Ereignis::Anderes(v) if wort(&v, "art") == "oberflaeche" => {
                self.aus_oberflaeche(wort(&v, "name"), &v["daten"]);
            }
            _ => {}
        }
    }

    fn ansicht(&self) -> Ansicht {
        let mut a = Ansicht::neu("Chefbüro");
        let (ablage, kaputt) = match Ablage::lesen() {
            Ok(x) => (x, None),
            Err(n) => (Ablage::default(), Some(format!("{} {}", n.text, n.next))),
        };
        if let Some(satz) = kaputt {
            a.inhalt.push(text(satz, Ton::Fehler));
        }
        let liste = self.als_liste(&ablage);
        if self.schirm >= oberflaeche::FASSUNG {
            a.inhalt.push(oberflaeche("ui", "Chefbüro", self.daten(&ablage), liste));
        } else {
            if let Some((_, satz, fehler)) = &self.meldung {
                a.inhalt.push(text(satz.clone(), if *fehler { Ton::Fehler } else { Ton::Ok }));
            }
            a.inhalt.extend(liste);
        }
        a
    }
}

jhmod_ki!("../ki.md");
jhmod_modul::jhmod_schnittstelle!("../schnittstellen/buero-1.json");
jhmod_modul!(Buero, Buero::neu(), abi = 4);

#[cfg(test)]
mod tests;
