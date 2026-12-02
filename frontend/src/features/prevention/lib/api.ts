import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  removeStoredToken,
} from "@/lib/api";
import { demo } from "./demo-store";
import type {
  Activity,
  ActivityInput,
  AuthResponse,
  ChecklistItem,
  Comment,
  Registration,
  RegisterInput,
  Topic,
  TopicDetail,
  TopicInput,
  User,
  Zone,
} from "./types";
export const DEMO_MODE = false;
export const CONFIGURED = true;
export const AUTH_EXPIRED_EVENT = "sismopaz-community-auth-expired";
export const getToken = getStoredToken;
export const setToken = setStoredToken;
export const clearToken = removeStoredToken;
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Todas las peticiones reutilizan el cliente y la sesión originales. */
async function portalRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  try {
    return await apiFetch<T>(path, options);
  } catch (error) {
    if (error.status === 401 && token && token === getToken())
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    throw new ApiError(
      error.message || "No se pudo completar la solicitud.",
      error.status || 0,
    );
  }
}
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  return portalRequest<T>("/prevencion/comunidad" + path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function queryPath(
  path: string,
  query: { zoneId?: string; search?: string; type?: string } = {},
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value?.trim()) params.set(key, value.trim());
  }
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export const api = {
  me: async (): Promise<User> => {
    const profile = await portalRequest<any>("/users/profile");
    return {
      id: String(profile.idUsuario),
      name: [profile.nombre, profile.apellidos].filter(Boolean).join(" "),
      email: profile.correo,
      // Conservar el rol técnico: no convertir automáticamente al sismólogo en ciudadano.
      role: profile.roles?.includes("Administrador")
        ? "ADMIN"
        : profile.roles?.includes("Sismólogo") ||
            profile.roles?.includes("Operador de eventos sísmicos")
          ? "TECHNICAL"
          : profile.roles?.includes("Ciudadano")
            ? "CITIZEN"
            : "TECHNICAL",
      zoneId: profile.suscripciones?.length
        ? String(profile.suscripciones[0].idMacrodistrito)
        : "",
    };
  },
  // AppProvider confirma el token solo si el intento todavÃ­a corresponde a la sesiÃ³n actual.
  login: async (email: string, password: string): Promise<AuthResponse> =>
    Promise.reject(
      new Error("Inicia sesión desde la página /login del portal."),
    ),
  register: async (input: RegisterInput): Promise<AuthResponse> =>
    Promise.reject(
      new Error("Crea tu cuenta desde la página /register del portal."),
    ),
  zones: async (): Promise<Zone[]> =>
    DEMO_MODE ? demo.zones() : request("/zones"),
  checklist: async (): Promise<ChecklistItem[]> =>
    DEMO_MODE ? demo.checklist() : request("/checklist"),
  toggleChecklist: async (
    id: string,
    completed: boolean,
  ): Promise<ChecklistItem> =>
    DEMO_MODE
      ? demo.toggleChecklist(id, completed)
      : request(`/checklist/${id}`, "PATCH", { completed }),
  topics: async (query?: {
    zoneId?: string;
    search?: string;
  }): Promise<Topic[]> =>
    DEMO_MODE ? demo.topics() : request(queryPath("/topics", query)),
  topic: async (id: string): Promise<TopicDetail> =>
    DEMO_MODE ? demo.topic(id) : request(`/topics/${id}`),
  createTopic: async (input: TopicInput): Promise<Topic> =>
    DEMO_MODE ? demo.createTopic(input) : request("/topics", "POST", input),
  comment: async (id: string, body: string): Promise<Comment> =>
    DEMO_MODE
      ? demo.comment(id, body)
      : request(`/topics/${id}/comments`, "POST", { body }),
  deleteTopic: async (id: string): Promise<void> =>
    DEMO_MODE ? demo.deleteTopic(id) : request(`/topics/${id}`, "DELETE"),
  activities: async (query?: {
    zoneId?: string;
    search?: string;
    type?: string;
  }): Promise<Activity[]> =>
    DEMO_MODE ? demo.activities() : request(queryPath("/activities", query)),
  createActivity: async (input: ActivityInput): Promise<Activity> =>
    DEMO_MODE
      ? demo.createActivity(input)
      : request("/activities", "POST", input),
  updateActivity: async (
    id: string,
    input: Partial<ActivityInput>,
  ): Promise<Activity> =>
    DEMO_MODE
      ? demo.updateActivity(id, input)
      : request(`/activities/${id}`, "PATCH", input),
  myRegistrations: async (): Promise<Registration[]> =>
    DEMO_MODE ? demo.myRegistrations() : request("/registrations/me"),
  enroll: async (id: string): Promise<Registration> =>
    DEMO_MODE
      ? demo.enroll(id)
      : request(`/activities/${id}/registrations`, "POST"),
  cancel: async (id: string): Promise<Registration> =>
    DEMO_MODE
      ? demo.cancel(id)
      : request(`/activities/${id}/registrations`, "DELETE"),
  participants: async (id: string): Promise<Registration[]> =>
    DEMO_MODE
      ? demo.participants(id)
      : request(`/activities/${id}/registrations`),
  attendance: async (
    id: string,
    status: "ATTENDED" | "REGISTERED",
  ): Promise<Registration> =>
    DEMO_MODE
      ? demo.attendance(id, status)
      : request(`/registrations/${id}`, "PATCH", { status }),
};
