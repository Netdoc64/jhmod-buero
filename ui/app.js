// Oberflaeche des Chefbueros: zeichnet Szene und Team aus den Daten des Moduls. Den Zustand haelt das Modul.
import { verbinden } from './jhmod-ui.js';
import { KACHEL, zeichnerBauen } from './zeichner.js';
import { farbe, Szene, Teile } from './bau.js';
import { Figur } from './figur.js';
import { malen } from './bilder.js';
import { Baukasten } from './baukasten.js';

const BILDER_JE_SEKUNDE = 30, KACHELN_JE_BILD = 2;
const $ = (id) => document.getElementById(id);
const buero = $('buero'), leinwand = $('bild'), liste = $('team'), meldung = $('meldung'), hinweis = $('hinweis'), wahl = $('szenenwahl');
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const tafel = Object.assign(document.createElement('canvas'), { width: KACHEL.b, height: KACHEL.h }).getContext('2d');

let zeichner = null, stand = null, szene = null, teile = new Teile(), figuren = new Map(), bauen = true, zuletzt = 0, neu = true, naechste = 0, gemeldet = 0;
/** Gemessene Rechenzeit je Bild in ms; die Probeseite liest sie. */
const messung = { bilder: 0, ms: 0, hoechstens: 0, teile: 0, glas: 0 };
window.bueroMessung = messung;

function ohne3d(grund) {
  zeichner = null;
  baukasten.schliessen();
  buero.classList.add('ohne3d');
  leinwand.hidden = true;
  meldung.textContent = grund;
}

function starten() {
  try { zeichner = zeichnerBauen(leinwand); } catch { ohne3d('3D geht auf diesem Rechner gerade nicht. Dein Team ist trotzdem da:'); return; }
  buero.classList.remove('ohne3d');
  leinwand.hidden = false;
  bauen = neu = true;
}

const zustand = (f) => stand.zustaende.find((z) => z.id === f.zustand) ?? stand.zustaende[0];
const jetzige = () => baukasten.entwurf ?? stand.szene;

function setzen(daten) {
  if (!daten?.szene || !Array.isArray(daten.team)) return;
  stand = daten;
  $('demo').hidden = !daten.demo;
  if (zeichner) meldung.textContent = daten.team.length ? '' : 'Noch sitzt hier niemand.';
  wahl.replaceChildren(...daten.szenen.map((s) => new Option(s.eigen ? `${s.titel} (eigene)` : s.titel, s.id, false, s.id === daten.szene.id)));
  if (daten.meldung && daten.meldung.nr !== gemeldet) {
    gemeldet = daten.meldung.nr;
    sagen(daten.meldung.text, daten.meldung.fehler);
    baukasten.antwort(!daten.meldung.fehler);
  }
  const alt = new Map([...liste.children].map((li) => [li.dataset.id, li]));
  for (const f of daten.team) {
    let li = alt.get(f.id);
    if (!li) {
      li = document.createElement('li');
      li.dataset.id = f.id;
      const knopf = Object.assign(document.createElement('button'), { className: 'figur' });
      knopf.append(document.createElement('strong'), document.createElement('span'));
      knopf.addEventListener('click', () => ui.knopf(`antippen:${f.id}`));
      li.append(knopf, Object.assign(document.createElement('p'), { className: 'spruch' }));
      liste.append(li);
    }
    alt.delete(f.id);
    const [knopf, spruch] = li.children, [name, tut] = knopf.children;
    li.dataset.zustand = f.zustand;
    knopf.title = `${f.rolle}. Antippen zeigt die nächste Haltung.`;
    spruch.textContent = f.spruch; name.textContent = f.name; tut.textContent = zustand(f).text;
  }
  for (const li of alt.values()) li.remove();
  bauen = neu = true;
}

let weg = 0;
function sagen(text, fehler = false) {
  hinweis.textContent = text;
  hinweis.classList.toggle('fehler', fehler);
  clearTimeout(weg);
  // Ein Fehler bleibt stehen, bis etwas anderes gesagt wird.
  if (!fehler) weg = setTimeout(() => { hinweis.textContent = ''; }, 5000);
}

function einrichten() {
  const team = stand.team.map((f) => ({ ...f, bild: zustand(f).bild, schein: zustand(f).schein }));
  szene = new Szene(jetzige(), { ...stand.katalog, ...stand.katalog.moebel }, team, stand.regeln.gesamt.glas);
  teile.leeren();
  szene.fest(teile);
  teile.fest();
  const alt = figuren;
  figuren = new Map(stand.team.map((f, i) => {
    const n = new Figur(szene.plaetze[i], i * 1.37);
    n.jetzt = alt.get(f.id)?.jetzt ?? null;
    return [f.id, n];
  }));
  if (szene.fehlt.size) sagen(`In dieser Szene fehlt: ${[...szene.fehlt].join(', ')}. Dafür steht dort ein rosa Würfel.`, true);
  bauen = false;
}

