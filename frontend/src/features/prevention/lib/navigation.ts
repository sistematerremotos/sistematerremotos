import type { Section } from "./types";

/** Anclas del mismo documento: ninguna acción cambia de pestaña o de ruta. */
export const PREVENTION_SECTION_IDS: Record<Section, string> = {
  preparation: "sismopaz-preparacion",
  forum: "sismopaz-foro",
  activities: "sismopaz-actividades",
  registrations: "sismopaz-inscripciones",
  admin: "sismopaz-administracion",
};

export function scrollToPreventionSection(section: Section) {
  if (typeof document === "undefined") return;
  const target = document.getElementById(PREVENTION_SECTION_IDS[section]);
  if (!target) return;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  target.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
    block: "start",
  });
  // Llevar también el foco permite continuar con teclado desde la sección elegida.
  target.focus({ preventScroll: true });
}
