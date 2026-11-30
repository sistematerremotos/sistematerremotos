import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ComparativoDto, FiltrosEstadisticasDto } from './dto/filtros-estadisticas.dto';

/** Valida que el texto sea una fecha real AAAA-MM-DD. */
export function validarFechaIso(valor: string, campo: string): void {
  const ok =
    /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    !Number.isNaN(Date.parse(`${valor}T00:00:00Z`)) &&
    new Date(`${valor}T00:00:00Z`).toISOString().startsWith(valor);
  if (!ok) throw new BadRequestException(`${campo} no es una fecha válida (AAAA-MM-DD)`);
}

const FROM_SISMOS =
  'FROM sismos s INNER JOIN estados_sismo e ON e.id_estado_sismo = s.id_estado_sismo';

const CASE_PROFUNDIDAD = `CASE WHEN s.profundidad_km <= 30 THEN 'Superficial'
  WHEN s.profundidad_km <= 70 THEN 'Intermedia' ELSE 'Profunda' END`;

const CLASIFICACIONES_ORDEN = ['Superficial', 'Intermedia', 'Profunda'];
const RANGOS: Record<string, string> = {
  Superficial: '0-30 km',
  Intermedia: '31-70 km',
  Profunda: '>70 km',
};

const AGRUPACIONES: Record<string, [string, string]> = {
  dia: ['day', 'YYYY-MM-DD'],
  mes: ['month', 'YYYY-MM'],
  anio: ['year', 'YYYY'],
};

interface Consulta {
  where: string;
  params: any[];
}

@Injectable()
export class EstadisticasService {
  constructor(private readonly dataSource: DataSource) {}

  // ------------------------------------------------------------------
  // Filtros
  // ------------------------------------------------------------------

  /** Solo eventos oficiales en estado "Publicado" + filtros opcionales. */
  private filtroSismos(f: FiltrosEstadisticasDto): Consulta {
    const cond: string[] = [`e.nombre = 'Publicado'`, `s.pais = 'Bolivia'`];
    const params: any[] = [];
    const p = (valor: any) => {
      params.push(valor);
      return `$${params.length}`;
    };

    if (f.fechaDesde) {
      validarFechaIso(f.fechaDesde, 'La fecha inicial');
      cond.push(`s.fecha_hora_utc >= (${p(f.fechaDesde)}::text || 'T00:00:00Z')::timestamptz`);
    }
    if (f.fechaHasta) {
      validarFechaIso(f.fechaHasta, 'La fecha final');
      cond.push(`s.fecha_hora_utc < ((${p(f.fechaHasta)}::date + 1)::text || 'T00:00:00Z')::timestamptz`);
    }
    if (f.idMunicipio) cond.push(`s.id_municipio = ${p(f.idMunicipio)}`);
    if (f.idMacrodistrito) cond.push(`s.id_macrodistrito = ${p(f.idMacrodistrito)}`);
    if (f.magnitudMin !== undefined && f.magnitudMin !== null) cond.push(`s.magnitud >= ${p(f.magnitudMin)}`);
    if (f.magnitudMax !== undefined && f.magnitudMax !== null) cond.push(`s.magnitud <= ${p(f.magnitudMax)}`);
    if (f.clasificacionProfundidad === 'SUPERFICIAL') cond.push('s.profundidad_km <= 30');
    else if (f.clasificacionProfundidad === 'INTERMEDIA') cond.push('(s.profundidad_km > 30 AND s.profundidad_km <= 70)');
    else if (f.clasificacionProfundidad === 'PROFUNDA') cond.push('s.profundidad_km > 70');

    return { where: cond.join(' AND '), params };
  }

  // ------------------------------------------------------------------
  // RF7.01 - Indicadores
  // ------------------------------------------------------------------