function kachelMalen(i, zeit) {
  const g = szene.glas[i], f = g.figur;
  malen(tafel, g.bild, g.seiten, { uhr: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), name: f?.name ?? 'Team', stand: f ? zustand(f).text : '', rolle: f?.rolle ?? '', spruch: f?.spruch ?? '' }, zeit, i * 2.7);
  zeichner.kachel(i, tafel.canvas);
}

function bild(zeit) {
  requestAnimationFrame(bild);
  if (!zeichner || !stand || document.hidden) return;
  const dt = (zeit - zuletzt) / 1000, still = ruhig.matches;
  // Ohne Bewegung nur zeichnen, wenn sich etwas aendert.
  if (still ? !neu : dt < 1 / BILDER_JE_SEKUNDE - 0.004) return;
  zuletzt = zeit;
  const ab = performance.now(), sek = still ? 0 : zeit / 1000, frisch = bauen;
  if (bauen) einrichten();
  const px = Math.min(devicePixelRatio, 2), b = Math.round(buero.clientWidth * px), h = Math.round(buero.clientHeight * px);
  if (leinwand.width !== b || leinwand.height !== h) { leinwand.width = b; leinwand.height = h; }
  // Nach einem Umbau alle Bildschirme malen, sonst reihum wenige: so bleibt jedes Bild billig.
  if (frisch) for (let i = 0; i < szene.glas.length; i++) kachelMalen(i, sek);
  else for (let i = 0; i < Math.min(KACHELN_JE_BILD, szene.glas.length); i++) kachelMalen(naechste = (naechste + 1) % szene.glas.length, sek);
  teile.neu();
  szene.je(teile, sek);
  for (const f of stand.team) figuren.get(f.id).zeichnen(teile, f, { ruhe: stand.ruhe, zustand: zustand(f) }, stand.katalog.aussehen, szene.farben, sek, still ? 9 : Math.min(dt, 0.1));
  const { kamera = {}, licht = {} } = szene.szene, umbau = !!baukasten.entwurf;
  const ziel = kamera.ziel ?? [0, 1, -1], auge = [...kamera.auge ?? [0, 4.3, 9.2]];
  // Schmale Fenster ruecken die Kamera weg, damit alle im Bild bleiben.
  const weit = Math.max(1, 1.7 / (b / h));
  for (let i = 0; i < 3; i++) auge[i] = ziel[i] + (auge[i] - ziel[i]) * weit;
  if (!still && !umbau) auge[0] += Math.sin(zeit / 6000) * (kamera.fahrt ?? 0.3);
  zeichner.bild(teile.daten, teile.anzahl, { auge, ziel, winkel: kamera.winkel ?? 0.6, dunkel: 1 - (licht.tag ?? 0.5), oben: farbe(licht.oben ?? '#0d1220'), unten: farbe(licht.unten ?? '#26314d'), sterne: licht.sterne ?? 0, zeit: sek }, szene.scheiben(sek, auge), szene.glas.length);
  if (umbau) baukasten.griffe(zeichner);
  else for (const li of liste.children) {
    const f = figuren.get(li.dataset.id);
    [f.schild, f.kopf].forEach((ort, i) => {
      const [x, y] = zeichner.imBild(ort);
      li.children[i].style.translate = `${(x * buero.clientWidth).toFixed(1)}px ${(y * buero.clientHeight).toFixed(1)}px`;
    });
  }
  neu = false;
  const ms = performance.now() - ab;
  messung.bilder++; messung.ms += ms; messung.hoechstens = Math.max(messung.hoechstens, ms); messung.teile = teile.anzahl; messung.glas = szene.glas.length;
}

const baukasten = new Baukasten({
  ort: $('baukasten'), griffe: $('griffe'), buehne: buero,
  geaendert: () => { bauen = neu = true; },
  offen: (an) => { buero.classList.toggle('umbau', an); liste.hidden = an; $('leiste').hidden = an; hinweis.textContent = ''; bauen = neu = true; },
  aufBoden: (x, y, hoehe) => zeichner?.aufBoden(x, y, hoehe),
  melden: (name, daten) => ui.melden(name, daten),
  sagen,
});
$('umbauen').addEventListener('click', () => { if (stand) baukasten.oeffnen(stand); });
wahl.addEventListener('change', () => ui.melden('szene_waehlen', { id: wahl.value }));
leinwand.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ohne3d('Die Grafikkarte macht kurz Pause. Dein Team ist noch da:'); });
leinwand.addEventListener('webglcontextrestored', () => { meldung.textContent = ''; starten(); });
new ResizeObserver(() => { neu = true; }).observe(buero);

starten();
const ui = verbinden({
  bereit: setzen,
  daten: setzen,
  ende: () => { stand = null; baukasten.schliessen(); liste.replaceChildren(); meldung.textContent = 'Das Büro ist zu.'; },
});
requestAnimationFrame(bild);
