/**
 * Pontilhado — fundo em shader (WebGL2, sem bibliotecas). Porte em JS puro do
 * runner pedido para Next.js: mesmo vertex, mesmo fragment, mesmos uniforms.
 *
 * Marcação:
 *   <section data-pontilhado data-colors="#8b5cf6,#ede9fe,#5b21b6,#050507">…conteúdo…</section>
 *   data-colors = u_c1 (luz), u_c2 (brilho), u_c3 (sombra), u_c4 (fundo).
 *
 * - Canvas = tamanho do elemento × min(devicePixelRatio, 2); nunca em resolução menor (o pontilhado borraria).
 * - Teto de 30 fps; para fora da tela (IntersectionObserver, rootMargin 100px); ResizeObserver.
 * - prefers-reduced-motion: um quadro com u_time = 18; redesenha só no resize e no pointermove.
 * - Sem WebGL2: fica o fundo do CSS e o elemento recebe a classe no-gl.
 * - createPontilhado(el, opts) retorna dispose().
 */
(function (global) {
  "use strict";

  var VERT = "#version 300 es\n" +
    "void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }";

  var FRAG = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_hover;
uniform float u_dpr;
uniform vec2 u_center;
out vec4 o;

// paleta de luz: quente, clara, fria, funda (trocada pelo painel)
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;
#define CORAL u_c1
#define GELO u_c2
#define ANIL u_c3
#define ABISMO u_c4
#define CORAL2 mix(u_c1, u_c4, 0.16)

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
// grão fixo na tela, um valor por pixel (hash inteiro: o de cima repete padrões em coordenadas grandes)
float grain(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 4096);
  uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u);
  h = (h ^ (h >> 16u)) * 0x45d9f3bu;
  h ^= h >> 16u;
  return float(h) / 4294967295.0;
}

// Pontilhado: uma bola de luz macia, com sombra no chão, impressa inteira em pontilhado ordenado (Bayer 8×8) com
// quatro tons e células grandes, como tela de 1 bit ou impressão barata. O ponteiro é uma lupa: perto dele as
// células encolhem em degraus (8, 4, 2 px) e no miolo some o pontilhado e aparece o degradê liso por baixo.
// A troca de tamanho é decidida por célula grande, então a borda da lupa é uma escada de pixels, não um blur.

// limiar de Bayer 8×8: entrelaça os bits de (x xor y) e y, ao contrário
float bayer8(vec2 c) {
  ivec2 i = ivec2(mod(c, 8.0));
  int a = i.x ^ i.y, b = i.y;
  int v = ((a & 1) << 5) | ((b & 1) << 4) | ((a & 2) << 2) | ((b & 2) << 1) | ((a & 4) >> 1) | ((b & 4) >> 2);
  return (float(v) + 0.5) / 64.0;
}

// onde está a bola: à direita no desktop (o texto mora à esquerda) e embaixo no celular em pé
vec3 orb(float asp, float t) {
  bool tall = asp < 1.0;
  vec2 c = tall ? vec2(0.0, -0.06) : vec2(0.36 * asp - 0.18, 0.08);
  c += vec2(0.035 * sin(t * 2.3), 0.03 * sin(t * 3.1 + 1.0));
  return vec3(c, tall ? 0.4 * asp : 0.25);
}

