import type {
  Activity,
  ActivityInput,
  ChecklistItem,
  Comment,
  Registration,
  Role,
  Topic,
  TopicDetail,
  TopicInput,
  User,
  Zone,
} from "./types";

/**
 * Repositorio de DEMOSTRACIÓN, aislado del backend real.
 * Permite revisar el proyecto sin base de datos; nada de aquí se envía a PostgreSQL.
 * Al integrar el sistema existente, usar NEXT_PUBLIC_DEMO_MODE=false y la API NestJS.
 */
const STORAGE_KEY = "sismopaz-demo-v1";
const ROLE_STORAGE_KEY = "sismopaz-demo-role-v1";
let tabRole: Role | null = null;
type StoredRegistration = Omit<Registration, "activity">;
interface DemoData {
  version: 1;
  zones: Zone[];
  users: User[];
  checklist: ChecklistItem[];
  progress: Record<string, string[]>;
  topics: Topic[];
  comments: Record<string, Comment[]>;
  activities: Activity[];
  registrations: StoredRegistration[];
}
let memoryData: DemoData | null = null;
let useMemoryStorage = false;

function shiftedDate(days: number, hour = 10): string {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + days);
  value.setUTCHours(hour + 4, 0, 0, 0);
  return value.toISOString();
}

function initialData(): DemoData {
  const zones = [
    { id: "centro", name: "Centro" },
    { id: "cotahuma", name: "Cotahuma" },
    { id: "max-paredes", name: "Max Paredes" },
    { id: "periferica", name: "Periférica" },
    { id: "san-antonio", name: "San Antonio" },
    { id: "sur", name: "Sur" },
    { id: "mallasa", name: "Mallasa" },
  ];
  const users: User[] = [
    {
      id: "demo-citizen",
      name: "María René Flores",
      email: "ciudadano@sismopaz.demo",
      role: "CITIZEN",
      zoneId: "sur",
    },
    {
      id: "demo-admin",
      name: "Equipo SismoPaz",
      email: "admin@sismopaz.demo",
      role: "ADMIN",
      zoneId: "centro",
    },
    {
      id: "neighbor-1",
      name: "Daniela Quispe",
      email: "daniela@example.test",
      role: "CITIZEN",
      zoneId: "sur",
    },
    {
      id: "neighbor-2",
      name: "Carlos Mamani",
      email: "carlos@example.test",
      role: "CITIZEN",
      zoneId: "centro",
    },
    {
      id: "neighbor-3",
      name: "Lucía Condori",
      email: "lucia@example.test",
      role: "CITIZEN",
      zoneId: "cotahuma",
    },
  ];
  const checklist: ChecklistItem[] = [
    {
      id: "plan",
      title: "Conversar sobre nuestro plan familiar",
      description:
        "Reunir a las personas con quienes vivo y acordar cómo organizarnos.",
      category: "Familia",
      completed: false,
    },
    {
      id: "contacts",
      title: "Actualizar mis contactos de emergencia",
      description:
        "Guardar y revisar los contactos que acordamos utilizar en familia.",
      category: "Familia",
      completed: false,
    },
    {
      id: "meeting",
      title: "Acordar un punto de encuentro",
      description: "Registrar el lugar elegido y compartirlo con mi familia.",
      category: "Familia",
      completed: false,
    },
    {
      id: "spaces",
      title: "Revisar la preparación de mi hogar",
      description:
        "Identificar con mi familia qué aspectos de la casa debemos revisar.",
      category: "Hogar",
      completed: false,
    },
    {
      id: "documents",
      title: "Organizar nuestros documentos importantes",
      description:
        "Revisar que la información necesaria esté actualizada y accesible.",
      category: "Hogar",
      completed: false,
    },
    {
      id: "support",
      title: "Conversar sobre necesidades de apoyo",
      description:
        "Acordar quién acompañará a las personas que necesiten ayuda adicional.",
      category: "Hogar",
      completed: false,
    },
    {
      id: "supplies",
      title: "Revisar mis suministros de emergencia",
      description:
        "Consultar la guía de la autoridad local y anotar lo que nos falta.",
      category: "Mochila",
      completed: false,
    },
    {
      id: "dates",
      title: "Revisar el estado de los suministros",
      description:
        "Comprobar fechas y funcionamiento de los elementos de mi lista.",
      category: "Mochila",
      completed: false,
    },
    {
      id: "list",
      title: "Compartir nuestra lista de pendientes",
      description:
        "Dejar la lista al alcance de mi familia para mantenerla al día.",
      category: "Mochila",
      completed: false,
    },
  ];
  const topics: Topic[] = [
    {
      id: "topic-1",
      title: "¿Organizamos un taller para nuestras familias?",
      body: "En nuestro barrio varias familias queremos preparar un plan. ¿A quiénes les gustaría participar en una reunión para proponer un taller comunitario? Podemos coordinar una fecha y presentar la propuesta al equipo SismoPaz.",
      category: "Propuestas",
      zoneId: "sur",
      zoneName: "Sur",
      authorId: "neighbor-1",
      authorName: "Daniela Quispe",
      createdAt: shiftedDate(-1, 9),
      commentsCount: 2,
    },
    {
      id: "topic-2",
      title: "¿Cómo mantienen actualizado su plan familiar?",
      body: "Estamos empezando nuestro checklist en casa y nos gustaría conocer cómo otras familias se organizan para revisar sus pendientes. ¿Lo conversan cada cierto tiempo?",
      category: "Dudas",
      zoneId: "centro",
      zoneName: "Centro",
      authorId: "neighbor-2",
      authorName: "Carlos Mamani",
      createdAt: shiftedDate(-2, 15),
      commentsCount: 1,
    },
    {
      id: "topic-3",
      title: "Lo que aprendimos en nuestro encuentro vecinal",
      body: "El fin de semana conversamos sobre preparación con nuestros vecinos. Lo más útil fue conocer quiénes necesitaban acompañamiento y repartir las tareas para la siguiente reunión. ¡Queremos seguir participando!",
      category: "Experiencias",
      zoneId: "cotahuma",
      zoneName: "Cotahuma",
      authorId: "neighbor-3",
      authorName: "Lucía Condori",
      createdAt: shiftedDate(-3, 11),
      commentsCount: 0,
    },
  ];
  const comments: Record<string, Comment[]> = {
    "topic-1": [
      {
        id: "comment-1",
        body: "¡Me interesa! En mi familia también estamos completando el checklist.",
        authorId: "demo-citizen",
        authorName: "María René Flores",
        createdAt: shiftedDate(-1, 11),
      },
      {
        id: "comment-2",
        body: "Pueden compartir la propuesta aquí y revisar las próximas actividades en la cartelera.",
        authorId: "demo-admin",
        authorName: "Equipo SismoPaz",
        createdAt: shiftedDate(-1, 14),
      },
    ],
    "topic-2": [
      {
        id: "comment-3",
        body: "Nos ayuda tener una lista compartida y revisarla juntos cuando cambia algo en casa.",
        authorId: "neighbor-1",
        authorName: "Daniela Quispe",
        createdAt: shiftedDate(-1, 10),
      },
    ],
  };
  const activity = (
    id: string,
    title: string,
    description: string,
    zoneId: string,
    location: string,
    days: number,
    type: Activity["type"],
    capacity: number,
  ): Activity => ({
    id,
    title,
    description,
    zoneId,
    zoneName: zones.find((zone) => zone.id === zoneId)!.name,
    location,
    startsAt: shiftedDate(days, 10),
    endsAt: shiftedDate(days, 12),
    type,
    capacity,
    enrolledCount: 0,
    status: "OPEN",
    createdAt: shiftedDate(-4),
  });
  const activities = [
    activity(
      "activity-1",
      "Nuestro plan empieza en familia",
      "Un encuentro participativo para organizar contactos, acuerdos y pendientes de preparación. Trae tus ideas y construyamos un plan en comunidad. Actividad ficticia de demostración.",
      "sur",
      "Casa comunal de San Miguel · La Paz",
      4,
      "TALLER",
      25,
    ),
    activity(
      "activity-2",
      "Brigada vecinal de preparación",
      "Súmate a la organización de materiales y al acompañamiento de una jornada informativa del barrio. La participación como voluntario corresponde a esta actividad. Actividad ficticia de demostración.",
      "cotahuma",
      "Centro vecinal de Sopocachi · La Paz",
      7,
      "VOLUNTARIADO",
      15,
    ),
    activity(
      "activity-3",
      "Practiquemos juntos en comunidad",
      "Jornada de práctica coordinada por el equipo organizador. Revisaremos nuestros acuerdos y la participación de las familias. Los detalles se explicarán durante la actividad. Actividad ficticia de demostración.",
      "centro",
      "Salón vecinal del Centro · La Paz",
      10,
      "SIMULACRO",
      30,
    ),
    activity(
      "activity-4",
      "Una comunidad que se organiza",
      "Buscamos personas que quieran colaborar con el registro de participantes y la preparación de una próxima jornada barrial. Actividad ficticia de demostración.",
      "max-paredes",
      "Sede vecinal de Max Paredes · La Paz",
      13,
      "VOLUNTARIADO",
      20,
    ),
    {
      ...activity(
        "activity-5",
        "Encuentro vecinal de preparación",
        "Encuentro anterior usado para mostrar el registro de asistencia. Actividad ficticia de demostración.",
        "sur",
        "Casa comunal · La Paz",
        -2,
        "TALLER",
        20,
      ),
      status: "CLOSED" as const,
    },
  ];
  const registrations: StoredRegistration[] = [
    {
      id: "reg-1",
      activityId: "activity-1",
      userId: "neighbor-1",
      userName: "Daniela Quispe",
      userEmail: "daniela@example.test",
      status: "REGISTERED",
      registeredAt: shiftedDate(-1),
    },
    {
      id: "reg-2",
      activityId: "activity-1",
      userId: "neighbor-2",
      userName: "Carlos Mamani",
      userEmail: "carlos@example.test",
      status: "REGISTERED",
      registeredAt: shiftedDate(-1),
    },
    {
      id: "reg-3",
      activityId: "activity-2",
      userId: "neighbor-3",
      userName: "Lucía Condori",
      userEmail: "lucia@example.test",
      status: "REGISTERED",
      registeredAt: shiftedDate(-1),
    },
    {
      id: "reg-4",
      activityId: "activity-5",
      userId: "demo-citizen",
      userName: "María René Flores",
      userEmail: "ciudadano@sismopaz.demo",
      status: "ATTENDED",
      registeredAt: shiftedDate(-3),
    },
  ];
  return {
    version: 1,
    zones,
    users,
    checklist,
    progress: { "demo-citizen": ["contacts", "documents", "list"] },
    topics,
    comments,
    activities,
    registrations,
  };
}

