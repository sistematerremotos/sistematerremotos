import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { ReporteCiudadano } from './reporte-ciudadano.entity';

@Entity('estados_reporte_ciudadano')
export class EstadoReporteCiudadano {
  @PrimaryGeneratedColumn({ name: 'id_estado_reporte' })
  idEstadoReporte: number;

  @Column({ length: 100, unique: true })
  nombre: string;

  @Column({ length: 255, nullable: true })
  descripcion: string;

  @OneToMany(() => ReporteCiudadano, (reporte) => reporte.estadoReporte)
  reportes: ReporteCiudadano[];
}
