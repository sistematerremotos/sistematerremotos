"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  CircleCheck,
  Clock3,
  HeartHandshake,
  MapPin,
  Search,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/features/prevention/lib/app-context";
import { api, DEMO_MODE } from "@/features/prevention/lib/api";
import {
  dateLabel,
  dayLabel,
  errorMessage,
  monthLabel,
  registrationBlock,
  timeLabel,
  typeLabel,
} from "@/features/prevention/lib/format";
import type { Activity, ActivityType } from "@/features/prevention/lib/types";
import { EmptyState, FormError, Modal, Spinner } from "./ui";

const activityIcons = {
  TALLER: Users,
  SIMULACRO: ShieldCheck,
  VOLUNTARIADO: HeartHandshake,
};

export function ActivitiesSection() {
  const { activities, zones, registrations } = useApp();
  const [search, setSearch] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [type, setType] = useState<ActivityType | "">("");
  const [showPast, setShowPast] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null,
  );
  const normalizedSearch = search.trim();
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [retryVersion, setRetryVersion] = useState(0);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    key: string;
    source: Activity[] | null;
    items: Activity[];
    error: string | null;
  }>({ key: "", source: null, items: [], error: null });
  const queryKey = JSON.stringify([
    zoneId,
    debouncedSearch,
    type,
    retryVersion,
  ]);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(normalizedSearch), 200);
    return () => clearTimeout(timer);
  }, [normalizedSearch]);
  useEffect(() => {
    if (DEMO_MODE || normalizedSearch !== debouncedSearch) return;
    let active = true;
    setPending(true);
    // La consulta se filtra antes del límite de filas. El estado compartido
    // cambia tras inscribirse o publicar y vuelve a actualizar esta consulta.
    api
      .activities({
        zoneId: zoneId || undefined,
        search: debouncedSearch || undefined,
        type: type || undefined,
      })
      .then((items) => {
        if (active)
          setResult({ key: queryKey, source: activities, items, error: null });
      })
      .catch((err) => {
        if (active)
          setResult({
            key: queryKey,
            source: activities,
            items: [],
            error: errorMessage(err),
          });
      })
      .finally(() => {
        if (active) setPending(false);
      });
    return () => {
      active = false;
    };
  }, [zoneId, debouncedSearch, normalizedSearch, type, activities, queryKey]);
  const loading =
    !DEMO_MODE &&
    (pending ||
      result.key !== queryKey ||
      result.source !== activities ||
      normalizedSearch !== debouncedSearch);
  const listError = !DEMO_MODE && !loading ? result.error : null;
  const source = DEMO_MODE ? activities : loading ? [] : result.items;
  const filtered = source
    .filter(
      (activity) =>
        (!DEMO_MODE ||
          ((!zoneId || activity.zoneId === zoneId) &&
            (!type || activity.type === type) &&
            `${activity.title} ${activity.description}`
              .toLocaleLowerCase()
              .includes(normalizedSearch.toLocaleLowerCase()))) &&
        (showPast ||
          (activity.status !== "CANCELLED" &&
            new Date(activity.startsAt).getTime() > Date.now())),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  // Conservar el objeto elegido permite abrir actividades fuera del listado
  // global de 200 filas; después de una mutación se toma su versión actualizada.
  const selected = selectedActivity
    ? (source.find((entry) => entry.id === selectedActivity.id) ??
      registrations.find((entry) => entry.activityId === selectedActivity.id)
        ?.activity ??
      activities.find((entry) => entry.id === selectedActivity.id) ??
      selectedActivity)
    : null;
  return (
    <div className="section-stack">
      <div className="activities-intro">
        <div>
          <span className="hero-label">
            <span className="small-orange-line" />
            PARTICIPAR TAMBIÉN ES PREVENIR
          </span>
          <h2>Tu comunidad tiene un lugar para ti.</h2>
          <p>
            Encuentros para aprender juntos y oportunidades para colaborar en tu
            zona.
          </p>
        </div>
        <div className="intro-symbol">
          <HeartHandshake size={65} strokeWidth={1.2} />
        </div>
      </div>
      <div className="panel activity-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input
            aria-label="Buscar actividades"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar una actividad…"
          />
        </div>
        <div className="select-field">
          <MapPin size={17} />
          <select
            aria-label="Filtrar actividades por zona"
            value={zoneId}
            onChange={(event) => setZoneId(event.target.value)}
          >
            <option value="">Todas las zonas</option>
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
              </option>
            ))}
          </select>
        </div>
        <select
          className="type-select"
          aria-label="Filtrar por tipo de actividad"
          value={type}
          onChange={(event) => setType(event.target.value as ActivityType | "")}
        >
          <option value="">Todos los tipos</option>
          <option value="TALLER">Talleres</option>
          <option value="SIMULACRO">Simulacros</option>
          <option value="VOLUNTARIADO">Voluntariado</option>
        </select>
      </div>
      <div className="results-line">
        <span>
          {loading ? (
            "Buscando actividades…"
          ) : (
            <>
              <strong>{filtered.length}</strong>{" "}
              {filtered.length === 1
                ? "actividad disponible"
                : "actividades disponibles"}
            </>
          )}
        </span>
        <label className="inline-checkbox">
          <input
            type="checkbox"
            checked={showPast}
            onChange={(event) => setShowPast(event.target.checked)}
          />
          Mostrar anteriores y canceladas
        </label>
      </div>
      <div className="activity-grid">
        {loading ? (
          <div className="panel empty-grid">
            <div className="dialog-loading">
              <Spinner label="Buscando actividades…" />
            </div>
          </div>
        ) : listError ? (
          <div className="panel empty-grid">
            <div className="dialog-loading">
              <FormError message={listError} />
              <button
                className="button button-light button-small"
                onClick={() => setRetryVersion((version) => version + 1)}
              >
                Reintentar
              </button>
            </div>
          </div>
        ) : filtered.length ? (
          filtered.map((activity) => (
            <ActivityCard
              key={activity.id}
              activity={activity}
              enrolled={registrations.some(
                (registration) =>
                  registration.activityId === activity.id &&
                  registration.status !== "CANCELLED",
              )}
              onOpen={() => setSelectedActivity(activity)}
            />
          ))
        ) : (
          <div className="panel empty-grid">
            <EmptyState
              icon={CalendarDays}
              title="No encontramos actividades con estos filtros"
            >
              Prueba otra zona o vuelve pronto para conocer los próximos
              encuentros.
            </EmptyState>
          </div>
        )}
      </div>
      <div className="content-footnote">
        <ShieldCheck size={16} />
        <span>
          Las actividades de esta cartelera son publicadas por los
          administradores del sistema.
        </span>
      </div>
      {selected && (
        <ActivityDialog
          activity={selected}
          onClose={() => setSelectedActivity(null)}
        />
      )}
    </div>
  );
}

