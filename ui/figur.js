// Teile sammeln und daraus Raum, Tische und Figuren bauen. Eine Figur schaut nach +z (zur Kamera), ihr Tisch steht davor.
import { JE_TEIL } from './zeichner.js';
import { FELDER, HALTUNGEN } from './haltungen.js';

const GRUND = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);

/** Lage unter einer anderen: erst verschieben, dann um y, x und z drehen. */
export function lage(o, x, y, z, rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const a = cy * cz + sy * sx * sz, b = sy * sx * cz - cy * sz, c = sy * cx;
  const d = cx * sz, e = cx * cz, f = -sx;
  const g = cy * sx * sz - sy * cz, h = sy * sz + cy * sx * cz, i = cy * cx;
  const m = new Float32Array(12);
  for (let r = 0; r < 12; r += 4) {
    const p = o[r], q = o[r + 1], s = o[r + 2];
    m[r] = p * a + q * d + s * g; m[r + 1] = p * b + q * e + s * h; m[r + 2] = p * c + q * f + s * i;
    m[r + 3] = p * x + q * y + s * z + o[r + 3];
  }
  return m;
}

const farben = new Map();
export function farbe(text) {
  let f = farben.get(text);
  if (!f) {
    const n = /^#[0-9a-f]{6}$/i.test(text) ? parseInt(text.slice(1), 16) : 0x999999;
    f = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    farben.set(text, f);
  }
  return f;
}

/** Waechst selbst; fest() merkt sich, was in jedem Bild gleich bleibt (der Raum). */
export class Teile {
  constructor() { this.daten = new Float32Array(JE_TEIL * 256); this.anzahl = 0; this.boden = 0; }
  fest() { this.boden = this.anzahl; }
  neu() { this.anzahl = this.boden; }
  /** Abgerundeter Quader: Mitte und Drehung unter o, halbe Masse, Rundung, Farbe, Leuchten. */
  quader(o, x, y, z, b, h, t, r, f, leuchten = 0, rx = 0, ry = 0, rz = 0) {
    if ((this.anzahl + 1) * JE_TEIL > this.daten.length) { const neu = new Float32Array(this.daten.length * 2); neu.set(this.daten); this.daten = neu; }
    const ab = this.anzahl++ * JE_TEIL, c = farbe(f), d = this.daten;
    d.set(lage(o, x, y, z, rx, ry, rz), ab);
    d[ab + 12] = b; d[ab + 13] = h; d[ab + 14] = t; d[ab + 15] = r;
    d[ab + 16] = c[0]; d[ab + 17] = c[1]; d[ab + 18] = c[2]; d[ab + 19] = leuchten;
  }
  kugel(o, x, y, z, r, f, leuchten = 0) { this.quader(o, x, y, z, r, r, r, r, f, leuchten); }
}

/** Plaetze im Halbkreis, hinten hoeher gestaffelt durch die Kamera: [x, z, Drehung]. Hinten drei, vorn zwei, danach weitere Reihen. */
export function plaetze(anzahl) {
  const aus = [];
  for (let reihe = 0; aus.length < anzahl; reihe++) {
    const breit = reihe % 2 === 0 ? 3 : 2;
    for (let i = 0; i < breit && aus.length < anzahl; i++) {
      const x = (i - (breit - 1) / 2) * 2.9;
      aus.push([x, reihe * 2.35 - 2.3, -x * 0.07]);
    }
  }
  return aus;
}

const HOLZ = '#e0ad74', DUNKEL = '#3b3f52', WEISS = '#f6f2ea';

