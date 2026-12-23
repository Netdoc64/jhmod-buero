//! Szenen pruefen: jede eigene oder fremde Szene muss zu `daten/regeln.json` passen. Welche Felder es gibt und wie
//! gross etwas sein darf, steht nur dort.

use jhmod_modul::{json, Map, Value};

/// Die mitgelieferten Daten, einmal gelesen.
pub struct Katalog {
    /// `regeln.json`
    pub regeln: Value,
    /// Farben und Moebel aus `moebel.json`
    pub moebel: Value,
    /// Inhalte der Bildschirme aus `bilder.json`
    pub bilder: Value,
    /// Frisuren und Zubehoer aus `aussehen.json`
    pub aussehen: Value,
    /// Mitgelieferte Szenen aus `szenen.json`
    pub szenen: Vec<Value>,
}

/// Liest eine eingebettete Datei ohne ihren Hinweis.
pub fn quelle(text: &str) -> Value {
    let mut v: Value = text.parse().unwrap_or(Value::Null);
    if let Some(o) = v.as_object_mut() {
        o.remove("hinweis");
    }
    v
}

impl Katalog {
    /// Der Katalog aus den eingebetteten Dateien.
    pub fn neu() -> Katalog {
        let szenen = quelle(include_str!("../daten/szenen.json"));
        Katalog {
            regeln: quelle(include_str!("../daten/regeln.json")),
            moebel: quelle(include_str!("../daten/moebel.json")),
            bilder: quelle(include_str!("../daten/bilder.json"))["bilder"].take(),
            aussehen: quelle(include_str!("../daten/aussehen.json")),
            szenen: szenen["szenen"].as_array().cloned().unwrap_or_default(),
        }
    }

    /// Eine Grenze aus `gesamt`.
    pub fn grenze(&self, name: &str) -> usize {
        self.regeln["gesamt"][name].as_u64().unwrap_or(0) as usize
    }

    /// Passt die Szene? Sonst ein Satz, der die Stelle nennt.
    pub fn pruefen(&self, szene: &Value) -> Result<(), String> {
        let bytes = szene.to_string().len();
        if bytes > self.grenze("szeneBytes") {
            return Err(format!("Die Szene ist zu groß: {bytes} Bytes, erlaubt sind {}.", self.grenze("szeneBytes")));
        }
        self.form("szene", szene, szene, "szene")?;
        let (mut formen, mut glas) = (0, 0);
        let mut dazu = |teil: &Value, mal: usize| {
            let m = self.finden(szene, "moebel", teil.as_str().unwrap_or_default());
            formen += mal * eintraege(&m["formen"]).iter().map(formen_zahl).sum::<usize>();
            glas += mal * eintraege(&m["glas"]).len();
        };
        for d in eintraege(&szene["dinge"]) {
            dazu(&d["teil"], 1);
        }
        dazu(&szene["arbeitsplatz"], eintraege(&szene["plaetze"]).len());
        for (was, ist, name) in [("Formen", formen, "formen"), ("Bildschirme", glas, "glas")] {
            if ist > self.grenze(name) {
                return Err(format!("Zu viele {was}: {ist}, erlaubt sind {}.", self.grenze(name)));
            }
        }
        Ok(())
    }

    /// Moebel oder Bild: erst aus der Szene, dann aus dem Katalog.
    fn finden<'a>(&'a self, szene: &'a Value, auf: &str, id: &str) -> &'a Value {
        let eigen = &szene[auf][id];
        if !eigen.is_null() {
            return eigen;
        }
        if auf == "moebel" {
            &self.moebel["moebel"][id]
        } else {
            &self.bilder[id]
        }
    }

    fn form(&self, name: &str, wert: &Value, szene: &Value, pfad: &str) -> Result<(), String> {
        let felder = self.regeln["formen"][name].as_object().ok_or(format!("Unbekannte Form {name}."))?;
        let Some(o) = wert.as_object() else { return Err(format!("{pfad} muss ein Eintrag mit Feldern sein.")) };
        for k in o.keys() {
            if !felder.contains_key(k) {
                let erlaubt: Vec<&str> = felder.keys().map(String::as_str).collect();
                return Err(format!("{pfad} kennt kein Feld „{}“. Es gibt: {}.", kurz(k), erlaubt.join(", ")));
            }
        }
        for (k, regel) in felder {
            match o.get(k) {
                Some(v) => self.feld(regel, v, szene, &format!("{pfad}.{k}"))?,
                None if regel["pflicht"] == json!(true) => return Err(format!("{pfad}.{k} fehlt.")),
                None => {}
            }
        }
        Ok(())
    }

