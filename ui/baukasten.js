// Der Baukasten: eine Szene selbst zusammenstellen. Er aendert nur einen Entwurf; geprueft und gespeichert wird im Modul.
// Regler und Grenzen kommen aus regeln.json: ein neues Feld dort bekommt hier von selbst einen Regler.
const mach = (art, eigen = {}, ...kinder) => { const e = Object.assign(document.createElement(art), eigen); e.append(...kinder); return e; };
const rund = (x) => Math.round(x * 100) / 100;
const HEX = /^#[0-9a-f]{6}$/i;

/** Freie Kennung fuer eine eigene Szene. */
export function freieKennung(szenen) {
  const da = new Set(szenen.map((s) => s.id));
  let n = 1;
  while (da.has(`eigen-${n}`)) n++;
  return `eigen-${n}`;
}

export class Baukasten {
  constructor(o) { this.o = o; this.entwurf = null; this.gewaehlt = null; this.verlauf = []; this.auf = new Set(['Dazustellen']); }

  oeffnen(stand) {
    this.stand = stand;
    this.eigen = stand.szenen.find((s) => s.id === stand.szene.id)?.eigen ?? false;
    this.entwurf = structuredClone(stand.szene);
    // Mitgelieferte Szenen bleiben heil: Umbauen macht eine eigene daraus.
    if (!this.eigen) { this.entwurf.id = freieKennung(stand.szenen); this.entwurf.titel = `Mein ${this.entwurf.titel}`.slice(0, 40); }
    this.gewaehlt = null; this.verlauf = []; this.letzter = null; this.wartet = false; this.sicher = false;
    this.zeigen(true);
  }
  schliessen() { if (this.entwurf) this.zeigen(false); }
  zeigen(an) {
    if (!an) this.entwurf = null;
    this.o.ort.hidden = this.o.griffe.hidden = !an;
    this.o.offen(an);
    if (an) this.malen();
  }
  /** Antwort des Moduls auf das Speichern. */
  antwort(gut) {
    if (!this.wartet) return;
    this.wartet = false;
    if (gut) this.schliessen(); else this.malen();
  }

  /** Eine Aenderung; gleiche Regler kurz nacheinander zaehlen als ein Schritt fuer „Rückgängig“. */
  tun(name, was, leisteNeu = true) {
    const jetzt = performance.now();
    if (this.letzter?.name !== name || jetzt - this.letzter.zeit > 900) this.verlauf.push(JSON.stringify(this.entwurf));
    if (this.verlauf.length > 100) this.verlauf.shift();
    this.letzter = { name, zeit: jetzt };
    was(this.entwurf);
    this.sicher = false;
    this.o.geaendert();
    if (leisteNeu) this.malen();
    else this.zurueck.disabled = false;
  }
  rueckgaengig() {
    if (!this.verlauf.length) return;
    this.entwurf = JSON.parse(this.verlauf.pop());
    this.letzter = null; this.gewaehlt = null;
    this.o.geaendert(); this.malen();
  }

  get moebel() { return { ...this.stand.katalog.moebel.moebel, ...this.entwurf.moebel }; }
  get bilder() { return { ...this.stand.katalog.bilder, ...this.entwurf.bilder }; }
  get ding() { return this.gewaehlt && this.entwurf[this.gewaehlt.art][this.gewaehlt.i]; }

