"use client";

import { PreventionModule } from "../../../features/prevention";
import { ProtectedRoute } from "../../../components/auth/ProtectedRoute";
import { useEffect, useState } from "react";
import { apiFetch } from "../../../lib/api";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";

export default function AdminPrevencionPage() {
  return (
    <ProtectedRoute requiredRoles={["Administrador"]}>
      <AdminPrevencionContent />
    </ProtectedRoute>
  );
}
function AdminPrevencionContent() {
  const [data, setData] = useState<any>({ guias: [], contactos: [] });
  const [form, setForm] = useState<any>({
    fase: "Antes",
    titulo: "",
    contenido: "",
  });
  const [contacto, setContacto] = useState<any>({
    nombre: "",
    areaSoporte: "",
    telefono: "",
  });
  const [error, setError] = useState("");
  async function load() {
    try {
      setData(await apiFetch("/prevencion/admin/contenidos"));
    } catch (e: any) {
      setError(e.message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function save(e: any) {
    e.preventDefault();
    try {
      await apiFetch("/prevencion/admin/contenidos", {
        method: form.idGuia ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      setForm({ fase: "Antes", titulo: "", contenido: "" });
      setError("Guía guardada.");
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function saveContact(e: any) {
    e.preventDefault();
    try {
      await apiFetch("/prevencion/admin/contenidos", {
        method: contacto.idContacto ? "PATCH" : "POST",
        body: JSON.stringify(contacto),
      });
      setContacto({ nombre: "", areaSoporte: "", telefono: "" });
      setError("Contacto guardado.");
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function toggleContact(c: any) {
    try {
      await apiFetch("/prevencion/admin/contenidos", {
        method: "PATCH",
        body: JSON.stringify({ idContacto: c.id, contactoActivo: !c.activa }),
      });
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function toggle(g: any) {
    try {
      await apiFetch("/prevencion/admin/contenidos", {
        method: "PATCH",
        body: JSON.stringify({ idGuia: g.id, activa: !g.activa }),
      });
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PreventionModule showSessionControls={false} />
      <div id="contenidos-preventivos" />
      <h1 className="text-2xl font-bold">Contenido preventivo</h1>
      {error && (
        <p role="status" className="text-sm text-amber-800">
          {error}
        </p>
      )}
      <Card title={form.idGuia ? "Editar guía" : "Nueva guía"}>
        <form onSubmit={save} className="space-y-3">
          <select
            className="min-h-11 rounded border px-3"
            value={form.fase}
            onChange={(e) => setForm({ ...form, fase: e.target.value })}
          >
            {["Antes", "Durante", "Después"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            required
            maxLength={200}
            className="block min-h-11 w-full rounded border px-3"
            placeholder="Título"
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          />
          <textarea
            required
            className="block min-h-32 w-full rounded border p-3"
            placeholder="Contenido"
            value={form.contenido}
            onChange={(e) => setForm({ ...form, contenido: e.target.value })}
          />
          <Button type="submit">Guardar guía</Button>
        </form>
      </Card>
      <Card title="Guías existentes">
        <ul className="divide-y">
          {data.guias.map((g: any) => (
            <li key={g.id} className="flex justify-between gap-3 py-3">
              <span>
                {g.fase}: {g.titulo} {g.activa ? "" : "(inactiva)"}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    setForm({
                      idGuia: g.id,
                      fase: g.fase,
                      titulo: g.titulo,
                      contenido: g.contenido,
                    })
                  }
                >
                  Editar
                </Button>
                <Button variant="outline" onClick={() => toggle(g)}>
                  {g.activa ? "Desactivar" : "Activar"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Directorio institucional">
        <form onSubmit={saveContact} className="space-y-2">
          <input
            required
            className="min-h-11 w-full rounded border px-3"
            placeholder="Entidad"
            value={contacto.nombre}
            onChange={(e) =>
              setContacto({ ...contacto, nombre: e.target.value })
            }
          />
          <input
            required
            className="min-h-11 w-full rounded border px-3"
            placeholder="Área de soporte"
            value={contacto.areaSoporte}
            onChange={(e) =>
              setContacto({ ...contacto, areaSoporte: e.target.value })
            }
          />
          <input
            className="min-h-11 w-full rounded border px-3"
            placeholder="Teléfono"
            value={contacto.telefono}
            onChange={(e) =>
              setContacto({ ...contacto, telefono: e.target.value })
            }
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit">
              {contacto.idContacto ? "Guardar contacto" : "Agregar contacto"}
            </Button>
            {contacto.idContacto && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setContacto({ nombre: "", areaSoporte: "", telefono: "" })
                }
              >
                Cancelar
              </Button>
            )}
          </div>
        </form>
        <ul className="mt-3 space-y-2">
          {data.contactos.map((c: any) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-200 p-2 text-sm"
            >
              <span>
                {c.nombre} · {c.areaSoporte} · {c.telefono || "Sin teléfono"}{" "}
                {!c.activa && (
                  <span className="text-xs text-zinc-500">(Inactivo)</span>
                )}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setContacto({
                      idContacto: c.id,
                      nombre: c.nombre,
                      areaSoporte: c.areaSoporte || "",
                      telefono: c.telefono || "",
                    })
                  }
                >
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => toggleContact(c)}
                >
                  {c.activa ? "Desactivar" : "Activar"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