export function raum(t, orte) {
  const g = GRUND;
  t.quader(g, 0, -0.15, 0, 6.2, 0.15, 4.4, 0.12, '#b98d66');
  t.quader(g, 0, 0.012, 0.1, 5.2, 0.015, 3.5, 0.015, '#8fa9c9');
  t.quader(g, 0, 1.75, -4.3, 6.2, 1.9, 0.12, 0.1, '#f2dcc0');
  t.quader(g, 0, 0.12, -4.16, 6.1, 0.14, 0.05, 0.03, WEISS);
  for (const x of [-3.9, 3.9]) {
    t.quader(g, x, 2.15, -4.17, 1.05, 0.85, 0.06, 0.06, WEISS);
    t.quader(g, x, 2.15, -4.12, 0.93, 0.73, 0.04, 0.03, '#a8dcf5', 0.45);
    t.quader(g, x, 2.15, -4.07, 0.04, 0.75, 0.03, 0.02, WEISS);
  }
  // Tafel mit einer Kurve, die leider nach unten zeigt.
  t.quader(g, 0, 2.2, -4.15, 1.35, 0.78, 0.05, 0.05, HOLZ);
  t.quader(g, 0, 2.2, -4.1, 1.26, 0.69, 0.04, 0.03, WEISS);
  [[-0.85, 2.55, -0.25], [-0.35, 2.42, -0.35], [0.15, 2.33, 0.2], [0.65, 2.12, -0.85]].forEach(([x, y, w]) => t.quader(g, x, y, -4.04, 0.3, 0.035, 0.02, 0.02, '#e2574c', 0.2, 0, 0, w));
  // Pflanze und Kaffeemaschine.
  t.quader(g, -5.35, 0.32, -3.3, 0.3, 0.32, 0.3, 0.1, '#d9694f');
  for (let i = 0; i < 6; i++) t.quader(lage(g, -5.35, 0.62, -3.3, 0, i * 1.047, 0), 0, 0.42, 0.2, 0.11, 0.5, 0.05, 0.05, i % 2 ? '#4f9d5d' : '#69b86f', 0, 0.45);
  t.quader(g, 5.3, 0.45, -3.45, 0.55, 0.45, 0.42, 0.06, HOLZ);
  t.quader(g, 5.3, 1.22, -3.5, 0.3, 0.32, 0.26, 0.08, '#d4483f');
  t.quader(g, 5.3, 1.17, -3.26, 0.17, 0.13, 0.05, 0.03, DUNKEL);
  t.quader(g, 5.3, 0.98, -3.12, 0.08, 0.08, 0.08, 0.03, WEISS);
  for (const [x, z, dreh] of orte) tisch(t, lage(g, x, 0, z, 0, dreh, 0));
}

function tisch(t, o) {
  t.quader(o, 0, 0.8, 0.72, 0.98, 0.05, 0.44, 0.045, HOLZ);
  for (const x of [-0.85, 0.85]) t.quader(o, x, 0.38, 0.72, 0.06, 0.38, 0.36, 0.05, WEISS);
  // Bildschirm seitlich, damit das Gesicht frei bleibt.
  t.quader(o, 0.62, 0.87, 0.72, 0.13, 0.02, 0.1, 0.02, DUNKEL);
  t.quader(o, 0.62, 0.98, 0.74, 0.03, 0.12, 0.03, 0.02, DUNKEL);
  t.quader(o, 0.62, 1.2, 0.74, 0.3, 0.2, 0.035, 0.035, DUNKEL, 0, 0, 0.5);
  t.quader(o, -0.02, 0.865, 0.62, 0.3, 0.018, 0.11, 0.018, '#dfe3ee');
  t.quader(o, -0.66, 0.93, 0.84, 0.07, 0.08, 0.07, 0.03, '#ffffff');
  t.quader(o, -0.66, 0.99, 0.84, 0.055, 0.025, 0.055, 0.02, '#5b3522');
  // Stuhl.
  t.quader(o, 0, 0.46, -0.12, 0.33, 0.06, 0.31, 0.06, DUNKEL);
  t.quader(o, 0, 0.86, -0.42, 0.31, 0.32, 0.055, 0.055, DUNKEL);
  t.quader(o, 0, 0.22, -0.12, 0.05, 0.2, 0.05, 0.03, '#8d93a6');
  t.quader(o, 0, 0.05, -0.12, 0.3, 0.035, 0.06, 0.03, '#8d93a6');
  t.quader(o, 0, 0.05, -0.12, 0.06, 0.035, 0.3, 0.03, '#8d93a6');
}

