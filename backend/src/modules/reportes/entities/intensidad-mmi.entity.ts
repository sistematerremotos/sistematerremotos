import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { ReporteCiudadano } from './reporte-ciudadano.entity';

@Entity('intensidades_mmi')
export class IntensidadMmi {
  @PrimaryGeneratedColumn({ name: 'id_intensidad' })
  idIntensidad: number;

  @Column({ type: 'int', unique: true })
  grado: number;

  @Column({ name: 'numero_romano', length: 10, unique: true })
  numeroRomano: string;

  @Column({ length: 100, nullable: true })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string;

  @OneToMany(() => ReporteCiudadano, (reporte) => reporte.intensidad)
  reportes: ReporteCiudadano[];
}
