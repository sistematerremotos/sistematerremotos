import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Usuario } from '../../users/entities/usuario.entity';
import { Sismo } from '../../sismos/entities/sismo.entity';
import { Macrodistrito } from '../../subscriptions/entities/macrodistrito.entity';
import { IntensidadMmi } from './intensidad-mmi.entity';
import { EstadoReporteCiudadano } from './estado-reporte.entity';

@Entity('reportes_ciudadanos')
export class ReporteCiudadano {
  @PrimaryGeneratedColumn({ name: 'id_reporte' })
  idReporte: number;

  @Column({ name: 'id_usuario' })
  idUsuario: number;

  @Column({ name: 'id_sismo', nullable: true })
  idSismo: number | null;

  @Column({ name: 'id_macrodistrito' })
  idMacrodistrito: number;

  @Column({ name: 'id_intensidad' })
  idIntensidad: number;

  @Column({ name: 'id_estado_reporte' })
  idEstadoReporte: number;

  @Column({ type: 'decimal', precision: 9, scale: 6 })
  latitud: string;

  @Column({ type: 'decimal', precision: 9, scale: 6 })
  longitud: string;

  @Column({ name: 'precision_gps_m', type: 'decimal', precision: 8, scale: 2, nullable: true })
  precisionGpsM: string | null;

  @Column({ length: 500, nullable: true })
  danos: string | null;

  @Column({ length: 1000, nullable: true })
  comentario: string | null;

  @Column({ name: 'fecha_reporte', type: 'timestamp', default: () => 'NOW()' })
  fechaReporte: Date;

  @Column({ name: 'id_sismologo_revision', nullable: true })
  idSismologoRevision: number | null;

  @Column({ name: 'fecha_revision', type: 'timestamp', nullable: true })
  fechaRevision: Date | null;

  @Column({ name: 'observacion_revision', length: 500, nullable: true })
  observacionRevision: string | null;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'id_usuario' })
  usuario: Usuario;

  @ManyToOne(() => Sismo, { nullable: true })
  @JoinColumn({ name: 'id_sismo' })
  sismo: Sismo | null;

  @ManyToOne(() => Macrodistrito)
  @JoinColumn({ name: 'id_macrodistrito' })
  macrodistrito: Macrodistrito;

  @ManyToOne(() => IntensidadMmi, (intensidad) => intensidad.reportes)
  @JoinColumn({ name: 'id_intensidad' })
  intensidad: IntensidadMmi;

  @ManyToOne(() => EstadoReporteCiudadano, (estado) => estado.reportes)
  @JoinColumn({ name: 'id_estado_reporte' })
  estadoReporte: EstadoReporteCiudadano;

  @ManyToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'id_sismologo_revision' })
  sismologoRevision: Usuario | null;
}
