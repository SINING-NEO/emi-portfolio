const header = document.querySelector("[data-header]");
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector("[data-nav]");
const filtersEl = document.querySelector("[data-filters]");
const drawer = document.querySelector("[data-drawer]");
const drawerType = document.querySelector("[data-drawer-type]");
const drawerTitle = document.querySelector("[data-drawer-title]");
const drawerSub = document.querySelector("[data-drawer-sub]");
const drawerSummary = document.querySelector("[data-drawer-summary]");
const drawerPoints = document.querySelector("[data-drawer-points]");
const drawerStat = document.querySelector("[data-drawer-stat]");
const drawerStatValue = document.querySelector("[data-drawer-stat-value]");
const drawerStatLabel = document.querySelector("[data-drawer-stat-label]");
const drawerTools = document.querySelector("[data-drawer-tools]");
const drawerRepo = document.querySelector("[data-drawer-repo]");
const drawerDemo = document.querySelector("[data-drawer-demo]");

const root = document.querySelector("[data-carousel]");
const scene = root.querySelector("[data-carousel-scene]");
const ring = root.querySelector("[data-carousel-ring]");
const prevBtn = root.querySelector("[data-carousel-prev]");
const nextBtn = root.querySelector("[data-carousel-next]");
const curEl = root.querySelector("[data-carousel-current]");
const totalEl = root.querySelector("[data-carousel-total]");
const emptyEl = root.querySelector("[data-carousel-empty]");

let activeFilter = "all";

const AUTO_MS = 4200;
const FACE_K = 0.45;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const hero = document.querySelector("[data-hero]");
const heroImg = document.querySelector("[data-hero-img]");
const heroCanvas = document.querySelector("[data-hero-canvas]");
const heroCtx = heroCanvas?.getContext("2d");

// Clear mask in source-photo pixels (1280×960) — face + hand only.
const COVER_DESKTOP = { zoom: 0.82, ax: 0.48, ay: 0.28 };
const COVER_MOBILE = { zoom: 0.86, ax: 0.5, ay: 0.22 };
const CLEAR_SRC = [
  { x: 655, y: 390, rx: 210, ry: 260 }, // face / glasses
  { x: 735, y: 490, rx: 170, ry: 190 }, // hand under chin
];
// Figure in source pixels. Butterflies paint first, then this shape is stamped back on top.
const SUBJECT_SRC = [
  { x: 660, y: 270, rx: 340, ry: 250 }, // head and hair
  { x: 640, y: 560, rx: 390, ry: 250 }, // torso
  { x: 860, y: 470, rx: 200, ry: 190 }, // arm and hand
];
const MOSAIC_LAYERS = [{ cell: 11, scale: 1 }];
const mobileMq = window.matchMedia("(max-width: 760px)");

function isMobile() {
  return mobileMq.matches;
}

function getCover() {
  return isMobile() ? COVER_MOBILE : COVER_DESKTOP;
}
const PALETTE = [
  [14, 12, 14],
  [32, 24, 26],
  [52, 36, 34],
  [74, 48, 40],
  [98, 62, 50],
  [122, 78, 62],
  [146, 96, 76],
  [168, 116, 94],
  [188, 136, 112],
  [206, 158, 132],
  [220, 180, 154],
  [232, 200, 176],
  [240, 216, 196],
  [246, 232, 218],
  [252, 244, 236],
  [168, 112, 98],
  [132, 88, 78],
  [242, 184, 214],
  [230, 160, 196],
  [201, 176, 239],
  [184, 156, 220],
  [120, 108, 98],
  [72, 64, 60],
  [210, 190, 170],
];

const heroPix = {
  cx: 0.52,
  cy: 0.4,
  tcx: 0.52,
  tcy: 0.4,
  reveal: 0,
  treveal: 0,
  active: false,
};

const BUTTERFLY_COUNT_DESKTOP = 14;
const BUTTERFLY_COUNT_MOBILE = 12;
const BUTTERFLY_COLORS = [
  [255, 214, 236],
  [255, 186, 220],
  [230, 206, 255],
  [210, 188, 255],
  [255, 240, 230],
  [255, 200, 170],
];

const butterflies = [];
const heroAnim = { raf: 0, last: 0, mosaicDirty: true };

