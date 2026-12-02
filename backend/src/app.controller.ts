import { Controller, Get } from '@nestjs/common';

@Controller('api')
export class AppController {
  @Get()
  getApiInfo() {
    return {
      sistema: 'SismoPaz — Sistema de Información Sísmica La Paz',
      version: '1.0.0',
      estado: 'Operativo',
      protocolo: 'REST / JSON',
      autenticacion: 'JWT Bearer (HMAC-SHA256, expiración 60m)',
      roles: ['Ciudadano', 'Sismólogo', 'Administrador'],
      modulos_disponibles: {
        autenticacion: [
          {
            metodo: 'POST',
            ruta: '/api/auth/register',
            acceso: 'Público',
            descripcion: 'Registro de ciudadano con correo y contraseña cifrada (bcrypt-12)',
          },
          {
            metodo: 'POST',
            ruta: '/api/auth/login',
            acceso: 'Público',
            descripcion: 'Inicio de sesión seguro; emite token JWT y registra sesión',
          },
          {
            metodo: 'POST',
            ruta: '/api/auth/logout',
            acceso: 'Autenticado',
            descripcion: 'Revoca la sesión activa en el servidor',
          },
          {
            metodo: 'POST',
            ruta: '/api/auth/recuperar-password',
            acceso: 'Público',
            descripcion: 'Genera código temporal de recuperación de contraseña (modo demo)',
          },
          {
            metodo: 'POST',
            ruta: '/api/auth/restablecer-password',
            acceso: 'Público',
            descripcion: 'Valida código temporal y actualiza la contraseña del usuario',
          },
        ],
        usuarios_y_perfiles: [
          {
            metodo: 'GET',
            ruta: '/api/users/profile',
            acceso: 'Autenticado',
            descripcion: 'Obtener información de perfil, rol único, acreditación y suscripciones',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/users/profile',
            acceso: 'Autenticado',
            descripcion: 'Actualizar datos de contacto (nombres, apellidos, teléfono)',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/users/password',
            acceso: 'Autenticado',
            descripcion: 'Cambio de contraseña (contraseña actual, nueva y confirmación)',
          },
          {
            metodo: 'POST',
            ruta: '/api/users/solicitar-sismologo',
            acceso: 'Ciudadano',
            descripcion: 'Postulación con matrícula e institución para cambio a rol Sismólogo',
          },
        ],
        macrodistritos_y_zonas: [
          {
            metodo: 'GET',
            ruta: '/api/macrodistritos',
            acceso: 'Público',
            descripcion: 'Catálogo de los 9 macrodistritos oficiales del Municipio de La Paz',
          },
          {
            metodo: 'POST',
            ruta: '/api/users/subscriptions',
            acceso: 'Autenticado',
            descripcion: 'Suscribir cuenta a un macrodistrito para alertas zonales (RNF02)',
          },
          {
            metodo: 'DELETE',
            ruta: '/api/users/subscriptions/:id',
            acceso: 'Autenticado',
            descripcion: 'Eliminar suscripción zonal a un macrodistrito',
          },
        ],
        administracion_y_gobernanza: [
          {
            metodo: 'GET',
            ruta: '/api/admin/users',
            acceso: 'Administrador',
            descripcion: 'Búsqueda y listado paginado/filtrado de cuentas de usuario',
          },
          {
            metodo: 'GET',
            ruta: '/api/admin/roles',
            acceso: 'Administrador',
            descripcion: 'Catálogo de roles del sistema',
          },
          {
            metodo: 'GET',
            ruta: '/api/admin/solicitudes-sismologo',
            acceso: 'Administrador',
            descripcion: 'Bandeja de matrículas pendientes de validación técnica',
          },
          {
            metodo: 'POST',
            ruta: '/api/admin/solicitudes/:id/aprobar',
            acceso: 'Administrador',
            descripcion: 'Validar matrícula técnica y asignar rol exclusivo de Sismólogo',
          },
          {
            metodo: 'POST',
            ruta: '/api/admin/solicitudes/:id/rechazar',
            acceso: 'Administrador',
            descripcion: 'Rechazar solicitud de acreditación sismológica',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/admin/users/:id/status',
            acceso: 'Administrador',
            descripcion: 'Habilitar o suspender cuenta (revoca inmediatamente sesiones activas)',
          },
          {
            metodo: 'POST',
            ruta: '/api/admin/users/:id/assign-role',
            acceso: 'Administrador',
            descripcion: 'Asignar rol directo cumpliendo la regla de rol único por usuario',
          },
        ],
        registro_y_monitoreo_sismico: [
          {
            metodo: 'GET',
            ruta: '/api/sismos',
            acceso: 'Sismólogo',
            descripcion: 'Listado técnico paginado con filtros y orden cronológico',
          },
          {
            metodo: 'GET',
            ruta: '/api/sismos/:id',
            acceso: 'Sismólogo',
            descripcion: 'Ficha técnica, procedencia e historial de un evento',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/sismos/:id',
            acceso: 'Sismólogo',
            descripcion: 'Actualización técnica con control de versión y auditoría campo por campo',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/sismos/:id/estado',
            acceso: 'Sismólogo',
            descripcion: 'Transición controlada Pendiente, Revisado y Publicado',
          },
          {
            metodo: 'GET',
            ruta: '/api/sismos/:id/historial',
            acceso: 'Sismólogo',
            descripcion: 'Historial detallado de modificaciones técnicas',
          },
          {
            metodo: 'POST',
            ruta: '/api/sismos/verificar-duplicados',
            acceso: 'Sismólogo',
            descripcion: 'Busca coincidencias técnicas antes del registro de un evento',
          },
          {
            metodo: 'GET',
            ruta: '/api/sismos/duplicados',
            acceso: 'Sismólogo',
            descripcion: 'Bandeja paginada de coincidencias y sus resoluciones',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/sismos/duplicados/:id/resolver',
            acceso: 'Sismólogo',
            descripcion: 'Registra la decisión técnica sobre una posible duplicidad',
          },
          {
            metodo: 'POST',
            ruta: '/api/sismos',
            acceso: 'Sismólogo',
            descripcion: 'Registra un evento, su procedencia y estado inicial Pendiente',
          },
          {
            metodo: 'GET',
            ruta: '/api/sismos/catalogos/tipos-magnitud',
            acceso: 'Sismólogo',
            descripcion: 'Catálogo de tipos de magnitud instrumental',
          },
          {
            metodo: 'GET',
            ruta: '/api/sismos/catalogos/estados',
            acceso: 'Sismólogo',
            descripcion: 'Catálogo de estados del evento sísmico',
          },
          {
            metodo: 'GET',
            ruta: '/api/sismos/catalogos/fuentes',
            acceso: 'Sismólogo',
            descripcion: 'Catálogo de fuentes sísmicas activas',
          },
          {
            metodo: 'GET',
            ruta: '/api/public/sismos/resumen',
            acceso: 'Público',
            descripcion: 'Resumen del último sismo, sismo más grave y estadísticas del último mes',
          },
          {
            metodo: 'GET',
            ruta: '/api/public/sismos/activo',
            acceso: 'Público',
            descripcion: 'Devuelve el último evento publicado para el sondeo del modo de emergencia',
          },
        ],
        alertas_y_evacuacion: [
          {
            metodo: 'GET',
            ruta: '/api/prevencion/alertas',
            acceso: 'Público',
            descripcion: 'Lista las alertas sísmicas activas y su cobertura territorial',
          },
          {
            metodo: 'GET',
            ruta: '/api/prevencion/puntos-evacuacion',
            acceso: 'Público',
            descripcion: 'Lista los puntos de evacuación activos y verificados',
          },
          {
            metodo: 'POST',
            ruta: '/api/prevencion/alertas',
            acceso: 'Sismólogo',
            descripcion: 'Emite una alerta y notifica a los ciudadanos suscritos',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/prevencion/alertas/:id/cerrar',
            acceso: 'Sismólogo',
            descripcion: 'Cierra una alerta activa y la conserva en el historial',
          },
          {
            metodo: 'GET/PATCH',
            ruta: '/api/prevencion/notificaciones',
            acceso: 'Autenticado',
            descripcion: 'Consulta la bandeja personal y permite marcar avisos como leídos',
          },
          {
            metodo: 'POST/PATCH',
            ruta: '/api/prevencion/admin/puntos-evacuacion',
            acceso: 'Administrador',
            descripcion: 'Registra y actualiza puntos de evacuación georreferenciados',
          },
        ],
        prevencion_comunitaria: [
          {
            metodo: 'GET',
            ruta: '/api/prevencion/comunidad/zones',
            acceso: 'Público',
            descripcion: 'Catálogo de macrodistritos para actividades y foro comunitario',
          },
          {
            metodo: 'GET/POST',
            ruta: '/api/prevencion/comunidad/topics',
            acceso: 'Lectura pública; escritura para ciudadanos y administradores',
            descripcion: 'Foro ciudadano de prevención organizado por macrodistrito',
          },
          {
            metodo: 'GET/POST/PATCH',
            ruta: '/api/prevencion/comunidad/activities',
            acceso: 'Lectura pública; gestión para administradores',
            descripcion: 'Actividades, inscripciones, voluntariado y asistencia comunitaria',
          },
        ],
        reportes_ciudadanos: [
          {
            metodo: 'GET',
            ruta: '/api/reportes/intensidades',
            acceso: 'Autenticado',
            descripcion: 'Catálogo oficial de intensidades en Escala Mercalli Modificada (MMI)',
          },
          {
            metodo: 'POST',
            ruta: '/api/reportes',
            acceso: 'Autenticado',
            descripcion: 'Registra reporte ciudadano MMI con coordenadas GPS y verificación de consenso (RF5.01/RF5.02)',
          },
          {
            metodo: 'GET',
            ruta: '/api/reportes/mis-reportes',
            acceso: 'Autenticado',
            descripcion: 'Historial paginado de reportes enviados por el usuario actual',
          },
          {
            metodo: 'GET',
            ruta: '/api/reportes',
            acceso: 'Sismólogo',
            descripcion: 'Bandeja filtrada y paginada de reportes ciudadanos para auditoría',
          },
          {
            metodo: 'GET',
            ruta: '/api/reportes/:id',
            acceso: 'Sismólogo',
            descripcion: 'Detalle técnico de un reporte ciudadano',
          },
          {
            metodo: 'PATCH',
            ruta: '/api/reportes/:id/auditar',
            acceso: 'Sismólogo',
            descripcion: 'Dictamina reporte como Validado o Rechazado y permite asociarlo a un sismo',
          },
        ],
      },
    };
  }
}
