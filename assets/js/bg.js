/* 3DGS-style point-field background. Plain 2D canvas, no libraries.
   A scanned-looking scene (floor + object clusters + dust) rendered as soft anisotropic
   splats, slowly orbiting, with mouse parallax and scroll drift, plus a pair of
   interactive drones. The centre column is masked out in CSS so the field only
   shows in the side margins; below 1000px there are no margins and it is switched off.
   Honours prefers-reduced-motion (single static frame) and pauses when the tab is hidden. */
(function () {
  var canvas = document.getElementById('bgCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var coarse = window.matchMedia('(pointer: coarse)').matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var MIN_REM = 62.5;                 // matches the CSS breakpoint, so it tracks the reader's font size
  var N = 760;
  var W = 0, H = 0, pts = [], sprites = [], droneSprite = null, theme = 'light';
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var scroll = window.scrollY || 0;
  var t = 0, last = 0, raf = 0, running = false, enabled = true;

  var PALETTES = {
    light: ['29,33,39', '14,116,144', '180,83,27'],
    dark:  ['231,233,236', '95,211,199', '240,163,107']
  };
  var BASE_ALPHA = { light: 0.62, dark: 0.85 };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function gauss() {
    var u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function kind() { var r = Math.random(); return r < 0.12 ? 2 : (r < 0.55 ? 1 : 0); }

  function build() {
    pts = [];
    var i, c;
    for (i = 0; i < N * 0.42; i++) {                       // floor plane
      pts.push({ x: rand(-10, 10), y: -2.4 + gauss() * 0.1, z: rand(-7, 7), s: rand(0.6, 1.3), k: kind(), a: rand(0, Math.PI), e: rand(0.45, 1) });
    }
    var C = [];                                             // object-like clusters
    for (i = 0; i < 6; i++) C.push({ x: rand(-7, 7), y: rand(-1.4, 0.9), z: rand(-5, 5), r: rand(0.6, 1.4) });
    for (i = 0; i < N * 0.43; i++) {
      c = C[i % C.length];
      pts.push({ x: c.x + gauss() * c.r * 0.6, y: c.y + gauss() * c.r * 0.7, z: c.z + gauss() * c.r * 0.6, s: rand(0.7, 1.6), k: kind(), a: rand(0, Math.PI), e: rand(0.35, 1) });
    }
    for (i = 0; i < N * 0.15; i++) {                       // sparse dust
      pts.push({ x: rand(-11, 11), y: rand(-3, 4), z: rand(-8, 8), s: rand(0.4, 0.9), k: 0, a: rand(0, Math.PI), e: rand(0.6, 1) });
    }
  }

  function makeSprite(rgb) {
    var S = 64, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d'), grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(' + rgb + ',1)');
    grd.addColorStop(0.35, 'rgba(' + rgb + ',0.55)');
    grd.addColorStop(0.7, 'rgba(' + rgb + ',0.12)');
    grd.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return c;
  }
  /* top-down quadrotor: X arms, four rotor rings, body, nose dot (nose points up) */
  function makeDroneSprite(rgb) {
    var S = 64, c = document.createElement('canvas'); c.width = c.height = 2 * S;
    var g = c.getContext('2d'), m = S / 2;
    g.scale(2, 2);
    var grd = g.createRadialGradient(m, m, 0, m, m, m);
    grd.addColorStop(0, 'rgba(' + rgb + ',0.32)'); grd.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(' + rgb + ',1)'; g.fillStyle = 'rgba(' + rgb + ',1)';
    g.lineCap = 'round'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(m - 13, m - 13); g.lineTo(m + 13, m + 13); g.moveTo(m + 13, m - 13); g.lineTo(m - 13, m + 13); g.stroke();
    g.lineWidth = 2.5;
    g.fillStyle = theme === 'dark' ? '#17252d' : '#fffdf9';
    [[m - 16, m - 16], [m + 16, m - 16], [m - 16, m + 16], [m + 16, m + 16]].forEach(function (p) {
      g.beginPath(); g.arc(p[0], p[1], 8, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(p[0], p[1], 1.8, 0, Math.PI * 2); g.stroke();
    });
    g.fillStyle = g.strokeStyle;
    g.beginPath(); g.arc(m, m, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgb(' + PALETTES[theme][2] + ')';
    g.beginPath(); g.arc(m, m - 11, 3.2, 0, Math.PI * 2); g.fill();
    return c;
  }
  function currentTheme() {
    var a = document.documentElement.getAttribute('data-theme');
    return a === 'dark' ? 'dark' : 'light';   // light everywhere unless the reader picks dark
  }
  function applyTheme() {
    theme = currentTheme();
    sprites = PALETTES[theme].map(makeSprite);
    droneSprite = makeDroneSprite(PALETTES[theme][1]);
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    margin = W / 2 - 30 * rem;
    enabled = W >= MIN_REM * rem && H > 200;
    pointer = null;
    drones.forEach(function (dr) {
      dr.pos = dr.target = null;
      dr.vx = dr.vy = 0;
      dr.trail.length = 0;
    });
    canvas.width = enabled ? Math.round(W * DPR) : 0;
    canvas.height = enabled ? Math.round(H * DPR) : 0;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!enabled) { stop(); ctx.clearRect(0, 0, W, H); return; }
    if (!running) { if (reduceMQ.matches) draw(0); else start(); }
  }

  function project(x, y, z, cam) {
    var rx = x * cam.cy - z * cam.sy, rz = x * cam.sy + z * cam.cy;
    var yy = y + cam.lift;
    var ry = yy * cam.cp - rz * cam.sp; rz = yy * cam.sp + rz * cam.cp;
    var d = cam.dist - rz;
    if (d < 1) return null;
    var s = cam.focal / d;
    return { x: W / 2 + rx * s, y: H / 2 - ry * s, s: s, d: d };
  }
  // Place one quadrotor in each margin. The projected points retain their own depth.
  var drones = [-1, 1].map(function (side) {
    return { side: side, trail: [], angle: 0, target: null };
  });
  var pointer = null, margin = 0;
  var TAU = Math.PI * 2;

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function orbit(dr, time) {
    var phase = time * 0.31 + (dr.side < 0 ? -2.15 : 0.55);
    var u = 0.5 + 0.32 * Math.sin(phase * 2) + 0.06 * Math.cos(phase);
    var x = 12 + u * (margin - 24);
    return {
      x: dr.side < 0 ? x : W - x,
      y: H * (0.51 + dr.side * 0.055 + 0.27 * Math.cos(phase))
    };
  }

  function ring(x, y, radius, alpha) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.stroke();
  }

  function beacon(goal, locked) {
    var pulse = (t * 1.1) % 1;
    ctx.strokeStyle = 'rgb(' + PALETTES[theme][2] + ')';
    ctx.lineWidth = 1.5;
    ring(goal.x, goal.y, 5, 0.95);
    ring(goal.x, goal.y, 9 + 18 * pulse, 0.7 * (1 - pulse));
    if (locked) {
      ring(goal.x, goal.y, 16, 0.5);
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      for (var i = 0; i < 4; i++) {
        var dx = Math.cos(i * TAU / 4), dy = Math.sin(i * TAU / 4);
        ctx.moveTo(goal.x + dx * 12, goal.y + dy * 12);
        ctx.lineTo(goal.x + dx * 21, goal.y + dy * 21);
      }
      ctx.stroke();
    }
  }

  function fly(dr, dt) {
    var accent = PALETTES[theme][1];
    var night = theme === 'dark';
    var home = orbit(dr, t);
    if (!dr.pos) dr.pos = home;
    var p = dr.pos;
    if (dr.target && dr.target.until && t > dr.target.until) dr.target = null;
    var goal = dr.target || (pointer && pointer.side === dr.side ? pointer : null);
    var dest = goal || home;
    var dx = dest.x - p.x, dy = dest.y - p.y;
    var distance = Math.hypot(dx, dy);
    // Smooth heading and bounded acceleration when a visitor changes direction.
    var gain = Math.min(dr.target ? 4.2 : goal ? 2.4 : 5, (goal ? 500 : 220) / Math.max(distance, 1));
    var response = 1 - Math.exp(-dt * 12);
    dr.vx += (dx * gain - dr.vx) * response;
    dr.vy += (dy * gain - dr.vy) * response;
    if (Math.hypot(dr.vx, dr.vy) > 6) {
      var turn = Math.atan2(dr.vy, dr.vx) + Math.PI / 2 - dr.angle;
      dr.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 8));
    }
    p.x += dr.vx * dt;
    p.y += dr.vy * dt;
    if (dr.target && !dr.target.until && distance < 4) dr.target.until = t + 1.25;

    ctx.save();
    ctx.strokeStyle = 'rgb(' + accent + ')';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.35;
    ctx.setLineDash([2, 7]);
    ctx.globalAlpha = goal ? 0.66 : 0.32;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    if (goal) {
      ctx.lineTo(goal.x, goal.y);
    } else {
      for (var i = 1; i <= 40; i++) {
        var ahead = orbit(dr, t + i * 0.14);
        ctx.lineTo(ahead.x, ahead.y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (goal) beacon(goal, !!dr.target);
    else if (ahead) ring(ahead.x, ahead.y, 3.8, 0.56);

    // Sample by elapsed time so slow screens and high-refresh displays agree.
    var trail = dr.trail;
    if (!trail.length || t - trail[trail.length - 1].time >= 0.03) {
      trail.push({ x: p.x, y: p.y, time: t });
    }
    while (trail.length && t - trail[0].time > 2.1) trail.shift();
    ctx.strokeStyle = 'rgb(' + accent + ')';
    if (night) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 6; }
    for (var j = 1; j < trail.length; j++) {
      var a = trail[j - 1], b = trail[j], weight = 1 - (t - a.time) / 2.1;
      ctx.lineWidth = 0.6 + 1.7 * weight;
      ctx.globalAlpha = weight * (night ? 0.85 : 0.62);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.translate(p.x, p.y);
    ctx.rotate(dr.angle);
    var size = clamp(margin * 0.26, 31, 46);
    ctx.globalAlpha = night ? 0.95 : 0.88;
    ctx.drawImage(droneSprite, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function waypoint(e) {
    if (!running || margin < 58 || e.clientY < 70 || e.clientY > H - 20 ||
        e.target.closest('a, button, header, footer, main')) return null;
    var side = e.clientX < margin ? -1 : e.clientX > W - margin ? 1 : 0;
    if (!side) return null;
    var x = clamp(e.clientX, 22, W - 22);
    return { x: x, y: e.clientY, side: side };
  }

  function draw(dt) {
    t += dt;
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    var yaw = t * 0.04 + mouse.x * 0.28 + scroll * 0.0003;
    var pitch = -0.14 + mouse.y * 0.14;
    var cam = { cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch),
                dist: 11, focal: Math.max(420, Math.max(W, H) * 0.55), lift: Math.sin(scroll * 0.001) * 0.8 };
    var base = BASE_ALPHA[theme];

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = theme === 'dark' ? 'lighter' : 'source-over';

    var out = [], i, p, q;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      q = project(p.x, p.y, p.z, cam);
      if (!q || Math.abs(q.x - W / 2) < W / 2 - margin - 40 || q.x < -40 || q.x > W + 40 || q.y < -40 || q.y > H + 40) continue;
      q.p = p;
      q.r = p.s * q.s * 0.06;
      var near = Math.min(1, (q.d - 1) / 3), far = Math.max(0.12, 1 - (q.d - 7) / 14);
      q.a = base * near * far;
      out.push(q);
    }
    out.sort(function (a, b) { return b.d - a.d; });
    for (i = 0; i < out.length; i++) {
      q = out[i]; p = q.p;
      ctx.globalAlpha = q.a;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(p.a);
      ctx.scale(1, p.e);
      ctx.drawImage(sprites[p.k], -q.r, -q.r, q.r * 2, q.r * 2);
      ctx.restore();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (margin >= 58) drones.forEach(function (dr) { fly(dr, dt); });
  }

  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    if (last && now - last < 1000 / 48) { raf = requestAnimationFrame(frame); return; }
    last = now;
    draw(dt);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running || !enabled || reduceMQ.matches || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', function () { scroll = window.scrollY || 0; }, { passive: true });
  if (!coarse) {
    window.addEventListener('pointermove', function (e) {
      if (!running) return;
      pointer = waypoint(e);
      mouse.tx = e.clientX / W - 0.5; mouse.ty = e.clientY / H - 0.5;
    }, { passive: true });
  }
  window.addEventListener('click', function (e) {
    var goal = waypoint(e);
    if (!goal || e.detail === 0 || e.defaultPrevented) return;
    drones[goal.side < 0 ? 0 : 1].target = goal;
    pointer = null;
  });
  document.documentElement.addEventListener('pointerleave', function () {
    pointer = null;
    mouse.tx = mouse.ty = 0;
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  var mo = new MutationObserver(function () { applyTheme(); if (!running && enabled) draw(0); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  reduceMQ.addEventListener('change', function () { if (reduceMQ.matches) { stop(); resize(); } else start(); });

  build();
  applyTheme();
  resize();
})();
