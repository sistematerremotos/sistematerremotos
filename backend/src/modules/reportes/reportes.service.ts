import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CreateReporteDto } from './dto/create-reporte.dto';
import { ResolverReporteDto } from './dto/resolver-reporte.dto';

@Injectable()
export class ReportesService {
  constructor(private readonly dataSource: DataSource) {}

  async catalogos() {
    const [macrodistritos, intensidades] = await Promise.all([
      this.dataSource.query(`SELECT id_macrodistrito AS "idMacrodistrito", nombre FROM macrodistritos ORDER BY nombre`),
      this.dataSource.query(`SELECT id_intensidad AS "idIntensidad", grado, numero_romano AS "numeroRomano", nombre FROM intensidades_mmi ORDER BY grado`),
    ]);
    return { macrodistritos, intensidades };
  }

  async crear(dto: CreateReporteDto, idUsuario: number) {
    const [territorio] = await this.dataSource.query('SELECT 1 FROM macrodistritos WHERE id_macrodistrito=$1', [dto.idMacrodistrito]);
    const [intensidad] = await this.dataSource.query('SELECT 1 FROM intensidades_mmi WHERE id_intensidad=$1', [dto.idIntensidad]);
    if (!territorio || !intensidad) throw new BadRequestException('Macrodistrito o intensidad inválidos');
    const [estado] = await this.dataSource.query(`SELECT id_estado_reporte FROM estados_reporte_ciudadano WHERE nombre='Pendiente'`);
    const [reporte] = await this.dataSource.query(
      `INSERT INTO reportes_ciudadanos (id_usuario,id_macrodistrito,id_intensidad,id_estado_reporte,latitud,longitud,precision_gps_m,comentario)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id_reporte AS "idReporte", fecha_reporte AS "fechaReporte"`,
      [idUsuario, dto.idMacrodistrito, dto.idIntensidad, estado.id_estado_reporte, dto.latitud, dto.longitud, dto.precisionGpsM || null, dto.comentario?.trim() || null],
    );
    return { mensaje: 'Reporte ciudadano registrado correctamente', reporte: { ...reporte, estado: 'Pendiente' } };
  }

  async listar() {
    return this.dataSource.query(`
      SELECT r.id_reporte AS "idReporte", r.fecha_reporte AS "fechaReporte", r.comentario,
             r.latitud::float AS latitud, r.longitud::float AS longitud,
             m.nombre AS macrodistrito, i.grado, i.numero_romano AS "numeroRomano", i.nombre AS intensidad,
             e.nombre AS estado, u.nombre || ' ' || u.apellidos AS ciudadano
      FROM reportes_ciudadanos r
      JOIN macrodistritos m ON m.id_macrodistrito=r.id_macrodistrito
      JOIN intensidades_mmi i ON i.id_intensidad=r.id_intensidad
      JOIN estados_reporte_ciudadano e ON e.id_estado_reporte=r.id_estado_reporte
      JOIN usuarios u ON u.id_usuario=r.id_usuario
      ORDER BY r.fecha_reporte DESC`);
  }

  async listarValidados() {
    return this.dataSource.query(`
      SELECT r.id_reporte AS "idReporte", r.fecha_reporte AS "fechaReporte", r.comentario,
             r.latitud::float AS latitud, r.longitud::float AS longitud,
             m.nombre AS macrodistrito, i.grado, i.numero_romano AS "numeroRomano", i.nombre AS intensidad
      FROM reportes_ciudadanos r
      JOIN macrodistritos m ON m.id_macrodistrito=r.id_macrodistrito
      JOIN intensidades_mmi i ON i.id_intensidad=r.id_intensidad
      JOIN estados_reporte_ciudadano e ON e.id_estado_reporte=r.id_estado_reporte
      WHERE e.nombre='Validado'
      ORDER BY r.fecha_reporte DESC`);
  }

  async resolver(idReporte: number, dto: ResolverReporteDto, idUsuario: number) {
    const [estado] = await this.dataSource.query('SELECT id_estado_reporte FROM estados_reporte_ciudadano WHERE nombre=$1', [dto.estado]);
    const resultado = await this.dataSource.query(
      `UPDATE reportes_ciudadanos SET id_estado_reporte=$1,id_sismologo_revision=$2,fecha_revision=NOW(),observacion_revision=$3
       WHERE id_reporte=$4 RETURNING id_reporte`,
      [estado.id_estado_reporte, idUsuario, dto.observacion?.trim() || null, idReporte],
    );
    if (!resultado.length) throw new NotFoundException('Reporte ciudadano no encontrado');
    return { mensaje: `Reporte ${dto.estado.toLowerCase()} correctamente` };
  }
}
