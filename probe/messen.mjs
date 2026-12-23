// Misst den Zeichner in einem echten Browser ohne JIT (wie im Host) und macht Bilder.
//   node probe/messen.mjs <chrome.exe> <leerer Ordner fuer Profil und Bilder> [port]
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [chrome, ziel, port = '8137'] = process.argv.slice(2);
if (!chrome || !ziel) { console.error('node probe/messen.mjs <chrome.exe> <ordner> [port]'); process.exit(2); }
const warten = (ms) => new Promise((ja) => setTimeout(ja, ms));
const SEKUNDEN = 5;
await mkdir(ziel, { recursive: true });
const dienst = spawn(process.execPath, [fileURLToPath(new URL('dienen.mjs', import.meta.url)), port], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ja, nein) => { dienst.stdout.once('data', ja); dienst.once('exit', () => nein(new Error(`Port ${port} ist belegt`))); });
const profil = join(ziel, `profil-${process.pid}`);
const browser = spawn(chrome, ['--headless=new', '--js-flags=--jitless', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
try {
  let cdp;
  for (let i = 0; !cdp; i++) {
    try { cdp = (await readFile(join(profil, 'DevToolsActivePort'), 'utf8')).split('\n')[0].trim(); } catch (e) { if (i > 75) throw e; await warten(200); }
  }
  const seite = (await (await fetch(`http://127.0.0.1:${cdp}/json/list`)).json()).find((s) => s.type === 'page');
  const ws = new WebSocket(seite.webSocketDebuggerUrl);
  await new Promise((ja) => { ws.onopen = ja; });
  let nr = 0;
  const offen = new Map(), fehler = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') fehler.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url ?? '')) fehler.push(m.params.entry.text);
  };
  const ruf = (method, params = {}) => new Promise((ja) => { offen.set(++nr, ja); ws.send(JSON.stringify({ id: nr, method, params })); });
  const js = async (expression) => {
    const r = await ruf('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.error || r.result.exceptionDetails) throw new Error(JSON.stringify(r.error ?? r.result.exceptionDetails.exception?.description));
    return r.result.result.value;
  };
  const foto = async (name) => writeFile(join(ziel, `${name}.png`), Buffer.from((await ruf('Page.captureScreenshot')).result.data, 'base64'));
  await Promise.all([ruf('Runtime.enable'), ruf('Log.enable'), ruf('Page.enable')]);
  await ruf('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await ruf('Page.navigate', { url: `http://127.0.0.1:${port}/?ohne` });
  const ui = "document.getElementById('ui').contentWindow";
  for (let i = 0; ; i++) { await warten(200); if (await js(`(${ui}?.bueroMessung?.bilder ?? 0) > 5`)) break; if (i > 50) throw new Error(`Es kam kein Bild: ${await js(`${ui}?.document.getElementById('meldung')?.textContent`)} ${fehler}`); }
  await warten(1200);
  await foto('team');
  await js(`Object.assign(${ui}.bueroMessung, { bilder: 0, ms: 0, hoechstens: 0 })`);
  await warten(SEKUNDEN * 1000);
  const m = await js(`({ ...${ui}.bueroMessung })`);
  const karte = await js(`(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unbekannt'; })()`);
  for (const [name, wie] of [['streik', "'streikt'"], ['gemischt', "['schreck','jubelt','winkt','tippt','doest']"]]) { await js(`alle(${wie})`); await warten(1300); await foto(name); }
  await js("design('dunkel')"); await warten(300); await foto('dunkel');
  await ruf('Emulation.setDeviceMetricsOverride', { width: 420, height: 560, deviceScaleFactor: 1, mobile: false }); await warten(400); await foto('schmal');
  console.log(JSON.stringify({ karte, bilderJeSekunde: +(m.bilder / SEKUNDEN).toFixed(1), msJeBild: +(m.ms / m.bilder).toFixed(2), msHoechstens: +m.hoechstens.toFixed(1), teile: m.teile, fehler }, null, 1));
  if (fehler.length) process.exitCode = 1;
  await ruf('Browser.close');
} finally { await warten(300); browser.kill(); dienst.kill(); }
