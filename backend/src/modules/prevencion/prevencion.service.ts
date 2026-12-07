import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class PrevencionService {
  constructor(private readonly db: DataSource) {}

  historial(q: any) {
    if (q.desde && q.hasta && q.desde > q.hasta) throw new BadRequestException('La fecha inicial debe ser anterior o igual a la final');
    if (q.magnitudMin !== undefined && q.magnitudMax !== undefined && q.magnitudMin > q.magnitudMax) throw new BadRequestException('La magnitud mínima no puede superar la máxima');
    const params: any[] = [];
    const where: string[] = ["es.nombre = 'Publicado'", "s.pais = 'Bolivia'"];
    const add = (sql: string, value: any) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };
    if (q.desde) add('s.fecha_hora_utc >= ?::date', q.desde);
    if (q.hasta) add("s.fecha_hora_utc < (?::date + interval '1 day')", q.hasta);
    if (q.magnitudMin !== undefined) add('s.magnitud >= ?::numeric', q.magnitudMin);
    if (q.magnitudMax !== undefined) add('s.magnitud <= ?::numeric', q.magnitudMax);
    if (q.ubicacion) add("COALESCE(s.observacion_referencia,'') ILIKE '%' || ? || '%'", q.ubicacion);
    if (q.idMacrodistrito) add("COALESCE(s.observacion_referencia,'') ILIKE '%' || (SELECT nombre FROM macrodistritos WHERE id_macrodistrito=?) || '%'", q.idMacrodistrito);
    if (q.municipio) add("COALESCE(s.observacion_referencia,'') ILIKE '%' || ? || '%'", q.municipio);
    return this.db.query(`SELECT s.id_sismo AS "idSismo", count(*) OVER() AS "totalDisponibles", s.fecha_hora_utc AT TIME ZONE 'UTC' AS "fechaHoraUtc", s.magnitud, s.profundidad_km AS "profundidadKm", s.latitud, s.longitud, COALESCE(s.observacion_referencia,'Ubicación no informada') AS ubicacion, f.nombre AS fuente, sf.identificador_externo AS "enlaceFuente" FROM sismos s JOIN estados_sismo es USING(id_estado_sismo) LEFT JOIN sismos_fuentes sf ON sf.id_sismo=s.id_sismo AND sf.es_fuente_principal=true LEFT JOIN fuentes_sismicas f USING(id_fuente) WHERE ${where.join(' AND ')} ORDER BY s.fecha_hora_utc DESC LIMIT 200`, params);
  }
  guias() { return this.db.query('SELECT g.id_guia AS "idGuia", g.titulo, g.contenido, f.nombre AS fase, f.orden FROM guias_prevencion g JOIN fases_prevencion f USING(id_fase) WHERE g.activa = true ORDER BY f.orden, g.id_guia'); }
  contactos() { return this.db.query('SELECT id_entidad AS id, nombre, area_soporte AS "areaSoporte", telefono FROM entidades_emergencia WHERE activa=true ORDER BY nombre'); }
  alertasPublicas(incluirCerradas = false) {
    return this.db.query(`
      SELECT a.id_alerta AS "idAlerta", a.mensaje, a.cobertura_global AS "coberturaGlobal",
             a.titulo,
             a.fecha_emision AS "fechaEmision", n.id_nivel_alerta AS "idNivelAlerta",
             n.nombre AS nivel, e.nombre AS estado,
             a.id_sismo AS "idSismo", s.magnitud::float AS magnitud,
             COALESCE(array_remove(array_agg(DISTINCT m.nombre), NULL), '{}') AS macrodistritos
      FROM alertas a
      JOIN niveles_alerta n USING(id_nivel_alerta)
      JOIN estados_alerta e USING(id_estado_alerta)
      LEFT JOIN sismos s USING(id_sismo)
      LEFT JOIN alertas_macrodistritos am USING(id_alerta)
      LEFT JOIN macrodistritos m ON m.id_macrodistrito = am.id_macrodistrito
      WHERE ($1::boolean OR e.nombre = 'Activa')
      GROUP BY a.id_alerta, n.id_nivel_alerta, n.nombre, e.nombre, s.magnitud
      ORDER BY a.fecha_emision DESC
    `, [incluirCerradas]);
  }
  puntosEvacuacion() {
    return this.db.query(`
      SELECT p.id_punto_evac AS "idPunto", p.nombre, p.direccion,
             p.descripcion,
             p.latitud::float AS latitud, p.longitud::float AS longitud,
             p.capacidad_estimada AS capacidad, m.nombre AS macrodistrito,
             e.nombre AS estado
      FROM puntos_evac p
      JOIN macrodistritos m USING(id_macrodistrito)
      JOIN estados_punto_evac e USING(id_estado_punto)
      WHERE p.activo = true AND e.nombre <> 'Desactivado'
      ORDER BY m.nombre, p.nombre
    `);
  }
  nivelesAlerta() { return this.db.query('SELECT id_nivel_alerta AS "idNivelAlerta", nombre FROM niveles_alerta ORDER BY id_nivel_alerta'); }
  puntosAdmin() {
    return this.db.query(`SELECT p.id_punto_evac AS "idPunto", p.nombre, p.direccion, p.descripcion,
      p.latitud::float AS latitud, p.longitud::float AS longitud, p.capacidad_estimada AS capacidad,
      p.activo, p.id_macrodistrito AS "idMacrodistrito", m.nombre AS macrodistrito, e.nombre AS estado
      FROM puntos_evac p JOIN macrodistritos m USING(id_macrodistrito)
      JOIN estados_punto_evac e USING(id_estado_punto) ORDER BY p.nombre`);
  }
  async guardarPunto(uid:number,d:any) {
    const [r] = await this.db.query(`INSERT INTO puntos_evac
      (id_macrodistrito,id_estado_punto,id_usuario_registro,nombre,direccion,descripcion,latitud,longitud,capacidad_estimada,activo)
      VALUES($1,(SELECT id_estado_punto FROM estados_punto_evac WHERE nombre='Disponible'),$2,$3,$4,$5,$6,$7,$8,COALESCE($9,true))
      RETURNING id_punto_evac AS "idPunto"`, [d.idMacrodistrito,uid,d.nombre,d.direccion||null,d.descripcion||null,d.latitud,d.longitud,d.capacidad??null,d.activo]);
    return r;
  }
  async actualizarPunto(id:number,d:any) {
    const r = await this.db.query(`UPDATE puntos_evac SET nombre=COALESCE($1,nombre),direccion=COALESCE($2,direccion),
      descripcion=COALESCE($3,descripcion),id_macrodistrito=COALESCE($4,id_macrodistrito),latitud=COALESCE($5,latitud),
      longitud=COALESCE($6,longitud),capacidad_estimada=COALESCE($7,capacidad_estimada),activo=COALESCE($8,activo),fecha_actualizacion=NOW()
      WHERE id_punto_evac=$9 RETURNING id_punto_evac AS "idPunto"`, [d.nombre,d.direccion,d.descripcion,d.idMacrodistrito,d.latitud,d.longitud,d.capacidad,d.activo,id]);
    if(!r.length) throw new NotFoundException('Punto de evacuación no encontrado');
    return r[0];
  }
  contenidosAdmin() { return Promise.all([this.db.query('SELECT g.id_guia AS id, g.id_fase AS "idFase", g.titulo, g.contenido, g.activa, f.nombre AS fase FROM guias_prevencion g JOIN fases_prevencion f USING(id_fase) ORDER BY f.orden,g.id_guia'), this.db.query('SELECT id_entidad AS id, nombre, area_soporte AS "areaSoporte", telefono, activa FROM entidades_emergencia ORDER BY nombre')]).then(([guias,contactos])=>({guias,contactos})); }
  async guardarContenido(uid:number,d:any) {
    if (d.idContacto || d.nombre !== undefined) {
      if (d.idContacto) return this.actualizarContenido(d);
      if (!d.nombre || !d.areaSoporte) throw new BadRequestException('Nombre y área de soporte son obligatorios');
      const [r]=await this.db.query('INSERT INTO entidades_emergencia(nombre,area_soporte,telefono,activa) VALUES($1,$2,$3,COALESCE($4,true)) RETURNING id_entidad AS id',[d.nombre,d.areaSoporte,d.telefono||null,d.contactoActivo]); return r;
    }
    if (!d.fase || !d.titulo || !d.contenido) throw new BadRequestException('Fase, título y contenido son obligatorios');
    const [r]=await this.db.query('INSERT INTO guias_prevencion(id_fase,id_usuario_autor,titulo,contenido,activa) VALUES((SELECT id_fase FROM fases_prevencion WHERE nombre=$1),$2,$3,$4,COALESCE($5,true)) RETURNING id_guia AS id',[d.fase,uid,d.titulo,d.contenido,d.activa]); return r;
  }
  async actualizarContenido(d:any) {
    if (d.idContacto) { const r=await this.db.query('UPDATE entidades_emergencia SET nombre=COALESCE($1,nombre),area_soporte=COALESCE($2,area_soporte),telefono=COALESCE($3,telefono),activa=COALESCE($4,activa) WHERE id_entidad=$5 RETURNING id_entidad AS id',[d.nombre,d.areaSoporte,d.telefono,d.contactoActivo,d.idContacto]); if(!r.length) throw new NotFoundException('Contacto no encontrado'); return r[0]; }
    if (!d.idGuia) throw new BadRequestException('Indique una guía o contacto');
    const r=await this.db.query('UPDATE guias_prevencion SET titulo=COALESCE($1,titulo),contenido=COALESCE($2,contenido),id_fase=COALESCE((SELECT id_fase FROM fases_prevencion WHERE nombre=$3),id_fase),activa=COALESCE($4,activa),fecha_actualizacion=NOW() WHERE id_guia=$5 RETURNING id_guia AS id',[d.titulo,d.contenido,d.fase,d.activa,d.idGuia]); if(!r.length) throw new NotFoundException('Guía no encontrada'); return r[0];
  }
  macrodistritos() { return this.db.query('SELECT id_macrodistrito AS "idMacrodistrito", nombre FROM macrodistritos ORDER BY nombre'); }
  intensidades() { return this.db.query('SELECT id_intensidad AS id, grado, numero_romano AS "numeroRomano", nombre, descripcion FROM intensidades_mmi ORDER BY grado'); }
  notificaciones(id: number) { return this.db.query('SELECT n.id_notificacion AS id, n.id_alerta AS "idAlerta", n.mensaje, n.fecha_envio AS "fechaEnvio", n.leida, n.fecha_lectura AS "fechaLectura" FROM notificaciones n WHERE n.id_usuario=$1 ORDER BY n.fecha_envio DESC LIMIT 100', [id]); }
  async marcarLeida(uid: number, id: number) { const r = await this.db.query('UPDATE notificaciones SET leida=true, fecha_lectura=COALESCE(fecha_lectura,NOW()) WHERE id_notificacion=$1 AND id_usuario=$2 RETURNING id_notificacion AS id, leida, fecha_lectura AS "fechaLectura"', [id, uid]); if (!r.length) throw new NotFoundException('Notificación no encontrada'); return r[0]; }
  async crearReporte(uid: number, d: any) {
    const intensity = await this.db.query('SELECT id_intensidad FROM intensidades_mmi WHERE grado=$1', [d.intensidad]);
    if (!intensity.length) throw new BadRequestException('La intensidad MMI debe estar entre I y XII');
    if (d.idSismo) {
      const event = await this.db.query("SELECT 1 FROM sismos s JOIN estados_sismo e USING(id_estado_sismo) WHERE s.id_sismo=$1 AND e.nombre IN ('Publicado','Revisado')", [d.idSismo]);
      if (!event.length) throw new BadRequestException('El sismo relacionado no existe o no está publicado');
    }
    if (d.idMacrodistrito) {
      const macro = await this.db.query('SELECT 1 FROM macrodistritos WHERE id_macrodistrito=$1', [d.idMacrodistrito]);
      if (!macro.length) throw new BadRequestException('El macrodistrito seleccionado no existe');
    }
    const state = await this.db.query("SELECT id_estado_reporte FROM estados_reporte_ciudadano WHERE nombre='Pendiente'");
    if (!state.length) throw new BadRequestException('No está configurado el estado Pendiente para reportes');
    const rows = await this.db.query(`INSERT INTO reportes_ciudadanos (id_usuario,id_sismo,id_macrodistrito,id_intensidad,id_estado_reporte,latitud,longitud,precision_gps_m,comentario) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id_reporte AS "idReporte", latitud, longitud, fecha_reporte AS "fechaReporte"`, [uid,d.idSismo ?? null,d.idMacrodistrito ?? null,intensity[0].id_intensidad,state[0].id_estado_reporte,d.latitud,d.longitud,d.precisionGpsM ?? null,d.comentario?.trim() || null]);
    return { mensaje: 'Percepción registrada y enviada a revisión.', estado: 'Pendiente', reporte: rows[0] };
  }
  misReportes(id: number) { return this.db.query('SELECT r.id_reporte AS "idReporte", r.latitud, r.longitud, r.precision_gps_m AS "precisionGpsM", r.comentario, r.fecha_reporte AS "fechaReporte", e.nombre AS estado, r.observacion_revision AS "observacionRevision", r.fecha_revision AS "fechaRevision" FROM reportes_ciudadanos r JOIN estados_reporte_ciudadano e USING(id_estado_reporte) WHERE r.id_usuario=$1 ORDER BY r.fecha_reporte DESC', [id]); }
  reportesPendientes() { return this.db.query("SELECT r.id_reporte AS \"idReporte\", r.id_usuario AS \"idUsuario\", r.latitud, r.longitud, r.comentario, r.fecha_reporte AS \"fechaReporte\", i.grado, i.numero_romano AS \"numeroRomano\", m.nombre AS macrodistrito FROM reportes_ciudadanos r JOIN intensidades_mmi i USING(id_intensidad) LEFT JOIN macrodistritos m USING(id_macrodistrito) JOIN estados_reporte_ciudadano e USING(id_estado_reporte) WHERE e.nombre='Pendiente' ORDER BY r.fecha_reporte"); }
  async revisar(uid: number, id: number, d: any) {
    if (!['Validado','Rechazado'].includes(d.estado)) throw new BadRequestException('El estado debe ser Validado o Rechazado');
    const rows = await this.db.query(`UPDATE reportes_ciudadanos SET id_estado_reporte=(SELECT id_estado_reporte FROM estados_reporte_ciudadano WHERE nombre=$1), id_sismologo_revision=$2, fecha_revision=NOW(), observacion_revision=$3 WHERE id_reporte=$4 AND id_estado_reporte=(SELECT id_estado_reporte FROM estados_reporte_ciudadano WHERE nombre='Pendiente') RETURNING id_reporte AS "idReporte", fecha_revision AS "fechaRevision", observacion_revision AS "observacionRevision"`, [d.estado,uid,d.observacion?.trim() || null,id]);
    if (!rows.length) {
      const exists = await this.db.query('SELECT 1 FROM reportes_ciudadanos WHERE id_reporte=$1', [id]);
      if (!exists.length) throw new NotFoundException('Reporte no encontrado');
      throw new ConflictException('Este reporte ya fue revisado');
    }
    return { ...rows[0], estado: d.estado };
  }
  async crearAlerta(uid: number, d: any) {
    if (!d.coberturaGlobal && (!d.macrodistritos?.length)) throw new BadRequestException('Indique cobertura global o al menos un macrodistrito');
    return this.db.transaction(async (manager) => {
      const state = await manager.query("SELECT id_estado_alerta FROM estados_alerta WHERE nombre='Activa'");
      if (!state.length) throw new BadRequestException('No está configurado el estado Activa para alertas');
      const level = d.idNivelAlerta ? [{id_nivel_alerta:d.idNivelAlerta}] : await manager.query("SELECT id_nivel_alerta FROM niveles_alerta WHERE nombre='Informativa' LIMIT 1");
      if (!level.length) throw new BadRequestException('No existe el nivel de alerta seleccionado');
      if (d.idSismo) {
        const event = await manager.query('SELECT 1 FROM sismos WHERE id_sismo=$1', [d.idSismo]);
        if (!event.length) throw new BadRequestException('El evento sísmico indicado no existe');
      }
      if (!d.coberturaGlobal) {
        const found = await manager.query('SELECT COUNT(DISTINCT id_macrodistrito)::int AS total FROM macrodistritos WHERE id_macrodistrito=ANY($1::int[])', [d.macrodistritos]);
        if (found[0].total !== [...new Set(d.macrodistritos)].length) throw new BadRequestException('Uno o más macrodistritos no existen');
      }
      const created = await manager.query('INSERT INTO alertas (id_sismo,id_nivel_alerta,id_estado_alerta,id_usuario_emisor,titulo,mensaje,cobertura_global) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id_alerta AS id', [d.idSismo ?? null,level[0].id_nivel_alerta,state[0].id_estado_alerta,uid,d.titulo||null,d.mensaje,d.coberturaGlobal ?? false]);
      const alertId = created[0].id;
      for (const macroId of d.coberturaGlobal ? [] : [...new Set(d.macrodistritos)]) await manager.query('INSERT INTO alertas_macrodistritos (id_alerta,id_macrodistrito) VALUES ($1,$2)', [alertId,macroId]);
      await manager.query(`INSERT INTO notificaciones (id_usuario,id_alerta,mensaje)
        SELECT DISTINCT s.id_usuario, $1::integer, $2::varchar
        FROM suscripciones_alerta s
        WHERE s.activa=true
          AND ($3::boolean OR s.id_macrodistrito=ANY($4::integer[]))
        ON CONFLICT DO NOTHING`, [Number(alertId), d.mensaje, Boolean(d.coberturaGlobal), d.macrodistritos ?? []]);
      const count = await manager.query('SELECT COUNT(*)::int AS total FROM notificaciones WHERE id_alerta=$1', [alertId]);
      return { idAlerta: alertId, notificacionesCreadas: count[0].total };
    });
  }
  async cerrarAlerta(uid: number, id: number) {
    const rows = await this.db.query(`UPDATE alertas
      SET id_estado_alerta=(SELECT id_estado_alerta FROM estados_alerta WHERE nombre='Cerrada'), fecha_cierre=NOW()
      WHERE id_alerta=$1 AND id_estado_alerta=(SELECT id_estado_alerta FROM estados_alerta WHERE nombre='Activa')
      RETURNING id_alerta AS "idAlerta", fecha_cierre AS "fechaCierre"`, [id]);
    if (!rows.length) {
      const exists = await this.db.query('SELECT 1 FROM alertas WHERE id_alerta=$1', [id]);
      if (!exists.length) throw new NotFoundException('Alerta no encontrada');
      throw new ConflictException('La alerta ya se encuentra cerrada');
    }
    await this.db.query(`UPDATE notificaciones SET mensaje='ALERTA CERRADA: ' || mensaje
      WHERE id_alerta=$1 AND leida=false`, [id]);
    return { ...rows[0], estado: 'Cerrada', cerradaPor: uid };
  }
}
