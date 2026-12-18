/* Orthographic visitor globe. The original MapMyVisitors widget supplies all visits. */
(function () {
  'use strict';
  const root = document.getElementById('visitors');
  const globe = root.querySelector('#globe');
  const canvas = globe.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.IntersectionObserver) return;

  const map = root.querySelector('#visitorMap');
  const bar = root.querySelector('.visitors__bar');
  const views = bar.querySelector('.visitors__switch');
  const spin = bar.querySelector('.visitors__spin');
  const caption = globe.querySelector('.visitors__caption');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const rad = Math.PI / 180;
  const radius = 139;
  let longitude = 98, latitude = 25;
  let visible = false, rotating = !motion.matches, hovering = false, drag = null;
  let frame = 0, last = 0, selected = null, visits = [], summary = 'Drag to rotate';

  // Natural Earth 1:110m land, sampled at 1.7 degrees of latitude.
  // Each row gives latitude, number of columns and half-open ranges of land.
  const land = [
    [-88.4,6,0,6],
    [-86.7,12,0,12],
    [-85.0,18,0,1,2,18],
    [-83.3,25,2,24],
    [-81.6,31,2,10,12,29],
    [-79.9,37,3,11,13,14,15,35],
    [-78.2,43,3,12,17,41],
    [-76.5,49,5,15,21,47],
    [-74.8,56,7,11,12,18,25,54],
    [-73.1,62,13,14,19,21,28,60],
    [-71.4,68,20,22,33,47,48,66],
    [-69.7,73,23,24,43,51,52,69],
    [-68.0,79,49,55,57,72],
    [-66.3,85,27,28,55,56,66,67,69,70,74,75],
    [-54.4,123,37,39],
    [-52.7,128,38,40],
    [-51.0,133,39,41],
    [-49.3,138,40,43,95,96],
    [-47.6,143,42,45],
    [-45.9,147,43,46,142,143],
    [-44.2,152,45,48,147,148],
    [-42.5,156,46,50,141,142,152,153],
    [-40.8,160,47,52,144,145],
    [-39.1,164,49,54,161,163],
    [-37.4,168,50,57,149,154],
    [-35.7,172,51,59,152,158],
    [-34.0,176,53,62,97,99,144,147,154,162],
    [-32.3,179,54,64,99,104,147,152,156,165],
    [-30.6,182,55,65,100,106,149,168],
    [-28.9,185,56,67,101,109,151,171],
    [-27.2,188,57,69,102,111,154,174],
    [-25.5,191,58,70,103,113,119,120,156,177],
    [-23.8,194,59,73,105,116,121,123,158,179],
    [-22.1,196,60,76,106,117,122,124,160,179,188,189],
    [-20.4,198,60,77,106,118,123,126,164,181,189,190],
    [-18.7,201,61,78,107,121,125,128,168,182],
    [-17.0,203,61,79,108,123,126,129,171,180,181,184],
    [-15.3,204,59,80,109,125,129,131,173,179,182,184,196,197],
    [-13.6,206,59,81,110,126,131,132,177,181,184,185],
    [-11.9,207,59,82,111,127,180,181,185,186],
    [-10.2,208,59,83,112,127,173,174,175,176,190,191],
    [-8.5,209,59,84,112,127,172,176,177,178,186,188,189,191],
    [-6.8,210,58,85,112,128,166,169,186,191],
    [-5.1,211,58,84,112,128,166,168,177,178,186,191,193,195],
    [-3.4,211,58,83,112,129,165,168,172,174,175,177,179,180,181,182,183,189],
    [-1.7,212,58,80,111,130,165,168,171,175,176,178,184,185],
    [0.0,212,59,76,111,131,165,167,170,175],
    [1.7,212,60,77,112,133,164,166,170,176],
    [3.4,211,60,76,111,133,162,164,165,166,172,174],
    [5.1,211,60,75,100,105,109,134,161,163,164,166,173,175],
    [6.8,210,60,71,98,134,152,153,163,164,177,178],
    [8.5,209,56,58,59,70,97,134,149,150,151,152,161,163,177,178],
    [10.2,208,54,56,60,66,67,69,96,133,148,150,164,166,175,176],
    [11.9,207,54,55,62,63,94,128,147,149,160,161,163,166,175,176],
    [13.6,206,52,55,93,127,128,130,146,149,159,166,173,174],
    [15.3,204,49,55,92,125,126,131,144,147,157,164,170,171],
    [17.0,203,45,52,92,123,125,132,143,148,155,162,169,171],
    [18.7,201,43,47,49,52,60,62,91,121,124,132,141,148,153,160,161,162],
    [20.4,198,41,46,49,51,57,58,90,119,121,131,139,147,150,158,159,160],
    [22.1,196,40,45,54,56,89,118,119,130,136,147,148,160],
    [23.8,194,37,38,39,44,88,116,118,128,134,160,162,163],
    [25.5,191,36,37,38,44,52,53,88,114,115,123,127,159],
    [27.2,188,34,35,36,43,51,52,87,112,113,120,122,157],
    [28.9,185,35,43,50,51,87,117,119,155],
    [30.6,182,32,33,34,50,86,100,101,152],
    [32.3,179,31,49,85,97,100,101,107,150,154,155],
    [34.0,176,30,50,85,93,105,147,152,155],
    [35.7,172,28,50,83,84,85,91,103,143,146,148,151,153],
    [37.4,168,27,48,80,83,90,91,94,95,97,107,109,141,143,144,149,150],
    [39.1,164,26,48,78,82,89,90,91,93,94,104,106,136,137,138,139,140,146,147],
    [40.8,160,25,48,76,80,86,88,89,91,93,102,104,138,142,143],
    [42.5,156,24,47,74,79,83,84,86,90,96,99,101,135],
    [44.2,152,24,47,48,49,75,81,82,88,92,96,97,133,136,137],
    [45.9,147,23,49,73,86,87,88,89,93,95,130],
    [47.6,143,22,46,48,51,70,127],
    [49.3,138,22,43,47,48,68,124],
    [51.0,133,19,46,65,118,119,120],
    [52.7,128,18,35,36,44,61,65,66,115],
    [54.4,123,17,33,34,42,58,61,64,65,67,108,115,116],
    [56.1,118,6,7,16,30,34,39,57,58,62,64,66,104,110,112],
    [57.8,113,7,9,14,27,32,37,60,62,64,100,106,107],
    [59.5,107,5,9,12,25,30,33,34,35,55,59,62,99,101,102],
    [61.2,102,4,24,29,31,37,39,52,56,57,95,96,100],
    [62.9,96,4,24,29,31,35,37,50,53,54,96],
    [64.6,91,1,2,5,23,24,25,26,29,32,35,40,42,48,51,52,54,56,91],
    [66.3,85,0,2,3,23,25,28,30,34,46,59,60,85],
    [68.0,79,0,1,3,14,16,17,19,20,21,22,23,25,28,32,43,48,49,50,51,79],
    [69.7,73,3,8,10,11,13,18,19,20,21,23,25,32,40,43,50,69,71,72],
    [71.4,68,12,14,15,16,17,20,24,30,44,45,47,58,59,63],
    [73.1,62,10,11,12,13,14,15,16,18,21,27,40,41,45,53],
    [74.8,56,10,11,14,16,19,25,41,45],
    [76.5,49,9,10,11,14,15,22,33,34,38,40],
    [78.2,43,9,10,11,12,13,19,23,24,33,34],
    [79.9,37,9,11,12,17,20,21,28,29],
    [81.6,31,8,14]
  ];
  function point(lat, lon) {
    const r = radius * Math.cos(lat * rad);
    return { x: r * Math.sin(lon * rad), y: radius * Math.sin(lat * rad), z: r * Math.cos(lon * rad) };
  }
  const dots = [];
  for (const row of land) {
    for (let i = 2; i < row.length; i += 2) {
      for (let x = row[i]; x < row[i + 1]; x++) {
        dots.push(point(row[0], (x + .5) * 360 / row[1] - 180));
      }
    }
  }
  const grid = [];
  for (let lon = 0; lon < 360; lon += 30) {
    const line = [];
    for (let lat = -90; lat <= 90; lat += 3) line.push(point(lat, lon));
    grid.push(line);
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const line = [];
    for (let lon = 0; lon <= 360; lon += 3) line.push(point(lat, lon));
    grid.push(line);
  }

  ctx.setTransform(2, 0, 0, 2, 300, 300);
  const sea = ctx.createRadialGradient(-55, -65, 5, 0, 0, radius);
  sea.addColorStop(0, '#236577');
  sea.addColorStop(.76, '#10394c');
  sea.addColorStop(.96, '#0b2c40');
  sea.addColorStop(1, '#235165');
  function circle(x, y, r) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  function draw() {
    const u = Math.sin(longitude * rad), v = Math.cos(longitude * rad);
    const s = Math.sin(latitude * rad), c = Math.cos(latitude * rad);
    let x, y, depth;
    function project(p) {
      const z = p.z * v + p.x * u;
      x = p.x * v - p.z * u;
      y = z * s - p.y * c;
      depth = (z * c + p.y * s) / radius;
      return depth > 0;
    }
    ctx.clearRect(-150, -150, 300, 300);
    ctx.beginPath();
    circle(0, 0, radius);
    ctx.fillStyle = sea;
    ctx.fill();
    ctx.beginPath();
    for (const line of grid) {
      let pen = false;
      for (const p of line) {
        if (!project(p)) { pen = false; continue; }
        if (pen) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        pen = true;
      }
    }
    ctx.strokeStyle = 'rgba(172,232,233,.17)';
    ctx.lineWidth = .65;
    ctx.stroke();
    ctx.beginPath();
    for (const dot of dots) {
      if (project(dot)) circle(x, y, .45 + .86 * Math.sqrt(depth));
    }
    ctx.fillStyle = '#7acbc5';
    ctx.fill();
    for (const p of visits) {
      p.visible = project(p);
      if (!p.visible) continue;
      p.left = x;
      p.top = y;
      ctx.beginPath();
      circle(x, y, p === selected ? 11 : 7);
      ctx.fillStyle = 'rgba(255,167,83,.34)';
      ctx.fill();
      ctx.beginPath();
      circle(x, y, p === selected ? 5 : 3.4);
      ctx.fillStyle = '#ff8a38';
      ctx.fill();
      ctx.strokeStyle = '#fff9e9';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  function animate(now) {
    frame = 0;
    if (!visible || globe.hasAttribute('aria-hidden') || !rotating || hovering || drag) return;
    const elapsed = now - last;
    if (elapsed >= 40) {
      longitude = (longitude + Math.min(elapsed, 80) * .004) % 360;
      last = now;
      draw();
    }
    schedule();
  }
  function schedule() {
    if (!frame && visible) frame = requestAnimationFrame(animate);
  }
  function setRotation(on) {
    rotating = on;
    spin.classList.toggle('paused', !on);
    spin.title = on ? 'Pause rotation' : 'Resume rotation';
    spin.setAttribute('aria-label', spin.title);
    schedule();
  }
  function select(p) {
    selected = p;
    caption.textContent = p ? p.name : summary;
    draw();
  }
  function turn(dx, dy) {
    longitude = (longitude + dx) % 360;
    latitude = Math.min(85, Math.max(-85, latitude + dy));
    select(null);
  }
  function nearest(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * 300 / rect.width - 150;
    const y = (e.clientY - rect.top) * 300 / rect.height - 150;
    let hit = null, best = e.pointerType === 'mouse' ? 9 : 16;
    for (const p of visits) {
      if (!p.visible) continue;
      const distance = Math.hypot(x - p.left, y - p.top);
      if (distance < best) { best = distance; hit = p; }
    }
    return hit;
  }
  canvas.addEventListener('pointerenter', e => { hovering = e.pointerType === 'mouse'; });
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (!drag) {
      const hit = nearest(e);
      if (hit !== selected) select(hit);
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag = { x: e.clientX, y: e.clientY, moved: true };
    turn(-dx * .5, dy * .5);
  });
  function endDrag(e) {
    if (!drag || !e.isPrimary) return;
    if (!drag.moved && e.type === 'pointerup') {
      const hit = nearest(e);
      if (hit) setRotation(false);
      select(hit);
    }
    drag = null;
    schedule();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('pointerleave', e => {
    hovering = false;
    if (e.pointerType === 'mouse') select(null);
    schedule();
  });
  canvas.addEventListener('keydown', e => {
    const delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (!delta) return;
    e.preventDefault();
    setRotation(false);
    turn(...delta);
  });
  spin.addEventListener('click', () => { select(null); setRotation(!rotating); });
  motion.addEventListener('change', () => setRotation(!motion.matches));

  function showMap(useMap) {
    // Both views keep their dimensions so the page doesn't jump during a switch.
    [globe, map].forEach((panel, i) => {
      const active = i === Number(useMap);
      panel.inert = !active;
      if (active) panel.removeAttribute('aria-hidden');
      else panel.setAttribute('aria-hidden', 'true');
      views.children[i].setAttribute('aria-pressed', String(active));
    });
    spin.style.visibility = useMap ? 'hidden' : '';
    hovering = false;
    schedule();
  }
  views.children[0].addEventListener('click', () => showMap(false));
  views.children[1].addEventListener('click', () => showMap(true));

  // Use the widget's existing location markers, without another tracking request.
  function readMap() {
    const layer = map.querySelector('.mapmyvisitors-map');
    if (!layer || !layer.querySelector('svg')) return;
    views.hidden = false;
    const jq = window.vmap_jq;
    const data = jq?.fn?.vectorMap && jq(layer).vectorMap('get', 'mapObject');
    if (!data || !data.markers) { showMap(true); return; }
    const markers = [];
    for (const marker of Object.values(data.markers)) {
      const config = marker.config;
      if (!Array.isArray(config?.latLng)) continue;
      const [lat, lon] = config.latLng.map(Number);
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) continue;
      const name = String(config.name || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      markers.push({ ...point(lat, lon), name });
    }
    if (!markers.length) { showMap(true); return; }
    visits = markers;
    summary = ['visitors', 'date'].map(key =>
      map.querySelector('.mapmyvisitors-' + key)?.textContent.trim()
    ).filter(Boolean).join(' · ');
    select(null);
  }
  const watch = new MutationObserver(readMap);
  watch.observe(map, { childList: true, subtree: true });
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) { draw(); schedule(); }
  }).observe(globe);
  bar.hidden = globe.hidden = false;
  setRotation(rotating);
  showMap(false);
  caption.textContent = summary;
  readMap();
})();