// a cena em luz contínua (0 = fundo, 1 = o brilho mais forte)
float scene(vec2 p, float asp, float t) {
  vec3 ob = orb(asp, t);
  vec2 c = ob.xy;
  float R0 = ob.z;

  // a forma: um círculo que respira e se deforma devagar, sem nunca virar estrela
  vec2 d = p - c;
  float th = atan(d.y, d.x);
  float R = R0 * (1.0 + 0.045 * sin(2.0 * th + t * 4.0) + 0.03 * sin(3.0 * th - t * 3.0 + 1.3)
                + 0.015 * sin(5.0 * th + t * 5.0));
  vec2 q = d / R;
  float r2 = dot(q, q);

  // chão: um plano que acende embaixo da bola e some no horizonte e nas laterais, com a sombra dela logo abaixo,
  // puxada para o lado oposto à luz
  float floorY = c.y - R0 * 0.85;
  float below = floorY - p.y;
  vec2 L2 = vec2(-0.55, 0.75);
  vec2 sc = vec2(c.x + 0.25 * R0, c.y - R0 * 1.32);
  vec2 sd = (p - sc) / vec2(R0 * 1.1, R0 * 0.26);
  float shadow = smoothstep(1.0, 0.35, length(sd));
  // o chão é uma mancha em volta da bola, não uma faixa: o horizonte aparece aos poucos e as laterais apagam (a
  // esquerda mais cedo, porque é onde fica o texto)
  float gx = (p.x - c.x) / (R0 * (p.x < c.x ? 1.7 : 1.9));
  float gy = (below - 0.26) / 0.24;
  float ground = smoothstep(-0.02, 0.3, below) * exp(-gx * gx - gy * gy * (gy < 0.0 ? 1.0 : 0.3));
  // a bola acende o chão em volta dela: uma poça de luz mais forte, e a sombra recorta essa poça
  vec2 pd = (p - vec2(c.x - 0.2 * R0, sc.y)) / vec2(R0 * 2.0, R0 * 0.6);
  float pool = exp(-dot(pd, pd));
  float I = max(ground * (0.18 + 0.36 * pool) - 0.03, 0.0) * (1.0 - 0.97 * shadow);  // sem pontinho solto no fim

  // halo largo em volta da bola, mais forte do lado da luz
  float rr = sqrt(r2);
  float halo = exp(-max(rr - 1.0, 0.0) * 6.0) * (0.55 + 0.45 * dot(normalize(d + 1e-5), normalize(L2)));
  I += max(0.26 * halo - 0.025, 0.0);

  // o corpo: uma esfera falsa (normal a partir do raio deformado), luz de cima à esquerda girando um pouco
  if (r2 < 1.0) {
    vec3 n = vec3(q, sqrt(1.0 - r2));
    vec3 L = normalize(vec3(-0.55 + 0.25 * sin(t * 2.0), 0.7, 0.75));
    float dif = max(dot(n, L), 0.0);
    float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 14.0);
    float rim = pow(1.0 - n.z, 3.0) * smoothstep(-0.3, 0.6, dot(n.xy, -L.xy)) * 0.35;  // luz rebatida do chão
    float body = 0.12 + 0.62 * dif + 0.22 * spec + rim;
    I = mix(I, body, smoothstep(1.0, 0.97, rr));
  }
  return clamp(I, 0.0, 1.0);
}

// os quatro tons, do fundo ao brilho
vec3 tone(float k) {
  return k < 0.5 ? ABISMO : k < 1.5 ? ANIL : k < 2.5 ? CORAL : GELO;
}
vec3 ramp(float I) {
  float x = I * 3.0;
  return mix(tone(floor(x)), tone(min(floor(x) + 1.0, 3.0)), fract(x));
}

