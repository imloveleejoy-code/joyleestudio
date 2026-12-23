/* Joyleestudio Studio — 2D Canvas fallback vitrine.
   Used when WebGL is unavailable, three.js cannot load, or ?render=2d is requested.
   Draws the signature frosted-lilac prism (with the two glossy studio eyes) and five
   orbiting artifact tiles on a plain 2D canvas — no dependencies, DPR capped at 2. */
(function () {
  'use strict';
  var LILAC = '#C4B5FD', ICE = '#EDE9FE', VIOLET = '#8B5CF6';

  function start() {
    if (window.__JoyleeFallbackStarted) return;
    window.__JoyleeFallbackStarted = true;

    var stage = document.querySelector('[data-stage]');
    if (!stage) return;
    var chips = [].slice.call(document.querySelectorAll('[data-chip]'));
    var items = chips.map(function (c) {
      return { id: c.getAttribute('data-chip'), label: (c.getAttribute('data-short') || c.textContent || '').replace(/^\s*\d+\s*/, '').trim() || c.textContent.trim() };
    });
    // fall back to artifact cards when chips are absent
    if (!items.length) {
      [].forEach.call(document.querySelectorAll('.artifact-card[data-artifact]'), function (c) {
        items.push({ id: c.getAttribute('data-artifact'), label: c.getAttribute('data-short') || '' });
      });
    }
    if (!items.length) return;

    var old = stage.querySelector('canvas');
    if (old) old.remove();
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    var labels = stage.querySelector('.stage-labels');
    if (labels) stage.insertBefore(cv, labels); else stage.appendChild(cv);
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 1, H = 1, DPR = 1;
    var phase = 0.52, lift = 0, hoverId = null, selectedId = null;
    var hits = [], dirty = true, last = 0, raf = 0, running = true;

    function resize() {
      var r = stage.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      dirty = true;
    }

    function rr(x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function drawGlyph(id, cx, cy, s) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = LILAC; ctx.fillStyle = LILAC;
      ctx.lineWidth = Math.max(1.4, s * 0.055); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (id === 'mcp-core') {
        // hexagon core with three connected nodes
        ctx.beginPath();
        for (var i = 0; i < 6; i++) { var a = -Math.PI / 2 + i * Math.PI / 3; var x = Math.cos(a) * s * 0.34, y = Math.sin(a) * s * 0.34; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, s * 0.085, 0, 6.3); ctx.fillStyle = ICE; ctx.fill();
        [0, 2, 4].forEach(function (k) { var a2 = -Math.PI / 2 + k * Math.PI / 3; ctx.beginPath(); ctx.arc(Math.cos(a2) * s * 0.34, Math.sin(a2) * s * 0.34, s * 0.055, 0, 6.3); ctx.fillStyle = LILAC; ctx.fill(); });
      } else if (id === 'skill-sheet') {
        // document with text lines
        rr(-s * 0.25, -s * 0.34, s * 0.5, s * 0.68, s * 0.07); ctx.stroke();
        ctx.lineWidth = Math.max(1.2, s * 0.04);
        [-0.15, -0.02, 0.11].forEach(function (yy, k) { ctx.beginPath(); ctx.moveTo(-s * 0.14, yy * s); ctx.lineTo((k === 1 ? 0.02 : 0.14) * s, yy * s); ctx.stroke(); });
        ctx.beginPath(); ctx.moveTo(s * 0.07, -s * 0.34); ctx.lineTo(s * 0.25, -s * 0.16); ctx.lineTo(s * 0.07, -s * 0.16); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = ICE; ctx.beginPath(); ctx.arc(-s * 0.15, s * 0.245, s * 0.03, 0, 6.3); ctx.fill();
      } else if (id === 'receipt-tablet') {
        // receipt with zigzag bottom + stamp
        ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.34); ctx.lineTo(s * 0.22, -s * 0.34); ctx.lineTo(s * 0.22, s * 0.26);
        for (var z = 0; z < 5; z++) { ctx.lineTo(s * (0.22 - (z + 0.5) * 0.088), z % 2 ? s * 0.26 : s * 0.33); ctx.lineTo(s * (0.22 - (z + 1) * 0.088), s * 0.26); }
        ctx.closePath(); ctx.stroke();
        ctx.lineWidth = Math.max(1.1, s * 0.035);
        [-0.22, -0.1, 0.02].forEach(function (yy, k) { ctx.beginPath(); ctx.moveTo(-s * 0.14, yy * s); ctx.lineTo((0.14 - k * 0.05) * s, yy * s); ctx.stroke(); });
        ctx.save(); ctx.translate(0, s * 0.15); ctx.rotate(-0.14); ctx.fillStyle = LILAC; rr(-s * 0.17, -s * 0.065, s * 0.34, s * 0.13, s * 0.03); ctx.fill();
        ctx.fillStyle = '#150A2E'; ctx.font = '700 ' + Math.max(7, s * 0.105) + 'px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PASS', 0, s * 0.006); ctx.restore();
      } else if (id === 'roblox-crystal') {
        // low-poly gem
        ctx.beginPath();
        ctx.moveTo(-s * 0.30, -s * 0.12); ctx.lineTo(-s * 0.16, -s * 0.32); ctx.lineTo(s * 0.16, -s * 0.32); ctx.lineTo(s * 0.30, -s * 0.12); ctx.lineTo(0, s * 0.36); ctx.closePath();
        ctx.fillStyle = 'rgba(196,181,253,.20)'; ctx.fill(); ctx.stroke();
        ctx.lineWidth = Math.max(1.1, s * 0.035);
        ctx.beginPath(); ctx.moveTo(-s * 0.30, -s * 0.12); ctx.lineTo(s * 0.30, -s * 0.12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.16, -s * 0.32); ctx.lineTo(-s * 0.07, -s * 0.12); ctx.lineTo(0, s * 0.36); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * 0.16, -s * 0.32); ctx.lineTo(s * 0.07, -s * 0.12); ctx.lineTo(0, s * 0.36); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.07, -s * 0.12); ctx.lineTo(s * 0.07, -s * 0.12); ctx.stroke();
      } else if (id === 'music-disc') {
        // disc + waveform bars
        ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, 6.3); ctx.stroke();
        ctx.lineWidth = Math.max(1, s * 0.03); ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, 6.3); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1.6, s * 0.065); ctx.lineCap = 'round'; ctx.strokeStyle = ICE;
        [-0.15, -0.075, 0, 0.075, 0.15].forEach(function (xx, k) { var hh = [0.07, 0.13, 0.19, 0.11, 0.06][k]; ctx.beginPath(); ctx.moveTo(xx * s, -hh * s); ctx.lineTo(xx * s, hh * s); ctx.stroke(); });
      }
      ctx.restore();
    }

    function drawLabel(text, x, y, active, base) {
      ctx.save();
      ctx.font = '500 ' + Math.round(base) + 'px "JetBrains Mono",monospace';
      var tw = ctx.measureText(text).width;
      var pw = tw + base * 1.5, ph = base * 2.1;
      if (active) { ctx.fillStyle = LILAC; rr(x - pw / 2, y - ph / 2, pw, ph, ph / 2); ctx.fill(); ctx.fillStyle = '#120A24'; }
      else { ctx.fillStyle = 'rgba(9,9,11,.62)'; rr(x - pw / 2, y - ph / 2, pw, ph, ph / 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = 'rgba(244,244,245,.82)'; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + base * 0.06);
      ctx.restore();
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      var cx = W * 0.5, cy = H * 0.47 + lift * H;
      var m = Math.min(W, H);
      var R = m * 0.43, ry = R * 0.30;

      // ambient pool of light
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, m * 0.62);
      g.addColorStop(0, 'rgba(167,139,250,.16)'); g.addColorStop(1, 'rgba(167,139,250,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // dust
      ctx.save();
      for (var d = 0; d < 34; d++) {
        var s1 = (d * 97.31) % 1, s2 = (d * 53.77) % 1;
        var dx = (s1 * W + Math.sin(t * 0.12 + d) * 14 + W) % W, dy = (s2 * H + Math.cos(t * 0.09 + d) * 9 + H) % H;
        ctx.globalAlpha = 0.12 + ((d * 7) % 5) * 0.05;
        ctx.fillStyle = LILAC; ctx.beginPath(); ctx.arc(dx, dy, 0.9 + (d % 3) * 0.5, 0, 6.3); ctx.fill();
      }
      ctx.restore();

      // orbit rings
      ctx.save();
      ctx.strokeStyle = 'rgba(196,181,253,.15)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, cy, R, ry, 0, 0, 6.3); ctx.stroke();
      ctx.strokeStyle = 'rgba(196,181,253,.06)';
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.16, ry * 1.16, 0, 0, 6.3); ctx.stroke();
      // floor ring glow
      ctx.strokeStyle = 'rgba(196,181,253,.22)';
      ctx.beginPath(); ctx.ellipse(cx, cy + m * 0.36, m * 0.19, m * 0.045, 0, 0, 6.3); ctx.stroke();
      ctx.restore();

      // tiles, back to front
      var tiles = items.map(function (it, i) {
        var a = phase + i * (Math.PI * 2 / items.length);
        return { it: it, i: i, a: a, z: Math.sin(a) };
      }).sort(function (p, q) { return p.z - q.z; });

      hits = [];
      var tsBase = Math.max(46, Math.min(W, H) * 0.118);

      tiles.forEach(function (o) {
        var x = cx + Math.cos(o.a) * R;
        var y = cy + Math.sin(o.a) * R * 0.30 + Math.sin(t * 0.8 + o.i * 1.7) * 3.2 * (reduce ? 0 : 1);
        var depth = (o.z + 1) / 2; // 0 back .. 1 front
        var active = (o.it.id === hoverId || o.it.id === selectedId);
        var sc = (0.86 + depth * 0.18) * (active ? 1.12 : 1);
        var ts = tsBase * sc;

        // glow
        var gg = ctx.createRadialGradient(x, y, 0, x, y, ts * 1.55);
        gg.addColorStop(0, active ? 'rgba(196,181,253,.46)' : 'rgba(196,181,253,.20)');
        gg.addColorStop(1, 'rgba(196,181,253,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, ts * 1.55, 0, 6.3); ctx.fill();

        // pedestal
        ctx.save();
        ctx.globalAlpha = 0.55 + depth * 0.45;
        ctx.fillStyle = 'rgba(12,12,17,.9)';
        ctx.beginPath(); ctx.ellipse(x, y + ts * 0.78, ts * 0.56, ts * 0.16, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = active ? LILAC : 'rgba(196,181,253,.36)'; ctx.lineWidth = active ? 1.6 : 1;
        ctx.beginPath(); ctx.ellipse(x, y + ts * 0.78, ts * 0.56, ts * 0.16, 0, 0, 6.3); ctx.stroke();
        ctx.restore();

        // card
        ctx.save();
        ctx.globalAlpha = 0.62 + depth * 0.38;
        var cg = ctx.createLinearGradient(x, y - ts / 2, x, y + ts / 2);
        cg.addColorStop(0, '#191922'); cg.addColorStop(1, '#0B0B10');
        ctx.fillStyle = cg;
        if (active) { ctx.shadowColor = 'rgba(196,181,253,.55)'; ctx.shadowBlur = ts * 0.4; }
        rr(x - ts / 2, y - ts / 2, ts, ts, ts * 0.17); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = active ? LILAC : 'rgba(196,181,253,.42)'; ctx.lineWidth = active ? 2 : 1.2;
        rr(x - ts / 2, y - ts / 2, ts, ts, ts * 0.17); ctx.stroke();
        ctx.fillStyle = 'rgba(196,181,253,.75)';
        ctx.font = '500 ' + Math.round(ts * 0.15) + 'px "JetBrains Mono",monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('0' + (o.i + 1), x - ts / 2 + ts * 0.12, y - ts / 2 + ts * 0.09);
        drawGlyph(o.it.id, x, y + ts * 0.06, ts);
        ctx.restore();

        // label
        ctx.save(); ctx.globalAlpha = 0.6 + depth * 0.4;
        drawLabel(o.it.label, x, y + ts * 0.78 + ts * 0.34, active, Math.max(8.5, Math.min(10.5, W * 0.017)));
        ctx.restore();

        hits.push({ id: o.it.id, x: x, y: y, r: ts * 0.72, depth: depth });
      });

      // prism core
      ctx.save();
      var s = Math.min(W, H) * 0.27;
      var wob = reduce ? 0 : Math.sin(t * 0.35) * 0.055;
      var bobY = reduce ? 0 : Math.sin(t * 0.55) * 0.006 * H;
      ctx.translate(cx, cy - m * 0.02 + bobY);
      ctx.save();
      ctx.rotate(Math.PI / 4 + wob);
      ctx.shadowColor = 'rgba(167,139,250,.6)'; ctx.shadowBlur = s * 0.55;
      var pg = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      pg.addColorStop(0, 'rgba(237,233,254,.96)'); pg.addColorStop(0.45, 'rgba(196,181,253,.74)'); pg.addColorStop(1, 'rgba(139,92,246,.62)');
      ctx.fillStyle = pg; rr(-s / 2, -s / 2, s, s, s * 0.2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, s * 0.012);
      rr(-s / 2, -s / 2, s, s, s * 0.2); ctx.stroke();
      // inner white plate
      var pad = s * 0.19;
      var wg = ctx.createLinearGradient(0, -s / 2 + pad, 0, s / 2 - pad);
      wg.addColorStop(0, '#FCFCFE'); wg.addColorStop(1, '#DFDFE7');
      ctx.fillStyle = wg; rr(-s / 2 + pad, -s / 2 + pad, s - pad * 2, s - pad * 2, s * 0.14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.stroke();
      // specular streak
      ctx.save(); rr(-s / 2, -s / 2, s, s, s * 0.2); ctx.clip();
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(-s * 0.28, -s * 0.34, s * 0.3, s * 0.1, -Math.PI / 4, 0, 6.3); ctx.fill();
      ctx.restore();
      ctx.restore();

      // eyes (vertical on screen, not rotated with the diamond)
      var ew = s * 0.098, eh = s * 0.2;
      [-1, 1].forEach(function (side) {
        var ex = side * s * 0.125, ey = -s * 0.005;
        var eg = ctx.createLinearGradient(ex, ey - eh / 2, ex, ey + eh / 2);
        eg.addColorStop(0, '#3B3B44'); eg.addColorStop(0.35, '#121216'); eg.addColorStop(1, '#030304');
        ctx.fillStyle = eg;
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = s * 0.05; ctx.shadowOffsetY = s * 0.02;
        rr(ex - ew / 2, ey - eh / 2, ew, eh, ew / 2); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = 'rgba(255,255,255,.72)';
        ctx.beginPath(); ctx.ellipse(ex - ew * 0.16, ey - eh * 0.2, ew * 0.2, eh * 0.1, -0.3, 0, 6.3); ctx.fill();
      });
      ctx.restore();
      ctx.restore();
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
      if (!reduce) {
        var slow = (hoverId || selectedId) ? 0.25 : 1;
        phase += 0.085 * dt * slow;
        dirty = true;
      }
      if (dirty) { draw(reduce ? 0 : now / 1000); dirty = false; }
    }

    /* ---------- pointer interaction ---------- */
    var down = false, dragged = false, sx = 0, sy = 0, lastX = 0, lastY = 0;
    function local(ev) {
      var r = cv.getBoundingClientRect();
      return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) };
    }
    function hitAt(p) {
      var best = null;
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i], dx = p.x - h.x, dy = p.y - (h.y + 8);
        if (dx * dx + dy * dy <= h.r * h.r * 1.25 && (!best || h.depth > best.depth)) best = h;
      }
      return best;
    }
    cv.addEventListener('pointerdown', function (ev) {
      down = true; dragged = false; sx = lastX = ev.clientX; sy = lastY = ev.clientY;
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
      stage.classList.add('is-dragging');
    });
    cv.addEventListener('pointermove', function (ev) {
      if (down) {
        var dx = ev.clientX - lastX, dy = ev.clientY - lastY;
        lastX = ev.clientX; lastY = ev.clientY;
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 6) dragged = true;
        if (dragged) {
          phase -= dx * 0.0055;
          lift = Math.max(-0.1, Math.min(0.14, lift + dy * 0.0016));
          dirty = true;
          return;
        }
      }
      var h = hitAt(local(ev));
      var id = h ? h.id : null;
      if (id !== hoverId) { hoverId = id; dirty = true; stage.classList.toggle('is-hover', !!id); }
    });
    function endDrag(ev) {
      if (!down) return;
      down = false;
      stage.classList.remove('is-dragging');
      if (!dragged) {
        var h = hitAt(local(ev));
        var id = h ? h.id : (hoverId || null);
        if (id && window.JoyleeUI) window.JoyleeUI.openArtifact(id);
      } else { phase -= 0; }
      dragged = false;
    }
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', function () { down = false; dragged = false; stage.classList.remove('is-dragging'); });
    cv.addEventListener('pointerleave', function () { if (!down && hoverId) { hoverId = null; stage.classList.remove('is-hover'); dirty = true; } });

    /* ---------- public hooks ---------- */
    window.JoyleeScene = {
      select: function (id) { selectedId = id || null; dirty = true; }
    };
    window.JoyleeFallback = { start: start };
    window.__studioDebug = function () {
      var r = cv.getBoundingClientRect();
      return hits.map(function (h) { return { id: h.id, x: r.left + h.x * (r.width / W), y: r.top + (h.y + 8) * (r.height / H) }; });
    };
    window.__studioState = { mode: 'fallback2d', ready: true, fps: 60 };

    stage.dataset.render = 'fallback2d';
    var rl = stage.querySelector('[data-render-label]'); if (rl) rl.textContent = 'Canvas 2D · live';
    resize();
    if (window.ResizeObserver) { new ResizeObserver(function () { resize(); }).observe(stage); }
    window.addEventListener('resize', resize);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) { running = es[0].isIntersecting; if (running) { last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } }, { threshold: 0 }).observe(stage);
    }
    draw(0);
    raf = requestAnimationFrame(frame);
    window.__studioReady = true;
  }

  window.JoyleeFallback = window.JoyleeFallback || { start: start };
})();
