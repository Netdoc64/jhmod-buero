// Zeichner: alles Feste besteht aus abgerundeten Quadern. Vier Aufrufe je Bild: Schatten, Himmel, Teile, Glas.
// Kugel, Kapsel und Tischplatte sind dasselbe Netz mit anderen Massen; so bleibt fast alle Arbeit auf der Grafikkarte.
// Das ist noetig, weil JavaScript in einer Modul-Oberflaeche ohne JIT laeuft.

/** Zahlen je Teil: Lage (3 Zeilen zu 4), halbe Masse und Rundung, Farbe und Leuchten. */
export const JE_TEIL = 20;
/** Zahlen je Glasbildschirm: Lage, halbe Masse mit Woelbung und Kachel, Farbe, zweite Farbe. */
export const JE_GLAS = 24;
/** Kacheln der Bildschirminhalte in einer Textur. */
export const KACHEL = { b: 512, h: 320, spalten: 4, zeilen: 6 };
const LICHTER = 12, GLAS_STUFEN = 16;
const STUFEN = 4;
const SCHATTEN_PX = 1536;

/** Netz eines Einheits-Teils: Richtung n auf der Kugel und Vorzeichen s der Ecke, je Ecke des Quaders ein Kugelachtel. */
export function netz(stufen = STUFEN) {
  const werte = [];
  for (const seite of [-1, 1]) for (let i = 0; i <= stufen; i++) werte.push([Math.tan((seite < 0 ? i - stufen : i) / stufen * Math.PI / 4), seite]);
  const ecken = [], index = [], n = werte.length;
  for (let achse = 0; achse < 3; achse++) {
    for (const richtung of [-1, 1]) {
      const ab = ecken.length / 6;
      for (const [v, sv] of werte) {
        for (const [u, su] of werte) {
          const p = [0, 0, 0], s = [0, 0, 0];
          p[achse] = richtung; s[achse] = richtung;
          p[(achse + 1) % 3] = u; s[(achse + 1) % 3] = su;
          p[(achse + 2) % 3] = v; s[(achse + 2) % 3] = sv;
          const l = Math.hypot(...p);
          ecken.push(p[0] / l, p[1] / l, p[2] / l, ...s);
        }
      }
      for (let y = 0; y < n - 1; y++) {
        for (let x = 0; x < n - 1; x++) {
          const a = ab + y * n + x, b = a + 1, c = a + n, d = c + 1;
          if (richtung > 0) index.push(a, b, d, a, d, c); else index.push(a, d, b, a, c, d);
        }
      }
    }
  }
  return { ecken: new Float32Array(ecken), index: new Uint16Array(index) };
}