  /** Ein Regler nach seiner Regel; null, wenn die Art keinen hat. */
  regler(regel, wert, setzen) {
    if (regel.art === 'zahl') return mach('input', { type: 'range', min: regel.min, max: regel.max, step: regel.schritt ?? 1, value: wert ?? 0, oninput: (e) => setzen(Number(e.target.value), false) });
    if (regel.art === 'farbe') return mach('input', { type: 'color', value: HEX.test(wert) ? wert : '#808080', oninput: (e) => setzen(e.target.value, false) });
    if (regel.art === 'verweis') {
      const s = mach('select', { onchange: (e) => setzen(e.target.value || undefined, true) });
      if (!regel.pflicht) s.append(new Option('wie vorgesehen', ''));
      for (const [id, m] of Object.entries(regel.auf === 'bilder' ? this.bilder : this.moebel)) s.append(new Option(m.titel, id, false, id === wert));
      return s;
    }
    if (regel.art === 'zahlen') {
      const zeile = mach('div', { className: 'achsen' });
      ['x', 'y', 'z'].slice(0, regel.zahl).forEach((achse, i) => zeile.append(mach('span', { className: 'achse', textContent: regel.zahl === 3 ? ['links/rechts', 'Höhe', 'vor/zurück'][i] : achse }), mach('input', { type: 'range', ariaLabel: `${regel.titel} ${achse}`, min: Math.max(regel.min, -12), max: Math.min(regel.max, 12), step: 0.05, value: wert?.[i] ?? 0, oninput: (e) => setzen(Object.assign([...wert ?? Array(regel.zahl).fill(0)], { [i]: Number(e.target.value) }), false, wert = Object.assign([...wert ?? Array(regel.zahl).fill(0)], { [i]: Number(e.target.value) })) })));
      return zeile;
    }
    return null;
  }
  /** Regler fuer alle Felder einer Form aus regeln.json, die es gibt. */
  felder(form, name, holen, vorgaben = {}) {
    return Object.entries(this.stand.regeln.formen[form]).map(([feld, regel]) => {
      const r = this.regler(regel, holen(this.entwurf)?.[feld] ?? vorgaben[feld], (wert, neu) => this.tun(`${name}.${feld}`, (e) => {
        const z = holen(e);
        if (wert === undefined) delete z[feld]; else z[feld] = wert;
      }, neu));
      return r ? mach('label', { className: 'feld' }, mach('span', { textContent: regel.titel }), r) : null;
    }).filter(Boolean);
  }
  farben(name, namen, holen) {
    const alle = { ...this.stand.katalog.moebel.farben, ...this.entwurf.farben };
    return mach('div', { className: 'farben' }, ...namen.map((n) => mach('label', { className: 'feld' }, mach('span', { textContent: n }), this.regler({ art: 'farbe' }, holen(this.entwurf)?.[n] ?? alle[n], (wert) => this.tun(`${name}.${n}`, (e) => { holen(e, true)[n] = wert; }, false)))));
  }
  klappe(titel, ...inhalt) {
    const d = mach('details', { open: this.auf.has(titel) }, mach('summary', { textContent: titel }), ...inhalt);
    d.addEventListener('toggle', () => { if (d.open) this.auf.add(titel); else this.auf.delete(titel); });
    return d;
  }

  hinstellen(teil) {
    const max = this.stand.regeln.formen.szene.dinge.max;
    if (this.entwurf.dinge.length >= max) { this.o.sagen(`Mehr als ${max} Dinge passen nicht in eine Szene.`, true); return; }
    this.gewaehlt = { art: 'dinge', i: this.entwurf.dinge.length };
    this.auf.add('Ausgewählt');
    this.tun('dazu', (e) => e.dinge.push({ teil, ort: [0, 0, 2.2] }));
  }
  weg() {
    const g = this.gewaehlt;
    if (!g) return;
    this.gewaehlt = null;
    this.tun('weg', (e) => e[g.art].splice(g.i, 1));
  }

