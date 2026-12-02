"use client";
import Link from "next/link";
import { useApp } from "../lib/app-context";
import { Modal } from "./ui";
/** El módulo usa las páginas de acceso que ya existen en el portal. */
export function AuthDialog() {
  const { authOpen, setAuthOpen } = useApp();
  if (!authOpen) return null;
  return (
    <Modal
      title="Participa con tu cuenta de SismoPaz"
      onClose={() => setAuthOpen(false)}
    >
      <p className="dialog-intro">
        Inicia sesión en el portal para guardar tu checklist, comentar e
        inscribirte.
      </p>
      <div className="dialog-actions">
        <Link className="button button-orange" href="/login">
          Iniciar sesión
        </Link>
        <Link className="button button-light" href="/register">
          Crear cuenta
        </Link>
      </div>
    </Modal>
  );
}
