import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { decodeSismoCodigo } from '../../common/utils/sismo-codigo.util';
import { Macrodistrito } from '../subscriptions/entities/macrodistrito.entity';
import { Sismo } from '../sismos/entities/sismo.entity';
import { AuditarReporteDto } from './dto/auditar-reporte.dto';
import { CreateReporteDto } from './dto/create-reporte.dto';
import { FilterReportesDto } from './dto/filter-reportes.dto';
import { EstadoReporteCiudadano } from './entities/estado-reporte.entity';
import { IntensidadMmi } from './entities/intensidad-mmi.entity';
import { ReporteCiudadano } from './entities/reporte-ciudadano.entity';

@Injectable()
export class ReportesService {
  constructor(
    @InjectRepository(ReporteCiudadano)
    private readonly reporteRepo: Repository<ReporteCiudadano>,
    @InjectRepository(IntensidadMmi)
    private readonly intensidadRepo: Repository<IntensidadMmi>,
    @InjectRepository(EstadoReporteCiudadano)
    private readonly estadoRepo: Repository<EstadoReporteCiudadano>,
    @InjectRepository(Macrodistrito)
    private readonly macrodistritoRepo: Repository<Macrodistrito>,
    @InjectRepository(Sismo)
    private readonly sismoRepo: Repository<Sismo>,
    private readonly dataSource: DataSource,
  ) {}

  async catalogoIntensidades() {
    return this.intensidadRepo.find({ order: { grado: 'ASC' } });
  }

  async crear(dto: CreateReporteDto, idUsuario: number) {
    const macrodistrito = await this.macrodistritoRepo.findOne({
      where: { idMacrodistrito: dto.idMacrodistrito },
    });
    if (!macrodistrito) {
      throw new NotFoundException('El macrodistrito especificado no existe');
    }

    const intensidad = await this.intensidadRepo.findOne({
      where: { idIntensidad: dto.idIntensidad },
    });
    if (!intensidad) {
      throw new NotFoundException('La intensidad MMI especificada no existe');
    }

    const estadoPendiente = await this.estadoRepo.findOne({
      where: { nombre: 'Pendiente' },
    });
    if (!estadoPendiente) {
      throw new BadRequestException('Catálogo de estados de reporte no inicializado');
    }

    let idSismo: number | null = null;
    if (dto.codigoSismo && dto.codigoSismo.trim() !== '') {
      idSismo = decodeSismoCodigo(dto.codigoSismo);
      if (!idSismo) {
        throw new BadRequestException('El código de evento sísmico no es válido');
      }
      const sismoExiste = await this.sismoRepo.findOne({ where: { idSismo } });
      if (!sismoExiste) {
        throw new NotFoundException('El evento sísmico seleccionado no existe');
      }
    }

    // Regla RF5.02: máximo 1 reporte por usuario por evento (o por macrodistrito en ventana de 2h)
    if (idSismo !== null) {
      const [duplicadoSismo] = await this.dataSource.query(
        `SELECT id_reporte FROM reportes_ciudadanos
         WHERE id_usuario = $1 AND id_sismo = $2
         LIMIT 1`,
        [idUsuario, idSismo],
      );
      if (duplicadoSismo) {
        throw new ConflictException(
          'Ya registraste un reporte para este evento sísmico',
        );
      }
    } else {
      const [duplicado] = await this.dataSource.query(
        `SELECT id_reporte FROM reportes_ciudadanos
         WHERE id_usuario = $1
           AND id_macrodistrito = $2
           AND fecha_reporte >= NOW() - INTERVAL '2 hours'
         LIMIT 1`,
        [idUsuario, dto.idMacrodistrito],
      );
      if (duplicado) {
        throw new ConflictException(
          'Ya registraste un reporte en este macrodistrito en las últimas 2 horas',
        );
      }
    }

    const danosTexto =
      dto.danos && dto.danos.length > 0
        ? dto.danos
            .map((d) => d.trim())
            .filter(Boolean)
            .join(', ')
            .slice(0, 500)
        : null;

    const nuevo = this.reporteRepo.create({
      idUsuario,
      idSismo,
      idMacrodistrito: dto.idMacrodistrito,
      idIntensidad: dto.idIntensidad,
      idEstadoReporte: estadoPendiente.idEstadoReporte,
      latitud: dto.latitud.toFixed(6),
      longitud: dto.longitud.toFixed(6),
      precisionGpsM:
        dto.precisionGpsM !== undefined ? dto.precisionGpsM.toFixed(2) : null,
      danos: danosTexto,
      comentario: dto.comentario?.trim() || null,
    });

    const guardado = await this.reporteRepo.save(nuevo);

    const consenso = await this.verificarConsenso(
      dto.idMacrodistrito,
      macrodistrito.nombre,
    );

    const detalle = await this.obtenerConRelaciones(guardado.idReporte);
    return {
      mensaje: 'Reporte ciudadano registrado en estado Pendiente',
      reporte: this.presentar(detalle),
      consenso,
    };
  }

