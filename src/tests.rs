use super::*;
use jhmod_modul::{ki, speicher};

fn frisch() -> Buero {
    speicher::ersatz_leeren();
    Buero::neu()
}

fn melden(b: &mut Buero, name: &str, daten: Value) {
    b.ereignis(Ereignis::aus_json(json!({ "art": "oberflaeche", "name": name, "daten": daten })));
}

fn eigene(b: &Buero, kennung: &str) -> Value {
    let mut s = b.katalog.szenen[0].clone();
    s["id"] = json!(kennung);
    s
}

fn grund(b: &Buero, s: &Value) -> String {
    b.katalog.pruefen(s).expect_err("haette abgelehnt werden muessen")
}

#[test]
fn mitgelieferte_daten_halten_ihre_eigenen_regeln() {
    let b = frisch();
    assert!(b.katalog.szenen.len() >= 3);
    for s in &b.katalog.szenen {
        assert_eq!(b.katalog.pruefen(s), Ok(()), "{}", id(s));
    }
    // Der ganze Katalog als eigene Moebel und Bilder einer Szene: so prueft dieselbe Regel auch ihn.
    for (feld, alle) in [("moebel", &b.katalog.moebel["moebel"]), ("bilder", &b.katalog.bilder)] {
        for (name, stueck) in alle.as_object().unwrap() {
            let mut s = eigene(&b, "probe");
            s[feld] = json!({ name.as_str(): stueck });
            assert_eq!(b.katalog.pruefen(&s), Ok(()), "{feld} {name}");
        }
    }
}

#[test]
fn demo_team_ist_vollstaendig() {
    let b = frisch();
    assert_eq!(b.team.len(), 5);
    for f in &b.team {
        for feld in ["id", "name", "rolle", "spruch", "haut", "haarfarbe", "haar", "hemd", "extra"] {
            assert!(!wort(f, feld).is_empty(), "{feld} fehlt: {f}");
        }
        assert!(b.zustaende().iter().any(|z| id(z) == wort(f, "zustand")), "unbekannter Zustand: {f}");
        assert!(b.katalog.aussehen["haare"][wort(f, "haar")].is_object(), "{f}");
        assert!(b.katalog.aussehen["extras"][wort(f, "extra")].is_object(), "{f}");
    }
}

#[test]
fn antippen_geht_einmal_durch_alle_zustaende() {
    let mut b = frisch();
    let mut gesehen = Vec::new();
    for _ in 0..b.zustaende().len() {
        b.ereignis(Ereignis::Knopf { id: "antippen:recherche".into() });
        gesehen.push(wort(&b.team[0], "zustand").to_string());
    }
    assert_eq!(gesehen.last().map(String::as_str), Some("tippt"));
    gesehen.sort();
    gesehen.dedup();
    assert_eq!(gesehen.len(), b.zustaende().len());
    let vorher = b.team.clone();
    b.ereignis(Ereignis::Knopf { id: "antippen:niemand".into() });
    assert_eq!(b.team, vorher);
}

#[test]
fn schlechte_szenen_nennen_die_stelle() {
    let b = frisch();
    let mit = |pfad: &str, wert: Value| {
        let mut s = eigene(&b, "probe");
        *s.pointer_mut(pfad).unwrap() = wert;
        grund(&b, &s)
    };
    assert!(mit("/titel", json!("a\nb")).contains("szene.titel"));
    assert!(mit("/titel", json!(7)).contains("szene.titel"));
    assert!(mit("/id", json!("../x")).contains("szene.id"));
    assert!(mit("/dinge/1/ort", json!([0, 1e9, 0])).contains("szene.dinge[1].ort"));
    assert!(mit("/dinge/1/ort", json!([0, 0])).contains("3 Zahlen"));
    assert!(mit("/dinge/0/teil", json!("gibtsnicht")).contains("gibtsnicht"));
    assert!(mit("/farben/holo", json!("red;}")).contains("szene.farben.holo"));
    assert!(mit("/licht/oben", json!("$holo")).contains("szene.licht.oben"));
    let mut s = eigene(&b, "probe");
    s["skript"] = json!("x");
    assert!(grund(&b, &s).contains("skript"));
    s.as_object_mut().unwrap().remove("skript");
    s.as_object_mut().unwrap().remove("plaetze");
    assert!(grund(&b, &s).contains("szene.plaetze fehlt"));
    assert!(b.katalog.pruefen(&Value::Null).is_err());
}