const pixelScratch = document.createElement("canvas");
const pixelScratchCtx = pixelScratch.getContext("2d");
const mosaicScratch = document.createElement("canvas");
const mosaicScratchCtx = mosaicScratch.getContext("2d");
const mosaicCache = document.createElement("canvas");
const mosaicCacheCtx = mosaicCache.getContext("2d");
const frameScratch = document.createElement("canvas");
const frameScratchCtx = frameScratch.getContext("2d");
const layerScratch = document.createElement("canvas");
const layerScratchCtx = layerScratch.getContext("2d");

function getCoverLayout(w, h, img) {
  const cover = getCover();
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * cover.zoom;
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = (w - dw) * cover.ax;
  const dy = (h - dh) * cover.ay;
  return { scale, dw, dh, dx, dy };
}

function drawCoverImage(ctx, img, w, h) {
  const { dw, dh, dx, dy } = getCoverLayout(w, h, img);
  ctx.drawImage(img, dx, dy, dw, dh);
}

function syncHeroPixToFace(w, h) {
  if (!heroImg?.naturalWidth) return;
  const { scale, dx, dy } = getCoverLayout(w, h, heroImg);
  const face = CLEAR_SRC[0];
  heroPix.cx = heroPix.tcx = (dx + face.x * scale) / w;
  heroPix.cy = heroPix.tcy = (dy + face.y * scale) / h;
}

function quantizeToPalette(ctx, w, h) {
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    let best = 0;
    let bestDist = Infinity;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    for (let p = 0; p < PALETTE.length; p += 1) {
      const pr = PALETTE[p][0];
      const pg = PALETTE[p][1];
      const pb = PALETTE[p][2];
      const dist = (r - pr) * (r - pr) + (g - pg) * (g - pg) + (b - pb) * (b - pb);
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    data[i] = PALETTE[best][0];
    data[i + 1] = PALETTE[best][1];
    data[i + 2] = PALETTE[best][2];
    data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

function punchClearOval(ctx, x, y, rx, ry, tight = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(1, rx), Math.max(1, ry));
  const hole = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
  if (tight) {
    // Sharp through the figure, short feather only at the rim.
    hole.addColorStop(0, "rgba(0,0,0,1)");
    hole.addColorStop(0.78, "rgba(0,0,0,1)");
    hole.addColorStop(0.9, "rgba(0,0,0,0.45)");
    hole.addColorStop(1, "rgba(0,0,0,0)");
  } else {
    hole.addColorStop(0, "rgba(0,0,0,1)");
    hole.addColorStop(0.22, "rgba(0,0,0,1)");
    hole.addColorStop(0.4, "rgba(0,0,0,0.88)");
    hole.addColorStop(0.58, "rgba(0,0,0,0.58)");
    hole.addColorStop(0.76, "rgba(0,0,0,0.28)");
    hole.addColorStop(0.9, "rgba(0,0,0,0.08)");
    hole.addColorStop(1, "rgba(0,0,0,0)");
  }
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = hole;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalCompositeOperation = "source-over";
}

function punchSubjectClear(ctx, w, h) {
  if (!heroImg?.naturalWidth) return;
  const { scale, dx, dy } = getCoverLayout(w, h, heroImg);
  SUBJECT_SRC.forEach((zone) => {
    punchClearOval(
      ctx,
      dx + zone.x * scale,
      dy + zone.y * scale,
      zone.rx * scale * 1.04,
      zone.ry * scale * 1.04,
      true
    );
  });
}

function fillMosaicLayer(ctx, cell, w, h) {
  const pw = Math.max(1, Math.round(w / cell));
  const ph = Math.max(1, Math.round(h / cell));
  if (pixelScratch.width !== pw || pixelScratch.height !== ph) {
    pixelScratch.width = pw;
    pixelScratch.height = ph;
  }
  pixelScratchCtx.clearRect(0, 0, pw, ph);
  pixelScratchCtx.imageSmoothingEnabled = true;
  drawCoverImage(pixelScratchCtx, heroImg, pw, ph);
  quantizeToPalette(pixelScratchCtx, pw, ph);
  fadeSidesToBlack(pixelScratchCtx, pw, ph);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pixelScratch, 0, 0, pw, ph, 0, 0, w, h);
}

