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

const portrait = document.querySelector("[data-portrait]");
const portraitShine = document.querySelector("[data-portrait-shine]");
const portraitStage = document.querySelector("[data-portrait-stage]");
const portraitImg = document.querySelector("[data-portrait-img]");
const portraitCanvas = document.querySelector("[data-portrait-canvas]");
const portraitCtx = portraitCanvas?.getContext("2d");

const PIXEL_BASE = 18;
const PIXEL_MIN = 1;
const REVEAL_MAX = 0.34;

const portraitState = {
  rx: 0,
  ry: 0,
  tx: 0,
  ty: 0,
  mx: 50,
  my: 30,
  smx: 50,
  smy: 30,
  px: 0,
  py: 0,
  tpx: 0,
  tpy: 0,
  cx: 0.5,
  cy: 0.38,
  tcx: 0.5,
  tcy: 0.38,
  reveal: 0,
  treveal: 0,
  active: false,
  ready: false,
  raf: 0,
  paint: 0,
};

const pixelScratch = document.createElement("canvas");
const pixelScratchCtx = pixelScratch.getContext("2d");
const revealScratch = document.createElement("canvas");
const revealScratchCtx = revealScratch.getContext("2d");

function setPortraitVars() {
  if (!portrait) return;
  portrait.style.setProperty("--rx", `${portraitState.rx.toFixed(2)}deg`);
  portrait.style.setProperty("--ry", `${portraitState.ry.toFixed(2)}deg`);
  if (portraitShine) {
    portraitShine.style.setProperty("--mx", `${portraitState.smx.toFixed(1)}%`);
    portraitShine.style.setProperty("--my", `${portraitState.smy.toFixed(1)}%`);
  }
  if (portraitCanvas) {
    portraitCanvas.style.setProperty("--px", `${portraitState.px.toFixed(2)}%`);
    portraitCanvas.style.setProperty("--py", `${portraitState.py.toFixed(2)}%`);
  }
}

function sizePortraitCanvas() {
  if (!portraitCanvas || !portraitCtx || !portraitStage) return;
  const rect = portraitStage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (portraitCanvas.width !== w || portraitCanvas.height !== h) {
    portraitCanvas.width = w;
    portraitCanvas.height = h;
  }
  paintPortraitPixels();
}