#[test]
fn eine_kleine_szene_kann_nicht_riesig_werden() {
    let b = frisch();
    let form = json!({ "ort": [0, 0, 0], "mass": [1, 1, 1], "farbe": "#ffffff", "spiegeln": true, "kranz": 32,
        "reihe": { "zahl": 32, "schritt": [0, 0, 0] } });
    let mut s = eigene(&b, "probe");
    s["moebel"] = json!({ "bombe": { "titel": "x", "formen": [form.clone(), form] } });
    s["dinge"] = json!([{ "teil": "bombe", "ort": [0, 0, 0] }]);
    assert!(grund(&b, &s).contains("Zu viele Formen: 41"), "{}", grund(&b, &s));
    s["dinge"] = json!(vec![json!({ "teil": "holotafel", "ort": [0, 0, 0] }); 30]);
    assert!(grund(&b, &s).contains("Zu viele Bildschirme"));
}

#[test]
fn eigene_szene_sichern_waehlen_loeschen() {
    let mut b = frisch();
    let s = eigene(&b, "eigen-1");
    melden(&mut b, "szene_sichern", json!({ "szene": s }));
    assert_eq!(b.meldung.as_ref().map(|m| m.2), Some(false), "{:?}", b.meldung);
    // Ein neues Modul liest dasselbe: es ueberlebt den Neustart.
    assert_eq!(id(Ablage::lesen().unwrap().jetzige(&Buero::neu().katalog)), "eigen-1");
    melden(&mut b, "szene_sichern", json!({ "szene": s }));
    assert_eq!(b.meldung.as_ref().map(|m| (m.0, m.2)), Some((2, true)));
    melden(&mut b, "szene_sichern", json!({ "szene": s, "ersetzen": true }));
    assert!(!b.meldung.as_ref().unwrap().2);
    b.ereignis(Ereignis::Knopf { id: "szene:altbau".into() });
    assert_eq!(id(Ablage::lesen().unwrap().jetzige(&b.katalog)), "altbau");
    melden(&mut b, "szene_loeschen", json!({ "id": "altbau" }));
    assert!(b.meldung.as_ref().unwrap().2);
    melden(&mut b, "szene_loeschen", json!({ "id": "eigen-1" }));
    assert!(Ablage::lesen().unwrap().eigene.is_empty());
}

#[test]
fn mitgelieferte_szene_bleibt_heil() {
    let b = frisch();
    let r = Ablage::sichern(&b.katalog, b.katalog.szenen[0].clone(), true);
    assert_eq!(r.err().map(|n| n.code), Some("szene_mitgeliefert"));
}

#[test]
fn unlesbare_ablage_wird_gezeigt_und_nie_ueberschrieben() {
    let mut b = frisch();
    speicher::schreiben("szenen", "{kaputt").unwrap();
    let s = eigene(&b, "eigen-1");
    melden(&mut b, "szene_sichern", json!({ "szene": s }));
    assert!(b.meldung.as_ref().unwrap().2);
    assert_eq!(speicher::lesen("szenen").unwrap().as_deref(), Some("{kaputt"));
    assert!(b.ansicht().wert()["inhalt"][0]["text"].as_str().unwrap().contains("nicht lesen"));
}