  async misReportes(idUsuario: number, pagina = 1, limite = 15) {
    const page = Math.max(1, Number(pagina) || 1);
    const limit = Math.min(100, Math.max(1, Number(limite) || 15));

    const qb = this.consultaBase()
      .where('reporte.idUsuario = :idUsuario', { idUsuario })
      .orderBy('reporte.fechaReporte', 'DESC');

    const total = await qb.getCount();
    const filas = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      reportes: filas.map((r) => this.presentar(r)),
      paginacion: {
        pagina: page,
        limite: limit,
        total,
        totalPaginas: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async listar(filtros: FilterReportesDto) {
    const page = filtros.pagina || 1;
    const limit = filtros.limite || 15;

    const qb = this.consultaBase().orderBy('reporte.fechaReporte', 'DESC');

    if (filtros.estado) {
      qb.andWhere('LOWER(estadoReporte.nombre) = LOWER(:estado)', {
        estado: filtros.estado.trim(),
      });
    }
    if (filtros.idMacrodistrito) {
      qb.andWhere('reporte.idMacrodistrito = :idMacrodistrito', {
        idMacrodistrito: filtros.idMacrodistrito,
      });
    }
    if (filtros.idSismo) {
      qb.andWhere('reporte.idSismo = :idSismo', {
        idSismo: filtros.idSismo,
      });
    }
    if (filtros.fechaDesde) {
      qb.andWhere('reporte.fechaReporte >= :fechaDesde', {
        fechaDesde: filtros.fechaDesde,
      });
    }
    if (filtros.fechaHasta) {
      qb.andWhere('reporte.fechaReporte <= :fechaHasta', {
        fechaHasta: filtros.fechaHasta,
      });
    }

    const total = await qb.getCount();
    const filas = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    const conteos = await this.dataSource.query(`
      SELECT e.nombre, COUNT(*)::int AS total
      FROM reportes_ciudadanos r
      INNER JOIN estados_reporte_ciudadano e ON e.id_estado_reporte = r.id_estado_reporte
      GROUP BY e.nombre
    `);

    const resumen = { pendientes: 0, validados: 0, rechazados: 0 };
    for (const row of conteos) {
      if (row.nombre === 'Pendiente') resumen.pendientes = row.total;
      if (row.nombre === 'Validado') resumen.validados = row.total;
      if (row.nombre === 'Rechazado') resumen.rechazados = row.total;
    }

    return {
      reportes: filas.map((r) => this.presentar(r)),
      paginacion: {
        pagina: page,
        limite: limit,
        total,
        totalPaginas: Math.max(1, Math.ceil(total / limit)),
      },
      resumen,
    };
  }

  async detalle(idReporte: number) {
    const reporte = await this.obtenerConRelaciones(idReporte);
    return this.presentar(reporte);
  }

  async auditar(idReporte: number, dto: AuditarReporteDto, idSismologo: number) {
    const reporte = await this.obtenerConRelaciones(idReporte);

    if (reporte.estadoReporte?.nombre !== 'Pendiente') {
      throw new BadRequestException(
        `El reporte ya fue dictaminado como "${reporte.estadoReporte?.nombre}"`,
      );
    }

    const nuevoEstado = await this.estadoRepo.findOne({
      where: { nombre: dto.estado },
    });
    if (!nuevoEstado) {
      throw new NotFoundException(`Estado "${dto.estado}" no encontrado`);
    }

    if (dto.idSismo) {
      const sismo = await this.sismoRepo.findOne({
        where: { idSismo: dto.idSismo },
      });
      if (!sismo) {
        throw new NotFoundException('El evento sísmico especificado no existe');
      }
      reporte.idSismo = dto.idSismo;
    }

    reporte.idEstadoReporte = nuevoEstado.idEstadoReporte;
    reporte.idSismologoRevision = idSismologo;
    reporte.fechaRevision = new Date();
    reporte.observacionRevision = dto.observacionRevision.trim();

    await this.reporteRepo.save(reporte);
    const actualizado = await this.obtenerConRelaciones(idReporte);

    return {
      mensaje: `Reporte #${idReporte} marcado como ${dto.estado}`,
      reporte: this.presentar(actualizado),
    };
  }

  /** Capa pública independiente de reportes ciudadanos ya validados. */
  async listarValidados() {
    return this.dataSource.query(`
      SELECT r.id_reporte AS "idReporte", r.fecha_reporte AS "fechaReporte",
             r.comentario, r.latitud::float AS latitud,
             r.longitud::float AS longitud, m.nombre AS macrodistrito,
             i.grado, i.numero_romano AS "numeroRomano", i.nombre AS intensidad
      FROM reportes_ciudadanos r
      INNER JOIN macrodistritos m
        ON m.id_macrodistrito = r.id_macrodistrito
      INNER JOIN intensidades_mmi i
        ON i.id_intensidad = r.id_intensidad
      INNER JOIN estados_reporte_ciudadano e
        ON e.id_estado_reporte = r.id_estado_reporte
      WHERE e.nombre = 'Validado'
      ORDER BY r.fecha_reporte DESC
    `);
  }

  /**
   * RF5.02: Verifica si los reportes pendientes sin sismo asociado en un macrodistrito
   * alcanzan el umbral de consenso dentro de una ventana de 2 horas.
   */
  private async verificarConsenso(idMacrodistrito: number, nombreMacrodistrito: string) {
    const umbral = Math.max(1, parseInt(process.env.UMBRAL_CONSENSO || '50', 10));

    try {
      const [conteo] = await this.dataSource.query(
        `SELECT COUNT(*)::int AS total
         FROM reportes_ciudadanos r
         INNER JOIN estados_reporte_ciudadano e ON e.id_estado_reporte = r.id_estado_reporte
         WHERE r.id_macrodistrito = $1
           AND r.id_sismo IS NULL
           AND e.nombre = 'Pendiente'
           AND r.fecha_reporte >= NOW() - INTERVAL '2 hours'`,
        [idMacrodistrito],
      );

      const totalZona = conteo?.total ?? 0;
      if (totalZona >= umbral) {
        const mensaje = `Consenso ciudadano alcanzado en ${nombreMacrodistrito}: ${totalZona} reportes pendientes en las últimas 2 horas requieren auditoría.`;

        await this.dataSource.query(
          `INSERT INTO notificaciones (id_usuario, mensaje)
           SELECT u.id_usuario, $1
           FROM usuarios u
           INNER JOIN usuarios_roles ur ON ur.id_usuario = u.id_usuario
           INNER JOIN roles rol ON rol.id_rol = ur.id_rol
           WHERE rol.nombre = 'Sismólogo'
             AND u.estado = TRUE
             AND NOT EXISTS (
               SELECT 1 FROM notificaciones n
               WHERE n.id_usuario = u.id_usuario
                 AND n.mensaje LIKE $2
                 AND n.fecha_envio >= NOW() - INTERVAL '2 hours'
             )`,
          [mensaje, `Consenso ciudadano alcanzado en ${nombreMacrodistrito}:%`],
        );

        console.log(`[RF5.02 CONSENSO] ${mensaje}`);
        return { consensoAlcanzado: true, totalZona, umbral };
      }

      return { consensoAlcanzado: false, totalZona, umbral };
    } catch (err) {
      console.error('[RF5.02 CONSENSO] Error verificando consenso:', err);
      return { consensoAlcanzado: false, totalZona: 0, umbral };
    }
  }

  private consultaBase() {
    return this.reporteRepo
      .createQueryBuilder('reporte')
      .leftJoinAndSelect('reporte.usuario', 'usuario')
      .leftJoinAndSelect('reporte.macrodistrito', 'macrodistrito')
      .leftJoinAndSelect('reporte.intensidad', 'intensidad')
      .leftJoinAndSelect('reporte.estadoReporte', 'estadoReporte')
      .leftJoinAndSelect('reporte.sismo', 'sismo')
      .leftJoinAndSelect('reporte.sismologoRevision', 'sismologoRevision');
  }

  private async obtenerConRelaciones(idReporte: number): Promise<ReporteCiudadano> {
    const reporte = await this.consultaBase()
      .where('reporte.idReporte = :idReporte', { idReporte })
      .getOne();

    if (!reporte) {
      throw new NotFoundException(`El reporte #${idReporte} no existe`);
    }
    return reporte;
  }

  private presentar(r: ReporteCiudadano) {
    return {
      idReporte: r.idReporte,
      fechaReporte: r.fechaReporte,
      latitud: Number(r.latitud),
      longitud: Number(r.longitud),
      precisionGpsM: r.precisionGpsM !== null ? Number(r.precisionGpsM) : null,
      danos: r.danos
        ? r.danos
            .split(',')
            .map((d) => d.trim())
            .filter(Boolean)
        : [],
      comentario: r.comentario,
      estado: r.estadoReporte?.nombre || 'Pendiente',
      idEstadoReporte: r.idEstadoReporte,
      macrodistrito: r.macrodistrito
        ? {
            idMacrodistrito: r.macrodistrito.idMacrodistrito,
            nombre: r.macrodistrito.nombre,
          }
        : null,
      intensidad: r.intensidad
        ? {
            idIntensidad: r.intensidad.idIntensidad,
            grado: r.intensidad.grado,
            numeroRomano: r.intensidad.numeroRomano,
            nombre: r.intensidad.nombre,
            descripcion: r.intensidad.descripcion,
          }
        : null,
      ciudadano: r.usuario
        ? {
            idUsuario: r.usuario.idUsuario,
            nombre: `${r.usuario.nombre} ${r.usuario.apellidos}`.trim(),
          }
        : null,
      sismoAsociado: r.sismo
        ? {
            idSismo: r.sismo.idSismo,
            magnitud: Number(r.sismo.magnitud),
            fechaHoraUtc: r.sismo.fechaHoraUtc,
            observacionReferencia: r.sismo.observacionReferencia,
          }
        : null,
      revision: r.fechaRevision
        ? {
            fechaRevision: r.fechaRevision,
            observacionRevision: r.observacionRevision,
            sismologo: r.sismologoRevision
              ? `${r.sismologoRevision.nombre} ${r.sismologoRevision.apellidos}`.trim()
              : null,
          }
        : null,
    };
  }
}
