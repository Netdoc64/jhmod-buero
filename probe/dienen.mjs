// Probeseite: zeigt ui/ wie der Host in einem Rahmen, mit derselben Content-Security-Policy, ohne Netz.
//   node probe/dienen.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = fileURLToPath(new URL('..', import.meta.url));
const ART = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
const port = Number(process.argv[2] ?? 8137);

createServer(async (anfrage, antwort) => {
  const pfad = normalize(decodeURIComponent(new URL(anfrage.url, 'http://x').pathname)).replaceAll(sep, '/');
  const datei = pfad === '/' ? '/probe/index.html' : pfad;
  if (!/^\/(ui|probe|daten)\/[a-z0-9_./-]+$/.test(datei) || !ART[extname(datei)]) { antwort.writeHead(404).end(); return; }
  try {
    const inhalt = await readFile(join(WURZEL, datei));
    antwort.writeHead(200, { 'Content-Type': `${ART[extname(datei)]}; charset=utf-8`, 'Cache-Control': 'no-store', ...datei.startsWith('/ui/') ? { 'Content-Security-Policy': CSP } : {} }).end(inhalt);
  } catch { antwort.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
