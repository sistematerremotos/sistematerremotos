import type { Activity, ActivityType, RegistrationStatus } from "./types";

// Todas las fechas visibles usan Bolivia, incluso si Vercel ejecuta el servidor en otra región.
const options = { timeZone: "America/La_Paz" };
export const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("es-BO", {
    ...options,
    day: "numeric",
    month: "long",
  }).format(new Date(date));
export const timeLabel = (date: string) =>
  new Intl.DateTimeFormat("es-BO", {
    ...options,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(date));
export const shortDate = (date: string) =>
  new Intl.DateTimeFormat("es-BO", {
    ...options,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
export const monthLabel = (date: string) =>
  new Intl.DateTimeFormat("es-BO", { ...options, month: "short" })
    .format(new Date(date))
    .replace(".", "");
export const dayLabel = (date: string) =>
  new Intl.DateTimeFormat("es-BO", { ...options, day: "2-digit" }).format(
    new Date(date),
  );
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
export const typeLabel: Record<ActivityType, string> = {
  TALLER: "Taller",
  SIMULACRO: "Simulacro",
  VOLUNTARIADO: "Voluntariado",
};
export const registrationLabel: Record<RegistrationStatus, string> = {
  REGISTERED: "Inscrito",
  CANCELLED: "Inscripción cancelada",
  ATTENDED: "Asistencia confirmada",
};
export function registrationBlock(activity: Activity): string | null {
  if (activity.status === "CANCELLED") return "Actividad cancelada";
  if (activity.status === "CLOSED") return "Inscripciones cerradas";
  if (new Date(activity.startsAt).getTime() <= Date.now())
    return "Actividad iniciada";
  if (activity.enrolledCount >= activity.capacity)
    return "Sin cupos disponibles";
  return null;
}
export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Ocurrió un problema. Inténtalo nuevamente.";
}