const KOPF = `#version 300 es
precision highp float;
layout(location=0) in vec3 n;
layout(location=1) in vec3 s;
layout(location=2) in vec4 z0;
layout(location=3) in vec4 z1;
layout(location=4) in vec4 z2;
layout(location=5) in vec4 mass;
layout(location=6) in vec4 farbe;
uniform mat4 sicht;
vec3 ort() {
  vec3 p = s * max(mass.xyz - mass.w, 0.0) + n * min(vec3(mass.w), mass.xyz);
  return vec3(dot(z0, vec4(p, 1.0)), dot(z1, vec4(p, 1.0)), dot(z2, vec4(p, 1.0)));
}`;
const VS = `${KOPF}
uniform mat4 lichtsicht;
out vec3 vN; out vec3 vP; out vec4 vF; out vec4 vL;
void main() {
  vP = ort();
  vN = vec3(dot(z0.xyz, n), dot(z1.xyz, n), dot(z2.xyz, n));
  vF = farbe;
  vL = lichtsicht * vec4(vP + normalize(vN) * 0.02, 1.0);
  gl_Position = sicht * vec4(vP, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vN; in vec3 vP; in vec4 vF; in vec4 vL;
uniform sampler2DShadow schatten;
uniform vec3 licht; uniform vec3 auge; uniform float dunkel; uniform float texel;
uniform vec4 lampen[12]; uniform vec3 lampenfarbe[12];
out vec4 aus;
void main() {
  vec3 N = normalize(vN), V = normalize(auge - vP);
  vec3 q = vL.xyz / vL.w * 0.5 + 0.5;
  float hell = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) hell += texture(schatten, vec3(q.xy + vec2(x, y) * texel, q.z - 0.0012));
  hell /= 9.0;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) hell = 1.0;
  float d = max(dot(N, licht), 0.0) * hell;
  vec3 himmel = mix(vec3(0.50, 0.46, 0.52), vec3(0.80, 0.84, 0.95), N.y * 0.5 + 0.5) * mix(1.0, 0.34, dunkel);
  float rand = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.22;
  float glanz = pow(max(dot(N, normalize(licht + V)), 0.0), 48.0) * 0.16 * hell;
  vec3 f = vF.rgb * vF.rgb;
  vec3 c = f * (himmel * 0.72 + vec3(1.0, 0.93, 0.82) * d * mix(0.92, 0.34, dunkel)) + rand * himmel * 0.5 + glanz;
  // Der Schein der Bildschirme faerbt, was vor und neben ihnen steht.
  for (int i = 0; i < 12; i++) {
    vec3 zu = lampen[i].xyz - vP;
    float w2 = dot(zu, zu);
    c += (f + 0.03) * lampenfarbe[i] * lampen[i].w * (0.35 + 0.65 * max(dot(N, zu) / sqrt(w2 + 0.001), 0.0)) / (0.6 + w2 * 1.5);
  }
  c = mix(c, f * 1.9, vF.a);
  aus = vec4(sqrt(c / (1.0 + max(c - 0.75, 0.0))), 1.0);
}`;
// Himmel: Verlauf und Sterne hinter allem.
const VS_HIMMEL = `#version 300 es
out vec2 p;
void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0); }`;
const FS_HIMMEL = `#version 300 es
precision highp float;
in vec2 p;
uniform vec3 oben; uniform vec3 unten; uniform float sterne; uniform float zeit; uniform vec2 mass; uniform float schwenk;
out vec4 aus;
float wuerfel(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 c = mix(unten, oben, smoothstep(0.0, 1.0, p.y));
  for (int i = 0; i < 2; i++) {
    float eng = i == 0 ? 26.0 : 60.0;
    vec2 q = p * mass * eng + vec2(schwenk * eng * 0.02, 0.0), zelle = floor(q);
    float w = wuerfel(zelle + float(i) * 17.0);
    vec2 r = fract(q) - 0.5 - (vec2(wuerfel(zelle + 3.0), wuerfel(zelle + 7.0)) - 0.5) * 0.6;
    float funkeln = 0.7 + 0.3 * sin(zeit * (1.0 + w * 3.0) + w * 40.0);
    c += smoothstep(0.16, 0.0, length(r)) * step(0.8, w) * funkeln * sterne * mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.9, 0.75), wuerfel(zelle + 11.0));
  }
  aus = vec4(c, 1.0);
}`;
// Glas: durchsichtig, gewoelbt, von beiden Seiten lesbar. Der Inhalt liegt als Helligkeit in rot (Hauptton), gruen (zweiter Ton) und blau (hell).
const VS_GLAS = `#version 300 es
precision highp float;
layout(location=0) in vec2 e;
layout(location=1) in vec4 z0;
layout(location=2) in vec4 z1;
layout(location=3) in vec4 z2;
layout(location=4) in vec4 mass;
layout(location=5) in vec4 farbe;
layout(location=6) in vec4 zweit;
uniform mat4 sicht;
out vec2 vE; out vec2 vHalb; out vec3 vF; out vec3 vZ; out float vK;
const float RAND = 0.09;
void main() {
  vec2 halb = mass.xy + RAND;
  vE = e * halb; vHalb = mass.xy; vF = farbe.rgb; vZ = zweit.rgb; vK = mass.w;
  float w = max(mass.z, 0.0001), r = mass.x / w, a = vE.x / r;
  vec4 p = vec4(r * sin(a), vE.y, r * (cos(a) - 1.0), 1.0);
  gl_Position = sicht * vec4(dot(z0, p), dot(z1, p), dot(z2, p), 1.0);
}`;
const FS_GLAS = `#version 300 es
precision highp float;
in vec2 vE; in vec2 vHalb; in vec3 vF; in vec3 vZ; in float vK;
uniform sampler2D kacheln; uniform float zeit;
out vec4 aus;
void main() {
  vec2 e = gl_FrontFacing ? vec2(-vE.x, vE.y) : vE; // der Streifen laeuft im Uhrzeigersinn
  vec2 q = abs(e) - vHalb + 0.05;
  float ab = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05, fein = fwidth(ab);
  float innen = smoothstep(fein, -fein, ab), kante = smoothstep(0.009 + fein, 0.009, abs(ab)), schein = exp(-max(ab, 0.0) * 42.0) * (1.0 - innen) * 0.3;
  vec2 uv = clamp(vec2(e.x, -e.y) / vHalb * 0.5 + 0.5, 0.004, 0.996);
  float k = floor(vK + 0.5);
  vec3 t = texture(kacheln, (vec2(mod(k, 4.0), floor(k / 4.0)) + uv) / vec2(4.0, 6.0)).rgb * innen;
  float zeilen = 0.9 + 0.1 * sin(e.y * 420.0), lauf = exp(-abs(fract(zeit * 0.13 + k * 0.37) * 1.6 - 0.3 - (0.5 - e.y / vHalb.y * 0.5)) * 26.0) * 0.12;
  float flimmern = 0.97 + 0.03 * sin(zeit * 23.0 + k * 9.0);
  vec3 c = vF * (t.r * 1.05 + innen * (0.05 + lauf + 0.07 * (e.y / vHalb.y * 0.5 + 0.5)) + schein) + vZ * t.g * 1.1 + mix(vF, vec3(1.0), 0.8) * (t.b + kante * 0.55);
  float deckt = innen * 0.2 + max(max(t.r, t.g), t.b) * 0.55 + kante * 0.4;
  aus = vec4(c * zeilen * flimmern, min(deckt, 1.0));
}`;
const VS_SCHATTEN = `${KOPF}
void main() { gl_Position = sicht * vec4(ort(), 1.0); }`;
const FS_SCHATTEN = `#version 300 es
void main() {}`;

