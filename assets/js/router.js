import { renderHome } from "./api.js";
import { loadProjects } from "./projects.js";
import { loadAdmin } from "./auth.js";

// Ruta por defecto cuando no hay hash.
const DEFAULT_ROUTE = "home";
// Rutas permitidas para evitar errores con hashes invalidos.
const VALID_ROUTES = new Set(["home", "projects", "admin"]);

// Lee la ruta actual desde la URL (#home, #projects, etc.).
function getCurrentRoute() {
    const route = window.location.hash.replace("#", "") || DEFAULT_ROUTE;
    return VALID_ROUTES.has(route) ? route : DEFAULT_ROUTE;
}

// Marca visualmente el link activo en el menu.
function markActiveRoute(route) {
    const links = document.querySelectorAll("[data-route]");
    links.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("data-route") === route);
    });
}

// Renderiza la vista correcta segun la ruta actual.
export async function renderRoute() {
    const route = getCurrentRoute();
    markActiveRoute(route);

    if (route === "home") {
        await renderHome();
        return;
    }

    if (route === "projects") {
        await loadProjects();
        return;
    }

    if (route === "admin") {
        loadAdmin();
    }
}

// Configura el router por hash y realiza el primer render.
export function initRouter() {
    if (!window.location.hash) {
        window.location.hash = `#${DEFAULT_ROUTE}`;
    }

    window.addEventListener("hashchange", renderRoute);
    renderRoute();
}