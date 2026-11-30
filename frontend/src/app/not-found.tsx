import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[500px] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <h2 className="text-3xl font-extrabold text-zinc-900">404 - Página no encontrada</h2>
      <p className="text-zinc-600 max-w-md">
        La ruta solicitada no existe o no se encuentra disponible en el sistema SismoPaz.
      </p>
      <Link
        href="/mapa"
        className="min-h-[44px] px-5 py-2.5 bg-zinc-900 text-white font-semibold rounded-lg hover:bg-zinc-800 transition-colors inline-flex items-center justify-center text-sm"
      >
        Ir al Mapa de Sismos
      </Link>
    </div>
  );
}
