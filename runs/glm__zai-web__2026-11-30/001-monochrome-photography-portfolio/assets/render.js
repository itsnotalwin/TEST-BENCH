/* ============================================================
   CONCRETE HOUR — procedural tonal plates
   Every image on this site is drawn in the browser from a seed.
   No external files, no colour: black, white and the greys between.
   ============================================================ */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;

  /* ---------- primitives ---------- */

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function g(v) {
    v = Math.round(Math.max(0, Math.min(255, v)));
    return 'rgb(' + v + ',' + v + ',' + v + ')';
  }
  function rgba(v, a) {
    v = Math.round(Math.max(0, Math.min(255, v)));
    return 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')';
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function canFilter(ctx) {
    try { return typeof ctx.filter === 'string'; } catch (e) { return false; }
  }

  /* ---------- grain ---------- */

  var grainPat = null;
  function grain(ctx) {
    if (grainPat) return grainPat;
    var n = document.createElement('canvas');
    n.width = 220; n.height = 220;
    var c = n.getContext('2d');
    var img = c.createImageData(220, 220);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 128 + (Math.random() - 0.5) * 210;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    grainPat = ctx.createPattern(n, 'repeat');
    return grainPat;
  }

  /* ---------- finishing ---------- */

  function soften(ctx, w, h) {
    if (!canFilter(ctx)) return;
    var px = Math.max(0.6, w * 0.0013);
    var tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = h;
    var t = tmp.getContext('2d');
    t.filter = 'blur(' + px.toFixed(2) + 'px)';
    t.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
  }

  function finish(ctx, w, h, o) {
    o = o || {};
    var vig = o.vignette == null ? 0.32 : o.vignette;
    if (vig > 0) {
      var vg = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.2,
        w * 0.5, h * 0.5, Math.max(w, h) * 0.82);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,' + vig + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }
    var fg = ctx.createLinearGradient(0, 0, 0, h);
    fg.addColorStop(0, 'rgba(238,238,238,0.09)');
    fg.addColorStop(0.2, 'rgba(238,238,238,0)');
    fg.addColorStop(0.86, 'rgba(0,0,0,0)');
    fg.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = o.grain == null ? 0.17 : o.grain;
    ctx.fillStyle = grain(ctx);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function sky(ctx, w, h, top, mid, bot) {
    var gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, g(top));
    gr.addColorStop(0.55, g(mid));
    gr.addColorStop(1, g(bot));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  }

  /* ============================================================
     TOWERS
     ============================================================ */

  function towerWide(ctx, w, h, r) {
    sky(ctx, w, h, 138 + r() * 16, 190 + r() * 8, 118);

    var sx = w * (0.52 + r() * 0.26), sy = h * (0.2 + r() * 0.12);
    var sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * 0.6);
    sun.addColorStop(0, 'rgba(255,255,255,0.58)');
    sun.addColorStop(0.2, 'rgba(255,255,255,0.26)');
    sun.addColorStop(0.6, 'rgba(255,255,255,0.06)');
    sun.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    /* distant skyline */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(2, w * 0.012) + 'px)'; }
    var x = -w * 0.1, base = h * 0.79;
    while (x < w * 1.1) {
      var bw = w * (0.05 + r() * 0.12), bh = h * (0.05 + r() * 0.17);
      ctx.fillStyle = g(112 + r() * 30);
      ctx.fillRect(x, base - bh, bw, bh + h * 0.16);
      x += bw + w * (0.004 + r() * 0.02);
    }
    if (canFilter(ctx)) ctx.restore();

    function slab(tx, ty, tw, th, base, cols, rows, light) {
      var gr = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      gr.addColorStop(0, g(base + 16));
      gr.addColorStop(0.45, g(base));
      gr.addColorStop(1, g(base - 10));
      ctx.fillStyle = gr;
      ctx.fillRect(tx, ty, tw, th);

      var padX = tw / cols * 0.2, padY = th / rows * 0.26;
      for (var c = 0; c < cols; c++) {
        for (var rr = 0; rr < rows; rr++) {
          var wx = tx + (c / cols) * tw + padX;
          var wy = ty + (rr / rows) * th + padY;
          var ww = tw / cols - padX * 2;
          var wh = th / rows - padY * 1.7;
          var t = r(), v;
          if (t > 0.88) v = 178 + r() * 58;
          else if (t > 0.6) v = 78 + r() * 44;
          else v = 14 + r() * 22;
          ctx.fillStyle = g(v);
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = 'rgba(255,255,255,' + (0.06 + (light || 0)) + ')';
          ctx.fillRect(wx, wy, ww, Math.max(1, wh * 0.22));
        }
      }
      /* mullions */
      ctx.fillStyle = 'rgba(10,10,10,0.30)';
      for (var m = 1; m < cols; m++) ctx.fillRect(tx + (m / cols) * tw - 1, ty, 2, th);
      for (var m2 = 1; m2 < rows; m2++) ctx.fillRect(tx, ty + (m2 / rows) * th - 1, tw, 2);

      /* sun wash across the face */
      var wash = ctx.createLinearGradient(tx, ty, tx + tw, ty);
      wash.addColorStop(0, 'rgba(255,255,255,0.16)');
      wash.addColorStop(0.5, 'rgba(255,255,255,0)');
      wash.addColorStop(1, 'rgba(0,0,0,0.10)');
      ctx.fillStyle = wash;
      ctx.fillRect(tx, ty, tw, th);
    }

    slab(w * (0.09 + r() * 0.04), h * (0.09 + r() * 0.05), w * (0.24 + r() * 0.05), h * (0.60 + r() * 0.05), 52, 6, 14, 0.02);
    slab(w * (0.54 + r() * 0.05), h * (0.25 + r() * 0.05), w * (0.19 + r() * 0.08), h * (0.48 + r() * 0.06), 72, 5, 11, 0.04);

    /* ground */
    var ground = ctx.createLinearGradient(0, h * 0.80, 0, h);
    ground.addColorStop(0, g(54));
    ground.addColorStop(1, g(14));
    ctx.fillStyle = ground;
    ctx.fillRect(0, h * 0.80, w, h * 0.20);

    /* haze band */
    var haze = ctx.createLinearGradient(0, h * 0.5, 0, h * 0.84);
    haze.addColorStop(0, 'rgba(228,228,228,0)');
    haze.addColorStop(0.5, 'rgba(228,228,228,0.20)');
    haze.addColorStop(1, 'rgba(228,228,228,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, h * 0.5, w, h * 0.34);
  }

  function towerSlab(ctx, w, h, r) {
    sky(ctx, w, h, 150, 196, 214);

    var topL = w * 0.255, topR = w * 0.745, botL = w * 0.09, botR = w * 0.91;
    var topY = h * 0.045, botY = h * 0.90;
    var rows = 24, cols = 6;

    /* body */
    ctx.beginPath();
    ctx.moveTo(topL, topY); ctx.lineTo(topR, topY);
    ctx.lineTo(botR, botY); ctx.lineTo(botL, botY);
    ctx.closePath();
    var gr = ctx.createLinearGradient(0, topY, 0, botY);
    gr.addColorStop(0, g(86));
    gr.addColorStop(0.35, g(62));
    gr.addColorStop(1, g(34));
    ctx.fillStyle = gr;
    ctx.fill();

    /* windows in perspective */
    for (var row = 0; row < rows; row++) {
      var t0 = row / rows, t1 = (row + 1) / rows;
      var y0 = lerp(topY, botY, t0), y1 = lerp(topY, botY, t1);
      var l0 = lerp(topL, botL, t0), r0 = lerp(topR, botR, t0);
      var l1 = lerp(topL, botL, t1), r1 = lerp(topR, botR, t1);
      for (var c = 0; c < cols; c++) {
        var a0 = (c + 0.17) / cols, a1 = (c + 0.83) / cols;
        var yTop = lerp(y0, y1, 0.16), yBot = lerp(y0, y1, 0.74);
        var xa = lerp(lerp(l0, r0, a0), lerp(l1, r1, a0), (yTop - y0) / (y1 - y0));
        var xb = lerp(lerp(l0, r0, a1), lerp(l1, r1, a1), (yTop - y0) / (y1 - y0));
        var xc = lerp(lerp(l0, r0, a1), lerp(l1, r1, a1), (yBot - y0) / (y1 - y0));
        var xd = lerp(lerp(l0, r0, a0), lerp(l1, r1, a0), (yBot - y0) / (y1 - y0));
        var v = r() > 0.9 ? 168 + r() * 60 : 18 + r() * 34;
        ctx.beginPath();
        ctx.moveTo(xa, yTop); ctx.lineTo(xb, yTop);
        ctx.lineTo(xc, yBot); ctx.lineTo(xd, yBot);
        ctx.closePath();
        var wg = ctx.createLinearGradient(0, yTop, 0, yBot);
        wg.addColorStop(0, g(v + 12));
        wg.addColorStop(1, g(v - 8));
        ctx.fillStyle = wg;
        ctx.fill();
      }
      /* spandrel */
      ctx.fillStyle = 'rgba(8,8,8,0.35)';
      ctx.beginPath();
      ctx.moveTo(l0, y0); ctx.lineTo(r0, y0);
      ctx.lineTo(r1, y1); ctx.lineTo(l1, y1);
      ctx.closePath();
      ctx.fill();
    }

    /* sun wash */
    var wash = ctx.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, 'rgba(255,255,255,0.18)');
    wash.addColorStop(0.42, 'rgba(255,255,255,0.02)');
    wash.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    /* ground */
    var ground = ctx.createLinearGradient(0, h * 0.9, 0, h);
    ground.addColorStop(0, g(40));
    ground.addColorStop(1, g(10));
    ctx.fillStyle = ground;
    ctx.fillRect(0, h * 0.9, w, h * 0.1);
  }

  function towerHaze(ctx, w, h, r) {
    sky(ctx, w, h, 176 + r() * 10, 224, 168);

    var sx = w * (0.3 + r() * 0.4), sy = h * (0.3 + r() * 0.16);
    var sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * 0.7);
    sun.addColorStop(0, 'rgba(255,255,255,0.85)');
    sun.addColorStop(0.3, 'rgba(255,255,255,0.35)');
    sun.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    /* a low, dissolving skyline */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(3, w * 0.02) + 'px)'; }
    var x = -w * 0.05;
    while (x < w * 1.05) {
      var bw = w * (0.07 + r() * 0.16), bh = h * (0.04 + r() * 0.13);
      ctx.fillStyle = g(150 + r() * 40);
      ctx.fillRect(x, h * 0.72 - bh, bw, bh + h * 0.2);
      x += bw + w * (0.01 + r() * 0.05);
    }
    if (canFilter(ctx)) ctx.restore();

    /* one near tower, dissolving into the sky */
    var tx = w * (0.56 + r() * 0.12), tw = w * 0.15, ty = h * (0.06 + r() * 0.05), th = h * 0.66;
    var gr = ctx.createLinearGradient(0, ty, 0, ty + th);
    gr.addColorStop(0, 'rgba(78,78,78,0)');
    gr.addColorStop(0.35, 'rgba(78,78,78,0.34)');
    gr.addColorStop(0.72, 'rgba(66,66,66,0.64)');
    gr.addColorStop(1, 'rgba(56,56,56,0.82)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(tx, ty + th);
    ctx.lineTo(tx, ty + th * 0.16);
    ctx.lineTo(tx + tw * 0.18, ty + th * 0.16);
    ctx.lineTo(tx + tw * 0.18, ty + th * 0.05);
    ctx.lineTo(tx + tw * 0.62, ty + th * 0.05);
    ctx.lineTo(tx + tw * 0.62, ty + th * 0.12);
    ctx.lineTo(tx + tw, ty + th * 0.12);
    ctx.lineTo(tx + tw, ty + th);
    ctx.closePath();
    ctx.fill();

    /* barely-there window texture */
    var cols = 4, rows = 9;
    for (var c = 0; c < cols; c++) {
      for (var rr = 0; rr < rows; rr++) {
        var t = (rr + 1) / rows;
        ctx.fillStyle = 'rgba(210,210,210,' + (0.05 + t * 0.22) + ')';
        ctx.fillRect(tx + tw * (0.12 + c * 0.22), ty + th * (0.06 + rr * 0.105), tw * 0.12, th * 0.042);
      }
    }

    /* the sun burning through the upper floors */
    var burn = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.42);
    burn.addColorStop(0, 'rgba(255,255,255,0.42)');
    burn.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = burn;
    ctx.fillRect(tx - w * 0.1, ty - h * 0.1, tw + w * 0.2, th * 0.8);

    /* fog bank */
    var fog = ctx.createLinearGradient(0, h * 0.42, 0, h);
    fog.addColorStop(0, 'rgba(232,232,232,0)');
    fog.addColorStop(0.45, 'rgba(232,232,232,0.62)');
    fog.addColorStop(1, 'rgba(216,216,216,0.92)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, h * 0.42, w, h * 0.58);
  }

  function towerCrop(ctx, w, h, r) {
    var wall = ctx.createLinearGradient(0, 0, w, h);
    wall.addColorStop(0, g(120));
    wall.addColorStop(0.5, g(96));
    wall.addColorStop(1, g(72));
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    var cols = 4, rows = 5;
    for (var c = 0; c < cols; c++) {
      for (var rr = 0; rr < rows; rr++) {
        var x = (c / cols) * w, y = (rr / rows) * h;
        var cw = w / cols, ch = h / rows;
        var pad = cw * 0.09;
        var v = r() > 0.8 ? 176 + r() * 50 : 26 + r() * 40;
        var wg = ctx.createLinearGradient(x, y, x, y + ch);
        wg.addColorStop(0, g(v + 26));
        wg.addColorStop(0.45, g(v));
        wg.addColorStop(1, g(Math.max(0, v - 20)));
        ctx.fillStyle = wg;
        ctx.fillRect(x + pad, y + ch * 0.16, cw - pad * 2, ch * 0.66);

        /* reflection streak */
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(x + pad, y + ch * 0.16);
        ctx.lineTo(x + pad + cw * 0.16, y + ch * 0.16);
        ctx.lineTo(x + pad + cw * 0.02, y + ch * 0.82);
        ctx.lineTo(x + pad, y + ch * 0.82);
        ctx.closePath();
        ctx.fill();

        /* frame */
        ctx.strokeStyle = 'rgba(14,14,14,0.55)';
        ctx.lineWidth = Math.max(2, w * 0.006);
        ctx.strokeRect(x + pad, y + ch * 0.16, cw - pad * 2, ch * 0.66);
      }
    }

    /* balcony slabs */
    for (var b = 1; b < rows; b++) {
      var by = (b / rows) * h;
      ctx.fillStyle = 'rgba(24,24,24,0.55)';
      ctx.fillRect(0, by - h * 0.012, w, h * 0.024);
      ctx.fillStyle = 'rgba(236,236,236,0.35)';
      ctx.fillRect(0, by - h * 0.012, w, Math.max(1, h * 0.004));
    }

    /* the diagonal shadow of the building opposite */
    ctx.beginPath();
    ctx.moveTo(0, h * (0.1 + r() * 0.15));
    ctx.lineTo(w * (0.45 + r() * 0.2), 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * (0.55 + r() * 0.15));
    ctx.lineTo(0, h);
    ctx.closePath();
    var sg = ctx.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, 'rgba(6,6,6,0.62)');
    sg.addColorStop(1, 'rgba(6,6,6,0.30)');
    ctx.fillStyle = sg;
    ctx.fill();

    /* lit edge */
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(w * 0.015, 0, Math.max(2, w * 0.006), h);
  }

  function towerBalcony(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, g(150));
    bg.addColorStop(1, g(104));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    var bands = 3;
    for (var b = 0; b < bands; b++) {
      var y = h * (0.08 + b * 0.3);
      /* recessed window wall */
      var wg = ctx.createLinearGradient(0, y, 0, y + h * 0.2);
      wg.addColorStop(0, g(28));
      wg.addColorStop(1, g(46));
      ctx.fillStyle = wg;
      ctx.fillRect(0, y, w, h * 0.2);

      /* balcony slab */
      ctx.fillStyle = g(196);
      ctx.fillRect(0, y + h * 0.2, w, h * 0.045);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, y + h * 0.245, w, h * 0.022);

      /* railings */
      var n = 26;
      for (var i = 0; i < n; i++) {
        var x = (i / n) * w + w * 0.004;
        ctx.fillStyle = 'rgba(232,232,232,0.72)';
        ctx.fillRect(x, y + h * 0.055, Math.max(1.5, w * 0.0035), h * 0.145);
      }
      ctx.fillStyle = 'rgba(240,240,240,0.9)';
      ctx.fillRect(0, y + h * 0.052, w, Math.max(2, h * 0.006));

      /* a bit of washing, occasionally */
      if (r() > 0.55) {
        ctx.fillStyle = 'rgba(228,228,228,0.75)';
        var wx = w * (0.1 + r() * 0.7);
        ctx.fillRect(wx, y + h * 0.06, w * (0.02 + r() * 0.04), h * (0.05 + r() * 0.05));
      }
    }

    /* shadow of the slab above */
    var sh = ctx.createLinearGradient(0, 0, 0, h * 0.16);
    sh.addColorStop(0, 'rgba(0,0,0,0.35)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, w, h * 0.16);
  }

  /* ============================================================
     STAIRWELLS
     ============================================================ */

  function stairSpiral(ctx, w, h, r) {
    ctx.fillStyle = g(13);
    ctx.fillRect(0, 0, w, h);

    var cx = w * 0.5, cy = h * 0.42;
    var gl = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.9);
    gl.addColorStop(0, 'rgba(180,180,180,0.18)');
    gl.addColorStop(0.5, 'rgba(180,180,180,0.04)');
    gl.addColorStop(1, 'rgba(180,180,180,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    var steps = 46;
    for (var i = 0; i < steps; i++) {
      var t = i / steps;
      var rad = w * (0.10 + t * 0.34);
      var a0 = t * 5.6 + 0.35;
      var a1 = a0 + 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, rad, a0, a1);
      ctx.strokeStyle = rgba(186 + r() * 50, 0.03 + t * 0.26);
      ctx.lineWidth = 1 + t * w * 0.007;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rad, a1 - 0.05, a1);
      ctx.strokeStyle = rgba(246, 0.10 + t * 0.34);
      ctx.lineWidth = 1 + t * 2;
      ctx.stroke();
    }
    ctx.restore();

    /* the slit */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(2, w * 0.02) + 'px)'; }
    ctx.fillStyle = 'rgba(250,250,250,0.6)';
    ctx.beginPath();
    ctx.moveTo(w * 0.60, 0); ctx.lineTo(w * 0.70, 0);
    ctx.lineTo(w * 0.50, h * 0.9); ctx.lineTo(w * 0.415, h * 0.9);
    ctx.closePath(); ctx.fill();
    if (canFilter(ctx)) ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(w * 0.60, 0); ctx.lineTo(w * 0.622, 0);
    ctx.lineTo(w * 0.422, h * 0.9); ctx.lineTo(w * 0.415, h * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    /* bottom flights */
    for (var s = 0; s < 15; s++) {
      var yy = h * 0.6 + s * h * 0.026;
      var xx = w * 0.01 + s * w * 0.03;
      var ww2 = w * 0.30 - s * w * 0.005;
      ctx.fillStyle = g(18 + s * 2.4);
      ctx.fillRect(xx, yy, ww2, h * 0.024);
      ctx.fillStyle = rgba(214, 0.05 + s * 0.007);
      ctx.fillRect(xx, yy, ww2, 1);
    }

    for (var d = 0; d < 240; d++) {
      var t2 = r();
      ctx.fillStyle = rgba(255, 0.05 + r() * 0.16);
      ctx.fillRect(w * (0.60 - t2 * 0.19) + (r() - 0.5) * w * 0.1, t2 * h * 0.9, 1 + r() * 1.5, 1 + r() * 1.5);
    }
  }

  function stairWell(ctx, w, h, r) {
    ctx.fillStyle = g(11);
    ctx.fillRect(0, 0, w, h);

    var cx = w * 0.5, cy = h * 0.58;
    /* the bright bottom of the well */
    var glow = ctx.createRadialGradient(cx, cy + h * 0.05, 0, cx, cy + h * 0.05, w * 0.32);
    glow.addColorStop(0, 'rgba(236,236,236,0.75)');
    glow.addColorStop(0.5, 'rgba(200,200,200,0.18)');
    glow.addColorStop(1, 'rgba(200,200,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    /* receding landings */
    for (var i = 11; i >= 0; i--) {
      var t = i / 11;
      var sw = w * (0.46 + t * 0.72);
      var sh = h * (0.34 + t * 0.62);
      var ox = (r() - 0.5) * w * 0.03;
      var oy = (r() - 0.5) * h * 0.02;
      ctx.save();
      ctx.translate(cx + ox, cy + oy);
      ctx.strokeStyle = rgba(150 + t * 40, 0.10 + (1 - t) * 0.16);
      ctx.lineWidth = Math.max(1.5, w * 0.004 * (0.4 + t));
      ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
      ctx.restore();
    }

    /* four corner piers receding */
    for (var p = 0; p < 4; p++) {
      var ang = Math.PI / 4 + p * Math.PI / 2;
      var x0 = cx + Math.cos(ang) * w * 0.5, y0 = cy + Math.sin(ang) * h * 0.5;
      var x1 = cx + Math.cos(ang) * w * 0.08, y1 = cy + Math.sin(ang) * h * 0.08;
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.strokeStyle = 'rgba(6,6,6,0.85)';
      ctx.lineWidth = Math.max(3, w * 0.02);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,190,190,0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    /* handrail spiral, near */
    ctx.beginPath();
    for (var a = 0; a < 26; a++) {
      var tt = a / 25;
      var rad = w * (0.12 + tt * 0.36);
      var an = tt * 4.2 + 0.6;
      var px = cx + Math.cos(an) * rad, py = cy + Math.sin(an) * rad * 0.8;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(238,238,238,0.55)';
    ctx.lineWidth = Math.max(2, w * 0.006);
    ctx.stroke();
  }

  function stairFlight(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, g(92));
    bg.addColorStop(0.55, g(150));
    bg.addColorStop(1, g(196));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    /* the flight, rising left to right */
    var steps = 11;
    var x0 = -w * 0.05, y0 = h * 0.95;
    var rise = h * 0.075, run = w * 0.11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (var i = 0; i < steps; i++) {
      ctx.lineTo(x0 + i * run, y0 - i * rise);
      ctx.lineTo(x0 + (i + 1) * run, y0 - i * rise);
      if (i < steps - 1) ctx.lineTo(x0 + (i + 1) * run, y0 - (i + 1) * rise);
    }
    ctx.lineTo(w * 1.05, h * 1.05);
    ctx.lineTo(x0, h * 1.05);
    ctx.closePath();
    var mg = ctx.createLinearGradient(0, h * 0.3, 0, h);
    mg.addColorStop(0, g(120));
    mg.addColorStop(0.5, g(58));
    mg.addColorStop(1, g(26));
    ctx.fillStyle = mg;
    ctx.fill();

    /* treads */
    for (var s = 0; s < steps; s++) {
      var tx = x0 + s * run, ty = y0 - s * rise;
      ctx.fillStyle = 'rgba(240,240,240,' + (0.55 - s * 0.03) + ')';
      ctx.fillRect(tx, ty, run, Math.max(2, h * 0.006));
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(tx, ty + Math.max(2, h * 0.006), run, Math.max(1, h * 0.003));
    }

    /* handrail */
    ctx.beginPath();
    ctx.moveTo(-w * 0.02, h * 0.55);
    ctx.lineTo(w * 1.02, h * 0.12);
    ctx.strokeStyle = 'rgba(250,250,250,0.85)';
    ctx.lineWidth = Math.max(3, w * 0.009);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = Math.max(1, w * 0.002);
    ctx.stroke();

    /* the wall opposite, out of focus */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(2, w * 0.01) + 'px)'; }
    ctx.fillStyle = 'rgba(30,30,30,0.35)';
    ctx.fillRect(w * 0.62, 0, w * 0.38, h);
    if (canFilter(ctx)) ctx.restore();
  }

  function stairRail(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, g(72));
    bg.addColorStop(0.6, g(126));
    bg.addColorStop(1, g(168));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    /* wall light */
    var gl = ctx.createRadialGradient(w * 0.72, h * 0.18, 0, w * 0.72, h * 0.18, w * 0.7);
    gl.addColorStop(0, 'rgba(255,255,255,0.42)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, w, h);

    /* the rail: a thick sweeping curve */
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, h * 0.78);
    ctx.bezierCurveTo(w * 0.34, h * 0.62, w * 0.62, h * 0.52, w * 1.05, h * 0.14);
    ctx.strokeStyle = 'rgba(18,18,18,0.55)';
    ctx.lineWidth = h * 0.085;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, h * 0.76);
    ctx.bezierCurveTo(w * 0.34, h * 0.60, w * 0.62, h * 0.50, w * 1.05, h * 0.12);
    var rg = ctx.createLinearGradient(0, h * 0.8, w, h * 0.1);
    rg.addColorStop(0, g(212));
    rg.addColorStop(0.6, g(238));
    rg.addColorStop(1, g(206));
    ctx.strokeStyle = rg;
    ctx.lineWidth = h * 0.06;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, h * 0.745);
    ctx.bezierCurveTo(w * 0.34, h * 0.585, w * 0.62, h * 0.485, w * 1.05, h * 0.105);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(2, h * 0.012);
    ctx.stroke();
    ctx.restore();

    /* bracket */
    ctx.fillStyle = 'rgba(20,20,20,0.7)';
    ctx.fillRect(w * 0.16, h * 0.665, Math.max(4, w * 0.018), h * 0.28);
  }

  function stairLanding(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, g(38));
    bg.addColorStop(0.7, g(56));
    bg.addColorStop(1, g(24));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    /* floor */
    var fl = ctx.createLinearGradient(0, h * 0.62, 0, h);
    fl.addColorStop(0, g(96));
    fl.addColorStop(1, g(34));
    ctx.fillStyle = fl;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    /* door */
    var dx = w * 0.38, dy = h * 0.16, dw = w * 0.24, dh = h * 0.5;
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(3, w * 0.02) + 'px)'; }
    ctx.fillStyle = 'rgba(248,248,248,0.92)';
    ctx.fillRect(dx, dy, dw, dh);
    if (canFilter(ctx)) ctx.restore();
    ctx.strokeStyle = 'rgba(10,10,10,0.8)';
    ctx.lineWidth = Math.max(3, w * 0.01);
    ctx.strokeRect(dx, dy, dw, dh);

    /* light pool */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(4, w * 0.035) + 'px)'; }
    ctx.fillStyle = 'rgba(250,250,250,0.30)';
    ctx.beginPath();
    ctx.moveTo(dx, h * 0.66); ctx.lineTo(dx + dw, h * 0.66);
    ctx.lineTo(dx + dw * 1.9, h * 1.02); ctx.lineTo(dx - dw * 0.9, h * 1.02);
    ctx.closePath(); ctx.fill();
    if (canFilter(ctx)) ctx.restore();

    /* stair edge on the left */
    ctx.beginPath();
    ctx.moveTo(0, h * 0.44); ctx.lineTo(w * 0.22, h * 0.52);
    ctx.lineTo(w * 0.22, h * 0.66); ctx.lineTo(0, h * 0.62);
    ctx.closePath();
    ctx.fillStyle = g(72);
    ctx.fill();

    /* handrail shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, h * 0.30, w * 0.3, Math.max(3, h * 0.012));
  }

  function stairExit(ctx, w, h, r) {
    ctx.fillStyle = g(8);
    ctx.fillRect(0, 0, w, h);

    /* descending steps */
    for (var i = 0; i < 16; i++) {
      var y = h * (0.34 + i * 0.042);
      var inset = w * (0.06 + i * 0.012);
      ctx.fillStyle = g(14 + i * 2.6);
      ctx.fillRect(inset, y, w - inset * 2, h * 0.038);
      ctx.fillStyle = rgba(200, 0.04 + i * 0.008);
      ctx.fillRect(inset, y, w - inset * 2, Math.max(1, h * 0.003));
    }

    /* doorway */
    var dx = w * 0.40, dy = h * 0.1, dw = w * 0.2, dh = h * 0.26;
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(4, w * 0.03) + 'px)'; }
    var dg = ctx.createLinearGradient(0, dy, 0, dy + dh);
    dg.addColorStop(0, 'rgba(255,255,255,0.95)');
    dg.addColorStop(1, 'rgba(220,220,220,0.55)');
    ctx.fillStyle = dg;
    ctx.fillRect(dx, dy, dw, dh);
    if (canFilter(ctx)) ctx.restore();

    /* walls closing in */
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w * 0.40, 0); ctx.lineTo(w * 0.30, h); ctx.lineTo(0, h);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w, 0); ctx.lineTo(w * 0.60, 0); ctx.lineTo(w * 0.70, h); ctx.lineTo(w, h);
    ctx.closePath(); ctx.fill();

    /* flare on the nearest step */
    var fl = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, w * 0.3);
    fl.addColorStop(0, 'rgba(255,255,255,0.16)');
    fl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fl;
    ctx.fillRect(0, h * 0.3, w, h * 0.4);
  }

  /* ============================================================
     FACADES
     ============================================================ */

  function facadeElevation(ctx, w, h, r, snowOn) {
    sky(ctx, w, h, 168 + r() * 10, 206, 218);

    var bx = w * 0.05, by = h * 0.14, bw = w * 0.90, bh = h * 0.66;

    var sh = ctx.createLinearGradient(0, by, 0, by + h * 0.05);
    sh.addColorStop(0, 'rgba(0,0,0,0.28)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(bx, by, bw, h * 0.05);

    var body = ctx.createLinearGradient(0, by, 0, by + bh);
    body.addColorStop(0, g(112));
    body.addColorStop(0.5, g(94));
    body.addColorStop(1, g(76));
    ctx.fillStyle = body;
    ctx.fillRect(bx, by, bw, bh);

    var floors = 11, bays = 9;
    for (var f = 0; f <= floors; f++) {
      var fy = by + (f / floors) * bh;
      ctx.fillStyle = 'rgba(24,24,24,0.45)';
      ctx.fillRect(bx, fy, bw, Math.max(1, h * 0.003));
      ctx.fillStyle = 'rgba(242,242,242,0.22)';
      ctx.fillRect(bx, fy + Math.max(1, h * 0.003), bw, 1);
    }
    for (var c = 0; c < bays; c++) {
      for (var f2 = 0; f2 < floors; f2++) {
        var cellW = bw / bays, cellH = bh / floors;
        var wx = bx + c * cellW + cellW * 0.2;
        var wy = by + f2 * cellH + cellH * 0.16;
        var ww = cellW * 0.6, wh = cellH * 0.5;
        var t = r(), v;
        if (t > 0.9) v = 214 + r() * 30;
        else if (t > 0.62) v = 120 + r() * 52;
        else if (t > 0.3) v = 40 + r() * 30;
        else v = 14 + r() * 20;
        ctx.fillStyle = g(v);
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(18,18,18,0.5)';
        ctx.fillRect(wx + ww * 0.47, wy, Math.max(1, ww * 0.05), wh);
        if (r() > 0.72) {
          ctx.fillStyle = 'rgba(24,24,24,0.6)';
          ctx.fillRect(wx - cellW * 0.07, wy + wh, ww + cellW * 0.14, Math.max(2, h * 0.005));
          if (snowOn) {
            ctx.fillStyle = 'rgba(250,250,250,0.92)';
            ctx.fillRect(wx - cellW * 0.07, wy + wh - Math.max(1, h * 0.004), ww + cellW * 0.14, Math.max(2, h * 0.007));
          }
        }
      }
    }

    for (var p = 0; p < 3; p++) {
      var px = bx + bw * (0.1 + p * 0.36 + r() * 0.05);
      ctx.fillStyle = 'rgba(22,22,22,0.6)';
      ctx.fillRect(px, by, Math.max(2, w * 0.0035), bh);
    }

    var snow = ctx.createLinearGradient(0, by + bh, 0, h);
    snow.addColorStop(0, g(238));
    snow.addColorStop(0.45, g(224));
    snow.addColorStop(1, g(snowOn ? 206 : 200));
    ctx.fillStyle = snow;
    ctx.fillRect(0, by + bh, w, h - (by + bh));

    if (snowOn) {
      if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(3, w * 0.02) + 'px)'; }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, by + bh + h * 0.015, w * 0.55, h * 0.04, 0, 0, TAU);
      ctx.fill();
      if (canFilter(ctx)) ctx.restore();
    }

    /* figure at the entrance */
    var fx = bx + bw * (0.42 + r() * 0.14), fh = h * 0.042;
    ctx.fillStyle = g(snowOn ? 30 : 22);
    ctx.fillRect(fx, by + bh - fh, Math.max(2, w * 0.004), fh);
    ctx.beginPath();
    ctx.arc(fx + w * 0.002, by + bh - fh - h * 0.0055, h * 0.005, 0, TAU);
    ctx.fill();
  }

  function facadeGrid(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, g(150));
    bg.addColorStop(1, g(112));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    var cols = 3, rows = 3;
    for (var c = 0; c < cols; c++) {
      for (var rr = 0; rr < rows; rr++) {
        var x = c * w / cols, y = rr * h / rows;
        var cw = w / cols, ch = h / rows;
        var v = r() > 0.72 ? 210 + r() * 34 : 22 + r() * 46;
        var wg = ctx.createLinearGradient(x, y, x, y + ch);
        wg.addColorStop(0, g(v + 18));
        wg.addColorStop(0.6, g(v));
        wg.addColorStop(1, g(Math.max(0, v - 24)));
        ctx.fillStyle = wg;
        ctx.fillRect(x + cw * 0.07, y + ch * 0.07, cw * 0.86, ch * 0.86);
        ctx.strokeStyle = 'rgba(12,12,12,0.6)';
        ctx.lineWidth = Math.max(3, w * 0.008);
        ctx.strokeRect(x + cw * 0.07, y + ch * 0.07, cw * 0.86, ch * 0.86);
        ctx.fillStyle = 'rgba(16,16,16,0.45)';
        ctx.fillRect(x + cw * 0.48, y + ch * 0.07, Math.max(2, cw * 0.03), ch * 0.86);
      }
    }

    /* grime streaks */
    for (var i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.02 + r() * 0.05) + ')';
      ctx.fillRect(r() * w, 0, 1 + r() * 3, h);
    }
  }

  function facadeWalkway(ctx, w, h, r) {
    sky(ctx, w, h, 146, 196, 176);

    /* ceiling */
    ctx.fillStyle = g(56);
    ctx.fillRect(0, 0, w, h * 0.16);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, h * 0.155, w, Math.max(2, h * 0.005));

    /* receding columns */
    var n = 9;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      var x = w * (0.02 + t * 0.94);
      var cw = w * (0.075 - t * 0.055);
      ctx.fillStyle = g(44 - t * 10);
      ctx.fillRect(x, h * 0.16, cw, h * 0.5);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, h * 0.16, Math.max(1, cw * 0.16), h * 0.5);
    }

    /* balustrade */
    ctx.fillStyle = g(196);
    ctx.fillRect(0, h * 0.60, w, h * 0.022);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, h * 0.622, w, h * 0.012);
    for (var b = 0; b < 60; b++) {
      var bx = (b / 60) * w;
      ctx.fillStyle = 'rgba(230,230,230,0.55)';
      ctx.fillRect(bx, h * 0.634, Math.max(1, w * 0.0025), h * 0.06);
    }

    /* deck floor */
    var fl = ctx.createLinearGradient(0, h * 0.70, 0, h);
    fl.addColorStop(0, g(120));
    fl.addColorStop(1, g(52));
    ctx.fillStyle = fl;
    ctx.fillRect(0, h * 0.70, w, h * 0.30);

    /* light at the far end */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(3, w * 0.02) + 'px)'; }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(w * 0.86, h * 0.18, w * 0.14, h * 0.42);
    if (canFilter(ctx)) ctx.restore();
  }

  function facadeDusk(ctx, w, h, r) {
    var skyG = ctx.createLinearGradient(0, 0, 0, h);
    skyG.addColorStop(0, g(26));
    skyG.addColorStop(0.6, g(48));
    skyG.addColorStop(1, g(38));
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, w, h);

    var bx = w * 0.06, by = h * 0.16, bw = w * 0.88, bh = h * 0.64;
    var body = ctx.createLinearGradient(0, by, 0, by + bh);
    body.addColorStop(0, g(34));
    body.addColorStop(1, g(18));
    ctx.fillStyle = body;
    ctx.fillRect(bx, by, bw, bh);

    var floors = 12, bays = 10;
    for (var c = 0; c < bays; c++) {
      for (var f = 0; f < floors; f++) {
        var cellW = bw / bays, cellH = bh / floors;
        var wx = bx + c * cellW + cellW * 0.22;
        var wy = by + f * cellH + cellH * 0.2;
        var ww = cellW * 0.56, wh = cellH * 0.46;
        var t = r();
        var v = t > 0.86 ? 196 + r() * 52 : (t > 0.6 ? 42 + r() * 26 : 10 + r() * 14);
        ctx.fillStyle = g(v);
        ctx.fillRect(wx, wy, ww, wh);
      }
    }

    /* floor lines */
    for (var f2 = 1; f2 < floors; f2++) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(bx, by + (f2 / floors) * bh, bw, Math.max(1, h * 0.002));
    }

    /* street light pool */
    var lp = ctx.createRadialGradient(w * 0.5, h * 0.9, 0, w * 0.5, h * 0.9, w * 0.45);
    lp.addColorStop(0, 'rgba(230,230,230,0.28)');
    lp.addColorStop(1, 'rgba(230,230,230,0)');
    ctx.fillStyle = lp;
    ctx.fillRect(0, h * 0.7, w, h * 0.3);

    /* ground */
    ctx.fillStyle = g(16);
    ctx.fillRect(0, h * 0.86, w, h * 0.14);
  }

  /* ============================================================
     GEOMETRY
     ============================================================ */

  function geoRailing(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, g(212 + r() * 10));
    bg.addColorStop(0.5, g(182));
    bg.addColorStop(1, g(146));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(1, w * 0.003) + 'px)'; }
    ctx.fillStyle = g(240);
    ctx.beginPath();
    ctx.arc(w * (0.63 + r() * 0.08), h * 0.28, w * 0.15, 0, TAU);
    ctx.fill();
    if (canFilter(ctx)) ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-w * 0.05, h * (0.6 + r() * 0.08));
    ctx.lineTo(w * 1.05, h * (0.14 + r() * 0.1));
    ctx.lineTo(w * 1.05, h * 1.05);
    ctx.lineTo(-w * 0.05, h * 1.05);
    ctx.closePath();
    var dg = ctx.createLinearGradient(0, h * 0.3, 0, h);
    dg.addColorStop(0, g(78));
    dg.addColorStop(0.55, g(46));
    dg.addColorStop(1, g(22));
    ctx.fillStyle = dg;
    ctx.fill();

    var n = 8 + Math.floor(r() * 4), top = h * 0.42;
    for (var i = 0; i < n; i++) {
      var x = w * (0.07 + i * (0.87 / n));
      ctx.fillStyle = rgba(240, 0.55 + r() * 0.25);
      ctx.fillRect(x, top, Math.max(2, w * 0.005), h * 0.62);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + Math.max(2, w * 0.005), top, 1, h * 0.62);
    }
    ctx.fillStyle = rgba(248, 0.9);
    ctx.fillRect(w * 0.04, top, w * 0.92, Math.max(2, h * 0.006));

    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(w * 0.05, h * 0.9); ctx.lineTo(w * 0.95, h * 0.6);
    ctx.lineTo(w * 0.95, h * 0.72); ctx.lineTo(w * 0.05, h);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function geoCircle(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, g(206));
    bg.addColorStop(0.55, g(168));
    bg.addColorStop(1, g(120));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    /* a wall corner */
    ctx.beginPath();
    ctx.moveTo(w * 0.62, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(w * 0.52, h);
    ctx.closePath();
    var wg = ctx.createLinearGradient(w * 0.5, 0, w, 0);
    wg.addColorStop(0, g(96));
    wg.addColorStop(1, g(150));
    ctx.fillStyle = wg;
    ctx.fill();

    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(2, w * 0.006) + 'px)'; }
    ctx.fillStyle = 'rgba(250,250,250,0.9)';
    ctx.beginPath();
    ctx.arc(w * (0.3 + r() * 0.1), h * (0.3 + r() * 0.12), w * (0.11 + r() * 0.05), 0, TAU);
    ctx.fill();
    if (canFilter(ctx)) ctx.restore();

    /* shadow of the circle */
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(w * 0.36, h * 0.44, w * 0.15, w * 0.11, -0.3, 0, TAU);
    ctx.fill();
    ctx.restore();

    /* a thin diagonal */
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.86); ctx.lineTo(w * 0.55, h * 0.52);
    ctx.stroke();
  }

  function geoWall(ctx, w, h, r) {
    var left = ctx.createLinearGradient(0, 0, w * 0.45, 0);
    left.addColorStop(0, g(196));
    left.addColorStop(1, g(158));
    ctx.fillStyle = left;
    ctx.fillRect(0, 0, w * 0.46, h);

    var right = ctx.createLinearGradient(w * 0.46, 0, w, 0);
    right.addColorStop(0, g(64));
    right.addColorStop(1, g(38));
    ctx.fillStyle = right;
    ctx.fillRect(w * 0.46, 0, w * 0.54, h);

    /* the seam of light */
    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(2, w * 0.008) + 'px)'; }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(w * 0.455, 0, Math.max(3, w * 0.008), h);
    if (canFilter(ctx)) ctx.restore();

    /* horizontal courses on the dark wall */
    for (var i = 0; i < 40; i++) {
      var y = (i / 40) * h + r() * 4;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(w * 0.46, y, w * 0.54, 1);
    }

    /* a pipe */
    ctx.fillStyle = 'rgba(20,20,20,0.55)';
    ctx.fillRect(w * 0.78, 0, Math.max(3, w * 0.012), h);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(w * 0.78, 0, Math.max(1, w * 0.003), h);

    /* ground shadow */
    var gs = ctx.createLinearGradient(0, h * 0.86, 0, h);
    gs.addColorStop(0, 'rgba(0,0,0,0)');
    gs.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = gs;
    ctx.fillRect(0, h * 0.86, w, h * 0.14);
  }

  function geoRain(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, g(120));
    bg.addColorStop(0.45, g(158));
    bg.addColorStop(1, g(96));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    /* pavement plane */
    ctx.beginPath();
    ctx.moveTo(0, h * 0.42); ctx.lineTo(w, h * 0.36);
    ctx.lineTo(w, h * 1.02); ctx.lineTo(0, h * 1.02);
    ctx.closePath();
    var pg = ctx.createLinearGradient(0, h * 0.4, 0, h);
    pg.addColorStop(0, g(176));
    pg.addColorStop(1, g(92));
    ctx.fillStyle = pg;
    ctx.fill();

    /* curb */
    ctx.strokeStyle = 'rgba(245,245,245,0.7)';
    ctx.lineWidth = Math.max(3, w * 0.008);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.42); ctx.lineTo(w, h * 0.36);
    ctx.stroke();

    /* reflections / wet streaks */
    for (var i = 0; i < 90; i++) {
      var x = r() * w, y = h * (0.45 + r() * 0.55);
      var len = h * (0.02 + r() * 0.12);
      ctx.fillStyle = 'rgba(250,250,250,' + (0.04 + r() * 0.18) + ')';
      ctx.fillRect(x, y, 1 + r() * 3, len);
    }
    /* rain */
    for (var j = 0; j < 320; j++) {
      var rx = r() * w, ry = r() * h;
      ctx.strokeStyle = 'rgba(244,244,244,' + (0.06 + r() * 0.24) + ')';
      ctx.lineWidth = 0.8 + r() * 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - w * 0.006, ry + h * (0.012 + r() * 0.04));
      ctx.stroke();
    }

    /* dark mass at the top */
    ctx.fillStyle = 'rgba(16,16,16,0.75)';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w * 0.7, 0); ctx.lineTo(w * 0.5, h * 0.36); ctx.lineTo(0, h * 0.42);
    ctx.closePath(); ctx.fill();
  }

  function geoMast(ctx, w, h, r) {
    var bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, g(226));
    bg.addColorStop(0.5, g(192));
    bg.addColorStop(1, g(150));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    /* ledge */
    ctx.fillStyle = 'rgba(30,30,30,0.45)';
    ctx.fillRect(0, h * 0.80, w, Math.max(3, h * 0.012));
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(0, h * 0.80, w, 1);
    ctx.fillStyle = g(104);
    ctx.fillRect(0, h * 0.812, w, h * 0.19);

    /* the long shadow of a mast */
    ctx.save();
    ctx.shadowColor = 'rgba(24,24,24,0.55)';
    ctx.shadowBlur = w * 0.02;
    ctx.beginPath();
    ctx.moveTo(-w * 0.12, h * 0.62);
    ctx.lineTo(w * 0.46, h * 0.02);
    ctx.lineTo(w * 0.60, h * 0.02);
    ctx.lineTo(w * 0.02, h * 0.68);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26,26,26,0.62)';
    ctx.fill();
    ctx.restore();

    /* a second, thinner shadow */
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, h * 0.74);
    ctx.lineTo(w * 0.52, h * 0.14);
    ctx.lineTo(w * 0.56, h * 0.14);
    ctx.lineTo(w * 0.0, h * 0.76);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26,26,26,0.30)';
    ctx.fill();

    /* the mast itself, cropped by the top edge */
    ctx.fillStyle = g(28);
    ctx.fillRect(w * 0.415, 0, Math.max(4, w * 0.012), h * 0.05);

    /* base plate on the ledge */
    ctx.fillStyle = g(26);
    ctx.beginPath();
    ctx.ellipse(w * 0.17, h * 0.795, w * 0.035, h * 0.012, 0, 0, TAU);
    ctx.fill();

    /* weather streaks */
    for (var i = 0; i < 44; i++) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.015 + r() * 0.035) + ')';
      ctx.fillRect(r() * w, 0, 1 + r() * 4, h);
    }
  }

  /* ============================================================
     STUDIO WINDOW
     ============================================================ */

  function studioWindow(ctx, w, h, r) {
    var wall = ctx.createLinearGradient(0, 0, w * 0.6, h);
    wall.addColorStop(0, g(118));
    wall.addColorStop(0.45, g(96));
    wall.addColorStop(1, g(64));
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    for (var i = 0; i < 46; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.045)';
      ctx.fillRect(0, (i / 46) * h, w, 1);
    }

    var wx = w * 0.50, wy = h * 0.085, ww = w * 0.40, wh = h * 0.545;

    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(2, w * 0.012) + 'px)'; }
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(wx - w * 0.02, wy - h * 0.012, ww + w * 0.03, wh + h * 0.024);
    if (canFilter(ctx)) ctx.restore();

    var lg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
    lg.addColorStop(0, g(252));
    lg.addColorStop(0.55, g(240));
    lg.addColorStop(1, g(212));
    ctx.fillStyle = lg;
    ctx.fillRect(wx, wy, ww, wh);

    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = g(150);
    var bx = wx;
    while (bx < wx + ww) {
      var bw2 = ww * (0.08 + r() * 0.14);
      var bh2 = wh * (0.06 + r() * 0.14);
      ctx.fillRect(bx, wy + wh - bh2, bw2, bh2);
      bx += bw2 + ww * 0.01;
    }
    ctx.restore();

    ctx.strokeStyle = g(26);
    ctx.lineWidth = Math.max(3, w * 0.008);
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.stroke();

    if (canFilter(ctx)) { ctx.save(); ctx.filter = 'blur(' + Math.max(3, w * 0.045) + 'px)'; }
    var spill = ctx.createLinearGradient(wx, wy + wh, wx - w * 0.18, h);
    spill.addColorStop(0, 'rgba(250,250,250,0.42)');
    spill.addColorStop(1, 'rgba(250,250,250,0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.lineTo(wx + ww - w * 0.16, h);
    ctx.lineTo(wx - w * 0.22, h);
    ctx.closePath(); ctx.fill();
    if (canFilter(ctx)) ctx.restore();

    ctx.fillStyle = g(34);
    ctx.fillRect(wx - w * 0.014, wy + wh, ww + w * 0.028, Math.max(3, h * 0.007));
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(wx - w * 0.014, wy + wh, ww + w * 0.028, 1);

    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(0, h * 0.955, w, Math.max(2, h * 0.004));
  }

  /* ============================================================
     DISPATCH
     ============================================================ */

  var KINDS = {
    tower: { wide: towerWide, slab: towerSlab, haze: towerHaze, crop: towerCrop, balcony: towerBalcony },
    stair: { spiral: stairSpiral, well: stairWell, flight: stairFlight, rail: stairRail, landing: stairLanding, exit: stairExit },
    facade: { elevation: facadeElevation, grid: facadeGrid, walkway: facadeWalkway, dusk: facadeDusk, snow: facadeElevation },
    geometry: { railing: geoRailing, circle: geoCircle, wall: geoWall, rain: geoRain, mast: geoMast },
    window: { studio: studioWindow }
  };

  function draw(canvas, type, variant, seed, opts) {
    opts = opts || {};
    var family = KINDS[type] || KINDS.tower;
    var fn = family[variant] || family[Object.keys(family)[0]];
    var isSnow = type === 'facade' && variant === 'snow';

    var rect = canvas.getBoundingClientRect();
    var cssW = opts.width || (rect.width > 1 ? rect.width : 800);
    var cssH = opts.height || (rect.height > 1 ? rect.height : 1000);
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var cap = 1800;
    var k = Math.min(1, cap / Math.max(cssW, cssH));
    var W = Math.max(2, Math.round(cssW * dpr * k));
    var H = Math.max(2, Math.round(cssH * dpr * k));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var r = mulberry32(seed);
    fn(ctx, W, H, r, isSnow);
    soften(ctx, W, H);
    finish(ctx, W, H, opts);
    return canvas;
  }

  global.CH_RENDER = { draw: draw };
})(window);