export function ActivityCard({
  activity,
  onOpen,
  enrolled = false,
}: {
  activity: Activity;
  onOpen: () => void;
  enrolled?: boolean;
}) {
  const Icon = activityIcons[activity.type];
  const block = registrationBlock(activity);
  return (
    <article className="panel activity-card">
      <div className={`activity-cover cover-${activity.type.toLowerCase()}`}>
        <div className="calendar-tile">
          <span>{monthLabel(activity.startsAt)}</span>
          <strong>{dayLabel(activity.startsAt)}</strong>
        </div>
        <span className="cover-word">
          {activity.type === "TALLER"
            ? "APRENDEMOS"
            : activity.type === "SIMULACRO"
              ? "PRACTICAMOS"
              : "COLABORAMOS"}
          <small>EN COMUNIDAD</small>
        </span>
        <Icon className="cover-icon" size={92} strokeWidth={0.95} />
        <div className="cover-circle" />
      </div>
      <div className="activity-card-body">
        <div className="activity-card-tags">
          <span
            className={`tag ${activity.type === "VOLUNTARIADO" ? "tag-green" : "tag-orange"}`}
          >
            {typeLabel[activity.type]}
          </span>
          {enrolled && (
            <span className="tag tag-enrolled">
              <Check size={12} />
              Inscrito
            </span>
          )}
        </div>
        <h3>{activity.title}</h3>
        <p className="activity-description">{activity.description}</p>
        <div className="event-meta">
          <span>
            <MapPin size={16} />
            {activity.zoneName} · La Paz
          </span>
          <span>
            <Clock3 size={16} />
            {timeLabel(activity.startsAt)} – {timeLabel(activity.endsAt)} · BOT
          </span>
          <span>
            <Users size={16} />
            {activity.enrolledCount} de {activity.capacity} personas inscritas
          </span>
        </div>
        <div className="capacity-track">
          <span
            style={{
              width: `${Math.min((activity.enrolledCount / activity.capacity) * 100, 100)}%`,
            }}
          />
        </div>
        <div className="activity-card-bottom">
          <span className={block ? "muted" : "available-label"}>
            {block ??
              `${activity.capacity - activity.enrolledCount} cupos disponibles`}
          </span>
          <button className="button button-dark button-full" onClick={onOpen}>
            {enrolled ? "Ver mi participación" : "Ver actividad"}
          </button>
        </div>
      </div>
    </article>
  );
}

