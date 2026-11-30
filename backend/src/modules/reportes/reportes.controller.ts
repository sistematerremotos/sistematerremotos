import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RoleName } from '../../common/constants/roles.constant';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditarReporteDto } from './dto/auditar-reporte.dto';
import { CreateReporteDto } from './dto/create-reporte.dto';
import { FilterReportesDto } from './dto/filter-reportes.dto';
import { ReportesService } from './reportes.service';

@Controller('api/reportes')
@UseGuards(JwtAuthGuard)
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  @Get('intensidades')
  catalogoIntensidades() {
    return this.reportesService.catalogoIntensidades();
  }

  @Get('mis-reportes')
  misReportes(
    @CurrentUser('idUsuario') idUsuario: number,
    @Query('pagina') pagina?: string,
    @Query('limite') limite?: string,
  ) {
    return this.reportesService.misReportes(
      idUsuario,
      pagina ? Number(pagina) : 1,
      limite ? Number(limite) : 15,
    );
  }

  @Post()
  crear(
    @CurrentUser('idUsuario') idUsuario: number,
    @Body() dto: CreateReporteDto,
  ) {
    return this.reportesService.crear(dto, idUsuario);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR)
  listar(@Query() filtros: FilterReportesDto) {
    return this.reportesService.listar(filtros);
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR)
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.reportesService.detalle(id);
  }

  @Patch(':id/auditar')
  @UseGuards(RolesGuard)
  @Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR)
  auditar(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('idUsuario') idSismologo: number,
    @Body() dto: AuditarReporteDto,
  ) {
    return this.reportesService.auditar(id, dto, idSismologo);
  }
}
