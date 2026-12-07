import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RoleName } from '../../common/constants/roles.constant';
import { FiltrosEstadisticasDto } from './dto/filtros-estadisticas.dto';
import { CrearInformeDto, FiltrosInformesDto, SeccionesInformeDto } from './dto/informes.dto';
import { EstadisticasService, validarFechaIso } from './estadisticas.service';
import { ExportacionService, FORMATOS, Formato } from './exportacion.service';
import { InformesStorageService } from './informes-storage.service';
import { construirAnalisis } from './interpretacion.util';
import { SECCIONES_IDS } from './secciones-informe';

const SELECT_INFORME = `
  SELECT i.id_informe AS "idInforme",
         i.titulo,
         i.tipo_informe AS "tipoInforme",
         i.tipo_estadistica AS "tipoEstadistica",
         to_char(i.periodo_inicio, 'YYYY-MM-DD') AS "periodoInicio",
         to_char(i.periodo_fin, 'YYYY-MM-DD') AS "periodoFin",
         i.id_municipio AS "idMunicipio", mu.nombre AS municipio,
         i.id_macrodistrito AS "idMacrodistrito", md.nombre AS macrodistrito,
         i.magnitud_min::float AS "magnitudMin",
         i.magnitud_max::float AS "magnitudMax",
         i.clasificacion_profundidad AS "clasificacionProfundidad",
         i.observaciones,
         i.conclusiones_tecnicas AS "conclusionesTecnicas",
         i.recomendaciones,
         to_char(i.fecha_generacion, 'YYYY-MM-DD HH24:MI:SS') AS "fechaGeneracion",
         i.id_usuario_responsable AS "idUsuarioResponsable",
         TRIM(u.nombre || ' ' || u.apellidos) AS responsable`;

const FROM_INFORME = `
  FROM informes i
  INNER JOIN usuarios u ON u.id_usuario = i.id_usuario_responsable
  LEFT JOIN municipios mu ON mu.id_municipio = i.id_municipio
  LEFT JOIN macrodistritos md ON md.id_macrodistrito = i.id_macrodistrito`;

