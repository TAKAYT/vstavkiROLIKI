(() => {
  "use strict";

  const DEFAULT_CONFIG = {
    image: "content/bg.jpg",
    textSide: "auto",
    eyebrow: "ТАКА - озвучка манги",
    title: "КЛИНОК ЗАТМЕНИЯ",
    chaptersLabel: "Озвучено глав",
    chaptersCount: "48",
    supportText: "Поддержать автора можно на Бусти",
    description:
      "После падения Древнего Ордена единственный выживший мечник пробуждает запретную силу, способную рассечь саму грань между мирами.",
    auraIntensity: 1.0,
    particlesIntensity: 1.0,
    fogIntensity: 1.0
  };

  const state = {
    config: Object.assign({}, DEFAULT_CONFIG, window.ENDSCREEN_CONFIG || {}),
    detectedSide: "right",
    activeSide: "right",
    centerOccupied: false,
    uploadedFileName: null,
    lastAnalysisMeta: {
      avgLuminance: 90,
      edgeDensity: 0.15
    },
    palette: {
      deepRgb: [11, 8, 17],
      primaryRgb: [255, 59, 127],
      secondaryRgb: [92, 200, 255],
      auraPrimaryRgb: [255, 78, 146],
      auraSecondaryRgb: [108, 212, 255],
      particle1Rgb: [255, 165, 205],
      particle2Rgb: [152, 228, 255],
      fogRgb: [210, 70, 125]
    },
    stageW: 1280,
    stageH: 720,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    mouse: { x: -9999, y: -9999, active: false },
    auraNodes: [],
    lastImage: null,
    particles: [],
    fogClouds: [],
    time: 0,
    rafId: null,
    dragDepth: 0
  };

  const el = {
    stage: document.getElementById("stage"),
    bgImage: document.getElementById("bg-image"),
    infoColumn: document.getElementById("info-column"),
    eyebrowRow: document.getElementById("eyebrow-row"),
    eyebrowText: document.getElementById("title-eyebrow"),
    titleText: document.getElementById("title-text"),
    chaptersLabel: document.getElementById("chapters-label"),
    chaptersCount: document.getElementById("chapters-count"),
    supportPill: document.getElementById("support-pill"),
    supportText: document.getElementById("support-text"),
    descriptionCard: document.getElementById("description-card"),
    descriptionText: document.getElementById("description-text"),
    auraCanvas: document.getElementById("aura-canvas"),
    fogCanvas: document.getElementById("fog-canvas"),
    particlesCanvas: document.getElementById("particles-canvas"),
    btnQuickUpload: document.getElementById("btn-quick-upload"),
    btnQuickHide: document.getElementById("btn-quick-hide"),
    studioToggle: document.getElementById("studio-toggle"),
    studioDrawer: document.getElementById("studio-drawer"),
    drawerClose: document.getElementById("drawer-close"),
    inputFile: document.getElementById("input-file"),
    fileDropzone: document.getElementById("file-dropzone"),
    dropzoneText: document.getElementById("dropzone-text"),
    inputImagePath: document.getElementById("input-image-path"),
    inputSide: document.getElementById("input-side"),
    detectedSideHint: document.getElementById("detected-side-hint"),
    inputEyebrow: document.getElementById("input-eyebrow"),
    inputTitle: document.getElementById("input-title"),
    inputChaptersLabel: document.getElementById("input-chapters-label"),
    inputChaptersCount: document.getElementById("input-chapters-count"),
    inputSupport: document.getElementById("input-support"),
    inputDescription: document.getElementById("input-description"),
    inputAura: document.getElementById("input-aura"),
    inputParticles: document.getElementById("input-particles"),
    inputFog: document.getElementById("input-fog"),
    valAura: document.getElementById("val-aura"),
    valParticles: document.getElementById("val-particles"),
    valFog: document.getElementById("val-fog"),
    configPreview: document.getElementById("config-preview"),
    scriptOutputBox: document.getElementById("script-output-box"),
    scriptStatusPill: document.getElementById("script-status-pill"),
    btnCopyConfig: document.getElementById("btn-copy-config"),
    btnDownloadConfig: document.getElementById("btn-download-config"),
    btnCleanMode: document.getElementById("btn-clean-mode"),
    toastMsg: document.getElementById("toast-msg"),
    swPrimary: document.getElementById("sw-primary"),
    swSecondary: document.getElementById("sw-secondary"),
    swParticle: document.getElementById("sw-particle"),
    swFog: document.getElementById("sw-fog"),
    analysisOverlay: document.getElementById("analysis-overlay"),
    analysisTitle: document.getElementById("analysis-title"),
    analysisFilename: document.getElementById("analysis-filename"),
    analysisProgressBar: document.getElementById("analysis-progress-bar"),
    analysisStep: document.getElementById("analysis-step"),
    globalDropOverlay: document.getElementById("global-drop-overlay"),
    resultBanner: document.getElementById("result-banner"),
    resultMeta: document.getElementById("result-meta"),
    resultClose: document.getElementById("result-close"),
    resSwPrimary: document.getElementById("res-sw-primary"),
    resSwSecondary: document.getElementById("res-sw-secondary"),
    resSwParticle: document.getElementById("res-sw-particle"),
    resSwFog: document.getElementById("res-sw-fog"),
    resSideTag: document.getElementById("res-side-tag"),
    resBtnOpen: document.getElementById("res-btn-open"),
    resBtnCopy: document.getElementById("res-btn-copy"),
    resBtnDownload: document.getElementById("res-btn-download")
  };

  const auraCtx = el.auraCanvas.getContext("2d");
  const fogCtx = el.fogCanvas.getContext("2d");
  const pCtx = el.particlesCanvas.getContext("2d");

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return [h * 360, s * 100, l * 100];
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255)
    ];
  }

  function rgbToHex(rgb) {
    return (
      "#" +
      rgb
        .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function hueDistance(h1, h2) {
    const d = Math.abs(h1 - h2) % 360;
    return d > 180 ? 360 - d : d;
  }

  function rgbStr(rgb) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }

  function sanitizeFileName(name) {
    const clean = String(name || "bg.jpg")
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "_")
      .replace(/\s+/g, "_");
    return clean || "bg.jpg";
  }

  function clampStep(val, min, max) {
    const clamped = Math.max(min, Math.min(max, val));
    return Math.round(clamped * 10) / 10;
  }

  function isLikelyFaceOrSkin(r, g, b) {
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    return r > 115 && g > 75 && b > 55 && r > g && r > b && cb >= 76 && cb <= 130 && cr >= 132 && cr <= 176;
  }

  function applyLayoutSide() {
    const pref = state.config.textSide || "auto";
    const side = pref === "left" || pref === "right" ? pref : state.detectedSide;
    state.activeSide = side;

    el.stage.classList.toggle("layout-left", side === "left");
    el.stage.classList.toggle("layout-right", side === "right");

    const root = document.documentElement;
    if (state.centerOccupied) {
      root.style.setProperty("--art-scale", "1.14");
      root.style.setProperty("--art-shift-x", side === "left" ? "5.8%" : "-5.8%");
    } else {
      root.style.setProperty("--art-scale", "1");
      root.style.setProperty("--art-shift-x", "0%");
    }

    if (el.detectedSideHint) {
      el.detectedSideHint.textContent =
        pref === "auto" ? `авто: ${side === "left" ? "слева" : "справа"}` : side === "left" ? "слева" : "справа";
    }
    if (el.resSideTag) {
      el.resSideTag.textContent = `Текст: ${side === "left" ? "слева" : "справа"}`;
    }
  }

  function analyzeImageAndLayout(img, options = {}) {
    const { autoTuneEffects = false } = options;
    const sampleW = 192;
    const sampleH = 108;
    const offscreen = document.createElement("canvas");
    offscreen.width = sampleW;
    offscreen.height = sampleH;
    const ctx = offscreen.getContext("2d", { willReadFrequently: true });

    try {
      const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const targetRatio = sampleW / sampleH;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (imgRatio > targetRatio) {
        sw = img.naturalHeight * targetRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / targetRatio;
        sy = (img.naturalHeight - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sampleW, sampleH);
      const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

      const buckets = Array.from({ length: 36 }, () => ({
        weight: 0, hSin: 0, hCos: 0, sSum: 0, lSum: 0
      }));

      let totalR = 0, totalG = 0, totalB = 0, totalLum = 0, totalPx = 0;
      const lum = new Float32Array(sampleW * sampleH);
      const skin = new Uint8Array(sampleW * sampleH);

      for (let y = 0; y < sampleH; y++) {
        for (let x = 0; x < sampleW; x++) {
          const pIdx = y * sampleW + x;
          const i = pIdx * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const pxLum = 0.299 * r + 0.587 * g + 0.114 * b;
          lum[pIdx] = pxLum;
          totalLum += pxLum;
          if (isLikelyFaceOrSkin(r, g, b)) skin[pIdx] = 1;

          totalR += r; totalG += g; totalB += b; totalPx++;
          const [h, s, l] = rgbToHsl(r, g, b);
          if (l < 9 || l > 92 || s < 16) continue;

          const idx = Math.floor(h / 10) % 36;
          const satScore = Math.pow(s / 100, 1.45);
          const lightScore = 1 - Math.abs(l - 54) / 54;
          const w = satScore * (0.35 + 0.65 * Math.max(0.08, lightScore));
          const rad = (h * Math.PI) / 180;

          const bkt = buckets[idx];
          bkt.weight += w;
          bkt.hSin += Math.sin(rad) * w;
          bkt.hCos += Math.cos(rad) * w;
          bkt.sSum += s * w;
          bkt.lSum += l * w;
        }
      }

      const ranked = buckets
        .filter((b) => b.weight > 0.6)
        .map((b) => {
          const avgHue = ((Math.atan2(b.hSin, b.hCos) * 180) / Math.PI + 360) % 360;
          return { weight: b.weight, h: avgHue, s: b.sSum / b.weight, l: b.lSum / b.weight };
        })
        .sort((a, b) => b.weight - a.weight);

      const avgR = totalPx ? totalR / totalPx : 18;
      const avgG = totalPx ? totalG / totalPx : 16;
      const avgB = totalPx ? totalB / totalPx : 26;
      const avgLum = totalPx ? totalLum / totalPx : 80;
      const [avgH, avgS] = rgbToHsl(avgR, avgG, avgB);

      let primaryHsl;
      let secondaryHsl;
      if (ranked.length > 0) {
        const top = ranked[0];
        primaryHsl = [top.h, Math.max(68, Math.min(96, top.s * 1.18)), Math.max(54, Math.min(64, top.l))];
        const distinct = ranked.find((c) => hueDistance(c.h, top.h) >= 45);
        secondaryHsl = distinct
          ? [distinct.h, Math.max(66, Math.min(98, distinct.s * 1.16)), Math.max(58, Math.min(72, distinct.l))]
          : [(top.h + 48) % 360, Math.max(62, primaryHsl[1] - 4), 68];
      } else {
        primaryHsl = [avgS > 8 ? avgH : 210, 72, 60];
        secondaryHsl = [(primaryHsl[0] + 42) % 360, 76, 70];
      }

      const deepH = ranked.length > 0 ? primaryHsl[0] : avgH;
      applyPalette({
        deepRgb: hslToRgb(deepH, Math.min(36, Math.max(16, avgS * 0.65)), 6.5),
        primaryRgb: hslToRgb(primaryHsl[0], primaryHsl[1], primaryHsl[2]),
        secondaryRgb: hslToRgb(secondaryHsl[0], secondaryHsl[1], secondaryHsl[2]),
        auraPrimaryRgb: hslToRgb(primaryHsl[0], Math.min(100, primaryHsl[1] + 10), 64),
        auraSecondaryRgb: hslToRgb(secondaryHsl[0], Math.min(100, secondaryHsl[1] + 10), 68),
        particle1Rgb: hslToRgb(primaryHsl[0], Math.min(100, primaryHsl[1] + 12), 78),
        particle2Rgb: hslToRgb(secondaryHsl[0], Math.min(100, secondaryHsl[1] + 12), 82),
        fogRgb: hslToRgb(primaryHsl[0], Math.min(74, primaryHsl[1] * 0.82), 52)
      });

      let leftBusy = 0, rightBusy = 0, centerBusy = 0;
      let leftFace = 0, rightFace = 0, centerFace = 0;
      let strongEdges = 0;

      const edgeMap = new Float32Array(sampleW * sampleH);
      const gxMap = new Float32Array(sampleW * sampleH);
      const gyMap = new Float32Array(sampleW * sampleH);

      for (let y = 2; y < sampleH - 2; y++) {
        const inUpperPortrait = y >= sampleH * 0.1 && y <= sampleH * 0.68;
        const portraitWeight = inUpperPortrait ? 1.8 : 0.8;

        for (let x = 2; x < sampleW - 2; x++) {
          const idx = y * sampleW + x;
          const tl = lum[(y - 1) * sampleW + (x - 1)];
          const tc = lum[(y - 1) * sampleW + x];
          const tr = lum[(y - 1) * sampleW + (x + 1)];
          const ml = lum[y * sampleW + (x - 1)];
          const mr = lum[y * sampleW + (x + 1)];
          const bl = lum[(y + 1) * sampleW + (x - 1)];
          const bc = lum[(y + 1) * sampleW + x];
          const br = lum[(y + 1) * sampleW + (x + 1)];

          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = Math.sqrt(gx * gx + gy * gy);
          edgeMap[idx] = mag;
          gxMap[idx] = gx;
          gyMap[idx] = gy;
          if (mag > 115) strongEdges++;

          const nx = x / sampleW;
          const detailScore = (mag > 45 ? mag / 255 : 0) * portraitWeight;
          const faceScore = skin[idx] ? 2.8 * portraitWeight : 0;

          if (nx < 0.42) { leftBusy += detailScore; leftFace += faceScore; }
          else if (nx > 0.58) { rightBusy += detailScore; rightFace += faceScore; }

          if (nx >= 0.34 && nx <= 0.68) { centerBusy += detailScore; centerFace += faceScore; }
        }
      }

      const leftScore = leftBusy + leftFace * 1.6;
      const rightScore = rightBusy + rightFace * 1.6;
      state.detectedSide = leftScore < rightScore ? "left" : "right";

      const totalFace = leftFace + rightFace + centerFace + 1;
      state.centerOccupied = centerFace / totalFace > 0.32 || centerBusy > Math.max(leftBusy, rightBusy) * 0.92;

      const edgeDensity = strongEdges / Math.max(1, (sampleW - 4) * (sampleH - 4));
      state.lastAnalysisMeta = {
        avgLuminance: Math.round(avgLum),
        edgeDensity: Number(edgeDensity.toFixed(3))
      };

      if (autoTuneEffects) {
        // Автоподбор интенсивности эффектов под яркость и детализацию загруженного фото
        const suggestedAura = avgLum > 145 ? 0.8 : avgLum < 70 ? 1.2 : 1.0;
        const suggestedParticles = avgLum < 85 ? 1.2 : avgLum > 155 ? 0.8 : 1.0;
        const suggestedFog = edgeDensity > 0.22 ? 0.8 : avgLum < 90 ? 1.1 : 0.9;

        state.config.auraIntensity = clampStep(suggestedAura, 0.2, 1.8);
        state.config.particlesIntensity = clampStep(suggestedParticles, 0.2, 1.8);
        state.config.fogIntensity = clampStep(suggestedFog, 0.2, 1.8);
        syncInputsFromConfig();
        rebuildAtmosphere();
      }

      applyLayoutSide();

      const candidates = [];
      const auraMinX = state.activeSide === "left" ? Math.floor(sampleW * 0.36) : Math.floor(sampleW * 0.05);
      const auraMaxX = state.activeSide === "left" ? Math.floor(sampleW * 0.95) : Math.floor(sampleW * 0.64);
      const minY = Math.floor(sampleH * 0.06);
      const maxY = Math.floor(sampleH * 0.94);

      for (let y = minY; y < maxY; y += 2) {
        for (let x = auraMinX; x < auraMaxX; x += 2) {
          const idx = y * sampleW + x;
          const mag = edgeMap[idx];
          if (mag > 115) {
            candidates.push({
              nx: x / sampleW,
              ny: y / sampleH,
              dirX: gxMap[idx] / mag,
              dirY: gyMap[idx] / mag,
              strength: Math.min(1, (mag - 115) / 260)
            });
          }
        }
      }

      candidates.sort((a, b) => b.strength - a.strength);
      const selected = [];
      const minDistSq = 0.026 * 0.026;
      const shiftXNorm = state.centerOccupied ? (state.activeSide === "left" ? 0.058 : -0.058) : 0;

      for (let i = 0; i < candidates.length && selected.length < 70; i++) {
        const c = candidates[i];
        let tooClose = false;
        for (let j = 0; j < selected.length; j++) {
          const dx = c.nx - selected[j].nx;
          const dy = c.ny - selected[j].ny;
          if (dx * dx + dy * dy < minDistSq) { tooClose = true; break; }
        }
        if (!tooClose) {
          selected.push({
            nx: Math.max(0.02, Math.min(0.98, c.nx + shiftXNorm)),
            ny: c.ny,
            dirX: c.dirX,
            dirY: c.dirY,
            strength: c.strength,
            phase: Math.random() * Math.PI * 2,
            freq: 1.1 + Math.random() * 1.4,
            waveAmp: 0.008 + Math.random() * 0.014,
            radiusFactor: 0.028 + Math.random() * 0.03,
            useSecondary: Math.random() < 0.42
          });
        }
      }
      state.auraNodes = selected;
      updateConfigPreview();
    } catch (err) {
      applyPalette(state.palette);
      applyLayoutSide();
      state.auraNodes = [];
      updateConfigPreview();
    }
  }

  function applyPalette(palette) {
    state.palette = palette;
    const root = document.documentElement;
    root.style.setProperty("--bg-deep", rgbStr(palette.deepRgb));
    root.style.setProperty("--bg-deep-rgb", palette.deepRgb.join(", "));
    root.style.setProperty("--accent-primary", rgbStr(palette.primaryRgb));
    root.style.setProperty("--accent-primary-rgb", palette.primaryRgb.join(", "));
    root.style.setProperty("--accent-secondary", rgbStr(palette.secondaryRgb));
    root.style.setProperty("--accent-secondary-rgb", palette.secondaryRgb.join(", "));
    root.style.setProperty("--aura-primary-rgb", palette.auraPrimaryRgb.join(", "));
    root.style.setProperty("--aura-secondary-rgb", palette.auraSecondaryRgb.join(", "));
    root.style.setProperty("--particle-primary", rgbStr(palette.particle1Rgb));
    root.style.setProperty("--particle-secondary", rgbStr(palette.particle2Rgb));
    root.style.setProperty("--fog-rgb", palette.fogRgb.join(", "));

    const pHex = rgbToHex(palette.primaryRgb);
    const sHex = rgbToHex(palette.auraSecondaryRgb);
    const ptHex = rgbToHex(palette.particle1Rgb);
    const fHex = rgbToHex(palette.fogRgb);

    if (el.swPrimary) { el.swPrimary.style.backgroundColor = pHex; el.swPrimary.title = `Акцент: ${pHex}`; }
    if (el.swSecondary) { el.swSecondary.style.backgroundColor = sHex; el.swSecondary.title = `Аура: ${sHex}`; }
    if (el.swParticle) { el.swParticle.style.backgroundColor = ptHex; el.swParticle.title = `Светлячки: ${ptHex}`; }
    if (el.swFog) { el.swFog.style.backgroundColor = fHex; el.swFog.title = `Туман: ${fHex}`; }

    if (el.resSwPrimary) el.resSwPrimary.style.backgroundColor = pHex;
    if (el.resSwSecondary) el.resSwSecondary.style.backgroundColor = sHex;
    if (el.resSwParticle) el.resSwParticle.style.backgroundColor = ptHex;
    if (el.resSwFog) el.resSwFog.style.backgroundColor = fHex;
  }

  function resizeCanvases() {
    const rect = el.stage.getBoundingClientRect();
    state.stageW = Math.max(320, Math.floor(rect.width));
    state.stageH = Math.max(180, Math.floor(rect.height));
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    [el.auraCanvas, el.fogCanvas, el.particlesCanvas].forEach((canvas) => {
      canvas.width = Math.floor(state.stageW * state.dpr);
      canvas.height = Math.floor(state.stageH * state.dpr);
    });

    auraCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    fogCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    pCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function createFogCloud(randomX = true) {
    const radius = state.stageW * (0.22 + Math.random() * 0.22);
    return {
      x: randomX ? Math.random() * (state.stageW + radius) - radius * 0.5 : -radius,
      y: state.stageH * (0.38 + Math.random() * 0.68),
      radius,
      vx: 0.14 + Math.random() * 0.22,
      vy: (Math.random() - 0.5) * 0.05,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.004 + Math.random() * 0.005,
      baseAlpha: 0.05 + Math.random() * 0.06,
      useSecondary: Math.random() < 0.36
    };
  }

  function createParticle(randomY = true) {
    const isFirefly = Math.random() < 0.64;
    return {
      x: Math.random() * state.stageW,
      y: randomY ? Math.random() * state.stageH : state.stageH + 16 + Math.random() * 48,
      radius: isFirefly ? 2.0 + Math.random() * 3.2 : 1.0 + Math.random() * 1.7,
      vx: (Math.random() - 0.5) * (isFirefly ? 0.3 : 0.42),
      vy: -(0.16 + Math.random() * (isFirefly ? 0.38 : 0.68)),
      swayAmp: isFirefly ? 0.32 + Math.random() * 0.62 : 0.16 + Math.random() * 0.32,
      swaySpeed: 0.008 + Math.random() * 0.014,
      phase: Math.random() * Math.PI * 2,
      pulsePhase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.018 + Math.random() * 0.026,
      baseAlpha: isFirefly ? 0.56 + Math.random() * 0.38 : 0.46 + Math.random() * 0.44,
      isFirefly,
      useSecondary: Math.random() < 0.44
    };
  }

  function rebuildAtmosphere() {
    const pFactor = Math.max(0.2, Math.min(2, Number(state.config.particlesIntensity) || 1));
    const fFactor = Math.max(0.2, Math.min(2, Number(state.config.fogIntensity) || 1));
    state.particles = Array.from({ length: Math.round(52 * pFactor) }, () => createParticle(true));
    state.fogClouds = Array.from({ length: Math.round(13 * Math.max(0.5, fFactor)) }, () => createFogCloud(true));
  }

  function drawCharacterAura(t) {
    const w = state.stageW;
    const h = state.stageH;
    const intensity = Math.max(0, Number(state.config.auraIntensity ?? 1));

    auraCtx.clearRect(0, 0, w, h);
    if (intensity <= 0.01 || state.auraNodes.length === 0) return;
    auraCtx.globalCompositeOperation = "lighter";

    for (let i = 0; i < state.auraNodes.length; i++) {
      const n = state.auraNodes[i];
      const wave =
        Math.sin(t * n.freq + n.phase + n.ny * 7.5) * 0.65 +
        Math.cos(t * (n.freq * 0.65) - n.nx * 9.0 + n.phase) * 0.35;

      const driftX = (n.dirX * wave + Math.sin(t * 0.9 + n.phase) * 0.35) * n.waveAmp * w;
      const driftY = (n.dirY * wave - Math.abs(Math.sin(t * 0.8 + n.phase)) * 0.55) * n.waveAmp * h;

      const cx = n.nx * w + driftX;
      const cy = n.ny * h + driftY;
      const pulse = 0.62 + 0.38 * Math.sin(t * 1.6 + n.phase);
      const radius = n.radiusFactor * w * (0.85 + 0.32 * pulse) * Math.min(1.4, 0.75 + intensity * 0.35);
      const alpha = Math.min(0.28, (0.075 + n.strength * 0.095) * pulse * intensity);
      const rgb = n.useSecondary ? state.palette.auraSecondaryRgb : state.palette.auraPrimaryRgb;

      const grad = auraCtx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 1.15).toFixed(4)})`);
      grad.addColorStop(0.42, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 0.45).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

      auraCtx.fillStyle = grad;
      auraCtx.beginPath();
      auraCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      auraCtx.fill();
    }
  }

  function drawFog() {
    const w = state.stageW;
    const h = state.stageH;
    const fIntensity = Math.max(0.1, Number(state.config.fogIntensity) || 1);

    fogCtx.clearRect(0, 0, w, h);
    fogCtx.globalCompositeOperation = "screen";

    for (let i = 0; i < state.fogClouds.length; i++) {
      const c = state.fogClouds[i];
      c.phase += c.phaseSpeed;
      c.x += c.vx;
      c.y += c.vy + Math.sin(c.phase) * 0.14;

      if (c.x - c.radius > w + 60) {
        c.x = -c.radius - 40;
        c.y = h * (0.38 + Math.random() * 0.68);
      }

      const breath = 0.72 + 0.28 * Math.sin(c.phase * 1.3);
      const alpha = Math.min(0.25, c.baseAlpha * fIntensity * breath);
      const rgb = c.useSecondary ? state.palette.secondaryRgb : state.palette.fogRgb;

      const grad = fogCtx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.radius);
      grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(4)})`);
      grad.addColorStop(0.52, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 0.42).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

      fogCtx.fillStyle = grad;
      fogCtx.beginPath();
      fogCtx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      fogCtx.fill();
    }
  }

  function drawParticles() {
    const w = state.stageW;
    const h = state.stageH;
    const scale = Math.max(0.55, w / 1280);

    pCtx.clearRect(0, 0, w, h);
    pCtx.globalCompositeOperation = "lighter";

    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      p.phase += p.swaySpeed;
      p.pulsePhase += p.pulseSpeed;

      p.x += (p.vx + Math.sin(p.phase) * p.swayAmp) * scale;
      p.y += p.vy * scale;

      if (state.mouse.active) {
        const dx = p.x - state.mouse.x;
        const dy = p.y - state.mouse.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 15000 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / 122) * 0.42;
          p.x += (dx / dist) * force;
          p.y += (dy / dist) * force;
        }
      }

      if (p.y < -25) { p.y = h + 18; p.x = Math.random() * w; }
      if (p.x < -25) p.x = w + 18;
      if (p.x > w + 25) p.x = -18;

      const pulse = 0.46 + 0.54 * (0.5 + 0.5 * Math.sin(p.pulsePhase));
      const alpha = p.baseAlpha * pulse;
      const rgb = p.useSecondary ? state.palette.particle2Rgb : state.palette.particle1Rgb;

      const haloRadius = p.radius * scale * (p.isFirefly ? 5.2 : 3.4);
      const grad = pCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloRadius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.96).toFixed(3)})`);
      grad.addColorStop(0.24, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 0.84).toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 0.24).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

      pCtx.fillStyle = grad;
      pCtx.beginPath();
      pCtx.arc(p.x, p.y, haloRadius, 0, Math.PI * 2);
      pCtx.fill();
    }
  }

  function animateLoop() {
    state.time += 0.018;
    drawCharacterAura(state.time);
    drawFog();
    drawParticles();
    state.rafId = window.requestAnimationFrame(animateLoop);
  }

  function fitTypography() {
    const stageW = state.stageW || el.stage.clientWidth || 1280;
    const stageH = state.stageH || el.stage.clientHeight || 720;
    const titleEl = el.titleText;
    const descEl = el.descriptionText;
    const descCard = el.descriptionCard;

    const maxTitleW = el.infoColumn ? el.infoColumn.clientWidth : stageW * 0.39;
    if (maxTitleW > 80) {
      titleEl.style.whiteSpace = "nowrap";
      let sizeCqw = 4.1;
      const minOneLineCqw = 2.05;
      let fitsOneLine = false;

      while (sizeCqw >= minOneLineCqw) {
        titleEl.style.fontSize = `${sizeCqw.toFixed(2)}cqw`;
        titleEl.style.lineHeight = "1.12";
        if (titleEl.scrollWidth <= maxTitleW + 1) {
          fitsOneLine = true;
          break;
        }
        sizeCqw -= 0.12;
      }

      if (!fitsOneLine) {
        titleEl.style.whiteSpace = "normal";
        titleEl.style.lineHeight = "1.18";
        let twoLineCqw = 3.1;
        const minTwoLineCqw = 1.45;

        while (twoLineCqw >= minTwoLineCqw) {
          titleEl.style.fontSize = `${twoLineCqw.toFixed(2)}cqw`;
          const computed = window.getComputedStyle(titleEl);
          const lhPx = parseFloat(computed.lineHeight) || (twoLineCqw * stageW / 100) * 1.18;
          const lines = Math.round(titleEl.getBoundingClientRect().height / Math.max(1, lhPx));
          if (lines <= 2 && titleEl.scrollWidth <= maxTitleW + 2) {
            break;
          }
          twoLineCqw -= 0.1;
        }
      }
    }

    if (descCard) {
      const maxDescH = stageH * 0.34;
      let dSizeCqw = 0.96;
      const minDescCqw = 0.64;

      while (dSizeCqw >= minDescCqw) {
        descEl.style.fontSize = `${dSizeCqw.toFixed(2)}cqw`;
        descEl.style.lineHeight = String(dSizeCqw < 0.8 ? 1.4 : 1.52);
        descCard.style.padding = dSizeCqw < 0.8 ? "0.95cqw 1.2cqw" : "1.15cqw 1.4cqw";
        if (descCard.scrollHeight <= maxDescH) {
          break;
        }
        dSizeCqw -= 0.03;
      }
    }
  }

  function renderContent() {
    const cfg = state.config;
    el.titleText.textContent = cfg.title || "НАЗВАНИЕ ТАЙТЛА";
    el.chaptersLabel.textContent = cfg.chaptersLabel || "Озвучено глав";
    el.chaptersCount.textContent = cfg.chaptersCount !== undefined ? String(cfg.chaptersCount) : "0";
    el.descriptionText.textContent = cfg.description || "";

    if (cfg.eyebrow && cfg.eyebrow.trim().length > 0) {
      el.eyebrowText.textContent = cfg.eyebrow;
      el.eyebrowRow.classList.remove("is-hidden");
    } else {
      el.eyebrowRow.classList.add("is-hidden");
    }

    if (cfg.supportText && cfg.supportText.trim().length > 0) {
      el.supportText.textContent = cfg.supportText;
      el.supportPill.classList.remove("is-hidden");
    } else {
      el.supportPill.classList.add("is-hidden");
    }

    document.title = `${cfg.eyebrow || "ТАКА"} — ${cfg.title || "Конечная заставка"}`;
    updateConfigPreview();
    window.requestAnimationFrame(fitTypography);
  }

  function setBackgroundImage(src, options = {}) {
    if (!src) return Promise.resolve(false);
    const { autoTuneEffects = false } = options;
    el.bgImage.style.opacity = "0.25";

    return new Promise((resolve) => {
      const probe = new Image();
      if (!src.startsWith("data:") && !src.startsWith("blob:")) {
        probe.crossOrigin = "anonymous";
      }

      probe.onload = () => {
        state.lastImage = probe;
        el.bgImage.src = src;
        el.bgImage.style.opacity = "1";
        analyzeImageAndLayout(probe, { autoTuneEffects });
        window.requestAnimationFrame(fitTypography);
        resolve(true);
      };

      probe.onerror = () => {
        el.bgImage.removeAttribute("crossorigin");
        el.bgImage.src = src;
        el.bgImage.style.opacity = "1";
        resolve(false);
      };

      probe.src = src;
    });
  }

  function syncInputsFromConfig() {
    const cfg = state.config;
    if (el.inputImagePath) el.inputImagePath.value = cfg.image || "content/bg.jpg";
    el.inputSide.value = cfg.textSide || "auto";
    el.inputEyebrow.value = cfg.eyebrow || "";
    el.inputTitle.value = cfg.title || "";
    el.inputChaptersLabel.value = cfg.chaptersLabel || "";
    el.inputChaptersCount.value = cfg.chaptersCount || "";
    el.inputSupport.value = cfg.supportText || "";
    el.inputDescription.value = cfg.description || "";
    el.inputAura.value = cfg.auraIntensity ?? 1;
    el.inputParticles.value = cfg.particlesIntensity ?? 1;
    el.inputFog.value = cfg.fogIntensity ?? 1;
    el.valAura.textContent = `${Math.round((cfg.auraIntensity ?? 1) * 100)}%`;
    el.valParticles.textContent = `${Math.round((cfg.particlesIntensity ?? 1) * 100)}%`;
    el.valFog.textContent = `${Math.round((cfg.fogIntensity ?? 1) * 100)}%`;
    updateConfigPreview();
  }

  function showToast(msg) {
    if (!el.toastMsg) return;
    el.toastMsg.textContent = msg;
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(() => {
      el.toastMsg.textContent = "";
    }, 3400);
  }

  function openDrawer(open) {
    el.studioDrawer.classList.toggle("is-open", open);
    el.studioDrawer.setAttribute("aria-hidden", String(!open));
    el.studioToggle.setAttribute("aria-expanded", String(open));
    if (open) {
      updateConfigPreview();
    }
  }

  function showResultBanner(visible, fileName) {
    if (!el.resultBanner) return;
    if (fileName && el.resultMeta) {
      el.resultMeta.textContent = `${fileName} • аура ${Math.round((state.config.auraIntensity ?? 1) * 100)}%`;
    }
    el.resultBanner.classList.toggle("is-visible", visible);
    el.resultBanner.setAttribute("aria-hidden", String(!visible));
  }

  function setAnalysisOverlay(active, progress = 0, stepText = "", fileName = "") {
    if (!el.analysisOverlay) return;
    el.analysisOverlay.classList.toggle("is-active", active);
    el.analysisOverlay.setAttribute("aria-hidden", String(!active));
    if (el.analysisProgressBar) el.analysisProgressBar.style.width = `${progress}%`;
    if (stepText && el.analysisStep) el.analysisStep.textContent = stepText;
    if (fileName && el.analysisFilename) el.analysisFilename.textContent = fileName;
  }

  function wait(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  async function handleUploadedFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Выберите файл изображения (JPG, PNG, WEBP)");
      return;
    }

    document.body.classList.remove("clean-mode");
    showResultBanner(false);

    const safeName = sanitizeFileName(file.name);
    state.uploadedFileName = safeName;
    state.config.image = `content/${safeName}`;
    if (el.inputImagePath) el.inputImagePath.value = state.config.image;
    if (el.dropzoneText) el.dropzoneText.textContent = `Загружено: ${file.name}`;

    setAnalysisOverlay(true, 18, "Загрузка изображения с ПК…", file.name);

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => resolve(ev.target.result);
      reader.onerror = () => reject(new Error("Ошибка чтения файла"));
      reader.readAsDataURL(file);
    }).catch(() => null);

    if (!dataUrl) {
      setAnalysisOverlay(false);
      showToast("Не удалось прочитать выбранное изображение");
      return;
    }

    setAnalysisOverlay(true, 45, "Анализ палитры, яркости и контраста…", file.name);
    await wait(240);

    setAnalysisOverlay(true, 72, "Поиск персонажа и выбор стороны текста…", file.name);
    await setBackgroundImage(dataUrl, { autoTuneEffects: true });
    await wait(260);

    setAnalysisOverlay(true, 100, "Скрипт content/config.js сформирован!", file.name);
    updateConfigPreview();
    if (el.scriptStatusPill) el.scriptStatusPill.textContent = "Обновлён по фото";
    await wait(280);

    setAnalysisOverlay(false);
    showResultBanner(true, safeName);
    showToast(`Скрипт определён под «${file.name}»`);
  }

  function buildConfigCode() {
    const c = state.config;
    const esc = (s) => JSON.stringify(String(s ?? ""));
    const imagePath = c.image && !c.image.startsWith("data:") ? c.image : "content/bg.jpg";
    const pHex = rgbToHex(state.palette.primaryRgb);
    const sHex = rgbToHex(state.palette.auraSecondaryRgb);
    const ptHex = rgbToHex(state.palette.particle1Rgb);
    const fHex = rgbToHex(state.palette.fogRgb);
    const sideLabel = state.activeSide === "left" ? "слева" : "справа";

    return `/**
 * Скрипт настроек конечной заставки (content/config.js)
 * Авто-анализ: текст ${sideLabel}, палитра ${pHex} / ${sHex} / ${ptHex} / ${fHex}
 */
