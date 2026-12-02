"use client";

import { useState } from "react";
import {
  CalendarDays,
  CheckCheck,
  CircleCheck,
  Clock3,
  HeartHandshake,
  LockKeyhole,
  MapPin,
} from "lucide-react";
import { useApp } from "@/features/prevention/lib/app-context";
import {
  dateLabel,
  dayLabel,
  monthLabel,
  registrationLabel,
  timeLabel,
  typeLabel,
} from "@/features/prevention/lib/format";
import { ActivityDialog } from "./activities-section";
import { EmptyState } from "./ui";

export function RegistrationsSection() {
  const { user, registrations, activities, requireUser, goToSection } =
    useApp();
  const [filter, setFilter] = useState<"Próximas" | "Historial" | "Todas">(
    "Próximas",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const upcoming = registrations.filter(
    (entry) =>
      entry.status === "REGISTERED" &&
      entry.activity.status !== "CANCELLED" &&
      new Date(entry.activity.startsAt).getTime() > Date.now(),
  );
  const past = registrations.filter(
    (entry) => !upcoming.some((next) => next.id === entry.id),
  );
  const filtered = (
    filter === "Próximas"
      ? upcoming
      : filter === "Historial"
        ? past
        : registrations
  )
    .slice()
    .sort((a, b) =>
      filter === "Próximas"
        ? a.activity.startsAt.localeCompare(b.activity.startsAt)
        : b.activity.startsAt.localeCompare(a.activity.startsAt),
    );
  // Una inscripción puede referirse a una actividad fuera del lote público más reciente.
  const selected =
    activities.find((entry) => entry.id === selectedId) ??
    registrations.find((entry) => entry.activityId === selectedId)?.activity;
  if (!user)
    return (
      <div className="panel">
        <EmptyState
          icon={LockKeyhole}
          title="Tus actividades, siempre a mano"
          action={
            <button className="button button-orange" onClick={requireUser}>
              Ingresar a mi cuenta
            </button>
          }
        >
          Ingresa para ver tus inscripciones y el registro de tu participación.
        </EmptyState>
      </div>
    );
  return (
    <div className="section-stack">
      <div className="registration-summary">
        <div>
          <div className="stat-icon peach">
            <CalendarDays size={22} />
          </div>
          <span>
            <strong>{upcoming.length}</strong>
            <small>Próximos encuentros</small>
          </span>
        </div>
        <div>
          <div className="stat-icon green">
            <CircleCheck size={22} />
          </div>
          <span>
            <strong>
              {
                registrations.filter((entry) => entry.status === "ATTENDED")
                  .length
              }
            </strong>
            <small>Asistencias confirmadas</small>
          </span>
        </div>
        <div>
          <div className="stat-icon gray">
            <HeartHandshake size={22} />
          </div>
          <span>
            <strong>
              {
                registrations.filter(
                  (entry) =>
                    entry.activity.type === "VOLUNTARIADO" &&
                    entry.status !== "CANCELLED" &&
                    entry.activity.status !== "CANCELLED",
                ).length
              }
            </strong>
            <small>Inscripciones a voluntariado</small>
          </span>
        </div>
      </div>
      <section className="panel registrations-panel">
        <div className="panel-title">
          <div>
            <h2>Mi participación</h2>
            <p>
              Apuntarte guarda tu lugar. La asistencia la confirma el
              administrador.
            </p>
          </div>
          <button
            className="button button-light button-small"
            onClick={() => goToSection("activities")}
          >
            Explorar actividades
          </button>
        </div>
        <div className="filter-tabs registrations-tabs">
          {(["Próximas", "Historial", "Todas"] as const).map((value) => (
            <button
              key={value}
              className={filter === value ? "selected" : ""}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
            >
              {value}
              {value === "Próximas" && (
                <span className="tab-count">{upcoming.length}</span>
              )}
            </button>
          ))}
        </div>
        <div className="registration-list">
          {filtered.length ? (
            filtered.map((registration) => {
              const activity = registration.activity;
              const cancelled =
                registration.status === "CANCELLED" ||
                activity.status === "CANCELLED";
              return (
                <article key={registration.id} className="registration-row">
                  <div
                    className={`calendar-tile calendar-inline${cancelled ? " calendar-muted" : ""}`}
                  >
                    <span>{monthLabel(activity.startsAt)}</span>
                    <strong>{dayLabel(activity.startsAt)}</strong>
                  </div>
                  <div className="registration-info">
                    <div className="topic-tags">
                      <span className="tag tag-muted">
                        {typeLabel[activity.type]}
                      </span>
                      <span
                        className={`tag ${cancelled ? "tag-muted" : registration.status === "ATTENDED" ? "tag-green" : "tag-orange"}`}
                      >
                        {activity.status === "CANCELLED"
                          ? "Actividad cancelada"
                          : registrationLabel[registration.status]}
                      </span>
                    </div>
                    <h3>{activity.title}</h3>
                    <div className="registration-meta">
                      <span>
                        <CalendarDays size={14} />
                        {dateLabel(activity.startsAt)}
                      </span>
                      <span>
                        <Clock3 size={14} />
                        {timeLabel(activity.startsAt)} · BOT
                      </span>
                      <span>
                        <MapPin size={14} />
                        {activity.zoneName}
                      </span>
                    </div>
                  </div>
                  <button
                    className="button button-light button-small"
                    onClick={() => setSelectedId(activity.id)}
                  >
                    Ver detalle
                  </button>
                </article>
              );
            })
          ) : (
            <EmptyState
              icon={CheckCheck}
              title={
                filter === "Próximas"
                  ? "Tu próxima experiencia está por empezar"
                  : "Aún no hay registros en esta vista"
              }
              action={
                <button
                  className="button button-orange"
                  onClick={() => goToSection("activities")}
                >
                  Encontrar una actividad
                </button>
              }
            >
              Explora los encuentros de tu zona y elige dónde quieres
              participar.
            </EmptyState>
          )}
        </div>
      </section>
      {selected && (
        <ActivityDialog
          activity={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
