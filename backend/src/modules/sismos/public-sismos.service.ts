import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { encodeSismoCodigo } from '../../common/utils/sismo-codigo.util';
import { PublicSismosQueryDto } from './dto/public-sismos-query.dto';
import { Sismo } from './entities/sismo.entity';

@Injectable()
export class PublicSismosService {
  constructor(private readonly dataSource: DataSource) {}

  async catalogo(filtros: PublicSismosQueryDto) {
    const pagina = filtros.pagina || 1;
    const limite = filtros.limite || 10;
    const base = this.aplicarFiltros(this.consultaPublicada(), filtros);
    const total = await base.clone().getCount();
    const eventos = await base.clone().orderBy('sismo.fechaHoraUtc', 'DESC').skip((pagina - 1) * limite).take(limite).getMany();
    const mapa = await base.clone().orderBy('sismo.fechaHoraUtc', 'DESC').take(1000).getMany();
    const area = await this.areaUrbana();
    return {
      eventos: eventos.map((e) => this.presentar(e, area)),
      mapaEventos: mapa.map((e) => this.presentar(e, area)),
      paginacion: { pagina, limite, total, totalPaginas: Math.max(1, Math.ceil(total / limite)) },
      mapaTruncado: total > 1000,
      referenciaCartografica: 'WGS 84 (EPSG:4326)',
      areaUrbana: area,
    };
  }

  async detalle(idSismo: number) {
    const evento = await this.consultaPublicada().andWhere('sismo.idSismo=:idSismo', { idSismo }).getOne();
    if (!evento) throw new NotFoundException('El evento publicado no existe');
    return this.presentar(evento, await this.areaUrbana());
  }

  async activo() {
    const evento = await this.consultaPublicada()
      .orderBy('sismo.fechaHoraUtc', 'DESC')
      .take(1)
      .getOne();
    if (!evento) return null;
    return this.presentar(evento, await this.areaUrbana());
  }

  async resumenDashboard() {
    const area = await this.areaUrbana();
    const ultimo = await this.consultaPublicada()
      .orderBy('sismo.fechaHoraUtc', 'DESC')
      .take(1)
      .getOne();

    const masGrave = await this.consultaPublicada()
      .orderBy('sismo.magnitud', 'DESC')
      .addOrderBy('sismo.fechaHoraUtc', 'DESC')
      .take(1)
      .getOne();

    const [statsMes] = await this.dataSource.query(`
      SELECT
        COUNT(*)::int AS "totalEventos",
        ROUND(AVG(s.magnitud), 2) AS "magnitudPromedio",
        MAX(s.magnitud) AS "magnitudMaxima",
        MIN(s.magnitud) AS "magnitudMinima"
      FROM sismos s
      INNER JOIN estados_sismo e ON e.id_estado_sismo = s.id_estado_sismo
      WHERE e.nombre = 'Publicado'
        AND ${this.alcancePublicoSql('s')}
        AND s.fecha_hora_utc >= NOW() - INTERVAL '30 days'
    `);

    const [statsTotal] = await this.dataSource.query(`
      SELECT COUNT(*)::int AS "totalPublicados"
      FROM sismos s
      INNER JOIN estados_sismo e ON e.id_estado_sismo = s.id_estado_sismo
      WHERE e.nombre = 'Publicado'
        AND ${this.alcancePublicoSql('s')}
    `);

    let reportesMasGravesUltimoSismo: any[] = [];
    if (ultimo) {
      const filasReportes = await this.dataSource.query(
        `SELECT
           r.id_reporte AS "idReporte",
           m.nombre AS "macrodistrito",
           i.grado AS "grado",
           i.numero_romano AS "numeroRomano",
           i.nombre AS "intensidadNombre",
           r.danos AS "danos",
           r.comentario AS "comentario",
           er.nombre AS "estado",
           r.fecha_reporte AS "fechaReporte"
         FROM reportes_ciudadanos r
         INNER JOIN macrodistritos m ON m.id_macrodistrito = r.id_macrodistrito
         INNER JOIN intensidades_mmi i ON i.id_intensidad = r.id_intensidad
         INNER JOIN estados_reporte_ciudadano er ON er.id_estado_reporte = r.id_estado_reporte
         WHERE r.id_sismo = $1
           AND er.nombre <> 'Rechazado'
         ORDER BY CASE WHEN er.nombre = 'Validado' THEN 0 ELSE 1 END,
                  i.grado DESC,
                  r.fecha_reporte DESC
         LIMIT 3`,
        [ultimo.idSismo],
      );
      reportesMasGravesUltimoSismo = filasReportes.map((r: any) => ({
        idReporte: r.idReporte,
        macrodistrito: r.macrodistrito,
        grado: Number(r.grado),
        numeroRomano: r.numeroRomano,
        intensidadNombre: r.intensidadNombre,
        danos: r.danos
          ? String(r.danos)
              .split(',')
              .map((d) => d.trim())
              .filter(Boolean)
          : [],
        comentario: r.comentario,
        estado: r.estado,
        fechaReporte: r.fechaReporte,
      }));
    }

    return {
      ultimoSismo: ultimo ? this.presentar(ultimo, area) : null,
      reportesMasGravesUltimoSismo,
      sismoMasGrave: masGrave ? this.presentar(masGrave, area) : null,
      estadisticasMes: {
        totalEventos: statsMes?.totalEventos ?? 0,
        magnitudPromedio: statsMes?.magnitudPromedio !== null && statsMes?.magnitudPromedio !== undefined
          ? Number(statsMes.magnitudPromedio)
          : null,
        magnitudMaxima: statsMes?.magnitudMaxima !== null && statsMes?.magnitudMaxima !== undefined
          ? Number(statsMes.magnitudMaxima)
          : null,
        magnitudMinima: statsMes?.magnitudMinima !== null && statsMes?.magnitudMinima !== undefined
          ? Number(statsMes.magnitudMinima)
          : null,
        totalPublicados: statsTotal?.totalPublicados ?? 0,
      },
    };
  }