window.ENDSCREEN_CONFIG = {
  image: ${esc(imagePath)},
  textSide: ${esc(c.textSide || "auto")},
  eyebrow: ${esc(c.eyebrow)},
  title: ${esc(c.title)},
  chaptersLabel: ${esc(c.chaptersLabel)},
  chaptersCount: ${esc(c.chaptersCount)},
  supportText: ${esc(c.supportText)},
  description: ${esc(c.description)},
  auraIntensity: ${Number(c.auraIntensity ?? 1).toFixed(1)},
  particlesIntensity: ${Number(c.particlesIntensity ?? 1).toFixed(1)},
  fogIntensity: ${Number(c.fogIntensity ?? 1).toFixed(1)}
};
`;
  }

  function updateConfigPreview() {
    if (!el.configPreview) return;
    el.configPreview.textContent = buildConfigCode();
  }

  function copyConfigToClipboard() {
    const code = buildConfigCode();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(
        () => showToast("Скрипт content/config.js скопирован!"),
        () => fallbackCopy(code)
      );
    } else {
      fallbackCopy(code);
    }
  }

  function downloadConfigFile() {
    const code = buildConfigCode();
    const blob = new Blob([code], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "config.js";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Файл config.js скачан на ПК!");
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("Скрипт content/config.js скопирован!");
    } catch (e) {
      showToast("Не удалось скопировать автоматически");
    }
    document.body.removeChild(ta);
  }

  function triggerFilePicker() {
    if (!el.inputFile) return;
    el.inputFile.value = "";
    el.inputFile.click();
  }

  function bindEvents() {
    window.addEventListener("resize", () => {
      resizeCanvases();
      rebuildAtmosphere();
      fitTypography();
    });

    el.stage.addEventListener("mousemove", (e) => {
      const rect = el.stage.getBoundingClientRect();
      state.mouse.x = e.clientX - rect.left;
      state.mouse.y = e.clientY - rect.top;
      state.mouse.active = true;
    });

    el.stage.addEventListener("mouseleave", () => {
      state.mouse.active = false;
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.studioDrawer.classList.contains("is-open")) {
        openDrawer(false);
        return;
      }
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "h" || e.key === "H" || e.key === "р" || e.key === "Р") {
        openDrawer(false);
        document.body.classList.toggle("clean-mode");
      }
    });

    // Вставка картинки из буфера обмена (Ctrl+V)
    window.addEventListener("paste", (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const items = e.clipboardData && e.clipboardData.items ? e.clipboardData.items : [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith("image/")) {
          const blob = items[i].getAsFile();
          if (blob) {
            const pastedFile = new File([blob], "pasted-bg.png", { type: blob.type || "image/png" });
            handleUploadedFile(pastedFile);
            break;
          }
        }
      }
    });

    // Перетаскивание фото в любую область страницы
    window.addEventListener("dragenter", (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
      e.preventDefault();
      state.dragDepth++;
      if (el.globalDropOverlay) {
        el.globalDropOverlay.classList.add("is-visible");
        el.globalDropOverlay.setAttribute("aria-hidden", "false");
      }
    });

    window.addEventListener("dragover", (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
      e.preventDefault();
    });

    window.addEventListener("dragleave", () => {
      state.dragDepth = Math.max(0, state.dragDepth - 1);
      if (state.dragDepth === 0 && el.globalDropOverlay) {
        el.globalDropOverlay.classList.remove("is-visible");
        el.globalDropOverlay.setAttribute("aria-hidden", "true");
      }
    });

    window.addEventListener("drop", (e) => {
      e.preventDefault();
      state.dragDepth = 0;
      if (el.globalDropOverlay) {
        el.globalDropOverlay.classList.remove("is-visible");
        el.globalDropOverlay.setAttribute("aria-hidden", "true");
      }
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleUploadedFile(e.dataTransfer.files[0]);
      }
    });

    if (el.btnQuickUpload) {
      el.btnQuickUpload.addEventListener("click", triggerFilePicker);
    }

    if (el.btnQuickHide) {
      el.btnQuickHide.addEventListener("click", () => {
        openDrawer(false);
        document.body.classList.add("clean-mode");
      });
    }

    el.studioToggle.addEventListener("click", () => {
      openDrawer(!el.studioDrawer.classList.contains("is-open"));
    });

    el.drawerClose.addEventListener("click", () => openDrawer(false));

    el.btnCleanMode.addEventListener("click", () => {
      openDrawer(false);
      document.body.classList.add("clean-mode");
    });

    el.btnCopyConfig.addEventListener("click", copyConfigToClipboard);
    if (el.btnDownloadConfig) {
      el.btnDownloadConfig.addEventListener("click", downloadConfigFile);
    }

    if (el.resultClose) {
      el.resultClose.addEventListener("click", () => showResultBanner(false));
    }

    if (el.resBtnOpen) {
      el.resBtnOpen.addEventListener("click", () => {
        openDrawer(true);
        if (el.scriptOutputBox) {
          window.setTimeout(() => {
            el.scriptOutputBox.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 180);
        }
      });
    }

    if (el.resBtnCopy) {
      el.resBtnCopy.addEventListener("click", copyConfigToClipboard);
    }

    if (el.resBtnDownload) {
      el.resBtnDownload.addEventListener("click", downloadConfigFile);
    }

    el.inputFile.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        handleUploadedFile(e.target.files[0]);
      }
      e.target.value = "";
    });

    el.fileDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      el.fileDropzone.classList.add("is-dragover");
    });

    el.fileDropzone.addEventListener("dragleave", () => {
      el.fileDropzone.classList.remove("is-dragover");
    });

    el.fileDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      e.stopPropagation();
      state.dragDepth = 0;
      el.fileDropzone.classList.remove("is-dragover");
      if (el.globalDropOverlay) {
        el.globalDropOverlay.classList.remove("is-visible");
        el.globalDropOverlay.setAttribute("aria-hidden", "true");
      }
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleUploadedFile(e.dataTransfer.files[0]);
      }
    });

    if (el.inputImagePath) {
      el.inputImagePath.addEventListener("input", (e) => {
        state.config.image = e.target.value.trim() || "content/bg.jpg";
        updateConfigPreview();
      });
    }

    el.inputSide.addEventListener("change", (e) => {
      state.config.textSide = e.target.value;
      if (state.lastImage) {
        analyzeImageAndLayout(state.lastImage);
      } else {
        applyLayoutSide();
        updateConfigPreview();
      }
      fitTypography();
    });

    el.inputEyebrow.addEventListener("input", (e) => { state.config.eyebrow = e.target.value; renderContent(); });
    el.inputTitle.addEventListener("input", (e) => { state.config.title = e.target.value; renderContent(); });
    el.inputChaptersLabel.addEventListener("input", (e) => { state.config.chaptersLabel = e.target.value; renderContent(); });
    el.inputChaptersCount.addEventListener("input", (e) => { state.config.chaptersCount = e.target.value; renderContent(); });
    el.inputSupport.addEventListener("input", (e) => { state.config.supportText = e.target.value; renderContent(); });
    el.inputDescription.addEventListener("input", (e) => { state.config.description = e.target.value; renderContent(); });

    el.inputAura.addEventListener("input", (e) => {
      state.config.auraIntensity = parseFloat(e.target.value);
      el.valAura.textContent = `${Math.round(state.config.auraIntensity * 100)}%`;
      updateConfigPreview();
    });

    el.inputParticles.addEventListener("input", (e) => {
      state.config.particlesIntensity = parseFloat(e.target.value);
      el.valParticles.textContent = `${Math.round(state.config.particlesIntensity * 100)}%`;
      rebuildAtmosphere();
      updateConfigPreview();
    });

    el.inputFog.addEventListener("input", (e) => {
      state.config.fogIntensity = parseFloat(e.target.value);
      el.valFog.textContent = `${Math.round(state.config.fogIntensity * 100)}%`;
      rebuildAtmosphere();
      updateConfigPreview();
    });
  }

  function init() {
    resizeCanvases();
    rebuildAtmosphere();
    renderContent();
    syncInputsFromConfig();
    bindEvents();
    setBackgroundImage(state.config.image);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => fitTypography());
    }
    if (state.rafId) window.cancelAnimationFrame(state.rafId);
    animateLoop();
  }

  window.addEventListener("load", init);
})();
