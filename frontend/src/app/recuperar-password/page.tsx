'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { apiFetch } from '../../lib/api';

export default function RecuperarPasswordPage() {
  const router = useRouter();
  const [paso, setPaso] = useState<'solicitar' | 'restablecer'>('solicitar');
  const [correo, setCorreo] = useState('');
  const [codigoDemo, setCodigoDemo] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSolicitar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const data = await apiFetch<{
        mensaje: string;
        correo: string;
        codigoDemo: string;
        expiraEnMinutos: number;
      }>('/auth/recuperar-password', {
        method: 'POST',
        body: JSON.stringify({ correo }),
      });

      setCorreo(data.correo);
      setCodigoDemo(data.codigoDemo);
      setPaso('restablecer');
    } catch (err: any) {
      setError(err.message || 'No se pudo generar el código de recuperación');
    } finally {
      setLoading(false);
    }
  };

  const handleRestablecer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (nuevaPassword !== confirmarPassword) {
      setError('La nueva contraseña y la confirmación no coinciden');
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/auth/restablecer-password', {
        method: 'POST',
        body: JSON.stringify({
          correo,
          codigo,
          nuevaPassword,
          confirmarPassword,
        }),
      });

      router.push('/login?restablecido=1');
    } catch (err: any) {
      setError(err.message || 'No se pudo restablecer la contraseña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12">
      <Card
        title="Recuperar Contraseña"
        subtitle={
          paso === 'solicitar'
            ? 'Ingresa tu correo registrado para generar un código temporal'
            : 'Ingresa el código de verificación y tu nueva contraseña'
        }
      >
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        {paso === 'solicitar' ? (
          <form onSubmit={handleSolicitar} className="space-y-3">
            <Input
              label="Correo Electrónico"
              type="email"
              placeholder="ejemplo@correo.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
            />

            <div className="pt-1">
              <Button
                type="submit"
                variant="accent"
                className="w-full"
                disabled={loading}
              >
                {loading ? 'Generando código...' : 'Enviar código de recuperación'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {codigoDemo && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                <p className="font-semibold">
                  Modo Demostración (sin servidor de correo):
                </p>
                <p>
                  En producción este código se enviaría a{' '}
                  <span className="font-mono font-semibold">{correo}</span>.
                  Tu código temporal (válido por 15 min) es:
                </p>
                <div className="flex items-center justify-between bg-white border border-amber-300 rounded-md px-3 py-2">
                  <span className="font-mono text-lg font-bold tracking-widest text-zinc-900">
                    {codigoDemo}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCodigo(codigoDemo)}
                    className="text-xs font-semibold text-orange-600 hover:underline"
                  >
                    Autocompletar
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleRestablecer} className="space-y-2">
              <Input
                label="Código de 6 dígitos"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Ej. 482910"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                required
              />

              <Input
                label="Nueva contraseña"
                type="password"
                placeholder="••••••••"
                value={nuevaPassword}
                onChange={(e) => setNuevaPassword(e.target.value)}
                required
              />

              <Input
                label="Confirmar nueva contraseña"
                type="password"
                placeholder="••••••••"
                value={confirmarPassword}
                onChange={(e) => setConfirmarPassword(e.target.value)}
                required
              />

              <p className="text-xs text-zinc-500 pb-1">
                Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo (@$!%*?&.).
              </p>

              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPaso('solicitar');
                    setError(null);
                    setCodigo('');
                  }}
                  disabled={loading}
                >
                  Atrás
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="flex-1"
                  disabled={loading}
                >
                  {loading ? 'Actualizando...' : 'Restablecer contraseña'}
                </Button>
              </div>
            </form>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-zinc-200 text-center text-sm text-zinc-600">
          ¿Recordaste tu contraseña?{' '}
          <Link href="/login" className="text-orange-600 font-semibold hover:underline">
            Volver a Iniciar Sesión
          </Link>
        </div>
      </Card>
    </div>
  );
}
