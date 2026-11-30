import { Controller, Get, Query, UsePipes, ValidationPipe } from '@nestjs/common';
import { ComparativoDto, FiltrosEstadisticasDto } from './dto/filtros-estadisticas.dto';
import { EstadisticasService } from './estadisticas.service';

/**
 * Estadisticas publicas (RF7.01, 7.02, 7.03, 7.06).
 * Sin autenticacion: solo eventos "Publicado" y agregados de reportes sin datos personales.
 */
@Controller('api/public/estadisticas')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class EstadisticasController {
  constructor(private readonly service: EstadisticasService) {}

  @Get('dashboard')
  dashboard(@Query() filtros: FiltrosEstadisticasDto) {
    return this.service.dashboard(filtros);
  }

  @Get('resumen')
  resumen(@Query() filtros: FiltrosEstadisticasDto) {
    return this.service.resumen(filtros);
  }

  @Get('profundidad')
  profundidad(@Query() filtros: FiltrosEstadisticasDto) {
    return this.service.profundidad(filtros);
  }

  @Get('frecuencia')
  frecuencia(@Query() filtros: FiltrosEstadisticasDto) {
    return this.service.frecuencia(filtros);
  }

  @Get('macrodistritos')
  macrodistritos(@Query() filtros: FiltrosEstadisticasDto) {
    return this.service.macrodistritos(filtros);
  }

  @Get('participacion')
  participacion(@Query() filtros: FiltrosEstadisticasDto) {
    return this.service.participacion(filtros);
  }

  @Get('comparativo')
  comparativo(@Query() dto: ComparativoDto) {
    return this.service.comparativo(dto);
  }
}
