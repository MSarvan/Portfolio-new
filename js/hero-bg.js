/*
 * Hero background: flowing, combed rust-colored strands (WebGL2 fragment shader, no dependencies).
 *
 * How it works
 *   - A smooth "dune" height field is built from low-frequency noise.
 *   - Fine parallel strands are drawn as lines of a coordinate that always increases
 *     across the screen and is gently bent by that height field, so every strand flows
 *     along the dunes without ever closing into rings.
 *   - The slope of the height field is lit from one side: sunlit slopes glow orange,
 *     the far sides fall into deep shadow.
 *   - Each strand gets its own brightness and breaks up along its length, which
 *     gives the fibrous, combed texture.
 *   - The field drifts slowly, and the pointer gently pushes the strands aside.
 *
 * Fallbacks: browsers without WebGL2 keep a static CSS gradient (class "no-gl"),
 * and visitors who prefer reduced motion get one still frame.
 * The loop pauses when the hero is off screen or the tab is hidden.
 */
(function () {
  'use strict';

  var canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  var host = canvas.parentElement;
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { host.classList.add('no-gl'); return; }

  var VERT = '#version 300 es\n' +
    'in vec2 aPos;\n' +
    'void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }\n';

  var FRAG = '#version 300 es\n' +
    'precision highp float;\n' +
    'uniform vec2 uRes;\n' +
    'uniform float uTime;\n' +
    'uniform vec2 uMouse;\n' +
    'uniform float uMouseOn;\n' +
    'out vec4 outColor;\n' +
    '\n' +
    'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n' +
    'float noise(vec2 p){\n' +
    '  vec2 i = floor(p), f = fract(p);\n' +
    '  f = f * f * (3.0 - 2.0 * f);\n' +
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),\n' +
    '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);\n' +
    '}\n' +
    '// three smooth octaves, roughly 0..1\n' +
    'float fbm3(vec2 p){\n' +
    '  float a = 0.5, s = 0.0;\n' +
    '  for (int i = 0; i < 3; i++){ s += a * noise(p); p = p * 2.02 + vec2(11.3, 7.7); a *= 0.5; }\n' +
    '  return s / 0.875;\n' +
    '}\n' +
    '\n' +
    '// the dune height field\n' +
    'float height(vec2 p, float t){\n' +
    '  vec2 q = vec2(fbm3(p * 0.5 + vec2(0.0, t)), fbm3(p * 0.5 + vec2(5.2, 1.3 - t)));\n' +
    '  return fbm3(p * 0.55 + 1.5 * q + vec2(t * 0.6, 0.0));\n' +
    '}\n' +
    '\n' +
    '// one layer of fine parallel strands: s is the across-strand coordinate\n' +
    'float strands(float s, float k, float seed, float along, float t, float halfWidth){\n' +
    '  float v = s * k;\n' +
    '  float id = floor(v);\n' +
    '  float aa = fwidth(v) + 0.0001;\n' +
    '  float d = abs(fract(v) - 0.5) * 2.0;\n' +
    '  float cov = 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, d);\n' +
    '  cov = mix(cov, halfWidth, clamp((aa - 0.45) * 2.0, 0.0, 1.0));\n' +
    '  float bright = 0.35 + 0.65 * hash(vec2(id, seed));\n' +
    '  float fade = smoothstep(0.15, 0.7, noise(vec2(id * 0.41 + seed, along * 1.8 + t * 2.0)));\n' +
    '  return cov * bright * (0.4 + 0.6 * fade);\n' +
    '}\n' +
    '\n' +
    'void main(){\n' +
    '  vec2 uv = gl_FragCoord.xy / uRes;\n' +
    '  float asp = uRes.x / uRes.y;\n' +
    '  vec2 p = vec2((uv.x - 0.5) * asp, uv.y - 0.5) * 2.0;\n' +
    '  float t = uTime * 0.045;\n' +
    '\n' +
    '  // pointer gently pushes the strands away\n' +
    '  vec2 m = vec2((uMouse.x - 0.5) * asp, uMouse.y - 0.5) * 2.0;\n' +
    '  vec2 dm = p - m;\n' +
    '  p += dm * uMouseOn * exp(-dot(dm, dm) * 3.5) * 0.3;\n' +
    '\n' +
    '  // height and its slope\n' +
    '  float h = height(p, t);\n' +
    '  float e = 0.03;\n' +
    '  vec2 g = vec2(height(p + vec2(e, 0.0), t) - h, height(p + vec2(0.0, e), t) - h) / e;\n' +
    '\n' +
    '  // strands follow the dunes: ramp across the screen plus the height\n' +
    '  float s = p.x * 0.34 + p.y * 1.0 + 0.82 * h;\n' +
    '  float along = p.x * 1.0 - p.y * 0.34 + 0.9 * h;\n' +
    '\n' +
    '  float coarse = strands(s, 120.0, 3.1, along, t, 0.50);\n' +
    '  float fine   = strands(s + 0.011, 260.0, 7.7, along * 1.2, t, 0.52);\n' +
    '  float lines = coarse * 0.85 + fine * 0.5;\n' +
    '\n' +
    '  // light from the upper left: sunlit slopes glow, far sides fall into shadow\n' +
    '  vec2 L = normalize(vec2(-0.55, 0.85));\n' +
    '  float lit = 0.5 + 0.5 * clamp(dot(g, L) * 2.4, -1.0, 1.0);\n' +
    '  float crest = smoothstep(0.22, 0.66, h);\n' +
    '  float light = pow(mix(0.14, 1.0, lit) * (0.35 + 0.65 * crest), 0.95);\n' +
    '\n' +
    '  vec3 base = vec3(0.045, 0.014, 0.010);\n' +
    '  vec3 deep = vec3(0.30, 0.075, 0.030);\n' +
    '  vec3 rust = vec3(0.80, 0.30, 0.09);\n' +
    '  vec3 hot  = vec3(1.00, 0.58, 0.30);\n' +
    '  vec3 sc = mix(deep, rust, smoothstep(0.10, 0.60, light));\n' +
    '  sc = mix(sc, hot, smoothstep(0.62, 1.0, light) * 0.85);\n' +
    '\n' +
    '  vec3 col = base * (0.8 + light);\n' +
    '  col += sc * lines * light * 3.0;\n' +
    '  col += deep * 0.22 * light;\n' +
    '\n' +
    '  // film grain\n' +
    '  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.026;\n' +
    '  outColor = vec4(max(col, 0.0), 1.0);\n' +
    '}\n';

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('hero-bg shader error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { host.classList.add('no-gl'); return; }

  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { host.classList.add('no-gl'); return; }
  gl.useProgram(prog);

  // one oversized triangle covers the whole canvas
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, 'uRes');
  var uTime = gl.getUniformLocation(prog, 'uTime');
  var uMouse = gl.getUniformLocation(prog, 'uMouse');
  var uMouseOn = gl.getUniformLocation(prog, 'uMouseOn');

  var STILL_TIME = 38;           // seconds, used for the single frame in reduced-motion mode
  var SPEED = 1;                 // raise to make the flow faster
  var w = 0, h = 0;
  var target = { x: 0.5, y: 0.5, on: 0 };
  var cur = { x: 0.5, y: 0.5, on: 0 };
  var running = false, visible = true, rafId = 0;
  var startMs = performance.now();
  var frozenAt = 0;

  function resize() {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, Math.round(rect.width * dpr));
    h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    if (!running) render(motionQuery.matches ? STILL_TIME : frozenAt);
  }

  function render(seconds) {
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uTime, seconds);
    gl.uniform2f(uMouse, cur.x, cur.y);
    gl.uniform1f(uMouseOn, cur.on);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    rafId = 0;
    if (!running) return;
    // ease the pointer position so the strands bend smoothly
    cur.x += (target.x - cur.x) * 0.08;
    cur.y += (target.y - cur.y) * 0.08;
    cur.on += (target.on - cur.on) * 0.06;
    frozenAt = ((now - startMs) / 1000) * SPEED + 12;
    render(frozenAt);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running || motionQuery.matches || !visible || document.hidden) return;
    running = true;
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  host.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect();
    target.x = (e.clientX - r.left) / r.width;
    target.y = 1 - (e.clientY - r.top) / r.height;
    target.on = 1;
  });
  host.addEventListener('pointerleave', function () { target.on = 0; });

  if ('ResizeObserver' in window) {
    var pending = 0;
    new ResizeObserver(function () {
      clearTimeout(pending);
      pending = setTimeout(resize, 80);
    }).observe(host);
  } else {
    window.addEventListener('resize', resize);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    }).observe(host);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else start();
  });

  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function () { stop(); resize(); start(); });
  }

  // if the GPU resets, fall back to the CSS gradient instead of a blank panel
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    stop();
    host.classList.add('no-gl');
  });

  resize();
  start();
})();
