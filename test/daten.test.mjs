import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { Figur, schwingen } from '../ui/figur.js';
import { aufloesen, formen, formenZahl, GRUND, lage, plaetze, Szene, Teile } from '../ui/bau.js';
import { BILDARTEN, fuellen, malen } from '../ui/bilder.js';
import { freieKennung } from '../ui/baukasten.js';
import { JE_GLAS, JE_TEIL, KACHEL, netz } from '../ui/zeichner.js';

const lesen = async (n) => JSON.parse(await readFile(new URL(`../daten/${n}.json`, import.meta.url), 'utf8'));
const [{ ruhe, zustaende }, { team }, moebel, { bilder }, aussehen, { szenen }, regeln] = await Promise.all(['zustaende', 'demo-team', 'moebel', 'bilder', 'aussehen', 'szenen', 'regeln'].map(lesen));
const katalog = { ...moebel, bilder }, zustand = (id) => zustaende.find((z) => z.id === id);
const mitZustand = team.map((f) => ({ ...f, bild: zustand(f.zustand).bild, schein: zustand(f.zustand).schein }));

test('Bewegungen bleiben über eine Minute endlich und verändern nur bekannte Felder', () => {
  for (const z of zustaende) {
    for (const k of [...Object.keys(z.haltung), ...z.bewegung.map((b) => b.feld)]) assert.ok(k in ruhe, `${z.id}: ${k}`);
    if (z.bild) assert.ok(bilder[z.bild], `${z.id}: Bild ${z.bild}`);
    for (let t = 0; t < 60; t += 0.13) {
      const p = { ...ruhe, ...z.haltung };
      schwingen(p, z.bewegung, t);
      for (const k in ruhe) assert.ok(Number.isFinite(p[k]) && Math.abs(p[k]) < 4, `${z.id}.${k}`);
    }
  }
});

test('das Netz ist nach außen gerichtet und voll belegt', () => {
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
  const m = lage(lage(GRUND, 1, 2, 3, 0.4, 1.1, -0.7), 0, 1, 0, -1.2, 0.3, 0.9);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const s = [0, 1, 2].reduce((x, r) => x + m[r * 4 + a] * m[r * 4 + b], 0);
    assert.ok(Math.abs(s - (a === b ? 1 : 0)) < 1e-5);
  }
});

test('Wiederholungen ergeben genau so viele Teile, wie gezählt wird', () => {
  for (const [id, m] of Object.entries(moebel.moebel)) {
    const t = new Teile();
    formen(t, GRUND, m.formen, moebel.farben);
    assert.equal(t.anzahl, formenZahl(m.formen), id);
  }
});

test('jede Farbe und jedes Bild im Katalog gibt es', () => {
  const eigen = { ...moebel.farben, haar: '#000000', haut: '#000000', hemd: '#000000' };
  const stuecke = [...Object.values(moebel.moebel), ...Object.values(aussehen.haare), ...Object.values(aussehen.extras)];
  for (const m of stuecke) {
    for (const f of m.formen) assert.match(aufloesen(f.farbe, eigen), /^#[0-9a-f]{6}$/i, `${m.titel}: ${f.farbe}`);
    for (const g of m.glas ?? []) assert.ok(bilder[g.bild], `${m.titel}: ${g.bild}`);
  }
  assert.equal(aufloesen('$a', { a: '$b', b: '$a' })[0], '$', 'ein Kreis endet');
});

for (const s of szenen) test(`Szene ${s.id} lässt sich bauen und bewegen`, () => {
  const szene = new Szene(s, katalog, mitZustand), t = new Teile();
  assert.deepEqual([...szene.fehlt], []);
  szene.fest(t);
  t.fest();
  const figuren = team.map((_, i) => new Figur(szene.plaetze[i], i));
  for (let bild = 0; bild < 40; bild++) {
    t.neu();
    szene.je(t, bild / 30);
    team.forEach((f, i) => figuren[i].zeichnen(t, f, { ruhe, zustand: zustaende[(bild >> 3) % zustaende.length] }, aussehen, szene.farben, bild / 30, 1 / 30));
    assert.ok(t.daten.subarray(0, t.anzahl * JE_TEIL).every(Number.isFinite));
    assert.ok(szene.scheiben(bild / 30, [0, 4, 9]).subarray(0, szene.glas.length * JE_GLAS).every(Number.isFinite));
  }
  assert.ok(t.anzahl < 1200, `${t.anzahl} Teile`);
});

test('Szene mit unbekanntem Stück zeigt einen Ersatz statt zu brechen', () => {
  const szene = new Szene({ ...szenen[0], dinge: [{ teil: 'weg', ort: [0, 0, 0] }] }, katalog, mitZustand);
  assert.deepEqual([...szene.fehlt], ['weg']);
});

test('ein Zustand färbt nur den eigenen Platz und übernimmt nur den großen Schirm', () => {
  const s = new Szene(szenen[0], katalog, [{ id: 'a', bild: 'streik', schein: '#ff3b3b' }, { id: 'b' }]);
  const a = s.glas.filter((g) => g.figur?.id === 'a'), b = s.glas.filter((g) => g.figur?.id === 'b');
  assert.deepEqual(a.map((g) => g.bild === bilder.streik), [true, false, false]);
  assert.ok(a.every((g) => g.ton === '#ff3b3b') && b.every((g) => g.ton === szenen[0].farben.holo));
});

test('mehr Leute als Plätze: vorn kommen Reihen dazu, niemand sitzt aufeinander', () => {
  const o = plaetze(szenen[0], 12);
  assert.equal(o.length, 12);
  o.forEach((a, i) => o.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 2)));
});

test('jede Bildart aus den Regeln wird gemalt, auch winzig und lange', () => {
  assert.deepEqual(BILDARTEN.toSorted(), regeln.formen.bildteil.art.wahl.toSorted());
  const zahlen = [], c = new Proxy({}, { get: (z, k) => k in z ? z[k] : (...a) => { zahlen.push(...a.filter((x) => typeof x === 'number')); }, set: (z, k, w) => { z[k] = w; return true; } });
  for (const b of Object.values(bilder)) for (const zeit of [0, 1.7, 86400]) for (const seiten of [0.1, 1, 3]) malen(c, b, seiten, { name: 'x' }, zeit, 2.7);
  for (const art of BILDARTEN) malen(c, { teile: [{ art, feld: [0, 0, 0, 0] }] }, 1, {}, 1, 1);
  assert.ok(zahlen.length > 500 && zahlen.every(Number.isFinite));
  assert.ok(KACHEL.spalten * KACHEL.zeilen >= regeln.gesamt.glas);
});

test('Platzhalter und freie Kennungen', () => {
  assert.equal(fuellen('{name} {nixda}', { name: 'Tobi' }), 'Tobi {nixda}');
  assert.equal(freieKennung([{ id: 'eigen-1' }, { id: 'eigen-3' }]), 'eigen-2');
});

test('im Code steht kein Möbelstück und keine Szene', async () => {
  const ordner = new URL('../ui/', import.meta.url);
  const namen = [...Object.keys(moebel.moebel), ...szenen.map((s) => s.id)].filter((n) => n.length > 5);
  for (const datei of (await readdir(ordner)).filter((d) => d.endsWith('.js'))) {
    const text = await readFile(new URL(datei, ordner), 'utf8');
    for (const n of namen) assert.ok(!text.includes(`'${n}'`), `${datei} nennt ${n}`);
  }
});
