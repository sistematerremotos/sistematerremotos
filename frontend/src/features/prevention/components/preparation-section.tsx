"use client";

import { useState } from "react";
import {
  CalendarDays,
  Check,
  CircleCheck,
  ClipboardCheck,
  HeartHandshake,
  Home,
  Lightbulb,
  LockKeyhole,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Users,
} from "lucide-react";
import { useApp } from "@/features/prevention/lib/app-context";
import { api } from "@/features/prevention/lib/api";
import {
  dateLabel,
  errorMessage,
  typeLabel,
} from "@/features/prevention/lib/format";
import type { ChecklistCategory } from "@/features/prevention/lib/types";
import { EmptyState } from "./ui";

const categoryIcons = { Hogar: Home, Familia: Users, Mochila: PackageCheck };

export function PreparationSection() {
  // Los accesos rápidos desplazan al bloque del mismo módulo sin ocultar el resto.
  const {
    user,
    checklist,
    activities,
    registrations,
    goToSection,
    requireUser,
    refresh,
    notify,
  } = useApp();
  const [category, setCategory] = useState<ChecklistCategory | "Todas">(
    "Todas",
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const completed = checklist.filter((item) => item.completed).length;
  const percent = checklist.length
    ? Math.round((completed / checklist.length) * 100)
    : 0;
  const nextActivity = [...activities]
    .filter(
      (activity) =>
        activity.status === "OPEN" &&
        new Date(activity.startsAt).getTime() > Date.now(),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const upcoming = activities.filter(
    (activity) =>
      activity.status === "OPEN" &&
      new Date(activity.startsAt).getTime() > Date.now(),
  ).length;
  const activeRegistrations = registrations.filter(
    (registration) =>
      registration.status === "REGISTERED" &&
      registration.activity.status !== "CANCELLED" &&
      new Date(registration.activity.startsAt).getTime() > Date.now(),
  ).length;

  return (
    <div className="section-stack">
      <section className="preparation-hero">
        <div className="hero-copy">
          <span className="hero-label">
            <span className="small-orange-line" />
            TU PLAN EMPIEZA HOY
          </span>
          <h2>
            Pequeños pasos.
            <br />
            <span>Una comunidad más preparada.</span>
          </h2>
          <p>
            Organiza lo que falta, involucra a tu familia y avanza a tu ritmo.
            Tu preparación es un proceso compartido.
          </p>
          <div className="hero-tags">
            <span>
              <Check size={14} />A tu ritmo
            </span>
            <span>
              <Check size={14} />
              Con tu familia
            </span>
            <span>
              <Check size={14} />
              En comunidad
            </span>
          </div>
        </div>
        <div className="hero-progress">
          <div
            className="progress-ring"
            style={{ "--progress": `${percent}%` } as React.CSSProperties}
          >
            <div>
              <ClipboardCheck size={24} strokeWidth={1.6} />
              <strong>
                {completed}
                <span>/{checklist.length || "—"}</span>
              </strong>
              <small>tareas completadas</small>
            </div>
          </div>
          <span className="progress-caption">
            {!user
              ? "Ingresa para guardar tu avance"
              : percent === 100
                ? "¡Completaste tu lista!"
                : "Cada tarea es un paso más"}
          </span>
        </div>
      </section>
      <div className="quick-stats">
        <div>
          <div className="stat-icon peach">
            <ClipboardCheck size={20} />
          </div>
          <span>
            <strong>
              {completed} de {checklist.length || "—"}
            </strong>
            <small>Tareas completadas</small>
          </span>
        </div>
        <div>
          <div className="stat-icon gray">
            <CalendarDays size={20} />
          </div>
          <span>
            <strong>{upcoming} actividades</strong>
            <small>Para aprender y participar</small>
          </span>
        </div>
        <div>
          <div className="stat-icon green">
            <HeartHandshake size={20} />
          </div>
          <span>
            <strong>
              {activeRegistrations}{" "}
              {activeRegistrations === 1 ? "inscripción" : "inscripciones"}
            </strong>
            <small>Mis próximos encuentros</small>
          </span>
        </div>
      </div>
      <div className="preparation-grid">
        <section className="panel checklist-panel">
          <div className="panel-title">
            <div>
              <h2>Mi checklist de preparación</h2>
              <p>Marca las tareas que ya conversaste o completaste.</p>
            </div>
            <span className="tag tag-muted">PERSONAL</span>
          </div>
          {user ? (
            <>
              <div className="checklist-progress">
                <div>
                  <span>Tu avance</span>
                  <strong>{percent}% de la lista</strong>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label="Tareas completadas"
                  aria-valuenow={completed}
                  aria-valuemin={0}
                  aria-valuemax={checklist.length}
                >
                  <span style={{ width: `${percent}%` }} />
                </div>
              </div>
              <div className="filter-tabs" aria-label="Filtrar tareas">
                {(["Todas", "Familia", "Hogar", "Mochila"] as const).map(
                  (value) => (
                    <button
                      key={value}
                      className={category === value ? "selected" : ""}
                      onClick={() => setCategory(value)}
                      aria-pressed={category === value}
                    >
                      {value}
                    </button>
                  ),
                )}
              </div>
              <div className="checklist-items">
                {checklist
                  .filter(
                    (item) =>
                      category === "Todas" || item.category === category,
                  )
                  .map((item) => {
                    const Icon = categoryIcons[item.category];
                    return (
                      <label
                        className={`checklist-item${item.completed ? " completed" : ""}`}
                        key={item.id}
                      >
                        <input
                          type="checkbox"
                          checked={item.completed}
                          disabled={busyId !== null}
                          onChange={async () => {
                            setBusyId(item.id);
                            try {
                              await api.toggleChecklist(
                                item.id,
                                !item.completed,
                              );
                              await refresh();
                            } catch (err) {
                              notify(errorMessage(err), "error");
                            } finally {
                              setBusyId(null);
                            }
                          }}
                        />
                        <span className="custom-checkbox">
                          {item.completed && (
                            <Check size={15} strokeWidth={3} />
                          )}
                        </span>
                        <span className="checklist-text">
                          <strong>{item.title}</strong>
                          <span>{item.description}</span>
                          <small>
                            <Icon size={12} />
                            {item.category}
                          </small>
                        </span>
                        {busyId === item.id && (
                          <span className="saving-dot" aria-label="Guardando" />
                        )}
                      </label>
                    );
                  })}
              </div>
              <div className="checklist-note">
                <Lightbulb size={16} />
                <p>
                  El avance refleja tareas completadas. Revisa tus acuerdos
                  cuando cambien las necesidades de tu familia.
                </p>
              </div>
            </>
          ) : (
            <EmptyState
              icon={LockKeyhole}
              title="Tu preparación tiene su propio espacio"
              action={
                <button className="button button-orange" onClick={requireUser}>
                  Ingresar para comenzar
                </button>
              }
            >
              Guarda tus pendientes y retoma tu checklist cuando quieras.
            </EmptyState>
          )}
        </section>
        <aside className="preparation-aside">
          <div className="panel upcoming-card">
            <div className="aside-heading">
              <CalendarDays size={18} />
              <span>PRÓXIMO ENCUENTRO</span>
            </div>
            {nextActivity ? (
              <>
                <span className="tag tag-orange">
                  {typeLabel[nextActivity.type]}
                </span>
                <h3>{nextActivity.title}</h3>
                <div className="event-meta">
                  <span>
                    <CalendarDays size={16} />
                    {dateLabel(nextActivity.startsAt)}
                  </span>
                  <span>
                    <MapPin size={16} />
                    {nextActivity.zoneName} · La Paz
                  </span>
                </div>
                <div className="event-participants">
                  <div className="mini-avatars">
                    <span>D</span>
                    <span>C</span>
                    <span>+</span>
                  </div>
                  <p>
                    <strong>{nextActivity.enrolledCount} personas</strong>
                    <br />
                    ya se apuntaron
                  </p>
                </div>
                <button
                  className="button button-dark button-full"
                  onClick={() => goToSection("activities")}
                >
                  Ver actividades
                </button>
              </>
            ) : (
              <p className="muted">
                Pronto encontrarás nuevas actividades para participar.
              </p>
            )}
          </div>
          <div className="community-callout">
            <div className="callout-icon">
              <MessageSquareText size={24} strokeWidth={1.5} />
            </div>
            <h3>Tu voz también prepara.</h3>
            <p>
              Comparte una idea, resuelve una duda y conoce a quienes se
              organizan cerca de ti.
            </p>
            <button
              className="text-button"
              onClick={() => goToSection("forum")}
            >
              Visitar el foro ciudadano
            </button>
          </div>
          <div className="small-assurance">
            <CircleCheck size={18} />
            <span>Tu checklist se guarda de forma personal.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
