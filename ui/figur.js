// Eine Figur: Koerper und Gesicht. Haltungen, Frisuren und Zubehoer kommen aus den Daten. Sie schaut nach +z (zur Kamera).
import { formen, GRUND, lage } from './bau.js';

const HOLZ = '#e0ad74', { sin, abs, max } = Math;

/** Schwingungen eines Zustands auf die weiche Haltung p legen (zustaende.json, bewegung). */
export function schwingen(p, bewegung, z) {
  for (const b of bewegung) {
    let w = sin(z * b.tempo + (b.phase ?? 0));
    if (b.mal) w *= sin(z * b.mal.tempo + (b.mal.phase ?? 0));
    p[b.feld] += (b.welle === 'betrag' ? abs(w) : b.welle === 'oben' ? max(0, w) : w) * b.weg;
  }
}

/** Eine Figur: haelt ihre weiche Haltung. */
export class Figur {
  constructor(ort, versatz) {
    this.o = lage(GRUND, ort[0], ort[1], ort[2], 0, ort[3], 0);
    this.versatz = versatz;
    this.jetzt = null;
    this.kopf = [ort[0], ort[1] + 2, ort[2]];
    // Namensschild an der Tischkante, damit Gesicht und Haende frei bleiben.
    const kante = lage(this.o, 0, 0.6, 1.2);
    this.schild = [kante[3], kante[7], kante[11]];
  }

  /** w die Figur, haltung {ruhe, zustand}, aussehen {haare, extras}, namen die Farben der Szene. */
  zeichnen(t, w, { ruhe, zustand }, aussehen, szenenfarben, zeit, dt) {
    const ziel = { ...ruhe, ...zustand.haltung };
    if (!this.jetzt) this.jetzt = { ...ziel };
    const nah = 1 - Math.exp(-dt * 9), p = {};
    for (const k in ruhe) { this.jetzt[k] += (ziel[k] - this.jetzt[k]) * nah; p[k] = this.jetzt[k]; }
    const z = zeit + this.versatz;
    schwingen(p, zustand.bewegung, z);
    const namen = { ...szenenfarben, haar: w.haarfarbe, haut: w.haut, hemd: w.hemd };

    const hose = '#46506e', schuh = '#2b2d3a', haut = w.haut, hemd = w.hemd;
    // Beine: im Sitzen nach vorn geklappt, im Stehen gerade.
    const huefte = 0.6 + p.steh * 0.14 + p.huepf, klapp = 1 - p.steh;
    for (const s of [-1, 1]) {
      const bein = lage(this.o, s * 0.14, huefte, -0.08, -1.45 * klapp, 0, 0);
      t.quader(bein, 0, -0.19, 0, 0.1, 0.22, 0.11, 0.1, hose);
      const unten = lage(bein, 0, -0.36, 0, 1.45 * klapp, 0, 0);
      t.quader(unten, 0, -0.12, 0, 0.085, 0.18, 0.09, 0.08, hose);
      t.quader(unten, 0, -0.31, 0.05, 0.1, 0.065, 0.16, 0.06, schuh);
    }
    const rumpf = lage(this.o, 0, huefte, -0.08, p.vor, 0, 0);
    const atem = 1 + Math.sin(z * 1.9) * 0.012;
    t.quader(rumpf, 0, 0.3, 0, 0.28 * atem, 0.34, 0.2 * atem, 0.18, hemd);
    const extra = aussehen.extras[w.extra], haar = aussehen.haare[w.haar];
    if (extra?.am === 'rumpf') formen(t, rumpf, extra.formen, namen);
    this.arm(t, rumpf, -1, p.rechtsHeben, p.rechtsAus, p.rechtsBeuge, hemd, haut, p.schild);
    this.arm(t, rumpf, 1, p.linksHeben, p.linksAus, p.linksBeuge, hemd, haut, 0);

    // Kopf: gross, das macht die Spielzeugfigur.
    const k = lage(rumpf, 0, 0.66, 0.02, p.kopfVor, p.kopfSeit, 0);
    t.quader(k, 0, 0.34, 0, 0.37, 0.35, 0.34, 0.3, haut);
    for (const s of [-1, 1]) {
      t.kugel(k, s * 0.37, 0.3, 0, 0.075, haut);
      const zu = Math.sin(z * 1.1 + this.versatz) > 0.985 ? 0.08 : 1, auge = p.auge * zu;
      t.quader(k, s * 0.135, 0.35, 0.325, 0.045 * Math.max(1, p.auge), Math.max(0.01, 0.062 * auge), 0.03, 0.03, '#26202a');
      if (auge > 0.5) t.kugel(k, s * 0.135 + 0.015, 0.378, 0.354, 0.013, '#ffffff', 1);
      t.quader(k, s * 0.14, 0.475 + Math.max(0, p.braue) * 0.06, 0.32, 0.065, 0.014, 0.02, 0.014, w.haarfarbe, 0, 0, 0, -s * p.braue);
      t.quader(k, s * 0.225, 0.235, 0.29, 0.05, 0.028, 0.02, 0.02, '#ef8f86');
    }
    t.kugel(k, 0, 0.285, 0.345, 0.034, haut);
    t.quader(k, 0, 0.175, 0.318, 0.075 * p.mund, 0.01 + 0.055 * p.offen, 0.02, 0.018, '#7a2f3a');
    if (haar) formen(t, k, haar.formen, namen);
    if (extra && extra.am !== 'rumpf') formen(t, k, extra.formen, namen);
    this.kopf = [k[3] + k[1] * 0.95, k[7] + k[5] * 0.95, k[11] + k[9] * 0.95];
  }

  arm(t, rumpf, s, heben, aus, beuge, hemd, haut, schild) {
    const oben = lage(rumpf, s * 0.31, 0.52, 0, -heben, 0, s * aus);
    t.quader(oben, 0, -0.13, 0, 0.08, 0.19, 0.08, 0.08, hemd);
    const unten = lage(oben, 0, -0.27, 0, -beuge, 0, 0);
    t.quader(unten, 0, -0.1, 0, 0.068, 0.15, 0.068, 0.068, haut);
    t.kugel(unten, 0, -0.25, 0, 0.088, haut);
    if (schild < 0.05) return;
    const v = lage(unten, 0, -0.25, 0, heben + beuge, 0, 0);
    t.quader(v, 0, 0.3 * schild, 0.04, 0.028, 0.45 * schild, 0.028, 0.02, HOLZ);
    t.quader(v, 0, 0.86 * schild, 0.08, 0.42 * schild, 0.26 * schild, 0.03, 0.03, '#fff6dc', 0.15);
    t.quader(v, 0, 0.93 * schild, 0.115, 0.3 * schild, 0.035, 0.012, 0.01, '#d4483f');
    t.quader(v, 0, 0.79 * schild, 0.115, 0.2 * schild, 0.035, 0.012, 0.01, '#d4483f');
  }
}
