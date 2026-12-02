import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Response } from 'express';
import { RoleName } from '../../common/constants/roles.constant';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CrearInformeDto, ExportarInformeDto, FiltrosInformesDto, SeccionesInformeDto } from './dto/informes.dto';
import { InformesService } from './informes.service';

/**
 * Informes estadisticos (RF7.04, 7.05, 7.07). Solo Sismologo y Administrador.
 * - Sismologo: crea, consulta y exporta sus informes.
 * - Administrador: consulta todos y descarga documentos ya generados (solo lectura).
 */
@Controller('api/informes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class InformesController {
  constructor(private readonly service: InformesService) {}

  /** Calcula resultados con los parametros, sin guardar (para agregar conclusiones antes de finalizar). */
  @Post('previsualizar')
  previsualizar(@Body() dto: CrearInformeDto, @CurrentUser('roles') roles: any[]) {
    return this.service.previsualizar(dto, roles);
  }

  @Post()
  crear(
    @Body() dto: CrearInformeDto,
    @CurrentUser('idUsuario') idUsuario: number,
    @CurrentUser('roles') roles: any[],
  ) {
    return this.service.crear(dto, idUsuario, roles);
  }

  @Get()
  listar(
    @Query() filtros: FiltrosInformesDto,
    @CurrentUser('idUsuario') idUsuario: number,
    @CurrentUser('roles') roles: any[],
  ) {
    return this.service.listar(filtros, idUsuario, roles);
  }

  @Get('documentos/:idDocumento/descargar')
  async descargar(
    @Param('idDocumento', ParseIntPipe) idDocumento: number,
    @CurrentUser('idUsuario') idUsuario: number,
    @CurrentUser('roles') roles: any[],
    @Res() res: Response,
  ) {
    const r = await this.service.descargarDocumento(idDocumento, idUsuario, roles);
    this.enviar(res, r.buffer, r.nombre, r.mime, r.idDocumento);
  }

  @Get(':id')
  obtener(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('idUsuario') idUsuario: number,
    @CurrentUser('roles') roles: any[],
  ) {
    return this.service.obtener(id, idUsuario, roles);
  }

  /**
   * Genera el archivo, lo guarda en el historial y lo devuelve para descargar.
   * Cuerpo opcional `{ secciones: [...] }`: gráficos a incluir (por defecto, todos).
   */
  @Post(':id/exportar')
  async exportar(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: ExportarInformeDto,
    @Body() cuerpo: SeccionesInformeDto,
    @CurrentUser('idUsuario') idUsuario: number,
    @CurrentUser('roles') roles: any[],
    @Res() res: Response,
  ) {
    const r = await this.service.exportar(id, q.formato, idUsuario, roles, cuerpo?.secciones);
    this.enviar(res, r.buffer, r.nombre, r.mime, r.idDocumento);
  }

  private enviar(res: Response, buffer: Buffer, nombre: string, mime: string, idDocumento: number) {
    res.set({
      'Content-Type': mime,
      'Content-Disposition': `attachment; filename="${nombre}"`,
      'Content-Length': String(buffer.length),
      'X-Documento-Id': String(idDocumento),
      'Access-Control-Expose-Headers': 'Content-Disposition, X-Documento-Id',
    });
    res.send(buffer);
  }
}