/** Pixel-step fade: left/right columns ramp to black. */
function fadeSidesToBlack(ctx, w, h, fadeRatio = isMobile() ? 0.14 : 0.24) {
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const fadeW = Math.max(2, Math.floor(w * fadeRatio));
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let t = 0;
      if (x < fadeW) t = 1 - x / fadeW;
      else if (x >= w - fadeW) t = 1 - (w - 1 - x) / fadeW;
      if (t <= 0) continue;
      t = t * t * (3 - 2 * t);
      const i = (y * w + x) * 4;
      const keep = 1 - t;
      data[i] = Math.round(data[i] * keep);
      data[i + 1] = Math.round(data[i + 1] * keep);
      data[i + 2] = Math.round(data[i + 2] * keep);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Darken only the mosaic. Cleared figure pixels stay sharp. */
function paintPixelSideWash(ctx, w, h, cell) {
  const pw = Math.max(1, Math.round(w / cell));
  const fadeRatio = isMobile() ? 0.14 : 0.24;
  const fadeCols = Math.max(2, Math.round(pw * fadeRatio));
  const colW = w / pw;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalCompositeOperation = "source-atop";
  for (let x = 0; x < pw; x += 1) {
    let t = 0;
    if (x < fadeCols) t = 1 - x / fadeCols;
    else if (x >= pw - fadeCols) t = 1 - (pw - 1 - x) / fadeCols;
    if (t <= 0) continue;
    t = t * t * (3 - 2 * t);
    ctx.fillStyle = `rgba(11, 11, 11, ${t})`;
    ctx.fillRect(Math.floor(x * colW), 0, Math.ceil(colW) + 1, h);
  }
  ctx.restore();
}

function randomMosaicPoint(w, h) {
  for (let tries = 0; tries < 40; tries += 1) {
    let x;
    let y;
    if (isMobile()) {
      const band = tries % 4;
      if (band === 0) {
        x = w * (0.03 + Math.random() * 0.22);
        y = h * (0.08 + Math.random() * 0.84);
      } else if (band === 1) {
        x = w * (0.75 + Math.random() * 0.22);
        y = h * (0.08 + Math.random() * 0.84);
      } else if (band === 2) {
        x = w * (0.12 + Math.random() * 0.76);
        y = h * (0.04 + Math.random() * 0.22);
      } else {
        x = w * (0.12 + Math.random() * 0.76);
        y = h * (0.7 + Math.random() * 0.26);
      }
    } else {
      x = w * (0.06 + Math.random() * 0.88);
      y = h * (0.08 + Math.random() * 0.8);
    }
    if (!pointInSubject(x, y, w, h)) return { x, y };
  }
  return { x: w * 0.12, y: h * 0.18 };
}

function seedButterflies(w, h) {
  butterflies.length = 0;
  const count = isMobile() ? BUTTERFLY_COUNT_MOBILE : BUTTERFLY_COUNT_DESKTOP;
  for (let i = 0; i < count; i += 1) {
    const { x, y } = randomMosaicPoint(w, h);
    const tint = BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length];
    butterflies.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.22,
      phase: Math.random() * Math.PI * 2,
      flap: Math.random() * Math.PI * 2,
      flapSpeed: 0.08 + Math.random() * 0.1,
      scale: isMobile() ? 0.78 + Math.random() * 0.28 : 0.7 + Math.random() * 0.35,
      color: tint,
      body: [48, 36, 40],
      angle: Math.random() * Math.PI * 2,
    });
  }
}

function updateButterflies(w, h, dt) {
  const damp = dt * 0.028;
  for (const b of butterflies) {
    b.phase += dt * 0.00055;
    b.flap += b.flapSpeed * (dt / 16);
    b.vx += Math.sin(b.phase * 1.1 + b.y * 0.01) * 0.012;
    b.vy += Math.cos(b.phase * 0.8 + b.x * 0.008) * 0.01;
    const sp = Math.hypot(b.vx, b.vy);
    const maxSp = 0.45;
    if (sp > maxSp) {
      b.vx = (b.vx / sp) * maxSp;
      b.vy = (b.vy / sp) * maxSp;
    }
    b.x += b.vx * damp * 10;
    b.y += b.vy * damp * 10;
    if (sp > 0.04) {
      const target = Math.atan2(b.vy, b.vx);
      const turn = Math.atan2(Math.sin(target - b.angle), Math.cos(target - b.angle));
      b.angle += turn * 0.06;
    }

    if (pointInSubject(b.x, b.y, w, h)) {
      b.vx += (b.x < w * 0.5 ? -1 : 1) * 0.1;
      b.vy += (b.y < h * 0.4 ? -1 : 1) * 0.07;
    }

    const m = 28;
    if (b.x < -m) b.x = w + m;
    if (b.x > w + m) b.x = -m;
    if (b.y < -m) b.y = h + m;
    if (b.y > h + m) b.y = -m;
  }
}

