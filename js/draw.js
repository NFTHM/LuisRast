/* LuisRast – Zeichnen im Comic-Stil (dicke Konturen, flache Farben) */
(function (root) {
  'use strict';
  const L = (root.LUIS = root.LUIS || {});
  const INK = '#14111a';
  const D = (L.draw = { INK, q: 1 });

  const tri = (x) => Math.abs(x - Math.floor(x) - 0.5) * 2;
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, c + amt));
    return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
  }
  D.shade = shade;

  D.poly = function (ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
  };

  /* ---------------- Hintergrund ---------------- */
  function blob(ctx, circles, fill, t) {
    ctx.fillStyle = INK;
    for (const c of circles) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2] + t, 0, 6.2832); ctx.fill(); }
    ctx.fillStyle = fill;
    for (const c of circles) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 6.2832); ctx.fill(); }
  }
  function cloud(ctx, x, y, s) {
    blob(ctx, [[x, y, s * 0.5], [x + s * 0.55, y + s * 0.12, s * 0.38], [x - s * 0.55, y + s * 0.14, s * 0.36],
      [x + s * 0.15, y - s * 0.3, s * 0.4]], '#ffffff', 3 * D.q);
  }
  function skyline(ctx, W, hy, off, amp, color, ph) {
    const bw = 46 * D.q, k0 = Math.floor(off / bw);
    ctx.beginPath(); ctx.moveTo(-bw, hy + 3);
    for (let k = k0 - 1; (k - k0) * bw - (off % bw) < W + bw; k++) {
      const r = Math.abs(Math.sin((k + ph * 17) * 12.9898) * 43758.5453) % 1, h = amp * (0.3 + 0.7 * r);
      const x0 = (k - k0) * bw - (off % bw);
      ctx.lineTo(x0, hy - h); ctx.lineTo(x0 + bw, hy - h);
    }
    ctx.lineTo(W + bw * 2, hy + 3); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3 * D.q; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  }
  function mountains(ctx, W, hy, off, amp, color, theme, f1, f2, ph) {
    if (theme.style === 'city') return skyline(ctx, W, hy, off, amp, color, ph);
    const step = 8 * D.q;
    ctx.beginPath(); ctx.moveTo(-2, hy + 3);
    for (let x = -step; x <= W + step; x += step) {
      const u = (x + off) / (W * 0.9);
      let h = amp * (0.62 * tri(u * f1 + ph) + 0.38 * tri(u * f2 + ph * 2.3));
      if (theme.style === 'mesa') h = Math.min(h, amp * 0.5) + (h > amp * 0.5 ? 0 : 0);
      if (theme.style === 'hills') h = amp * 0.7 * (0.5 + 0.5 * Math.sin(u * f1 * 6.28 + ph)) * (0.7 + 0.3 * tri(u * f2));
      ctx.lineTo(x, hy - h);
    }
    ctx.lineTo(W + step, hy + 3); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    if (theme.snow) {
      ctx.save(); ctx.clip(); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, hy - amp, W, amp * 0.5); ctx.restore();
    }
    ctx.lineWidth = 3 * D.q; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  }

  D.background = function (ctx, W, H, theme, off, hz) {
    const hy = H * (hz || 0.5), g = ctx.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, theme.sky[0]); g.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hy + 2);
    if (theme.stars) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 70; i++) {
        const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1;
        let x = (r1 * W * 1.5 - off * 0.04) % (W * 1.5); if (x < 0) x += W * 1.5;
        if (x < W) ctx.fillRect(x, r2 * hy * 0.8, (1 + r1 * 2) * D.q, (1 + r1 * 2) * D.q);
      }
    }
    if (theme.sun) {
      const sx = W * 0.78 - off * 0.05, sy = hy * 0.4, r = H * 0.075;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(sx, sy, r + 4 * D.q, 0, 6.2832); ctx.fill();
      ctx.fillStyle = theme.sun; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fill();
    }
    if (theme.clouds) {
      const span = W * 1.4;
      for (let i = 0; i < 5; i++) {
        let x = ((i * span) / 5 - off * 0.12) % span; if (x < 0) x += span;
        cloud(ctx, x - W * 0.2, hy * (0.2 + 0.14 * ((i * 37) % 5) / 4), H * (0.07 + 0.012 * (i % 3)));
      }
    }
    mountains(ctx, W, hy, off * 0.35, H * 0.17, theme.far, theme, 1.3, 2.9, 0.2);
    mountains(ctx, W, hy, off * 0.7, H * 0.09, theme.near, theme, 2.1, 4.7, 0.6);
    ctx.fillStyle = theme.grass[0]; ctx.fillRect(0, hy, W, H - hy);
  };

  /* Miniatur-Vorschau für die Streckenauswahl */
  D.preview = function (cv, theme) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    D.q = W / 640;
    ctx.fillStyle = theme.grass[0]; ctx.fillRect(0, 0, W, H);
    // Himmel+Berge auf eigener Höhe: wir nutzen background() mit H*2, daher Trick: verschieben
    ctx.save(); ctx.translate(0, -H * 0.1); D.background(ctx, W, H * 1.2, theme, 40 * D.q); ctx.restore();
    const hy = H * 0.5;
    ctx.fillStyle = theme.grass[0]; ctx.fillRect(0, hy, W, H - hy);
    D.poly(ctx, W * 0.5 - 4, hy, W * 0.5 + 4, hy, W * 1.02, H, -W * 0.02, H, theme.rumble[0]);
    D.poly(ctx, W * 0.5 - 3, hy, W * 0.5 + 3, hy, W * 0.96, H, W * 0.04, H, theme.road[0]);
    ctx.lineWidth = 4 * D.q; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(W * 0.5 - 4, hy); ctx.lineTo(-W * 0.02, H); ctx.moveTo(W * 0.5 + 4, hy); ctx.lineTo(W * 1.02, H); ctx.stroke();
    ctx.fillStyle = theme.lane;
    for (let i = 0; i < 4; i++) { const t0 = Math.pow(i / 4, 2), t1 = Math.pow((i + 0.5) / 4, 2);
      const y0 = hy + (H - hy) * t0, y1 = hy + (H - hy) * t1;
      D.poly(ctx, W * 0.5 - 1 - 5 * t0, y0, W * 0.5 + 1 + 5 * t0, y0, W * 0.5 + 1 + 5 * t1, y1, W * 0.5 - 1 - 5 * t1, y1, theme.lane); }
  };

  /* ---------------- Kulisse (Sprites) ---------------- */
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fs(ctx, fill) { ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }

  const S = {
    tree(ctx, t, o) {
      ctx.beginPath(); ctx.rect(-0.07, -0.55, 0.14, 0.55); fs(ctx, '#8b5a2b');
      blob(ctx, [[0, -1.12, 0.46], [-0.27, -0.88, 0.3], [0.27, -0.88, 0.3]], '#2fa84f', t);
      ctx.fillStyle = '#5fd36f'; ctx.beginPath(); ctx.arc(-0.12, -1.25, 0.16, 0, 6.2832); ctx.fill();
    },
    bush(ctx, t) {
      blob(ctx, [[0, -0.32, 0.3], [-0.28, -0.22, 0.22], [0.28, -0.22, 0.22]], '#3bb85a', t);
      ctx.fillStyle = '#6fe08a'; ctx.beginPath(); ctx.arc(-0.08, -0.4, 0.1, 0, 6.2832); ctx.fill();
    },
    flowers(ctx, t) {
      const cs = ['#ff5fa2', '#ffd60a', '#ffffff'];
      for (let i = 0; i < 3; i++) { const x = -0.3 + i * 0.3;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, -0.18); ctx.strokeStyle = '#1f8a3c'; ctx.stroke(); ctx.strokeStyle = INK;
        ctx.fillStyle = cs[i]; ctx.beginPath(); ctx.arc(x, -0.22, 0.07, 0, 6.2832); ctx.fill(); ctx.stroke(); }
    },
    sign(ctx, t, o) {
      ctx.beginPath(); ctx.rect(-0.04, -0.6, 0.08, 0.6); fs(ctx, '#777c87');
      ctx.save(); ctx.translate(0, -1.05); ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.rect(-0.3, -0.3, 0.6, 0.6); fs(ctx, '#ffd60a'); ctx.restore();
      ctx.beginPath(); const d = o.dir || 1;
      ctx.moveTo(-0.12 * d, -1.18); ctx.lineTo(0.1 * d, -1.05); ctx.lineTo(-0.12 * d, -0.92);
      ctx.lineWidth = t * 2.2; ctx.stroke(); ctx.lineWidth = t;
    },
    cactus(ctx, t) {
      const g = '#2fb862';
      ctx.beginPath(); rr(ctx, -0.34, -1.05, 0.15, 0.48, 0.07); fs(ctx, g);
      ctx.beginPath(); rr(ctx, -0.34, -0.66, 0.4, 0.14, 0.06); fs(ctx, g);
      ctx.beginPath(); rr(ctx, 0.2, -1.4, 0.15, 0.55, 0.07); fs(ctx, g);
      ctx.beginPath(); rr(ctx, -0.02, -0.92, 0.37, 0.14, 0.06); fs(ctx, g);
      ctx.beginPath(); rr(ctx, -0.17, -1.9, 0.34, 1.9, 0.17); fs(ctx, g);
      ctx.strokeStyle = '#1d7c40'; ctx.beginPath(); ctx.moveTo(0, -1.75); ctx.lineTo(0, -0.1); ctx.stroke(); ctx.strokeStyle = INK;
    },
    rock(ctx, t) {
      ctx.beginPath(); ctx.moveTo(-0.5, 0); ctx.lineTo(-0.4, -0.3); ctx.lineTo(-0.1, -0.5); ctx.lineTo(0.2, -0.45);
      ctx.lineTo(0.48, -0.2); ctx.lineTo(0.5, 0); ctx.closePath(); fs(ctx, '#a8785a');
      ctx.fillStyle = '#c99a78'; ctx.beginPath(); ctx.moveTo(-0.34, -0.28); ctx.lineTo(-0.1, -0.44); ctx.lineTo(0.1, -0.4); ctx.lineTo(-0.1, -0.22); ctx.fill();
    },
    pine(ctx, t) {
      ctx.beginPath(); ctx.rect(-0.07, -0.35, 0.14, 0.35); fs(ctx, '#6b4423');
      const tiers = [[-0.3, 0.46, -1.0], [-0.65, 0.38, -1.38], [-1.0, 0.28, -1.72]];
      tiers.forEach(([y0, hw, y1]) => {
        ctx.beginPath(); ctx.moveTo(-hw - 0.06, y0 + 0.14); ctx.lineTo(0, y1 - 0.1); ctx.lineTo(hw + 0.06, y0 + 0.14); ctx.closePath(); fs(ctx, '#1f7a4d');
      });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-0.2, -1.5); ctx.lineTo(0, -1.82); ctx.lineTo(0.2, -1.5); ctx.lineTo(0.1, -1.44); ctx.lineTo(0, -1.52); ctx.lineTo(-0.1, -1.44); ctx.closePath(); ctx.fill(); ctx.stroke();
    },
    snowman(ctx, t) {
      blob(ctx, [[0, -0.28, 0.34]], '#ffffff', t); blob(ctx, [[0, -0.78, 0.26]], '#ffffff', t); blob(ctx, [[0, -1.18, 0.19]], '#ffffff', t);
      ctx.fillStyle = '#ff7b00'; ctx.beginPath(); ctx.moveTo(0, -1.2); ctx.lineTo(0.26, -1.15); ctx.lineTo(0, -1.12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-0.07, -1.25, 0.025, 0, 6.2832); ctx.arc(0.07, -1.25, 0.025, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.rect(-0.2, -0.99, 0.4, 0.07); fs(ctx, '#e63946');
      ctx.beginPath(); ctx.rect(-0.13, -1.52, 0.26, 0.2); fs(ctx, '#2b2d42');
    },
    ice(ctx, t) {
      ctx.beginPath(); ctx.moveTo(-0.45, 0); ctx.lineTo(-0.3, -0.5); ctx.lineTo(0, -0.7); ctx.lineTo(0.3, -0.45); ctx.lineTo(0.45, 0); ctx.closePath(); fs(ctx, '#9fe6ff');
      ctx.fillStyle = '#e8fbff'; ctx.beginPath(); ctx.moveTo(-0.22, -0.46); ctx.lineTo(0, -0.62); ctx.lineTo(0.06, -0.3); ctx.lineTo(-0.1, -0.12); ctx.fill();
    },
    palm(ctx, t) {
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.03, 0); ctx.quadraticCurveTo(0.14, -0.8, -0.02, -1.55);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.17; ctx.stroke(); ctx.strokeStyle = '#9a6a38'; ctx.lineWidth = 0.1; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = t;
      const tx = -0.02, ty = -1.55;
      [-2.75, -2.2, -1.57, -0.95, -0.4].forEach((a) => {
        const len = 0.62, ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len + 0.22;
        const mx = (tx + ex) / 2, my = (ty + ey) / 2 - 0.2;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx - 0.06, my - 0.1, ex, ey); ctx.quadraticCurveTo(mx + 0.08, my + 0.06, tx, ty);
        fs(ctx, '#2fbf5a');
      });
      ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.arc(-0.07, ty + 0.06, 0.05, 0, 6.2832); ctx.arc(0.04, ty + 0.07, 0.05, 0, 6.2832); ctx.fill(); ctx.stroke();
    },
    lamp(ctx, t) {
      const g = ctx.createRadialGradient(0, -2.05, 0.02, 0, -2.05, 0.9);
      g.addColorStop(0, 'rgba(255,240,140,0.6)'); g.addColorStop(1, 'rgba(255,240,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -2.05, 0.9, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.rect(-0.04, -2.0, 0.08, 2.0); fs(ctx, '#3a3f5c');
      ctx.beginPath(); ctx.rect(-0.15, -0.1, 0.3, 0.1); fs(ctx, '#3a3f5c');
      ctx.beginPath(); ctx.arc(0, -2.08, 0.15, 0, 6.2832); fs(ctx, '#fff2a0');
    },
    building(ctx, t, o) {
      const cols = ['#2f2a6b', '#3a2f7a', '#27406e'], r = o.seed || 0.5, hh = 2.3 + r * 1.0;
      ctx.beginPath(); ctx.rect(-0.5, -hh, 1, hh); fs(ctx, cols[Math.floor(r * 3) % 3]);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 12; j++) {
        const v = Math.abs(Math.sin((i * 31 + j * 17 + r * 999) * 12.9898) * 43758.5453) % 1;
        ctx.fillStyle = v < 0.45 ? '#ffe66d' : v < 0.6 ? '#7df9ff' : '#1a1740';
        ctx.fillRect(-0.4 + i * 0.17, -hh + 0.12 + j * ((hh - 0.25) / 12), 0.11, ((hh - 0.25) / 12) * 0.6);
      }
      ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, -hh - 0.25); ctx.stroke();
    },
    lavarock(ctx, t) {
      ctx.beginPath(); ctx.moveTo(-0.5, 0); ctx.lineTo(-0.42, -0.4); ctx.lineTo(-0.15, -0.62); ctx.lineTo(0.12, -0.5);
      ctx.lineTo(0.38, -0.6); ctx.lineTo(0.5, 0); ctx.closePath(); fs(ctx, '#2b2330');
      ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = t * 1.6; ctx.beginPath(); ctx.moveTo(-0.2, -0.05); ctx.lineTo(-0.12, -0.28); ctx.lineTo(-0.2, -0.45);
      ctx.moveTo(0.15, -0.05); ctx.lineTo(0.22, -0.25); ctx.lineTo(0.3, -0.42); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = t;
    },
    torch(ctx, t) {
      const g = ctx.createRadialGradient(0, -1.75, 0.02, 0, -1.75, 0.8);
      g.addColorStop(0, 'rgba(255,170,40,0.55)'); g.addColorStop(1, 'rgba(255,170,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -1.75, 0.8, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.rect(-0.05, -1.5, 0.1, 1.5); fs(ctx, '#4a3b4e');
      ctx.beginPath(); ctx.moveTo(-0.14, -1.5); ctx.lineTo(0.14, -1.5); ctx.lineTo(0.1, -1.62); ctx.lineTo(-0.1, -1.62); ctx.closePath(); fs(ctx, '#2b2330');
      ctx.beginPath(); ctx.moveTo(0, -2.0); ctx.quadraticCurveTo(0.2, -1.8, 0.1, -1.62); ctx.lineTo(-0.1, -1.62); ctx.quadraticCurveTo(-0.2, -1.8, 0, -2.0); fs(ctx, '#ff8a1f');
      ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.moveTo(0, -1.88); ctx.quadraticCurveTo(0.08, -1.76, 0.04, -1.66); ctx.lineTo(-0.04, -1.66); ctx.quadraticCurveTo(-0.08, -1.76, 0, -1.88); ctx.fill();
    },
    crystal(ctx, t) {
      const sp = [[-0.28, 0.2, 0.9, '#a46bff'], [0.22, 0.17, 0.7, '#5ad7ff'], [0.0, 0.24, 1.4, '#c98bff']];
      sp.forEach(([x, hw, h, col]) => {
        ctx.beginPath(); ctx.moveTo(x - hw, 0); ctx.lineTo(x - hw * 0.8, -h * 0.7); ctx.lineTo(x, -h); ctx.lineTo(x + hw * 0.8, -h * 0.7); ctx.lineTo(x + hw, 0); ctx.closePath(); fs(ctx, col);
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(x - hw * 0.55, -h * 0.15); ctx.lineTo(x - hw * 0.45, -h * 0.65); ctx.lineTo(x - hw * 0.15, -h * 0.8); ctx.lineTo(x - hw * 0.2, -h * 0.2); ctx.fill();
      });
    },
    moonrock(ctx, t) {
      ctx.beginPath(); ctx.moveTo(-0.5, 0); ctx.lineTo(-0.38, -0.35); ctx.lineTo(-0.05, -0.5); ctx.lineTo(0.3, -0.4); ctx.lineTo(0.5, 0); ctx.closePath(); fs(ctx, '#9a9eb8');
      ctx.fillStyle = '#7a7e98'; for (const [x, y, r] of [[-0.12, -0.2, 0.07], [0.17, -0.14, 0.05], [0.05, -0.34, 0.04]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }
    },
    cone(ctx, t) {
      ctx.beginPath(); ctx.rect(-0.4, -0.1, 0.8, 0.1); fs(ctx, '#2b2d42');
      ctx.beginPath(); ctx.moveTo(-0.3, -0.1); ctx.lineTo(-0.07, -1.1); ctx.lineTo(0.07, -1.1); ctx.lineTo(0.3, -0.1); ctx.closePath(); fs(ctx, '#ff7b00');
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-0.21, -0.45); ctx.lineTo(-0.15, -0.68); ctx.lineTo(0.15, -0.68); ctx.lineTo(0.21, -0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
    },
    arch(ctx, t) {
      // Start-/Ziel-Bogen: Breite 1, Höhe 0.34
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.rect(sx * 0.455 - 0.018, -0.34, 0.036, 0.34); fs(ctx, '#ffffff'); }
      ctx.beginPath(); rr(ctx, -0.5, -0.36, 1, 0.1, 0.02); fs(ctx, '#ffffff');
      ctx.fillStyle = INK;
      for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) ctx.fillRect(-0.5 + i * (1 / 24), -0.36 + j * 0.05, 1 / 24, 0.05);
      ctx.beginPath(); rr(ctx, -0.5, -0.36, 1, 0.1, 0.02); ctx.stroke();
    }
  };

  /* x,y = Fußpunkt, w = Breite in Pixeln, clipY = unterhalb davon abschneiden */
  D.sprite = function (ctx, type, x, y, w, clipY, alpha, o) {
    if (w < 3) return;
    const info = L.SPRITES[type];
    if (x + w < 0 || x - w > ctx.canvas.width) return;
    ctx.save();
    if (clipY < y) { ctx.beginPath(); ctx.rect(0, 0, ctx.canvas.width, clipY); ctx.clip(); }
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.scale(w, w);
    const ink = Math.max(1.2, Math.min(5, w * 0.035)) * D.q;
    ctx.lineWidth = ink / w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    S[type](ctx, ink / w, o || {});
    ctx.restore();
  };

  /* ---------------- Das Auto (von hinten) ---------------- */
  /* cx,by = Mitte unten, w = Breite px. opt: color, stripe, number, steer, sp, braking, boost */
  D.car = function (ctx, cx, by, w, car, opt) {
    const m = car.shape, color = opt.color, stripe = opt.stripe;
    ctx.save();
    ctx.translate(cx, by); ctx.rotate((opt.steer || 0) * 0.05);
    ctx.scale(w, w);
    const lw = Math.max(1.5, w * 0.02) / w;
    ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;

    const text = (str, x, y, size, fill) => {
      ctx.save(); ctx.scale(1 / w, 1 / w); ctx.font = '900 ' + size * w + 'px Impact,"Arial Black",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fill; ctx.fillText(str, x * w, y * w); ctx.restore();
    };

    // Schatten + Unterboden-Leuchten (E-Auto)
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 0.012, 0.58, 0.05, 0, 0, 6.2832); ctx.fill();
    const glow = 0.28 + 0.3 * (opt.sp || 0) + (opt.boost ? 0.3 : 0);
    ctx.fillStyle = 'rgba(70,235,255,' + glow + ')'; ctx.beginPath(); ctx.ellipse(0, -0.02, 0.52, 0.04, 0, 0, 6.2832); ctx.fill();

    // Reifen
    for (const sx of [-1, 1]) {
      ctx.beginPath(); rr(ctx, sx < 0 ? -0.52 : 0.37, -0.25, 0.15, 0.25, 0.04); fs(ctx, '#23232b');
      ctx.strokeStyle = '#4a4a56'; ctx.lineWidth = lw * 0.6;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(sx < 0 ? -0.52 : 0.37, -0.25 + i * 0.062); ctx.lineTo(sx < 0 ? -0.37 : 0.52, -0.25 + i * 0.062); ctx.stroke(); }
      ctx.strokeStyle = INK; ctx.lineWidth = lw;
    }

    // Karosserie
    ctx.beginPath();
    ctx.moveTo(-0.47, -0.07); ctx.lineTo(0.47, -0.07); ctx.lineTo(0.505, -0.2); ctx.lineTo(0.47, -0.36);
    ctx.lineTo(0.36, -0.42); ctx.lineTo(-0.36, -0.42); ctx.lineTo(-0.47, -0.36); ctx.lineTo(-0.505, -0.2); ctx.closePath();
    fs(ctx, color);
    ctx.fillStyle = shade(color, -45); ctx.beginPath(); ctx.moveTo(-0.455, -0.2); ctx.lineTo(-0.5, -0.2); ctx.lineTo(-0.47, -0.36); ctx.lineTo(-0.36, -0.41); ctx.lineTo(-0.34, -0.38); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.455, -0.2); ctx.lineTo(0.5, -0.2); ctx.lineTo(0.47, -0.36); ctx.lineTo(0.36, -0.41); ctx.lineTo(0.34, -0.38); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.rect(-0.45, -0.115, 0.9, 0.045); fs(ctx, '#2b2b36');           // Diffusor
    ctx.beginPath(); ctx.moveTo(-0.45, -0.07); ctx.lineTo(0.45, -0.07); ctx.stroke();

    // Kabine
    const y0 = -0.4, y1 = y0 - m.ch;
    ctx.beginPath();
    if (m.dome) { ctx.moveTo(-m.cw1, y0); ctx.bezierCurveTo(-m.cw1, y1 - 0.02, -m.cw2 - 0.05, y1 - 0.03, 0, y1 - 0.03); ctx.bezierCurveTo(m.cw2 + 0.05, y1 - 0.03, m.cw1, y1 - 0.02, m.cw1, y0); }
    else { ctx.moveTo(-m.cw1, y0); ctx.lineTo(-m.cw2, y1); ctx.lineTo(m.cw2, y1); ctx.lineTo(m.cw1, y0); }
    ctx.closePath(); fs(ctx, color);
    const ins = 0.045, wy1 = y1 + 0.055;
    const wg = ctx.createLinearGradient(0, y1, 0, y0); wg.addColorStop(0, '#6ec1ff'); wg.addColorStop(1, '#17375e');
    ctx.beginPath();
    if (m.dome) { ctx.moveTo(-m.cw1 + ins, y0 - 0.03); ctx.bezierCurveTo(-m.cw1 + ins, wy1 + 0.01, -m.cw2 - 0.03, wy1 - 0.02, 0, wy1 - 0.02); ctx.bezierCurveTo(m.cw2 + 0.03, wy1 - 0.02, m.cw1 - ins, wy1 + 0.01, m.cw1 - ins, y0 - 0.03); }
    else { ctx.moveTo(-m.cw1 + ins, y0 - 0.025); ctx.lineTo(-m.cw2 + ins * 0.7, wy1); ctx.lineTo(m.cw2 - ins * 0.7, wy1); ctx.lineTo(m.cw1 - ins, y0 - 0.025); }
    ctx.closePath(); fs(ctx, wg);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(-m.cw2 * 0.8, wy1 + 0.01); ctx.lineTo(-m.cw2 * 0.35, wy1 + 0.01); ctx.lineTo(-m.cw1 * 0.55, y0 - 0.04); ctx.lineTo(-m.cw1 * 0.8, y0 - 0.04); ctx.closePath(); ctx.fill();

    // Streifen auf dem Kofferraum
    ctx.fillStyle = stripe; ctx.beginPath(); ctx.moveTo(-0.07, -0.415); ctx.lineTo(0.07, -0.415); ctx.lineTo(0.07, -0.125); ctx.lineTo(-0.07, -0.125); ctx.closePath(); ctx.fill();
    ctx.lineWidth = lw * 0.6; ctx.stroke(); ctx.lineWidth = lw;

    // Leuchtband (E-Auto-Look)
    const lc = opt.braking ? '#ff8a96' : '#ff2b3d';
    if (opt.braking) { ctx.fillStyle = 'rgba(255,60,80,0.35)'; ctx.beginPath(); ctx.ellipse(0, -0.31, 0.5, 0.09, 0, 0, 6.2832); ctx.fill(); }
    ctx.beginPath(); rr(ctx, -0.42, -0.34, 0.84, 0.05, 0.025); fs(ctx, lc);

    // Nummer + Marke
    ctx.beginPath(); ctx.arc(0, -0.2, 0.085, 0, 6.2832); fs(ctx, '#ffffff');
    text(String(opt.number), 0, -0.198, 0.115, INK);
    text('LUIS8', -0.27, -0.2, 0.052, shade(color, 150));
    ctx.beginPath(); ctx.moveTo(0.3, -0.255); ctx.lineTo(0.245, -0.19); ctx.lineTo(0.285, -0.19); ctx.lineTo(0.255, -0.135); ctx.lineTo(0.34, -0.21); ctx.lineTo(0.295, -0.21); ctx.closePath();
    fs(ctx, '#3dff9a');

    // Spoiler
    if (m.wing === 'lip') { ctx.beginPath(); rr(ctx, -0.37, -0.45, 0.74, 0.04, 0.02); fs(ctx, '#2b2b36'); }
    else if (m.wing === 'wing' || m.wing === 'big') {
      const hgt = m.wing === 'big' ? 0.2 : 0.13, wy = -0.43 - hgt;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.rect(sx * 0.27 - 0.02, wy, 0.04, hgt + 0.01); fs(ctx, '#2b2b36'); }
      ctx.beginPath(); rr(ctx, -0.5, wy - 0.06, 1, 0.07, 0.03); fs(ctx, '#2b2b36');
      for (const sx of [-1, 1]) { ctx.beginPath(); rr(ctx, sx < 0 ? -0.52 : 0.46, wy - 0.09, 0.06, 0.13, 0.02); fs(ctx, stripe); }
    }
    ctx.restore();
  };

  /* Comic-Rasterpunkte an den Bildrändern (einmal vorgerendert) */
  D.halftone = function (W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), step = 11 * D.q;
    x.fillStyle = 'rgba(20,17,26,0.22)';
    for (let j = 0, row = 0; j * step < H + step; j++, row++) for (let i = 0; i * step < W + step; i++) {
      const px = i * step + (row % 2 ? step / 2 : 0), py = j * step;
      const dx = (px - W / 2) / (W / 2), dy = (py - H / 2) / (H / 2);
      const d = Math.sqrt(dx * dx * 0.8 + dy * dy * 1.2);
      const r = Math.max(0, (d - 0.78) * 4.2) * step * 0.5;
      if (r > 0.4) { x.beginPath(); x.arc(px, py, Math.min(r, step * 0.62), 0, 6.2832); x.fill(); }
    }
    return c;
  };

  D.speedLines = function (ctx, W, H, strength) {
    const n = Math.floor(strength * 30);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    const cx = W / 2, cy = H * 0.5, R = Math.hypot(W, H) / 2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, r1 = R * (0.5 + Math.random() * 0.3), r2 = r1 + R * (0.12 + Math.random() * 0.25), da = 0.012 + Math.random() * 0.012;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a - da) * r2, cy + Math.sin(a - da) * r2); ctx.lineTo(cx + Math.cos(a + da) * r2, cy + Math.sin(a + da) * r2); ctx.closePath(); ctx.fill();
    }
  };

  /* Pokal als SVG-String (c: 1 Bronze, 2 Silber, 3 Gold, 0 leer) */
  D.cupSVG = function (medal, size) {
    const col = ['#b9b5c2', '#d9893b', '#c9d3e0', '#ffc61a'][medal], dim = medal === 0;
    return '<svg class="cup' + (dim ? ' dim' : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 64 64">' +
      '<g stroke="#14111a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M14 10h36v14c0 11-8 18-18 18S14 35 14 24z" fill="' + col + '"/>' +
      '<path d="M14 14H6c0 10 4 15 10 17M50 14h8c0 10-4 15-10 17" fill="none"/>' +
      '<path d="M32 42v8M20 56h24l-3-6H23z" fill="' + col + '"/></g>' +
      (dim ? '' : '<path d="M20 15v10" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>') + '</svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
