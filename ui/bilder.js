// Malt, was auf den Glasbildschirmen laeuft (daten/bilder.json). Rot, Gruen und Blau sind hier keine Farben, sondern Hauptton,
// zweiter Ton und Hell; gefaerbt wird erst auf der Grafikkarte. So kostet eine andere Farbe nichts.
import { KACHEL } from './zeichner.js';

const TON = { haupt: '#f00', zweit: '#0f0', hell: '#00f' }, VOLL = Math.PI * 2;
const { sin, cos, abs, floor, max, min } = Math;
/** Feste Zufallszahl 0 bis 1. */
const wurf = (n) => { const x = sin(n * 127.1 + 11.7) * 43758.5453; return x - floor(x); };
/** Sieht zufaellig aus, laeuft aber glatt. */
const lauf = (x, s) => 0.5 + 0.22 * sin(x * 1.3 + s) + 0.17 * sin(x * 3.1 + s * 2.3) + 0.1 * sin(x * 7.7 + s * 5.1);

/** Platzhalter {name} ersetzen; Unbekanntes bleibt stehen, damit man den Tippfehler sieht. */
export const fuellen = (text, werte) => String(text).replace(/\{([a-z]+)\}/g, (ganz, k) => werte[k] ?? ganz);

const ARTEN = {
  text(c, t, z, b, h, werte) {
    if (t.blinkt && sin(z * t.blinkt * VOLL) < -0.3) return;
    const text = fuellen(t.text ?? '', werte);
    c.font = `600 ${h}px system-ui, sans-serif`;
    c.textBaseline = 'middle'; c.textAlign = t.mitte ? 'center' : 'left';
    c.fillText(text, t.mitte ? b / 2 : 0, h / 2, b);
  },
  kurve(c, t, z, b, h, werte, s) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const y = min(1, max(0, lauf(i * 0.16 + z * 0.7, s) * (1 - abs(t.neigung ?? 0)) + (t.neigung ?? 0) * (i / 40 - (t.neigung < 0 ? 1 : 0)) ));
      if (i) c.lineTo(b * i / 40, y * h); else c.moveTo(0, y * h);
    }
    c.stroke();
    c.lineTo(b, h); c.lineTo(0, h); c.globalAlpha = 0.16; c.fill();
  },
  balken(c, t, z, b, h, werte, s) {
    const n = t.zahl ?? 10;
    for (let i = 0; i < n; i++) { const w = max(0.06, lauf(z + i * 1.9, s + i)); c.fillRect(b * i / n, h * (1 - w), b / n * 0.62, h * w); }
  },
  ring(c, t, z, b, h) {
    const r = min(b, h) / 2;
    c.translate(b / 2, h / 2);
    for (const [weit, breit, lang, tempo] of [[0.94, 0.05, 0.78, 0.5], [0.74, 0.13, 0.42, -0.9], [0.5, 0.04, 0.9, 1.6]]) {
      c.lineWidth = r * breit; c.beginPath(); c.arc(0, 0, r * weit, z * tempo, z * tempo + VOLL * lang); c.stroke();
    }
    c.beginPath(); c.arc(0, 0, r * (0.14 + 0.05 * sin(z * 3)), 0, VOLL); c.fill();
  },
  raster(c, t, z, b, h) {
    // Die Zahl der Linien steht vorher fest: ein leeres oder sehr schmales Feld darf nie endlos malen.
    const n = t.zahl ?? 8, reihen = min(48, max(1, floor(h * n / max(b, 1))));
    c.globalAlpha = 0.22; c.lineWidth = 0.5; c.beginPath();
    for (let i = 0; i <= n; i++) { c.moveTo(b * i / n, 0); c.lineTo(b * i / n, h); }
    for (let i = 0; i <= reihen; i++) { c.moveTo(0, h * i / reihen); c.lineTo(b, h * i / reihen); }
    c.stroke();
  },
  netz(c, t, z, b, h, werte, s) {
    const n = t.zahl ?? 12, p = Array.from({ length: n }, (_, i) => [b * (0.5 + 0.47 * sin(z * 0.3 * (0.4 + wurf(i + s)) + i * 2.4)), h * (0.5 + 0.45 * cos(z * 0.3 * (0.4 + wurf(i * 3 + s)) + i * 4.1))]);
    const nah = max(b, h) * 0.34;
    c.lineWidth = 0.5;
    p.forEach((a, i) => p.slice(i + 1).forEach((d) => {
      const w = Math.hypot(a[0] - d[0], a[1] - d[1]);
      if (w < nah) { c.globalAlpha = (1 - w / nah) * 0.8; c.beginPath(); c.moveTo(...a); c.lineTo(...d); c.stroke(); }
    }));
    c.globalAlpha = 1;
    p.forEach((a, i) => { c.beginPath(); c.arc(...a, i % 5 ? 1.3 : 2.4, 0, VOLL); c.fill(); });
  },
  zeilen(c, t, z, b, h, werte, s) {
    const n = t.zahl ?? 6, hoch = h / n, ab = floor(z * 1.6);
    for (let i = 0; i < n; i++) {
      const k = ab + i + floor(s * 9), ein = floor(wurf(k) * 3) * 0.08, lang = i === n - 1 ? (z * 1.6) % 1 : 1;
      c.globalAlpha = 0.45 + 0.55 * i / n;
      c.fillRect(b * ein, i * hoch, b * (0.2 + wurf(k + 5) * 0.3) * lang, hoch * 0.42);
      if (lang === 1) c.fillRect(b * (ein + 0.54), i * hoch, b * wurf(k + 9) * 0.28, hoch * 0.42);
    }
  },
  radar(c, t, z, b, h, werte, s) {
    const r = min(b, h) / 2, w = z % VOLL;
    c.translate(b / 2, h / 2); c.lineWidth = 0.6;
    for (const k of [1, 0.66, 0.33]) { c.beginPath(); c.arc(0, 0, r * k, 0, VOLL); c.stroke(); }
    for (let i = 0; i < 12; i++) { c.globalAlpha = 0.34 * (1 - i / 12); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, w - (i + 1) * 0.07, w - i * 0.07); c.fill(); }
    for (let i = 0; i < (t.zahl ?? 5); i++) {
      const a = wurf(i + s) * VOLL, d = r * (0.25 + wurf(i * 7 + s) * 0.65), alt = ((w - a) % VOLL + VOLL) % VOLL / VOLL;
      c.globalAlpha = (1 - alt) ** 2; c.beginPath(); c.arc(cos(a) * d, sin(a) * d, 2.2, 0, VOLL); c.fill();
    }
  },
  welle(c, t, z, b, h, werte, s) {
    c.beginPath();
    for (let i = 0; i <= 60; i++) { const y = h / 2 + sin(i * 0.55 + z * 4) * sin(i / 60 * Math.PI) * h * 0.48 * lauf(z * 2 + i * 0.1, s); if (i) c.lineTo(b * i / 60, y); else c.moveTo(0, y); }
    c.stroke();
  },
};
export const BILDARTEN = Object.keys(ARTEN);

/** Ein Bild malen. seiten ist Breite durch Hoehe des Schirms: so bleiben Kreise rund. */
export function malen(c, bild, seiten, werte, zeit, saat) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, KACHEL.b, KACHEL.h);
  const hoch = 100, breit = hoch * seiten;
  (bild?.teile ?? []).forEach((t, i) => {
    const [x, y, b, h] = t.feld;
    c.save();
    c.setTransform(KACHEL.b / breit, 0, 0, KACHEL.h / hoch, x * KACHEL.b, y * KACHEL.h);
    c.fillStyle = c.strokeStyle = TON[t.ton] ?? TON.haupt;
    c.lineWidth = 1.1; c.lineJoin = 'round';
    ARTEN[t.art]?.(c, t, zeit * (t.tempo ?? 1) + saat, b * breit, h * hoch, werte, saat + i * 3.3);
    c.restore();
  });
}
