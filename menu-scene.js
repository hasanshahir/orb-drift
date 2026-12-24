// ORB DRIFT — High-Bit 32-Bit Pixel-Art Space Main Menu Scene Renderer
(function () {
  'use strict';
  window.createOrbDriftMenuScene = function (deps) {
    const getPhase = deps.getPhase;
    const getResolution = deps.getResolution;
    const onAstronautTapSfx = deps.onAstronautTapSfx;
    const gameState = { get phase() { return getPhase(); } };
    const userOptions = { get resolution() { return getResolution(); } };
    const SFX = { orb: function (n) { if (onAstronautTapSfx) onAstronautTapSfx(n); } };

      // =====================================================================
      // FULL-BLEED HIGH-BIT 32-BIT PIXEL-ART SPACE MAIN MENU SCENE
      // High-detail PNG sprites (Orbital Citadel, Ringed Planet, 3-Frame Waving
      // Astronauts) layered over Image-2 stepped cosmic nebula & tilted star-prism
      // =====================================================================
      const menuBgCanvas = document.getElementById('menu-bg-canvas');
      const menuBgCtx = menuBgCanvas ? menuBgCanvas.getContext('2d', { alpha: false }) : null;
      const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function loadMenuSprite(src) {
        const img = new Image();
        img.decoding = 'async';
        const entry = { img: img, ready: false };
        img.onload = function () { entry.ready = true; };
        img.src = src;
        return entry;
      }

      const MENU_SPRITES = {
        citadel: loadMenuSprite('assets/orbital-citadel.png'),
        planet: loadMenuSprite('assets/ringed-planet.png'),
        astroBlue: loadMenuSprite('assets/astro-blue.png'),
        astroGold: loadMenuSprite('assets/astro-gold.png'),
        astroRose: loadMenuSprite('assets/astro-rose.png')
      };

      const menuScene = {
        w: 768,
        h: 432,
        pxUnit: 1,
        isPortrait: false,
        isCompactLandscape: false,
        pointerX: 0,
        pointerY: 0,
        smoothPX: 0,
        smoothPY: 0,
        stars: [],
        comets: [],
        embers: [],
        puffs: [],
        launchSteam: [],
        clouds: [],
        astronauts: [],
        ridgePoints: []
      };

      function menuSeededRng(seed) {
        let s = seed >>> 0;
        return function () {
          s = (s * 1664525 + 1013904223) >>> 0;
          return s / 4294967296;
        };
      }

      // Crisp 3x5 pixel bitmap glyphs for subtle fleeting "HI!" wave bubble
      const MINI_GLYPHS = {
        'H': ['101', '101', '111', '101', '101'],
        'I': ['111', '010', '010', '010', '111'],
        '!': ['010', '010', '010', '000', '010']
      };

      function drawMiniPixelText(ctx, text, x, y, color, pxSize) {
        const ps = pxSize || 1;
        ctx.fillStyle = color;
        let cx = x | 0;
        for (let i = 0; i < text.length; i++) {
          const g = MINI_GLYPHS[text[i]];
          if (!g) { cx += 3 * ps; continue; }
          for (let r = 0; r < g.length; r++) {
            for (let c = 0; c < g[r].length; c++) {
              if (g[r][c] === '1') ctx.fillRect(cx + c * ps, (y | 0) + r * ps, ps, ps);
            }
          }
          cx += 4 * ps;
        }
      }

      // Draw crisp high-bit 32-bit PNG waving astronaut (3-frame sheet: 0=idle, 1=waveUp, 2=waveOut)
      function drawMenuPixelAstronaut(ctx, a, x, y, waveState, tiltRad, showHiBubble, heartPop) {
        const sheet = MENU_SPRITES[a.sheetKey];
        const drawH = Math.round(a.drawH);
        const drawW = Math.round(drawH * (112 / 128));
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        if (Math.abs(tiltRad) > 0.005) ctx.rotate(tiltRad);

        // Delicate high-bit pixel safety tether curving softly behind backpack
        ctx.fillStyle = 'rgba(186, 230, 253, 0.48)';
        const tx = Math.round(-drawW * 0.28);
        const ty = Math.round(drawH * 0.04);
        for (let k = 0; k < 10; k++) {
          const tdx = tx - k * 2;
          const tdy = ty + Math.round(Math.sin(k * 0.55) * 3 + k * 1.1);
          ctx.fillRect(tdx, tdy, 2, 2);
        }

        if (sheet && sheet.ready) {
          const fw = Math.floor(sheet.img.width / 3);
          const fh = sheet.img.height;
          const sx = (waveState % 3) * fw;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(sheet.img, sx, 0, fw, fh, -Math.round(drawW / 2), -Math.round(drawH / 2), drawW, drawH);
        }

        // Subtle crisp wave-motion glints near raised hand when waving
        if (waveState > 0) {
          const wx = Math.round(drawW * 0.42);
          const wy = Math.round(-drawH * 0.24);
          ctx.fillStyle = '#ffd166';
          if (waveState === 1) {
            ctx.fillRect(wx + 2, wy - 6, 3, 3);
            ctx.fillRect(wx + 7, wy - 1, 2, 2);
            ctx.fillStyle = '#7dd3fc';
            ctx.fillRect(wx + 5, wy - 10, 2, 2);
          } else {
            ctx.fillRect(wx + 4, wy - 2, 3, 3);
            ctx.fillRect(wx + 8, wy + 3, 2, 2);
            ctx.fillStyle = '#7dd3fc';
            ctx.fillRect(wx + 7, wy - 6, 2, 2);
          }
        }
        ctx.restore();

        // Subtle fleeting crisp pixel "HI!" bubble (upright, clean double pixel border)
        if (showHiBubble > 0.05) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, showHiBubble);
          const bx = Math.round(x + drawW * 0.30);
          const by = Math.round(y - drawH * 0.52 - (1 - Math.min(1, showHiBubble)) * 4);
          const bw = 30, bh = 18;
          ctx.fillStyle = '#060c22';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(bx, by, bw, 2);
          ctx.fillRect(bx, by + bh - 2, bw, 2);
          ctx.fillRect(bx, by, 2, bh);
          ctx.fillRect(bx + bw - 2, by, 2, bh);
          // Speech tail
          ctx.fillStyle = '#060c22';
          ctx.fillRect(bx + 2, by + bh, 4, 4);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(bx, by + bh, 2, 4);
          drawMiniPixelText(ctx, 'HI!', bx + 4, by + 4, '#fff8dc', 2);
          ctx.restore();
        }

        // Interactive click/tap pixel heart sparkle
        if (heartPop > 0.02) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, heartPop * 1.4);
          const hx = Math.round(x + 4);
          const hy = Math.round(y - drawH * 0.52 - (1 - heartPop) * 18);
          ctx.fillStyle = '#ff4d6d';
          ctx.fillRect(hx, hy, 4, 2); ctx.fillRect(hx + 6, hy, 4, 2);
          ctx.fillRect(hx - 2, hy + 2, 14, 4);
          ctx.fillRect(hx, hy + 6, 10, 2);
          ctx.fillRect(hx + 2, hy + 8, 6, 2);
          ctx.fillRect(hx + 4, hy + 10, 2, 2);
          ctx.fillStyle = '#fff2c6';
          ctx.fillRect(hx, hy + 2, 2, 2);
          ctx.restore();
        }
      }

      function rebuildMenuSceneLayout() {
        if (!menuBgCanvas) return;
        const vw = Math.max(320, window.innerWidth);
        const vh = Math.max(240, window.innerHeight);
        const aspect = vw / vh;
        menuScene.isPortrait = aspect < 0.88;
        menuScene.isCompactLandscape = !menuScene.isPortrait && vh <= 500;

        // Respect explicit user resolution option (AUTO | 1280x720 | 1600x900 | 1920x1080)
        const resOpt = (typeof userOptions !== 'undefined' && userOptions.resolution) ? userOptions.resolution : 'auto';
        let W, H;
        if (resOpt === '1920x1080' || resOpt === '1600x900' || resOpt === '1280x720') {
          const parts = resOpt.split('x');
          const rw = parseInt(parts[0], 10) || 1920;
          const rh = parseInt(parts[1], 10) || 1080;
          if (menuScene.isPortrait) {
            W = rh;
            H = rw;
          } else {
            W = rw;
            H = rh;
          }
        } else if (menuScene.isPortrait) {
          W = Math.max(360, Math.min(440, Math.round(vw)));
          H = Math.max(620, Math.min(920, Math.round(W / aspect)));
        } else {
          H = Math.max(410, Math.min(500, Math.round(vh / 1.7)));
          W = Math.max(680, Math.min(920, Math.round(H * aspect)));
        }
        menuScene.w = W;
        menuScene.h = H;
        menuScene.pxUnit = Math.max(1, Math.round(Math.min(W, H) / 430));
        menuBgCanvas.width = W;
        menuBgCanvas.height = H;
        if (menuBgCtx) menuBgCtx.imageSmoothingEnabled = false;
        const u = menuScene.pxUnit;

        const rng = menuSeededRng(202604);

        // 1. Crisp High-Bit Starfield
        menuScene.stars = [];
        const starCount = menuScene.isPortrait ? 110 : 155;
        const starColors = ['#c4e0ec', '#7dd3fc', '#fff2c6', '#a5b4fc', '#f472b6'];
        for (let i = 0; i < starCount; i++) {
          menuScene.stars.push({
            x: Math.floor(rng() * W),
            y: Math.floor(rng() * H * 0.72),
            size: (rng() < 0.22 ? 2 : 1) * u,
            cross: rng() < 0.14,
            color: starColors[Math.floor(rng() * starColors.length)],
            phase: rng() * Math.PI * 2,
            speed: 1.0 + rng() * 2.2
          });
        }

        // 2. Occasional Shooting Comets
        menuScene.comets = [];
        for (let i = 0; i < 3; i++) {
          menuScene.comets.push({
            x: rng() * W,
            y: rng() * H * 0.36,
            vx: -(46 + rng() * 48) * u,
            vy: (16 + rng() * 18) * u,
            cooldown: i * 3.0 + rng() * 2.5,
            active: false,
            color: i === 1 ? '#ffd166' : '#7dd3fc'
          });
        }

        // 3. Stepped Blocky Pixel Nebula Cloud Strata (Reference Image 2 aesthetic in Deep Space palette!)
        menuScene.clouds = [];
        const layerConfigs = [
          { baseY: menuScene.isPortrait ? 0.56 : 0.62, amp: 44 * u, stepMin: 12 * u, stepMax: 28 * u, body: '#2c1c5a', shade: '#1f1545', rim: '#7dd3fc', rim2: '#f472b6', speed: 0.7, para: 0.25 },
          { baseY: menuScene.isPortrait ? 0.62 : 0.69, amp: 40 * u, stepMin: 12 * u, stepMax: 30 * u, body: '#1f174a', shade: '#151138', rim: '#5e3b94', rim2: '#38bdf8', speed: 1.2, para: 0.45 },
          { baseY: menuScene.isPortrait ? 0.69 : 0.76, amp: 34 * u, stepMin: 10 * u, stepMax: 26 * u, body: '#141236', shade: '#0d0d29', rim: '#3b2b73', rim2: '#cf3452', speed: 1.8, para: 0.7 },
          { baseY: menuScene.isPortrait ? 0.77 : 0.83, amp: 24 * u, stepMin: 10 * u, stepMax: 24 * u, body: '#0b0d24', shade: '#07091a', rim: '#232e63', rim2: '#7dd3fc', speed: 2.5, para: 1.0 }
        ];
        for (let l = 0; l < layerConfigs.length; l++) {
          const cfg = layerConfigs[l];
          const blocks = [];
          const spanW = W + 190 * u;
          let bx = -95 * u;
          let curH = Math.round(H * cfg.baseY);
          while (bx < spanW) {
            const bw = Math.floor(cfg.stepMin + rng() * (cfg.stepMax - cfg.stepMin));
            const normX = bx / Math.max(1, W);
            const swell = Math.sin(normX * Math.PI * 2.1 + l * 1.4) * (cfg.amp * 0.45);
            const targetY = Math.round(H * cfg.baseY + swell - (normX > 0.42 ? 12 * u : 0));
            const delta = Math.round((rng() - 0.5) * 20 * u);
            curH = Math.max(Math.round(H * 0.34), Math.min(Math.round(H * 0.89), Math.round((curH + targetY) * 0.5 + delta)));
            curH = Math.round(curH / (4 * u)) * (4 * u);
            blocks.push({ x: bx, w: bw + 2 * u, y: curH, subOffset: (6 + Math.floor(rng() * 10)) * u });
            bx += bw;
          }
          menuScene.clouds.push({ cfg: cfg, blocks: blocks });
        }

        // 4. Floating Stardust Embers
        menuScene.embers = [];
        const emberCount = menuScene.isPortrait ? 24 : 36;
        for (let i = 0; i < emberCount; i++) {
          menuScene.embers.push({
            x: rng() * W,
            y: rng() * H,
            vx: (-4 + rng() * 8) * u,
            vy: -(8 + rng() * 14) * u,
            color: i % 3 === 0 ? '#ffd166' : (i % 3 === 1 ? '#7dd3fc' : '#f472b6'),
            phase: rng() * Math.PI * 2
          });
        }

        // 5. Launchpad shuttle steam puffs
        menuScene.launchSteam = [];
        for (let i = 0; i < 12; i++) {
          menuScene.launchSteam.push({
            vx: (i % 2 === 0 ? -1 : 1) * (6 + (i % 3) * 4) * u,
            vy: -(4 + (i % 3) * 2) * u,
            life: i / 12
          });
        }

        // 6. High-Bit Floating Zero-G Waving Astronauts (layout-aware & never overlapping title/menu!)
        menuScene.astronauts = [];
        if (menuScene.isPortrait) {
          menuScene.astronauts.push(
            {
              homeX: W * 0.22, homeY: H * 0.39, x: W * 0.22, y: H * 0.39,
              driftAx: 8 * u, driftAy: 7 * u, driftFreqX: 0.36, driftFreqY: 0.62,
              drawH: Math.round(W * 0.21), sheetKey: 'astroBlue',
              phase: 0.4, waveClock: 1.0, wavePeriod: 5.0, waveDur: 2.0,
              hiAlpha: 0, heartPop: 0, puffCd: 2.2, para: 1.15
            },
            {
              homeX: W * 0.79, homeY: H * 0.28, x: W * 0.79, y: H * 0.28,
              driftAx: 7 * u, driftAy: 6 * u, driftFreqX: 0.28, driftFreqY: 0.50,
              drawH: Math.round(W * 0.165), sheetKey: 'astroGold',
              phase: 2.7, waveClock: 3.9, wavePeriod: 6.2, waveDur: 1.8,
              hiAlpha: 0, heartPop: 0, puffCd: 3.1, para: 0.85
            }
          );
        } else {
          menuScene.astronauts.push(
            {
              homeX: W * 0.525, homeY: H * 0.43, x: W * 0.525, y: H * 0.43,
              driftAx: 10 * u, driftAy: 8 * u, driftFreqX: 0.32, driftFreqY: 0.58,
              drawH: Math.round(H * 0.205), sheetKey: 'astroBlue',
              phase: 0.2, waveClock: 0.8, wavePeriod: 4.8, waveDur: 2.1,
              hiAlpha: 0, heartPop: 0, puffCd: 2.0, para: 1.25
            },
            {
              homeX: W * 0.88, homeY: H * 0.24, x: W * 0.88, y: H * 0.24,
              driftAx: 9 * u, driftAy: 7 * u, driftFreqX: 0.25, driftFreqY: 0.48,
              drawH: Math.round(H * 0.165), sheetKey: 'astroGold',
              phase: 2.4, waveClock: 3.6, wavePeriod: 6.0, waveDur: 1.8,
              hiAlpha: 0, heartPop: 0, puffCd: 3.4, para: 0.85
            },
            {
              homeX: W * 0.50, homeY: H * 0.74, x: W * 0.50, y: H * 0.74,
              driftAx: 9 * u, driftAy: 6 * u, driftFreqX: 0.22, driftFreqY: 0.42,
              drawH: Math.round(H * 0.145), sheetKey: 'astroRose',
              phase: 4.1, waveClock: 5.0, wavePeriod: 7.2, waveDur: 1.7,
              hiAlpha: 0, heartPop: 0, puffCd: 4.2, para: 0.7
            }
          );
        }

        // 7. Foreground dark lunar/asteroid ridge silhouette along very bottom edge
        menuScene.ridgePoints = [];
        const rStep = 6 * u;
        for (let rx = 0; rx < W; rx += rStep) {
          const edgeBoost = rx < W * 0.38 ? (1 - rx / (W * 0.38)) * 18 * u : (rx > W * 0.76 ? ((rx - W * 0.76) / (W * 0.24)) * 12 * u : 0);
          const jagged = Math.floor(rng() * 8 * u + edgeBoost);
          menuScene.ridgePoints.push({ x: rx, w: rStep, h: 6 * u + jagged });
        }
      }

      function drawSteppedNebulaLayer(ctx, layer, t, px, py, W, H, prismX) {
        const cfg = layer.cfg;
        const blocks = layer.blocks;
        const shift = prefersReducedMotion ? 0 : Math.sin(t * 0.14 * cfg.speed) * 8;
        const ox = Math.round(shift + px * cfg.para * 10);
        const oy = Math.round(py * cfg.para * 5);

        for (let i = 0; i < blocks.length; i++) {
          const b = blocks[i];
          const x = b.x + ox;
          const y = b.y + oy;
          if (x + b.w < -8 || x > W + 8) continue;
          const h = Math.max(4, H - y + 12);

          ctx.fillStyle = cfg.body;
          ctx.fillRect(x, y, b.w, h);
          ctx.fillStyle = cfg.shade;
          ctx.fillRect(x, y + b.subOffset, b.w, h);

          // Crisp 2px pixel rim light catching the tilted cosmic prism glow
          const distPrism = Math.abs((x + b.w * 0.5) - prismX);
          ctx.fillStyle = distPrism < W * 0.28 ? cfg.rim : cfg.rim2;
          ctx.fillRect(x, y, b.w, 2);
          if (distPrism < W * 0.18) {
            ctx.fillStyle = '#c4e0ec';
            ctx.fillRect(x + 2, y, Math.max(2, b.w - 4), 2);
          }
        }
      }

      function drawOrbitalSpireSilhouette(ctx, cx, baseY, t, targetH) {
        const entry = MENU_SPRITES.citadel;
        if (!entry || !entry.ready) return;
        const img = entry.img;
        const dh = Math.round(targetH);
        const dw = Math.round(dh * (img.width / img.height));
        const bob = prefersReducedMotion ? 0 : Math.round(Math.sin(t * 0.85) * 2.5);
        const dx = Math.round(cx - dw * 0.5);
        const dy = Math.round(baseY - dh * 0.78 + bob);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, img.width, img.height, dx, dy, dw, dh);

        // Live animated pulsing apex beacon glow on top of the high-bit Citadel spire!
        const beaconX = Math.round(dx + dw * 0.50);
        const beaconY = Math.round(dy + dh * 0.025);
        if (Math.floor(t * 2.6) % 3 !== 0) {
          ctx.fillStyle = 'rgba(255, 77, 109, 0.42)';
          ctx.fillRect(beaconX - 5, beaconY - 5, 10, 10);
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(beaconX - 2, beaconY - 2, 4, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(beaconX - 1, beaconY - 1, 2, 2);
        }

        // Subtle animated shuttle launch-gantry steam puffs on left dock pad!
        const padX = Math.round(dx + dw * 0.095);
        const padY = Math.round(dy + dh * 0.585);
        for (let p = 0; p < menuScene.launchSteam.length; p++) {
          const st = menuScene.launchSteam[p];
          const ph = (st.life + t * 0.45) % 1;
          ctx.fillStyle = ph < 0.4 ? 'rgba(255, 242, 198, 0.72)' : 'rgba(125, 211, 252, 0.42)';
          ctx.fillRect(
            Math.round(padX + st.vx * ph * 2.2),
            Math.round(padY + st.vy * ph * 2.2),
            2, 2
          );
        }
      }

      function renderMainMenuScene(dt, t) {
        if (!menuBgCtx) return;
        const ctx = menuBgCtx;
        const W = menuScene.w;
        const H = menuScene.h;

        if (!prefersReducedMotion) {
          const pBlend = 1 - Math.exp(-3.5 * Math.min(dt, 0.05));
          menuScene.smoothPX += (menuScene.pointerX - menuScene.smoothPX) * pBlend;
          menuScene.smoothPY += (menuScene.pointerY - menuScene.smoothPY) * pBlend;
        }
        const px = menuScene.smoothPX;
        const py = menuScene.smoothPY;

        // 0. Deep Space Banded Sky with Crisp Pixel Dither Seams
        const bands = ['#050714', '#080d22', '#0d1435', '#151a48', '#221c56', '#331c5a', '#481b56'];
        const bandH = Math.ceil((H * 0.82) / bands.length);
        for (let i = 0; i < bands.length; i++) {
          const y0 = i * bandH;
          ctx.fillStyle = bands[i];
          ctx.fillRect(0, y0, W, bandH + 4);
          if (i < bands.length - 1) {
            ctx.fillStyle = bands[i + 1];
            const seamY = y0 + bandH - 4;
            for (let dx = 0; dx < W; dx += 4) {
              ctx.fillRect(dx + (i % 2) * 2, seamY, 2, 2);
              ctx.fillRect(dx + ((i + 1) % 2) * 2, seamY + 2, 2, 2);
            }
          }
        }
        ctx.fillStyle = '#070a1c';
        ctx.fillRect(0, Math.floor(H * 0.80), W, H);

        // 1. Twinkling Pixel Stars
        const stepT = Math.floor(t * 6) / 6;
        for (let i = 0; i < menuScene.stars.length; i++) {
          const st = menuScene.stars[i];
          const tw = 0.55 + 0.45 * Math.sin(stepT * st.speed + st.phase);
          if (tw < 0.25) continue;
          const sx = Math.round(st.x + px * 2.4);
          const sy = Math.round(st.y + py * 1.6);
          ctx.fillStyle = st.color;
          ctx.fillRect(sx, sy, st.size, st.size);
          if (st.cross && tw > 0.72) {
            ctx.fillRect(sx - 2, sy, 2, st.size);
            ctx.fillRect(sx + st.size, sy, 2, st.size);
            ctx.fillRect(sx, sy - 2, st.size, 2);
            ctx.fillRect(sx, sy + st.size, st.size, 2);
          }
        }

        // 1b. High-Bit 32-Bit Ringed Crescent Planet PNG in Deep Sky!
        const planetEntry = MENU_SPRITES.planet;
        if (planetEntry && planetEntry.ready) {
          const pw = Math.round(menuScene.isPortrait ? W * 0.34 : W * 0.16);
          const ph = Math.round(pw * (planetEntry.img.height / planetEntry.img.width));
          const mx = Math.round((menuScene.isPortrait ? W * 0.24 : W * 0.17) + px * 4 - pw * 0.5);
          const my = Math.round((menuScene.isPortrait ? H * 0.23 : H * 0.15) + py * 2.5 - ph * 0.5);
          ctx.save();
          ctx.globalAlpha = 0.86;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(planetEntry.img, 0, 0, planetEntry.img.width, planetEntry.img.height, mx, my, pw, ph);
          ctx.restore();
        }

        // 2. Tilted Glowing Cosmic Star-Prism + Diagonal Volumetric Light Shafts (Image 2 Homage!)
        const prismX = Math.round((menuScene.isPortrait ? W * 0.67 : W * 0.71) + px * 5);
        const prismY = Math.round((menuScene.isPortrait ? H * 0.44 : H * 0.44) + py * 3);
        const prismSize = Math.round(menuScene.isPortrait ? W * 0.19 : H * 0.22);
        const pulse = prefersReducedMotion ? 0 : Math.sin(t * 1.4) * 3.5;

        ctx.save();
        ctx.translate(prismX, prismY);
        ctx.rotate(-0.38);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.06)';
        ctx.fillRect(-prismSize * 1.55, -H, prismSize * 3.1, H * 1.35);
        ctx.fillStyle = 'rgba(255, 209, 102, 0.06)';
        ctx.fillRect(-prismSize * 0.92, -H, prismSize * 1.84, H * 1.2);
        const layers = [
          { sz: prismSize * 1.50 + pulse, col: 'rgba(207, 52, 82, 0.20)' },
          { sz: prismSize * 1.26 + pulse * 0.7, col: 'rgba(56, 189, 248, 0.28)' },
          { sz: prismSize * 1.04 + pulse * 0.4, col: '#5ec8ff' },
          { sz: prismSize * 0.84, col: '#ffd166' },
          { sz: prismSize * 0.64, col: '#fff5cc' },
          { sz: prismSize * 0.42, col: '#ffffff' }
        ];
        for (let i = 0; i < layers.length; i++) {
          const lsz = Math.round(layers[i].sz / 2) * 2;
          ctx.fillStyle = layers[i].col;
          ctx.fillRect(-Math.round(lsz / 2), -Math.round(lsz / 2), lsz, lsz);
        }
        ctx.restore();

        // 3. Occasional Delicate Shooting Comets across Upper Cosmos
        for (let i = 0; i < menuScene.comets.length; i++) {
          const c = menuScene.comets[i];
          if (!c.active) {
            c.cooldown -= dt;
            if (c.cooldown <= 0 && !prefersReducedMotion) {
              c.active = true;
              c.x = W * (0.45 + Math.random() * 0.65);
              c.y = H * (0.04 + Math.random() * 0.22);
            }
            continue;
          }
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          const cx = Math.round(c.x);
          const cy = Math.round(c.y);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx, cy, 3, 3);
          ctx.fillStyle = c.color;
          for (let k = 1; k <= 6; k++) {
            ctx.globalAlpha = Math.max(0.12, 0.85 - k * 0.13);
            ctx.fillRect(Math.round(cx - c.vx * k * 0.045), Math.round(cy - c.vy * k * 0.045), 2, 2);
          }
          ctx.globalAlpha = 1;
          if (c.x < -40 || c.y > H * 0.65) {
            c.active = false;
            c.cooldown = 3.5 + Math.random() * 5.5;
          }
        }

        // 4. Far & Mid-Far Stepped Blocky Nebula Cloud Strata (behind the Orbital Citadel!)
        if (menuScene.clouds.length >= 2) {
          drawSteppedNebulaLayer(ctx, menuScene.clouds[0], t, px, py, W, H, prismX);
          drawSteppedNebulaLayer(ctx, menuScene.clouds[1], t, px, py, W, H, prismX);
        }

        // 5. Monumental High-Bit 32-Bit Orbital Citadel PNG Sprite!
        const spireX = (menuScene.isPortrait ? W * 0.66 : W * 0.72) + px * 7.5;
        const spireBaseY = (menuScene.isPortrait ? H * 0.69 : H * 0.80) + py * 3.5;
        const spireH = menuScene.isPortrait ? W * 0.76 : H * 0.76;
        drawOrbitalSpireSilhouette(ctx, spireX, spireBaseY, t, spireH);

        // 5b. Tiny Distant Satellite orbiting slowly past the spire apex
        const satX = Math.round(spireX + Math.cos(t * 0.35) * (spireH * 0.38));
        const satY = Math.round(spireBaseY - spireH * 0.56 + Math.sin(t * 0.35) * 14);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(satX - 6, satY, 14, 2);
        ctx.fillStyle = '#fff2c6';
        ctx.fillRect(satX, satY - 2, 4, 6);

        // 6. Mid-Near & Lower Stepped Nebula Cloud Strata (framing the base of the Citadel)
        if (menuScene.clouds.length >= 4) {
          drawSteppedNebulaLayer(ctx, menuScene.clouds[2], t, px, py, W, H, prismX);
          drawSteppedNebulaLayer(ctx, menuScene.clouds[3], t, px, py, W, H, prismX);
        }

        // 7. Shimmering Cosmic Dust Sea / Horizon Reflection Band
        const seaY = Math.round(H * (menuScene.isPortrait ? 0.86 : 0.85));
        ctx.fillStyle = '#090e26';
        ctx.fillRect(0, seaY, W, H - seaY);
        ctx.fillStyle = '#152554';
        ctx.fillRect(0, seaY, W, 3);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(Math.round(prismX - 96), seaY, 192, 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(Math.round(prismX - 44), seaY, 88, 2);
        for (let r = 0; r < 18; r++) {
          const ry = seaY + 4 + r * 4;
          if (ry >= H) break;
          const spread = Math.max(16, 78 - r * 3.2);
          const wave = prefersReducedMotion ? 0 : Math.sin(t * 2.1 + r * 0.9) * (6 + r * 0.6);
          ctx.fillStyle = r < 4 ? 'rgba(255, 209, 102, 0.52)' : (r < 10 ? 'rgba(125, 211, 252, 0.32)' : 'rgba(207, 52, 82, 0.26)');
          ctx.fillRect(Math.round(prismX - spread * 0.5 + wave), ry, Math.round(spread), 2);
        }

        // 8. High-Bit Floating Zero-G Pixel Astronauts Waving Hi!
        for (let i = 0; i < menuScene.astronauts.length; i++) {
          const a = menuScene.astronauts[i];
          const motionScale = prefersReducedMotion ? 0.15 : 1.0;
          a.x = a.homeX + Math.sin(t * a.driftFreqX + a.phase) * a.driftAx * motionScale + px * a.para * 11;
          a.y = a.homeY + Math.cos(t * a.driftFreqY + a.phase) * a.driftAy * motionScale + py * a.para * 6.5;

          a.waveClock = (a.waveClock + dt) % a.wavePeriod;
          const isWaving = a.waveClock < a.waveDur;
          const waveState = isWaving ? (Math.floor(a.waveClock * 5.0) % 2 === 0 ? 1 : 2) : 0;

          const wantHi = isWaving && (i === 0 || a.heartPop > 0.05);
          a.hiAlpha += ((wantHi ? 0.92 : 0) - a.hiAlpha) * Math.min(1, dt * 6);
          if (a.heartPop > 0) a.heartPop = Math.max(0, a.heartPop - dt * 0.7);

          a.puffCd -= dt;
          if (a.puffCd <= 0 && !prefersReducedMotion) {
            a.puffCd = 2.4 + Math.random() * 2.8;
            menuScene.puffs.push({
              x: a.x - a.drawH * 0.28, y: a.y + 2,
              vx: -(6 + Math.random() * 6), vy: (Math.random() - 0.5) * 4,
              age: 0, life: 1.1
            });
          }

          const tilt = Math.sin(t * 0.55 + a.phase) * 0.12 * motionScale;
          drawMenuPixelAstronaut(ctx, a, a.x, a.y, waveState, tilt, a.hiAlpha, a.heartPop);
        }

        // Tiny astronaut EVA puffs
        for (let i = menuScene.puffs.length - 1; i >= 0; i--) {
          const p = menuScene.puffs[i];
          p.age += dt;
          if (p.age >= p.life) { menuScene.puffs.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.fillStyle = 'rgba(186, 230, 253, ' + ((1 - p.age / p.life) * 0.58).toFixed(2) + ')';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
        }

        // 9. Floating Cosmic Stardust Embers
        for (let i = 0; i < menuScene.embers.length; i++) {
          const e = menuScene.embers[i];
          if (!prefersReducedMotion) {
            e.x += (e.vx + Math.sin(t + e.phase) * 3.0) * dt;
            e.y += e.vy * dt;
            if (e.y < -8) { e.y = H + 6; e.x = Math.random() * W; }
            if (e.x < -8) e.x = W + 6;
            if (e.x > W + 8) e.x = -6;
          }
          ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 1.6 + e.phase));
          ctx.fillStyle = e.color;
          ctx.fillRect(Math.round(e.x), Math.round(e.y), 2, 2);
        }
        ctx.globalAlpha = 1;

        // 10. Foreground Dark Lunar/Asteroid Ridge Silhouette along Very Bottom Edge
        ctx.fillStyle = '#040611';
        for (let i = 0; i < menuScene.ridgePoints.length; i++) {
          const rp = menuScene.ridgePoints[i];
          ctx.fillRect(rp.x, H - rp.h, rp.w || 6, rp.h);
        }
        if (Math.floor(t * 1.8) % 2 === 0) {
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(Math.round(W * 0.22), H - 14, 2, 2);
          ctx.fillStyle = '#cf3452';
          ctx.fillRect(Math.round(W * 0.84), H - 12, 2, 2);
        }
      }

      function renderLaunchpadBanner(t) {
        renderMainMenuScene(1 / 60, t || 0);
      }

      if (menuBgCanvas) {
        rebuildMenuSceneLayout();
        window.addEventListener('pointermove', function (e) {
          if (gameState.phase !== 'start' || prefersReducedMotion) return;
          menuScene.pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
          menuScene.pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
        }, { passive: true });

        // Interactive Easter Egg: tap or click a floating astronaut and they wave right back with a ♥!
        menuBgCanvas.addEventListener('pointerdown', function (e) {
          if (gameState.phase !== 'start') return;
          const rect = menuBgCanvas.getBoundingClientRect();
          const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * menuScene.w;
          const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * menuScene.h;
          for (let i = 0; i < menuScene.astronauts.length; i++) {
            const a = menuScene.astronauts[i];
            if (Math.hypot(cx - a.x, cy - a.y) < a.drawH * 0.55) {
              a.waveClock = 0.01;
              a.heartPop = 1.0;
              a.hiAlpha = 1.0;
              if (SFX && SFX.orb) SFX.orb(4);
              break;
            }
          }
        });
      }


    return {
      rebuildMenuSceneLayout: rebuildMenuSceneLayout,
      renderMainMenuScene: renderMainMenuScene,
      renderLaunchpadBanner: renderLaunchpadBanner
    };
  };
})();