function pointInSubject(px, py, w, h) {
  if (!heroImg?.naturalWidth) return false;
  const { scale, dx, dy } = getCoverLayout(w, h, heroImg);
  return SUBJECT_SRC.some((zone) => {
    const cx = dx + zone.x * scale;
    const cy = dy + zone.y * scale;
    const nx = (px - cx) / Math.max(1, zone.rx * scale);
    const ny = (py - cy) / Math.max(1, zone.ry * scale);
    return nx * nx + ny * ny < 1;
  });
}

function stampSubjectInFront(ctx, source, w, h) {
  if (!heroImg?.naturalWidth || !source) return;
  const { scale, dx, dy } = getCoverLayout(w, h, heroImg);
  ctx.save();
  ctx.beginPath();
  SUBJECT_SRC.forEach((zone) => {
    ctx.ellipse(
      dx + zone.x * scale,
      dy + zone.y * scale,
      Math.max(1, zone.rx * scale),
      Math.max(1, zone.ry * scale),
      0,
      0,
      Math.PI * 2
    );
  });
  ctx.clip();
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

function drawPixelButterfly(ctx, b) {
  const wingOpen = 0.22 + 0.78 * (Math.sin(b.flap) * 0.5 + 0.5);
  const size = (isMobile() ? 11 : 14) * b.scale;
  const [wr, wg, wb] = b.color;
  const [br, bg, bb] = b.body;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.imageSmoothingEnabled = true;

  const wing = (side) => {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-0.35 - 0.7 * wingOpen);
    ctx.scale(0.85 + 0.2 * wingOpen, 0.28 + 0.72 * wingOpen);
    const glow = ctx.createRadialGradient(size * 0.35, 0, size * 0.04, size * 0.45, 0, size * 0.95);
    glow.addColorStop(0, `rgba(${wr},${wg},${wb},0.88)`);
    glow.addColorStop(0.45, `rgba(${wr},${wg},${wb},0.55)`);
    glow.addColorStop(1, `rgba(${wr},${wg},${wb},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, 0, size * 0.78, size * 0.48, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  wing(1);
  wing(-1);

  ctx.fillStyle = `rgba(${br},${bg},${bb},0.82)`;
  ctx.beginPath();
  ctx.ellipse(size * 0.05, 0, size * 0.11, size * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function rebuildMosaicCache(w, h) {
  if (mosaicCache.width !== w || mosaicCache.height !== h) {
    mosaicCache.width = w;
    mosaicCache.height = h;
  }
  if (layerScratch.width !== w || layerScratch.height !== h) {
    layerScratch.width = w;
    layerScratch.height = h;
  }
  mosaicCacheCtx.clearRect(0, 0, w, h);
  MOSAIC_LAYERS.forEach((layer) => {
    layerScratchCtx.clearRect(0, 0, w, h);
    fillMosaicLayer(layerScratchCtx, layer.cell, w, h);
    mosaicCacheCtx.drawImage(layerScratch, 0, 0);
  });
  punchSubjectClear(mosaicCacheCtx, w, h);
  heroAnim.mosaicDirty = false;
}

function sizeHeroCanvas() {
  if (!heroCanvas || !heroCtx || !hero) return;
  const rect = hero.getBoundingClientRect();
  const dprCap = isMobile() ? 1.5 : 2;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  const resized = heroCanvas.width !== w || heroCanvas.height !== h;
  if (resized) {
    heroCanvas.width = w;
    heroCanvas.height = h;
    heroAnim.mosaicDirty = true;
    seedButterflies(w, h);
  }
  if (!heroPix.active) syncHeroPixToFace(w, h);
  ensureHeroAnim();
}

function paintHeroPixels() {
  if (!heroCtx || !heroCanvas || !heroImg?.naturalWidth) return;

  const w = heroCanvas.width;
  const h = heroCanvas.height;
  const amount = reduceMotion.matches ? 0 : heroPix.reveal;
  const cell = MOSAIC_LAYERS[0].cell;

  if (heroAnim.mosaicDirty || mosaicCache.width !== w || mosaicCache.height !== h) {
    rebuildMosaicCache(w, h);
  }

  heroCtx.clearRect(0, 0, w, h);
  heroCtx.fillStyle = "#0b0b0b";
  heroCtx.fillRect(0, 0, w, h);

  // Real photo underneath.
  heroCtx.imageSmoothingEnabled = true;
  drawCoverImage(heroCtx, heroImg, w, h);

  if (mosaicScratch.width !== w || mosaicScratch.height !== h) {
    mosaicScratch.width = w;
    mosaicScratch.height = h;
  }

  mosaicScratchCtx.clearRect(0, 0, w, h);
  mosaicScratchCtx.drawImage(mosaicCache, 0, 0);

  // Cursor and side fade stay on the mosaic, outside her figure.
  if (amount > 0.01) {
    const radius = Math.hypot(w, h) * (0.18 + 0.28 * amount);
    punchClearOval(mosaicScratchCtx, heroPix.cx * w, heroPix.cy * h, radius, radius);
  }
  paintPixelSideWash(mosaicScratchCtx, w, h, cell);

  heroCtx.drawImage(mosaicScratch, 0, 0);

  if (frameScratch.width !== w || frameScratch.height !== h) {
    frameScratch.width = w;
    frameScratch.height = h;
  }
  frameScratchCtx.clearRect(0, 0, w, h);
  frameScratchCtx.drawImage(heroCanvas, 0, 0);

  butterflies.forEach((b) => drawPixelButterfly(heroCtx, b));

  // Put her figure back over the butterflies so they read as behind her.
  stampSubjectInFront(heroCtx, frameScratch, w, h);
}

function stepHeroAnim(ts) {
  heroAnim.raf = requestAnimationFrame(stepHeroAnim);
  if (!heroCanvas) return;

  const dt = Math.min(48, ts - (heroAnim.last || ts));
  heroAnim.last = ts;
  const w = heroCanvas.width;
  const h = heroCanvas.height;

  if (!reduceMotion.matches) updateButterflies(w, h, dt);

  heroPix.cx += (heroPix.tcx - heroPix.cx) * 0.16;
  heroPix.cy += (heroPix.tcy - heroPix.cy) * 0.16;
  heroPix.reveal += (heroPix.treveal - heroPix.reveal) * 0.14;

  paintHeroPixels();
}

function ensureHeroAnim() {
  if (!heroCanvas || heroAnim.raf) return;
  heroAnim.last = performance.now();
  heroAnim.raf = requestAnimationFrame(stepHeroAnim);
}

function moveHeroPixels(clientX, clientY) {
  if (!hero) return;
  const rect = hero.getBoundingClientRect();
  heroPix.tcx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  heroPix.tcy = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  heroPix.treveal = reduceMotion.matches ? 0 : 1;
  ensureHeroAnim();
}

function resetHeroPixels() {
  heroPix.active = false;
  heroPix.treveal = 0;
  if (heroCanvas?.width) syncHeroPixToFace(heroCanvas.width, heroCanvas.height);
  else {
    heroPix.tcx = 0.52;
    heroPix.tcy = 0.4;
  }
  ensureHeroAnim();
}

if (hero && heroCanvas && heroImg) {
  const boot = () => {
    sizeHeroCanvas();
    if (heroCanvas.width && !butterflies.length) {
      seedButterflies(heroCanvas.width, heroCanvas.height);
    }
    ensureHeroAnim();
  };

  if (heroImg.complete && heroImg.naturalWidth) boot();
  else heroImg.addEventListener("load", boot, { once: true });

  window.addEventListener("resize", () => sizeHeroCanvas());

  const onHeroPointer = (event) => {
    if (!hero) return;
    const rect = hero.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) {
      if (heroPix.active || heroPix.treveal > 0) resetHeroPixels();
      return;
    }
    heroPix.active = true;
    moveHeroPixels(event.clientX, event.clientY);
  };

  // Track on window so overlays/copy don't swallow the punch interaction.
  window.addEventListener("pointermove", onHeroPointer, { passive: true });
  hero.addEventListener(
    "pointerdown",
    (event) => {
      heroPix.active = true;
      moveHeroPixels(event.clientX, event.clientY);
    },
    { passive: true }
  );
  hero.addEventListener("pointerleave", resetHeroPixels);
  hero.addEventListener("pointercancel", resetHeroPixels);

  const onViewportChange = () => {
    heroAnim.mosaicDirty = true;
    sizeHeroCanvas();
    if (heroCanvas?.width) seedButterflies(heroCanvas.width, heroCanvas.height);
  };
  if (mobileMq.addEventListener) mobileMq.addEventListener("change", onViewportChange);
  else mobileMq.addListener(onViewportChange);
}

const carousel = {
  items: [],
  cards: [],
  n: 0,
  step: 360,
  R: 360,
  angle: 0,
  target: 0,
  front: -1,
  dragging: false,
  hover: false,
  raf: 0,
  last: 0,
  timer: 0,
  dragEnd: 0,
};

const mod = (a, n) => ((a % n) + n) % n;
const wrap = (d) => mod(d + 180, 360) - 180;

function onScroll() {
  header.classList.toggle("is-scrolled", window.scrollY > 8);
}

onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.textContent = open ? "Close" : "Menu";
});

nav.addEventListener("click", (event) => {
  if (!event.target.closest("a")) return;
  nav.classList.remove("is-open");
  toggle.setAttribute("aria-expanded", "false");
  toggle.textContent = "Menu";
});

const navLinks = [...nav.querySelectorAll("a")];
const sections = navLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

if ("IntersectionObserver" in window) {
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach((link) => {
          const current = link.getAttribute("href") === `#${id}`;
          if (current) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
      });
    },
    { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 }
  );
  sections.forEach((section) => spy.observe(section));
}

