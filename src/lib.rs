//! Chefbuero: Jihads Agenten als Figuren in einem Buero.
//!
//! Stand: Zeichner-Test mit einem Demo-Team (docs/BAUPLAN.md, Paket B0). Das Modul haelt den Zustand, die
//! Oberflaeche in `ui/` zeichnet ihn; am Handy und ohne Oberflaeche steht dieselbe Bedienung als Liste da.

use jhmod_modul::ansicht::{gruppe, knopf, marke, Ansicht, Kachel, Ton};
use jhmod_modul::oberflaeche::{self, oberflaeche};
use jhmod_modul::werkbank::schirm;
use jhmod_modul::{jhmod_modul, json, Ereignis, Modul, Value};

/// Was eine Figur tun kann: Kennung und Text.
struct Zustand {
    id: String,
    text: String,
}

/// Das Buero mit seinem Demo-Team.
pub struct Buero {
    team: Vec<Value>,
    zustaende: Vec<Zustand>,
    /// Hoechste Fassung der Ansicht, die der Host zeichnet (Ereignis `schirm`).
    schirm: u32,
}

fn wort<'a>(v: &'a Value, feld: &str) -> &'a str {
    v[feld].as_str().unwrap_or_default()
}

fn liste(quelle: &str, feld: &str) -> Vec<Value> {
    let v: Value = quelle.parse().unwrap_or(Value::Null);
    v[feld].as_array().cloned().unwrap_or_default()
}

impl Buero {
    /// Das Buero mit den eingebetteten Daten.
    pub fn neu() -> Buero {
        let zustaende = liste(include_str!("../daten/zustaende.json"), "zustaende");
        Buero {
            team: liste(include_str!("../daten/demo-team.json"), "team"),
            zustaende: zustaende
                .iter()
                .map(|z| Zustand { id: wort(z, "id").into(), text: wort(z, "text").into() })
                .collect(),
            schirm: 0,
        }
    }

    /// Antippen: die Figur wechselt in den naechsten Zustand.
    fn antippen(&mut self, id: &str) {
        let Some(figur) = self.team.iter_mut().find(|f| wort(f, "id") == id) else { return };
        let jetzt = self.zustaende.iter().position(|z| z.id == wort(figur, "zustand")).unwrap_or(0);
        if let Some(z) = self.zustaende.get((jetzt + 1) % self.zustaende.len().max(1)) {
            figur["zustand"] = json!(z.id);
        }
    }

    fn text<'a>(&'a self, zustand: &'a str) -> &'a str {
        self.zustaende.iter().find(|z| z.id == zustand).map_or(zustand, |z| z.text.as_str())
    }

    /// Die Figuren fuer die Oberflaeche, jede mit dem Text zu ihrem Zustand.
    fn daten(&self) -> Value {
        let team: Vec<Value> = self
            .team
            .iter()
            .map(|f| {
                let mut f = f.clone();
                f["zustandText"] = json!(self.text(wort(&f, "zustand")));
                f
            })
            .collect();
        json!({ "demo": true, "team": team })
    }

    fn als_liste(&self) -> Value {
        let kacheln = self
            .team
            .iter()
            .map(|f| {
                Kachel {
                    id: format!("figur:{}", wort(f, "id")),
                    titel: wort(f, "name").into(),
                    untertitel: Some(wort(f, "rolle").into()),
                    marken: vec![marke(self.text(wort(f, "zustand")), Ton::Info)],
                    fakten: vec![],
                    knoepfe: vec![knopf(format!("antippen:{}", wort(f, "id")), "Antippen")],
                }
                .wert()
            })
            .collect();
        gruppe("team", "Demo-Team", false, None, &[], kacheln)
    }
}

impl Modul for Buero {
    fn ereignis(&mut self, e: Ereignis) {
        if let Some(f) = schirm(&e) {
            self.schirm = f;
        } else if let Ereignis::Knopf { id } = e {
            if let Some(wer) = id.strip_prefix("antippen:") {
                self.antippen(wer);
            }
        }
    }

    fn ansicht(&self) -> Ansicht {
        let mut a = Ansicht::neu("Chefbüro");
        let liste = self.als_liste();
        if self.schirm >= oberflaeche::FASSUNG {
            a.inhalt.push(oberflaeche("ui", "Chefbüro", self.daten(), vec![liste]));
        } else {
            a.inhalt.push(liste);
        }
        a
    }
}

jhmod_modul!(Buero, Buero::neu(), abi = 4);

#[cfg(test)]
mod tests {
    use super::*;

    fn tippe(b: &mut Buero, id: &str) {
        b.ereignis(Ereignis::Knopf { id: format!("antippen:{id}") });
    }

    #[test]
    fn demo_team_ist_vollstaendig() {
        let b = Buero::neu();
        assert_eq!(b.team.len(), 5);
        for f in &b.team {
            for feld in ["id", "name", "rolle", "spruch", "haut", "haarfarbe", "haar", "hemd", "extra"] {
                assert!(!wort(f, feld).is_empty(), "{feld} fehlt: {f}");
            }
            assert!(b.zustaende.iter().any(|z| z.id == wort(f, "zustand")), "unbekannter Zustand: {f}");
        }
    }

    #[test]
    fn antippen_geht_einmal_durch_alle_zustaende() {
        let mut b = Buero::neu();
        let anfang = wort(&b.team[0], "zustand").to_string();
        let mut gesehen = Vec::new();
        for _ in 0..b.zustaende.len() {
            tippe(&mut b, "recherche");
            gesehen.push(wort(&b.team[0], "zustand").to_string());
        }
        assert_eq!(gesehen.last(), Some(&anfang));
        gesehen.sort();
        gesehen.dedup();
        assert_eq!(gesehen.len(), b.zustaende.len());
    }

    #[test]
    fn unbekannte_figur_aendert_nichts() {
        let mut b = Buero::neu();
        let vorher = b.daten();
        tippe(&mut b, "niemand");
        assert_eq!(b.daten(), vorher);
    }

    #[test]
    fn liste_ohne_oberflaeche_und_als_ersatz() {
        let mut b = Buero::neu();
        assert_eq!(b.ansicht().wert()["inhalt"][0]["art"], json!("gruppe"));
        b.ereignis(Ereignis::aus_json(json!({ "art": "schirm", "ansicht": 12 })));
        let a = b.ansicht().wert();
        assert_eq!(a["inhalt"][0]["art"], json!("oberflaeche"));
        assert_eq!(a["inhalt"][0]["ersatz"][0]["art"], json!("gruppe"));
        assert_eq!(a["inhalt"][0]["daten"]["team"][1]["zustandText"], json!("macht Pause"));
    }
}
