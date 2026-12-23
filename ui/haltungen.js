// Haltungen als Zahlen: jede Kennung aus daten/zustaende.json hat hier ihren Eintrag. Der Zeichner geht weich von einer zur
// naechsten; schwingen legt eine Bewegung darueber. Winkel im Bogenmass, vor = zum Schreibtisch hin.
//
// steh 0 sitzt, 1 steht | huepf Hoehe des Huepfens | vor Oberkoerper | kopfVor, kopfSeit Kopf
// arm*: heben (0 haengt, 1.5 nach vorn, 3 nach oben), aus (zur Seite), beuge (Ellbogen)
// auge 0 zu, 1 offen, darueber aufgerissen | mund Breite, offen | braue Neigung (negativ = boese) | schild 0 oder 1

const RUHE = {
  steh: 0, huepf: 0, vor: 0.1, kopfVor: 0.08, kopfSeit: 0, linksHeben: 0.75, linksAus: 0.12, linksBeuge: 0.85, rechtsHeben: 0.75,
  rechtsAus: 0.12, rechtsBeuge: 0.85, auge: 1, mund: 0.6, offen: 0.12, braue: 0, schild: 0,
};
const h = (werte, schwingen) => ({ ...RUHE, ...werte, schwingen });

export const FELDER = Object.keys(RUHE);
const { sin, abs, max } = Math;

/** schwingen(zeit, p): p ist die weiche Haltung dieses Bildes und wird veraendert. */
export const HALTUNGEN = {
  tippt: h({ kopfVor: 0.2 }, (t, p) => {
    p.linksHeben += max(0, sin(t * 17)) * 0.13; p.rechtsHeben += max(0, sin(t * 17 + 2.4)) * 0.13; p.kopfSeit += sin(t * 0.7) * 0.12;
  }),
  winkt: h({ steh: 1, vor: 0, kopfVor: -0.1, rechtsHeben: 2.9, rechtsAus: 0.35, rechtsBeuge: 0.2, linksHeben: 0.1, linksBeuge: 0.2, mund: 1, offen: 0.35, braue: 0.15 }, (t, p) => {
    p.rechtsAus += sin(t * 9) * 0.32; p.kopfSeit += sin(t * 2) * 0.1;
  }),
  redet: h({ kopfVor: -0.02, rechtsHeben: 1.1, rechtsAus: 0.45, rechtsBeuge: 1.1, mund: 0.8 }, (t, p) => {
    p.offen = 0.15 + abs(sin(t * 8.3) * sin(t * 3.1 + 1)) * 0.75; p.rechtsHeben += sin(t * 3.4) * 0.28; p.kopfVor += sin(t * 4.1) * 0.05; p.kopfSeit += sin(t * 1.3) * 0.16;
  }),
  jubelt: h({ steh: 1, vor: -0.05, kopfVor: -0.16, linksHeben: 2.9, rechtsHeben: 2.9, linksAus: 0.45, rechtsAus: 0.45, linksBeuge: 0.15, rechtsBeuge: 0.15, mund: 1.2, offen: 0.8, braue: 0.2 }, (t, p) => {
    p.huepf += abs(sin(t * 6)) * 0.22; p.linksAus += sin(t * 12) * 0.12; p.rechtsAus -= sin(t * 12) * 0.12;
  }),
  schreck: h({ vor: -0.3, kopfVor: -0.12, linksHeben: 1.9, rechtsHeben: 1.9, linksAus: 0.25, rechtsAus: 0.25, linksBeuge: 1.7, rechtsBeuge: 1.7, auge: 1.45, mund: 0.45, offen: 0.95, braue: 0.4 }, (t, p) => {
    p.kopfSeit += sin(t * 41) * 0.035; p.huepf += 0.01 * sin(t * 47) + 0.01;
  }),
  doest: h({ vor: 0.42, kopfVor: 0.5, kopfSeit: 0.28, linksHeben: 0.95, rechtsHeben: 0.95, linksBeuge: 0.9, rechtsBeuge: 0.9, auge: 0.06, mund: 0.4, offen: 0.25 }, (t, p) => {
    p.vor += sin(t * 1.5) * 0.035; p.kopfVor += sin(t * 1.5 + 0.4) * 0.05;
  }),
  streikt: h({ steh: 1, vor: 0, kopfVor: 0, linksHeben: 0.2, linksAus: 0.55, linksBeuge: 1.5, rechtsHeben: 2.5, rechtsAus: 0.1, rechtsBeuge: 0.5, mund: 0.9, offen: 0.5, braue: -0.45, schild: 1 }, (t, p) => {
    p.rechtsHeben += sin(t * 4.5) * 0.17; p.offen = 0.2 + abs(sin(t * 4.5)) * 0.6; p.kopfSeit += sin(t * 2.2) * 0.12;
  }),
};
