import {
  createCustomProject,
  deleteCustomProject,
  getCustomProjects,
  updateCustomProject
} from "./projects.js";
import { revealVisibleElements } from "./animations.js";

// Claves de sesion local (solo frontend, no JWT).
const AUTH_KEY = "portfolio-admin-auth";
const AUTH_USER_KEY = "portfolio-admin-user";

// Verifica estado de login guardado en localStorage.
function isAuthenticated() {
  return localStorage.getItem(AUTH_KEY) === "true";
}

// Obtiene el username de la sesion actual.
function getAuthenticatedUser() {
  return localStorage.getItem(AUTH_USER_KEY) || "";
}

// Convierte "js, html, css" en ["js", "html", "css"].
function normalizeTech(text) {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

  // Login real contra /api/auth/login y persistencia de sesion local.
export async function login(user, pass) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: user, password: pass })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Credenciales invalidas");
  }

  const data = await response.json();
  localStorage.setItem(AUTH_KEY, "true");
  localStorage.setItem(AUTH_USER_KEY, data.username);
  return true;
}

// Cierra sesion y vuelve a renderizar panel.
function logout() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  loadAdmin();
}

// Renderiza formulario de login para el modulo admin.
function renderLogin(app) {
  app.innerHTML = `
    <section>
      <h2>Admin</h2>
      <div class="panel" data-reveal>
        <p class="muted">Login fake para gestionar proyectos locales.</p>
        <form id="loginForm" class="inline-form">
          <input id="user" placeholder="usuario" autocomplete="username" required>
          <input id="pass" placeholder="password" type="password" autocomplete="current-password" required>
          <button type="submit">Entrar</button>
        </form>
        <p id="loginStatus" class="status">Credenciales desde tabla users en PostgreSQL.</p>
      </div>
    </section>
  `;

  document.getElementById("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const user = document.getElementById("user").value.trim();
    const pass = document.getElementById("pass").value.trim();
    const status = document.getElementById("loginStatus");

    try {
      await login(user, pass);
      loadAdmin();
      return;
    } catch (err) {
      status.textContent = err.message;
    }
  });

  revealVisibleElements();
}

// Plantilla de tarjeta para cada proyecto en el panel admin.
function cardTemplate(project) {
  const techText = Array.isArray(project.technologies) ? project.technologies.join(", ") : "";

  return `
    <article class="card" data-reveal>
      <h4>${project.title}</h4>
      <p class="muted">${project.description || "Sin descripcion"}</p>
      <p class="status">${techText}</p>
      <div class="actions">
        <button class="ghost" type="button" data-action="edit" data-id="${project.id}">Editar</button>
        <button class="ghost" type="button" data-action="delete" data-id="${project.id}">Eliminar</button>
      </div>
    </article>
  `;
}

// Conecta CRUD: crear, editar, eliminar y refrescar listado.
async function wireAdminCrud() {
  const form = document.getElementById("projectForm");
  const idInput = document.getElementById("projectId");
  const titleInput = document.getElementById("projectTitle");
  const descriptionInput = document.getElementById("projectDescription");
  const techInput = document.getElementById("projectTech");
  const urlInput = document.getElementById("projectUrl");
  const status = document.getElementById("adminStatus");
  const list = document.getElementById("adminProjectList");
  const cancelEdit = document.getElementById("cancelEdit");

  const refreshList = async () => {
    const projects = await getCustomProjects();
    if (projects.length === 0) {
      list.innerHTML = `<div class="empty">Aun no hay proyectos en la base de datos.</div>`;
    } else {
      list.innerHTML = projects.map(cardTemplate).join("");
    }

    revealVisibleElements();
  };

  const resetForm = () => {
    idInput.value = "";
    form.reset();
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = {
      title: titleInput.value.trim(),
      description: descriptionInput.value.trim(),
      technologies: normalizeTech(techInput.value),
      url: urlInput.value.trim()
    };

    if (!payload.title || payload.technologies.length === 0) {
      status.textContent = "Titulo y tecnologias son obligatorios";
      return;
    }

    try {
      if (idInput.value) {
        await updateCustomProject(idInput.value, payload);
        status.textContent = "Proyecto actualizado";
      } else {
        await createCustomProject(payload);
        status.textContent = "Proyecto creado";
      }
    } catch (err) {
      status.textContent = err.message;
      return;
    }

    resetForm();
    await refreshList();
  });

  cancelEdit.addEventListener("click", () => {
    resetForm();
    status.textContent = "Edicion cancelada";
  });

  list.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    const projectId = button.dataset.id;

    if (action === "delete") {
      try {
        await deleteCustomProject(projectId);
        status.textContent = "Proyecto eliminado";
      } catch (err) {
        status.textContent = err.message;
      }
      await refreshList();
      return;
    }

    if (action === "edit") {
      const projects = await getCustomProjects();
      const project = projects.find((item) => String(item.id) === String(projectId));
      if (!project) return;

      idInput.value = project.id;
      titleInput.value = project.title;
      descriptionInput.value = project.description || "";
      techInput.value = (project.technologies || []).join(", ");
      urlInput.value = project.url || "";
      status.textContent = "Editando proyecto";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  document.getElementById("logoutBtn").addEventListener("click", logout);
  await refreshList();
}

// Vista admin para usuarios autenticados.
async function renderAdmin(app) {
  const currentUser = getAuthenticatedUser();

  app.innerHTML = `
    <section>
      <div class="section-head">
        <h2>Panel Admin</h2>
        <button id="logoutBtn" class="ghost" type="button">Cerrar sesion</button>
      </div>

      <p class="status">Usuario autenticado: <strong>${currentUser || "desconocido"}</strong></p>

      <div class="panel" data-reveal>
        <form id="projectForm" class="admin-tools">
          <input id="projectId" type="hidden">
          <input id="projectTitle" placeholder="Titulo" required>
          <input id="projectTech" placeholder="Tecnologias separadas por coma" required>
          <input id="projectUrl" placeholder="URL opcional">
          <textarea id="projectDescription" rows="3" placeholder="Descripcion"></textarea>
          <button type="submit">Guardar</button>
          <button id="cancelEdit" class="alt" type="button">Cancelar edicion</button>
        </form>
        <p id="adminStatus" class="status">Gestiona tus proyectos locales desde aqui.</p>
      </div>

      <div id="adminProjectList" class="project-grid" style="margin-top: 0.8rem;"></div>
    </section>
  `;

  await wireAdminCrud();
}

// Punto de entrada del modulo admin: decide login o panel.
export function loadAdmin() {
  const app = document.getElementById("app");
  if (!isAuthenticated()) {
    renderLogin(app);
    return;
  }
  renderAdmin(app);
}