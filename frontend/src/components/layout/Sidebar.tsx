'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getStoredUser } from '../../lib/api';

export const Sidebar: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    setUser(getStoredUser());
  }, [pathname]);

  const isAdmin = user?.roles?.includes('Administrador');
  const isSismologo = user?.roles?.includes('Sismólogo') || isAdmin;

  const navItemClass = (path: string) => {
    const isActive = pathname === path;
    return `flex justify-between items-center px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-zinc-900 text-white'
        : 'text-zinc-700 hover:bg-zinc-100 hover:text-orange-600'
    }`;
  };

  const chipClass = (path: string) => {
    const isActive = pathname === path;
    return `text-[10px] font-semibold px-1.5 py-0.5 rounded ${
      isActive ? 'bg-white/20 text-white' : 'bg-zinc-200 text-zinc-600'
    }`;
  };

  return (
    <>
      {/* Overlay para móviles */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-16 left-0 z-40 w-64 h-[calc(100vh-64px)] bg-white border-r border-zinc-200 p-5 overflow-y-auto transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-6">
          {/* SECCIÓN 0: NAVEGACIÓN GENERAL */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Principal
            </p>
            <ul className="space-y-1">
              <li>
                <Link href="/" onClick={onClose} className={navItemClass('/')}>
                  <span>Inicio (Portal)</span>
                </Link>
              </li>
              {user && (
                <li>
                  <Link href="/dashboard" onClick={onClose} className={navItemClass('/dashboard')}>
                    <span>Mi Panel</span>
                    <span className={chipClass('/dashboard')}>Core</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* SECCIÓN 1: ACCESO PÚBLICO */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Acceso Público (Sprint 3)
            </p>
            <ul className="space-y-1">
              <li>
                <Link href="/mapa" onClick={onClose} className={navItemClass('/mapa')}>
                  <span>Visor Cartográfico WGS 84</span>
                  <span className={chipClass('/mapa')}>Sprint 3</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Sección de ciudadano registrado */}
          {user && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                Ciudadano Registrado
              </p>
              <ul className="space-y-1">
                <li>
                  <Link href="/perfil" onClick={onClose} className={navItemClass('/perfil')}>
                    <span>Mi Perfil / Zonas</span>
                  </Link>
                </li>
              </ul>
            </div>
          )}

          {/* INFORMACIÓN DEL SPRINT */}
          <div className="pt-4 border-t border-zinc-100">
            <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-200 text-xs space-y-1">
              <span className="font-bold text-zinc-900 block">Sprint 3: Grupo 4</span>
              <p className="text-zinc-600 text-[11px]">Mapeo de Sismos y Riesgo Geográfico (WGS 84 / La Paz).</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