function drawCoverImage(ctx, img, w, h) {
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = w / h;
  let dw;
  let dh;
  let dx;
  let dy;
  if (ir > cr) {
    dh = h;
    dw = h * ir;
    dx = (w - dw) / 2;
    dy = 0;
  } else {
    dw = w;
    dh = w / ir;
    dx = 0;
    dy = h * -0.08;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function paintPortraitPixels() {
  if (!portraitCtx || !portraitCanvas || !portraitImg?.naturalWidth) return;

  const w = portraitCanvas.width;
  const h = portraitCanvas.height;
  const amount = reduceMotion.matches ? 0 : portraitState.reveal;
  const cell = Math.max(
    PIXEL_MIN,
    Math.round(PIXEL_BASE - (PIXEL_BASE - 6) * Math.min(1, amount * 0.4))
  );

  portraitCtx.clearRect(0, 0, w, h);

  // Pixelated base layer.
  const pw = Math.max(1, Math.round(w / cell));
  const ph = Math.max(1, Math.round(h / cell));
  if (pixelScratch.width !== pw || pixelScratch.height !== ph) {
    pixelScratch.width = pw;
    pixelScratch.height = ph;
  }
  pixelScratchCtx.clearRect(0, 0, pw, ph);
  pixelScratchCtx.imageSmoothingEnabled = true;
  drawCoverImage(pixelScratchCtx, portraitImg, pw, ph);

  portraitCtx.imageSmoothingEnabled = false;
  portraitCtx.drawImage(pixelScratch, 0, 0, pw, ph, 0, 0, w, h);

  // Soft clear circle that follows the cursor.
  if (amount > 0.01) {
    const radius = Math.hypot(w, h) * (0.16 + 0.2 * amount);
    const gx = portraitState.cx * w;
    const gy = portraitState.cy * h;

    if (revealScratch.width !== w || revealScratch.height !== h) {
      revealScratch.width = w;
      revealScratch.height = h;
    }
    revealScratchCtx.clearRect(0, 0, w, h);
    revealScratchCtx.imageSmoothingEnabled = true;
    drawCoverImage(revealScratchCtx, portraitImg, w, h);

    const mask = revealScratchCtx.createRadialGradient(gx, gy, radius * 0.2, gx, gy, radius);
    mask.addColorStop(0, "rgba(0,0,0,1)");
    mask.addColorStop(0.55, "rgba(0,0,0,0.85)");
    mask.addColorStop(1, "rgba(0,0,0,0)");
    revealScratchCtx.globalCompositeOperation = "destination-in";
    revealScratchCtx.fillStyle = mask;
    revealScratchCtx.fillRect(0, 0, w, h);
    revealScratchCtx.globalCompositeOperation = "source-over";

    portraitCtx.imageSmoothingEnabled = true;
    portraitCtx.drawImage(revealScratch, 0, 0);
  }

  portraitState.ready = true;
}

function tickPortrait() {
  portraitState.rx += (portraitState.tx - portraitState.rx) * 0.14;
  portraitState.ry += (portraitState.ty - portraitState.ry) * 0.14;
  portraitState.smx += (portraitState.mx - portraitState.smx) * 0.12;
  portraitState.smy += (portraitState.my - portraitState.smy) * 0.12;
  portraitState.px += (portraitState.tpx - portraitState.px) * 0.1;
  portraitState.py += (portraitState.tpy - portraitState.py) * 0.1;
  portraitState.cx += (portraitState.tcx - portraitState.cx) * 0.18;
  portraitState.cy += (portraitState.tcy - portraitState.cy) * 0.18;
  portraitState.reveal += (portraitState.treveal - portraitState.reveal) * 0.16;
  setPortraitVars();
  paintPortraitPixels();

  const settling =
    Math.abs(portraitState.tx - portraitState.rx) < 0.05 &&
    Math.abs(portraitState.ty - portraitState.ry) < 0.05 &&
    Math.abs(portraitState.mx - portraitState.smx) < 0.2 &&
    Math.abs(portraitState.my - portraitState.smy) < 0.2 &&
    Math.abs(portraitState.tpx - portraitState.px) < 0.05 &&
    Math.abs(portraitState.tpy - portraitState.py) < 0.05 &&
    Math.abs(portraitState.tcx - portraitState.cx) < 0.002 &&
    Math.abs(portraitState.tcy - portraitState.cy) < 0.002 &&
    Math.abs(portraitState.treveal - portraitState.reveal) < 0.01;

  if (settling && !portraitState.active) {
    portraitState.raf = 0;
    return;
  }

  portraitState.raf = requestAnimationFrame(tickPortrait);
}

function kickPortrait() {
  if (!portrait || portraitState.raf) return;
  portraitState.raf = requestAnimationFrame(tickPortrait);
}

function tiltPortraitFromPoint(clientX, clientY) {
  if (!portraitStage) return;
  const rect = portraitStage.getBoundingClientRect();
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  const nx = Math.min(1, Math.max(0, x));
  const ny = Math.min(1, Math.max(0, y));
  portraitState.tcx = nx;
  portraitState.tcy = ny;
  portraitState.treveal = reduceMotion.matches ? 0 : 1;
  portraitState.mx = nx * 100;
  portraitState.my = ny * 100;

  if (!reduceMotion.matches) {
    portraitState.ty = (nx - 0.5) * 22;
    portraitState.tx = (0.5 - ny) * 14;
    portraitState.tpx = (0.5 - nx) * 4.5;
    portraitState.tpy = (0.5 - ny) * 3.2;
  }
  kickPortrait();
}

function resetPortraitTilt() {
  portraitState.active = false;
  portraitState.tx = 0;
  portraitState.ty = 0;
  portraitState.mx = 50;
  portraitState.my = 28;
  portraitState.tpx = 0;
  portraitState.tpy = 0;
  portraitState.treveal = 0;
  portraitState.tcx = 0.5;
  portraitState.tcy = 0.38;
  portrait?.classList.remove("is-tilting");
  kickPortrait();
}

if (portrait && portraitStage && portraitCanvas && portraitImg) {
  const bootPixels = () => {
    sizePortraitCanvas();
    paintPortraitPixels();
  };

  if (portraitImg.complete && portraitImg.naturalWidth) bootPixels();
  else portraitImg.addEventListener("load", bootPixels, { once: true });

  window.addEventListener("resize", () => {
    sizePortraitCanvas();
  });

  portraitStage.addEventListener("pointerenter", () => {
    portraitState.active = true;
    portrait.classList.add("is-tilting");
  });

  portraitStage.addEventListener("pointermove", (event) => {
    portraitState.active = true;
    portrait.classList.add("is-tilting");
    tiltPortraitFromPoint(event.clientX, event.clientY);
  });

  portraitStage.addEventListener("pointerleave", resetPortraitTilt);

  portrait.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    portrait.setPointerCapture(event.pointerId);
    portraitState.active = true;
    portrait.classList.add("is-tilting");
    tiltPortraitFromPoint(event.clientX, event.clientY);
  });

  portrait.addEventListener("pointerup", resetPortraitTilt);
  portrait.addEventListener("pointercancel", resetPortraitTilt);

  if (!reduceMotion.matches) {
    const idleFloat = (time) => {
      if (!portraitState.active) {
        const t = time * 0.001;
        portraitState.tx = Math.sin(t * 0.7) * 3.6;
        portraitState.ty = Math.cos(t * 0.55) * 5.2;
        portraitState.mx = 50 + Math.sin(t * 0.4) * 14;
        portraitState.my = 28 + Math.cos(t * 0.35) * 10;
        portraitState.tpx = Math.sin(t * 0.45) * 1.2;
        portraitState.tpy = Math.cos(t * 0.38) * 0.9;
        kickPortrait();
      }
      requestAnimationFrame(idleFloat);
    };
    requestAnimationFrame(idleFloat);
  }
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
  const small = window.innerWidth < 760;
  // Mobile: keep the ring compact enough that side cards stay in view.
  const edgeGap = small ? 42 : 36;
  const ideal = n > 2 ? (width / 2 + edgeGap) / Math.tan(Math.PI / n) : width;
  const minR = width * (small ? 1.05 : 1.15);
  const maxR = small ? 460 : 920;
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
  const small = window.innerWidth < 760;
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