#[test]
fn ansicht_passt_mit_der_groessten_szene_in_die_bruecke() {
    let mut b = frisch();
    let mut s = eigene(&b, "eigen-1");
    let ding = json!({ "teil": "kiste", "ort": [0, 0, 0] });
    let mut m = Value::Null;
    for n in 0..40 {
        let mut mehr = s.clone();
        let formen = vec![json!({ "ort": [0.123, 0.123, 0.123], "mass": [0.1, 0.1, 0.1], "farbe": "#123456" }); 17];
        mehr["moebel"][format!("stueck-{n}")] = json!({ "titel": "x", "formen": formen });
        if b.katalog.pruefen(&mehr).is_err() {
            break;
        }
        s = mehr;
        m = json!(s.to_string().len());
    }
    assert!(m.as_u64().unwrap() > 40_000, "{m}");
    s["dinge"] = json!([ding]);
    melden(&mut b, "szene_sichern", json!({ "szene": s }));
    b.ereignis(Ereignis::aus_json(json!({ "art": "schirm", "ansicht": 12 })));
    let bytes = b.ansicht().wert().to_string().len();
    assert!(bytes < 125_000, "{bytes} Bytes");
}

#[test]
fn liste_ohne_oberflaeche_und_als_ersatz() {
    let mut b = frisch();
    assert_eq!(b.ansicht().wert()["inhalt"][0]["art"], json!("gruppe"));
    b.ereignis(Ereignis::aus_json(json!({ "art": "schirm", "ansicht": 12 })));
    let a = b.ansicht().wert();
    assert_eq!(a["inhalt"][0]["art"], json!("oberflaeche"));
    assert_eq!(a["inhalt"][0]["ersatz"][1]["id"], json!("szenen"));
    assert_eq!(a["inhalt"][0]["daten"]["szene"]["id"], json!("leitstand"));
}

#[test]
fn ki_karte_und_angebot_passen_zusammen() {
    let mut m: Value = include_str!("../jhmod.json").parse().unwrap();
    assert_eq!(m["bietet"], json!(werkzeuge::NAMEN));
    m["werkzeuge"] = m["bietet"].clone();
    let b = ki::pruefen(&m, Some(include_bytes!("../ki.md")));
    assert!(b.is_empty(), "{b:?}");
}

/// Ruft jedes Werkzeug wie der Host und legt die echten Antworten fuer die Schnittstellendatei ab.
#[test]
fn jedes_angebotene_werkzeug_antwortet() {
    let mut b = frisch();
    let mut klein = json!({ "format": "jhmod-buero-szene", "version": 1, "id": "mond", "titel": "Mondbasis",
        "arbeitsplatz": "schwebepult", "plaetze": [{ "ort": [0, 0, 0] }], "dinge": [{ "teil": "deck", "ort": [0, 0, 0] }] });
    let ablauf = [
        ("buero_szenen", json!({})),
        ("buero_katalog", json!({ "teil": "farben" })),
        ("buero_szene_sichern", json!({ "szene": klein })),
        ("buero_szene_lesen", json!({ "id": "mond" })),
        ("buero_szene_waehlen", json!({ "id": "raumschiff" })),
        ("buero_szene_loeschen", json!({ "id": "mond" })),
    ];
    let mut beispiele = json!({});
    for (name, eingabe) in ablauf {
        let e = json!({ "art": "eingabe", "id": name, "wert": eingabe.to_string() });
        let hin = angebot::ereignis_wie_host(&mut b, e);
        let aus = hin["antwort"]["wert"].clone();
        assert_eq!(aus["ok"], json!(true), "{name}: {aus}");
        beispiele[name] = json!({ "eingabe": eingabe, "ausgabe": aus });
    }
    klein["version"] = json!(2);
    let nein = werkzeuge::rufen(&b.katalog, "buero_szene_sichern", &json!({ "szene": klein }));
    assert_eq!(nein["code"], json!("szene_ungueltig"));
    assert!(!nein["next"].as_str().unwrap().is_empty());
    std::fs::write(concat!(env!("CARGO_MANIFEST_DIR"), "/target/beispiele.json"), beispiele.to_string()).unwrap();
}