    fn feld(&self, r: &Value, v: &Value, szene: &Value, pfad: &str) -> Result<(), String> {
        let wort = v.as_str().unwrap_or_default();
        let max = r["max"].as_u64().unwrap_or(0) as usize;
        match r["art"].as_str().unwrap_or_default() {
            "zahl" => zahl(r, v, pfad),
            "zahlen" => {
                let soll = r["zahl"].as_u64().unwrap_or(0) as usize;
                let l = eintraege(v);
                if l.len() != soll {
                    return Err(format!("{pfad} braucht {soll} Zahlen."));
                }
                l.iter().try_for_each(|x| zahl(r, x, pfad))
            }
            "janein" if v.is_boolean() => Ok(()),
            "janein" => Err(format!("{pfad} muss true oder false sein.")),
            "text" if v.is_string() && wort.chars().count() <= max && !wort.chars().any(char::is_control) => Ok(()),
            "text" => Err(format!("{pfad} muss ein Text mit höchstens {max} Zeichen in einer Zeile sein.")),
            "kennung" if kennung(wort) => Ok(()),
            "kennung" => Err(format!("{pfad} darf nur a-z, 0-9 und - enthalten, höchstens 40 Zeichen.")),
            "farbe" if hex(wort) => Ok(()),
            "farbe" if r["fest"] != json!(true) && wort.strip_prefix('$').is_some_and(kennung) => Ok(()),
            "farbe" => Err(format!("{pfad} muss eine Farbe wie #35d6ff sein.")),
            "wahl" if eintraege(&r["wahl"]).contains(v) => Ok(()),
            "wahl" => Err(format!("{pfad} muss eines davon sein: {}.", r["wahl"])),
            "verweis" => {
                let auf = r["auf"].as_str().unwrap_or_default();
                if self.finden(szene, auf, wort).is_object() {
                    return Ok(());
                }
                Err(format!("{pfad}: „{}“ gibt es weder in der Szene noch im Katalog unter {auf}.", kurz(wort)))
            }
            "form" => self.form(r["name"].as_str().unwrap_or_default(), v, szene, pfad),
            "liste" => {
                let Some(l) = v.as_array() else { return Err(format!("{pfad} muss eine Liste sein.")) };
                if l.len() > max {
                    return Err(format!("{pfad} hat {} Einträge, erlaubt sind {max}.", l.len()));
                }
                l.iter().enumerate().try_for_each(|(i, x)| self.feld(&r["von"], x, szene, &format!("{pfad}[{i}]")))
            }
            "namen" => {
                let Some(o) = v.as_object() else { return Err(format!("{pfad} muss benannte Einträge haben.")) };
                if o.len() > max {
                    return Err(format!("{pfad} hat {} Einträge, erlaubt sind {max}.", o.len()));
                }
                o.iter().try_for_each(|(k, x)| {
                    if !kennung(k) {
                        return Err(format!("{pfad}: der Name „{}“ darf nur a-z, 0-9 und - enthalten.", kurz(k)));
                    }
                    self.feld(&r["von"], x, szene, &format!("{pfad}.{k}"))
                })
            }
            art => Err(format!("Unbekannte Regel {art} bei {pfad}.")),
        }
    }
}

fn eintraege(v: &Value) -> &[Value] {
    v.as_array().map_or(&[], Vec::as_slice)
}

fn zahl(r: &Value, v: &Value, pfad: &str) -> Result<(), String> {
    let (min, max) = (r["min"].as_f64().unwrap_or(0.0), r["max"].as_f64().unwrap_or(0.0));
    let ganz = r["ganz"] == json!(true);
    match v.as_f64() {
        Some(z) if z >= min && z <= max && (!ganz || z.fract() == 0.0) => Ok(()),
        _ => Err(format!("{pfad} muss eine {}Zahl von {min} bis {max} sein.", if ganz { "ganze " } else { "" })),
    }
}

/// Wie viele Teile eine Form nach allen Wiederholungen ergibt; `formenZahl` in `ui/bau.js` rechnet genauso.
fn formen_zahl(f: &Value) -> usize {
    let n = |v: &Value| v.as_f64().unwrap_or(1.0) as usize;
    n(&f["reihe"]["zahl"]) * n(&f["kranz"]) * if f["spiegeln"] == json!(true) { 2 } else { 1 }
}

fn kennung(s: &str) -> bool {
    (1..=40).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn hex(s: &str) -> bool {
    s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|b| b.is_ascii_hexdigit())
}

/// Fremder Text in einer Meldung: kurz und ohne Steuerzeichen.
fn kurz(s: &str) -> String {
    s.chars().filter(|c| !c.is_control()).take(40).collect()
}

/// Die Kennung einer Szene.
pub fn id(s: &Value) -> &str {
    s["id"].as_str().unwrap_or_default()
}

/// Eigene Szenen als Feld fuer die Ablage.
pub fn als_ablage(eigene: &[Value], gewaehlt: &str) -> Value {
    let mut m = Map::new();
    m.insert("szenen".into(), json!(eigene));
    m.insert("gewaehlt".into(), json!(gewaehlt));
    Value::Object(m)
}