void main() {
  float asp = u_res.x / u_res.y;
  float t = u_time * 0.05;
  vec2 m = (u_mouse - 0.5) * vec2(asp, 1.0);
  float S = max(floor(8.0 * u_dpr + 0.5), 1.0);       // a célula grande: 8 px de CSS

  // a zona da lupa é medida no centro da célula grande, por isso a borda anda em degraus de célula
  vec2 big = floor(gl_FragCoord.xy / S);
  vec2 pb = ((big + 0.5) * S - 0.5 * u_res) / u_res.y;
  // sem ponteiro a lupa passeia sozinha, devagar, num laço que cruza a bola e a poça de luz do chão; com o
  // ponteiro ela vai até ele com a mesma suavização do hover
  vec3 ob = orb(asp, t);
  float a = u_time * 0.11;
  vec2 roam = ob.xy + ob.z * vec2(0.75 * sin(a + 1.13), -0.45 + 0.75 * sin(a * 1.7 + 4.26));
  vec2 lc = mix(roam, m, smoothstep(0.0, 1.0, u_hover));
  float lr = asp < 1.0 ? 0.24 * asp + 0.08 : 0.3;
  float dz = length(pb - lc) / lr;
  float lvl = dz < 0.42 ? 3.0 : dz < 0.7 ? 2.0 : dz < 1.0 ? 1.0 : 0.0;  // 0: 8 px, 1: 4, 2: 2, 3: liso

  float s = max(floor(S / exp2(lvl) + 0.5), 1.0);
  vec2 cell = floor(gl_FragCoord.xy / s);
  vec2 frag = lvl > 2.5 ? gl_FragCoord.xy : (cell + 0.5) * s;   // no miolo, cada pixel lê a cena
  vec2 p = (frag - 0.5 * u_res) / u_res.y;

  // dentro da lupa a imagem também aumenta um pouco, como através de uma lente
  vec2 dm = p - lc;
  p = lc + dm * (1.0 - 0.18 * exp(-dot(dm, dm) / (lr * lr)));

  float I = scene(p, asp, t);
  vec3 col;
  if (lvl > 2.5) {
    col = ramp(I);
  } else {
    float x = I * 2.999;
    float k = floor(x) + step(bayer8(cell), fract(x));
    col = tone(k);
  }
  o = vec4(col, 1.0);
}`;

  var DEFAULT_COLORS = ["#46e07a", "#e2ffd6", "#1d6b3c", "#06120b"]; // u_c1..u_c4 do prompt original

  function hexToVec3(hex) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("[pontilhado] shader:", gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function createPontilhado(el, opts) {
    opts = opts || {};
    var colors = (opts.colors || DEFAULT_COLORS).map(hexToVec3);

    var canvas = document.createElement("canvas");
    canvas.className = "pontilhado-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.insertBefore(canvas, el.firstChild);

    var gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    function fail() { el.classList.add("no-gl"); canvas.remove(); return function () { el.classList.remove("no-gl"); }; }
    if (!gl) return fail();

    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return fail();
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("[pontilhado] link:", gl.getProgramInfoLog(prog));
      return fail();
    }
    gl.useProgram(prog);
    gl.bindVertexArray(gl.createVertexArray()); // vertex array vazio: o triângulo sai do gl_VertexID

    var U = {};
    ["u_res", "u_time", "u_mouse", "u_hover", "u_dpr", "u_center", "u_c1", "u_c2", "u_c3", "u_c4"].forEach(function (n) {
      U[n] = gl.getUniformLocation(prog, n);
    });
    gl.uniform2f(U.u_center, 0, 0);
    gl.uniform3fv(U.u_c1, colors[0]);
    gl.uniform3fv(U.u_c2, colors[1]);
    gl.uniform3fv(U.u_c3, colors[2]);
    gl.uniform3fv(U.u_c4, colors[3]);

    var reduce = global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var mouse = [0.5, 0.5], target = [0.5, 0.5];
    var hover = 0, hoverTarget = 0;
    var scale = 1;
    var t0 = performance.now();
    var last = 0, rafId = 0, visible = false;

    function resize() {
      var w = el.clientWidth, h = el.clientHeight;
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      var cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      scale = w ? cw / w : dpr; // pixels do canvas por px de CSS
      gl.viewport(0, 0, cw, ch);
    }

    function draw(time) {
      gl.uniform2f(U.u_res, canvas.width, canvas.height);
      gl.uniform1f(U.u_time, time);
      gl.uniform2f(U.u_mouse, mouse[0], mouse[1]);
      gl.uniform1f(U.u_hover, hover);
      gl.uniform1f(U.u_dpr, scale);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      rafId = requestAnimationFrame(frame);
      var dt = now - last;
      if (dt < 31) return; // teto de ~30 fps
      last = now;
      var n = Math.min(dt, 250) / (1000 / 60); // 60/fps
      var kp = 1 - Math.pow(0.94, n), kh = 1 - Math.pow(0.96, n);
      mouse[0] += (target[0] - mouse[0]) * kp;
      mouse[1] += (target[1] - mouse[1]) * kp;
      hover += (hoverTarget - hover) * kh;
      draw((now - t0) / 1000);
    }

    function start() { if (!rafId && !reduce) { last = 0; rafId = requestAnimationFrame(frame); } }
    function stop() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } }
    function still() { draw(18); } // quadro parado do movimento reduzido

    function onMove(e) {
      var r = el.getBoundingClientRect();
      target[0] = (e.clientX - r.left) / r.width;
      target[1] = 1 - (e.clientY - r.top) / r.height; // y para cima
      hoverTarget = 1;
      if (reduce) { mouse[0] = target[0]; mouse[1] = target[1]; hover = 1; still(); }
    }
    function onLeave() {
      hoverTarget = 0;
      if (reduce) { hover = 0; still(); }
    }
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);

    var ro = new ResizeObserver(function () { resize(); if (reduce || !rafId) still(); });
    ro.observe(el);
    var io = new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) start(); else stop();
    }, { rootMargin: "100px" });
    io.observe(el);

    resize();
    if (reduce) still();

    return function dispose() {
      stop();
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      var lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      canvas.remove();
    };
  }

  global.createPontilhado = createPontilhado;

  document.querySelectorAll("[data-pontilhado]").forEach(function (el) {
    var c = el.getAttribute("data-colors");
    el._disposePontilhado = createPontilhado(el, { colors: c ? c.split(",").map(function (s) { return s.trim(); }) : null });
  });
})(window);
