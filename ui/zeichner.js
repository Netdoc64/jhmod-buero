// Zeichner: das ganze Buero besteht aus abgerundeten Quadern, gezeichnet mit zwei Aufrufen je Bild (Schatten, Bild).
// Kugel, Kapsel und Tischplatte sind dasselbe Netz mit anderen Massen; so bleibt fast alle Arbeit auf der Grafikkarte.
// Das ist noetig, weil JavaScript in einer Modul-Oberflaeche ohne JIT laeuft.

/** Zahlen je Teil: Lage (3 Zeilen zu 4), halbe Masse und Rundung, Farbe und Leuchten. */
export const JE_TEIL = 20;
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
out vec4 aus;
void main() {
  vec3 N = normalize(vN), V = normalize(auge - vP);
  vec3 q = vL.xyz / vL.w * 0.5 + 0.5;
  float hell = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) hell += texture(schatten, vec3(q.xy + vec2(x, y) * texel, q.z - 0.0012));
  hell /= 9.0;
  float d = max(dot(N, licht), 0.0) * hell;
  vec3 himmel = mix(vec3(0.50, 0.46, 0.52), vec3(0.80, 0.84, 0.95), N.y * 0.5 + 0.5) * mix(1.0, 0.62, dunkel);
  float rand = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.22;
  float glanz = pow(max(dot(N, normalize(licht + V)), 0.0), 48.0) * 0.16 * hell;
  vec3 f = vF.rgb * vF.rgb;
  vec3 c = f * (himmel * 0.72 + vec3(1.0, 0.93, 0.82) * d * mix(0.92, 0.62, dunkel)) + rand * himmel * 0.5 + glanz;
  c = mix(c, f * 1.7, vF.a);
  aus = vec4(sqrt(c / (1.0 + max(c - 0.75, 0.0))), 1.0);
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
  const bild = programm(VS, FS), tiefe = programm(VS_SCHATTEN, FS_SCHATTEN);
  const ort = (p, n) => gl.getUniformLocation(p, n);
  const u = { sicht: ort(bild, 'sicht'), lichtsicht: ort(bild, 'lichtsicht'), licht: ort(bild, 'licht'), auge: ort(bild, 'auge'), dunkel: ort(bild, 'dunkel'), texel: ort(bild, 'texel'), schatten: ort(bild, 'schatten') };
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

  let platz = 0, sicht = new Float32Array(16);
  return {
    gl,
    /** @param {Float32Array} daten @param {number} anzahl @param {{auge:number[], ziel:number[], winkel:number, dunkel:boolean, grund:number[]}} k */
    bild(daten, anzahl, k) {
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
      gl.clearColor(k.grund[0], k.grund[1], k.grund[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      sicht = mal(perspektive(k.winkel, leinwand.width / leinwand.height, 0.5, 60), blick(k.auge, k.ziel));
      gl.useProgram(bild);
      gl.uniformMatrix4fv(u.sicht, false, sicht);
      gl.uniformMatrix4fv(u.lichtsicht, false, lichtsicht);
      gl.uniform3fv(u.licht, LICHT);
      gl.uniform3fv(u.auge, k.auge);
      gl.uniform1f(u.dunkel, k.dunkel ? 1 : 0);
      gl.uniform1f(u.texel, 1.2 / SCHATTEN_PX);
      gl.uniform1i(u.schatten, 0);
      gl.drawElementsInstanced(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0, anzahl);
    },
    /** Wo ein Punkt im Bild liegt, 0 bis 1 von links oben. */
    imBild(p) {
      const w = sicht[3] * p[0] + sicht[7] * p[1] + sicht[11] * p[2] + sicht[15];
      return [((sicht[0] * p[0] + sicht[4] * p[1] + sicht[8] * p[2] + sicht[12]) / w + 1) / 2, (1 - (sicht[1] * p[0] + sicht[5] * p[1] + sicht[9] * p[2] + sicht[13]) / w) / 2];
    },
  };
}
