import { revealVisibleElements } from "./animations.js";

// Lee todos los proyectos desde la API del backend.
export async function getCustomProjects() {
  try {
    const response = await fetch("/api/projects");
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Alias para mantener una API simple en el resto del frontend.
export async function getAllProjects() {
  return getCustomProjects();
}

// Crea un proyecto nuevo en PostgreSQL via POST.
export async function createCustomProject(payload) {
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: payload.title,
      description: payload.description,
      technologies: payload.technologies,
      url: payload.url || ""
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al crear proyecto");
  }

  return response.json();
}

// Actualiza un proyecto existente via PUT.
export async function updateCustomProject(id, payload) {
  const response = await fetch(`/api/projects/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: payload.title,
      description: payload.description,
      technologies: payload.technologies,
      url: payload.url || ""
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al actualizar proyecto");
  }

  return response.json();
}

// Elimina un proyecto por id via DELETE.
export async function deleteCustomProject(id) {
  const response = await fetch(`/api/projects/${id}`, { method: "DELETE" });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al eliminar proyecto");
  }

  return response.json();
}

// Normaliza technologies para que siempre sea un arreglo.
function toTechList(technologies) {
  if (Array.isArray(technologies)) return technologies;
  if (typeof technologies === "string") {
    return technologies.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

// Render HTML de una tarjeta de proyecto para la vista publica.
function renderProjectCard(project) {
  const technologies = toTechList(project.technologies);
  const pills = technologies.map((tech) => `<span class="pill">${tech}</span>`).join("");
  const button = project.url
    ? `<a href="${project.url}" target="_blank" rel="noreferrer"><button class="ghost" type="button">Ver proyecto</button></a>`
    : "";

  return `
    <article class="card" data-reveal>
      <h3>${project.title}</h3>
      <p class="muted">${project.description || "Sin descripcion"}</p>
      <div class="tech-list">${pills}</div>
      <div class="actions">${button}</div>
    </article>
  `;
}

// Filtro por texto + tecnologia seleccionada.
function applyFilters(projects, searchText, techFilter) {
  const query = searchText.trim().toLowerCase();

  return projects.filter((project) => {
    const technologies = toTechList(project.technologies);
    const haystack = `${project.title} ${project.description || ""} ${technologies.join(" ")}`.toLowerCase();
    const searchMatch = query.length === 0 || haystack.includes(query);
    const techMatch = techFilter === "all" || technologies.includes(techFilter);
    return searchMatch && techMatch;
  });
}

// Conecta eventos del buscador y selector de tecnologias.
function wireDashboardInteractions(allProjects) {
  const searchInput = document.getElementById("projectSearch");
  const filterSelect = document.getElementById("techFilter");
  const grid = document.getElementById("projectGrid");
  const status = document.getElementById("projectStatus");

  const rerender = () => {
    const filtered = applyFilters(allProjects, searchInput.value, filterSelect.value);

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="empty">No hay resultados para ese filtro.</div>`;
    } else {
      grid.innerHTML = filtered.map(renderProjectCard).join("");
    }

    status.textContent = `Mostrando ${filtered.length} de ${allProjects.length} proyectos`;
    revealVisibleElements();
  };

  searchInput.addEventListener("input", rerender);
  filterSelect.addEventListener("change", rerender);
  rerender();
}

// Vista de proyectos (dashboard publico con filtros).
export async function loadProjects() {
  const app = document.getElementById("app");
  const projects = await getAllProjects();
  const techSet = new Set();

  projects.forEach((project) => {
    toTechList(project.technologies).forEach((tech) => techSet.add(tech));
  });

  const options = ["all", ...Array.from(techSet).sort()]
    .map((tech) => {
      const label = tech === "all" ? "Todas" : tech;
      return `<option value="${tech}">${label}</option>`;
    })
    .join("");

  app.innerHTML = `
    <section>
      <div class="section-head">
        <h2>Dashboard de Proyectos</h2>
        <p id="projectStatus" class="status"></p>
      </div>

      <div class="project-tools panel" data-reveal>
        <input id="projectSearch" type="search" placeholder="Buscar proyecto o tecnologia">
        <select id="techFilter">${options}</select>
      </div>

      <div id="projectGrid" class="project-grid" style="margin-top: 0.8rem;"></div>
    </section>
  `;

  wireDashboardInteractions(projects);
}