"use client";

import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  FlaskConical,
  LogIn,
  LogOut,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import { AppProvider, useApp } from "@/features/prevention/lib/app-context";
import { CONFIGURED, DEMO_MODE } from "@/features/prevention/lib/api";
import { PREVENTION_SECTION_IDS } from "@/features/prevention/lib/navigation";
import type { Section } from "@/features/prevention/lib/types";
import { PreparationSection } from "@/features/prevention/components/preparation-section";
import { ForumSection } from "@/features/prevention/components/forum-section";
import { ActivitiesSection } from "@/features/prevention/components/activities-section";
import { RegistrationsSection } from "@/features/prevention/components/registrations-section";
import { AdminSection } from "@/features/prevention/components/admin-section";
import { AuthDialog } from "@/features/prevention/components/auth-dialog";
import { Spinner } from "@/features/prevention/components/ui";
import "./prevention.css";

export interface PreventionModuleProps {
  /** Ocultar si el portal anfitrión ya muestra los controles de su sesión. */
  showSessionControls?: boolean;
}

/**
 * Punto de integración: insertar <PreventionModule /> en la pestaña de Prevención
 * del portal existente. No crea menú lateral, encabezado fijo ni rutas internas.
 * Su proveedor conecta todos los bloques a la misma sesión y a la API NestJS.
 */
export function PreventionModule(props: PreventionModuleProps) {
  return (
    <AppProvider>
      <PreventionContent {...props} />
    </AppProvider>
  );
}

const shortcuts: { section: Section; label: string }[] = [
  { section: "preparation", label: "Mi checklist" },
  { section: "forum", label: "Foro ciudadano" },
  { section: "activities", label: "Actividades" },
  { section: "registrations", label: "Mis inscripciones" },
];

