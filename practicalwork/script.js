/* =========================================================
   script.js : Ocean theme (dikongsi oleh 3 halaman)
   1. Muncul semasa skrol   2. Efek ombak pada pautan
   3. Kad condong           4. Cahaya ikut kursor
   5. Lautan hidup (canvas): ikan, obor-obor, kura-kura...
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* Kedudukan kursor / jari (dikongsi) */
  var mx = -999, my = -999;
  window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
  window.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { mx = -999; my = -999; } });
  document.addEventListener('mouseleave', function () { mx = -999; my = -999; });

  /* ---------- 1. Muncul semasa skrol ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          var el = e.target;
          el.classList.add('visible');
          ro.unobserve(el);
          setTimeout(function () { el.style.transitionDelay = ''; }, 1000);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = (i % 3) * 90 + 'ms';
      ro.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }

  /* ---------- 2. Efek ombak bila klik pautan ---------- */
  document.querySelectorAll('[data-ripple-link], .google-link').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var r = link.getBoundingClientRect();
      var d = Math.max(r.width, r.height) * 2;
      var cx = (e.clientX === 0 && e.clientY === 0) ? r.left + r.width / 2 : e.clientX;
      var cy = (e.clientX === 0 && e.clientY === 0) ? r.top + r.height / 2 : e.clientY;
      var span = document.createElement('span');
      span.className = 'ripple';
      span.style.width = span.style.height = d + 'px';
      span.style.left = (cx - r.left - d / 2) + 'px';
      span.style.top = (cy - r.top - d / 2) + 'px';
      link.appendChild(span);
      setTimeout(function () { span.remove(); }, 700);

      // Tunggu sekejap supaya efek nampak sebelum tukar halaman
      if (link.hasAttribute('data-ripple-link') && !link.classList.contains('active') &&
          !e.ctrlKey && !e.metaKey && !e.shiftKey && !reduce) {
        e.preventDefault();
        document.body.classList.add('leaving');
        var href = link.getAttribute('href');
        setTimeout(function () { window.location.href = href; }, 380);
      }
    });
  });

  /* ---------- 3. Kad condong bila hover ---------- */
  document.querySelectorAll('[data-tilt]').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reduce) return;
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (px * 10).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-py * 10).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });

  /* ---------- 4. Cahaya ikut kursor ---------- */
  var glow = document.querySelector('.cursor-glow');
  if (glow && !reduce) {
    var gx = 0, gy = 0, seen = false;
    (function glowLoop() {
      if (mx >= 0) {
        if (!seen) { gx = mx; gy = my; seen = true; }
        gx += (mx - gx) * 0.14;
        gy += (my - gy) * 0.14;
        glow.style.transform = 'translate3d(' + gx + 'px,' + gy + 'px,0)';
      }
      glow.style.opacity = mx < 0 ? '0' : '1';
      requestAnimationFrame(glowLoop);
    })();
  }

  /* ---------- 5. Lautan hidup ---------- */
  var canvas = document.getElementById('particles');
  if (canvas && canvas.getContext) initOcean(canvas);

  function initOcean(canvas) {
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, floorY = 0, now = 0, fed = 0, started = false;
    var animals = [], bubbles = [], rings = [], food = [], weeds = [], corals = [];
    var lbx = 0, lby = 0;

    var SMALL = [['#7fe7ff', '#3fb6d6'], ['#9ff5d9', '#35b79a'], ['#b9e3ff', '#5a9fd6']];
    var PALETTES = [
      { b: '#7c5cff', f: '#4c32c9', s: '#c6b8ff' },
      { b: '#ffe066', f: '#d9b92e', s: '#2a7de1' },
      { b: '#ff7eb6', f: '#d24a85', s: '#ffd1e6' },
      { b: '#2dd4bf', f: '#0f9f90', s: '#0f766e' },
      { b: '#4cc9f0', f: '#2a8fc0', s: '#f72585' }
    ];
    var JELLY = ['190,150,255', '120,220,255', '255,150,220'];

    /* Petunjuk di bucu skrin */
    var hud = document.createElement('div');
    hud.className = 'hud';
    document.body.appendChild(hud);
    function updateHud() { hud.textContent = 'Click or tap the water to feed the fish · Fed: ' + fed; }
    updateHud();

    /* ----- Saiz skrin ----- */
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      floorY = H - 42;
      buildSeabed();
      if (!started) { populate(); started = true; }
      else {
        animals.forEach(function (a) {
          a.x = clamp(a.x, 20, W - 20);
          if (a.type !== 'crab') a.y = clamp(a.y, 20, floorY - 20);
        });
      }
      if (reduce) step(performance.now());
    }

    /* ----- Dasar laut ----- */
    function buildSeabed() {
      var i, n = Math.max(5, Math.round(W / 90));
      weeds = []; corals = [];
      for (i = 0; i < n; i++) {
        weeds.push({ x: (i + rand(0.2, 0.8)) * W / n, h: rand(60, 140), col: pick(['#1fa58f', '#2dc4a6', '#4ddbb4', '#168a7a']), ph: rand(0, TAU), push: 0 });
      }
      var m = Math.max(3, Math.round(W / 260));
      for (i = 0; i < m; i++) {
        corals.push({ x: (i + rand(0.15, 0.85)) * W / m, s: rand(14, 24), col: pick(['#ff7aa8', '#c084fc', '#fb7185', '#a78bfa']) });
      }
    }

    /* ----- Cipta haiwan ----- */
    function make(type, size, extra) {
      var a = { type: type, x: rand(40, W - 40), y: rand(H * 0.18, floorY - 60), vx: rand(-1, 1) || 0.5, vy: rand(-0.3, 0.3), size: size, face: 1, t: rand(0, 6), boost: 0, r: size * 1.5 };
      for (var k in extra) a[k] = extra[k];
      animals.push(a);
      return a;
    }

    function populate() {
      var small = W < 640, i, c;
      animals = [];
      var ws = Math.min(150, W * 0.2);
      make('whale', ws, { x: rand(0, W), y: H * 0.3, vx: pick([-0.22, 0.22]), vy: 0, r: ws, spout: 0 });
      animals[0].face = animals[0].vx > 0 ? 1 : -1;

      for (i = 0; i < (small ? 9 : 16); i++) {
        c = pick(SMALL);
        make('fish', rand(7, 10), { col: c[0], fin: c[1], max: 1.7, min: 0.7, fear: 130, eats: true, school: true, r: 16 });
      }
      for (i = 0; i < (small ? 3 : 5); i++) {
        make('tropical', rand(15, 20), { pal: pick(PALETTES), max: 1.3, min: 0.5, fear: 110, eats: true });
      }
      for (i = 0; i < (small ? 2 : 3); i++) {
        make('jelly', rand(20, 30), { rgb: JELLY[i % 3], ph: rand(0, TAU), glow: 0, vx: 0, vy: 0 });
      }
      for (i = 0; i < 2; i++) {
        make('puffer', rand(17, 21), { max: 0.9, min: 0.3, fear: 0, eats: true, puff: 0, poked: 0 });
      }
      make('turtle', 32, { vx: pick([-0.5, 0.5]), base: H * 0.5, r: 44 });
      make('crab', 14, { x: rand(60, W - 60), y: floorY, vx: 0.4, step: 0, air: false, jy: 0, jv: 0, r: 24 });
    }

    /* ----- Makanan, gelembung, riak ----- */
    function nearestFood(x, y, maxD) {
      var best = null, bd = maxD, i, d;
      for (i = 0; i < food.length; i++) {
        if (food[i].dead) continue;
        d = Math.hypot(food[i].x - x, food[i].y - y);
        if (d < bd) { bd = d; best = { p: food[i], d: d }; }
      }
      return best;
    }
    function eatFood(p, a) {
      if (p.dead) return;
      p.dead = true;
      fed++;
      updateHud();
      addBubble(a.x + a.face * a.size, a.y, rand(2, 4));
      if (a.type === 'puffer') a.poked = Math.max(a.poked, 40);
    }
    function dropFood(x, y) {
      for (var i = 0; i < 4 && food.length < 40; i++) {
        food.push({ x: x + rand(-24, 24), y: y + rand(-10, 10), vy: rand(0.5, 0.9), s: rand(0, 6), age: 0, rest: 0, dead: false });
      }
    }
    function addBubble(x, y, r) {
      if (bubbles.length < 90) bubbles.push({ x: x, y: y, r: r, vy: rand(0.6, 1.6) + r * 0.1, ph: rand(0, TAU) });
    }
    function burst(x, y, n) {
      for (var i = 0; i < n; i++) addBubble(x + rand(-10, 10), y + rand(-6, 6), rand(1.5, 4));
    }
    function ring(x, y, max) { rings.push({ x: x, y: y, r: 4, max: max || 50 }); }

    /* ----- Klik pada haiwan ----- */
    function poke(a) {
      ring(a.x, a.y, 70);
      burst(a.x, a.y, 6);
      if (a.type === 'fish') {
        animals.forEach(function (o) {
          if (o.type === 'fish' && Math.hypot(o.x - a.x, o.y - a.y) < 220) {
            o.boost = 2.2; o.vx += rand(-2, 2); o.vy += rand(-1.5, 1.5);
          }
        });
      } else if (a.type === 'tropical') {
        a.pal = pick(PALETTES); a.boost = 2.6; a.vx = (Math.random() < 0.5 ? -1 : 1) * 3;
      } else if (a.type === 'jelly') {
        a.glow = 1.6; a.vy = -2.4; ring(a.x, a.y, 110);
      } else if (a.type === 'puffer') {
        a.poked = 160;
      } else if (a.type === 'turtle') {
        a.boost = 2.5; a.vx = -a.vx;
      } else if (a.type === 'crab') {
        if (!a.air) { a.air = true; a.jv = -6.5; }
      } else if (a.type === 'whale') {
        [0, 1, 2].forEach(function (i) {
          setTimeout(function () { ring(a.x + a.face * a.size * 0.8, a.y, 180); }, i * 260);
        });
        burst(a.x + a.face * a.size * 0.4, a.y - a.size * 0.4, 10);
      }
    }

    function hitTest(x, y) {
      for (var i = animals.length - 1; i >= 0; i--) {
        var a = animals[i], dx = x - a.x, dy = y - a.y;
        if (a.type === 'whale') {
          if (dx * dx / (a.size * a.size * 1.39) + dy * dy / (a.size * a.size * 0.25) < 1) return a;
        } else if (dx * dx + dy * dy < a.r * a.r) return a;
      }
      return null;
    }

    /* ----- Pergerakan ikan (ikan kecil, tropika, buntal) ----- */
    function swim(a, sc) {
      var ax = rand(-0.025, 0.025), ay = rand(-0.018, 0.018), dx, dy, d, k;
      if (a.eats) {
        var f = nearestFood(a.x, a.y, 280);
        if (f) {
          dx = f.p.x - a.x; dy = f.p.y - a.y; d = f.d || 1;
          ax += dx / d * 0.1; ay += dy / d * 0.1;
          if (d < a.size) eatFood(f.p, a);
        }
      }
      if (mx >= 0 && a.fear) {
        dx = a.x - mx; dy = a.y - my; d = Math.hypot(dx, dy);
        if (d < a.fear) {
          k = (1 - d / a.fear) * 0.6;
          ax += dx / (d || 1) * k; ay += dy / (d || 1) * k;
          a.boost = Math.max(a.boost, 0.8);
        }
      }
      if (a.school && sc) {
        ax += (sc.x - a.x) * 0.00045 + (sc.vx - a.vx) * 0.012;
        ay += (sc.y - a.y) * 0.00045 + (sc.vy - a.vy) * 0.012;
      }
      if (a.x < 40) ax += 0.06;
      if (a.x > W - 40) ax -= 0.06;
      if (a.y < H * 0.1) ay += 0.05;
      if (a.y > floorY - 30) ay -= 0.06;

      a.vx += ax; a.vy += ay;
      var sp = Math.hypot(a.vx, a.vy) || 0.01;
      var lim = a.max * (1 + a.boost);
      if (sp > lim) { a.vx *= lim / sp; a.vy *= lim / sp; }
      else if (sp < a.min) { a.vx *= a.min / sp; a.vy *= a.min / sp; }
      a.x += a.vx; a.y += a.vy;
      a.boost *= 0.96;
      a.face += ((a.vx >= 0 ? 1 : -1) - a.face) * 0.12;
      a.t += 0.06 + sp * 0.05;
    }

    function updatePuffer(a) {
      swim(a, null);
      var near = mx >= 0 && Math.hypot(a.x - mx, a.y - my) < 110;
      a.puff += (((near || a.poked > 0) ? 1 : 0) - a.puff) * 0.1;
      if (a.poked > 0) a.poked--;
      a.r = a.size * (1 + 0.7 * a.puff) + 4;
    }

    function updateJelly(a) {
      a.t += 0.02;
      var pl = Math.sin(a.t * 2.2 + a.ph), d;
      a.vy += pl > 0.5 ? -0.035 : 0.012;
      a.vy = clamp(a.vy, -1.6, 0.6) * 0.985;
      a.vx += Math.sin(a.t * 0.7 + a.ph) * 0.004;
      a.vx *= 0.99;
      if (mx >= 0) {
        d = Math.hypot(a.x - mx, a.y - my);
        if (d < a.size * 3.2) { a.glow = Math.min(1.2, a.glow + 0.08); a.vx += (a.x - mx) / (d || 1) * 0.03; }
      }
      a.glow *= 0.97;
      if (a.y < H * 0.12) a.vy += 0.06;
      if (a.y > floorY - 90) a.vy -= 0.05;
      if (a.x < 30) a.vx += 0.05;
      if (a.x > W - 30) a.vx -= 0.05;
      a.x += a.vx; a.y += a.vy;
      a.r = a.size * 1.2;
    }

    function updateTurtle(a) {
      a.t += 0.03;
      a.x += a.vx * (1 + a.boost * 1.5);
      a.boost *= 0.985;
      a.y = a.base + Math.sin(a.t * 0.8) * 22;
      a.face += ((a.vx > 0 ? 1 : -1) - a.face) * 0.08;
      if (a.vx > 0 && a.x > W + 140) { a.x = -140; a.base = rand(H * 0.3, H * 0.6); }
      if (a.vx < 0 && a.x < -140) { a.x = W + 140; a.base = rand(H * 0.3, H * 0.6); }
    }

    function updateCrab(a) {
      var dx = a.x - mx;
      var near = mx >= 0 && Math.abs(my - floorY) < 160 && Math.abs(dx) < 130;
      if (near) a.vx = (dx >= 0 ? 1 : -1) * 2.2;
      else if (Math.random() < 0.01) a.vx = pick([-0.5, -0.2, 0, 0.2, 0.5]);
      a.x += a.vx;
      if (a.x < 30) { a.x = 30; a.vx = Math.abs(a.vx); }
      if (a.x > W - 30) { a.x = W - 30; a.vx = -Math.abs(a.vx); }
      a.step += Math.abs(a.vx) * 0.35 + 0.02;
      if (a.air) {
        a.jy += a.jv; a.jv += 0.35;
        if (a.jy >= 0) { a.jy = 0; a.air = false; burst(a.x, floorY, 3); }
      }
      a.y = floorY + 2 + a.jy;
    }

    function updateWhale(a) {
      a.t += 0.01;
      a.x += a.vx;
      a.y = H * 0.3 + Math.sin(a.t) * 14;
      a.face += ((a.vx > 0 ? 1 : -1) - a.face) * 0.05;
      var edge = a.size * 1.8;
      if (a.vx > 0 && a.x > W + edge) a.x = -edge;
      if (a.vx < 0 && a.x < -edge) a.x = W + edge;
      if (Math.random() < 0.004) burst(a.x + a.face * a.size * 0.4, a.y - a.size * 0.45, 4);
    }

    function schoolCenter() {
      var n = 0, sx = 0, sy = 0, svx = 0, svy = 0;
      animals.forEach(function (a) {
        if (a.school) { n++; sx += a.x; sy += a.y; svx += a.vx; svy += a.vy; }
      });
      return n ? { x: sx / n, y: sy / n, vx: svx / n, vy: svy / n } : null;
    }

    /* ----- Kemas kini semua ----- */
    function update() {
      var i, a, b, r, p, sc = schoolCenter();
      for (i = 0; i < animals.length; i++) {
        a = animals[i];
        if (a.type === 'fish') swim(a, sc);
        else if (a.type === 'tropical') { swim(a, null); a.r = a.size * 1.4; }
        else if (a.type === 'puffer') updatePuffer(a);
        else if (a.type === 'jelly') updateJelly(a);
        else if (a.type === 'turtle') updateTurtle(a);
        else if (a.type === 'crab') updateCrab(a);
        else if (a.type === 'whale') updateWhale(a);
      }
      if (Math.random() < 0.05) addBubble(rand(0, W), floorY + 8, rand(1.5, 4.5));
      for (i = bubbles.length - 1; i >= 0; i--) {
        b = bubbles[i];
        b.y -= b.vy;
        b.x += Math.sin(now * 2 + b.ph) * 0.3;
        if (b.y < -10) bubbles.splice(i, 1);
      }
      for (i = rings.length - 1; i >= 0; i--) {
        r = rings[i];
        r.r += 1.8;
        if (r.r >= r.max) rings.splice(i, 1);
      }
      for (i = 0; i < food.length; i++) {
        p = food[i];
        p.age++;
        p.y += p.vy;
        p.x += Math.sin(now * 2 + p.s) * 0.25;
        if (p.y >= floorY) { p.y = floorY; p.vy = 0; p.rest++; }
        if (p.rest > 300 || p.age > 1500) p.dead = true;
      }
      food = food.filter(function (f) { return !f.dead; });
    }

    /* ----- Lukisan ----- */
    function drawSeabed(t) {
      var i, j, w, c, g, x, push, dd;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (i = 0; i < weeds.length; i++) {
        w = weeds[i];
        push = 0;
        if (mx >= 0 && my > floorY - w.h) {
          dd = w.x - mx;
          if (Math.abs(dd) < 100) push = (dd > 0 ? 1 : -1) * (1 - Math.abs(dd) / 100) * 18;
        }
        w.push += (push - w.push) * 0.08;
        ctx.strokeStyle = w.col; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(w.x, floorY + 16);
        for (j = 1; j <= 8; j++) {
          ctx.lineTo(w.x + Math.sin(t * 1.3 + w.ph + j * 0.6) * j * 2.4 + w.push * j / 8, floorY + 16 - w.h * j / 8);
        }
        ctx.stroke();
      }
      for (i = 0; i < corals.length; i++) {
        c = corals[i];
        ctx.fillStyle = c.col;
        [[0, 0, 1], [-0.9, -0.6, 0.7], [0.9, -0.5, 0.7], [0, -1.3, 0.8], [-0.4, -2, 0.5], [0.5, -1.9, 0.5]].forEach(function (o) {
          ctx.beginPath(); ctx.arc(c.x + o[0] * c.s, floorY + 14 + o[1] * c.s, o[2] * c.s, 0, TAU); ctx.fill();
        });
      }
      g = ctx.createLinearGradient(0, floorY - 10, 0, H);
      g.addColorStop(0, '#9aa58a'); g.addColorStop(1, '#4c5a4f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (x = 0; x <= W + 20; x += 20) ctx.lineTo(x, floorY + 10 + Math.sin(x * 0.012) * 6 + Math.sin(x * 0.03) * 2);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }

    function drawFish(a, body, fin, stripe) {
      var s = a.size, sw = Math.sin(a.t * 3) * s * 0.22;
      ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.face, 1);
      ctx.fillStyle = fin;
      ctx.beginPath(); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(-s * 1.45, -s * 0.5 + sw); ctx.lineTo(-s * 1.45, s * 0.5 + sw); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.45); ctx.lineTo(s * 0.15, -s * 0.85); ctx.lineTo(s * 0.45, -s * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.58, 0, 0, TAU); ctx.fill();
      if (stripe) {
        ctx.fillStyle = stripe;
        ctx.beginPath(); ctx.ellipse(-s * 0.1, 0, s * 0.17, s * 0.55, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(s * 0.38, 0, s * 0.1, s * 0.45, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.12, s * 0.17, 0, TAU); ctx.fill();
      ctx.fillStyle = '#05283f'; ctx.beginPath(); ctx.arc(s * 0.6, -s * 0.12, s * 0.08, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function drawPuffer(a) {
      var s = a.size, p = a.puff, R = s * (1 + 0.7 * p), i, ang, sw = Math.sin(a.t * 3) * s * 0.2;
      ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.face, 1);
      ctx.fillStyle = '#d7c27a';
      ctx.beginPath(); ctx.moveTo(-R * 0.8, 0); ctx.lineTo(-R * 1.4, -s * 0.45 + sw); ctx.lineTo(-R * 1.4, s * 0.45 + sw); ctx.closePath(); ctx.fill();
      if (p > 0.25) {
        ctx.strokeStyle = '#8f7d3c'; ctx.lineWidth = 2; ctx.beginPath();
        for (i = 0; i < 14; i++) {
          ang = i / 14 * TAU;
          ctx.moveTo(Math.cos(ang) * R * 0.95, Math.sin(ang) * R * 0.95);
          ctx.lineTo(Math.cos(ang) * (R + s * 0.4 * p), Math.sin(ang) * (R + s * 0.4 * p));
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#f2dd8a'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff6cf'; ctx.beginPath(); ctx.ellipse(0, R * 0.35, R * 0.75, R * 0.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9ad4f';
      [[-0.2, -0.35], [0.1, -0.5], [-0.5, -0.1]].forEach(function (o) {
        ctx.beginPath(); ctx.arc(R * o[0], R * o[1], R * 0.07, 0, TAU); ctx.fill();
      });
      ctx.fillStyle = '#e0cb7a';
      ctx.beginPath(); ctx.ellipse(-R * 0.1, R * 0.1, R * 0.28, R * 0.14, Math.sin(a.t * 4) * 0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(R * 0.5, -R * 0.25, R * 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#05283f'; ctx.beginPath(); ctx.arc(R * 0.55, -R * 0.25, R * 0.1, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#8f7d3c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(R * 0.82, R * 0.1, R * 0.1, -1, 1); ctx.stroke();
      ctx.restore();
    }

    function drawJelly(a) {
      var s = a.size, pl = Math.sin(a.t * 2.2 + a.ph), i, j, x0, g;
      ctx.save(); ctx.translate(a.x, a.y);
      ctx.shadowColor = 'rgba(' + a.rgb + ',.9)'; ctx.shadowBlur = 10 + a.glow * 22;
      ctx.scale(1 + pl * 0.1, 1 - pl * 0.09);
      g = ctx.createRadialGradient(0, -s * 0.3, s * 0.1, 0, 0, s * 1.1);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.55 + a.glow * 0.2) + ')');
      g.addColorStop(0.55, 'rgba(' + a.rgb + ',' + Math.min(0.8, 0.4 + a.glow * 0.25) + ')');
      g.addColorStop(1, 'rgba(' + a.rgb + ',.15)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, s, Math.PI, 0);
      ctx.quadraticCurveTo(s * 0.55, s * 0.4, 0, s * 0.28);
      ctx.quadraticCurveTo(-s * 0.55, s * 0.4, -s, 0);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(' + a.rgb + ',.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (i = 0; i < 5; i++) {
        x0 = -s * 0.6 + i * s * 0.3;
        ctx.beginPath(); ctx.moveTo(x0, s * 0.25);
        for (j = 1; j <= 6; j++) ctx.lineTo(x0 + Math.sin(a.t * 3 - j * 0.8 + i) * s * 0.12, s * 0.25 + j * s * 0.22);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTurtle(a) {
      var s = a.size, fl = Math.sin(a.t * 3) * 0.6;
      ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.face, 1);
      ctx.fillStyle = '#6cc9a4';
      ctx.save(); ctx.translate(s * 0.4, s * 0.45); ctx.rotate(fl); ctx.beginPath(); ctx.ellipse(s * 0.25, 0, s * 0.5, s * 0.16, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(-s * 0.5, s * 0.4); ctx.rotate(-fl); ctx.beginPath(); ctx.ellipse(-s * 0.15, 0, s * 0.3, s * 0.12, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(s * 1.05, -s * 0.1, s * 0.28, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2f9e7a'; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1f7a5c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.55); ctx.lineTo(-s * 0.3, s * 0.55); ctx.moveTo(s * 0.3, -s * 0.55); ctx.lineTo(s * 0.3, s * 0.55); ctx.moveTo(-s * 0.9, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 1.15, -s * 0.17, s * 0.08, 0, TAU); ctx.fill();
      ctx.fillStyle = '#05283f'; ctx.beginPath(); ctx.arc(s * 1.18, -s * 0.17, s * 0.04, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function drawCrab(a) {
      var s = a.size, i, side, ph, cy, lift = a.air ? 1 : 0;
      ctx.save(); ctx.translate(a.x, floorY + 2 + a.jy);
      ctx.strokeStyle = '#e0556b'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (side = -1; side <= 1; side += 2) {
        for (i = 0; i < 3; i++) {
          ph = Math.sin(a.step * 2 + i * 1.3 + (side > 0 ? 0 : 1.6)) * 3;
          ctx.beginPath(); ctx.moveTo(side * s * 0.5, s * 0.15);
          ctx.lineTo(side * (s * 1.0 + i * s * 0.15), s * 0.35 + ph * 0.3);
          ctx.lineTo(side * (s * 1.2 + i * s * 0.15), s * 0.75 + ph * 0.5);
          ctx.stroke();
        }
        cy = -s * (0.55 + lift * 0.5);
        ctx.beginPath(); ctx.moveTo(side * s * 0.6, -s * 0.1); ctx.lineTo(side * s * 1.0, cy); ctx.stroke();
        ctx.fillStyle = '#ff6b81'; ctx.beginPath(); ctx.arc(side * s * 1.05, cy - s * 0.12, s * 0.34, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#ff6b81'; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.68, 0, 0, TAU); ctx.fill();
      for (side = -1; side <= 1; side += 2) {
        ctx.strokeStyle = '#e0556b'; ctx.beginPath(); ctx.moveTo(side * s * 0.3, -s * 0.5); ctx.lineTo(side * s * 0.3, -s * 0.85); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(side * s * 0.3, -s * 0.9, s * 0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#05283f'; ctx.beginPath(); ctx.arc(side * s * 0.3, -s * 0.9, s * 0.09, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    function drawWhale(a) {
      var s = a.size, sw = Math.sin(a.t * 4) * s * 0.1;
      ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.face, 1); ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#0b4468';
      ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(-s * 1.4, -s * 0.38 + sw); ctx.lineTo(-s * 1.2, 0 + sw * 0.5); ctx.lineTo(-s * 1.4, s * 0.3 + sw); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.42, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4f93b8'; ctx.beginPath(); ctx.ellipse(s * 0.05, s * 0.18, s * 0.85, s * 0.2, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.65, -s * 0.05, s * 0.04, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function draw(t) {
      var i, a, b, r, p;
      ctx.clearRect(0, 0, W, H);
      for (i = 0; i < animals.length; i++) if (animals[i].type === 'whale') drawWhale(animals[i]);
      drawSeabed(t);
      for (i = 0; i < animals.length; i++) {
        a = animals[i];
        if (a.type === 'fish') drawFish(a, a.col, a.fin, null);
        else if (a.type === 'tropical') drawFish(a, a.pal.b, a.pal.f, a.pal.s);
        else if (a.type === 'puffer') drawPuffer(a);
        else if (a.type === 'jelly') drawJelly(a);
        else if (a.type === 'turtle') drawTurtle(a);
        else if (a.type === 'crab') drawCrab(a);
      }
      ctx.lineWidth = 1.2;
      for (i = 0; i < bubbles.length; i++) {
        b = bubbles[i];
        ctx.strokeStyle = 'rgba(220,250,255,.6)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#f6efc2';
      for (i = 0; i < food.length; i++) {
        p = food[i];
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, TAU); ctx.fill();
      }
      ctx.lineWidth = 2;
      for (i = 0; i < rings.length; i++) {
        r = rings[i];
        ctx.strokeStyle = 'rgba(160,240,255,' + ((1 - r.r / r.max) * 0.8).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
      }
    }

    function step(ts) {
      now = ts / 1000;
      if (!reduce) update();
      draw(now);
      if (!reduce) requestAnimationFrame(step);
    }

    /* ----- Interaksi pengguna ----- */
    if (!reduce) {
      window.addEventListener('pointerdown', function (e) {
        if (e.button > 0) return;
        ring(e.clientX, e.clientY);
        burst(e.clientX, e.clientY, 5);
        if (e.target.closest && e.target.closest('a, button')) return;
        var hit = hitTest(e.clientX, e.clientY);
        if (hit) poke(hit); else dropFood(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', function (e) {
        if (Math.hypot(e.clientX - lbx, e.clientY - lby) > 40) {
          lbx = e.clientX; lby = e.clientY;
          if (Math.random() < 0.35) addBubble(e.clientX, e.clientY, rand(1.2, 3));
        }
      }, { passive: true });
    }

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(step);
  }
})();