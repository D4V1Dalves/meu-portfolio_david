// O fundo da página inteira: fumaça de palco à noite, céu de verdade no fim.
// c cor da fumaça, f feixe (x e w: posição e largura), l e k: luz do ponteiro,
// a amanhecer (0 a 1), s posição do sol, e estrelas.
const FRAG = `precision highp float;
uniform vec2 r, m, l, s;
uniform vec3 c;
uniform float t, f, x, w, k, a, e;

float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) {
  vec2 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + 1.), u.x), u.y);
}
float b(vec2 p) { float g = .5, v = 0.; for (int i = 0; i < 5; i++) { v += g * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; g *= .5; } return v; }

vec3 ceu(float y) {
  vec3 baixo = mix(mix(vec3(.05, .015, .05), vec3(.93, .30, .16), smoothstep(.04, .4, a)), vec3(1., .83, .55), smoothstep(.38, 1., a));
  vec3 meio = mix(mix(vec3(.008, .012, .04), vec3(.42, .17, .32), smoothstep(.06, .5, a)), vec3(.99, .76, .63), smoothstep(.44, 1., a));
  vec3 alto = mix(mix(vec3(.0, .0, .012), vec3(.08, .11, .28), smoothstep(.1, .55, a)), vec3(.50, .71, .91), smoothstep(.48, 1., a));
  return mix(mix(baixo, meio, smoothstep(.0, .46, y)), alto, smoothstep(.34, 1.08, y));
}
float estrelas(vec2 p) {
  vec2 i = floor(p); float q = h(i);
  if (q < .955) return 0.;
  vec2 o = vec2(h(i + 7.1), h(i + 3.7)) - .5;
  float d = length(fract(p) - .5 - o * .6);
  return smoothstep(.13, .0, d) * (.45 + .55 * sin(t * (.6 + q * 2.) + q * 900.)) * (.4 + .6 * h(i + 1.3));
}

void main() {
  vec2 u = gl_FragCoord.xy / r; float as = r.x / r.y; vec2 p = vec2((u.x - .5) * as, u.y);
  float s1 = b(p * 1.7 + vec2(t * .03, -t * .05));
  float v = b(p * 2.2 + s1 * 1.8 + vec2(-t * .02, t * .03) + m * .15);
  float fum = pow(smoothstep(.32, .95, v), 1.6);

  // Noite: fumaça tingida, feixe de palco e a luz que o ponteiro carrega.
  float d = 1.12 - u.y, larg = (.05 + d * .42) * w, cx = abs(p.x - x * as);
  float fx = exp(-pow(cx / larg, 2.) * 2.2) * (.35 + .65 * smoothstep(-.1, 1., u.y));
  float raio = .72 + .5 * n(vec2((p.x - x * as) / (d + .12) * 9., t * .22));
  float chao = exp(-pow((u.y - .03) * 7., 2.)) * exp(-pow(cx / (.75 * w), 2.));
  vec3 o = c * fum * .55 + mix(c, vec3(1.), .72) * f * (fx * raio * (.42 + .7 * v) + chao * .22);
  vec2 q = vec2((u.x - l.x) * as, u.y - l.y); float q2 = dot(q, q);
  o += k * (vec3(.80, .90, 1.) * exp(-q2 * 9.) * (.07 + .36 * fum + .08 * v) + vec3(1.) * exp(-q2 * 420.) * .14);
  o *= 1. - .35 * pow(length(u - .5) * 1.25, 2.);
  if (e > .01) o += e * estrelas(p * 46.) * smoothstep(.12, .6, u.y) * vec3(.86, .93, 1.);

  // Manhã: céu em três faixas, nuvens acesas do lado do sol e o disco por cima de tudo.
  if (a > .001) {
    vec2 z = vec2((u.x - s.x) * as, u.y - s.y); float ds = length(z);
    vec3 sol = mix(vec3(1., .40, .15), vec3(1., .88, .62), smoothstep(.2, .85, a));
    vec3 g = ceu(u.y);
    g = mix(g, sol, clamp(exp(-ds * 3.1) * (.62 + .2 * a), 0., 1.));

    vec2 np = vec2(p.x * 1.15 + t * .012, p.y * 3.4 + s1 * .85);
    float dens = b(np), luzn = dens - b(np + normalize(vec2(-z.x, -z.y * 3.4) + 1e-4) * .16);
    float nuv = smoothstep(.40, .74, dens) * smoothstep(1.12, .3, u.y);
    float perto = exp(-ds * 1.5);
    vec3 corpo = mix(g * vec3(.60, .55, .72), g * vec3(1.02, .98, 1.0) + .06, smoothstep(.45, 1., a));
    vec3 beira = mix(sol, vec3(1., .96, .88), smoothstep(.5, 1., a));
    g = mix(g, mix(corpo, beira, clamp(luzn * 4.2 * (.35 + perto) + perto * .3, 0., 1.)), nuv * .86);

    vec3 disco = mix(vec3(1., .72, .50), vec3(1., .985, .94), smoothstep(.15, .7, a));
    g = mix(g, disco, exp(-ds * ds * 60.) * .5);
    g = mix(g, disco, smoothstep(.125, .117, ds));
    o = mix(o, g, smoothstep(.0, .22, a));
  }
  o += (h(gl_FragCoord.xy + fract(t)) - .5) * .022;
  gl_FragColor = vec4(o, 1.);
}`;

export function criarLuz(cv) {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return null;
  const sombra = (tipo, fonte) => {
    const sh = gl.createShader(tipo); gl.shaderSource(sh, fonte); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(sh));
    return sh;
  };
  let u, escala = 0.5;
  const montar = () => {
    const pr = gl.createProgram();
    gl.attachShader(pr, sombra(gl.VERTEX_SHADER, 'attribute vec2 g;void main(){gl_Position=vec4(g,0.,1.);}'));
    gl.attachShader(pr, sombra(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(pr, 0, 'g'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries([...'rmlsctfxwkae'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  };
  const medir = () => {
    cv.width = Math.max(1, Math.round(cv.clientWidth * escala)); cv.height = Math.max(1, Math.round(cv.clientHeight * escala));
    gl.viewport(0, 0, cv.width, cv.height);
  };
  montar(); medir();
  cv.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
  cv.addEventListener('webglcontextrestored', () => { montar(); medir(); });

  return {
    medir,
    aliviar: () => { if (escala > 0.3) { escala *= 0.8; medir(); } },
    desenhar(t, { cor, feixe, x, larg, mouse, foco, brilho, manha, sol, estrelas }) {
      if (gl.isContextLost()) return;
      gl.uniform2f(u.r, cv.width, cv.height); gl.uniform1f(u.t, t); gl.uniform2f(u.m, mouse.x, mouse.y);
      gl.uniform3f(u.c, cor.r, cor.g, cor.b); gl.uniform1f(u.f, feixe); gl.uniform1f(u.x, x); gl.uniform1f(u.w, larg);
      gl.uniform2f(u.l, foco.x, foco.y); gl.uniform1f(u.k, brilho);
      gl.uniform1f(u.a, manha); gl.uniform2f(u.s, sol.x, sol.y); gl.uniform1f(u.e, estrelas);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