/** Eine Figur: haelt ihre weiche Haltung. */
export class Figur {
  constructor(ort, versatz) {
    this.o = lage(GRUND, ort[0], 0, ort[1], 0, ort[2], 0);
    this.versatz = versatz;
    this.jetzt = null;
    this.kopf = [ort[0], 2, ort[1]];
    // Namensschild an der Tischkante, damit Gesicht und Haende frei bleiben.
    const kante = lage(this.o, 0, 0.6, 1.2);
    this.schild = [kante[3], kante[7], kante[11]];
  }

  zeichnen(t, w, zeit, dt) {
    const ziel = HALTUNGEN[w.zustand] ?? HALTUNGEN.tippt;
    if (!this.jetzt) this.jetzt = { ...ziel };
    const nah = 1 - Math.exp(-dt * 9), p = {};
    for (const k of FELDER) { this.jetzt[k] += (ziel[k] - this.jetzt[k]) * nah; p[k] = this.jetzt[k]; }
    const z = zeit + this.versatz;
    ziel.schwingen(z, p);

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
    if (w.extra === 'krawatte') t.quader(rumpf, 0, 0.33, 0.2, 0.045, 0.19, 0.02, 0.02, '#c23b3b');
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
    haare(t, k, w.haar, w.haarfarbe);
    zubehoer(t, k, w.extra);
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

function haare(t, k, art, f) {
  if (art === 'glatze') {
    for (const s of [-1, 1]) t.quader(k, s * 0.34, 0.36, -0.08, 0.055, 0.12, 0.2, 0.05, f);
    return;
  }
  t.quader(k, 0, 0.56, -0.05, 0.385, 0.175, 0.345, 0.17, f);
  t.quader(k, 0, 0.4, -0.2, 0.38, 0.27, 0.18, 0.17, f);
  if (art === 'dutt') t.kugel(k, 0, 0.82, -0.1, 0.16, f);
  if (art === 'lang') for (const s of [-1, 1]) t.quader(k, s * 0.32, 0.16, -0.12, 0.09, 0.38, 0.17, 0.09, f);
  if (art === 'wuschel') [[-0.24, 0.68, 0.12], [0, 0.74, 0.16], [0.24, 0.68, 0.1], [-0.14, 0.75, -0.12], [0.16, 0.74, -0.14]].forEach(([x, y, z]) => t.kugel(k, x, y, z, 0.13, f));
}

function zubehoer(t, k, art) {
  if (art === 'brille') {
    for (const s of [-1, 1]) {
      t.quader(k, s * 0.14, 0.455, 0.35, 0.1, 0.012, 0.012, 0.01, DUNKEL);
      t.quader(k, s * 0.14, 0.255, 0.35, 0.1, 0.012, 0.012, 0.01, DUNKEL);
      for (const x of [0.04, 0.24]) t.quader(k, s * x, 0.355, 0.35, 0.012, 0.1, 0.012, 0.01, DUNKEL);
    }
  } else if (art === 'kopfhoerer') {
    t.quader(k, 0, 0.75, 0, 0.4, 0.03, 0.05, 0.03, DUNKEL);
    for (const s of [-1, 1]) {
      t.quader(k, s * 0.41, 0.55, 0, 0.025, 0.21, 0.045, 0.025, DUNKEL);
      t.quader(k, s * 0.42, 0.32, 0, 0.06, 0.13, 0.12, 0.05, '#4bc0b5');
    }
  } else if (art === 'muetze') {
    t.quader(k, 0, 0.64, -0.02, 0.4, 0.15, 0.37, 0.14, '#d4483f');
    t.quader(k, 0, 0.56, 0.4, 0.27, 0.025, 0.17, 0.025, '#b83a32');
  }
}
