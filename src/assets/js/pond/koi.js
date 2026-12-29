(function () {
  var cv = document.getElementById('koi'), btn = document.getElementById('koi-pause');
  if (!cv || !cv.getContext || window.koiPond) return;
  var api = window.koiPond = {};
  var box = cv.parentNode, cx = cv.getContext('2d'), root = document.documentElement, feed = box.classList.contains('pond');
  var SPELL = cv.dataset.spell, nav = SPELL && box.querySelector('nav'), spelled = false;
  var sh = document.createElement('canvas'), sx = sh.getContext('2d'), SQ = .25;
  var rm = matchMedia('(prefers-reduced-motion: reduce)'), fc = matchMedia('(forced-colors: active)'), pr = matchMedia('print');
  var ART_URL = '/assets/pond/pond-atlas.webp';
  var ART = {
    pads: [[3, 6, 122, 116], [131, 4, 122, 120], [259, 4, 122, 119], [387, 4, 122, 120], [3, 131, 122, 122], [131, 131, 122, 122]],
    blooms: [[132, 261, 120, 117], [260, 260, 119, 120], [260, 134, 120, 116], [388, 132, 119, 120]],
    petals: [[134, 420, 51, 56], [200, 420, 47, 56], [267, 420, 41, 56], [330, 420, 44, 56], [393, 420, 45, 56], [457, 420, 46, 56]],
    stone: [0, 384, 128, 128],
  };
  var aim = null, aok = false, tcache = {}, tgen = -1, stonePat = null;
  function loadArt() {
    if (aim) return;
    aim = new Image();
    aim.decoding = 'async';
    aim.onload = function () { aok = true; tcache = {}; stonePat = null; gen++; if (W) redraw(); };
    aim.src = ART_URL;
  }
  function useArt() { return !!(aok && C.p && !fc.matches && !pr.matches); }
  function tintArt(key, r, col) {
    if (tgen !== gen) { tcache = {}; stonePat = null; tgen = gen; }
    if (tcache[key]) return tcache[key];
    var c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = r[2]; c.height = r[3];
    g.fillStyle = css(col); g.fillRect(0, 0, r[2], r[3]);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(aim, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(aim, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    return tcache[key] = c;
  }
  function stoneTile() {
    if (tgen !== gen) { tcache = {}; stonePat = null; tgen = gen; }
    if (stonePat) return stonePat;
    var r = ART.stone, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = r[2]; c.height = r[3];
    g.drawImage(aim, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    return stonePat = c;
  }
  if (fc.addEventListener) fc.addEventListener('change', function () { tcache = {}; stonePat = null; gen++; });
  if (pr.addEventListener) pr.addEventListener('change', function () { tcache = {}; stonePat = null; gen++; });
  loadArt();
  var N = 10, PROF = [.1, .127, .137, .136, .127, .112, .094, .073, .053, .038], FAT = [.13, .168, .186, .184, .168, .145, .118, .088, .06, .04], PF = PROF, BEND = .32, TAU = 6.2832, PI = 3.1416;
  var W = 0, H = 0, fish = [], pads = [], sky = [], rings = [], food = [], bubbles = [], C = {}, want = !rm.matches, seen = false, raf = 0, last = 0, ema = 1 / 60, slow = 0, PX = 3e6;
  var down = false, lastRing = 0, lastLook = 0, pp = null, lastGold = 0, form = null, clock = 0;
  var gen = 0, DPR = 1, cau = null, hearts = [], drops = [], glints = [], hov = null, slosh = 0, sy = scrollY, PETAL = 1800, RC = {}, floor = null;
  var rocks = [], rk = {}, fdt = 0, top = cx, gc = null, wv = null, uc = null, ux = null, wl = 0, wasGl = false;
  var lotus = [], weed = [], plants = [], petals = [], fry = [], dash = [], shoal = {}, cur = [0, 0], fl = [0, 0], gust = null, gt = 0, nextG = 20 + Math.random() * 15, pt = 0, nextP = 14 + Math.random() * 10;
  var boats = [], bt = 0, nextB = 9 + Math.random() * 6, fly = null, ft = 0, nextF = 16 + Math.random() * 10, ct = 0, nextC = 28 + Math.random() * 10, casey = null;
  var FALL = 240;
  if (SPELL) { nextB = 6; nextF = 10; nextC = 14; }
  var t = function (k, d) { return (window.AP_I18N && window.AP_I18N.t(k)) || d; };
  var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  var wrap = function (a) { return Math.atan2(Math.sin(a), Math.cos(a)); };
  var px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

  function rgb(c) {
    px.fillStyle = '#808080'; px.fillStyle = c || '#808080'; px.fillRect(0, 0, 1, 1);
    var d = px.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  }
  function lum(v) { return v[0] * .299 + v[1] * .587 + v[2] * .114; }
  function css(v, a) { return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + (a == null ? 1 : a) + ')'; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k | 0, a[1] + (b[1] - a[1]) * k | 0, a[2] + (b[2] - a[2]) * k | 0]; }
  function far(a, b, d) { return Math.abs(lum(a) - lum(b)) >= d; }

  function colours() {
    var s = getComputedStyle(box), g = function (k) { return rgb(s.getPropertyValue(k).trim()); };
    var G = g('--bg'), I = g('--ink'), A = g('--koi'), P = g('--pad'), F = g('--bloom'), Y = g('--stamen'), light = lum(G) >= lum(I);
    // Pond koi take the lighter tone; behind 404 text they stay the ground, for 4.5:1.
    C.g = G; C.i = I; C.b = feed && !light ? I : G; C.e = feed && !light ? G : I;
    C.a = far(A, C.b, 48) ? A : C.e;
    C.p = far(P, G, 40) ? P : null;
    C.f = far(F, C.p || G, 30) ? F : C.b;
    C.y = far(Y, C.f, 30) ? Y : C.e;
    C.food = far(Y, G, 70) ? Y : far(mix(A, [200, 130, 60], .5), G, 70) ? mix(A, [200, 130, 60], .5) : far(A, G, 70) ? mix(A, [110, 60, 25], .45) : I;
    C.shade = feed && light && lum(G) > 90;
    C.gold = far(Y, G, 60) ? mix(Y, A, .2) : far(mix(Y, A, .45), G, 40) ? mix(Y, A, .45) : C.b;
    var Fy = g('--fly'); C.fly = far(Fy, G, 50) ? Fy : I;
    var lt = lum(G) >= lum(I), tw = C.fly !== C.i ? mix(C.fly, C.e, .45) : C.i;
    RC = lt ? { H: [255, 255, 255], ha: .9, L: tw, la: C.fly !== C.i ? .4 : .22 } : { H: mix(G, I, .55), ha: .55, L: mix(G, [0, 0, 0], .55), la: .5 };
    RC.hi = css(RC.H); RC.lo = css(RC.L);
    if (wv) wv.colours(RC.H, RC.ha, RC.L, RC.la);
    fish.forEach(tint);
    gen++;
    if (feed) { caustic(); pebbles(); }
  }

  // Deeper koi sink into the ground colour.
  function tint(f) {
    var k = f.z * .5;
    var b = f.gold ? C.gold : f.gf ? (far(C.a, C.g, 60) ? C.a : C.b) : f.asagi ? mix(C.b, C.e, .36) : C.b;
    f.cb = css(mix(b, C.g, k)); f.ca = f.gold || f.gf ? f.cb : css(mix(C.a, C.g, k)); f.ce = css(mix(C.e, C.g, k)); f.cf = C.shade || f.gold ? css(mix(mix(b, C.e, .16), C.g, k)) : f.cb;
  }

  // Patches ride the spine as [along, across, size, colour], in real koi varieties.
  var KINDS = [
    [[.12, 0, 1.05, 'a'], [.38, .18, 1.1, 'a'], [.62, -.12, .9, 'a']],
    [[.04, 0, .62, 'a']],
    [[.15, .05, .95, 'a'], [.45, -.15, 1, 'a'], [.33, .55, .34, 'e'], [.58, .42, .3, 'e'], [.72, -.32, .26, 'e']],
    [[.12, -.3, .72, 'e'], [.3, .2, .95, 'a'], [.5, -.15, .95, 'e'], [.7, .3, .6, 'a']],
    [],
    [[.2, -.1, 1, 'a'], [.5, .22, .9, 'a'], [.56, -.36, .5, 'a']]
  ];

  // Asagi: a blue-grey back in a net of scales, with orange down the flanks.
  var ASAGI = [[.06, .78, .5, 'a'], [.06, -.78, .5, 'a'], [.42, .95, .55, 'a'], [.42, -.95, .55, 'a'], [.7, .9, .4, 'a'], [.7, -.9, .4, 'a']];

  function make(i, n) {
    var z = i < 2 ? rnd() * .2 : rnd() * .9, base = Math.max(58, Math.min(120, Math.min(W, H * 1.5) * .19));
    var L = base * (.85 + rnd() * .3) * (1 - .3 * z) * (i === 3 || i === 7 ? .62 : 1), a = rnd() * TAU, s = L / N, x = W * (.15 + rnd() * .7), y = H * (.15 + rnd() * (feed ? .55 : .7)), j = [];
    for (var k = 0; k < N; k++) j.push([x - Math.cos(a) * s * k, y - Math.sin(a) * s * k]);
    var f = { j: j, s: s, L: L, z: z, a: a, ta: a, tv: 0, v: 0, cruise: (16 + rnd() * 12) * L / 90, w: rnd() * 100, spots: i === 3 || i === 7 ? [] : i === 5 ? ASAGI : KINDS[i % KINDS.length], long: i === 2, gf: i === 3 || i === 7, asagi: i === 5,
      look: 0, lx: 0, ly: 0, flee: 0, fx: 0, fy: 0, mode: 0, mt: rnd() * 4, tp: rnd() * TAU, fp: rnd() * TAU, joy: 0, full: 0, nib: 0, bub: 0, near: false, kiss: 3 + rnd() * 9 };
    f.bold = i % 3 !== 2;
    f.P = f.gf ? FAT : PROF;
    if (C.g) tint(f);
    return f;
  }

  function makePads() {
    var n = W < 600 ? 2 : W < 1100 ? 3 : 4;
    pads = []; sky = [];
    for (var g = 0; g < 3; g++) sky.push({ x: rnd() * W, y: H * (.2 + rnd() * .6), r: Math.max(W, H) * (.18 + rnd() * .14), v: 3 + rnd() * 4 });
    for (var i = 0; i < n; i++) {
      var r = Math.max(20, Math.min(46, Math.min(W, H) * .08)) * (.8 + rnd() * .45);
      pads.push({ x: W * (i + .3 + rnd() * .4) / n, y: H * (.2 + rnd() * .45), r: r, rot: rnd() * TAU, spin: (rnd() - .5) * .04,
        vx: (rnd() - .5) * 5, vy: (rnd() - .5) * 3, b: 0, bv: 0, bloom: i === 1, dew: i === 0, ph0: rnd() * TAU });
    }
    lotus = []; weed = []; plants = []; petals = []; fry = []; dash = [];
    cur = [(rnd() < .5 ? -1 : 1) * (3 + rnd() * 2), (rnd() - .5) * 2];
    var nl = W < 600 ? 1 : 2, u = Math.min(W, H);
    for (i = 0; i < nl; i++) {
      var lr = Math.max(26, Math.min(56, u * .1)) * (.9 + rnd() * .2);
      var lp = { x: W * (nl > 1 ? [.16, .8][i] : .76), y: H * (.26 + rnd() * .26), r: lr, rot: rnd() * TAU, spin: (rnd() - .5) * .03, vx: (rnd() - .5) * 3, vy: (rnd() - .5) * 2, b: 0, bv: 0, lotus: true, ph0: rnd() * TAU };
      pads.push(lp);
      lotus.push({ p: lp, dx: lr * (rnd() < .5 ? .6 : -.6), dy: lr * -.42, r: lr * .64, rot: rnd() * TAU, ph: rnd() * TAU });
    }
    for (g = 0; g < (W < 600 ? 2 : 3); g++) {
      var wx = W * (.12 + rnd() * .76), wy = H * (.2 + rnd() * .42), wn = (W < 600 ? 20 : 30) + rnd() * 14 | 0, wr = W < 600 ? 30 : 48;
      for (var q = 0; q < wn; q++) { var wa = rnd() * TAU, wd = Math.sqrt(rnd()) * wr; weed.push({ x: wx + Math.cos(wa) * wd, y: wy + Math.sin(wa) * wd * .7, r: 1.4 + rnd() * 1.5, a: rnd() * TAU, vx: 0, vy: 0, m: 1 }); }
      for (q = 0; q < (W < 600 ? 3 : 4); q++) { wa = rnd() * TAU; wd = wr * (.5 + rnd() * .9); plants.push({ x: wx + Math.cos(wa) * wd, y: wy + Math.sin(wa) * wd * .7, r: 5 + rnd() * 4, a: rnd() * TAU, n: 5 + (rnd() * 3 | 0), c: rnd() < .4, vx: 0, vy: 0, m: .8 }); }
    }
    makeRocks(u);
    for (q = 0; q < (W < 600 ? 4 : 7); q++) petals.push(petal(rnd() * W, H * (.15 + rnd() * .55), -1));
    for (q = 0; q < 46; q++) { var da = rnd() * TAU, dr = Math.sqrt(rnd()); dash.push([Math.cos(da) * dr, Math.sin(da) * dr, 3 + rnd() * 5]); }
    var fx0 = W * (.25 + rnd() * .5), fy0 = H * (.3 + rnd() * .25);
    shoal = { x: fx0, y: fy0, t: 4 };
    for (q = 0; q < (W < 600 ? 9 : 14); q++) { var fa = rnd() * TAU; fry.push({ x: fx0 + (rnd() - .5) * 60, y: fy0 + (rnd() - .5) * 36, vx: Math.cos(fa) * 20, vy: Math.sin(fa) * 20, L: 9 + rnd() * 5, ph: rnd() * TAU, dart: 0 }); }
  }

  // One cluster of stones at the right bank, half out of the water.
  function makeRocks(u) {
    var rr = Math.max(30, Math.min(68, u * .13)), x0 = W - rr * .5, y0 = H * .6;
    rocks = [[0, 0, 1, .74, -.35], [-1.02, .5, .6, .68, .45], [-.3, 1.02, .46, .78, -.15], [.55, .98, .4, .72, .9], [-1.55, -.05, .2, .82, .2]].map(function (s) {
      var k = { x: x0 + s[0] * rr, y: y0 + s[1] * rr * .9, r: rr * s[2], e: s[3], a: s[4], n: [rnd() * TAU, rnd() * TAU, rnd() * TAU] }, o = k.r * (1 - k.e);
      k.cs = [-o, o].map(function (u) { return { x: k.x + Math.cos(k.a) * u, y: k.y + Math.sin(k.a) * u, r: k.r * k.e }; });
      return k;
    });
    rk = { x: x0 - rr * .4, y: y0 + rr * .5, R: rr * 2.4, sg: -1 }; casey = null;
    pads.forEach(function (p) { clear(p, p.r); });
  }
  // Push something that floats or swims out of the stones.
  function clear(o, r) {
    rocks.forEach(function (k) { k.cs.forEach(function (c) { var ex = o.x - c.x, ey = o.y - c.y, d = Math.hypot(ex, ey) || 1, R = c.r + r; if (d < R) { o.x = c.x + ex / d * R; o.y = c.y + ey / d * R; } }); });
  }

  function petal(x, y, t) { return { x: x, y: y, s: 4 + rnd() * 3.5, a: rnd() * TAU, spin: (rnd() - .5) * .6, vx: 0, vy: 0, m: 1.3, t: t }; }

  // Duckweed, petals and food ride the current and part around koi at the surface.
  function float(o, dt, food) {
    for (var i = 0; i < fish.length; i++) {
      var f = fish[i]; if (f.z > .45 || (food && f.near)) continue;
      var h = f.j[1], dx = o.x - h[0], dy = o.y - h[1], d = Math.hypot(dx, dy), R = f.L * .42;
      if (d < R && d > 0) { var k = (R - d) / R * (food ? 50 : 140) * dt; o.vx += dx / d * k; o.vy += dy / d * k; }
    }
    // A passing ripple front shoves what floats outward.
    for (i = 0; i < rings.length; i++) {
      var r = rings[i], age = clock - r.t, rad = age > 0 ? ripple(r, age) : 0, rx = o.x - r.x, ry = o.y - r.y, rd = Math.hypot(rx, ry) || 1;
      if (r.pr < rd && rd <= rad) { var w = 26 * r.k * (1 - age / r.life) * Math.min(1, r.r / 50); o.vx += rx / rd * w; o.vy += ry / rd * w; }
    }
    for (i = 0; i < boats.length; i++) {
      var B = boats[i];
      B.h.forEach(function (h) {
        var dx = o.x - h[0], dy = o.y - h[1], d = Math.hypot(dx, dy), R = B.s * .4, vn;
        if (d >= R || !d) return;
        o.x = h[0] + dx / d * R; o.y = h[1] + dy / d * R; vn = B.vx * dx / d + B.vy * dy / d;
        if (vn > 0) { o.vx += dx / d * vn * .8; o.vy += dy / d * vn * .8; }
      });
    }
    clear(o, 3);
    var drag = Math.min(1, dt * 1.6);
    o.vx -= o.vx * drag; o.vy -= o.vy * drag;
    o.x += (fl[0] * o.m + o.vx) * dt; o.y += (fl[1] * o.m + o.vy) * dt;
    if (o.x < -24) o.x += W + 48; else if (o.x > W + 24) o.x -= W + 48;
    if (o.y < H * .1) o.vy += 10 * dt; else if (o.y > H * .72) o.vy -= 10 * dt;
  }

  function life(dt, now) {
    fl[0] = cur[0]; fl[1] = cur[1] + slosh; slosh -= slosh * Math.min(1, dt * 1.4);
    // A still mouse draws the bold koi over to look.
    if (hov && !down && now && now - hov.t > 700 && now - (hov.lure || 0) > 2500) {
      hov.lure = now;
      fish.forEach(function (f) { if (f.bold && f.flee <= 0 && Math.hypot(f.j[0][0] - hov.x, f.j[0][1] - hov.y) < Math.max(W, H) * .5) { f.look = 2.6; f.lx = hov.x + (Math.random() - .5) * f.L * .6; f.ly = hov.y + (Math.random() - .5) * f.L * .6; } });
    }
    if ((gt += dt) > nextG && now) {
      var ga = Math.atan2(cur[1], cur[0]) + (Math.random() - .5) * .6, R0 = Math.min(W, H) * .35;
      gust = { t: now, a: ga, x: W / 2 - Math.cos(ga) * (W / 2 + R0), y: H * (.25 + Math.random() * .35) };
      nextG = gt + 28 + Math.random() * 20;
    }
    if (gust) {
      var e = (now - gust.t) / 4500;
      if (e > 1) gust = null; else { var en = Math.sin(e * PI); fl[0] += Math.cos(gust.a) * 26 * en; fl[1] += Math.sin(gust.a) * 26 * en; }
    }
    if ((pt += dt) > nextP && now) {
      petals.push(petal(W * (.1 + Math.random() * .8), H * (.15 + Math.random() * .5), now));
      if (petals.length > 12) petals.shift();
      nextP = pt + 22 + Math.random() * 16;
    }
    weed.forEach(function (o) { float(o, dt); });
    plants.forEach(function (o) { float(o, dt); o.a += o.vx * .002; });
    petals.forEach(function (o) {
      float(o, dt); o.a += o.spin * dt;
      if (o.t > 0 && !o.land && now - o.t > PETAL) { o.land = 1; ring(o.x, o.y, 10, 900, now, .4); }
    });
    food.forEach(function (o) {
      if (!o.on) return float(o, dt, 1);
      // A pellet on a pad slides to the rim as the pad sways, then drops in.
      var q = o.on, d = Math.hypot(o.ox, o.oy);
      if (d < 1) { var ra = Math.random() * TAU; o.ox = Math.cos(ra); o.oy = Math.sin(ra); d = 1; }
      o.ox += o.ox / d * 8 * dt; o.oy += o.oy / d * 8 * dt; o.x = q.x + o.ox; o.y = q.y + o.oy - q.b * 1.5;
      if (d > q.r * .92) { o.on = null; o.t = now - FALL; o.vx = o.ox / d * 16; o.vy = o.oy / d * 16; q.bv += 1.2; ring(o.x, o.y, 8, 700, now, .35); splash(o.x, o.y, now); }
    });
    swim(dt);
  }

  // A shoal of fry: cohesion, alignment, separation, and fear of koi and fingers.
  function swim(dt) {
    var n = fry.length, cxm = 0, cym = 0, avx = 0, avy = 0;
    if (!n) return;
    fry.forEach(function (o) { cxm += o.x; cym += o.y; avx += o.vx; avy += o.vy; });
    cxm /= n; cym /= n; avx /= n; avy /= n;
    if ((shoal.t -= dt) <= 0) { shoal.x = W * (.15 + Math.random() * .7); shoal.y = H * (.18 + Math.random() * .46); shoal.t = 6 + Math.random() * 7; }
    var gx = shoal.x, gy = shoal.y, best = 1e9;
    food.forEach(function (p) { if (p.on) return; var d = Math.hypot(p.x - cxm, p.y - cym); if (d < best) { best = d; gx = p.x; gy = p.y; } });
    fry.forEach(function (o) {
      var ax = (cxm - o.x) * .7 + (avx - o.vx) * .9 + (gx - cxm) * .3, ay = (cym - o.y) * .7 + (avy - o.vy) * .9 + (gy - cym) * .3;
      fry.forEach(function (p) {
        if (p === o) return;
        var dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d < 12) { ax += dx / d * (12 - d) * 32; ay += dy / d * (12 - d) * 32; }
      });
      fish.forEach(function (f) {
        var dx = o.x - f.j[0][0], dy = o.y - f.j[0][1], d = Math.hypot(dx, dy) || 1, R = f.L * .8;
        if (d < R) { ax += dx / d * 1400 * (R - d) / R; ay += dy / d * 1400 * (R - d) / R; o.dart = .5; }
      });
      rocks.forEach(function (k) { var ex = o.x - k.x, ey = o.y - k.y, d = Math.hypot(ex, ey) || 1, R = k.r + 14; if (d < R) { ax += ex / d * (R - d) * 40; ay += ey / d * (R - d) * 40; } });
      if (o.x < 24) ax += (24 - o.x) * 9; else if (o.x > W - 24) ax -= (o.x - W + 24) * 9;
      if (o.y < H * .12) ay += (H * .12 - o.y) * 9; else if (o.y > H * .72) ay -= (o.y - H * .72) * 9;
      o.vx += ax * dt; o.vy += (ay + slosh * 2) * dt; o.dart -= dt;
      var sp = Math.hypot(o.vx, o.vy) || 1, top = o.dart > 0 ? 170 : 42;
      if (sp > top) { o.vx *= top / sp; o.vy *= top / sp; sp = top; } else if (sp < 12) { o.vx *= 12 / sp; o.vy *= 12 / sp; sp = 12; }
      o.x += o.vx * dt; o.y += o.vy * dt; o.ph += dt * (7 + sp * .2);
    });
  }

  function scare(x, y, R) {
    weed.concat(petals, plants).forEach(function (o) {
      var dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < R * .6) { var k = (1 - d / (R * .6)) * 70; o.vx += dx / d * k; o.vy += dy / d * k; }
    });
    fry.forEach(function (o) {
      var dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < R) { o.vx = dx / d * 170; o.vy = dy / d * 170; o.dart = .7; }
    });
  }

  function nose(f) { var n = f.P[0] * f.L * .9; return [f.j[0][0] + Math.cos(f.a) * n, f.j[0][1] + Math.sin(f.a) * n]; }

  function ring(x, y, r, life, t0, k) { if (wet()) wv.drop(x, y, r, k || 1); rings.push({ x: x, y: y, r: r, life: life, t: t0, pr: 0, k: k || 1, ph: Math.random() * TAU }); if (rings.length > 24) rings.shift(); }

  function step(dt, now) {
    var mx = Math.min(W, H) * .14, my = H * .13, mb = feed ? H * (nav ? .14 : .3) : my;
    if (form) formStep(dt);
    if (feed) life(dt, now);
    if (feed) {
      bt += dt; ft += dt; ct += dt;
      if (bt > nextB && now) { launch(); nextB = bt + 120 + Math.random() * 90; }
      if (ft > nextF && now && !fly) { buzz(); nextF = ft + 70 + Math.random() * 40; }
      if (ct > nextC && now) nextC = ct + (peek() ? 55 + Math.random() * 15 : 2);
      sail(dt, now); flyStep(dt, now);
    }
    fish.forEach(function (f) {
      if (f.T) return;
      var h = f.j[0], dx = Math.cos(f.a), dy = Math.sin(f.a), k, tx = 0, ty = 0, go = false;
      if (f.sp) { f.sp += (f.s - f.sp) * Math.min(1, dt * 3); if (Math.abs(f.sp - f.s) < .05) f.sp = 0; }
      if (f.Lr) { f.L += (f.Lr - f.L) * Math.min(1, dt * 2); if (Math.abs(f.L - f.Lr) < .3) { f.L = f.Lr; f.Lr = 0; } }
      if (h[0] < mx) dx += (mx - h[0]) / mx * 2; else if (h[0] > W - mx) dx -= (h[0] - W + mx) / mx * 2;
      if (h[1] < my) dy += (my - h[1]) / my * 2; else if (h[1] > H - mb) dy -= (h[1] - H + mb) / mb * 2;
      rocks.forEach(function (o) { var ex = h[0] - o.x, ey = h[1] - o.y, d = Math.hypot(ex, ey) || 1, R = (o.r + f.L * .45) * 1.5; if (d < R) { dx += ex / d * (R - d) / R * 3; dy += ey / d * (R - d) / R * 3; } });
      f.full -= dt; f.joy -= dt; f.look -= dt; f.flee -= dt;
      f.gape -= dt;
      if (f.full <= 0) food.forEach(function (p) {
        if (p.on) return;
        if (!go || Math.hypot(p.x - h[0], p.y - h[1]) < Math.hypot(tx - h[0], ty - h[1])) { tx = p.x; ty = p.y; go = true; }
      });
      var eat = go;
      if (!go && f.look > 0) { tx = f.lx; ty = f.ly; go = true; }
      // ponytail: O(n²) over at most ten fish; bin into a grid past fifty.
      fish.forEach(function (o) {
        if (o === f) return;
        var ox = h[0] - o.j[0][0], oy = h[1] - o.j[0][1], d = Math.hypot(ox, oy) || 1, r = (f.L + o.L) * (eat ? .3 : .6), wz = Math.max(0, 1 - Math.abs(f.z - o.z) * 2);
        if (d < r) { dx += ox / d * (r - d) / r * 3 * wz; dy += oy / d * (r - d) / r * 3 * wz; }
      });
      var gx = tx - h[0], gy = ty - h[1], gd = Math.hypot(gx, gy) || 1, goal;
      if (go && gd > f.L * (eat ? .05 : .3)) { dx += gx / gd * (eat ? 5 : 2.5); dy += gy / gd * (eat ? 5 : 2.5); }
      if (f.flee > 0) {
        var ex = h[0] - f.fx, ey = h[1] - f.fy, ed = Math.hypot(ex, ey) || 1;
        dx += ex / ed * 6; dy += ey / ed * 6;
      }
      f.near = eat && gd < f.L * .5;
      if ((f.mt -= dt) <= 0) { var q = rnd(); f.mode = q < .3 ? 1 : q < .42 ? 2 : 0; f.mt = f.mode === 2 ? .6 : f.mode === 1 ? 1.5 + rnd() * 2 : 3 + rnd() * 4; }
      goal = f.flee > 0 ? 3.4 : go ? Math.max(eat ? .8 : .2, Math.min(eat ? 6 : 2, gd / f.L * (eat ? 2 : 1))) : f.mode === 1 ? .18 : f.mode === 2 ? 2.2 : 1;
      f.w += dt;
      var turn = wrap(Math.atan2(dy, dx) - f.a), max = (f.flee > 0 || eat ? 3.4 : 1.7) * dt;
      f.a = wrap(f.a + Math.max(-max, Math.min(max, turn)) + Math.sin(f.w * .9 + f.L) * .35 * dt);
      f.v += (goal * f.cruise - f.v) * Math.min(1, dt * (f.mode === 2 || f.flee > 0 || eat ? 3 : 1.2));
      h[0] += Math.cos(f.a) * f.v * dt; h[1] += Math.sin(f.a) * f.v * dt;
      var prev = f.a;
      for (k = 1; k < N; k++) {
        var p = f.j[k - 1], c = f.j[k], ang = Math.atan2(p[1] - c[1], p[0] - c[0]), d2 = wrap(ang - prev);
        if (Math.abs(d2) > BEND) ang = prev + Math.sign(d2) * BEND;
        c[0] = p[0] - Math.cos(ang) * (f.sp || f.s); c[1] = p[1] - Math.sin(ang) * (f.sp || f.s); prev = ang;
      }
      // The tail fin trails the body on a spring, so it lags and overshoots.
      f.tv += (wrap(prev - f.ta) * 38 - f.tv * 8) * dt; f.ta = wrap(f.ta + f.tv * dt);
      var sp = Math.min(1.6, f.v / f.cruise);
      f.tp += dt * (2 + 5 * sp) * (f.joy > 0 ? 1.8 : 1);
      f.fp += dt * (3.4 - 1.6 * Math.min(1, sp / 2));
      if (f.near) {
        f.nib += dt;
        if (f.nib - f.bub > .55 && bubbles.length < 30) { f.bub = f.nib; var n0 = nose(f); bubbles.push({ x: n0[0], y: n0[1], t: now }); }
      }
      if (feed && f.z < .3 && (f.kiss -= dt) <= 0) { var n1 = nose(f); ring(n1[0], n1[1], f.L * .18, 1300, now, .45); f.kiss = 14 + rnd() * 20; }
      if (f.full <= 0) for (k = food.length - 1; k >= 0; k--) {
        if (now - food[k].t > FALL && !food[k].on && Math.hypot(food[k].x - h[0], food[k].y - h[1]) < f.L * .24) {
          var o = food[k];
          // Koi mouth a pellet a few times, knocking it about, before they take it.
          if (o.n == null) o.n = rnd() * 3 | 0;
          if (o.n-- > 0) { o.vx += Math.cos(f.a) * 24 + (rnd() - .5) * 22; o.vy += Math.sin(f.a) * 24 + (rnd() - .5) * 22; o.s *= .84; f.full = .3 + rnd() * .3; f.gape = .22; ring(o.x, o.y, f.L * .1, 600, now, .3); break; }
          f.gape = .3;
          ring(food[k].x, food[k].y, f.L * .2, 1000, now, .6);
          for (var q = 0; q < 3; q++) bubbles.push({ x: food[k].x + (q - 1) * 2.5, y: food[k].y + (q % 2) * 2, t: now + q * 90, r: .8 + q * .4 }); food.splice(k, 1); f.full = 3; f.joy = .9; hearts.push({ x: h[0], y: h[1], t: now }); if (hearts.length > 8) hearts.shift(); cv.dataset.fed = (+cv.dataset.fed || 0) + 1; break;
        }
      }
    });
    sky.forEach(function (g) { g.x += g.v * dt; if (g.x - g.r > W) g.x = -g.r; });
    pads.forEach(function (p) {
      p.vy += slosh * dt * .6; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; clear(p, p.r * .9);
      fish.forEach(function (f) {
        if (f.z > .5) return;
        var m = f.j[2], dx = p.x - m[0], dy = p.y - m[1], d = Math.hypot(dx, dy) || 1, R = p.r + f.L * .25;
        if (d < R) { var k = (1 - d / R) * Math.min(1.5, f.v / f.cruise) * (1 - f.z); p.vx += (dx / d * 6 + Math.cos(f.a) * 8) * k * dt; p.vy += (dy / d * 6 + Math.sin(f.a) * 8) * k * dt; p.bv += k * 4 * dt; p.spin += (Math.random() - .5) * k * .4 * dt; }
      });
      var pv = Math.hypot(p.vx, p.vy);
      if (pv > 4) { p.vx *= 1 - dt * .4; p.vy *= 1 - dt * .4; }
      p.spin *= 1 - dt * .05;
      if (p.x < p.r || p.x > W - p.r) p.vx = Math.abs(p.vx) * (p.x < p.r ? 1 : -1);
      if (p.y < H * .15 + p.r || p.y > H * .7 - p.r) p.vy = Math.abs(p.vy) * (p.y < H * .15 + p.r ? 1 : -1);
      rings.forEach(function (r) {
        var age = now - r.t, rad = age > 0 ? ripple(r, age) : 0, d = Math.hypot(p.x - r.x, p.y - r.y);
        if (r.pr < d && d <= rad) p.bv += 3 * (1 - age / r.life) * Math.min(1, r.r / 60);
      });
      p.bv += (-p.b * 26 - p.bv * 3.5) * dt; p.b += p.bv * dt;
    });
    rings.forEach(function (r) { var age = now - r.t; r.pr = age > 0 ? ripple(r, age) : 0; });
  }

  // Strokes of the letters AP, from tail to head, in units of the letter height.
  var AP = [[[0, 1], [.36, 0]], [[.72, 1], [.36, 0]], [[.98, 1], [.98, 0]], [[.98, 0], [1.13, .02], [1.23, .1], [1.25, .26], [1.2, .42], [1.1, .5], [.98, .52]], [[.15, .6], [.57, .6]]];

  // "404" the same way; thinner koi keep the holes in the digits open.
  var four = function (x) { return [[[x + .52, 1], [x + .52, 0]], [[x + .52, 0], [x, .68]], [[x, .68], [x + .74, .68]]]; };
  var OH = [[[1.31, 1], [1.11, .9], [1.02, .7], [1, .5], [1.02, .3], [1.11, .1], [1.31, 0]], [[1.31, 0], [1.51, .1], [1.6, .3], [1.62, .5], [1.6, .7], [1.51, .9], [1.31, 1]]];
  var WORD = SPELL ? { s: four(0).concat(OH, four(1.88)), w: 2.62 } : { s: AP, w: 1.26 };
  var THIN = PROF.map(function (v) { return v * .7; });

  // Where the word sits: in the open water above the lily-pad links, else mid-pond.
  function place(len) {
    var cy = nav ? nav.offsetTop / 2 : H * .42;
    var h = Math.min(nav ? 170 : len * .95, nav ? cy * 1.5 : H * .5, W * (nav ? .8 : .75) / WORD.w);
    return { h: h, x: W / 2 - h * WORD.w / 2, y: Math.max(nav ? H * .09 : 0, cy - h / 2), cy: cy };
  }
  // Lily pads drift above the koi, so none may start over the word.
  function clearWord() {
    var at = place(0), low = at.y + at.h + 24;
    pads.forEach(function (p) { if (p.y - p.r < low && Math.abs(p.x - W / 2) < at.h * WORD.w / 2 + p.r) p.y = Math.min(H - p.r, low + p.r); });
  }

  function along(P, n) {
    var d = [0], k, i, out = [];
    for (k = 1; k < P.length; k++) d.push(d[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    for (i = 0; i < n; i++) {
      var at = d[d.length - 1] * (1 - i / (n - 1)), j = 1;
      while (j < d.length - 1 && d[j] < at) j++;
      var u = (at - d[j - 1]) / (d[j] - d[j - 1] || 1);
      out.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * u, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * u]);
    }
    out.len = d[d.length - 1];
    return out;
  }

  // The koi glide into the letters AP, hold, then scatter.
  function gather() {
    if (!fish.length || form) return;
    var by = fish.slice().sort(function (a, b) { return b.L - a.L; }), ls = by.map(function (f) { return f.L; }).sort(function (a, b) { return a - b; });
    var at = place(ls[ls.length >> 1]), h = at.h, used = by.slice(0, Math.min(WORD.s.length, by.length));
    used.forEach(function (f, i) {
      f.T = along(WORD.s[i].map(function (q) { return [at.x + q[0] * h, at.y + q[1] * h]; }), N);
      f.F = f.j.map(function (q) { return q.slice(); }); f.z0 = f.z; f.z = Math.min(f.z, .12); f.L0 = f.Lr || f.L; f.Lt = f.T.len / .9; tint(f);
      if (nav) f.P0 = f.P, f.P = THIN;
    });
    fish.forEach(function (f) { if (!f.T) { f.flee = 1.4; f.fx = W / 2; f.fy = at.cy; } });
    if (nav) cv.dataset.spelled = '1';
    if (raf) return void (form = { t: 0, used: used, cx: W / 2, cy: at.cy });
    // Still pond: the word stays until Play; on the home page the koi go back after two seconds.
    used.forEach(function (f) { f.j = f.T.map(function (q) { return q.slice(); }); f.L = f.Lt; });
    if (nav) form = { t: 2, used: used, cx: W / 2, cy: at.cy };
    redraw();
    if (!nav) setTimeout(function () { used.forEach(function (f) { f.j = f.F; done(f); f.L = f.L0; f.Lr = 0; }); redraw(); }, 2000);
  }

  function done(f) { f.T = f.F = null; f.z = f.z0; f.Lr = f.L0; if (f.P0) f.P = f.P0, f.P0 = null; tint(f); }

  function formStep(dt) {
    form.t += dt;
    var t = form.t, e = Math.min(1, t / 1.4), k = e < .5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
    form.used.forEach(function (f) {
      f.j.forEach(function (q, i) { q[0] = f.F[i][0] + (f.T[i][0] - f.F[i][0]) * k; q[1] = f.F[i][1] + (f.T[i][1] - f.F[i][1]) * k; });
      f.a = f.ta = Math.atan2(f.j[0][1] - f.j[1][1], f.j[0][0] - f.j[1][0]); f.v = 0; f.tp += dt * 2; f.L = f.L0 + (f.Lt - f.L0) * k;
    });
    if (t < (nav ? 4.6 : 3.4)) return true;
    form.used.forEach(function (f) {
      f.sp = Math.hypot(f.j[0][0] - f.j[1][0], f.j[0][1] - f.j[1][1]); done(f);
      f.flee = 1; f.fx = form.cx; f.fy = form.cy; f.v = f.cruise * 2;
    });
    form = null;
    return false;
  }

  function launch() {
    var z = Math.max(20, Math.min(30, W * .04)), d = Math.random() < .5 ? 1 : -1, b;
    boats.push(b = { x: d > 0 ? -z * 2 : W + z * 2, y: H * (.22 + Math.random() * .34), s: z, d: d, w: Math.random() * TAU, vx: d * (W + 200) / 34, vy: 0, a: d > 0 ? 0 : PI, av: 0, rk: 0, age: 0, c: Math.random() * 3 | 0 });
    b.h = hull(b);
  }

  // Bow, middle and stern as three circles: [x, y, offset x, offset y].
  function hull(b) { var c = Math.cos(b.a), n = Math.sin(b.a), L = b.s * .62; return [-L, 0, L].map(function (u) { return [b.x + c * u, b.y + n * u, c * u, n * u]; }); }

  // One hull circle against a round body; io is the body's inverse mass against the boat's 1, 0 for stone.
  function bump(b, h, o, r, io, e) {
    var dx = h[0] - o.x, dy = h[1] - o.y, d = Math.hypot(dx, dy), R = b.s * .34 + r;
    if (d >= R || !d) return 0;
    var nx = dx / d, ny = dy / d, sh = (R - d) / (1 + io), I = b.s * b.s * .25, rn = h[2] * ny - h[3] * nx;
    b.x += nx * sh; b.y += ny * sh; o.x -= nx * sh * io; o.y -= ny * sh * io;
    var vn = (b.vx - b.av * h[3] - (o.vx || 0)) * nx + (b.vy + b.av * h[2] - (o.vy || 0)) * ny;
    if (vn >= 0) return 0;
    var J = -(1 + e) * vn / (1 + io + rn * rn / I);
    b.vx += J * nx; b.vy += J * ny; b.av += rn * J / I; b.rk = Math.min(1, b.rk + J * .012);
    if (io) { o.vx -= J * nx * io; o.vy -= J * ny * io; }
    return J;
  }

  // Paper boats: breeze in the sail, current and gusts under it, a keel against sliding sideways, and bumps.
  function sail(dt, now) {
    var v = (W + 200) / 34, I;
    boats.forEach(function (b) {
      var c = Math.cos(b.a), n = Math.sin(b.a), k = Math.min(1, dt * .7), sp, lat, t;
      I = b.s * b.s * .25; b.age += dt;
      b.vx += (b.d * v + fl[0] * 2.2 - b.vx) * k; b.vy += (fl[1] * 2.2 - b.vy) * k;
      lat = -(b.vx - fl[0]) * n + (b.vy - fl[1]) * c; lat *= Math.min(1, dt * 2.5);
      b.vx += n * lat; b.vy -= c * lat;
      sp = Math.hypot(b.vx, b.vy);
      if (sp > 5) { t = Math.atan2(b.vy, b.vx) - b.a; t = Math.atan2(Math.sin(t * 2), Math.cos(t * 2)) / 2; b.av += t * 3 * Math.min(1, sp / 40) * dt; }
      b.av -= b.av * Math.min(1, dt * 2.4);
      if (b.y < H * .1) b.vy += (H * .1 - b.y) * 3 * dt; else if (b.y > H * .85) b.vy -= (b.y - H * .85) * 3 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.av * dt;
      b.h = hull(b);
      rings.forEach(function (r) {
        var age = now - r.t, rad = age > 0 ? ripple(r, age) : 0;
        b.h.forEach(function (h) {
          var rx = h[0] - r.x, ry = h[1] - r.y, rd = Math.hypot(rx, ry) || 1, w;
          if (r.pr >= rd || rd > rad) return;
          w = 12 * r.k * (1 - age / r.life) * Math.min(1, r.r / 50); rx /= rd; ry /= rd;
          b.vx += rx * w; b.vy += ry * w; b.av += (h[2] * ry - h[3] * rx) * w * .5 / I; b.rk = Math.min(1, b.rk + .08 * r.k);
        });
      });
      pads.forEach(function (p) { b.h.forEach(function (h) { var J = bump(b, h, p, p.r * .92, .4, .25); if (J) { p.bv += J * .015; p.spin += (Math.random() - .5) * J * .003; } }); });
      rocks.forEach(function (o) { o.cs.forEach(function (q) { b.h.forEach(function (h) { bump(b, h, q, q.r, 0, .35); }); }); });
      fish.forEach(function (f) {
        var hd = f.j[0], dx = b.x - hd[0], dy = b.y - hd[1], d = Math.hypot(dx, dy) || 1;
        if (d < f.L * 2 && f.look <= 0 && f.flee <= 0 && Math.random() < dt * .2) { f.look = 1.8; f.lx = b.x; f.ly = b.y; }
        if (f.z < .5) b.h.forEach(function (h) { bump(b, h, { x: hd[0], y: hd[1], vx: Math.cos(f.a) * f.v, vy: Math.sin(f.a) * f.v }, f.L * .12, .5, .3); });
      });
      b.av = Math.max(-2.5, Math.min(2.5, b.av));
      b.rk -= b.rk * Math.min(1, dt * 1.2); b.w += dt * (1 + b.rk * 3);
      b.h = hull(b);
      if (b.x > 0 && b.x < W) b.in = 1;
    });
    // ponytail: boats don't collide with each other; two rarely share the pond.
    boats = boats.filter(function (b) { var off = b.x < -b.s * 3 || b.x > W + b.s * 3; return b.age < 120 && !(off && b.in); });
  }

  // An origami boat from just above: hull below, sail standing up, its shadow on the water.
  function boat(b) {
    var s = b.s, P = C.p ? mix([C.f, C.y, C.fly][b.c], [255, 255, 255], .45) : C.b, dk = C.p ? mix(P, C.e, .5) : C.e, L = s * 1.1, B = s * .3, h = s * .95;
    var yaw = b.a + Math.sin(b.w * .9) * (.04 + b.rk * .22), c = Math.cos(yaw), sn = Math.sin(yaw), sp = Math.hypot(b.vx, b.vy), bx = -b.vx / (sp || 1), by = -b.vy / (sp || 1), g;
    var pt = function (u, v) { return [u * c - v * sn, u * sn + v * c]; };
    var poly = function (Q) { cx.beginPath(); cx.moveTo(Q[0][0], Q[0][1]); for (var k = 1; k < Q.length; k++) cx.lineTo(Q[k][0], Q[k][1]); cx.closePath(); };
    var hull = [pt(-L, 0), pt(-L * .6, -B), pt(L * .6, -B), pt(L, 0), pt(L * .6, B), pt(-L * .6, B)], m0 = pt(-L * .5, 0), m1 = pt(L * .5, 0), top = [Math.sin(b.w * 3.1) * b.rk * s * .2, -h];
    var wk = function (u, v) { return [bx * u - by * v, by * u + bx * v]; };
    cx.save(); cx.translate(b.x, b.y + Math.sin(b.w * 2.1) * (.8 + b.rk * 2.5)); cx.lineJoin = cx.lineCap = 'round';
    if (C.shade) {
      cx.fillStyle = css(C.i, .1); cx.save(); cx.translate(s * .14, s * .24); poly(hull); cx.fill(); cx.restore();
      poly([m0, m1, [s * .55, s * .7]]); cx.fill();
    }
    var q = Math.min(1, sp / 50), e = 1.6 + q * .8, w0 = wk(L * .85, -B * .3), w1 = wk(L * 1.5, -B * .5), w2 = wk(L * e, -B * 1.3), w3 = wk(L * .85, B * .4), w4 = wk(L * 1.5, B * .7), w5 = wk(L * e, B * 1.5);
    g = cx.createLinearGradient(bx * L, by * L, bx * L * e, by * L * e); g.addColorStop(0, RC.lo); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.strokeStyle = g; cx.globalAlpha = RC.la * .8 * q; cx.lineWidth = 1; cx.beginPath();
    cx.moveTo(w0[0], w0[1]); cx.quadraticCurveTo(w1[0], w1[1], w2[0], w2[1]);
    cx.moveTo(w3[0], w3[1]); cx.quadraticCurveTo(w4[0], w4[1], w5[0], w5[1]); cx.stroke();
    cx.globalAlpha = 1; cx.lineWidth = Math.max(.9, s * .04); cx.strokeStyle = css(dk);
    g = cx.createLinearGradient(0, -B, 0, B); g.addColorStop(0, css(mix(P, dk, .2))); g.addColorStop(1, css(mix(P, [255, 255, 255], .2)));
    cx.fillStyle = g; poly(hull); cx.fill(); cx.stroke();
    cx.globalAlpha = .45; poly([pt(-L * .6, -B), pt(-L * .3, 0), pt(-L * .6, B)]); cx.stroke(); poly([pt(L * .6, -B), pt(L * .3, 0), pt(L * .6, B)]); cx.stroke();
    cx.globalAlpha = 1;
    cx.fillStyle = css(mix(P, [255, 255, 255], .5)); poly([m0, top, [0, 0]]); cx.fill(); cx.stroke();
    cx.fillStyle = css(mix(P, dk, .22)); poly([[0, 0], top, m1]); cx.fill(); cx.stroke();
    cx.restore();
  }

  // A dragonfly: in, a few hovers, a rest on a pad, and off when a finger comes near.
  function buzz() {
    var side = Math.random() < .5;
    fly = { x: side ? -30 : W + 30, y: H * (.15 + Math.random() * .4), a: side ? 0 : PI, st: 0, t: 0, hops: 2 + (Math.random() * 2 | 0), pad: null, wing: 0, landing: false };
    hop(fly);
  }

  function hop(d) {
    if (d.hops-- > 0 || !pads.length) { d.st = 0; d.tx = W * (.15 + Math.random() * .7); d.ty = H * (.15 + Math.random() * .5); return; }
    var p = pads[Math.random() * pads.length | 0];
    d.pad = p; d.ox = (Math.random() - .5) * p.r * .7; d.oy = (Math.random() - .5) * p.r * .7; d.st = 0; d.landing = true;
  }

  function leave(d) { var a = Math.random() * TAU; d.st = 3; d.pad = null; d.landing = false; d.tx = W / 2 + Math.cos(a) * W; d.ty = H / 2 + Math.sin(a) * H; }

  function flyStep(dt, now) {
    var d = fly;
    if (!d) return;
    d.wing += dt;
    if (d.pad && (d.landing || d.st === 2)) { d.tx = d.pad.x + d.ox; d.ty = d.pad.y + d.oy; }
    if (d.st === 2) { d.x = d.tx; d.y = d.ty; if ((d.t -= dt) <= 0) leave(d); return; }
    if (d.st === 1) { d.x += Math.sin(now / 90) * .2; d.y += Math.cos(now / 130) * .2; if ((d.t -= dt) <= 0) hop(d); return; }
    var dx = d.tx - d.x, dy = d.ty - d.y, dist = Math.hypot(dx, dy), aim = Math.atan2(dy, dx);
    d.a = dist < 40 ? aim : d.a + wrap(aim - d.a) * Math.min(1, dt * 9);
    var sp = d.st === 3 ? 520 : Math.min(420, 60 + dist * 3.2), stepLen = Math.min(dist, sp * dt);
    d.x += Math.cos(d.a) * stepLen; d.y += Math.sin(d.a) * stepLen;
    if (d.st === 3) { if (d.x < -80 || d.x > W + 80 || d.y < -80 || d.y > H + 80) fly = null; return; }
    if (dist < 2) { if (d.landing) { d.st = 2; d.landing = false; d.t = 16 + Math.random() * 14; } else { d.st = 1; d.t = .5 + Math.random() * 1.1; } }
  }

  function dragonfly(d) {
    var s = Math.max(30, Math.min(42, W * .042)), rest = d.st === 2, col = C.fly, k, f;
    if (C.shade) { cx.fillStyle = css(C.i, .1); cx.beginPath(); cx.ellipse(d.x + (rest ? 3 : 18), d.y + (rest ? 5 : 30), s * .7, s * .16, d.a, 0, TAU); cx.fill(); }
    cx.save(); cx.translate(d.x, d.y); cx.rotate(d.a);
    cx.fillStyle = C.shade ? 'rgb(255,255,255)' : css(C.i); cx.strokeStyle = css(mix(col, C.e, C.shade ? .5 : 0)); cx.lineWidth = .8;
    for (k = 0; k < 4; k++) {
      var sg = k % 2 ? 1 : -1, fore = k < 2, flap = rest ? 0 : Math.sin(d.wing * 70 + (fore ? 0 : 1.6)) * .35;
      for (f = 0; f < (rest ? 1 : 2); f++) {
        cx.save(); cx.translate(fore ? s * .16 : s * .02, 0); cx.rotate(sg * (PI / 2 + (fore ? -.12 : .18) + flap * (f ? -1 : 1)));
        cx.globalAlpha = (rest ? .8 : .45) * (C.shade ? 1 : .4); cx.beginPath(); cx.ellipse(s * .46, 0, s * .48, s * (fore ? .09 : .11), 0, 0, TAU); cx.fill(); cx.stroke();
        cx.restore();
      }
    }
    cx.globalAlpha = 1; cx.strokeStyle = css(col); cx.lineCap = 'round';
    for (k = 0; k < 6; k++) { cx.lineWidth = s * (.14 - k * .012); cx.beginPath(); cx.moveTo(-s * .04 - k * s * .18, 0); cx.lineTo(-s * .2 - k * s * .18, 0); cx.stroke(); }
    cx.fillStyle = css(col); cx.beginPath(); cx.ellipse(s * .1, 0, s * .16, s * .11, 0, 0, TAU); cx.fill();
    cx.fillStyle = css(mix(col, C.e, .35));
    [1, -1].forEach(function (sg) { cx.beginPath(); cx.arc(s * .3, sg * s * .075, s * .095, 0, TAU); cx.fill(); });
    cx.fillStyle = css([255, 255, 255], .9);
    [1, -1].forEach(function (sg) { cx.beginPath(); cx.arc(s * .33, sg * s * .09, s * .034, 0, TAU); cx.fill(); });
    cx.restore();
  }

  // Casey peeks over the stones at the bank, dabs the water once, and ducks back.
  var cimg = null, CK = [[0, 0, 0, 0], [1.1, .62, 0, 0], [1.6, .62, .1, 0], [2.3, .62, .1, 0], [2.6, .86, .02, -.08], [3, .78, 0, -.03], [3.9, .78, -.05, 0], [4.8, 0, 0, 0]];
  function peek() {
    if (!cimg) { cimg = new Image(); cimg.src = '/assets/pond/casey-sit.webp'; }
    if (rm.matches || !C.p) return true;
    if (!rocks.length || !cimg.complete || !cimg.naturalWidth) return false;
    casey = { t: clock, dab: false };
    return true;
  }
  function drawCasey(now) {
    var e = (now - casey.t) / 1000, i = 1, k = rocks[0], S = k.r * 1.25, u, q, p, h, a, dx;
    if (e >= CK[CK.length - 1][0]) return void (casey = null);
    while (CK[i][0] < e) i++;
    q = CK[i - 1]; p = CK[i]; u = (e - q[0]) / (p[0] - q[0]); u = u * u * (3 - 2 * u);
    h = q[1] + (p[1] - q[1]) * u; a = q[2] + (p[2] - q[2]) * u; dx = q[3] + (p[3] - q[3]) * u;
    var x = k.x - k.r * .3 + dx * S, pts = casey.pts || (casey.pts = rockPts(k, k.x, k.y)), ry = rim(pts, x, k.y), y = ry + S * (.08 - h * .85), j;
    if (!casey.dab && e > 2.55) {
      casey.dab = true;
      var wx = x - S * .55, wy = ry + k.r * .45;
      ring(wx, wy, 40, 1500, now); scare(wx, wy, 160);
      fish.forEach(function (f) { if (Math.hypot(f.j[0][0] - wx, f.j[0][1] - wy) < Math.max(W, H) * .3) { startle(f, now); f.flee = 1.1; f.fx = wx; f.fy = wy; } });
    }
    cx.save();
    cx.beginPath(); cx.moveTo(x - S * .55, ry - S * 1.2); cx.lineTo(x + S * .55, ry - S * 1.2);
    for (j = 0; j <= 16; j++) { var X = x + S * (.55 - j * .0688); cx.lineTo(X, rim(pts, X, k.y)); }
    cx.closePath(); cx.clip();
    cx.translate(x, y + S * .55); cx.rotate(a);
    cx.drawImage(cimg, -S / 2, -S * .55, S, S);
    cx.restore();
  }

  function startle(f, now) {
    if (f.flee > 0 || f.z > .3) return;
    var tp = f.j[N - 2]; ring(tp[0], tp[1], f.L * .3, 1100, now, .7); splash(tp[0], tp[1], now);
  }

  function gold() {
    var f = fish.filter(function (q) { return q.z < .3; })[0] || fish[0];
    if (!f || f.gold) return;
    fish.forEach(function (q) { if (q.gold) { q.gold = false; tint(q); } });
    f.gold = true; f.spots = []; tint(f); redraw(); cv.dataset.gold = '1';
  }

  function found(f, x, y) {
    var now = performance.now();
    if (now - lastGold < 4000) return;
    lastGold = now; f.joy = 1.4;
    if (window.toast) window.toast(t('pond.gold', 'You found the golden koi. It swims here on about one visit in 30.'));
  }

  function ripple(r, age) { return 2 + r.r * (1 - Math.pow(1 - Math.min(1, age / r.life), 2.4)); }

  // The drawn spine adds a swimming wave that grows toward the tail.
  function pose(f) {
    var j = f.j, Q = [], k, amp = f.L * (.016 + .022 * Math.min(1, f.v / f.cruise)) * (f.joy > 0 ? 2 : 1) * (f.T ? .25 : 1);
    for (k = 0; k < N; k++) {
      var n = j[Math.min(k + 1, N - 1)], b = j[Math.max(k - 1, 0)], g = Math.atan2(b[1] - n[1], b[0] - n[0]), o = Math.sin(f.tp - k * .75) * amp * Math.pow(k / (N - 1), 1.6);
      Q.push([j[k][0] - Math.sin(g) * o, j[k][1] + Math.cos(g) * o, g]);
    }
    for (k = 0; k < N; k++) { var n2 = Q[Math.min(k + 1, N - 1)], b2 = Q[Math.max(k - 1, 0)]; Q[k][2] = Math.atan2(b2[1] - n2[1], b2[0] - n2[0]); }
    return Q;
  }

  function at(Q, L, u, c) {
    var s = Math.max(0, Math.min(N - 1.001, u * (N - 1))), i = Math.floor(s), v = s - i, a = Q[i], b = Q[i + 1];
    var g = a[2] + wrap(b[2] - a[2]) * v, w = (PF[i] + (PF[i + 1] - PF[i]) * v) * L, h = w * c;
    return [a[0] + (b[0] - a[0]) * v - Math.sin(g) * h, a[1] + (b[1] - a[1]) * v + Math.cos(g) * h, g, w];
  }

  function outline(f, Q) {
    PF = f.P;
    var L = f.L, l = [], r = [], k, h = Q[0], ca = Math.cos(h[2]), sa = Math.sin(h[2]), hw = PF[0] * L, nl = hw * .95;
    for (k = 0; k < N; k++) {
      var w = PF[k] * L, q = Q[k], s = Math.sin(q[2]), c = Math.cos(q[2]);
      l.push([q[0] - s * w, q[1] + c * w]); r.push([q[0] + s * w, q[1] - c * w]);
    }
    var nx = h[0] + ca * nl, ny = h[1] + sa * nl, b = new Path2D(), e = Q[N - 1];
    b.moveTo(r[N - 1][0], r[N - 1][1]);
    for (k = N - 1; k > 0; k--) b.quadraticCurveTo(r[k][0], r[k][1], (r[k][0] + r[k - 1][0]) / 2, (r[k][1] + r[k - 1][1]) / 2);
    b.lineTo(r[0][0], r[0][1]);
    b.bezierCurveTo(r[0][0] + ca * nl * .6, r[0][1] + sa * nl * .6, nx + sa * hw * .6, ny - ca * hw * .6, nx, ny);
    b.bezierCurveTo(nx - sa * hw * .6, ny + ca * hw * .6, l[0][0] + ca * nl * .6, l[0][1] + sa * nl * .6, l[0][0], l[0][1]);
    for (k = 1; k < N; k++) b.quadraticCurveTo(l[k - 1][0], l[k - 1][1], (l[k - 1][0] + l[k][0]) / 2, (l[k - 1][1] + l[k][1]) / 2);
    b.lineTo(l[N - 1][0], l[N - 1][1]);
    b.quadraticCurveTo(e[0] - Math.cos(e[2]) * PF[N - 1] * L, e[1] - Math.sin(e[2]) * PF[N - 1] * L, r[N - 1][0], r[N - 1][1]);
    return b;
  }

  // A pectoral or pelvic fin: a translucent paddle with rays.
  function fin(f, x, y, ang, fl, fw) {
    cx.save(); cx.translate(x, y); cx.rotate(ang);
    cx.beginPath(); cx.moveTo(0, -fw * .14);
    cx.bezierCurveTo(fl * .3, -fw * .2, fl * .55, -fw * .62, fl * .82, -fw * .52);
    cx.bezierCurveTo(fl * 1.06, -fw * .42, fl * 1.06, fw * .42, fl * .82, fw * .52);
    cx.bezierCurveTo(fl * .55, fw * .62, fl * .3, fw * .2, 0, fw * .14);
    cx.closePath();
    cx.globalAlpha = C.shade ? .75 : .42; cx.fillStyle = f.cf; cx.fill();
    ray(f); cx.beginPath();
    for (var r = -2; r <= 2; r++) { cx.moveTo(fl * .04, 0); cx.quadraticCurveTo(fl * .5, r * fw * .12, fl * .97, r * fw * .2); }
    cx.stroke(); cx.restore(); cx.globalAlpha = 1;
  }

  // Light water needs a fin edge; dark water reads the fill alone.
  function ray(f) {
    if (C.shade) { cx.globalAlpha = .22; cx.strokeStyle = f.ce; cx.lineWidth = .7; cx.stroke(); }
    cx.lineWidth = .6; cx.strokeStyle = C.shade ? f.ce : f.cb; cx.globalAlpha = C.shade ? .1 : .5;
  }

  // A long butterfly tail with two lobes, bent by the spring and the swimming wave.
  function tail(f, off) {
    var e = f.Q[N - 1], L = f.L, tl = L * (f.long ? .68 : f.gf ? .66 : .46), w0 = PF[N - 1] * L, sw = Math.sin(f.tp - N * .75) * (.16 + .16 * Math.min(1, f.v / f.cruise)) * (f.joy > 0 ? 1.6 : 1);
    var bend = Math.max(-.9, Math.min(.9, wrap(f.ta - e[2]) * 1.4 + sw));
    cx.save(); cx.translate(e[0], e[1]); cx.rotate(e[2] + PI + off); cx.transform(1, -bend * .6, 0, 1, 0, 0);
    cx.beginPath(); cx.moveTo(-w0 * .6, -w0 * .9);
    cx.bezierCurveTo(tl * .3, -w0 * 1.8, tl * .62, -tl * .46, tl * .9, -tl * .5);
    cx.quadraticCurveTo(tl * 1.08, -tl * .5, tl * 1.02, -tl * .34);
    cx.bezierCurveTo(tl * .9, -tl * .18, tl * .72, -tl * .06, tl * .7, 0);
    cx.bezierCurveTo(tl * .72, tl * .06, tl * .9, tl * .18, tl * 1.02, tl * .34);
    cx.quadraticCurveTo(tl * 1.08, tl * .5, tl * .9, tl * .5);
    cx.bezierCurveTo(tl * .62, tl * .46, tl * .3, w0 * 1.8, -w0 * .6, w0 * .9);
    cx.closePath();
    var gr = cx.createLinearGradient(0, 0, tl, 0);
    gr.addColorStop(0, f.cb); gr.addColorStop(.35, f.cf.replace(/[\d.]+\)$/, '.6)')); gr.addColorStop(1, f.cf.replace(/[\d.]+\)$/, '.3)'));
    cx.globalAlpha = .9; cx.fillStyle = gr; cx.fill();
    ray(f); cx.beginPath();
    for (var k = -3; k <= 3; k++) { var y = k / 3, x = 1.02 - .4 * (1 - Math.abs(y)); cx.moveTo(0, k * w0 * .2); cx.quadraticCurveTo(tl * x * .5, y * tl * .2, tl * x, y * tl * .5); }
    cx.stroke(); cx.restore(); cx.globalAlpha = 1;
  }

  function koi(f) {
    PF = f.P;
    var Q = f.Q, b = f.B, L = f.L, sp = Math.min(1, f.v / (2 * f.cruise)), base = 1.1 - .55 * sp, amp = .38 - .26 * sp, k;
    [1, -1].forEach(function (sg) {
      var p = at(Q, L, .55, .85 * sg);
      fin(f, p[0], p[1], p[2] + PI - sg * (.7 + .1 * Math.sin(f.fp * .8 + sg)), L * .13, L * .07);
      p = at(Q, L, .2, .9 * sg);
      fin(f, p[0], p[1], p[2] + PI - sg * (base + amp * Math.sin(f.fp + (sg > 0 ? 0 : .9))), L * (f.long ? .42 : .26), L * (f.long ? .2 : .16));
    });
    if (f.gf) { tail(f, .32); tail(f, -.32); } else tail(f, 0);
    cx.fillStyle = f.cb; cx.fill(b);
    cx.save(); cx.clip(b);
    f.spots.forEach(function (s) {
      var p = at(Q, L, s[0], s[1]), r = p[3] * s[2] * 1.15, col = s[3] === 'a' ? f.ca : f.ce;
      cx.save(); cx.translate(p[0], p[1]); cx.rotate(p[2]); cx.scale(1.5, 1);
      var gr = cx.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, col); gr.addColorStop(.68, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      cx.fillStyle = gr; cx.beginPath(); cx.arc(0, 0, r, 0, TAU); cx.fill(); cx.restore();
    });
    if (L > 30) {
      cx.strokeStyle = f.ce; cx.globalAlpha = f.asagi ? .2 : .055; cx.lineWidth = .7; cx.beginPath();
      for (var u = .12; u < .84; u += .065) for (var c = -.66; c <= .67; c += .33) {
        var sc = at(Q, L, u + (Math.round(c * 3) % 2 ? .032 : 0), c), sr = sc[3] * .3;
        cx.moveTo(sc[0] + Math.cos(sc[2] + PI * .5) * sr, sc[1] + Math.sin(sc[2] + PI * .5) * sr); cx.arc(sc[0], sc[1], sr, sc[2] + PI * .5, sc[2] + PI * 1.5);
      }
      cx.stroke(); cx.globalAlpha = 1;
    }
    var g1 = at(Q, L, .14, .9), g2 = at(Q, L, .14, -.9), g3 = at(Q, L, .2, 0);
    cx.strokeStyle = f.ce; cx.globalAlpha = .16; cx.lineWidth = Math.max(.7, L * .01); cx.beginPath(); cx.moveTo(g1[0], g1[1]); cx.quadraticCurveTo(g3[0], g3[1], g2[0], g2[1]); cx.stroke(); cx.globalAlpha = 1;
    // Darker flanks and a sheen down the back make the body read as round.
    cx.strokeStyle = f.ce; cx.globalAlpha = .1; cx.lineWidth = L * .12; cx.stroke(b);
    cx.globalAlpha = .14; cx.lineWidth = L * .05; cx.stroke(b);
    cx.globalAlpha = .2; cx.strokeStyle = f.cb; cx.lineWidth = L * .035; cx.beginPath();
    for (k = 0; k <= 8; k++) { var d = at(Q, L, .06 + k * .08, 0); if (k) cx.lineTo(d[0], d[1]); else cx.moveTo(d[0], d[1]); }
    cx.stroke();
    var hg = at(Q, L, .12, 0), gx = hg[0] - hg[3] * .35, gy = hg[1] - hg[3] * .45, gg = cx.createRadialGradient(gx, gy, 0, gx, gy, hg[3] * .8);
    gg.addColorStop(0, css([255, 255, 255], .3)); gg.addColorStop(1, css([255, 255, 255], 0));
    cx.globalAlpha = 1; cx.fillStyle = gg; cx.fillRect(gx - hg[3], gy - hg[3], hg[3] * 2, hg[3] * 2);
    cx.restore(); cx.globalAlpha = 1;
    if (C.shade) { cx.globalAlpha = .3; cx.strokeStyle = f.ce; cx.lineWidth = .8; cx.stroke(b); }
    if (f.gold) for (k = 0; k < 3; k++) {
      var g0 = at(Q, L, .15 + k * .24, (k - 1) * .4), sz = L * .035 * (.5 + .5 * Math.sin(clock / 260 + k * 2.1));
      cx.globalAlpha = .95; cx.fillStyle = css(mix(C.gold, [255, 255, 255], .85)); cx.strokeStyle = f.ce; cx.lineWidth = .5;
      cx.beginPath(); cx.moveTo(g0[0], g0[1] - sz * 2); cx.lineTo(g0[0] + sz * .5, g0[1]); cx.lineTo(g0[0], g0[1] + sz * 2); cx.lineTo(g0[0] - sz * .5, g0[1]); cx.closePath();
      cx.moveTo(g0[0] - sz * 2, g0[1]); cx.lineTo(g0[0], g0[1] + sz * .5); cx.lineTo(g0[0] + sz * 2, g0[1]); cx.lineTo(g0[0], g0[1] - sz * .5); cx.closePath(); cx.fill(); cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.globalAlpha = .22; cx.strokeStyle = f.ce; cx.lineWidth = Math.max(1, L * .018); cx.beginPath();
    for (k = 0; k <= 5; k++) { var dd = at(Q, L, .3 + k * .065, 0); if (k) cx.lineTo(dd[0], dd[1]); else cx.moveTo(dd[0], dd[1]); }
    cx.stroke(); cx.globalAlpha = 1;
    var h = Q[0], ca = Math.cos(h[2]), sa = Math.sin(h[2]), hw = PF[0] * L, nl = hw * .95, er = Math.max(1.6, L * .027) * (f.gf ? 1.3 : 1);
    if (C.f !== C.b) {
      cx.fillStyle = css(C.f, .32);
      [1, -1].forEach(function (sg) { var bp = at(Q, L, .1, .6 * sg); cx.beginPath(); cx.ellipse(bp[0], bp[1], L * .032, L * .02, bp[2], 0, TAU); cx.fill(); });
    }
    [1, -1].forEach(function (sg) {
      // Eyes sit proud of the head: a pale rim, a dark pupil, a glint.
      var ex = h[0] + ca * nl * .12 - sa * hw * .8 * sg, ey = h[1] + sa * nl * .12 + ca * hw * .8 * sg;
      cx.fillStyle = css(mix(f.gf ? C.a : C.b, C.e, .3)); cx.beginPath(); cx.arc(ex, ey, er * 1.4, 0, TAU); cx.fill();
      cx.fillStyle = f.ce; cx.beginPath(); cx.arc(ex, ey, er, 0, TAU); cx.fill();
      cx.fillStyle = css(C.b, .9); cx.beginPath(); cx.arc(ex + ca * er * .32 - sa * er * .28 * sg, ey + sa * er * .32 + ca * er * .28 * sg, er * .44, 0, TAU); cx.fill();
      if (f.gf) return;
      var mx = h[0] + ca * nl * .85 - sa * hw * .3 * sg, my = h[1] + sa * nl * .85 + ca * hw * .3 * sg, reach = L * .06 + Math.sin(f.tp * .7 + sg) * L * .01;
      cx.globalAlpha = .45; cx.strokeStyle = f.ce; cx.lineWidth = .7; cx.beginPath(); cx.moveTo(mx, my);
      cx.quadraticCurveTo(mx + ca * L * .04 - sa * L * .015 * sg, my + sa * L * .04 + ca * L * .015 * sg, mx + ca * L * .025 - sa * reach * sg, my + sa * L * .025 + ca * reach * sg);
      cx.stroke(); cx.globalAlpha = 1;
    });
    if (f.near || f.gape > 0) {
      var gp = f.gape > 0, mr = L * (gp ? .024 : .016) * (gp ? 1 : .45 + .55 * Math.abs(Math.sin(f.nib * 9)));
      cx.strokeStyle = cx.fillStyle = f.ce; cx.lineWidth = .9; cx.beginPath();
      cx.ellipse(h[0] + ca * nl * .9, h[1] + sa * nl * .9, mr * .8, mr, h[2], 0, TAU); if (gp) cx.fill(); else cx.stroke();
    }
  }

  // Still shapes are drawn once into a small canvas, then stamped each frame.
  function sprite(o, R, paint) {
    if (o.sg === gen) return o.spr;
    var c = o.spr || document.createElement('canvas'), main = cx;
    c.width = c.height = Math.ceil(R * 2 * DPR);
    cx = c.getContext('2d'); cx.setTransform(DPR, 0, 0, DPR, R * DPR, R * DPR); cx.lineJoin = cx.lineCap = 'round';
    paint(); cx = main; o.spr = c; o.sg = gen;
    return c;
  }

  function stamp(img, R, x, y, a, k) {
    cx.setTransform(DPR * Math.cos(a) * k, DPR * Math.sin(a) * k, -DPR * Math.sin(a) * k, DPR * Math.cos(a) * k, x * DPR, y * DPR);
    cx.drawImage(img, -R, -R, R * 2, R * 2);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function shape(p, x, y, r, a) {
    var P = new Path2D(), k;
    if (p.lotus) {
      // Lotus leaves are whole, with a soft wavy rim.
      for (k = 0; k <= 40; k++) { var q = a + k * TAU / 40, rr = r * (1 + .035 * Math.sin((q - a) * 7 + p.ph0)); P[k ? 'lineTo' : 'moveTo'](x + Math.cos(q) * rr, y + Math.sin(q) * rr); }
      P.closePath(); return P;
    }
    P.moveTo(x, y); P.arc(x, y, r, a + .13, a + TAU - .13); P.closePath();
    return P;
  }

  function padPath(p) { var s = 1 + p.b * .04; return shape(p, p.x, p.y, p.r * s, p.rot + p.b * .04); }

  function pad(p) {
    var R = p.r * 1.1 + 4, r = p.r, lit = lum(C.g) >= lum(C.i), Lt = lit ? C.g : C.i, Dk = lit ? C.i : C.g, g, ua = useArt();
    if (C.p) {
      cx.save(); cx.translate(.9, 1.4); cx.fillStyle = css(mix(C.p, Dk, .45), .5);
      if (ua) { cx.beginPath(); cx.arc(p.x, p.y, r * (1 + p.b * .04) * .96, 0, TAU); cx.fill(); }
      else cx.fill(p.P);
      cx.restore();
    }
    stamp(sprite(p, R, function () { padArt(p); }), R, p.x, p.y, p.rot + p.b * .04, 1 + p.b * .04);
    if (!C.p || ua) return;
    // Light stays at the upper left while the pad turns.
    g = cx.createLinearGradient(p.x - r * .8, p.y - r * .8, p.x + r * .8, p.y + r * .8);
    g.addColorStop(0, css(Lt, .2)); g.addColorStop(.45, css(Lt, 0)); g.addColorStop(1, css(Dk, .12));
    cx.fillStyle = g; cx.fill(p.P);
    g = cx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
    g.addColorStop(0, css(mix(C.p, Lt, .55), .9)); g.addColorStop(.5, css(mix(C.p, Lt, .2), .4)); g.addColorStop(1, css(mix(C.p, Dk, .4), .6));
    cx.strokeStyle = g; cx.lineWidth = 1.3; cx.stroke(p.P);
  }

  function padArt(p0) {
    var p = { x: 0, y: 0, r: p0.r, lotus: p0.lotus, bloom: p0.bloom, ph0: p0.ph0, dew: p0.dew }, P = shape(p, 0, 0, p.r, 0), a = 0, r = p.r, k;
    var fill = C.p ? mix(C.p, C.g, C.shade ? .1 : .3) : C.g, rim = C.p ? mix(C.p, C.e, .4) : C.i;
    if (useArt()) {
      var pi = Math.abs(Math.round((p.ph0 || 0) * 19 + r * 3)) % ART.pads.length;
      var tp = tintArt('p' + pi, ART.pads[pi], mix(fill, [255, 255, 255], C.shade ? .08 : .04));
      cx.drawImage(tp, -r * 1.04, -r * 1.04, r * 2.08, r * 2.08);
      if (p.dew) {
        cx.fillStyle = css(mix(fill, C.e, .12)); cx.beginPath(); cx.arc(r * .38, -r * .3, r * .09, 0, TAU); cx.fill();
        cx.fillStyle = css([255, 255, 255], .85); cx.beginPath(); cx.arc(r * .36, -r * .33, r * .035, 0, TAU); cx.fill();
      }
      if (!p.bloom) return;
      var tb = tintArt('pb', ART.blooms[2], mix(C.f, [255, 255, 255], .16));
      cx.save(); cx.translate(-r * .2, 0);
      cx.drawImage(tb, -r * .56, -r * .56, r * 1.12, r * 1.12);
      cx.globalAlpha = .72; cx.fillStyle = css(C.y); cx.beginPath(); cx.arc(0, 0, r * .09, 0, TAU); cx.fill();
      cx.restore(); cx.globalAlpha = 1;
      return;
    }
    var gr = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    gr.addColorStop(0, css(mix(fill, C.b, .12))); gr.addColorStop(.7, css(fill)); gr.addColorStop(1, css(mix(fill, C.e, .18)));
    cx.fillStyle = C.p ? gr : css(fill); cx.fill(P);
    cx.strokeStyle = css(rim); cx.globalAlpha = C.p ? .55 : .7; cx.lineWidth = 1.2; cx.stroke(P);
    var vg = cx.createRadialGradient(0, 0, r * .1, 0, 0, r * .95);
    vg.addColorStop(0, css(mix(fill, C.e, .3), .6)); vg.addColorStop(1, css(mix(fill, C.e, .3), .05));
    cx.strokeStyle = C.p ? vg : css(C.i); cx.globalAlpha = C.p ? 1 : .35; cx.lineWidth = .8; cx.beginPath();
    if (p.lotus) {
      for (k = 0; k < 15; k++) { var v = a + k * TAU / 15; cx.moveTo(p.x + Math.cos(v) * r * .14, p.y + Math.sin(v) * r * .14); cx.lineTo(p.x + Math.cos(v) * r * .92, p.y + Math.sin(v) * r * .92); }
      cx.moveTo(p.x + r * .14, p.y); cx.arc(p.x, p.y, r * .14, 0, TAU);
    } else for (k = 1; k < 12; k++) { var q = a + .13 + k * (TAU - .26) / 12, bw = (k % 2 ? .07 : -.05); cx.moveTo(p.x, p.y); cx.quadraticCurveTo(p.x + Math.cos(q + bw) * r * .5, p.y + Math.sin(q + bw) * r * .5, p.x + Math.cos(q) * r * .9, p.y + Math.sin(q) * r * .9); }
    cx.stroke(); cx.globalAlpha = 1;
    if (p.dew) {
      // A bead of water with a glint.
      cx.fillStyle = css(mix(fill, C.e, .12)); cx.beginPath(); cx.arc(r * .38, -r * .3, r * .09, 0, TAU); cx.fill();
      cx.fillStyle = css([255, 255, 255], .85); cx.beginPath(); cx.arc(r * .36, -r * .33, r * .035, 0, TAU); cx.fill();
    }
    if (!p.bloom) return;
    cx.save(); cx.translate(p.x - Math.cos(a) * r * .2, p.y - Math.sin(a) * r * .2); cx.rotate(a);
    [[8, .5, 1], [6, .34, .75]].forEach(function (L, n) {
      cx.fillStyle = css(n ? mix(C.f, C.b, .35) : C.f);
      for (k = 0; k < L[0]; k++) {
        cx.rotate(TAU / L[0]); cx.beginPath(); cx.ellipse(r * L[1] * .5, 0, r * L[1] * .5, r * .11 * L[2], 0, 0, TAU); cx.fill();
      }
      cx.rotate(TAU / 16);
    });
    cx.globalAlpha = .9; cx.fillStyle = css(C.y); cx.beginPath(); cx.arc(0, 0, r * .08, 0, TAU); cx.fill();
    cx.restore(); cx.globalAlpha = 1;
  }

  function rockPts(k, x, y) {
    var out = [], i, a, r, ca = Math.cos(k.a), sa = Math.sin(k.a), u, v;
    for (i = 0; i <= 48; i++) {
      a = i * TAU / 48; r = k.r * (1 + .05 * Math.sin(2 * a + k.n[0]) + .035 * Math.sin(3 * a + k.n[1]) + .015 * Math.sin(5 * a + k.n[2]));
      u = Math.cos(a) * r; v = Math.sin(a) * r * k.e; out.push([x + u * ca - v * sa, y + u * sa + v * ca]);
    }
    return out;
  }
  function rockPath(k, x, y) {
    var P = new Path2D();
    rockPts(k, x, y).forEach(function (q, i) { P[i ? 'lineTo' : 'moveTo'](q[0], q[1]); });
    P.closePath(); return P;
  }
  // The stone's upper edge at x: what sits behind it shows only above this line.
  function rim(pts, x, y0) {
    var y = y0, i, a, b;
    for (i = 1; i < pts.length; i++) { a = pts[i - 1]; b = pts[i]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) y = Math.min(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); }
    return y;
  }
  function blob(x, y, r, col, a) {
    var g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0));
    cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // River stones lit from the upper left: wet at the waterline, moss on top, light thrown back by the water.
  function rocksArt() {
    var lit = lum(C.g) >= lum(C.i), Lt = lit ? C.g : C.i, Dk = lit ? C.i : C.g, st = mix(C.g, C.i, lit ? .34 : .4), hl = mix(st, Lt, .38), dk = mix(st, Dk, .42);
    var mo = C.p ? mix(mix(C.p, st, .45), Dk, .2) : st, rs = rocks.slice().sort(function (a, b) { return a.y - b.y; });
    rs.forEach(function (k) {
      var P = rockPath(k, k.x - rk.x, k.y - rk.y);
      [[7, .12], [4.5, .2], [2, .32]].forEach(function (q) { cx.strokeStyle = css(Lt, q[1] * (lit ? 1 : .35)); cx.lineWidth = q[0]; cx.stroke(P); });
    });
    rs.forEach(function (k) {
      var x = k.x - rk.x, y = k.y - rk.y, r = k.r, P = rockPath(k, x, y), i, g;
      cx.save(); cx.shadowColor = css(Dk, lit ? .28 : .6); cx.shadowBlur = 10 * DPR; cx.shadowOffsetX = 4 * DPR; cx.shadowOffsetY = 8 * DPR;
      cx.fillStyle = css(C.p ? st : C.g); cx.fill(P); cx.restore();
      if (!C.p) { cx.strokeStyle = css(C.i); cx.lineWidth = 1.2; cx.stroke(P); return; }
      cx.save(); cx.clip(P);
      g = cx.createRadialGradient(x - r * .35, y - r * .4 * k.e, r * .05, x + r * .1, y + r * .1, r * 1.2);
      g.addColorStop(0, css(hl)); g.addColorStop(.5, css(st)); g.addColorStop(1, css(dk));
      cx.fillStyle = g; cx.fill(P);
      if (useArt()) {
        var sp = cx.createPattern(stoneTile(), 'repeat');
        if (sp) {
          cx.save(); cx.globalCompositeOperation = 'multiply'; cx.globalAlpha = lit ? .62 : .72;
          cx.fillStyle = sp; cx.fill(P); cx.restore();
        }
      } else {
        for (i = 0; i < 7; i++) blob(x + (Math.random() - .5) * r * 1.4, y + (Math.random() - .5) * r * k.e * 1.4, r * (.25 + Math.random() * .3), Math.random() < .5 ? hl : dk, .16);
      }
      blob(x + r * .55, y + r * .5 * k.e, r * .55, Lt, lit ? .2 : .08);
      g = cx.createLinearGradient(x, y + r * .15, x, y + r);
      g.addColorStop(0, css(Dk, 0)); g.addColorStop(1, css(Dk, lit ? .28 : .4)); cx.fillStyle = g; cx.fill(P);
      if (!useArt()) for (i = 0; i < r * 1.2; i++) { var a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r * .9; cx.fillStyle = css(Math.random() < .5 ? dk : hl, .22); cx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * k.e, .8, .8); }
      if (C.p && r > 14) {
        // Moss as a cushion along the top edge: the stone less a copy of itself shifted down.
        var cap = new Path2D(P); cap.addPath(rockPath(k, x - r * .06, y + r * .26 * k.e));
        cx.clip(cap, 'evenodd');
        g = cx.createLinearGradient(x, y - r * k.e, x, y - r * .4 * k.e);
        g.addColorStop(0, css(mix(mo, Lt, .22), .85)); g.addColorStop(1, css(mo, .7)); cx.fillStyle = g; cx.fill(P);
        for (i = 0; i < r * 3; i++) { var ma = Math.random() * TAU, md = r * (.6 + Math.random() * .45); cx.fillStyle = css(Math.random() < .5 ? mix(mo, Lt, .35) : mix(mo, Dk, .35), .55); cx.beginPath(); cx.arc(x + Math.cos(ma) * md, y + Math.sin(ma) * md * k.e, .5 + Math.random() * .9, 0, TAU); cx.fill(); }
      }
      cx.restore();
      cx.save(); cx.clip(P); blob(x - r * .38, y - r * .44 * k.e, r * .22, Lt, lit ? .4 : .16); cx.restore();
      cx.strokeStyle = css(dk, .45); cx.lineWidth = .7; cx.stroke(P);
    });
  }
  function drawRocks() { if (rocks.length) stamp(sprite(rk, rk.R, rocksArt), rk.R, rk.x, rk.y, 0, 1); }

  function where(o) { var p = o.p; return [p.x + o.dx, p.y + o.dy - p.b * 1.5]; }

  // A lotus from above: three rings of pointed petals round a seed pod.
  function flower(o, now) {
    var c = where(o), R = o.r + 3;
    stamp(sprite(o, R, function () { bloomArt(o); }), R, c[0], c[1], o.rot + Math.sin(now / 5200 + o.ph) * .05, 1 + .035 * Math.sin(now / 1900 + o.ph) + o.p.b * .03);
  }

  function bloomArt(o) {
    var r = o.r, open = 1, k, n;
    if (useArt()) {
      var bi = Math.abs(Math.round((o.ph || 0) * 13)) % ART.blooms.length;
      var tb = tintArt('fl' + bi, ART.blooms[bi], mix(C.f, [255, 255, 255], .15));
      cx.drawImage(tb, -r * 1.06, -r * 1.06, r * 2.12, r * 2.12);
      cx.globalAlpha = .72; cx.fillStyle = css(mix(C.y, C.p, .25));
      cx.beginPath(); cx.arc(0, 0, r * .18, 0, TAU); cx.fill();
      cx.globalAlpha = 1;
      return;
    }
    var rim = css(mix(C.f, C.e, .45)), mono = !C.p;
    cx.save();
    [[9, 1, .4, .1], [7, .78, .42, .32], [5, .54, .46, .55]].forEach(function (R, i) {
      var len = r * R[1] * (i ? open : 1), wid = len * R[2];
      cx.fillStyle = css(mix(C.f, mono ? C.g : [255, 255, 255], mono ? 0 : R[3]));
      cx.strokeStyle = rim; cx.lineWidth = .8;
      for (k = 0; k < R[0]; k++) {
        cx.rotate(TAU / R[0]); cx.beginPath(); cx.moveTo(0, 0);
        cx.quadraticCurveTo(len * .45, -wid, len, 0); cx.quadraticCurveTo(len * .45, wid, 0, 0);
        cx.globalAlpha = .96; cx.fill(); cx.globalAlpha = .5; cx.stroke();
        cx.globalAlpha = .22; cx.beginPath(); cx.moveTo(len * .15, 0); cx.lineTo(len * .85, 0); cx.stroke();
      }
      cx.rotate(PI / R[0]);
    });
    cx.globalAlpha = 1; cx.fillStyle = css(mono ? C.g : mix(C.y, C.p, .35)); cx.strokeStyle = rim;
    cx.beginPath(); cx.arc(0, 0, r * .2, 0, TAU); cx.fill(); cx.stroke();
    cx.fillStyle = css(C.e); cx.globalAlpha = .35;
    for (k = 0, n = 7; k < n; k++) { var v = k * TAU / n; cx.beginPath(); cx.arc(Math.cos(v) * r * .11, Math.sin(v) * r * .11, r * .028, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.restore();
  }

  function drawWeed() {
    if (!weed.length) return;
    var mono = !C.p, base = mono ? C.i : mix(C.p, C.b, C.shade ? .18 : .3);
    cx.fillStyle = css(base); cx.globalAlpha = mono ? .3 : .9; cx.beginPath();
    weed.forEach(function (o) { cx.moveTo(o.x + o.r, o.y); cx.ellipse(o.x, o.y, o.r, o.r * .72, o.a, 0, TAU); });
    cx.fill();
    if (!mono) { cx.globalAlpha = .45; cx.strokeStyle = css(mix(C.p, C.e, .4)); cx.lineWidth = .5; cx.stroke(); }
    cx.globalAlpha = 1;
  }

  // Water lettuce rosettes, and four-leaf water clover.
  function drawPlants() {
    var mono = !C.p, leaf = mono ? C.g : mix(C.p, C.b, .32), deep = mono ? C.g : mix(C.p, C.e, .12), rib = css(mono ? C.i : mix(C.p, C.e, .45));
    plants.forEach(function (o) {
      var R = o.r * 1.1 + 2;
      stamp(sprite(o, R, function () { plantArt(o, leaf, deep, rib, mono); }), R, o.x, o.y, o.a, 1);
    });
  }

  function plantArt(o, leaf, deep, rib, mono) {
    [o].forEach(function (o) {
      var r = o.r, k, n = o.c ? 4 : o.n;
      cx.save();
      cx.fillStyle = css(o.c ? deep : leaf); cx.strokeStyle = rib; cx.lineWidth = .7;
      for (k = 0; k < n; k++) {
        cx.rotate(TAU / n); cx.beginPath();
        if (o.c) { cx.moveTo(0, 0); cx.arc(0, 0, r, -.62, .62); cx.closePath(); }
        else { cx.moveTo(0, 0); cx.bezierCurveTo(r * .35, -r * .5, r * 1.05, -r * .55, r, 0); cx.bezierCurveTo(r * 1.05, r * .55, r * .35, r * .5, 0, 0); }
        cx.globalAlpha = mono ? 1 : .95; cx.fill(); cx.globalAlpha = mono ? .7 : .55; cx.stroke();
        if (!o.c) { cx.globalAlpha = .3; cx.beginPath(); cx.moveTo(r * .1, 0); cx.lineTo(r * .85, 0); cx.moveTo(r * .4, 0); cx.lineTo(r * .7, -r * .22); cx.moveTo(r * .4, 0); cx.lineTo(r * .7, r * .22); cx.stroke(); }
      }
      cx.restore();
    });
    cx.globalAlpha = 1;
  }

  function drawPetals(now) {
    var mono = C.f === C.b, ua = useArt();
    petals.forEach(function (o, idx) {
      var age = o.t > 0 ? now - o.t : 1e4, fall = Math.max(0, 1 - age / PETAL), s = o.s * (1 + fall * .6), hy = fall * 70;
      if (fall > 0) {
        cx.fillStyle = css(C.i, (1 - fall) * .18 + .04); cx.beginPath(); cx.ellipse(o.x + hy * .22, o.y + hy * .12, o.s * (1 + fall), o.s * .6 * (1 + fall), o.a, 0, TAU); cx.fill();
      }
      cx.save(); cx.translate(o.x + Math.sin(age * .005 + o.spin * 9) * 10 * fall, o.y - hy); cx.rotate(o.a + Math.sin(age * .007) * .8 * fall);
      cx.globalAlpha = Math.min(1, age / 400) * .92;
      if (ua) {
        var pi = Math.abs(Math.round(o.spin * 47 + idx)) % ART.petals.length;
        var pt = tintArt('pt' + pi, ART.petals[pi], mix(C.f, [255, 255, 255], .22));
        cx.drawImage(pt, -s * 1.15, -s * 1.15, s * 2.3, s * 2.3);
      } else {
        cx.fillStyle = css(mix(C.f, mono ? C.g : [255, 255, 255], mono ? 0 : .25));
        cx.beginPath(); cx.moveTo(-s, 0); cx.bezierCurveTo(-s * .4, -s * .75, s * .6, -s * .6, s, 0); cx.bezierCurveTo(s * .6, s * .6, -s * .4, s * .75, -s, 0); cx.fill();
        cx.globalAlpha *= .5; cx.strokeStyle = css(mix(C.f, C.e, .45)); cx.lineWidth = .6; cx.stroke();
      }
      cx.restore();
    });
    cx.globalAlpha = 1;
  }

  function drawFry() {
    if (!fry.length) return;
    cx.fillStyle = css(mix(C.i, C.g, .55)); cx.globalAlpha = .75; cx.beginPath();
    fry.forEach(function (o) {
      var a = Math.atan2(o.vy, o.vx), dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, L = o.L, w = L * .17;
      var t = a + PI + Math.sin(o.ph) * .45, tx = Math.cos(t), ty = Math.sin(t), bx = o.x - dx * L * .32, by = o.y - dy * L * .32;
      cx.moveTo(o.x + dx * L * .5, o.y + dy * L * .5);
      cx.quadraticCurveTo(o.x + nx * w * 1.5 + dx * L * .1, o.y + ny * w * 1.5 + dy * L * .1, bx, by);
      cx.lineTo(bx + tx * L * .24 - ty * w * 1.3, by + ty * L * .24 + tx * w * 1.3);
      cx.lineTo(bx + tx * L * .14, by + ty * L * .14);
      cx.lineTo(bx + tx * L * .24 + ty * w * 1.3, by + ty * L * .24 - tx * w * 1.3);
      cx.lineTo(bx, by);
      cx.quadraticCurveTo(o.x - nx * w * 1.5 + dx * L * .1, o.y - ny * w * 1.5 + dy * L * .1, o.x + dx * L * .5, o.y + dy * L * .5);
    });
    cx.fill();
    cx.fillStyle = css(C.e); cx.globalAlpha = .55; cx.beginPath();
    fry.forEach(function (o) { var a = Math.atan2(o.vy, o.vx); cx.moveTo(o.x + Math.cos(a) * o.L * .3, o.y + Math.sin(a) * o.L * .3); cx.arc(o.x + Math.cos(a) * o.L * .3, o.y + Math.sin(a) * o.L * .3, .9, 0, TAU); });
    cx.fill(); cx.globalAlpha = 1;
  }


  // Light through rippled water: a tileable net, drawn twice drifting apart.
  function caustic() {
    var col = C.shade ? (C.fly !== C.i ? [255, 255, 255] : null) : C.p ? C.i : null;
    cau = null;
    if (!col) return;
    var n = 160, c = document.createElement('canvas'), g, im, Pt = [], k, x, y, sd = 11;
    c.width = c.height = n; g = c.getContext('2d'); im = g.createImageData(n, n);
    for (k = 0; k < 12; k++) { sd = (sd * 16807) % 2147483647; var a0 = sd / 2147483647; sd = (sd * 16807) % 2147483647; Pt.push([a0 * n, sd / 2147483647 * n]); }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      // Warping the grid bends the cell walls into caustic curves; whole periods keep it tileable.
      var d1 = 1e9, d2 = 1e9, ux = x + 7 * Math.sin(y / n * TAU * 2) + 4 * Math.sin(y / n * TAU * 3 + 1), uy = y + 7 * Math.sin(x / n * TAU * 2 + 2) + 4 * Math.sin(x / n * TAU * 3);
      for (k = 0; k < Pt.length; k++) {
        var dx = Math.abs(((ux - Pt[k][0]) % n + n) % n), dy = Math.abs(((uy - Pt[k][1]) % n + n) % n); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy);
        var d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      var e = Math.sqrt(d2) - Math.sqrt(d1), i4 = (y * n + x) * 4;
      im.data[i4] = col[0]; im.data[i4 + 1] = col[1]; im.data[i4 + 2] = col[2]; im.data[i4 + 3] = 255 * Math.exp(-e * e / 1.8);
    }
    g.putImageData(im, 0, 0);
    cau = cx.createPattern(c, 'repeat');
  }

  // A floor of rounded stones with dark seams and algae, sinking away toward the deep middle; baked once at half size.
  function pebbles() {
    floor = null;
    if (!C.p || !W) return;
    var c = document.createElement('canvas'), g = c.getContext('2d'), sd = 5, x, y, row = 0, r = function () { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    var tw = C.fly !== C.i ? C.fly : C.p, lt = lum(C.g) >= lum(C.i), cell = W < 600 ? 22 : 30, k, gr;
    var base = lt ? mix(C.g, mix(tw, C.e, .3), .11) : mix(C.g, mix(C.i, tw, .3), .11), hi = lt ? [255, 255, 255] : mix(C.g, C.i, .3), sh = lt ? mix(C.g, C.e, .24) : mix(C.g, [0, 0, 0], .5);
    var warm = lt ? mix(base, [196, 176, 146], .22) : mix(base, [120, 108, 92], .25), UL = -2.36;
    c.width = Math.ceil(W / 2); c.height = Math.ceil(H / 2); g.scale(.5, .5);
    g.fillStyle = css(sh, lt ? .4 : .55); g.fillRect(0, 0, W, H);
    for (y = -cell / 2; y < H + cell; y += cell * .86, row++) for (x = -cell / 2 + (row % 2) * cell / 2; x < W + cell; x += cell) {
      var sx = x + (r() - .5) * cell * .5, sy = y + (r() - .5) * cell * .5, rr = cell * (.32 + r() * .26) * (r() < .1 ? 1.5 : 1), e = .6 + r() * .35, a = r() * PI;
      g.fillStyle = css(sh, .55); g.beginPath(); g.ellipse(sx + 1.2, sy + 1.8, rr, rr * e, a, 0, TAU); g.fill();
      g.fillStyle = css(mix(r() < .35 ? warm : base, r() < .5 ? C.g : sh, r() * .4)); g.beginPath(); g.ellipse(sx, sy, rr, rr * e, a, 0, TAU); g.fill();
      g.lineWidth = 1.3; g.strokeStyle = css(hi, lt ? .4 : .3); g.beginPath(); g.ellipse(sx, sy, rr * .86, rr * e * .86, a, UL - a - .75, UL - a + .75); g.stroke();
      g.lineWidth = 1.6; g.strokeStyle = css(sh, .45); g.beginPath(); g.ellipse(sx, sy, rr * .9, rr * e * .9, a, UL + PI - a - .8, UL + PI - a + .8); g.stroke();
    }
    for (k = 0; k < 7; k++) {
      x = k % 2 ? W * (.85 + r() * .15) : W * r() * .2; y = H * (.1 + r() * .85);
      gr = g.createRadialGradient(x, y, 0, x, y, 60 + r() * 90); gr.addColorStop(0, css(mix(C.p, tw, .4), lt ? .22 : .18)); gr.addColorStop(1, css(C.p, 0));
      g.fillStyle = gr; g.fillRect(x - 160, y - 160, 320, 320);
    }
    // Deep water in the middle hides the floor; it shows near the banks.
    g.globalCompositeOperation = 'destination-out';
    gr = g.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, Math.max(W, H) * .62);
    gr.addColorStop(0, 'rgba(0,0,0,.82)'); gr.addColorStop(.55, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,.15)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    floor = c;
  }

  function water(now) {
    if (floor) cx.drawImage(floor, 0, 0, W, H);
    if (!cau || !cau.setTransform) return;
    var t = now / 1000, M = new DOMMatrix();
    cx.globalAlpha = C.shade ? .5 : .05; cx.fillStyle = cau;
    cau.setTransform(M.translate(t * 5, t * 3).scale(2)); cx.fillRect(0, 0, W, H);
    cau.setTransform(M.translate(-t * 4, t * 4.5).rotate(35).scale(2.6)); cx.fillRect(0, 0, W, H);
    cx.globalAlpha = 1;
  }

  // Koi near the top push a faint V of water from the nose.
  function wakes() {
    cx.strokeStyle = RC.hi; cx.lineWidth = 1.2;
    fish.forEach(function (f) {
      var sp = f.v / f.cruise, k = Math.min(1, (sp - .5) / 1.5) * (1 - f.z / .35);
      if (k <= 0 || f.T) return;
      var n = nose(f), a = f.a, L = f.L * (.5 + .4 * Math.min(1, sp / 3)), wob = Math.sin(clock / 160 + f.L) * .03;
      cx.globalAlpha = k * RC.ha * .5; cx.beginPath();
      [-1, 1].forEach(function (sg) {
        var b = a + PI + sg * (.36 + wob), mx = n[0] + Math.cos(b) * L * .5 + Math.cos(a + sg * PI / 2) * L * .04, my = n[1] + Math.sin(b) * L * .5 + Math.sin(a + sg * PI / 2) * L * .04;
        cx.moveTo(n[0], n[1]); cx.quadraticCurveTo(mx, my, n[0] + Math.cos(b - sg * .08) * L, n[1] + Math.sin(b - sg * .08) * L);
      });
      cx.stroke();
    });
    cx.globalAlpha = 1;
  }

  function shadows() {
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, sh.width, sh.height); sx.fillStyle = css(C.i);
    fish.forEach(function (f) { var o = 5 + 14 * (1 - f.z); sx.setTransform(SQ, 0, 0, SQ, o * .5 * SQ, o * SQ); sx.fill(f.B); });
    pads.forEach(function (p) { sx.setTransform(SQ, 0, 0, SQ, 9 * SQ, 16 * SQ); sx.fill(p.P); });
    sx.setTransform(SQ, 0, 0, SQ, 0, 0);
    lotus.forEach(function (o) { var c = where(o); sx.beginPath(); sx.arc(c[0] + 16, c[1] + 28, o.r * .9, 0, TAU); sx.fill(); });
    cx.globalAlpha = .13; cx.drawImage(sh, 0, 0, W, H); cx.globalAlpha = 1;
  }

  // GPU water where it runs: the colour themes, with motion allowed, until frames run long.
  function wet() { return !!(wv && !wv.lost && !wv.off && C.p && !rm.matches); }
  function wetLoad() {
    if (wl || !feed || rm.matches || !window.WebGL2RenderingContext) return;
    wl = 1;
    var s = document.createElement('script');
    s.src = '/assets/js/pond/koi-water.js';
    s.onload = function () {
      var g = document.createElement('canvas'), w;
      g.id = 'koi-water'; g.setAttribute('aria-hidden', 'true'); g.style.visibility = 'hidden';
      box.insertBefore(g, cv);
      w = window.koiWater && window.koiWater(g);
      if (!w) return void g.remove();
      gc = g; wv = w; uc = document.createElement('canvas'); ux = uc.getContext('2d');
      colours(); size();
    };
    document.head.appendChild(s);
  }

  function draw(now) {
    clock = now;
    var gl = wet(), rl = [];
    if (gc && gl !== wasGl) { wasGl = gl; gc.style.visibility = gl ? '' : 'hidden'; }
    cx = top; cx.clearRect(0, 0, W, H);
    if (gl) { cx = ux; cx.clearRect(0, 0, W, H); }
    cx.lineJoin = cx.lineCap = 'round';
    fish.forEach(function (f) { f.Q = pose(f); f.B = outline(f, f.Q); });
    pads.forEach(function (p) { p.P = padPath(p); });
    if (feed) water(now);
    if (C.shade) shadows();
    drawFry();
    fish.slice().sort(function (a, b) { return b.z - a.z; }).forEach(koi);
    if (gl && wv.sim) boats.forEach(function (b) { var sp = Math.hypot(b.vx, b.vy); if (sp > 15) wv.wake(b.x - b.vx / sp * b.s * .7, b.y - b.vy / sp * b.s * .7, Math.min(1, sp / 80) * .6); });
    if (gl && wv.sim) fish.forEach(function (f) { var k = Math.min(1, (f.v / f.cruise - .5) / 1.5) * (1 - f.z / .35), n; if (k > 0 && !f.T) { n = nose(f); wv.wake(n[0], n[1], k); } });
    else if (feed) wakes();
    // Faint sky on dark water says surface; light grounds get floor shadows instead.
    if (!C.shade) sky.forEach(function (g) {
      cx.save(); cx.translate(g.x, g.y); cx.scale(1, .32);
      var gr = cx.createRadialGradient(0, 0, 0, 0, 0, g.r);
      gr.addColorStop(0, css(C.i, .04)); gr.addColorStop(1, css(C.i, 0));
      cx.fillStyle = gr; cx.fillRect(-g.r, -g.r, g.r * 2, g.r * 2); cx.restore();
    });
    if (gl) { cx = top; cx.lineJoin = cx.lineCap = 'round'; }
    drawRocks();
    drawWeed();
    pads.forEach(pad);
    drawPlants();
    if (casey) drawCasey(now);
    lotus.forEach(function (o) { flower(o, now); });
    drawPetals(now);
    boats.forEach(boat);
    if (fly) dragonfly(fly);
    food = food.filter(function (p) { return p.on || now - p.t < 12000; });
    food.forEach(function (p) {
      var age = now - p.t;
      if (age < 0) return;
      // Pellets float a while, then soak and sink out of sight.
      // Thrown from above: big and apart from its shadow, then it lands and splashes.
      var fall = Math.max(0, 1 - age / FALL), sink = p.on ? 0 : Math.max(0, (age - 7000) / 5000), r = p.s * (1 - sink * .45) * (1 + fall * 1.5), y = p.y + Math.sin(now / 400 + p.x) * .6 - fall * 10, al = 1 - sink * .9;
      if (!fall && !p.land) land(p, now);
      if (C.shade) { cx.globalAlpha = .18 * al; cx.fillStyle = css(C.i); cx.beginPath(); cx.arc(p.x + 1.4 + fall * 9, p.y + 2.4 + fall * 16, p.s * (1 - sink * .45), 0, TAU); cx.fill(); }
      cx.globalAlpha = al; cx.fillStyle = css(mix(C.food, C.g, sink * .5));
      cx.beginPath(); cx.arc(p.x, y, r, 0, TAU); cx.fill();
      cx.globalAlpha = al * .7; cx.strokeStyle = css(mix(C.food, C.e, .55)); cx.lineWidth = .7; cx.stroke();
      cx.globalAlpha = al * (1 - sink) * .85; cx.fillStyle = css([255, 255, 255]); cx.beginPath(); cx.arc(p.x - r * .35, y - r * .38, r * .32, 0, TAU); cx.fill();
    });
    hearts = hearts.filter(function (o) { return now - o.t < 1300; });
    cx.fillStyle = css(C.f !== C.b ? C.f : C.a);
    hearts.forEach(function (o) {
      var p = (now - o.t) / 1300, z = 3.5 + 2.5 * Math.min(1, p * 5), x = o.x + Math.sin(p * 7) * 2, y = o.y - 6 - p * 20;
      cx.globalAlpha = (1 - p) * .9; cx.beginPath(); cx.moveTo(x, y + z * .4);
      cx.bezierCurveTo(x - z * 1.2, y - z * .3, x - z * .5, y - z * 1.1, x, y - z * .45);
      cx.bezierCurveTo(x + z * .5, y - z * 1.1, x + z * 1.2, y - z * .3, x, y + z * .4); cx.fill();
    });
    cx.globalAlpha = 1;
    bubbles = bubbles.filter(function (b) { return now - b.t < 1000; });
    cx.lineWidth = .8;
    bubbles.forEach(function (b) {
      var p = (now - b.t) / 1000, x, y, z;
      if (p < 0) return;
      x = b.x + Math.sin(p * 6 + b.x) * 1.5; y = b.y - p * 7; z = (b.r || 1.2) * (1 + p * 1.4);
      cx.globalAlpha = (1 - p) * .8; cx.strokeStyle = RC.lo; cx.beginPath(); cx.arc(x, y, z, 0, TAU); cx.stroke();
      cx.fillStyle = RC.hi; cx.globalAlpha = (1 - p) * RC.ha; cx.beginPath(); cx.arc(x - z * .35, y - z * .35, z * .3, 0, TAU); cx.fill();
    });
    glints = glints.filter(function (g) { return now - g.t < 650; });
    cx.fillStyle = RC.hi;
    glints.forEach(function (g) { var p = (now - g.t) / 650; cx.globalAlpha = Math.sin(p * PI) * Math.min(1, RC.ha * 2); cx.beginPath(); cx.arc(g.x + g.vx * p * .65, g.y + g.vy * p * .65, 1.1 * (1 - p * .4), 0, TAU); cx.fill(); });
    cx.globalAlpha = 1;
    drops = drops.filter(function (d) { return now - d.t < 420; });
    cx.fillStyle = RC.lo;
    drops.forEach(function (d) {
      var p = (now - d.t) / 420, o = d.v * Math.sqrt(p);
      cx.globalAlpha = (1 - p) * RC.la * 1.8; cx.beginPath(); cx.arc(d.x + Math.cos(d.a) * o, d.y + Math.sin(d.a) * o - Math.sin(p * PI) * 4, 1.3 * (1 - p * .5), 0, TAU); cx.fill();
    });
    rings = rings.filter(function (r) { return now - r.t < r.life; });
    // A lit crest over a shaded trough, breaking into arcs as it spreads.
    cx.lineCap = 'round';
    rings.forEach(function (r) {
      var age = now - r.t;
      if (age < 0) return;
      var p = age / r.life, rad = ripple(r, age), a = Math.pow(1 - p, 1.6) * Math.min(1, r.r / 40) * r.k, gap = .2 + p * .8, c, q;
      if (gl) return void rl.push([r.x, r.y, rad, a * .4]);
      if (rad < 3 || a < .01) return;
      cx.lineWidth = Math.max(.7, 1.7 * (1 - p));
      for (c = 0; c < 2; c++) {
        var rr = rad * (1 - c * .24), aa = a * (c ? .45 : 1);
        [[RC.hi, RC.ha, -.6, -1, 0], [RC.lo, RC.la, .6, 1, 1.3]].forEach(function (L) {
          cx.strokeStyle = L[0]; cx.globalAlpha = aa * L[1]; cx.beginPath();
          for (q = 0; q < 4; q++) {
            var a0 = r.ph + q * TAU / 4 + gap * .5 + Math.sin(r.ph * 3 + q) * .2, a1 = r.ph + (q + 1) * TAU / 4 - gap * .5, R = rr + L[4], x = r.x + L[2], y = r.y + L[3];
            cx.moveTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R); cx.arc(x, y, R, a0, a1);
          }
          cx.stroke();
        });
      }
    });
    cx.globalAlpha = 1;
    if (gl) wv.frame(uc, rl, fdt);
  }

  function frame(now) {
    // 120 Hz screens get 60 frames a second; the pond looks the same at half the work.
    if (now - last < 12) { raf = requestAnimationFrame(frame); return; }
    raf = 0;
    var gap = now - last || 0, dt = Math.min(.05, gap / 1000);
    last = now;
    // Food ages on the fish's clock, so slow devices still feed.
    if (gap > 50) food.forEach(function (p) { p.t += gap - 50; });
    ema += (dt - ema) * .05;
    // Long frames: first fewer pixels, then fewer fish.
    if (ema > .028) { if (++slow > 90) { slow = 0; if (wet()) wv.off = 1; else if (PX > 1e6) { PX /= 2; size(); } else if (fish.length > 4) { fish.pop(); fry.length = Math.max(0, fry.length - 4); weed.length = weed.length * .7 | 0; } } } else slow = 0;
    step(dt, now); fdt = dt; draw(now);
    tick();
  }

  function tick() {
    var go = want && seen && !document.hidden;
    if (!go) casey = null;
    if (go) wetLoad();
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function label() {
    var own = want ? btn.dataset.pause : btn.dataset.play;
    btn.classList.toggle('play', !want);
    if (own) return void (btn.textContent = own);
    btn.dataset.i18n = want ? 'pond.pause' : 'pond.play'; btn.textContent = t(btn.dataset.i18n, want ? 'Pause' : 'Play');
  }

  function size() {
    var r = box.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(PX / Math.max(1, r.width * r.height)));
    if (!r.width) return;
    var fresh = !W;
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    top.setTransform(dpr, 0, 0, dpr, 0, 0); DPR = dpr; gen++; if (feed && C.g) pebbles();
    if (wv) { uc.width = cv.width; uc.height = cv.height; ux.setTransform(dpr, 0, 0, dpr, 0, 0); wv.size(W, H, dpr); }
    sh.width = Math.ceil(W * SQ); sh.height = Math.ceil(H * SQ);
    if (fresh) {
      var n = +cv.dataset.fish || Math.max(WORD.s.length, 5, Math.min(10, Math.round(W * H / 60000)));
      for (var i = 0; i < n; i++) fish.push(make(i, n));
      if (feed) makePads();
      if (nav) clearWord();
      for (i = 0; i < 120; i++) step(1 / 30, 0);
      rings = []; boats = []; fly = null;
      if (feed && Math.random() < 1 / 30) gold();
      if (feed && !want) {
        launch(); boats[0].x = W * .62; boats[0].h = hull(boats[0]);
        buzz(); fly.pad = pads[0]; fly.ox = fly.oy = 0; fly.st = 2; fly.x = pads[0].x; fly.y = pads[0].y; fly.a = -.6;
      }
      setTimeout(egg);
    }
    fish.forEach(function (f) { f.j.forEach(function (p) { p[0] = Math.max(0, Math.min(W, p[0])); p[1] = Math.max(0, Math.min(H, p[1])); }); });
    pads.forEach(function (p) { p.x = Math.max(p.r, Math.min(W - p.r, p.x)); p.y = Math.max(p.r, Math.min(H - p.r, p.y)); });
    draw(performance.now());
  }

  function spot(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  function nearest(x, y, n) {
    return fish.slice().sort(function (a, b) { return Math.hypot(a.j[0][0] - x, a.j[0][1] - y) - Math.hypot(b.j[0][0] - x, b.j[0][1] - y); }).slice(0, n);
  }

  function redraw() { if (!raf) draw(performance.now()); }

  cv.addEventListener('pointerdown', function (e) {
    var p = spot(e), now = performance.now();
    down = true; pp = [p[0], p[1], now];
    fish.forEach(function (f) { if (f.gold && f.j.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < f.L * .18; })) found(f, p[0], p[1]); });
    ring(p[0], p[1], 56, 1800, now);
    nearest(p[0], p[1], 3).forEach(function (f) { f.look = 1.4; f.lx = p[0]; f.ly = p[1]; });
    if (fly && fly.st !== 3 && Math.hypot(fly.x - p[0], fly.y - p[1]) < 120) leave(fly);
    scare(p[0], p[1], 130);
    redraw();
  });
  cv.addEventListener('pointermove', function (e) {
    var p = spot(e), now = performance.now();
    if (!down) { if (e.pointerType === 'mouse') hover(p[0], p[1], now); return; }
    if (pp && now - pp[2] > 16) {
      var v = Math.hypot(p[0] - pp[0], p[1] - pp[1]) / (now - pp[2]);
      // A fast swipe startles the koi near it.
      if (v > 1.1) fish.forEach(function (f) { if (Math.hypot(f.j[0][0] - p[0], f.j[0][1] - p[1]) < f.L * 1.8) { startle(f, now); f.flee = 1.1; f.fx = p[0]; f.fy = p[1]; } });
      pp = [p[0], p[1], now];
    }
    if (now - lastRing > 200) { lastRing = now; ring(p[0], p[1], 16, 800, now, .4); redraw(); }
  });
  cv.addEventListener('pointerleave', function () { hov = null; });
  addEventListener('scroll', function () { var d = scrollY - sy; sy = scrollY; if (seen && feed) slosh = Math.max(-60, Math.min(60, slosh + d * .35)); }, { passive: true });

  // A mouse gliding over the water leaves small rings with glints peeling off; shy koi flee a fast one.
  function hover(x, y, now) {
    var q = hov, v = q ? Math.hypot(x - q.x, y - q.y) / Math.max(16, now - q.t) : 0, d = q ? q.d + Math.hypot(x - q.x, y - q.y) : 0;
    if (q && feed && d > 46) {
      var k = Math.min(1, v * 1.5), mx = x - q.x, my = y - q.y, m = Math.hypot(mx, my) || 1;
      d = 0; ring(x, y, 8, 700, now, .15 + k * .2);
      [1, -1].forEach(function (sg) { glints.push({ x: x, y: y, vx: (-my * sg * (18 + k * 24) - mx * 6) / m, vy: (mx * sg * (18 + k * 24) - my * 6) / m, t: now }); });
      if (glints.length > 40) glints.splice(0, glints.length - 40);
      redraw();
    }
    if (feed && v > 1.4) fish.forEach(function (f) { if (!f.bold && Math.hypot(f.j[0][0] - x, f.j[0][1] - y) < f.L * 2.2) { f.flee = .9; f.fx = x; f.fy = y; } });
    if (now - lastLook > 500) {
      lastLook = now;
      nearest(x, y, 1).forEach(function (f) { if (f.bold && Math.hypot(f.j[0][0] - x, f.j[0][1] - y) < f.L * 2.5) { f.look = 1; f.lx = x; f.ly = y; } });
    }
    hov = { x: x, y: y, t: now, d: d, lure: q ? q.lure : 0 };
  }

  // A tap (not a drag or a scroll) drops a pellet for the nearest koi.
  cv.addEventListener('click', function (e) {
    if (!feed) return;
    var p = spot(e);
    drop(p[0], p[1]);
  });
  function splash(x, y, now) { for (var q = 0; q < 4; q++) drops.push({ x: x, y: y, a: q * TAU / 4 + Math.random(), v: 5 + Math.random() * 4, t: now }); }

  // Where a pellet comes down: on a pad it rests and the pad dips; off a boat it bounces and the boat rocks.
  function land(p, now) {
    p.land = 1;
    var q = pads.filter(function (o) { return Math.hypot(p.x - o.x, p.y - o.y) < o.r * .82; })[0];
    var b = !p.hop && boats.filter(function (o) { return o.h.some(function (h) { return Math.hypot(p.x - h[0], p.y - h[1]) < o.s * .45; }); })[0];
    if (q) { p.on = q; p.ox = p.x - q.x; p.oy = p.y - q.y; q.bv -= 2.4; cv.dataset.rested = (+cv.dataset.rested || 0) + 1; return; }
    if (b) { var sg = p.x < b.x ? -1 : 1; p.hop = 1; p.land = 0; p.t = now - FALL * .45; p.vx = sg * 70; p.vy = (p.y < b.y ? -1 : 1) * 20; b.vy += (p.y < b.y ? 1 : -1) * 16; b.rk = Math.min(1, b.rk + .5); b.av += ((p.x - b.x) * Math.sin(b.a) > (p.y - b.y) * Math.cos(b.a) ? 1 : -1) * .4; return; }
    splash(p.x, p.y, now); ring(p.x, p.y, 9, 700, now, .35);
  }

  function drop(x, y) {
    var now = performance.now(), o = { x: x, y: y };
    clear(o, 6); x = o.x; y = o.y;
    for (var i = 0; i < 3; i++) {
      var a = Math.random() * TAU, v = 12 + Math.random() * 20;
      food.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, m: .5, s: 2.6 + Math.random(), t: now + i * 70 });
    }
    while (food.length > 12) food.shift();
    redraw();
  }
  // Keyboard: Enter, Space or F drops food somewhere in open water.
  if (feed) cv.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || !/^(Enter| |f|F)$/.test(e.key)) return;
    e.preventDefault();
    var x = W * (.25 + Math.random() * .5), y = H * (.25 + Math.random() * .35);
    ring(x, y, 48, 1600, performance.now(), .8); drop(x, y);
  });
  function egg() {
    var e = window.koiEgg;
    if (!e || !fish.length || !feed || (e === 'gather' && !seen)) return;
    window.koiEgg = null;
    if (e === 'gather') gather(); else if (e === 'gold') gold();
    else if (e === 'feed') { var x = W * (.3 + Math.random() * .4), y = H * (.3 + Math.random() * .3); ring(x, y, 48, 1600, performance.now(), .8); drop(x, y); }
  }
  document.addEventListener('koiegg', egg);
  api.gather = function () { window.koiEgg = 'gather'; egg(); };
  api.gold = function () { window.koiEgg = 'gold'; egg(); };
  function up() { down = false; pp = null; }
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  btn.addEventListener('click', function () { want = !want; label(); tick(); });
  document.addEventListener('localechange', label);
  document.addEventListener('visibilitychange', tick);
  new IntersectionObserver(function (es) {
    seen = es[es.length - 1].isIntersecting; tick(); egg();
    if (nav && seen && !spelled) spelled = true, setTimeout(gather, 900);
  }).observe(box);
  // A pointed-at or focused link ripples the water, and two koi come to look.
  if (nav) box.querySelectorAll('nav a').forEach(function (a) {
    var lure = function () {
      var r = a.getBoundingClientRect(), c = cv.getBoundingClientRect(), x = r.left + r.width / 2 - c.left, y = r.top + r.height / 2 - c.top;
      if (!fish.length) return;
      ring(x, y, 70, 1500, performance.now(), .7); nearest(x, y, 2).forEach(function (f) { f.look = 2.4; f.lx = x; f.ly = y; }); redraw();
    };
    a.addEventListener('pointerenter', lure); a.addEventListener('focus', lure);
  });
  new ResizeObserver(size).observe(box);
  new MutationObserver(function () { colours(); redraw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-break', 'class'] });
  if (feed) {
    cv.tabIndex = 0; cv.setAttribute('role', 'button');
    if (document.getElementById('koi-keys')) cv.setAttribute('aria-describedby', 'koi-keys');
  }
  colours(); label();
  btn.classList.add('ready');
})();
