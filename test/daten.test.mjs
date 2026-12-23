import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { FELDER, HALTUNGEN } from '../ui/haltungen.js';
import { Figur, lage, plaetze, raum, Teile } from '../ui/figur.js';
import { JE_TEIL, netz } from '../ui/zeichner.js';

const lesen = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const { zustaende } = await lesen('../daten/zustaende.json');
const { team } = await lesen('../daten/demo-team.json');

test('jeder Zustand hat genau eine Haltung', () => {
  assert.deepEqual(Object.keys(HALTUNGEN).sort(), zustaende.map((z) => z.id).sort());
});

test('Bewegungen bleiben über eine Minute endlich und veraendern nur bekannte Felder', () => {
  for (const [id, h] of Object.entries(HALTUNGEN)) {
    for (let t = 0; t < 60; t += 0.13) {
      const p = Object.fromEntries(FELDER.map((k) => [k, h[k]]));
      h.schwingen(t, p);
      assert.deepEqual(Object.keys(p), FELDER, id);
      for (const k of FELDER) assert.ok(Number.isFinite(p[k]) && Math.abs(p[k]) < 4, `${id}.${k}`);
    }
  }
});

test('das Netz ist nach aussen gerichtet und voll belegt', () => {
  const { ecken, index } = netz();
  const p = (i) => [0, 1, 2].map((k) => ecken[i * 6 + k] * 0.3 + ecken[i * 6 + 3 + k] * 0.7);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [p(index[i]), p(index[i + 1]), p(index[i + 2])];
    const u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0, `Dreieck ${i / 3} zeigt nach innen`);
  }
});

test('Drehungen verzerren nichts', () => {
  const m = lage(lage(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), 1, 2, 3, 0.4, 1.1, -0.7), 0, 1, 0, -1.2, 0.3, 0.9);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const s = [0, 1, 2].reduce((x, r) => x + m[r * 4 + a] * m[r * 4 + b], 0);
    assert.ok(Math.abs(s - (a === b ? 1 : 0)) < 1e-5);
  }
});

test('der Raum bleibt stehen, Figuren werden je Bild neu gebaut', () => {
  const orte = plaetze(team.length), t = new Teile();
  raum(t, orte);
  t.fest();
  const figuren = team.map((_, i) => new Figur(orte[i], i));
  let anzahl = 0;
  for (let bild = 0; bild < 40; bild++) {
    t.neu();
    team.forEach((f, i) => figuren[i].zeichnen(t, { ...f, zustand: zustaende[(bild >> 3) % zustaende.length].id }, bild / 30, 1 / 30));
    anzahl = Math.max(anzahl, t.anzahl);
    assert.ok(t.daten.subarray(0, t.anzahl * JE_TEIL).every(Number.isFinite));
  }
  assert.ok(anzahl < 600, `${anzahl} Teile`);
});

test('Plaetze ueberschneiden sich nicht', () => {
  const o = plaetze(8);
  assert.equal(o.length, 8);
  o.forEach((a, i) => o.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2)));
});
