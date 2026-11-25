import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RoleName } from '../../common/constants/roles.constant';
import { CreateReporteDto } from './dto/create-reporte.dto';
import { ResolverReporteDto } from './dto/resolver-reporte.dto';
import { ReportesService } from './reportes.service';

@Controller('api/reportes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportesController {
  constructor(private readonly service: ReportesService) {}
  @Get('catalogos') catalogos() { return this.service.catalogos(); }
  @Post() @Roles(RoleName.CIUDADANO) crear(@Body() dto: CreateReporteDto, @CurrentUser('idUsuario') id: number) { return this.service.crear(dto, id); }
  @Get() @Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR) listar() { return this.service.listar(); }
  @Patch(':id/estado') @Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR)
  resolver(@Param('id', ParseIntPipe) id: number, @Body() dto: ResolverReporteDto, @CurrentUser('idUsuario') usuario: number) { return this.service.resolver(id, dto, usuario); }
}