/** Para un anfitrión que ya envuelve su contenido con AppProvider. */
export function PreventionContent({
  showSessionControls = true,
}: PreventionModuleProps) {
  const app = useApp();
  const isAdmin = app.user?.role === "ADMIN";
  const isTechnical = app.user?.role === "TECHNICAL";
  const visibleShortcuts = isAdmin
    ? [
        { section: "admin" as Section, label: "Gestionar actividades" },
        { section: "forum" as Section, label: "Moderar foro" },
      ]
    : shortcuts;
  const zoneName = app.zones.find((zone) => zone.id === app.user?.zoneId)?.name;
  return (
    <section
      className="sismopaz-module"
      aria-labelledby="sismopaz-module-title"
    >
      <header className="prevention-module-header">
        <div className="prevention-module-heading">
          <div className="eyebrow">
            <ShieldCheck size={16} /> PREVENCIÓN COMUNITARIA
          </div>
          <h1 id="sismopaz-module-title">
            {isAdmin ? "Gestión de prevención" : "Prevención en comunidad"}
          </h1>
          <p>
            {isAdmin
              ? "Crea actividades, organiza el voluntariado y controla inscripciones y asistencia."
              : "Tu preparación, las conversaciones y las actividades de tu zona, en un solo lugar."}
          </p>
          <span className="location-pill">
            <MapPin size={15} />
            {zoneName ? `${zoneName} · ` : ""}La Paz, Bolivia
          </span>
        </div>
        {showSessionControls && (
          <div className="prevention-module-controls">
            {DEMO_MODE && (
              <label className="demo-role">
                <FlaskConical size={15} />
                <select
                  aria-label="Vista de demostración"
                  value={app.user?.role ?? "CITIZEN"}
                  onChange={(event) =>
                    void app.switchDemoRole(
                      event.target.value as "CITIZEN" | "ADMIN",
                    )
                  }
                >
                  <option value="CITIZEN">Demo: ciudadano</option>
                  <option value="ADMIN">Demo: administrador</option>
                </select>
                <ChevronDown size={13} />
              </label>
            )}
            {app.user ? (
              <>
                <div className="header-user">
                  <strong>{app.user.name}</strong>
                  <span>
                    {app.user.role === "ADMIN" ? "Administrador" : "Ciudadano"}
                  </span>
                </div>
                {!DEMO_MODE && (
                  <button
                    className="button button-light button-small"
                    onClick={app.signOut}
                  >
                    <LogOut size={16} />
                    Cerrar sesión
                  </button>
                )}
              </>
            ) : (
              <button
                className="button button-dark button-small"
                onClick={() => app.setAuthOpen(true)}
              >
                <LogIn size={16} />
                Ingresar
              </button>
            )}
          </div>
        )}
      </header>
      {DEMO_MODE && (
        <div className="demo-banner">
          <FlaskConical size={15} />
          <span>
            <strong>Modo demostración.</strong> Los datos son ficticios y se
            guardan solo en este navegador.
          </span>
        </div>
      )}
      {/* Los enlaces solo desplazan la página. Todos los bloques siguen montados y visibles. */}
      <nav
        className="prevention-inline-links"
        aria-label="En esta página de prevención"
      >
        <span>En esta página</span>
        {visibleShortcuts.map(({ section, label }) => (
          <a
            key={section}
            href={`#${PREVENTION_SECTION_IDS[section]}`}
            onClick={(event) => {
              event.preventDefault();
              app.goToSection(section);
            }}
          >
            {label}
          </a>
        ))}
        {isAdmin && (
          <a href="/admin/prevencion#contenidos-preventivos">
            Guías y contactos
          </a>
        )}
      </nav>
      {!app.loading && isTechnical ? (
        <div className="panel setup-state">
          <ShieldCheck size={32} />
          <h2>Área ciudadana y administrativa</h2>
          <p>
            Las funciones de tu cuenta técnica están en el catálogo sísmico y la
            revisión de eventos.
          </p>
          <a className="button button-dark" href="/monitoreo">
            Ir al catálogo sísmico
          </a>
        </div>
      ) : !CONFIGURED ? (
        <div className="panel setup-state">
          <AlertCircle size={32} />
          <h2>El módulo todavía no está conectado</h2>
          <p>
            El equipo debe configurar la conexión antes de habilitar la
            comunidad.
          </p>
        </div>
      ) : app.loading ? (
        <div className="loading-page">
          <Spinner label="Preparando tu comunidad…" />
          <div className="skeleton skeleton-hero" />
          <div className="skeleton skeleton-line" />
        </div>
      ) : app.error ? (
        <div className="panel setup-state">
          <AlertCircle size={32} />
          <h2>No pudimos cargar la comunidad</h2>
          <p>{app.error}</p>
          <button
            className="button button-orange"
            onClick={() => void app.retry()}
          >
            <RefreshCw size={17} />
            Volver a intentar
          </button>
        </div>
      ) : (
        <div className="prevention-module-body">
          {isAdmin && (
            <ModuleSection
              section="admin"
              title="Gestionar actividades y voluntariado"
              description="Publica, edita o cancela convocatorias; consulta inscritos y confirma asistencia."
              icon={<Settings2 size={23} />}
            >
              <AdminSection />
            </ModuleSection>
          )}
          {!isAdmin && (
            <>
              <ModuleSection
                section="preparation"
                title="Mi preparación"
                description="Organiza tus pendientes y guarda el avance de tu checklist."
                icon={<ClipboardCheck size={23} />}
              >
                <PreparationSection />
              </ModuleSection>
            </>
          )}
          <ModuleSection
            section="forum"
            title={isAdmin ? "Moderación del foro" : "Foro ciudadano"}
            description={
              isAdmin
                ? "Revisa las conversaciones y modera las publicaciones de la comunidad."
                : "Comparte dudas, experiencias y propuestas con tu comunidad."
            }
            icon={<MessageSquareText size={23} />}
          >
            <ForumSection />
          </ModuleSection>
          {!isAdmin && (
            <>
              <ModuleSection
                section="activities"
                title="Actividades y voluntariado"
                description="Consulta las convocatorias publicadas por los administradores y reserva tu lugar."
                icon={<CalendarDays size={23} />}
              >
                <ActivitiesSection />
              </ModuleSection>
              <ModuleSection
                section="registrations"
                title="Mis inscripciones"
                description="Consulta tus próximos encuentros y el historial de participación."
                icon={<CheckCheck size={23} />}
              >
                <RegistrationsSection />
              </ModuleSection>
            </>
          )}
        </div>
      )}
      {app.toast && (
        <div
          className={`toast toast-${app.toast.kind}`}
          role={app.toast.kind === "error" ? "alert" : "status"}
        >
          {app.toast.kind === "success" ? (
            <Check size={19} />
          ) : (
            <AlertCircle size={19} />
          )}
          <span>{app.toast.message}</span>
        </div>
      )}
      <AuthDialog />
    </section>
  );
}

function ModuleSection({
  section,
  title,
  description,
  icon,
  children,
}: {
  section: Section;
  title: string;
  description: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const id = PREVENTION_SECTION_IDS[section];
  return (
    <section
      id={id}
      className="prevention-module-section"
      data-prevention-section={section}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
    >
      <div className="prevention-section-heading">
        <span className="prevention-section-kicker" aria-hidden="true">
          {icon}
        </span>
        <div>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
