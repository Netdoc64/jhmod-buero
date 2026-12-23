// Oberflaeche des Chefbueros: zeichnet das Team aus den Daten des Moduls. Den Zustand haelt das Modul.
import { verbinden } from './jhmod-ui.js';
import { zeichnerBauen } from './zeichner.js';
import { Figur, plaetze, raum, Teile } from './figur.js';

const BILDER_JE_SEKUNDE = 30;
const buero = document.getElementById('buero'), leinwand = document.getElementById('bild');
const liste = document.getElementById('team'), meldung = document.getElementById('meldung');
const dunkel = matchMedia('(prefers-color-scheme: dark)'), ruhig = matchMedia('(prefers-reduced-motion: reduce)');

let zeichner = null, teile = null, team = [], figuren = new Map(), gebaut = 0, zuletzt = 0, neu = true;
/** Gemessene Rechenzeit je Bild in ms; die Probeseite liest sie. */
const messung = { bilder: 0, ms: 0, hoechstens: 0, teile: 0 };
window.bueroMessung = messung;

function ohne3d(grund) {
  zeichner = null;
  buero.classList.add('ohne3d');
  leinwand.hidden = true;
  meldung.textContent = grund;
}

function starten() {
  try { zeichner = zeichnerBauen(leinwand); } catch { ohne3d('3D geht auf diesem Rechner gerade nicht. Dein Team ist trotzdem da:'); return; }
  buero.classList.remove('ohne3d');
  leinwand.hidden = false;
  gebaut = 0;
  neu = true;
}

function setzen(daten) {
  team = Array.isArray(daten?.team) ? daten.team : [];
  document.getElementById('demo').hidden = !daten?.demo;
  if (zeichner) meldung.textContent = team.length ? '' : 'Noch sitzt hier niemand.';
  const alt = new Map([...liste.children].map((li) => [li.dataset.id, li]));
  for (const f of team) {
    let li = alt.get(f.id);
    if (!li) {
      li = document.createElement('li');
      li.dataset.id = f.id;
      const knopf = document.createElement('button');
      knopf.className = 'figur';
      knopf.append(document.createElement('strong'), document.createElement('span'));
      const spruch = Object.assign(document.createElement('p'), { className: 'spruch' });
      knopf.addEventListener('click', () => ui.knopf(`antippen:${f.id}`));
      li.append(knopf, spruch);
      liste.append(li);
    }
    alt.delete(f.id);
    const [knopf, spruch] = li.children, [name, stand] = knopf.children;
    li.dataset.zustand = f.zustand;
    knopf.title = `${f.rolle}. Antippen zeigt die nächste Haltung.`;
    spruch.textContent = f.spruch; name.textContent = f.name; stand.textContent = f.zustandText;
  }
  for (const li of alt.values()) li.remove();
  neu = true;
}

function einrichten() {
  const orte = plaetze(team.length);
  teile = new Teile();
  raum(teile, orte);
  teile.fest();
  figuren = new Map(team.map((f, i) => [f.id, new Figur(orte[i], i * 1.37)]));
  gebaut = team.length;
}

function bild(zeit) {
  requestAnimationFrame(bild);
  if (!zeichner || !team.length || document.hidden) return;
  const dt = (zeit - zuletzt) / 1000;
  // Ohne Bewegung nur zeichnen, wenn sich etwas aendert.
  if (ruhig.matches ? !neu : dt < 1 / BILDER_JE_SEKUNDE - 0.004) return;
  zuletzt = zeit;
  const ab = performance.now();
  if (gebaut !== team.length || team.some((f) => !figuren.has(f.id))) einrichten();
  const px = Math.min(devicePixelRatio, 2), b = Math.round(buero.clientWidth * px), h = Math.round(buero.clientHeight * px);
  if (leinwand.width !== b || leinwand.height !== h) { leinwand.width = b; leinwand.height = h; }
  teile.neu();
  for (const f of team) figuren.get(f.id).zeichnen(teile, f, ruhig.matches ? 0 : zeit / 1000, ruhig.matches ? 9 : Math.min(dt, 0.1));
  const modus = document.documentElement.style.colorScheme, nacht = modus ? modus === 'dark' : dunkel.matches;
  // Schmale Fenster ruecken die Kamera weg, damit alle im Bild bleiben.
  const weit = Math.max(1, 1.7 / (b / h)), fahrt = ruhig.matches ? 0 : Math.sin(zeit / 6000) * 0.35;
  zeichner.bild(teile.daten, teile.anzahl, { auge: [fahrt, 4.3 * weit, 9.2 * weit], ziel: [0, 1.05, -1], winkel: 0.6, dunkel: nacht, grund: nacht ? [0.15, 0.137, 0.192] : [0.914, 0.863, 0.796] });
  for (const li of liste.children) {
    const f = figuren.get(li.dataset.id);
    [f.schild, f.kopf].forEach((ort, i) => {
      const [x, y] = zeichner.imBild(ort);
      li.children[i].style.translate = `${(x * buero.clientWidth).toFixed(1)}px ${(y * buero.clientHeight).toFixed(1)}px`;
    });
  }
  neu = false;
  const ms = performance.now() - ab;
  messung.bilder++; messung.ms += ms; messung.hoechstens = Math.max(messung.hoechstens, ms); messung.teile = teile.anzahl;
}

leinwand.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ohne3d('Die Grafikkarte macht kurz Pause. Dein Team ist noch da:'); });
leinwand.addEventListener('webglcontextrestored', () => { meldung.textContent = ''; starten(); });
new ResizeObserver(() => { neu = true; }).observe(buero);

starten();
const ui = verbinden({
  bereit: setzen,
  daten: setzen,
  ende: () => { team = []; liste.replaceChildren(); meldung.textContent = 'Das Büro ist zu.'; },
});
requestAnimationFrame(bild);
