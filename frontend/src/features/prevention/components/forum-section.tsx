"use client";

import { useEffect, useState } from "react";
import {
  MapPin,
  MessageCircle,
  MessageSquareText,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useApp } from "@/features/prevention/lib/app-context";
import { api, DEMO_MODE } from "@/features/prevention/lib/api";
import {
  errorMessage,
  initials,
  shortDate,
} from "@/features/prevention/lib/format";
import type {
  Topic,
  TopicCategory,
  TopicDetail,
} from "@/features/prevention/lib/types";
import { EmptyState, Field, FormError, Modal, Spinner } from "./ui";

export function ForumSection() {
  const { topics, zones, requireUser } = useApp();
  const [search, setSearch] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [category, setCategory] = useState<TopicCategory | "Todas">("Todas");
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const normalizedSearch = search.trim();
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [retryVersion, setRetryVersion] = useState(0);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    key: string;
    source: Topic[] | null;
    items: Topic[];
    error: string | null;
  }>({ key: "", source: null, items: [], error: null });
  const queryKey = JSON.stringify([zoneId, debouncedSearch, retryVersion]);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(normalizedSearch), 200);
    return () => clearTimeout(timer);
  }, [normalizedSearch]);
  useEffect(() => {
    if (DEMO_MODE || normalizedSearch !== debouncedSearch) return;
    let active = true;
    setPending(true);
    // Filtrar en PostgreSQL antes del límite evita ocultar temas de una zona.
    // Una respuesta anterior nunca reemplaza el resultado de filtros nuevos.
    api
      .topics({
        zoneId: zoneId || undefined,
        search: debouncedSearch || undefined,
      })
      .then((items) => {
        if (active)
          setResult({ key: queryKey, source: topics, items, error: null });
      })
      .catch((err) => {
        if (active)
          setResult({
            key: queryKey,
            source: topics,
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
  }, [zoneId, debouncedSearch, normalizedSearch, topics, queryKey]);
  // La referencia source cambia al refrescar tras publicar/comentar/moderar.
  const loading =
    !DEMO_MODE &&
    (pending ||
      result.key !== queryKey ||
      result.source !== topics ||
      normalizedSearch !== debouncedSearch);
  const listError = !DEMO_MODE && !loading ? result.error : null;
  const source = DEMO_MODE ? topics : loading ? [] : result.items;
  const filtered = source.filter(
    (topic) =>
      (!DEMO_MODE ||
        ((!zoneId || topic.zoneId === zoneId) &&
          `${topic.title} ${topic.body}`
            .toLocaleLowerCase()
            .includes(normalizedSearch.toLocaleLowerCase()))) &&
      (category === "Todas" || topic.category === category),
  );
  return (
    <div className="section-stack">
      <div className="section-notice">
        <div className="notice-icon">
          <UsersIcon />
        </div>
        <div>
          <strong>Este espacio lo construimos entre todos.</strong>
          <p>
            Conversa con respeto. Las actividades del equipo organizador se
            publican en su propia cartelera.
          </p>
        </div>
      </div>
      <section className="panel forum-panel">
        <div className="panel-title">
          <div>
            <h2>Conversaciones de la comunidad</h2>
            <p>Ideas y experiencias que nos ayudan a organizarnos.</p>
          </div>
          <button
            className="button button-orange"
            onClick={() => {
              if (requireUser()) setCreating(true);
            }}
          >
            <Plus size={18} />
            Crear un tema
          </button>
        </div>
        <div className="toolbar">
          <div className="search-field">
            <Search size={18} />
            <input
              aria-label="Buscar conversaciones"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar una conversación…"
            />
          </div>
          <div className="select-field">
            <MapPin size={17} />
            <select
              aria-label="Filtrar conversaciones por zona"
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
        </div>
        <div className="forum-filters">
          <div className="filter-tabs">
            {(["Todas", "Dudas", "Propuestas", "Experiencias"] as const).map(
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
          <span className="result-count">
            {loading
              ? "Buscando…"
              : `${filtered.length} ${filtered.length === 1 ? "conversación" : "conversaciones"}`}
          </span>
        </div>
        <div className="topic-list">
          {loading ? (
            <div className="dialog-loading">
              <Spinner label="Buscando conversaciones…" />
            </div>
          ) : listError ? (
            <div className="dialog-loading">
              <FormError message={listError} />
              <button
                className="button button-light button-small"
                onClick={() => setRetryVersion((version) => version + 1)}
              >
                Reintentar
              </button>
            </div>
          ) : filtered.length ? (
            filtered.map((topic) => (
              <button
                className="topic-card"
                key={topic.id}
                onClick={() => setSelectedId(topic.id)}
              >
                <div className="avatar topic-avatar">
                  {initials(topic.authorName)}
                </div>
                <div className="topic-content">
                  <div className="topic-tags">
                    <span
                      className={`tag ${topic.category === "Propuestas" ? "tag-orange" : topic.category === "Experiencias" ? "tag-green" : "tag-muted"}`}
                    >
                      {topic.category}
                    </span>
                    <span className="subtle-location">
                      <MapPin size={13} />
                      {topic.zoneName}
                    </span>
                  </div>
                  <h3>{topic.title}</h3>
                  <p>{topic.body}</p>
                  <div className="topic-bottom">
                    <span>
                      <strong>{topic.authorName}</strong>
                      <span className="meta-dot">·</span>
                      {shortDate(topic.createdAt)}
                    </span>
                    <span>
                      <MessageCircle size={15} />
                      {topic.commentsCount}{" "}
                      {topic.commentsCount === 1 ? "respuesta" : "respuestas"}
                    </span>
                  </div>
                </div>
              </button>
            ))
          ) : (
            <EmptyState
              icon={MessageSquareText}
              title="Todavía no hay conversaciones aquí"
            >
              Prueba otra búsqueda o inicia un tema para tu comunidad.
            </EmptyState>
          )}
        </div>
      </section>
      <div className="content-footnote">
        <ShieldCheck size={16} />
        <span>
          El foro sirve para conversar sobre preparación. Las publicaciones
          ciudadanas expresan la opinión de sus autores.
        </span>
      </div>
      {creating && (
        <NewTopicDialog
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            setSelectedId(id);
          }}
        />
      )}
      {selectedId && (
        <TopicDialog id={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}

function UsersIcon() {
  return <MessageSquareText size={23} strokeWidth={1.6} />;
}

function NewTopicDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { zones, user, refresh, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Crear una conversación" onClose={onClose}>
      <p className="dialog-intro">
        Comparte una pregunta, una propuesta o algo que aprendiste con tu
        comunidad.
      </p>
      <form
        className="form-stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          setBusy(true);
          setError(null);
          try {
            const topic = await api.createTopic({
              title: String(values.get("title")).trim(),
              body: String(values.get("body")).trim(),
              category: String(values.get("category")) as TopicCategory,
              zoneId: String(values.get("zoneId")),
            });
            await refresh();
            notify("Tu conversación ya está publicada.");
            onCreated(topic.id);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Título">
          <input
            name="title"
            minLength={5}
            maxLength={160}
            required
            placeholder="¿Sobre qué te gustaría conversar?"
          />
        </Field>
        <div className="form-grid">
          <Field label="Categoría">
            <select name="category" defaultValue="Dudas">
              <option>Dudas</option>
              <option>Propuestas</option>
              <option>Experiencias</option>
            </select>
          </Field>
          <Field label="Zona">
            <select name="zoneId" defaultValue={user?.zoneId ?? ""} required>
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
        <Field label="Tu mensaje">
          <textarea
            name="body"
            rows={6}
            minLength={10}
            maxLength={5000}
            required
            placeholder="Cuenta un poco más para que los demás puedan participar…"
          />
        </Field>
        <FormError message={error} />
        <div className="dialog-actions">
          <button
            className="button button-light"
            type="button"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            className="button button-orange"
            type="submit"
            disabled={busy}
          >
            {busy ? (
              <Spinner label="Publicando…" />
            ) : (
              <>
                <Send size={16} />
                Publicar tema
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function TopicDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { user, requireUser, refresh, notify } = useApp();
  const [topic, setTopic] = useState<TopicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .topic(id)
      .then((value) => {
        if (active) setTopic(value);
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
  }, [id]);
  return (
    <Modal title="Conversación ciudadana" onClose={onClose} wide>
      {loading ? (
        <div className="dialog-loading">
          <Spinner label="Cargando conversación…" />
        </div>
      ) : !topic ? (
        <FormError message={error ?? "No se encontró la conversación."} />
      ) : (
        <>
          <div className="topic-detail-meta">
            <span className="tag tag-orange">{topic.category}</span>
            <span>
              <MapPin size={14} />
              {topic.zoneName}
            </span>
            <span>{shortDate(topic.createdAt)}</span>
          </div>
          <h3 className="detail-title">{topic.title}</h3>
          <div className="author-line">
            <div className="avatar">{initials(topic.authorName)}</div>
            <span>
              <strong>{topic.authorName}</strong>
              <small>Ciudadano de la comunidad</small>
            </span>
          </div>
          <p className="detail-body">{topic.body}</p>
          {user?.role === "ADMIN" && (
            <div className="moderation-bar">
              <span>
                <ShieldCheck size={15} />
                Moderación
              </span>
              {confirmDelete ? (
                <div>
                  <span>¿Eliminar este tema y sus respuestas?</span>
                  <button
                    className="text-button danger-text"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.deleteTopic(id);
                        await refresh();
                        notify("Se eliminó la conversación.");
                        onClose();
                      } catch (err) {
                        setError(errorMessage(err));
                        setBusy(false);
                      }
                    }}
                  >
                    Sí, eliminar
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Conservar
                  </button>
                </div>
              ) : (
                <button
                  className="text-button danger-text"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={14} />
                  Eliminar tema
                </button>
              )}
            </div>
          )}
          <div className="comments-heading">
            <MessageCircle size={19} />
            <h4>
              {topic.comments.length}{" "}
              {topic.comments.length === 1 ? "respuesta" : "respuestas"}
            </h4>
          </div>
          <div className="comments-list">
            {topic.comments.length ? (
              topic.comments.map((comment) => (
                <div className="comment" key={comment.id}>
                  <div className="avatar avatar-small">
                    {initials(comment.authorName)}
                  </div>
                  <div>
                    <div className="comment-meta">
                      <strong>{comment.authorName}</strong>
                      <span>{shortDate(comment.createdAt)}</span>
                    </div>
                    <p>{comment.body}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted no-comments">
                Sé la primera persona en participar en esta conversación.
              </p>
            )}
          </div>
          <FormError message={error} />
          {user ? (
            <form
              className="comment-form"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const body = String(new FormData(form).get("body")).trim();
                if (!body) return;
                setBusy(true);
                setError(null);
                try {
                  await api.comment(id, body);
                  setTopic(await api.topic(id));
                  await refresh();
                  form.reset();
                  notify("Tu respuesta fue publicada.");
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label htmlFor="comment-body">
                Suma tu voz a la conversación
              </label>
              <textarea
                id="comment-body"
                name="body"
                required
                minLength={2}
                maxLength={3000}
                rows={3}
                placeholder="Escribe una respuesta con respeto…"
              />
              <div>
                <button
                  className="button button-orange"
                  disabled={busy}
                  type="submit"
                >
                  {busy ? (
                    <Spinner label="Enviando…" />
                  ) : (
                    <>
                      <Send size={16} />
                      Publicar respuesta
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="login-callout">
              <span>Tu voz es parte de esta comunidad.</span>
              <button
                className="button button-dark button-small"
                onClick={requireUser}
              >
                Ingresa para responder
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
