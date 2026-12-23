// Spielt den Host und das Modul (src/lib.rs): haelt Team und Szenen, spricht das Protokoll der Bruecke. Geprueft wird hier nichts.
const rahmen = document.getElementById('ui'), leiste = document.getElementById('leiste');
const holen = async (n) => (await fetch(`/daten/${n}.json`)).json();
const [{ team }, haltungen, moebel, { bilder }, aussehen, { szenen }, regeln] = await Promise.all(['demo-team', 'zustaende', 'moebel', 'bilder', 'aussehen', 'szenen', 'regeln'].map(holen));
const { ruhe, zustaende } = haltungen;
let eigene = [], jetzt = szenen[0].id, meldung = null, begonnen = false;
const alleSzenen = () => [...szenen, ...eigene];
const daten = () => ({ demo: true, team, ruhe, zustaende, katalog: { moebel, bilder, aussehen }, regeln, meldung, szene: alleSzenen().find((s) => s.id === jetzt) ?? szenen[0], szenen: alleSzenen().map((s) => ({ id: s.id, titel: s.titel, eigen: eigene.includes(s) })) });
const senden = (art, felder) => rahmen.contentWindow.postMessage({ protokoll: 'jhmod-ui', fassung: 1, art, ...felder }, '*');
const neu = (text) => { if (text) meldung = { nr: (meldung?.nr ?? 0) + 1, text, fehler: false }; senden('daten', { daten: daten() }); };
const beginnen = () => { begonnen = true; senden('bereit', { modul: 'buero', titel: 'Chefbüro', daten: daten() }); };
addEventListener('message', ({ source, data }) => {
  if (source !== rahmen.contentWindow || data?.protokoll !== 'jhmod-ui') return;
  if (data.art === 'hallo') beginnen();
  const e = data.ereignis, f = team.find((x) => e?.id === `antippen:${x.id}`);
  if (f) { f.zustand = zustaende[(zustaende.findIndex((z) => z.id === f.zustand) + 1) % zustaende.length].id; neu(); }
  if (e?.name === 'szene_waehlen') { jetzt = e.daten.id; neu('Umgezogen.'); }
  if (e?.name === 'szene_sichern') { const s = e.daten.szene; eigene = [...eigene.filter((x) => x.id !== s.id), s]; jetzt = s.id; neu('Deine Szene ist gespeichert.'); }
  if (e?.name === 'szene_loeschen') { eigene = eigene.filter((x) => x.id !== e.daten.id); neu('Die Szene ist gelöscht.'); }
});
if (!begonnen) beginnen();
/** Alle Figuren in einen Zustand, oder jede in ihren eigenen (Liste). */
window.alle = (wie) => { team.forEach((f, i) => { f.zustand = Array.isArray(wie) ? wie[i % wie.length] : wie; }); neu(); };
window.szene = (id) => { jetzt = id; neu(); };
window.eigene = () => eigene;
window.design = (modus) => senden('design', { variablen: { '--jd-thema-modus': modus } });
if (!new URLSearchParams(location.search).has('ohne')) for (const z of zustaende) leiste.append(Object.assign(document.createElement('button'), { textContent: z.id, onclick: () => window.alle(z.id) }));