  malen() {
    if (!this.entwurf) return;
    const e = this.entwurf, s = this.stand, oben = this.o.ort.scrollTop;
    e.licht ??= {}; e.kamera ??= {}; e.farben ??= {};
    const gruppen = new Map();
    for (const [id, m] of Object.entries(this.moebel)) { const g = m.gruppe ?? 'Eigene'; if (!gruppen.has(g)) gruppen.set(g, []); gruppen.get(g).push(mach('button', { type: 'button', textContent: m.titel, onclick: () => this.hinstellen(id) })); }
    const kinder = [
      mach('div', { className: 'reihe' },
        mach('button', { type: 'button', className: 'haupt', textContent: 'Speichern', disabled: this.wartet, onclick: () => { this.wartet = true; this.o.melden('szene_sichern', { szene: this.entwurf, ersetzen: this.eigen }); } }),
        this.zurueck = mach('button', { type: 'button', textContent: 'Rückgängig', disabled: !this.verlauf.length, onclick: () => this.rueckgaengig() }),
        mach('button', { type: 'button', textContent: this.sicher ? 'Wirklich verwerfen?' : 'Abbrechen', onclick: () => { if (!this.verlauf.length || this.sicher) this.schliessen(); else { this.sicher = true; this.malen(); } } })),
      mach('label', { className: 'feld' }, mach('span', { textContent: 'Name' }), mach('input', { type: 'text', maxLength: s.regeln.formen.szene.titel.max, value: e.titel, oninput: (ev) => this.tun('titel', (x) => { x.titel = ev.target.value; }, false) })),
      this.klappe('Dazustellen', ...[...gruppen].flatMap(([g, k]) => [mach('h3', { textContent: g }), mach('div', { className: 'reihe' }, ...k)]),
        mach('div', { className: 'reihe' }, mach('button', { type: 'button', textContent: 'Platz für noch jemanden', disabled: e.plaetze.length >= s.regeln.formen.szene.plaetze.max, onclick: () => { this.gewaehlt = { art: 'plaetze', i: e.plaetze.length }; this.tun('platz', (x) => x.plaetze.push({ ort: [0, 0, 2.6] })); } }))),
    ];
    const d = this.ding, g = this.gewaehlt;
    if (d) {
      const m = this.moebel[d.teil], holen = (x) => x[g.art][g.i];
      const namen = m ? [...new Set([...m.formen.map((f) => f.farbe), ...(m.glas?.length ? ['$holo', '$holo2'] : [])].filter((f) => f[0] === '$').map((f) => f.slice(1)))] : [];
      kinder.push(this.klappe('Ausgewählt', mach('p', { textContent: m?.titel ?? (g.art === 'plaetze' ? `Platz ${g.i + 1}` : d.teil) }), ...this.felder(g.art === 'plaetze' ? 'platz' : 'ding', `${g.art}${g.i}`, holen, { groesse: 1 }),
        ...(namen.length ? [mach('h3', { textContent: 'Farben nur hier' }), this.farben(`${g.art}${g.i}f`, namen, (x, an) => an ? (holen(x).farben ??= {}) : { ...x.farben, ...holen(x).farben })] : []),
        mach('div', { className: 'reihe' }, mach('button', { type: 'button', textContent: 'Verdoppeln', hidden: g.art !== 'dinge', onclick: () => { this.gewaehlt = { art: 'dinge', i: e.dinge.length }; this.tun('doppelt', (x) => { const n = structuredClone(x.dinge[g.i]); n.ort[0] += 0.8; x.dinge.push(n); }); } }), mach('button', { type: 'button', textContent: 'Entfernen', onclick: () => this.weg() }))));
    } else kinder.push(mach('p', { textContent: 'Kreis im Bild ziehen verschiebt ein Ding. Kästchen sind Plätze.' }));
    kinder.push(
      this.klappe('Arbeitsplatz', ...this.felder('szene', 'szene', (x) => x)),
      this.klappe('Farben der Szene', this.farben('farben', Object.keys({ ...s.katalog.moebel.farben, ...e.farben }), (x) => x.farben)),
      this.klappe('Licht und Himmel', ...this.felder('licht', 'licht', (x) => x.licht)),
      this.klappe('Kamera', ...this.felder('kamera', 'kamera', (x) => x.kamera)),
      this.klappe('Als Text teilen', mach('p', { textContent: 'Diesen Text kannst du weitergeben. Ein fremder Text wird geprüft und als neue Szene gespeichert.' }), this.text = mach('textarea', { value: JSON.stringify(e), spellcheck: false, ariaLabel: 'Szene als Text' }), mach('div', { className: 'reihe' }, mach('button', { type: 'button', textContent: 'Als neue Szene speichern', onclick: () => this.einfuegen() }))),
    );
    if (this.eigen) kinder.push(mach('div', { className: 'reihe' }, mach('button', { type: 'button', textContent: this.loeschen ? 'Wirklich löschen?' : 'Szene löschen', onclick: () => { if (this.loeschen) { this.loeschen = false; this.wartet = true; this.o.melden('szene_loeschen', { id: this.entwurf.id }); } else { this.loeschen = true; this.malen(); } } })));
    this.o.ort.replaceChildren(...kinder);
    this.o.ort.scrollTop = oben;
    this.griffeBauen();
  }