@Injectable()
export class InformesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly estadisticas: EstadisticasService,
    private readonly exportacion: ExportacionService,
    private readonly storage: InformesStorageService,
  ) {}

  // ------------------------------------------------------------------
  // Utilidades
  // ------------------------------------------------------------------

  private nombresRoles(roles: any[]): string[] {
    return (roles || []).map((r: any) => (typeof r === 'string' ? r : r?.nombre));
  }

  private esSismologo(roles: any[]): boolean {
    return this.nombresRoles(roles).includes(RoleName.SISMOLOGO);
  }

  private esAdmin(roles: any[]): boolean {
    return this.nombresRoles(roles).includes(RoleName.ADMINISTRADOR);
  }

  private filtros(p: any): FiltrosEstadisticasDto {
    return {
      fechaDesde: p.periodoInicio,
      fechaHasta: p.periodoFin,
      idMunicipio: p.idMunicipio ?? undefined,
      idMacrodistrito: p.idMacrodistrito ?? undefined,
      magnitudMin: p.magnitudMin ?? undefined,
      magnitudMax: p.magnitudMax ?? undefined,
      clasificacionProfundidad: p.clasificacionProfundidad ?? undefined,
      agrupacion: p.agrupacion ?? 'mes',
    };
  }

  private slug(texto: string): string {
    return (
      texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60) || 'informe'
    );
  }

  private validar(dto: CrearInformeDto, roles: any[]): void {
    const sismologo = this.esSismologo(roles);
    if (!sismologo) {
      throw new ForbiddenException('Solo el Sismólogo puede generar informes');
    }
    if (dto.tipoInforme === 'TECNICO' && !sismologo) {
      throw new ForbiddenException('Solo el Sismólogo puede elaborar informes técnicos');
    }
    if (!sismologo && (dto.observaciones || dto.conclusionesTecnicas || dto.recomendaciones)) {
      throw new ForbiddenException(
        'Solo el Sismólogo puede incorporar observaciones, conclusiones técnicas y recomendaciones',
      );
    }
    validarFechaIso(dto.periodoInicio, 'El inicio del período');
    validarFechaIso(dto.periodoFin, 'El fin del período');
    if (dto.periodoFin < dto.periodoInicio) {
      throw new BadRequestException('El fin del período no puede ser anterior al inicio');
    }
    if (dto.magnitudMin != null && dto.magnitudMax != null && dto.magnitudMax < dto.magnitudMin) {
      throw new BadRequestException('La magnitud máxima no puede ser menor que la mínima');
    }
  }

  private async buscar(id: number): Promise<any> {
    const [informe] = await this.dataSource.query(`${SELECT_INFORME} ${FROM_INFORME} WHERE i.id_informe = $1`, [id]);
    if (!informe) throw new NotFoundException('El informe no existe');
    return informe;
  }

  /** Sismólogo: solo sus informes. Administrador: todos. */
  private verificarAcceso(idResponsable: number, idUsuario: number, roles: any[]): void {
    if (!this.esAdmin(roles) && idResponsable !== idUsuario) {
      throw new ForbiddenException('No tiene permisos para acceder a este informe');
    }
  }

  private async auditar(idUsuario: number, accion: string, entidad: string, idRegistro: number) {
    try {
      await this.dataSource.query(
        `INSERT INTO auditoria_sistema (id_usuario, modulo, accion, entidad_afectada, id_registro_afectado)
         VALUES ($1, 'INFORMES', $2, $3, $4)`,
        [idUsuario, accion, entidad, idRegistro],
      );
    } catch {
      // la auditoría nunca debe bloquear la operación principal
    }
  }

  // ------------------------------------------------------------------
  // RF7.04 - Previsualizar y crear
  // ------------------------------------------------------------------

  /** Calcula resultados con los parámetros indicados sin guardar nada. */
  async previsualizar(dto: CrearInformeDto, roles: any[]) {
    this.validar(dto, roles);
    const resultados = await this.estadisticas.resultadosPorTipo(dto.tipoEstadistica, this.filtros(dto));
    return { parametros: dto, resultados, analisis: construirAnalisis(dto, resultados) };
  }

  async crear(dto: CrearInformeDto, idUsuario: number, roles: any[]) {
    this.validar(dto, roles);
    const texto = (v?: string) => (v && v.trim() ? v.trim() : null);

    const [fila] = await this.dataSource.query(
      `INSERT INTO informes (id_usuario_responsable, tipo_informe, tipo_estadistica, titulo,
                             periodo_inicio, periodo_fin, id_municipio, id_macrodistrito,
                             magnitud_min, magnitud_max, clasificacion_profundidad,
                             observaciones, conclusiones_tecnicas, recomendaciones)
       VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING id_informe AS "idInforme"`,
      [
        idUsuario,
        dto.tipoInforme,
        dto.tipoEstadistica,
        dto.titulo.trim(),
        dto.periodoInicio,
        dto.periodoFin,
        dto.idMunicipio ?? null,
        dto.idMacrodistrito ?? null,
        dto.magnitudMin ?? null,
        dto.magnitudMax ?? null,
        dto.clasificacionProfundidad ?? null,
        texto(dto.observaciones),
        texto(dto.conclusionesTecnicas),
        texto(dto.recomendaciones),
      ],
    );
    await this.auditar(idUsuario, 'GENERACION', 'informes', fila.idInforme);
    return this.obtener(fila.idInforme, idUsuario, roles);
  }

  // ------------------------------------------------------------------
  // RF7.07 - Historial y consulta
  // ------------------------------------------------------------------

  async listar(filtros: FiltrosInformesDto, idUsuario: number, roles: any[]) {
    const pagina = filtros.pagina || 1;
    const limite = filtros.limite || 10;
    const params: any[] = [];
    let where = '';
    if (!this.esAdmin(roles)) {
      params.push(idUsuario);
      where = 'WHERE i.id_usuario_responsable = $1';
    }

    const [{ total }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM informes i ${where}`,
      params,
    );
    const datos = await this.dataSource.query(
      `${SELECT_INFORME},
         (SELECT COALESCE(array_agg(DISTINCT d.formato), '{}')
            FROM informes_documentos d WHERE d.id_informe = i.id_informe) AS formatos
       ${FROM_INFORME} ${where}
       ORDER BY i.fecha_generacion DESC, i.id_informe DESC
       LIMIT ${limite} OFFSET ${(pagina - 1) * limite}`,
      params,
    );
    return {
      datos,
      paginacion: { pagina, limite, total, totalPaginas: Math.max(1, Math.ceil(total / limite)) },
    };
  }

  async obtener(id: number, idUsuario: number, roles: any[]) {
    const informe = await this.buscar(id);
    this.verificarAcceso(informe.idUsuarioResponsable, idUsuario, roles);

    const [resultados, documentos] = await Promise.all([
      this.estadisticas.resultadosPorTipo(informe.tipoEstadistica, this.filtros(informe)),
      this.dataSource.query(
        `SELECT d.id_documento AS "idDocumento", d.formato, d.nombre_archivo AS "nombreArchivo",
                d.tamano_bytes::int AS "tamanoBytes",
                to_char(d.fecha_generacion, 'YYYY-MM-DD HH24:MI:SS') AS "fechaGeneracion",
                TRIM(u.nombre || ' ' || u.apellidos) AS "generadoPor"
         FROM informes_documentos d
         INNER JOIN usuarios u ON u.id_usuario = d.id_usuario_generador
         WHERE d.id_informe = $1 ORDER BY d.fecha_generacion DESC`,
        [id],
      ),
    ]);
    return { ...informe, resultados, documentos };
  }

  // ------------------------------------------------------------------
  // RF7.05 - Exportación y descarga
  // ------------------------------------------------------------------

  async exportar(id: number, formato: Formato, idUsuario: number, roles: any[], opciones: SeccionesInformeDto = {}) {
    if (!this.esSismologo(roles)) {
      throw new ForbiddenException('Solo el Sismólogo puede generar nuevas exportaciones');
    }
    const informe = await this.buscar(id);
    this.verificarAcceso(informe.idUsuarioResponsable, idUsuario, roles);

    const resultados = await this.estadisticas.resultadosPorTipo(
      informe.tipoEstadistica,
      { ...this.filtros(informe), agrupacion: opciones.agrupacion ?? 'mes' },
      true,
    );
    const secciones = opciones.secciones;
    const conclusiones = opciones.conclusionesPorSeccion ?? {};
    const graficas = opciones.graficasPorSeccion ?? {};
    const tiposGraficaValidos = ['BARRAS_VERTICALES', 'BARRAS_HORIZONTALES', 'DONA', 'CIRCULAR', 'LINEAS', 'BARRAS_APILADAS'];
    if (secciones) {
      const invalidas = secciones.filter((id) => !SECCIONES_IDS.includes(id));
      if (invalidas.length) throw new BadRequestException('La selección contiene análisis no válidos');
    }
    for (const [idSeccion, tipo] of Object.entries(graficas)) {
      if (!SECCIONES_IDS.includes(idSeccion) || !tiposGraficaValidos.includes(tipo)) {
        throw new BadRequestException('La selección de gráficas contiene valores no válidos');
      }
    }
    for (const [idSeccion, texto] of Object.entries(conclusiones)) {
      if (!SECCIONES_IDS.includes(idSeccion) || typeof texto !== 'string' || texto.length > 5000) {
        throw new BadRequestException('Las conclusiones por análisis contienen datos no válidos');
      }
    }
    const buffer = await this.exportacion.generar(formato, informe, resultados, secciones, conclusiones, graficas);
    const { ext, mime } = FORMATOS[formato];

    const archivo = `informe-${id}-${Date.now()}.${ext}`;
    const ruta = await this.storage.guardar(`informes/${id}/${archivo}`, buffer, mime);

    const nombre = `informe_${id}_${this.slug(informe.titulo)}.${ext}`;
    const [doc] = await this.dataSource.query(
      `INSERT INTO informes_documentos (id_informe, id_usuario_generador, formato,
                                        nombre_archivo, ruta_almacenamiento, tamano_bytes)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_documento AS "idDocumento"`,
      [id, idUsuario, formato, nombre, ruta, buffer.length],
    );
    await this.auditar(idUsuario, 'EXPORTACION', 'informes_documentos', doc.idDocumento);
    return { buffer, nombre, mime, idDocumento: doc.idDocumento as number };
  }

  /** Vuelve a descargar un documento ya generado (RF7.07). */
  async descargarDocumento(idDocumento: number, idUsuario: number, roles: any[]) {
    const [doc] = await this.dataSource.query(
      `SELECT d.id_documento AS "idDocumento", d.formato, d.nombre_archivo AS "nombreArchivo",
              d.ruta_almacenamiento AS ruta, i.id_usuario_responsable AS "idResponsable"
       FROM informes_documentos d
       INNER JOIN informes i ON i.id_informe = d.id_informe
       WHERE d.id_documento = $1`,
      [idDocumento],
    );
    if (!doc) throw new NotFoundException('El documento no existe');
    this.verificarAcceso(doc.idResponsable, idUsuario, roles);

    const buffer = await this.storage.leer(doc.ruta ?? '');
    await this.auditar(idUsuario, 'DESCARGA', 'informes_documentos', idDocumento);
    return {
      buffer,
      nombre: doc.nombreArchivo as string,
      mime: FORMATOS[doc.formato as Formato].mime,
      idDocumento,
    };
  }
}