function load(): DemoData {
  if (!useMemoryStorage)
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const value = JSON.parse(raw) as DemoData;
        if (
          value.version === 1 &&
          Array.isArray(value.activities) &&
          Array.isArray(value.users)
        ) {
          memoryData = value;
          return value;
        }
      }
    } catch {
      useMemoryStorage = true;
    }
  if (memoryData) return memoryData;
  const value = initialData();
  save(value);
  return value;
}
function save(data: DemoData) {
  memoryData = data;
  if (useMemoryStorage) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    useMemoryStorage = true;
  }
  // Si falla el almacenamiento, la muestra sigue funcionando durante esta pestaña.
}
// Cada pestaña conserva su vista; los datos y el avance por usuario se comparten.
function activeRole(): Role {
  if (tabRole) return tabRole;
  try {
    const role = sessionStorage.getItem(ROLE_STORAGE_KEY);
    if (role === "ADMIN" || role === "CITIZEN") {
      tabRole = role;
      return role;
    }
  } catch {
    /* Si el navegador bloquea sessionStorage, se conserva la vista en memoria. */
  }
  return "CITIZEN";
}
function setActiveRole(role: Role) {
  tabRole = role;
  try {
    sessionStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    /* La vista de esta pestaña sigue disponible aunque no pueda persistirse. */
  }
}
function currentUser(data: DemoData) {
  return data.users.find(
    (user) =>
      user.id === (activeRole() === "ADMIN" ? "demo-admin" : "demo-citizen"),
  )!;
}
function requireAdmin(data: DemoData) {
  if (currentUser(data).role !== "ADMIN")
    throw new Error("Esta acción está reservada para administradores.");
}
function findActivity(data: DemoData, id: string): Activity {
  const found = data.activities.find((activity) => activity.id === id);
  if (!found) throw new Error("La actividad ya no está disponible.");
  return {
    ...found,
    enrolledCount: data.registrations.filter(
      (registration) =>
        registration.activityId === id && registration.status !== "CANCELLED",
    ).length,
  };
}
function registrationWithActivity(
  data: DemoData,
  registration: StoredRegistration,
): Registration {
  return {
    ...registration,
    activity: findActivity(data, registration.activityId),
  };
}