  async resumen(f: FiltrosEstadisticasDto) {
    const { where, params } = this.filtroSismos(f);
    const [fila] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS "totalEventos",
              MAX(s.magnitud)::float AS "magnitudMaxima",
              MIN(s.magnitud)::float AS "magnitudMinima",
              ROUND(AVG(s.magnitud), 2)::float AS "magnitudPromedio",
              ROUND((EXTRACT(EPOCH FROM (MAX(s.fecha_hora_utc) - MIN(s.fecha_hora_utc))) / 86400
                     / NULLIF(COUNT(*) - 1, 0))::numeric, 2)::float AS "intervaloPromedioDias"
       ${FROM_SISMOS} WHERE ${where}`,
      params,
    );
    return fila;
  }

  async profundidad(f: FiltrosEstadisticasDto) {
    const { where, params } = this.filtroSismos(f);
    const filas = await this.dataSource.query(
      `SELECT ${CASE_PROFUNDIDAD} AS clasificacion, COUNT(*)::int AS "totalEventos"
       ${FROM_SISMOS} WHERE ${where} GROUP BY 1`,
      params,
    );
    return CLASIFICACIONES_ORDEN.map((c) => ({
      clasificacion: c,
      rango: RANGOS[c],
      totalEventos: filas.find((x: any) => x.clasificacion === c)?.totalEventos ?? 0,
    }));
  }

  /** RF7.01 / RF7.02: frecuencia por período (dia, mes o anio; por defecto mes). */
  async frecuencia(f: FiltrosEstadisticasDto) {
    const { where, params } = this.filtroSismos(f);
    const [unidad, formato] = AGRUPACIONES[f.agrupacion || 'mes'];
    return this.dataSource.query(
      `SELECT to_char(date_trunc('${unidad}', s.fecha_hora_utc AT TIME ZONE 'UTC'), '${formato}') AS periodo,
              COUNT(*)::int AS "totalEventos",
              ROUND(AVG(s.magnitud), 2)::float AS "magnitudPromedio",
              MAX(s.magnitud)::float AS "magnitudMaxima"
       ${FROM_SISMOS} WHERE ${where} GROUP BY 1 ORDER BY 1`,
      params,
    );
  }

  // ------------------------------------------------------------------
  // RF7.03 - Por macrodistrito (incluye fila "Sin asignar")
  // ------------------------------------------------------------------

  async macrodistritos(f: FiltrosEstadisticasDto) {
    const { where, params } = this.filtroSismos(f);
    const [conteos, catalogo, prof] = await Promise.all([
      this.dataSource.query(
        `SELECT s.id_macrodistrito AS "idMacrodistrito", COUNT(*)::int AS "totalEventos",
                ROUND(AVG(s.magnitud), 2)::float AS "magnitudPromedio",
                MAX(s.magnitud)::float AS "magnitudMaxima"
         ${FROM_SISMOS} WHERE ${where} GROUP BY s.id_macrodistrito`,
        params,
      ),
      this.dataSource.query(
        `SELECT id_macrodistrito AS "idMacrodistrito", nombre FROM macrodistritos ORDER BY id_macrodistrito`,
      ),
      this.dataSource.query(
        `SELECT s.id_macrodistrito AS "idMacrodistrito", ${CASE_PROFUNDIDAD} AS clasificacion,
                COUNT(*)::int AS total
         ${FROM_SISMOS} WHERE ${where} GROUP BY s.id_macrodistrito, 2`,
        params,
      ),
    ]);

    const mapa = new Map<number | null, any>(conteos.map((c: any) => [c.idMacrodistrito, c]));

    let base: any[] = catalogo.map((m: any) => {
      const c = mapa.get(m.idMacrodistrito);
      return {
        idMacrodistrito: m.idMacrodistrito,
        macrodistrito: m.nombre,
        totalEventos: c?.totalEventos ?? 0,
        magnitudPromedio: c?.magnitudPromedio ?? null,
        magnitudMaxima: c?.magnitudMaxima ?? null,
      };
    });
    if (f.idMacrodistrito) base = base.filter((x) => x.idMacrodistrito === f.idMacrodistrito);

    const ranking: any[] = base
      .map((x) => ({ ...x, ranking: 1 + base.filter((y) => y.totalEventos > x.totalEventos).length }))
      .sort((a, b) => a.ranking - b.ranking || a.macrodistrito.localeCompare(b.macrodistrito));

    const sin = mapa.get(null);
    if (sin && !f.idMacrodistrito) {
      ranking.push({
        idMacrodistrito: null,
        macrodistrito: 'Sin asignar',
        totalEventos: sin.totalEventos,
        magnitudPromedio: sin.magnitudPromedio,
        magnitudMaxima: sin.magnitudMaxima,
        ranking: null,
      });
    }

    const profundidadPorMacrodistrito = ranking.map((r) => {
      const fila: any = { macrodistrito: r.macrodistrito };
      for (const c of CLASIFICACIONES_ORDEN) {
        fila[c] =
          prof.find((p: any) => p.idMacrodistrito === r.idMacrodistrito && p.clasificacion === c)?.total ?? 0;
      }
      return fila;
    });

    return { ranking, profundidadPorMacrodistrito };
  }

  // ------------------------------------------------------------------
  // RF7.06 - Participacion ciudadana (solo agregados, sin datos personales)
  // ------------------------------------------------------------------

  async participacion(f: FiltrosEstadisticasDto) {
    const cond: string[] = [];
    const params: any[] = [];
    const p = (valor: any) => {
      params.push(valor);
      return `$${params.length}`;
    };
    if (f.fechaDesde) {
      validarFechaIso(f.fechaDesde, 'La fecha inicial');
      cond.push(`r.fecha_reporte >= ${p(f.fechaDesde)}::date`);
    }
    if (f.fechaHasta) {
      validarFechaIso(f.fechaHasta, 'La fecha final');
      cond.push(`r.fecha_reporte < (${p(f.fechaHasta)}::date + 1)`);
    }
    if (f.idMacrodistrito) cond.push(`r.id_macrodistrito = ${p(f.idMacrodistrito)}`);
    if (f.idMunicipio) {
      cond.push(
        `r.id_macrodistrito IN (SELECT id_macrodistrito FROM macrodistritos WHERE id_municipio = ${p(f.idMunicipio)})`,
      );
    }
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
    const q = (sql: string) => this.dataSource.query(sql, params);

    const [totales, estados, porEstado, porMacrodistrito, porIntensidad] = await Promise.all([
      q(`SELECT COUNT(*)::int AS "totalReportes",
                COUNT(DISTINCT CASE WHEN e.nombre = 'Publicado' THEN r.id_sismo END)::int AS "eventosOficialesAsociados"
         FROM reportes_ciudadanos r
         LEFT JOIN sismos s ON s.id_sismo = r.id_sismo
         LEFT JOIN estados_sismo e ON e.id_estado_sismo = s.id_estado_sismo
         ${where}`),
      this.dataSource.query(`SELECT nombre FROM estados_reporte_ciudadano ORDER BY id_estado_reporte`),
      q(`SELECT er.nombre AS estado, COUNT(*)::int AS "totalReportes"
         FROM reportes_ciudadanos r
         INNER JOIN estados_reporte_ciudadano er ON er.id_estado_reporte = r.id_estado_reporte
         ${where} GROUP BY er.nombre`),
      q(`SELECT md.nombre AS macrodistrito, COUNT(*)::int AS "totalReportes"
         FROM reportes_ciudadanos r
         INNER JOIN macrodistritos md ON md.id_macrodistrito = r.id_macrodistrito
         ${where} GROUP BY md.nombre ORDER BY "totalReportes" DESC, md.nombre`),
      q(`SELECT i.grado, i.numero_romano AS "numeroRomano", i.nombre, COUNT(*)::int AS "totalReportes"
         FROM reportes_ciudadanos r
         INNER JOIN intensidades_mmi i ON i.id_intensidad = r.id_intensidad
         ${where} GROUP BY i.grado, i.numero_romano, i.nombre ORDER BY i.grado`),
    ]);

    const total: number = totales[0].totalReportes;
    return {
      totalReportes: total,
      eventosOficialesAsociados: totales[0].eventosOficialesAsociados,
      porEstado: estados.map((e: any) => {
        const n = porEstado.find((x: any) => x.estado === e.nombre)?.totalReportes ?? 0;
        return {
          estado: e.nombre,
          totalReportes: n,
          porcentaje: total > 0 ? Number(((n * 100) / total).toFixed(2)) : 0,
        };
      }),
      porMacrodistrito,
      porIntensidad,
    };
  }

  // ------------------------------------------------------------------
  // RF7.02 - Comparativo entre dos periodos
  // ------------------------------------------------------------------

  async comparativo(dto: ComparativoDto) {
    const comunes = { idMunicipio: dto.idMunicipio, idMacrodistrito: dto.idMacrodistrito };
    const a: FiltrosEstadisticasDto = { ...comunes, fechaDesde: dto.desdeA, fechaHasta: dto.hastaA };
    const b: FiltrosEstadisticasDto = { ...comunes, fechaDesde: dto.desdeB, fechaHasta: dto.hastaB };

    const [resumenA, resumenB, profA, profB] = await Promise.all([
      this.resumen(a),
      this.resumen(b),
      this.profundidad(a),
      this.profundidad(b),
    ]);

    const redondear = (n: number) => Number(n.toFixed(2));
    return {
      periodoA: { desde: dto.desdeA, hasta: dto.hastaA, resumen: resumenA, profundidad: profA },
      periodoB: { desde: dto.desdeB, hasta: dto.hastaB, resumen: resumenB, profundidad: profB },
      variaciones: {
        variacionFrecuenciaPorcentaje:
          resumenA.totalEventos > 0
            ? redondear(((resumenB.totalEventos - resumenA.totalEventos) * 100) / resumenA.totalEventos)
            : null,
        variacionMagnitudPromedio:
          resumenA.magnitudPromedio !== null && resumenB.magnitudPromedio !== null
            ? redondear(resumenB.magnitudPromedio - resumenA.magnitudPromedio)
            : null,
      },
      nota: 'Análisis estadístico e histórico. No constituye una predicción de futuros terremotos.',
    };
  }

  // ------------------------------------------------------------------
  // Dashboard y resultados para informes
  // ------------------------------------------------------------------

  async dashboard(f: FiltrosEstadisticasDto) {
    const [resumen, profundidad, frecuencia, macrodistritos, participacion] = await Promise.all([
      this.resumen(f),
      this.profundidad(f),
      this.frecuencia(f),
      this.macrodistritos(f),
      this.participacion(f),
    ]);
    return {
      resumen,
      profundidad,
      frecuencia,
      macrodistritos,
      participacion,
      generadoEn: new Date().toISOString(),
    };
  }

  /** Registros individuales (solo para exportaciones CSV/XLSX). */
  async eventos(f: FiltrosEstadisticasDto, limite = 5000) {
    const { where, params } = this.filtroSismos(f);
    return this.dataSource.query(
      `SELECT s.id_sismo AS "idSismo",
              to_char(s.fecha_hora_utc AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') AS "fechaUtc",
              to_char(s.fecha_hora_utc AT TIME ZONE 'America/La_Paz', 'YYYY-MM-DD HH24:MI:SS') AS "fechaBot",
              s.magnitud::float AS magnitud, tm.codigo AS "tipoMagnitud",
              s.profundidad_km::float AS "profundidadKm", ${CASE_PROFUNDIDAD} AS clasificacion,
              s.latitud::float AS latitud, s.longitud::float AS longitud,
              COALESCE(md.nombre, 'Sin asignar') AS macrodistrito,
              s.observacion_referencia AS ubicacion
       ${FROM_SISMOS}
       INNER JOIN tipos_magnitud tm ON tm.id_tipo_magnitud = s.id_tipo_magnitud
       LEFT JOIN macrodistritos md ON md.id_macrodistrito = s.id_macrodistrito
       WHERE ${where}
       ORDER BY s.fecha_hora_utc DESC
       LIMIT ${Number(limite)}`,
      params,
    );
  }

  /** Calcula solo las secciones que corresponden al tipo de estadistica del informe. */
  async resultadosPorTipo(tipo: string, f: FiltrosEstadisticasDto, incluirEventos = false) {
    const r: any = {};
    const quiere = (...tipos: string[]) => tipo === 'GENERAL' || tipos.includes(tipo);

    if (tipo !== 'PARTICIPACION') r.resumen = await this.resumen(f);
    if (quiere('ACTIVIDAD')) r.frecuencia = await this.frecuencia(f);
    if (quiere('PROFUNDIDAD')) r.profundidad = await this.profundidad(f);
    if (quiere('MACRODISTRITO')) r.macrodistritos = await this.macrodistritos(f);
    if (quiere('PARTICIPACION')) r.participacion = await this.participacion(f);
    if (incluirEventos && tipo !== 'PARTICIPACION') r.eventos = await this.eventos(f);
    return r;
  }
}