function renderFilters() {
  filtersEl.innerHTML = "";
  CATEGORIES.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `filter-btn${category.id === activeFilter ? " is-active" : ""}`;
    button.textContent = category.label;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(category.id === activeFilter));
    button.addEventListener("click", () => {
      activeFilter = category.id;
      renderFilters();
      rebuildCarousel(visibleProjects());
    });
    filtersEl.appendChild(button);
  });
}

function visibleProjects() {
  if (activeFilter === "all") return PROJECTS;
  return PROJECTS.filter((project) => project.category === activeFilter);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function buildCard(project, index) {
  const card = el("button", "carousel-card");
  card.type = "button";
  card.dataset.index = String(index);
  card.style.setProperty("--i", String(index));

  const face = el("span", "carousel-face");
  const top = el("span", "carousel-top");
  const meta = el("span", "carousel-meta", `${project.type} · ${project.subtitle}`);
  top.appendChild(meta);

  if (project.stat) {
    const stat = el("span", "carousel-stat");
    const value = el("strong", "", project.stat.value);
    const label = el("span", "", project.stat.label);
    stat.append(value, label);
    top.appendChild(stat);
  }

  const title = el("strong", "carousel-title", project.title);
  const summary = el("span", "carousel-summary", project.summary);
  const tools = el("span", "carousel-tools");
  project.tools.slice(0, 3).forEach((tool) => {
    tools.appendChild(el("span", "", tool));
  });

  face.append(top, title, summary, tools);
  card.appendChild(face);
  return card;
}

function layoutCarousel() {
  const { n } = carousel;
  if (!n) return;

  const width = carousel.cards[0].offsetWidth || 240;
  const small = isMobile();
  // Mobile: keep the ring compact enough that side cards stay in view.
  const edgeGap = small ? 36 : 36;
  const ideal = n > 2 ? (width / 2 + edgeGap) / Math.tan(Math.PI / n) : width;
  const minR = width * (small ? 0.98 : 1.15);
  const maxR = small ? 400 : 920;
  carousel.R = Math.min(maxR, Math.max(minR, ideal));
  carousel.step = 360 / n;
  ring.style.setProperty("--radius", `${carousel.R}px`);
  ring.style.setProperty("--step", `${carousel.step}deg`);
  carousel.target = Math.round(carousel.target / carousel.step) * carousel.step;
  carousel.angle = carousel.target;
  renderCarousel();
}

function renderCarousel() {
  const { angle, step, R, cards } = carousel;
  const small = isMobile();
  // Negative X tilt = camera looking down from above.
  const tiltX = small ? -8 : -14;
  ring.style.transform = `rotateX(${tiltX}deg) translateZ(${-R}px) rotateY(${-angle}deg)`;

  let front = 0;
  let best = Infinity;
  // Mobile: keep a few neighbors readable so the cylinder reads as 3D.
  const fadeDeg = small ? 78 : 100;
  const faceK = small ? 0.32 : FACE_K;

  cards.forEach((card, index) => {
    const delta = wrap(index * step - angle);
    const abs = Math.abs(delta);
    if (abs < best) {
      best = abs;
      front = index;
    }

    const falloff = Math.max(0, 1 - abs / fadeDeg);
    const opacity = Math.pow(falloff, small ? 1.35 : 1.2);
    const scale = small ? 0.88 + 0.12 * opacity : 0.94 + 0.06 * falloff;

    card.style.zIndex = String(Math.round(200 - abs));
    card.style.setProperty("--face", `${(-delta * faceK).toFixed(2)}deg`);
    card.style.setProperty("--o", opacity.toFixed(3));
    card.style.setProperty("--s", scale.toFixed(3));
    if (small && abs > step * 1.1) card.setAttribute("data-dim", "true");
    else card.removeAttribute("data-dim");
    if (opacity < 0.05) card.setAttribute("aria-hidden", "true");
    else card.removeAttribute("aria-hidden");
  });

  setFront(front);
}

function setFront(index) {
  if (index === carousel.front) return;
  carousel.front = index;
  const hadFocus = carousel.cards.includes(document.activeElement);

  carousel.cards.forEach((card, i) => {
    const front = i === index;
    const title = carousel.items[i].title;
    card.dataset.front = String(front);
    card.tabIndex = front ? 0 : -1;
    if (front) card.setAttribute("aria-current", "true");
    else card.removeAttribute("aria-current");
    card.setAttribute(
      "aria-label",
      `${title}, ${i + 1} of ${carousel.n}. ${front ? "Open details" : "Bring to front"}`
    );
  });

  curEl.textContent = String(index + 1);
  if (hadFocus) carousel.cards[index].focus({ preventScroll: true });
}

function tick(time) {
  const dt = Math.min(64, time - carousel.last);
  carousel.last = time;

  if (carousel.dragging) {
    carousel.angle = carousel.target;
  } else {
    carousel.angle += (carousel.target - carousel.angle) * (1 - Math.exp(-dt / 120));
  }

  if (!carousel.dragging && Math.abs(carousel.target - carousel.angle) < 0.02) {
    carousel.angle = carousel.target;
    renderCarousel();
    carousel.raf = 0;
    return;
  }

  renderCarousel();
  carousel.raf = requestAnimationFrame(tick);
}

function kick() {
  if (carousel.raf) return;
  carousel.last = performance.now();
  carousel.raf = requestAnimationFrame(tick);
}

function paused() {
  return (
    carousel.dragging ||
    carousel.hover ||
    document.hidden ||
    (root.contains(document.activeElement) && root.matches(":focus-within"))
  );
}

function schedule() {
  clearTimeout(carousel.timer);
  if (reduceMotion.matches || carousel.n < 2) return;
  carousel.timer = setTimeout(() => {
    if (paused()) schedule();
    else rotateBy(1);
  }, AUTO_MS);
}

function rotateBy(delta) {
  if (carousel.n < 2) return;
  carousel.target = (Math.round(carousel.target / carousel.step) + delta) * carousel.step;
  kick();
  schedule();
}

function goTo(index) {
  const { n } = carousel;
  if (!n) return;
  let diff = mod(index, n) - mod(Math.round(carousel.target / carousel.step), n);
  if (diff > n / 2) diff -= n;
  if (diff < -n / 2) diff += n;
  rotateBy(diff);
}

function rebuildCarousel(projects = []) {
  const keepId = carousel.items[carousel.front]?.id;
  carousel.items = projects;
  carousel.n = projects.length;
  carousel.cards = projects.map(buildCard);
  ring.replaceChildren(...carousel.cards);

  const keep = projects.findIndex((project) => project.id === keepId);
  carousel.step = carousel.n ? 360 / carousel.n : 360;
  carousel.target = carousel.angle = Math.max(keep, 0) * carousel.step;
  carousel.front = -1;

  totalEl.textContent = String(carousel.n);
  emptyEl.hidden = carousel.n > 0;
  scene.hidden = !carousel.n;
  prevBtn.disabled = nextBtn.disabled = carousel.n < 2;

  layoutCarousel();
  schedule();
}

prevBtn.addEventListener("click", () => rotateBy(-1));
nextBtn.addEventListener("click", () => rotateBy(1));

root.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    rotateBy(-1);
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    rotateBy(1);
  }
});

