"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  api,
  AUTH_EXPIRED_EVENT,
  clearToken,
  CONFIGURED,
  DEMO_MODE,
  getToken,
  setToken,
} from "./api";
import { demo } from "./demo-store";
import { errorMessage } from "./format";
import { scrollToPreventionSection } from "./navigation";
import type {
  Activity,
  ChecklistItem,
  Registration,
  RegisterInput,
  Role,
  Section,
  Topic,
  User,
  Zone,
} from "./types";

interface AppState {
  user: User | null;
  zones: Zone[];
  checklist: ChecklistItem[];
  topics: Topic[];
  activities: Activity[];
  registrations: Registration[];
  loading: boolean;
  error: string | null;
  goToSection: (section: Section) => void;
  authOpen: boolean;
  setAuthOpen: (value: boolean) => void;
  toast: { message: string; kind: "success" | "error" } | null;
  notify: (message: string, kind?: "success" | "error") => void;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
  requireUser: () => boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => void;
  switchDemoRole: (role: Role) => Promise<void>;
}
const AppContext = createContext<AppState | null>(null);

/** Estado compartido: los componentes de presentación no conocen HTTP ni almacenamiento. */
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState<AppState["toast"]>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionGeneration = useRef(0);
  const userIdentity = useRef<string | null>(null);

  const notify = useCallback(
    (message: string, kind: "success" | "error" = "success") => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ message, kind });
      toastTimer.current = setTimeout(() => setToast(null), 5000);
    },
    [],
  );

  const loadData = useCallback(
    async (current: User | null, generation: number) => {
      const [
        nextZones,
        nextTopics,
        nextActivities,
        nextChecklist,
        nextRegistrations,
      ] = await Promise.all([
        api.zones(),
        api.topics(),
        api.activities(),
        current?.role === "CITIZEN" ? api.checklist() : Promise.resolve([]),
        current?.role === "CITIZEN" ? api.myRegistrations() : Promise.resolve([]),
      ]);
      // El cierre o cambio de sesión invalida las respuestas que ya estaban en vuelo.
      if (generation !== sessionGeneration.current) return;
      setZones(nextZones);
      setTopics(nextTopics);
      setActivities(nextActivities);
      setChecklist(nextChecklist);
      setRegistrations(nextRegistrations);
    },
    [],
  );

  const clearSession = useCallback((openAuth: boolean) => {
    const generation = ++sessionGeneration.current;
    userIdentity.current = null;
    clearToken();
    setUser(null);
    setChecklist([]);
    setRegistrations([]);
    setAuthOpen(openAuth);
    setError(null);
    setLoading(false);
    return generation;
  }, []);

  const bootstrap = useCallback(async () => {
    const generation = ++sessionGeneration.current;
    if (!CONFIGURED) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const current = DEMO_MODE || getToken() ? await api.me() : null;
      if (generation !== sessionGeneration.current) return;
      await loadData(current, generation);
      if (generation === sessionGeneration.current) {
        userIdentity.current = current?.id ?? null;
        setUser(current);
      }
    } catch (err) {
      if (generation === sessionGeneration.current) setError(errorMessage(err));
    } finally {
      if (generation === sessionGeneration.current) setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    const handleExpired = () => {
      const generation = clearSession(true);
      void loadData(null, generation).catch((err) => {
        if (generation === sessionGeneration.current)
          setError(errorMessage(err));
      });
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    void bootstrap();
    return () => {
      sessionGeneration.current += 1;
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [bootstrap, clearSession, loadData]);

  const refresh = useCallback(async () => {
    // Un manejador anterior al cierre de sesión tampoco puede iniciar una carga nueva.
    if ((user?.id ?? null) !== userIdentity.current) return;
    await loadData(user, sessionGeneration.current);
  }, [loadData, user]);

  const signIn = async (email: string, password: string) => {
    const generation = ++sessionGeneration.current;
    const result = await api.login(email, password);
    if (generation !== sessionGeneration.current) return;
    setToken(result.accessToken);
    userIdentity.current = result.user.id;
    setUser(result.user);
    setChecklist([]);
    setRegistrations([]);
    await loadData(result.user, generation);
    if (generation !== sessionGeneration.current) return;
    setAuthOpen(false);
    notify(`Bienvenido, ${result.user.name.split(" ")[0]}.`);
  };
  const signUp = async (input: RegisterInput) => {
    const generation = ++sessionGeneration.current;
    const result = await api.register(input);
    if (generation !== sessionGeneration.current) return;
    setToken(result.accessToken);
    userIdentity.current = result.user.id;
    setUser(result.user);
    setChecklist([]);
    setRegistrations([]);
    await loadData(result.user, generation);
    if (generation !== sessionGeneration.current) return;
    setAuthOpen(false);
    notify("Tu cuenta está lista. ¡Bienvenido a la comunidad!");
  };
  const signOut = () => {
    clearSession(false);
    scrollToPreventionSection("activities");
    notify("Cerraste tu sesión.");
  };
  const switchDemoRole = async (role: Role) => {
    if (!DEMO_MODE) return;
    const generation = ++sessionGeneration.current;
    const current = demo.setRole(role);
    await loadData(current, generation);
    if (generation !== sessionGeneration.current) return;
    userIdentity.current = current.id;
    setUser(current);
    notify(
      role === "ADMIN"
        ? "Vista de administrador de demostración."
        : "Vista de ciudadano de demostración.",
    );
  };
  const requireUser = () => {
    if (user) return true;
    setAuthOpen(true);
    return false;
  };

  return (
    <AppContext.Provider
      value={{
        user,
        zones,
        checklist,
        topics,
        activities,
        registrations,
        loading,
        error,
        goToSection: scrollToPreventionSection,
        authOpen,
        setAuthOpen,
        toast,
        notify,
        refresh,
        retry: bootstrap,
        requireUser,
        signIn,
        signUp,
        signOut,
        switchDemoRole,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("Falta AppProvider.");
  return context;
}
