// Macht aus Daten (moebel.json, aussehen.json, szenen.json) Teile fuer den Zeichner. Hier steht kein einziges Moebelstueck.
import { JE_GLAS, JE_TEIL } from './zeichner.js';

export const GRUND = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);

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
    if (farben.size > 4000) farben.clear();
    farben.set(text, f);
  }
  return f;
}
/** $name in den Farben nachschlagen; auch ein Name darf auf einen anderen zeigen. */
export function aufloesen(f, namen) {
  for (let i = 0; i < 4 && f?.[0] === '$'; i++) f = namen[f.slice(1)];
  return f ?? '#999999';
}

/** Waechst selbst; fest() merkt sich, was in jedem Bild gleich bleibt. */
export class Teile {
  constructor() { this.daten = new Float32Array(JE_TEIL * 256); this.anzahl = 0; this.boden = 0; }
  fest() { this.boden = this.anzahl; }
  neu() { this.anzahl = this.boden; }
  leeren() { this.anzahl = this.boden = 0; }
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

const NULL3 = [0, 0, 0];
/** Formen eines Stuecks unter der Lage o, s mal so gross. */
export function formen(t, o, liste, namen, s = 1) {
  for (const f of liste) {
    const [x, y, z] = f.ort, [b, h, d] = f.mass, dreh = f.dreh ?? NULL3, rund = Math.min(f.rund ?? 0.02, Math.max(b, h, d)) * s, ton = aufloesen(f.farbe, namen);
    const zahl = f.reihe?.zahl ?? 1, schritt = f.reihe?.schritt ?? NULL3, kranz = f.kranz ?? 1;
    for (let k = 0; k < kranz; k++) {
      const u = k ? lage(o, 0, 0, 0, 0, k * 2 * Math.PI / kranz) : o;
      for (let i = 0; i < zahl; i++) {
        for (const m of f.spiegeln ? [1, -1] : [1]) {
          t.quader(u, m * (x + i * schritt[0]) * s, (y + i * schritt[1]) * s, (z + i * schritt[2]) * s, b * s, h * s, d * s, rund, ton, f.licht ?? 0, dreh[0], m * dreh[1], m * dreh[2]);
        }
      }
    }
  }
}

/** Wie viele Teile eine Liste von Formen ergibt; src/szene.rs rechnet genauso. */
export const formenZahl = (liste) => liste.reduce((n, f) => n + (f.reihe?.zahl ?? 1) * (f.kranz ?? 1) * (f.spiegeln ? 2 : 1), 0);

function bewegt(o, b, zeit) {
  if (!b || !zeit) return o;
  const t = zeit * (b.tempo ?? 1);
  return b.art === 'drehen' ? lage(o, 0, 0, 0, 0, t % (2 * Math.PI)) : lage(o, 0, Math.sin(t) * (b.weg ?? 0.1), 0);
}

/** Plaetze der Szene; reichen sie nicht, kommen vorn weitere Reihen dazu. */
export function plaetze(szene, anzahl) {
  const aus = szene.plaetze.slice(0, anzahl).map((p) => [p.ort[0], p.ort[1], p.ort[2], p.dreh ?? 0]);
  const vorn = aus.reduce((z, p) => Math.max(z, p[2]), -4);
  for (let i = 0; aus.length < anzahl; i++) aus.push([(i % 3 - 1) * 2.9, 0, vorn + 2.4 * (Math.floor(i / 3) + 1), 0]);
  return aus;
}

const FEHLT = { titel: 'fehlt', formen: [{ ort: [0, 0.4, 0], mass: [0.4, 0.4, 0.4], farbe: '#ff4fd8', licht: 0.3 }] };

/** Eine Szene, bereit zum Zeichnen. fest(t) baut, was steht; je(t, zeit) baut, was sich bewegt; glas sind die Bildschirme. */
export class Szene {
  constructor(szene, katalog, team, glasMax = 24) {
    this.szene = szene;
    this.moebel = { ...katalog.moebel, ...szene.moebel };
    this.bilder = { ...katalog.bilder, ...szene.bilder };
    this.farben = { ...katalog.farben, ...szene.farben };
    this.plaetze = plaetze(szene, team.length);
    this.stuecke = [];
    this.glas = [];
    this.fehlt = new Set();
    for (const d of szene.dinge) this.dazu(d, null);
    team.forEach((f, i) => {
      const [x, y, z, dreh] = this.plaetze[i];
      this.dazu({ teil: szene.arbeitsplatz, ort: [x, y, z], dreh, bild: f.bild, farben: f.schein ? { holo: f.schein } : undefined }, f);
    });
    this.glas.length = Math.min(this.glas.length, glasMax);
    this.werte = new Float32Array(JE_GLAS * Math.max(1, this.glas.length));
  }
  dazu(d, figur) {
    const teil = this.moebel[d.teil] ?? (this.fehlt.add(d.teil), FEHLT);
    const o = lage(GRUND, d.ort[0], d.ort[1], d.ort[2], 0, d.dreh ?? 0), s = d.groesse ?? 1, namen = { ...this.farben, ...d.farben };
    this.stuecke.push({ o, s, teil, namen });
    (teil.glas ?? []).forEach((g, i) => {
      // Am Arbeitsplatz uebernimmt der grosse Schirm (der erste) das Bild des Zustands; sonst gilt es fuer alle.
      const bild = d.bild && (!figur || i === 0) ? d.bild : g.bild;
      this.glas.push({ o, s, g, figur, bewegung: teil.bewegung, bild: this.bilder[bild] ?? this.bilder[g.bild], ton: aufloesen(g.farbe ?? '$holo', namen), zweit: aufloesen('$holo2', namen), seiten: g.mass[0] / g.mass[1] });
    });
  }
  fest(t) { for (const { o, s, teil, namen } of this.stuecke) if (!teil.bewegung) formen(t, o, teil.formen, namen, s); }
  je(t, zeit) { for (const { o, s, teil, namen } of this.stuecke) if (teil.bewegung) formen(t, bewegt(o, teil.bewegung, zeit), teil.formen, namen, s); }
  /** Lage der Bildschirme; hinten zuerst, damit Glas vor Glas stimmt. */
  scheiben(zeit, auge) {
    const m = this.glas.map((g, i) => {
      const [x, y, z] = g.g.ort, d = g.g.dreh ?? NULL3, l = lage(bewegt(g.o, g.bewegung, zeit), x * g.s, y * g.s, z * g.s, d[0], d[1], d[2]);
      return { l, g, i, weit: Math.hypot(l[3] - auge[0], l[7] - auge[1], l[11] - auge[2]) };
    }).sort((a, b) => b.weit - a.weit);
    m.forEach(({ l, g, i }, n) => {
      const ab = n * JE_GLAS, w = this.werte, a = farbe(g.ton), b = farbe(g.zweit);
      w.set(l, ab);
      w[ab + 12] = g.g.mass[0] * g.s; w[ab + 13] = g.g.mass[1] * g.s; w[ab + 14] = g.g.woelbung ?? 0; w[ab + 15] = i;
      w[ab + 16] = a[0]; w[ab + 17] = a[1]; w[ab + 18] = a[2]; w[ab + 19] = 0; w[ab + 20] = b[0]; w[ab + 21] = b[1]; w[ab + 22] = b[2]; w[ab + 23] = 0;
    });
    return this.werte;
  }
}
