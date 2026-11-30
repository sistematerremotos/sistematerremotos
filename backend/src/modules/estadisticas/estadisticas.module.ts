import { Module } from '@nestjs/common';
import { EstadisticasController } from './estadisticas.controller';
import { EstadisticasService } from './estadisticas.service';
import { ExportacionService } from './exportacion.service';
import { InformesController } from './informes.controller';
import { InformesService } from './informes.service';

/**
 * Sprint 7 - Reportes y Estadisticas.
 * Usa SQL parametrizado con DataSource (inyectado por TypeOrmModule.forRoot),
 * por eso no registra entidades nuevas en app.module.ts.
 */
@Module({
  controllers: [EstadisticasController, InformesController],
  providers: [EstadisticasService, InformesService, ExportacionService],
})
export class EstadisticasModule {}
