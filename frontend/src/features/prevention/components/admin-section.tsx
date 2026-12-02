"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  CircleCheck,
  ClipboardList,
  Edit3,
  MapPin,
  Plus,
  Search,
  Settings2,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/features/prevention/lib/app-context";
import { api } from "@/features/prevention/lib/api";
import {
  dateLabel,
  errorMessage,
  initials,
  registrationLabel,
  shortDate,
  timeLabel,
  typeLabel,
} from "@/features/prevention/lib/format";
import type {
  Activity,
  ActivityInput,
  ActivityStatus,
  ActivityType,
  Registration,
} from "@/features/prevention/lib/types";
import { EmptyState, Field, FormError, Modal, Spinner } from "./ui";

export function AdminSection() {
  const { activities, refresh, notify } = useApp();
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Activity | "new" | null>(null);
  const [participantsId, setParticipantsId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const filtered = [...activities]
    .filter((activity) =>
      `${activity.title} ${activity.zoneName}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const participantsActivity = activities.find(
    (activity) => activity.id === participantsId,
  );
  const cancelActivity = activities.find(
    (activity) => activity.id === cancelId,
  );
  return (
    <div className="section-stack">
      <div className="admin-summary">
        <div>
          <div className="stat-icon peach">
            <CalendarDays size={22} />
          </div>
          <span>
            <strong>{activities.length}</strong>
            <small>Actividades publicadas</small>
          </span>
        </div>
        <div>
          <div className="stat-icon gray">
            <Users size={22} />
          </div>
          <span>
            <strong>
              {activities.reduce(
                (total, activity) => total + activity.enrolledCount,
                0,
              )}
            </strong>
            <small>Inscripciones activas en actividades</small>
          </span>
        </div>
        <div>
          <div className="stat-icon green">
            <CircleCheck size={22} />
          </div>
          <span>
            <strong>
              {
                activities.filter(
                  (activity) =>
                    activity.status === "OPEN" &&
                    new Date(activity.startsAt).getTime() > Date.now(),
                ).length
              }
            </strong>
            <small>Convocatorias abiertas</small>
          </span>
        </div>
      </div>
      <section className="panel admin-panel">
        <div className="panel-title">
          <div>
            <h2>Cartelera de la comunidad</h2>
            <p>
              Solo las cuentas administradoras pueden publicar y gestionar
              actividades.
            </p>
          </div>
          <button
            className="button button-orange"
            onClick={() => setEditor("new")}
          >
            <Plus size={18} />
            Publicar actividad
          </button>
        </div>
        <div className="toolbar">
          <div className="search-field">
            <Search size={18} />
            <input
              aria-label="Buscar actividades para administrar"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por actividad o zona…"
            />
          </div>
        </div>
        <div className="table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Actividad</th>
                <th>Fecha y zona</th>
                <th>Inscritos</th>
                <th>Estado</th>
                <th>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((activity) => (
                <tr key={activity.id}>
                  <td>
                    <span className="table-activity-type">
                      {typeLabel[activity.type]}
                    </span>
                    <strong className="table-activity-name">
                      {activity.title}
                    </strong>
                  </td>
                  <td>
                    <span>{dateLabel(activity.startsAt)}</span>
                    <small>
                      <MapPin size={12} />
                      {activity.zoneName}
                    </small>
                  </td>
                  <td>
                    <strong>{activity.enrolledCount}</strong>
                    <span className="muted"> / {activity.capacity}</span>
                  </td>
                  <td>
                    <span
                      className={`tag ${activity.status === "OPEN" ? "tag-green" : "tag-muted"}`}
                    >
                      {activity.status === "CANCELLED"
                        ? "Cancelada"
                        : activity.status === "CLOSED"
                          ? "Cerrada"
                          : new Date(activity.startsAt).getTime() <= Date.now()
                            ? "Iniciada"
                            : "Abierta"}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="button button-light button-small"
                        onClick={() => setParticipantsId(activity.id)}
                      >
                        <Users size={15} />
                        Inscritos
                      </button>
                      <button
                        className="icon-button"
                        title="Editar actividad"
                        aria-label={`Editar ${activity.title}`}
                        onClick={() => setEditor(activity)}
                      >
                        <Edit3 size={17} />
                      </button>
                      {activity.status !== "CANCELLED" && (
                        <button
                          className="icon-button danger-text"
                          title="Cancelar actividad"
                          aria-label={`Cancelar ${activity.title}`}
                          onClick={() => setCancelId(activity.id)}
                        >
                          <X size={17} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <EmptyState
              icon={ClipboardList}
              title="No hay actividades en esta vista"
            >
              Publica el primer encuentro o cambia tu búsqueda.
            </EmptyState>
          )}
        </div>
      </section>
      <div className="content-footnote">
        <Settings2 size={16} />
        <span>
          Cancelar una actividad conserva el historial de inscripciones. La
          asistencia se registra por separado.
        </span>
      </div>
      {editor && (
        <ActivityEditor
          activity={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
        />
      )}
      {participantsActivity && (
        <ParticipantsDialog
          activity={participantsActivity}
          onClose={() => setParticipantsId(null)}
        />
      )}
      {cancelActivity && (
        <Modal title="Cancelar actividad" onClose={() => setCancelId(null)}>
          <div className="confirm-icon">
            <CalendarDays size={28} />
          </div>
          <h3 className="confirm-title">{cancelActivity.title}</h3>
          <p className="dialog-intro">
            La actividad aparecerá como cancelada y dejará de aceptar
            inscripciones. Se conservará la lista de personas que se apuntaron.
          </p>
          <div className="dialog-actions">
            <button
              className="button button-light"
              onClick={() => setCancelId(null)}
              disabled={busy}
            >
              Conservar actividad
            </button>
            <button
              className="button button-danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.updateActivity(cancelActivity.id, {
                    status: "CANCELLED",
                  });
                  await refresh();
                  setCancelId(null);
                  notify(
                    "La actividad fue cancelada. Se conservó el registro de inscritos.",
                  );
                } catch (err) {
                  notify(errorMessage(err), "error");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? <Spinner label="Guardando…" /> : "Sí, cancelar actividad"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// datetime-local no lleva zona horaria. Se interpreta siempre como hora de Bolivia (UTC−04).
function boliviaInput(date: string) {
  return new Date(new Date(date).getTime() - 4 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);
}
function boliviaISO(value: string) {
  return new Date(`${value}-04:00`).toISOString();
}

function ActivityEditor({
  activity,
  onClose,
}: {
  activity?: Activity;
  onClose: () => void;
}) {
  const { zones, user, refresh, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={activity ? "Editar actividad" : "Publicar una actividad"}
      onClose={onClose}
      wide
    >
      <p className="dialog-intro">
        Define el encuentro y la forma de participar. Todos los horarios se
        muestran en hora de Bolivia.
      </p>
      <form
        className="form-stack"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError(null);
          const values = new FormData(event.currentTarget);
          try {
            const startValue = String(values.get("startsAt"));
            const endValue = String(values.get("endsAt"));
            const startChanged =
              !activity || startValue !== boliviaInput(activity.startsAt);
            const endChanged =
              !activity || endValue !== boliviaInput(activity.endsAt);
            // Comparar el valor visible preserva segundos y diferencias equivalentes de formato ISO.
            const input: ActivityInput = {
              title: String(values.get("title")).trim(),
              description: String(values.get("description")).trim(),
              zoneId: String(values.get("zoneId")),
              location: String(values.get("location")).trim(),
              startsAt: startChanged
                ? boliviaISO(startValue)
                : activity!.startsAt,
              endsAt: endChanged ? boliviaISO(endValue) : activity!.endsAt,
              type: String(values.get("type")) as ActivityType,
              capacity: Number(values.get("capacity")),
              status: String(values.get("status")) as ActivityStatus,
            };
            if (
              new Date(input.endsAt).getTime() <=
              new Date(input.startsAt).getTime()
            )
              throw new Error(
                "La hora de finalización debe ser posterior al inicio.",
              );
            if (
              startChanged &&
              new Date(input.startsAt).getTime() <= Date.now()
            )
              throw new Error("Elige una fecha de inicio futura.");
            if (activity) {
              // En una edición se envían solo los campos modificados, preservando el historial.
              const changes = Object.fromEntries(
                Object.entries(input).filter(
                  ([key, value]) => value !== activity[key as keyof Activity],
                ),
              ) as Partial<ActivityInput>;
              if (Object.keys(changes).length)
                await api.updateActivity(activity.id, changes);
            } else await api.createActivity(input);
            await refresh();
            notify(
              activity
                ? "Los cambios quedaron guardados."
                : "La actividad ya está publicada para la comunidad.",
            );
            onClose();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Título de la actividad">
          <input
            name="title"
            defaultValue={activity?.title}
            minLength={5}
            maxLength={160}
            required
            placeholder="Por ejemplo: Taller de preparación en familia"
          />
        </Field>
        <Field label="Descripción">
          <textarea
            name="description"
            defaultValue={activity?.description}
            minLength={10}
            maxLength={5000}
            required
            rows={4}
            placeholder="Explica qué harán, a quiénes está dirigido y qué deben saber los participantes."
          />
        </Field>
        <div className="form-grid">
          <Field label="Tipo de actividad">
            <select name="type" defaultValue={activity?.type ?? "TALLER"}>
              <option value="TALLER">Taller</option>
              <option value="SIMULACRO">Simulacro</option>
              <option value="VOLUNTARIADO">Voluntariado</option>
            </select>
          </Field>
          <Field label="Zona o macrodistrito">
            <select
              name="zoneId"
              required
              defaultValue={activity?.zoneId ?? user?.zoneId ?? ""}
            >
              <option value="" disabled>
                Selecciona una zona
              </option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Lugar de encuentro">
          <input
            name="location"
            defaultValue={activity?.location}
            required
            minLength={3}
            maxLength={240}
            placeholder="Nombre del lugar y dirección de referencia"
          />
        </Field>
        <div className="form-grid">
          <Field label="Inicio · hora de Bolivia">
            <input
              name="startsAt"
              type="datetime-local"
              defaultValue={
                activity ? boliviaInput(activity.startsAt) : undefined
              }
              required
            />
          </Field>
          <Field label="Finalización · hora de Bolivia">
            <input
              name="endsAt"
              type="datetime-local"
              defaultValue={
                activity ? boliviaInput(activity.endsAt) : undefined
              }
              required
            />
          </Field>
        </div>
        <div className="form-grid">
          <Field
            label="Cupos disponibles"
            hint={
              activity
                ? `${activity.enrolledCount} personas con inscripción activa.`
                : "Número máximo de participantes."
            }
          >
            <input
              name="capacity"
              type="number"
              required
              min={Math.max(activity?.enrolledCount ?? 1, 1)}
              max={10000}
              defaultValue={activity?.capacity ?? 25}
            />
          </Field>
          <Field label="Estado de inscripciones">
            <select name="status" defaultValue={activity?.status ?? "OPEN"}>
              <option value="OPEN">Abiertas</option>
              <option value="CLOSED">Cerradas</option>
              {activity && (
                <option value="CANCELLED">Actividad cancelada</option>
              )}
            </select>
          </Field>
        </div>
        <FormError message={error} />
        <div className="dialog-actions">
          <button
            className="button button-light"
            onClick={onClose}
            type="button"
            disabled={busy}
          >
            Cancelar
          </button>
          <button
            className="button button-orange"
            type="submit"
            disabled={busy}
          >
            {busy ? (
              <Spinner label="Guardando…" />
            ) : (
              <>
                <Check size={17} />
                {activity ? "Guardar cambios" : "Publicar actividad"}
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ParticipantsDialog({
  activity,
  onClose,
}: {
  activity: Activity;
  onClose: () => void;
}) {
  const { refresh, notify } = useApp();
  const [participants, setParticipants] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    api
      .participants(activity.id)
      .then((value) => {
        if (active) setParticipants(value);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activity.id]);
  const filtered = participants.filter((entry) =>
    `${entry.userName} ${entry.userEmail}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  return (
    <Modal title="Inscripciones y asistencia" onClose={onClose} wide>
      <span className="tag tag-orange">{typeLabel[activity.type]}</span>
      <h3 className="detail-title">{activity.title}</h3>
      <p className="participant-activity-date">
        <CalendarDays size={15} />
        {dateLabel(activity.startsAt)} · {timeLabel(activity.startsAt)} BOT
        <span>·</span>
        {activity.zoneName}
      </p>
      <div className="roster-summary">
        <span>
          <strong>
            {
              participants.filter((entry) => entry.status !== "CANCELLED")
                .length
            }
          </strong>{" "}
          inscripciones activas
        </span>
        <span>
          <strong>
            {participants.filter((entry) => entry.status === "ATTENDED").length}
          </strong>{" "}
          asistencias confirmadas
        </span>
      </div>
      <p className="attendance-hint">
        Confirma la asistencia cuando verifiques la participación de la persona
        en la actividad.
      </p>
      <div className="search-field roster-search">
        <Search size={18} />
        <input
          aria-label="Buscar participante"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por nombre o correo…"
        />
      </div>
      <FormError message={error} />
      {loading ? (
        <div className="dialog-loading">
          <Spinner label="Cargando inscritos…" />
        </div>
      ) : (
        <div className="participants-list">
          {filtered.length ? (
            filtered.map((entry) => (
              <div className="participant-row" key={entry.id}>
                <div className="avatar">{initials(entry.userName)}</div>
                <div className="participant-name">
                  <strong>{entry.userName}</strong>
                  <span>{entry.userEmail}</span>
                  <small>Inscripción: {shortDate(entry.registeredAt)}</small>
                </div>
                <div className="participant-state">
                  <span
                    className={`tag ${entry.status === "ATTENDED" ? "tag-green" : entry.status === "CANCELLED" ? "tag-muted" : "tag-orange"}`}
                  >
                    {registrationLabel[entry.status]}
                  </span>
                  {entry.status !== "CANCELLED" &&
                    activity.status !== "CANCELLED" && (
                      <button
                        className="text-button"
                        disabled={busyId !== null}
                        onClick={async () => {
                          setBusyId(entry.id);
                          setError(null);
                          try {
                            await api.attendance(
                              entry.id,
                              entry.status === "ATTENDED"
                                ? "REGISTERED"
                                : "ATTENDED",
                            );
                            setParticipants(
                              await api.participants(activity.id),
                            );
                            await refresh();
                            notify(
                              entry.status === "ATTENDED"
                                ? "Se retiró la marca de asistencia."
                                : "La asistencia quedó confirmada.",
                            );
                          } catch (err) {
                            setError(errorMessage(err));
                          } finally {
                            setBusyId(null);
                          }
                        }}
                      >
                        {busyId === entry.id ? (
                          <Spinner label="Guardando…" />
                        ) : entry.status === "ATTENDED" ? (
                          "Retirar marca"
                        ) : (
                          "Confirmar asistencia"
                        )}
                      </button>
                    )}
                </div>
              </div>
            ))
          ) : (
            <EmptyState icon={Users} title="No hay participantes en esta vista">
              Las inscripciones aparecerán aquí cuando la comunidad se apunte.
            </EmptyState>
          )}
        </div>
      )}
    </Modal>
  );
}
