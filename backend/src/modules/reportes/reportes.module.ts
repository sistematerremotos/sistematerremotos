import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Macrodistrito } from '../subscriptions/entities/macrodistrito.entity';
import { Sismo } from '../sismos/entities/sismo.entity';
import { EstadoReporteCiudadano } from './entities/estado-reporte.entity';
import { IntensidadMmi } from './entities/intensidad-mmi.entity';
import { ReporteCiudadano } from './entities/reporte-ciudadano.entity';
import { ReportesController } from './reportes.controller';
import { PublicReportesController } from './public-reportes.controller';
import { ReportesService } from './reportes.service';

export const REPORTES_ENTITIES = [
  ReporteCiudadano,
  IntensidadMmi,
  EstadoReporteCiudadano,
];

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ...REPORTES_ENTITIES,
      Macrodistrito,
      Sismo,
    ]),
  ],
  controllers: [ReportesController, PublicReportesController],
  providers: [ReportesService],
  exports: [ReportesService],
})
export class ReportesModule {}
