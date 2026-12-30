/* MEEHOASG OPS V4 — Ruby Hybrid Canvas 2D Fireworks Engine
 * Modes: 'full' | 'lite' | 'off'
 * Zero idle rAF loop; strict particle cap (<=90 desktop, <=50 mobile);
 * Immediate pause on scroll, typing, overlay open, module switch, or hidden tab;
 * Full prefers-reduced-motion respect.
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});

  var PALETTE_JADE = ['#FFFDF5', '#FFE599', '#FFD166', '#FFB8A8', '#FFFFFF', '#B8F7FF'];
  var PALETTE_RUBY = ['#FFE8C1', '#F7C97E', '#FFF8EC', '#FFD0BE', '#FFA499', '#FFE2B7'];

  var canvas = null;
  var ctx = null;
  var width = 0;
  var height = 0;
  var dpr = 1;

  var mode = 'full'; // 'full' | 'lite' | 'off'
  var theme = 'jade-2027'; // 'jade-2027' | 'tet-2027' | 'default'
  var reducedMotion = false;
  var pausedOverlay = false;
  var pausedTyping = false;
  var pausedScroll = false;
  var pausedTemp = false;

  var scrollTimer = null;
  var tempTimer = null;
  var ambientTimer = null;
  var initialShotTimer = null;
  var rafId = null;
  var lastTs = 0;

  var rockets = [];
  var particles = [];
  var burstsFired = 0;
  var framesRendered = 0;
  var canvasDirty = false;

  function isMobileViewport() {
    return width < 768;
  }

  function maxParticlesLimit() {
    var base = isMobileViewport() ? 50 : 90;
    if (mode === 'lite') return isMobileViewport() ? 26 : 45;
    if (mode === 'off') return 0;
    return base;
  }

  function isPaused() {
    return (
      mode === 'off' ||
      reducedMotion ||
      document.hidden ||
      pausedOverlay ||
      pausedTyping ||
      pausedScroll ||
      pausedTemp
    );
  }

  function pauseReasons() {
    var out = [];
    if (mode === 'off') out.push('mode:off');
    if (reducedMotion) out.push('reduced-motion');
    if (document.hidden) out.push('hidden-tab');
    if (pausedOverlay) out.push('overlay');
    if (pausedTyping) out.push('typing');
    if (pausedScroll) out.push('scroll');
    if (pausedTemp) out.push('temp');
    return out;
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    width = window.innerWidth || 1280;
    height = window.innerHeight || 800;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvasDirty = false;
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#FFE8C1').replace('#', '');
    var n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  var RGB_JADE = PALETTE_JADE.map(hexToRgb);
  var RGB_RUBY = PALETTE_RUBY.map(hexToRgb);
  var RGB_PALETTE = RGB_JADE;

  function pickColor() {
    return RGB_PALETTE[Math.floor(Math.random() * RGB_PALETTE.length)];
  }

  function clearCanvasOnce() {
    if (canvasDirty && ctx && width && height) {
      ctx.clearRect(0, 0, width, height);
      canvasDirty = false;
    }
  }

  function clearAmbientTimers() {
    clearTimeout(ambientTimer);
    ambientTimer = null;
    clearTimeout(initialShotTimer);
    initialShotTimer = null;
  }

  function clearCanvasAndStop() {
    clearAmbientTimers();
    rockets.length = 0;
    particles.length = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
    clearCanvasOnce();
  }

  function suspendRaf() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
    clearCanvasOnce();
  }

  function ensureLoop() {
    if (!canvas || !ctx) return;
    if (isPaused()) return;
    if (!rafId && (rockets.length > 0 || particles.length > 0)) {
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  function spawnBurstParticles(x, y, count, speedScale, lifeScale) {
    var cap = maxParticlesLimit();
    if (cap <= 0) return;
    var room = cap - particles.length;
    if (room <= 0) return;
    var actual = Math.min(count, room);
    var primary = pickColor();
    var secondary = pickColor();

    for (var i = 0; i < actual; i++) {
      var angle = (Math.PI * 2 * i) / actual + (Math.random() - 0.5) * 0.25;
      var spd = (68 + Math.random() * 135) * (speedScale || 1);
      var depth = 0.55 + Math.random() * 0.5;
      particles.push({
        x: x,
        y: y,
        px: x,
        py: y,
        vx: Math.cos(angle) * spd * depth,
        vy: Math.sin(angle) * spd * depth - 14,
        drag: 0.945 - Math.random() * 0.015,
        gravity: 48 + Math.random() * 24,
        age: 0,
        life: (1.05 + Math.random() * 0.7) * (lifeScale || 1),
        size: (1.55 + Math.random() * 1.45) * depth,
        alpha: (0.65 + Math.random() * 0.35) * depth,
        twinkle: Math.random() > 0.45,
        phase: Math.random() * Math.PI * 2,
        c: Math.random() > 0.7 ? secondary : primary
      });
    }
    burstsFired++;
    ensureLoop();
  }

  function launchRocket(startX, startY, targetX, targetY, burstCount) {
    if (isPaused() || !canvas || !ctx) return;
    if (rockets.length >= 2) return;
    var fuse = 0.42 + Math.random() * 0.2;
    rockets.push({
      x: startX,
      y: startY,
      vx: (targetX - startX) / fuse,
      vy: (targetY - startY) / fuse - 80,
      gravity: 190,
      age: 0,
      fuse: fuse,
      burstCount: burstCount,
      c: pickColor(),
      trail: []
    });
    ensureLoop();
  }

  function step(ts) {
    if (isPaused()) {
      suspendRaf();
      return;
    }
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.04, Math.max(0.008, (ts - lastTs) / 1000));
    lastTs = ts;
    framesRendered++;

    ctx.clearRect(0, 0, width, height);
    canvasDirty = rockets.length > 0 || particles.length > 0;

    var masterOpacity = mode === 'lite' ? 0.58 : 0.88;
    var i;

    for (i = rockets.length - 1; i >= 0; i--) {
      var r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 7) r.trail.shift();
      r.vy += r.gravity * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.age += dt;

      for (var t = 0; t < r.trail.length; t++) {
        var pt = r.trail[t];
        var ta = ((t + 1) / r.trail.length) * masterOpacity * 0.75;
        ctx.fillStyle = 'rgba(' + r.c.r + ',' + r.c.g + ',' + r.c.b + ',' + ta.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(' + r.c.r + ',' + r.c.g + ',' + r.c.b + ',' + (masterOpacity * 0.25).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(' + r.c.r + ',' + r.c.g + ',' + r.c.b + ',' + masterOpacity.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
      ctx.fill();

      if (r.age >= r.fuse) {
        spawnBurstParticles(r.x, r.y, r.burstCount || 22, 0.95, 1.0);
        rockets.splice(i, 1);
      }
    }

    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.px = p.x;
      p.py = p.y;
      var drag = Math.pow(p.drag, dt * 60);
      p.vx *= drag;
      p.vy = p.vy * drag + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.age += dt;

      var prog = p.age / p.life;
      if (prog >= 1) {
        particles.splice(i, 1);
        continue;
      }

      var decay = Math.pow(1 - prog, 1.75);
      var twinkle = p.twinkle ? 0.74 + 0.26 * Math.sin(p.age * 16 + p.phase) : 1;
      var alpha = Math.max(0, Math.min(1, p.alpha * decay * twinkle * masterOpacity * 1.25));

      ctx.strokeStyle = 'rgba(' + p.c.r + ',' + p.c.g + ',' + p.c.b + ',' + (alpha * 0.8).toFixed(3) + ')';
      ctx.lineWidth = p.size * 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(' + p.c.r + ',' + p.c.g + ',' + p.c.b + ',' + (alpha * 0.24).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(' + p.c.r + ',' + p.c.g + ',' + p.c.b + ',' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rockets.length > 0 || particles.length > 0) {
      rafId = requestAnimationFrame(step);
    } else {
      clearCanvasOnce();
      rafId = null;
      lastTs = 0;
    }
  }

  function fireAmbientRocket() {
    var sx = width * (0.14 + Math.random() * 0.72);
    var sy = Math.min(height * 0.55, 420);
    var tx = width * (0.16 + Math.random() * 0.72);
    var ty = Math.min(Math.max(48, height - 110), 72 + Math.random() * 148);
    var count = mode === 'lite' ? 16 : (isMobileViewport() ? 20 : 28);
    launchRocket(sx, sy, tx, ty, count);
  }

  function scheduleAmbient() {
    clearTimeout(ambientTimer);
    ambientTimer = null;
    if (mode === 'off' || reducedMotion || theme === 'default') return;
    var minDelay = mode === 'lite' ? 4000 : 2200;
    var maxSpan = mode === 'lite' ? 2200 : 1600;
    var delay = minDelay + Math.random() * maxSpan;
    ambientTimer = setTimeout(function () {
      if (!isPaused() && theme !== 'default') {
        fireAmbientRocket();
      }
      scheduleAmbient();
    }, delay);
  }

  function triggerBurst(x, y, kind) {
    if (isPaused() || !canvas || !ctx || theme === 'default') return;
    var px = Number.isFinite(Number(x)) ? Number(x) : width * 0.5;
    var py = Number.isFinite(Number(y)) ? Number(y) : height * 0.35;
    if (kind === 'touch') {
      var touchCount = mode === 'lite' ? 8 : (isMobileViewport() ? 12 : 16);
      spawnBurstParticles(px, py, touchCount, 0.72, 0.72);
    } else if (kind === 'celebrate') {
      var celCount = mode === 'lite' ? 18 : (isMobileViewport() ? 24 : 34);
      spawnBurstParticles(px, py, celCount, 1.05, 1.05);
    } else {
      var ambCount = mode === 'lite' ? 16 : (isMobileViewport() ? 20 : 28);
      spawnBurstParticles(px, py, ambCount, 0.9, 0.95);
    }
  }

  function triggerCelebrate() {
    if (isPaused() || !canvas || !ctx || theme === 'default') return;
    triggerBurst(width * 0.82, 74, 'celebrate');
    setTimeout(function () {
      if (!isPaused() && theme !== 'default') triggerBurst(width * 0.22, 86, 'celebrate');
    }, 240);
  }

  function triggerWelcome() {
    if (isPaused() || !canvas || !ctx || theme === 'default') return;
    launchRocket(width * 0.82, 220, width * 0.84, 62, isMobileViewport() ? 20 : 28);
    setTimeout(function () {
      if (!isPaused() && theme !== 'default') launchRocket(width * 0.16, 200, width * 0.18, 68, isMobileViewport() ? 16 : 22);
    }, 320);
  }

  function pauseTemporarily(ms) {
    pausedTemp = true;
    clearTimeout(tempTimer);
    suspendRaf();
    tempTimer = setTimeout(function () {
      pausedTemp = false;
      ensureLoop();
    }, Math.max(80, Number(ms) || 260));
  }

  function setMode(nextMode) {
    var m = nextMode === 'lite' || nextMode === 'off' ? nextMode : 'full';
    mode = m;
    if (m === 'off') {
      clearCanvasAndStop();
    } else {
      scheduleAmbient();
    }
  }

  function setTheme(nextTheme) {
    theme = nextTheme === 'default' ? 'default' : (nextTheme === 'tet-2027' ? 'tet-2027' : 'jade-2027');
    RGB_PALETTE = theme === 'tet-2027' ? RGB_RUBY : RGB_JADE;
    if (theme === 'default') {
      clearCanvasAndStop();
    } else if (mode !== 'off') {
      scheduleAmbient();
    }
  }

  function setPausedOverlay(paused) {
    pausedOverlay = !!paused;
    if (pausedOverlay) {
      suspendRaf();
    } else {
      ensureLoop();
    }
  }

  function setPausedTyping(paused) {
    pausedTyping = !!paused;
    if (pausedTyping) {
      suspendRaf();
    } else {
      ensureLoop();
    }
  }

  function handleScrollPause() {
    if (!pausedScroll) {
      pausedScroll = true;
      suspendRaf();
    }
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      pausedScroll = false;
      ensureLoop();
    }, 240);
  }

  function handleFocusIn(e) {
    var el = e && e.target;
    if (!el) return;
    var tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) {
      setPausedTyping(true);
    }
  }

  function handleFocusOut() {
    setTimeout(function () {
      var ae = document.activeElement;
      var tag = ae && ae.tagName;
      var typing = !!(ae && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable));
      setPausedTyping(typing);
    }, 30);
  }

  var boundListeners = false;
  function init(canvasEl) {
    canvas = canvasEl || document.getElementById('fireworksCanvas');
    if (!canvas || !canvas.getContext) return false;
    ctx = canvas.getContext('2d', { alpha: true });

    var rmQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = !!(rmQuery && rmQuery.matches);

    if (!boundListeners) {
      boundListeners = true;
      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('scroll', handleScrollPause, { passive: true, capture: true });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          suspendRaf();
          clearAmbientTimers();
        } else {
          scheduleAmbient();
          ensureLoop();
        }
      });
      document.addEventListener('focusin', handleFocusIn, true);
      document.addEventListener('focusout', handleFocusOut, true);
      if (rmQuery && typeof rmQuery.addEventListener === 'function') {
        rmQuery.addEventListener('change', function (ev) {
          reducedMotion = !!ev.matches;
          if (reducedMotion) clearCanvasAndStop();
          else scheduleAmbient();
        });
      }
    }

    resize();
    scheduleAmbient();
    clearTimeout(initialShotTimer);
    if (!isPaused() && theme !== 'default') {
      initialShotTimer = setTimeout(function () {
        initialShotTimer = null;
        if (!isPaused() && theme !== 'default' && !rockets.length && !particles.length) {
          fireAmbientRocket();
        }
      }, 900);
    }
    return true;
  }

  function stats() {
    return {
      mode: mode,
      theme: theme,
      activeParticles: particles.length,
      activeRockets: rockets.length,
      maxParticles: maxParticlesLimit(),
      rafRunning: rafId !== null,
      paused: isPaused(),
      pauseReasons: pauseReasons(),
      burstsFired: burstsFired,
      framesRendered: framesRendered,
      reducedMotion: reducedMotion
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      init();
    });
  } else {
    init();
  }

  NS.fireworks = {
    init: init,
    setMode: setMode,
    getMode: function () { return mode; },
    setTheme: setTheme,
    setPausedOverlay: setPausedOverlay,
    setPausedTyping: setPausedTyping,
    pauseTemporarily: pauseTemporarily,
    triggerBurst: triggerBurst,
    triggerCelebrate: triggerCelebrate,
    triggerWelcome: triggerWelcome,
    stats: stats
  };
})();