export function mal(a, b) {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
  return o;
}
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const eins = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function blick(auge, ziel) {
  const z = eins(minus(auge, ziel)), x = eins(kreuz([0, 1, 0], z)), y = kreuz(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -punkt(x, auge), -punkt(y, auge), -punkt(z, auge), 1]);
}
export function perspektive(winkel, seiten, nah, fern) {
  const f = 1 / Math.tan(winkel / 2);
  return new Float32Array([f / seiten, 0, 0, 0, 0, f, 0, 0, 0, 0, (fern + nah) / (nah - fern), -1, 0, 0, 2 * fern * nah / (nah - fern), 0]);
}
const flach = (b, h, nah, fern) => new Float32Array([1 / b, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (fern - nah), 0, 0, 0, -(fern + nah) / (fern - nah), 1]);

const LICHT = eins([0.45, 1, 0.62]);

/** Zeichnet Teile auf eine Leinwand. Wirft, wenn es kein WebGL2 gibt oder ein Programm nicht uebersetzt. */
export function zeichnerBauen(leinwand) {
  const gl = leinwand.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('kein WebGL2');
  const programm = (vs, fs) => {
    const p = gl.createProgram();
    for (const [art, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Programm');
    return p;
  };
  const bild = programm(VS, FS), tiefe = programm(VS_SCHATTEN, FS_SCHATTEN), himmel = programm(VS_HIMMEL, FS_HIMMEL), scheibe = programm(VS_GLAS, FS_GLAS);
  const ort = (p, n) => gl.getUniformLocation(p, n);
  const u = { sicht: ort(bild, 'sicht'), lichtsicht: ort(bild, 'lichtsicht'), licht: ort(bild, 'licht'), auge: ort(bild, 'auge'), dunkel: ort(bild, 'dunkel'), texel: ort(bild, 'texel'), schatten: ort(bild, 'schatten'), lampen: ort(bild, 'lampen'), lampenfarbe: ort(bild, 'lampenfarbe') };
  const uHimmel = Object.fromEntries(['oben', 'unten', 'sterne', 'zeit', 'mass', 'schwenk'].map((n) => [n, ort(himmel, n)]));
  const uGlas = Object.fromEntries(['sicht', 'kacheln', 'zeit'].map((n) => [n, ort(scheibe, n)]));
  const uTiefe = ort(tiefe, 'sicht');

  const { ecken, index } = netz();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, ecken, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  const teile = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, teile);
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(i + 2);
    gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, JE_TEIL * 4, i * 16);
    gl.vertexAttribDivisor(i + 2, 1);
  }

  // Glas: ein Streifen, der sich woelben kann.
  const streifen = new Float32Array((GLAS_STUFEN + 1) * 4);
  for (let i = 0; i <= GLAS_STUFEN; i++) streifen.set([i / GLAS_STUFEN * 2 - 1, -1, i / GLAS_STUFEN * 2 - 1, 1], i * 4);
  const vaoGlas = gl.createVertexArray();
  gl.bindVertexArray(vaoGlas);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, streifen, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  const glasteile = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, glasteile);
  for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, JE_GLAS * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
  const kacheln = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, kacheln);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, KACHEL.b * KACHEL.spalten, KACHEL.h * KACHEL.zeilen);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const leer = gl.createVertexArray();
  gl.activeTexture(gl.TEXTURE0);

  const karte = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, karte);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SCHATTEN_PX, SCHATTEN_PX);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const rahmen = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, rahmen);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, karte, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);

  let platz = 0, sicht = new Float32Array(16), kamera = null;
  const lampen = new Float32Array(LICHTER * 4), lampenfarbe = new Float32Array(LICHTER * 3);
  return {
    gl,
    /** Den Inhalt eines Bildschirms (Leinwand in Kachelgroesse) auf die Karte bringen. */
    kachel(i, quelle) {
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, i % KACHEL.spalten * KACHEL.b, Math.floor(i / KACHEL.spalten) * KACHEL.h, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
      gl.activeTexture(gl.TEXTURE0);
    },
    /** @param {Float32Array} daten @param {number} anzahl @param {{auge:number[], ziel:number[], winkel:number, dunkel:number, oben:number[], unten:number[], sterne:number, zeit:number}} k
     * @param {Float32Array} glas @param {number} scheiben */
    bild(daten, anzahl, k, glas, scheiben) {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, teile);
      if (daten.byteLength > platz) { platz = daten.byteLength; gl.bufferData(gl.ARRAY_BUFFER, platz, gl.DYNAMIC_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, daten, 0, anzahl * JE_TEIL);

      const lichtsicht = mal(flach(7.2, 5.4, 1, 30), blick([LICHT[0] * 14, LICHT[1] * 14, LICHT[2] * 14 - 0.6], [0, 0, -0.6]));
      gl.bindFramebuffer(gl.FRAMEBUFFER, rahmen);
      gl.viewport(0, 0, SCHATTEN_PX, SCHATTEN_PX);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(tiefe);
      gl.uniformMatrix4fv(uTiefe, false, lichtsicht);
      gl.drawElementsInstanced(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0, anzahl);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, leinwand.width, leinwand.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      kamera = { ...k, seiten: leinwand.width / leinwand.height };
      gl.useProgram(himmel);
      gl.bindVertexArray(leer);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform3fv(uHimmel.oben, k.oben); gl.uniform3fv(uHimmel.unten, k.unten);
      gl.uniform1f(uHimmel.sterne, k.sterne); gl.uniform1f(uHimmel.zeit, k.zeit % 3600); gl.uniform1f(uHimmel.schwenk, k.auge[0]);
      gl.uniform2f(uHimmel.mass, kamera.seiten, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(vao);
      // Die vordersten Bildschirme leuchten am sichtbarsten; sie stehen hinten in der Liste.
      lampen.fill(0);
      for (let i = 0; i < Math.min(LICHTER, scheiben); i++) {
        const g = (scheiben - 1 - i) * JE_GLAS;
        lampen.set([glas[g + 3], glas[g + 7], glas[g + 11], Math.min(1.3, Math.sqrt(glas[g + 12] * glas[g + 13]) * 1.1)], i * 4);
        for (let j = 0; j < 3; j++) lampenfarbe[i * 3 + j] = glas[g + 16 + j] ** 2;
      }
      sicht = mal(perspektive(k.winkel, leinwand.width / leinwand.height, 0.3, 90), blick(k.auge, k.ziel));
      gl.useProgram(bild);
      gl.uniformMatrix4fv(u.sicht, false, sicht);
      gl.uniformMatrix4fv(u.lichtsicht, false, lichtsicht);
      gl.uniform3fv(u.licht, LICHT);
      gl.uniform3fv(u.auge, k.auge);
      gl.uniform1f(u.dunkel, k.dunkel);
      gl.uniform4fv(u.lampen, lampen);
      gl.uniform3fv(u.lampenfarbe, lampenfarbe);
      gl.uniform1f(u.texel, 1.2 / SCHATTEN_PX);
      gl.uniform1i(u.schatten, 0);
      gl.drawElementsInstanced(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0, anzahl);
      if (!scheiben) return;
      gl.useProgram(scheibe);
      gl.bindVertexArray(vaoGlas);
      gl.bindBuffer(gl.ARRAY_BUFFER, glasteile);
      gl.bufferData(gl.ARRAY_BUFFER, glas, gl.DYNAMIC_DRAW);
      gl.uniformMatrix4fv(uGlas.sicht, false, sicht);
      gl.uniform1i(uGlas.kacheln, 1);
      gl.uniform1f(uGlas.zeit, k.zeit % 3600);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (GLAS_STUFEN + 1) * 2, scheiben);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
    },
    /** Der Punkt auf Hoehe y unter einer Stelle im Bild (0 bis 1 von links oben), oder null ueber dem Horizont. */
    aufBoden(bx, by, y = 0) {
      if (!kamera) return null;
      const v = eins(minus(kamera.ziel, kamera.auge)), x = eins(kreuz(v, [0, 1, 0])), o = kreuz(x, v), f = Math.tan(kamera.winkel / 2);
      const a = (bx * 2 - 1) * f * kamera.seiten, b = (1 - by * 2) * f, r = [0, 1, 2].map((i) => v[i] + x[i] * a + o[i] * b);
      const t = (y - kamera.auge[1]) / r[1];
      return t > 0 && t < 80 ? [kamera.auge[0] + r[0] * t, y, kamera.auge[2] + r[2] * t] : null;
    },
    /** Wo ein Punkt im Bild liegt, 0 bis 1 von links oben. */
    imBild(p) {
      const w = sicht[3] * p[0] + sicht[7] * p[1] + sicht[11] * p[2] + sicht[15];
      return [((sicht[0] * p[0] + sicht[4] * p[1] + sicht[8] * p[2] + sicht[12]) / w + 1) / 2, (1 - (sicht[1] * p[0] + sicht[5] * p[1] + sicht[9] * p[2] + sicht[13]) / w) / 2];
    },
  };
}
