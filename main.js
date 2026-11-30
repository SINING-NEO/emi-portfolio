const header = document.querySelector("[data-header]");
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector("[data-nav]");
const filtersEl = document.querySelector("[data-filters]");
const projectsEl = document.querySelector("[data-projects]");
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

let activeFilter = "all";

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
      renderProjects();
    });
    filtersEl.appendChild(button);
  });
}

function visibleProjects() {
  if (activeFilter === "all") return PROJECTS;
  return PROJECTS.filter((project) => project.category === activeFilter);
}

function renderProjects() {
  const projects = visibleProjects();
  projectsEl.innerHTML = "";

  projects.forEach((project) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "project-card";
    card.setAttribute("aria-label", `Open ${project.title}`);

    const top = document.createElement("div");
    top.className = "project-top";

    const meta = document.createElement("p");
    meta.className = "project-meta";
    meta.textContent = `${project.type} · ${project.subtitle}`;

    top.appendChild(meta);

    if (project.stat) {
      const stat = document.createElement("div");
      stat.className = "project-stat";
      stat.innerHTML = `<strong>${project.stat.value}</strong><span>${project.stat.label}</span>`;
      top.appendChild(stat);
    }

    const title = document.createElement("h3");
    title.textContent = project.title;

    const summary = document.createElement("p");
    summary.textContent = project.summary;

    card.append(top, title, summary);
    card.addEventListener("click", () => openDrawer(project));
    projectsEl.appendChild(card);
  });
}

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
renderProjects();