export const demo = {
  getUser(): User {
    return currentUser(load());
  },
  setRole(role: Role): User {
    const data = load();
    setActiveRole(role);
    return currentUser(data);
  },
  zones(): Zone[] {
    return load().zones;
  },
  checklist(): ChecklistItem[] {
    const data = load();
    const progress = data.progress[currentUser(data).id] ?? [];
    return data.checklist.map((item) => ({
      ...item,
      completed: progress.includes(item.id),
    }));
  },
  toggleChecklist(id: string, completed: boolean): ChecklistItem {
    const data = load();
    const user = currentUser(data);
    const item = data.checklist.find((entry) => entry.id === id);
    if (!item) throw new Error("No se encontró la tarea.");
    const ids = new Set(data.progress[user.id] ?? []);
    if (completed) ids.add(id);
    else ids.delete(id);
    data.progress[user.id] = [...ids];
    save(data);
    return { ...item, completed };
  },
  topics(): Topic[] {
    return load().topics;
  },
  topic(id: string): TopicDetail {
    const data = load();
    const topic = data.topics.find((entry) => entry.id === id);
    if (!topic) throw new Error("El tema ya no está disponible.");
    return { ...topic, comments: data.comments[id] ?? [] };
  },
  createTopic(input: TopicInput): Topic {
    const data = load();
    const user = currentUser(data);
    const zone = data.zones.find((entry) => entry.id === input.zoneId);
    if (!zone) throw new Error("Selecciona una zona válida.");
    const topic: Topic = {
      ...input,
      id: crypto.randomUUID(),
      zoneName: zone.name,
      authorId: user.id,
      authorName: user.name,
      createdAt: new Date().toISOString(),
      commentsCount: 0,
    };
    data.topics.unshift(topic);
    save(data);
    return topic;
  },
  comment(id: string, body: string): Comment {
    const data = load();
    const user = currentUser(data);
    const topic = data.topics.find((entry) => entry.id === id);
    if (!topic) throw new Error("El tema ya no está disponible.");
    const comment: Comment = {
      id: crypto.randomUUID(),
      body,
      authorId: user.id,
      authorName: user.name,
      createdAt: new Date().toISOString(),
    };
    data.comments[id] = [...(data.comments[id] ?? []), comment];
    topic.commentsCount += 1;
    save(data);
    return comment;
  },
  deleteTopic(id: string) {
    const data = load();
    requireAdmin(data);
    data.topics = data.topics.filter((topic) => topic.id !== id);
    delete data.comments[id];
    save(data);
  },
  activities(): Activity[] {
    const data = load();
    return data.activities.map((activity) => findActivity(data, activity.id));
  },
  createActivity(input: ActivityInput): Activity {
    const data = load();
    requireAdmin(data);
    const activity: Activity = {
      ...input,
      id: crypto.randomUUID(),
      zoneName: data.zones.find((zone) => zone.id === input.zoneId)?.name ?? "",
      enrolledCount: 0,
      createdAt: new Date().toISOString(),
    };
    data.activities.unshift(activity);
    save(data);
    return activity;
  },
  updateActivity(id: string, input: Partial<ActivityInput>): Activity {
    const data = load();
    requireAdmin(data);
    const activity = findActivity(data, id);
    if (input.capacity !== undefined && input.capacity < activity.enrolledCount)
      throw new Error(
        "Los cupos no pueden ser menores a las inscripciones activas.",
      );
    const updated = {
      ...activity,
      ...input,
      zoneName:
        data.zones.find((zone) => zone.id === (input.zoneId ?? activity.zoneId))
          ?.name ?? activity.zoneName,
    };
    data.activities = data.activities.map((entry) =>
      entry.id === id ? updated : entry,
    );
    save(data);
    return updated;
  },
  myRegistrations(): Registration[] {
    const data = load();
    return data.registrations
      .filter((registration) => registration.userId === currentUser(data).id)
      .map((registration) => registrationWithActivity(data, registration));
  },
  enroll(id: string): Registration {
    const data = load();
    const user = currentUser(data);
    const activity = findActivity(data, id);
    const existing = data.registrations.find(
      (registration) =>
        registration.activityId === id && registration.userId === user.id,
    );
    if (existing && existing.status !== "CANCELLED")
      return registrationWithActivity(data, existing);
    if (
      activity.status !== "OPEN" ||
      new Date(activity.startsAt).getTime() <= Date.now()
    )
      throw new Error("La actividad ya no acepta inscripciones.");
    if (activity.enrolledCount >= activity.capacity)
      throw new Error("Se agotaron los cupos de esta actividad.");
    if (existing) {
      existing.status = "REGISTERED";
      existing.registeredAt = new Date().toISOString();
      save(data);
      return registrationWithActivity(data, existing);
    }
    const registration: StoredRegistration = {
      id: crypto.randomUUID(),
      activityId: id,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      status: "REGISTERED",
      registeredAt: new Date().toISOString(),
    };
    data.registrations.unshift(registration);
    save(data);
    return registrationWithActivity(data, registration);
  },
  cancel(id: string): Registration {
    const data = load();
    const registration = data.registrations.find(
      (entry) =>
        entry.activityId === id && entry.userId === currentUser(data).id,
    );
    if (!registration)
      throw new Error("No tienes una inscripción en esta actividad.");
    if (registration.status === "ATTENDED")
      throw new Error("La asistencia ya fue confirmada por el administrador.");
    registration.status = "CANCELLED";
    save(data);
    return registrationWithActivity(data, registration);
  },
  participants(id: string): Registration[] {
    const data = load();
    requireAdmin(data);
    return data.registrations
      .filter((entry) => entry.activityId === id)
      .map((entry) => registrationWithActivity(data, entry));
  },
  attendance(id: string, status: "ATTENDED" | "REGISTERED"): Registration {
    const data = load();
    requireAdmin(data);
    const registration = data.registrations.find((entry) => entry.id === id);
    if (!registration || registration.status === "CANCELLED")
      throw new Error(
        "Solo puedes registrar asistencia de una inscripción activa.",
      );
    registration.status = status;
    save(data);
    return registrationWithActivity(data, registration);
  },
};
