import { getAllProjects } from "./projects.js";
import { revealVisibleElements } from "./animations.js";

// Usuario de GitHub a consultar para la seccion de repositorios.
const GITHUB_USER = "Robertoacumon11";

// Consulta repos publicos del usuario y limita a 6.
async function loadRepos() {
  try {
    const response = await fetch(`https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=6`);
    if (!response.ok) return [];
    const repos = await response.json();
    if (!Array.isArray(repos)) return [];
    return repos.slice(0, 6);
  } catch {
    return [];
  }
}

// El frontend ya no consulta Open-Meteo directo; usa el endpoint del servidor.
async function loadWeather() {
  try {
    const response = await fetch("/api/weather");
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

// Traduce codigos de clima a texto legible para el usuario.
function weatherDescription(code) {
  if (code <= 1) return "Cielo despejado";
  if (code <= 3) return "Parcialmente nublado";
  if (code <= 48) return "Neblina";
  if (code <= 67) return "Lluvia";
  if (code <= 77) return "Nieve";
  if (code <= 82) return "Chubascos";
  if (code <= 99) return "Tormenta";
  return "Condicion variable";
}

// Plantilla HTML para una tarjeta de repositorio.
function renderRepoItem(repo) {
  return `
    <article class="card" data-reveal>
      <h4>${repo.name}</h4>
      <p class="muted">${repo.description || "Repositorio sin descripcion"}</p>
      <p class="status">${repo.language || "Sin lenguaje principal"} | ★ ${repo.stargazers_count}</p>
      <div class="actions">
        <a href="${repo.html_url}" target="_blank" rel="noreferrer"><button class="ghost" type="button">Abrir repo</button></a>
      </div>
    </article>
  `;
}

// Muestra bloque de clima o mensaje de error si falla la API.
function renderWeatherBlock(weather) {
  if (!weather) {
    return `
      <div class="api-block panel" data-reveal>
        <h3>Clima actual</h3>
        <p class="muted">No se pudo consultar la API de clima en este momento.</p>
      </div>
    `;
  }

  return `
    <div class="api-block panel" data-reveal>
      <h3>Clima actual</h3>
      <p><strong>${weather.city}</strong></p>
      <p>${weatherDescription(weather.code)}</p>
      <p class="status">${weather.temperature} C | Viento ${weather.wind} km/h</p>
    </div>
  `;
}

// Vista Home: arma el HTML principal y activa animaciones reveal.
export async function renderHome() {
  const app = document.getElementById("app");
  // Cargamos todo en paralelo para mejorar rendimiento.
  const [repos, weather, projects] = await Promise.all([loadRepos(), loadWeather(), getAllProjects()]);

  const reposHtml = repos.length
    ? repos.map(renderRepoItem).join("")
    : `<div class="empty">No se pudieron cargar repositorios de GitHub.</div>`;

  app.innerHTML = `
    <section class="hero">
      <article class="panel" data-reveal>
        <h1 class="hero-title">Portafolio <span>Interactivo</span> de Roberto</h1>
        <p class="muted">Frontend SPA con dashboard de proyectos, mini admin con PostgreSQL, consumo de APIs externas y animaciones por scroll.</p>
        <div class="stats">
          <span class="chip">${projects.length} proyectos</span>
          <span class="chip">SPA sin recarga</span>
          <span class="chip">Modo oscuro</span>
        </div>
      </article>
      ${renderWeatherBlock(weather)}
    </section>

    <section>
      <div class="section-head">
        <h2>Repositorios GitHub</h2>
        <p class="status">Usuario: ${GITHUB_USER}</p>
      </div>
      <div class="api-grid">${reposHtml}</div>
    </section>
  `;

  revealVisibleElements();
}