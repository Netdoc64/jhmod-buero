//! Was das Modul Jihad und anderen anbietet (`bietet`): alles, was ein Mensch an einer Szene einstellen kann.

use jhmod_modul::{json, Value};

use crate::ablage::{Ablage, Nein};
use crate::szene::{id, Katalog};

/// Namen der angebotenen Werkzeuge.
pub const NAMEN: [&str; 6] = [
    "buero_szenen",
    "buero_szene_lesen",
    "buero_katalog",
    "buero_szene_waehlen",
    "buero_szene_sichern",
    "buero_szene_loeschen",
];

/// Verarbeitet einen Ruf.
pub fn rufen(k: &Katalog, name: &str, args: &Value) -> Value {
    let wer = args["id"].as_str().unwrap_or_default();
    let r = match name {
        "buero_szenen" => Ablage::lesen().map(|a| stand(k, &a)),
        "buero_szene_lesen" => Ablage::lesen().and_then(|a| {
            let s = if wer.is_empty() { Some(a.jetzige(k)) } else { a.finden(k, wer) };
            s.map(|s| json!({ "ok": true, "szene": s })).ok_or(Nein {
                code: "szene_unbekannt",
                text: "Diese Szene gibt es nicht.".into(),
                next: "Die Liste der Szenen ansehen.",
            })
        }),
        "buero_katalog" => katalog(k, args["teil"].as_str().unwrap_or("uebersicht")),
        "buero_szene_waehlen" => Ablage::waehlen(k, wer).map(|a| stand(k, &a)),
        "buero_szene_sichern" => {
            Ablage::sichern(k, args["szene"].clone(), args["ersetzen"] == json!(true)).map(|a| stand(k, &a))
        }
        "buero_szene_loeschen" => Ablage::loeschen(k, wer).map(|a| stand(k, &a)),
        _ => Err(Nein {
            code: "werkzeug_unbekannt",
            text: "Dieses Werkzeug bietet das Modul nicht an.".into(),
            next: "",
        }),
    };
    r.unwrap_or_else(|n| json!({ "ok": false, "code": n.code, "message": n.text, "next": n.next }))
}

fn stand(k: &Katalog, a: &Ablage) -> Value {
    json!({ "ok": true, "jetzt": id(a.jetzige(k)), "szenen": a.liste(k) })
}

/// Ein Teil des Katalogs; ohne Wunsch nur Kennung und Name, damit eine KI nicht alles lesen muss.
fn katalog(k: &Katalog, teil: &str) -> Result<Value, Nein> {
    let namen = |v: &Value| -> Value {
        v.as_object().map(|o| o.iter().map(|(n, x)| (n.clone(), x["titel"].clone())).collect()).unwrap_or_default()
    };
    let inhalt = match teil {
        "uebersicht" => json!({ "moebel": namen(&k.moebel["moebel"]), "bilder": namen(&k.bilder) }),
        "regeln" => k.regeln.clone(),
        "farben" | "moebel" => k.moebel[teil].clone(),
        "bilder" => k.bilder.clone(),
        _ => {
            return Err(Nein {
                code: "teil_unbekannt",
                text: "Diesen Teil hat der Katalog nicht.".into(),
                next: "Einen von uebersicht, regeln, farben, moebel oder bilder nehmen.",
            })
        }
    };
    Ok(json!({ "ok": true, "teil": teil, "inhalt": inhalt }))
}