let drag = null;

scene.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  drag = {
    id: event.pointerId,
    x: event.clientX,
    a: carousel.target,
    lx: event.clientX,
    lt: event.timeStamp,
    v: 0,
    moved: false,
  };
});

scene.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse") carousel.hover = true;
  if (!drag || event.pointerId !== drag.id) return;

  const dx = event.clientX - drag.x;
  if (!drag.moved) {
    if (Math.abs(dx) < 6) return;
    drag.moved = true;
    carousel.dragging = true;
    scene.setPointerCapture(event.pointerId);
    scene.classList.add("is-dragging");
  }

  const k = 180 / (Math.PI * Math.max(carousel.R, 1));
  carousel.target = drag.a - dx * k;
  const dt = event.timeStamp - drag.lt;
  if (dt > 0) {
    drag.v = 0.8 * drag.v + 0.2 * (-(event.clientX - drag.lx) * k / dt);
  }
  drag.lx = event.clientX;
  drag.lt = event.timeStamp;
  kick();
});

function endDrag(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const current = drag;
  drag = null;
  if (!current.moved) return;

  carousel.dragging = false;
  carousel.dragEnd = performance.now();
  scene.classList.remove("is-dragging");
  carousel.target = Math.round((carousel.target + current.v * 180) / carousel.step) * carousel.step;
  kick();
  schedule();
}