export function ActivityDialog({
  activity,
  onClose,
}: {
  activity: Activity;
  onClose: () => void;
}) {
  const Icon = activityIcons[activity.type];
  return (
    <Modal title="Detalle de la actividad" onClose={onClose} wide>
      <div className="activity-detail-heading">
        <div className="detail-activity-icon">
          <Icon size={32} strokeWidth={1.5} />
        </div>
        <span
          className={`tag ${activity.type === "VOLUNTARIADO" ? "tag-green" : "tag-orange"}`}
        >
          {typeLabel[activity.type]}
        </span>
      </div>
      <h3 className="detail-title">{activity.title}</h3>
      <p className="detail-body">{activity.description}</p>
      <div className="activity-detail-grid">
        <div>
          <CalendarDays size={20} />
          <span>
            <small>Fecha y horario</small>
            <strong>{dateLabel(activity.startsAt)}</strong>
            <span>
              {timeLabel(activity.startsAt)} – {timeLabel(activity.endsAt)} ·
              hora de Bolivia
            </span>
          </span>
        </div>
        <div>
          <MapPin size={20} />
          <span>
            <small>Lugar de encuentro</small>
            <strong>{activity.location}</strong>
            <span>{activity.zoneName} · La Paz</span>
          </span>
        </div>
        <div>
          <Users size={20} />
          <span>
            <small>Participación</small>
            <strong>
              {activity.enrolledCount} de {activity.capacity} inscritos
            </strong>
            <span>
              {Math.max(activity.capacity - activity.enrolledCount, 0)} cupos
              disponibles
            </span>
          </span>
        </div>
        <div>
          <ShieldCheck size={20} />
          <span>
            <small>Organiza</small>
            <strong>Equipo SismoPaz</strong>
            <span>Publicación de administración</span>
          </span>
        </div>
      </div>
      {activity.type === "VOLUNTARIADO" && (
        <div className="volunteer-note">
          <HeartHandshake size={19} />
          <p>
            Esta inscripción registra tu colaboración en esta actividad. Puedes
            consultar tu participación en “Mis inscripciones”.
          </p>
        </div>
      )}
      <ActivityActions activity={activity} />
    </Modal>
  );
}

/** La UI evita dobles clics; NestJS comprueba otra vez usuario, cupos y estado dentro de una transacción. */
export function ActivityActions({ activity }: { activity: Activity }) {
  const { registrations, requireUser, refresh, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const registration = registrations.find(
    (entry) => entry.activityId === activity.id && entry.status !== "CANCELLED",
  );
  const block = registrationBlock(activity);
  const isPast = new Date(activity.startsAt).getTime() <= Date.now();
  const perform = async (cancel: boolean) => {
    if (!requireUser()) return;
    setBusy(true);
    try {
      if (cancel) await api.cancel(activity.id);
      else await api.enroll(activity.id);
      await refresh();
      setConfirmCancel(false);
      notify(
        cancel
          ? "Cancelaste tu inscripción. El cupo vuelve a estar disponible."
          : "¡Tu inscripción quedó registrada! La encontrarás en Mis inscripciones.",
      );
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="activity-actions">
      {activity.status === "CANCELLED" ? (
        <div className="enrollment-status cancelled">
          <X size={19} />
          <span>El equipo organizador canceló esta actividad.</span>
        </div>
      ) : registration ? (
        <>
          <div className="enrollment-status">
            <CircleCheck size={21} />
            <div>
              <strong>
                {registration.status === "ATTENDED"
                  ? "Tu asistencia está confirmada"
                  : "Ya tienes tu lugar en esta actividad"}
              </strong>
              <span>
                {registration.status === "ATTENDED"
                  ? "El administrador registró tu participación."
                  : "La inscripción está guardada en tu cuenta."}
              </span>
            </div>
          </div>
          {registration.status === "REGISTERED" &&
            !isPast &&
            (confirmCancel ? (
              <div className="cancel-confirmation">
                <p>¿Quieres cancelar tu inscripción y liberar el cupo?</p>
                <div>
                  <button
                    className="button button-light button-small"
                    disabled={busy}
                    onClick={() => setConfirmCancel(false)}
                  >
                    Conservar inscripción
                  </button>
                  <button
                    className="button button-danger button-small"
                    disabled={busy}
                    onClick={() => void perform(true)}
                  >
                    {busy ? <Spinner label="Cancelando…" /> : "Sí, cancelar"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="text-button muted"
                onClick={() => setConfirmCancel(true)}
              >
                Cancelar mi inscripción
              </button>
            ))}
        </>
      ) : (
        <>
          <button
            className="button button-orange button-full"
            disabled={busy || Boolean(block)}
            onClick={() => void perform(false)}
          >
            {busy ? (
              <Spinner label="Guardando inscripción…" />
            ) : (
              <>
                <Ticket size={18} />
                {block ??
                  (activity.type === "VOLUNTARIADO"
                    ? "Inscribirme como voluntario"
                    : "Quiero participar")}
              </>
            )}
          </button>
          {!block && (
            <small className="enrollment-note">
              Tu inscripción se guardará en tu cuenta de SismoPaz.
            </small>
          )}
        </>
      )}
    </div>
  );
}
