// Spielt den Host: haelt das Demo-Team wie src/lib.rs und spricht das Protokoll der Bruecke.
const rahmen = document.getElementById('ui'), leiste = document.getElementById('leiste');
const holen = async (p) => (await fetch(p)).json();
const [{ team }, { zustaende }] = await Promise.all([holen('/daten/demo-team.json'), holen('/daten/zustaende.json')]);
const text = (id) => zustaende.find((z) => z.id === id)?.text ?? id;
const daten = () => ({ demo: true, team: team.map((f) => ({ ...f, zustandText: text(f.zustand) })) });
const senden = (art, felder) => rahmen.contentWindow.postMessage({ protokoll: 'jhmod-ui', fassung: 1, art, ...felder }, '*');
let begonnen = false;
const beginnen = () => { begonnen = true; senden('bereit', { modul: 'buero', titel: 'Chefbüro', daten: daten() }); };
addEventListener('message', ({ source, data }) => {
  if (source !== rahmen.contentWindow || data?.protokoll !== 'jhmod-ui') return;
  if (data.art === 'hallo') beginnen();
  const id = data.ereignis?.id?.match(/^antippen:(.+)$/)?.[1];
  const f = team.find((x) => x.id === id);
  if (f) { f.zustand = zustaende[(zustaende.findIndex((z) => z.id === f.zustand) + 1) % zustaende.length].id; senden('daten', { daten: daten() }); }
});
if (!begonnen) beginnen();
/** Alle Figuren in einen Zustand, oder jede in ihren eigenen (Liste). */
window.alle = (wie) => { team.forEach((f, i) => { f.zustand = Array.isArray(wie) ? wie[i % wie.length] : wie; }); senden('daten', { daten: daten() }); };
window.design = (modus) => senden('design', { variablen: { '--jd-thema-modus': modus } });
if (!new URLSearchParams(location.search).has('ohne')) for (const z of zustaende) leiste.append(Object.assign(document.createElement('button'), { textContent: z.id, onclick: () => window.alle(z.id) }));
