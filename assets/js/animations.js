// Se reutiliza una sola instancia de IntersectionObserver para eficiencia.
let observer;

// Muestra elementos cuando entran al viewport (efecto reveal por scroll).
export function revealVisibleElements() {
  const nodes = document.querySelectorAll("[data-reveal], .card");

  // Fallback para navegadores antiguos sin IntersectionObserver.
  if (!("IntersectionObserver" in window)) {
    nodes.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 }
    );
  }

  // Cada nodo se observa solo hasta que se vuelve visible una vez.
  nodes.forEach((node) => observer.observe(node));
}

// Crea orbes decorativos de fondo con parametros aleatorios.
export function setupAnimatedBackground() {
  const container = document.getElementById("bgOrbs");
  // Evita duplicar orbes si se llama dos veces.
  if (!container || container.dataset.ready === "true") return;

  const amount = 8;
  for (let i = 0; i < amount; i += 1) {
    const orb = document.createElement("span");
    const size = 80 + Math.round(Math.random() * 180);
    const left = Math.round(Math.random() * 100);
    const delay = Math.random() * -20;
    const duration = 18 + Math.random() * 24;

    orb.className = "bg-orb";
    orb.style.width = `${size}px`;
    orb.style.height = `${size}px`;
    orb.style.left = `${left}%`;
    orb.style.bottom = "-240px";
    orb.style.animationDuration = `${duration}s`;
    orb.style.animationDelay = `${delay}s`;
    orb.style.background = i % 2 === 0 ? "rgba(222, 95, 42, 0.35)" : "rgba(15, 157, 138, 0.28)";

    container.appendChild(orb);
  }

  container.dataset.ready = "true";
}

// Al hacer scroll, se vuelve a evaluar que elementos deben revelarse.
window.addEventListener("scroll", revealVisibleElements, { passive: true });