  /** Fremder Text geht ungezeichnet ans Modul: erst nach dessen Pruefung kommt er auf den Schirm. */
  einfuegen() {
    let szene;
    try { szene = JSON.parse(this.text.value); } catch { this.o.sagen('Das ist kein vollständiger Szenentext. Bitte alles kopieren, von der ersten bis zur letzten Klammer.', true); return; }
    if (!szene || typeof szene !== 'object' || Array.isArray(szene)) { this.o.sagen('Das ist keine Szene.', true); return; }
    this.wartet = true;
    this.o.melden('szene_sichern', { szene: { ...szene, id: freieKennung(this.stand.szenen) }, ersetzen: false });
  }

  griffeBauen() {
    const alle = [...this.entwurf.dinge.map((d, i) => ({ art: 'dinge', i, titel: this.moebel[d.teil]?.titel ?? d.teil })), ...this.entwurf.plaetze.map((_, i) => ({ art: 'plaetze', i, titel: `Platz ${i + 1}` }))];
    this.o.griffe.replaceChildren(...alle.map((g) => {
      const an = this.gewaehlt?.art === g.art && this.gewaehlt.i === g.i;
      const k = mach('button', { type: 'button', className: `griff ${g.art === 'plaetze' ? 'platz' : ''}`, title: g.titel, ariaLabel: g.titel, ariaPressed: String(an) });
      Object.assign(k.dataset, { art: g.art, i: g.i });
      k.addEventListener('pointerdown', (ev) => this.ziehen(ev, k, g));
      k.addEventListener('click', () => this.waehlen(g));
      k.addEventListener('keydown', (ev) => {
        const r = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[ev.key];
        if (r) { ev.preventDefault(); this.tun(`taste${g.art}${g.i}`, (e) => { const o = e[g.art][g.i].ort; o[0] = rund(o[0] + r[0]); o[2] = rund(o[2] + r[1]); }, false); }
        if (ev.key === 'Delete') { this.gewaehlt = g; this.weg(); }
      });
      return mach('li', {}, k);
    }));
  }
  waehlen(g) {
    if (this.gewaehlt?.art === g.art && this.gewaehlt.i === g.i) return;
    this.gewaehlt = { art: g.art, i: g.i };
    this.auf.add('Ausgewählt'); this.auf.delete('Dazustellen');
    this.malen();
    this.o.griffe.querySelector('[aria-pressed="true"]')?.focus();
  }
  ziehen(ev, k, g) {
    const rahmen = this.o.buehne.getBoundingClientRect(), ding = () => this.entwurf?.[g.art][g.i];
    const wo = (e) => this.o.aufBoden((e.clientX - rahmen.left) / rahmen.width, (e.clientY - rahmen.top) / rahmen.height, ding().ort[1]);
    const ab = wo(ev), start = [...ding().ort], { min, max } = this.stand.regeln.formen.ding.ort;
    if (!ab) return;
    k.setPointerCapture(ev.pointerId);
    const zug = (e) => {
      const p = ding() && wo(e);
      if (!p || Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 3) return;
      this.tun(`zug${g.art}${g.i}`, () => { const o = ding().ort; for (const a of [0, 2]) o[a] = rund(Math.min(max, Math.max(min, start[a] + p[a] - ab[a]))); }, false);
    };
    k.addEventListener('pointermove', zug);
    for (const ende of ['pointerup', 'pointercancel']) k.addEventListener(ende, () => k.removeEventListener('pointermove', zug), { once: true });
  }
  /** Griffe an ihre Stelle im Bild schieben. */
  griffe(zeichner) {
    const b = this.o.buehne.clientWidth, h = this.o.buehne.clientHeight;
    for (const li of this.o.griffe.children) {
      const k = li.firstChild, o = this.entwurf[k.dataset.art][k.dataset.i]?.ort;
      if (!o) continue;
      const [x, y] = zeichner.imBild(o);
      k.style.translate = `${(x * b).toFixed(1)}px ${(y * h).toFixed(1)}px`;
    }
  }
}