  async ubicaciones() {
    const filas = await this.dataSource.query(`SELECT DISTINCT TRIM(s.observacion_referencia) AS nombre FROM sismos s INNER JOIN estados_sismo e ON e.id_estado_sismo=s.id_estado_sismo WHERE e.nombre='Publicado' AND ${this.alcancePublicoSql('s')} AND NULLIF(TRIM(s.observacion_referencia),'') IS NOT NULL ORDER BY nombre`);
    return filas.map((fila: any) => fila.nombre);
  }

  async territorios() {
    const municipios = await this.dataSource.query(`SELECT id_municipio AS "idMunicipio", nombre, departamento FROM municipios WHERE departamento='La Paz' ORDER BY nombre`);
    const macrodistritos = await this.dataSource.query(`SELECT md.id_macrodistrito AS "idMacrodistrito", md.id_municipio AS "idMunicipio", md.nombre FROM macrodistritos md INNER JOIN municipios mu ON mu.id_municipio=md.id_municipio WHERE mu.departamento='La Paz' ORDER BY md.nombre`);
    return { municipios, macrodistritos };
  }

  private async areaUrbana() {
    const [area] = await this.dataSource.query(`SELECT nombre, latitud_centro AS "latitudCentro", longitud_centro AS "longitudCentro", radio_km AS "radioKm", fuente, es_oficial AS "esOficial" FROM areas_urbanas_referencia WHERE activa=TRUE ORDER BY id_area LIMIT 1`);
    return area || null;
  }

  private consultaPublicada() {
    return this.dataSource.getRepository(Sismo).createQueryBuilder('sismo')
      .innerJoinAndSelect('sismo.tipoMagnitud', 'tipoMagnitud')
      .innerJoinAndSelect('sismo.estado', 'estado')
      .leftJoinAndSelect('sismo.fuentes', 'sismoFuente')
      .leftJoinAndSelect('sismoFuente.fuente', 'fuente')
      .leftJoinAndSelect('sismo.municipio', 'municipio')
      .leftJoinAndSelect('sismo.macrodistrito', 'macrodistrito')
      .where('estado.nombre=:estado', { estado: 'Publicado' })
      .andWhere(this.alcancePublicoSql('sismo'));
  }