scene.addEventListener("pointerup", endDrag);
scene.addEventListener("pointercancel", endDrag);
scene.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") {
    carousel.hover = false;
    schedule();
  }
});

ring.addEventListener("click", (event) => {
  const card = event.target.closest(".carousel-card");
  if (!card || performance.now() - carousel.dragEnd < 160) return;
  const index = Number(card.dataset.index);
  if (index === carousel.front) openDrawer(carousel.items[index]);
  else goTo(index);
});

if ("ResizeObserver" in window) {
  new ResizeObserver(() => layoutCarousel()).observe(root);
} else {
  window.addEventListener("resize", layoutCarousel);
}

document.addEventListener("visibilitychange", schedule);
reduceMotion.addEventListener("change", schedule);

function openDrawer(project) {
  drawerType.textContent = project.type;
  drawerTitle.textContent = project.title;
  drawerSub.textContent = project.subtitle;
  drawerSummary.textContent = project.summary;

  drawerPoints.innerHTML = "";
  project.points.forEach((point) => {
    const item = document.createElement("li");
    item.textContent = point;
    drawerPoints.appendChild(item);
  });

  if (project.stat) {
    drawerStat.hidden = false;
    drawerStatValue.textContent = project.stat.value;
    drawerStatLabel.textContent = project.stat.label;
  } else {
    drawerStat.hidden = true;
  }

  drawerTools.innerHTML = "";
  project.tools.forEach((tool) => {
    const chip = document.createElement("span");
    chip.textContent = tool;
    drawerTools.appendChild(chip);
  });

  if (project.repo) {
    drawerRepo.hidden = false;
    drawerRepo.href = project.repo;
  } else {
    drawerRepo.hidden = true;
  }

  if (project.demo) {
    drawerDemo.hidden = false;
    drawerDemo.href = project.demo;
  } else {
    drawerDemo.hidden = true;
  }

  drawer.hidden = false;
  document.body.classList.add("drawer-open");
  drawer.querySelector(".drawer-close").focus();
}

function closeDrawer() {
  drawer.hidden = true;
  document.body.classList.remove("drawer-open");
}

drawer.addEventListener("click", (event) => {
  if (event.target.closest("[data-close]")) closeDrawer();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !drawer.hidden) closeDrawer();
});

renderFilters();
rebuildCarousel(visibleProjects());
