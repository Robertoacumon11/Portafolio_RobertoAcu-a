import { initRouter } from "./router.js";
import { setupAnimatedBackground } from "./animations.js";

// Clave usada para recordar el tema seleccionado por el usuario.
const THEME_KEY = "portfolio-theme";

// Activa o desactiva la clase "dark" en el body.
function applyTheme(theme) {
	document.body.classList.toggle("dark", theme === "dark");
}

// Lee el tema guardado en localStorage y conecta el boton de cambio.
function initTheme() {
	const stored = localStorage.getItem(THEME_KEY) || "light";
	applyTheme(stored);

	const toggle = document.getElementById("themeToggle");
	if (!toggle) return;

	toggle.addEventListener("click", () => {
		const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
		localStorage.setItem(THEME_KEY, nextTheme);
		applyTheme(nextTheme);
	});
}

// Inicializacion general de la SPA.
function init() {
	initTheme();
	setupAnimatedBackground();
	initRouter();
}

init();