  private aplicarFiltros(query: SelectQueryBuilder<Sismo>, f: PublicSismosQueryDto) {
    if (f.fechaDesde) query.andWhere('sismo.fechaHoraUtc>=:fechaDesde', { fechaDesde: f.fechaDesde });
    if (f.fechaHasta) query.andWhere('sismo.fechaHoraUtc<=:fechaHasta', { fechaHasta: f.fechaHasta });
    if (f.magnitudMin !== undefined) query.andWhere('sismo.magnitud>=:magnitudMin', { magnitudMin: f.magnitudMin });
    if (f.magnitudMax !== undefined) query.andWhere('sismo.magnitud<=:magnitudMax', { magnitudMax: f.magnitudMax });
    if (f.idMunicipio) query.andWhere('sismo.idMunicipio=:idMunicipio', { idMunicipio: f.idMunicipio });
    if (f.idMacrodistrito) query.andWhere('sismo.idMacrodistrito=:idMacrodistrito', { idMacrodistrito: f.idMacrodistrito });
    if (f.ubicacion) query.andWhere('LOWER(sismo.observacionReferencia) LIKE LOWER(:ubicacion)', { ubicacion: `%${f.ubicacion.trim()}%` });
    if (f.departamento) query.andWhere('LOWER(sismo.departamento)=LOWER(:departamento)', { departamento: f.departamento.trim() });
    if (f.provincia) query.andWhere('LOWER(sismo.provincia)=LOWER(:provincia)', { provincia: f.provincia.trim() });
    return query;
  }

  /**
   * Alcance del portal ciudadano: Municipio de La Paz, con los eventos del
   * departamento como contexto sísmico. También se incluyen eventos asignados
   * al municipio o respaldados por un reporte ciudadano validado.
   */
  private alcancePublicoSql(alias: string) {
    return `(
      ${alias}.departamento='La Paz'
      OR EXISTS (
        SELECT 1 FROM municipios mu
         WHERE mu.id_municipio=${alias}.id_municipio
           AND mu.nombre='La Paz' AND mu.departamento='La Paz'
      )
      OR EXISTS (
        SELECT 1 FROM areas_urbanas_referencia au
         WHERE au.activa=TRUE
           AND 6371.0088 * 2 * ASIN(SQRT(
             POWER(SIN(RADIANS((${alias}.latitud-au.latitud_centro)/2)), 2)
             + COS(RADIANS(au.latitud_centro)) * COS(RADIANS(${alias}.latitud))
             * POWER(SIN(RADIANS((${alias}.longitud-au.longitud_centro)/2)), 2)
           )) <= au.radio_km
      )
      OR EXISTS (
        SELECT 1 FROM reportes_ciudadanos rc
        INNER JOIN estados_reporte_ciudadano erc ON erc.id_estado_reporte=rc.id_estado_reporte
         WHERE rc.id_sismo=${alias}.id_sismo AND erc.nombre='Validado'
      )
    )`;
  }

  private presentar(evento: Sismo, area: any) {
    const fuente = evento.fuentes?.find((x) => x.esFuentePrincipal) || evento.fuentes?.[0];
    const distanciaCentro = area ? this.haversineKm(Number(area.latitudCentro), Number(area.longitudCentro), Number(evento.latitud), Number(evento.longitud)) : null;
    return {
      id: evento.idSismo,
      codigoEvento: encodeSismoCodigo(evento.idSismo),
      occurredAt: evento.fechaHoraUtc,
      magnitude: Number(evento.magnitud),
      magnitudeType: evento.tipoMagnitud.codigo, depthKm: Number(evento.profundidadKm),
      latitude: Number(evento.latitud), longitude: Number(evento.longitud),
      location: evento.observacionReferencia || 'Ubicación no especificada',
      country: evento.pais,
      department: evento.departamento,
      province: evento.provincia,
      municipality: evento.municipio ? { id: evento.municipio.idMunicipio, name: evento.municipio.nombre } : null,
      macroDistrict: evento.macrodistrito ? { id: evento.macrodistrito.idMacrodistrito, name: evento.macrodistrito.nombre } : null,
      source: fuente?.fuente?.nombre || 'Fuente no especificada', externalId: fuente?.identificadorExterno || null,
      epicentralDistanceKm: Number(this.haversineKm(-16.4957, -68.1336, Number(evento.latitud), Number(evento.longitud)).toFixed(1)),
      urbanAreaDistanceKm: distanciaCentro === null ? null : Number(Math.max(0, distanciaCentro - Number(area.radioKm)).toFixed(1)),
      urbanAreaName: area?.nombre || null, urbanAreaSource: area?.fuente || null, urbanAreaOfficial: area?.esOficial || false,
    };
  }

  private haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const rad = (v: number) => v * Math.PI / 180;
    const dLat = rad(lat2 - lat1); const dLon = rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371.0088 * 2 * Math.asin(Math.sqrt(a));
  }
}
