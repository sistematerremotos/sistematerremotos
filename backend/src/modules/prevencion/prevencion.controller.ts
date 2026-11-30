import { Body, Controller, Get, Post, Patch, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { ArrayUnique, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleName } from '../../common/constants/roles.constant';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrevencionService } from './prevencion.service';

class HistorialQueryDto {
  @IsOptional() @IsDateString() desde?: string;
  @IsOptional() @IsDateString() hasta?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(10) magnitudMin?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(10) magnitudMax?: number;
  @IsOptional() @IsString() @MaxLength(100) ubicacion?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idMacrodistrito?: number;
  @IsOptional() @IsString() @MaxLength(100) municipio?: string;
}
class ContenidoDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idGuia?: number;
  @IsOptional() @IsString() @IsIn(['Antes','Durante','Después']) fase?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) titulo?: string;
  @IsOptional() @IsString() @IsNotEmpty() contenido?: string;
  @IsOptional() @IsBoolean() activa?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idContacto?: number;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) nombre?: string;
  @IsOptional() @IsString() @MaxLength(255) areaSoporte?: string;
  @IsOptional() @IsString() @MaxLength(100) telefono?: string;
  @IsOptional() @IsBoolean() contactoActivo?: boolean;
}

class ReporteDto {
  @Type(() => Number) @IsNumber() @Min(-90) @Max(90) latitud: number;
  @Type(() => Number) @IsNumber() @Min(-180) @Max(180) longitud: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(12) intensidad: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) precisionGpsM?: number;
  @IsOptional() @IsString() @MaxLength(1000) comentario?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idSismo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idMacrodistrito?: number;
}
class RevisarDto {
  @IsIn(['Validado','Rechazado']) estado: 'Validado' | 'Rechazado';
  @IsOptional() @IsString() @MaxLength(500) observacion?: string;
}
class AlertaDto {
  @IsString() @IsNotEmpty() @MinLength(5) @MaxLength(2000) mensaje: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idSismo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) idNivelAlerta?: number;
  @IsOptional() @IsArray() @ArrayUnique() @Type(() => Number) @IsInt({ each: true }) @Min(1, { each: true }) macrodistritos?: number[];
  @IsOptional() @IsBoolean() coberturaGlobal?: boolean;
}

@Controller('api')
export class PrevencionController {
  constructor(private readonly service: PrevencionService) {}

  @Get('prevencion/historial') historial(@Query() q: HistorialQueryDto) { return this.service.historial(q); }
  @Get('prevencion/guias') guias() { return this.service.guias(); }
  @Get('prevencion/contactos') contactos() { return this.service.contactos(); }
  @Get('prevencion/admin/contenidos') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(RoleName.ADMINISTRADOR) contenidosAdmin() { return this.service.contenidosAdmin(); }
  @Post('prevencion/admin/contenidos') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(RoleName.ADMINISTRADOR) guardarContenido(@CurrentUser('idUsuario') uid: number, @Body() dto: ContenidoDto) { return this.service.guardarContenido(uid, dto); }
  @Patch('prevencion/admin/contenidos') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(RoleName.ADMINISTRADOR) actualizarContenido(@Body() dto: ContenidoDto) { return this.service.actualizarContenido(dto); }
  @Get('prevencion/macrodistritos') macrodistritos() { return this.service.macrodistritos(); }
  @Get('prevencion/intensidades') intensidades() { return this.service.intensidades(); }
  @Get('prevencion/notificaciones') @UseGuards(JwtAuthGuard) notificaciones(@CurrentUser('idUsuario') id: number) { return this.service.notificaciones(id); }
  @Patch('prevencion/notificaciones/:id/leida') @UseGuards(JwtAuthGuard) leida(@CurrentUser('idUsuario') uid: number, @Param('id', ParseIntPipe) id: number) { return this.service.marcarLeida(uid, id); }
  @Post('prevencion/reportes') @UseGuards(JwtAuthGuard) reporte(@CurrentUser('idUsuario') id: number, @Body() dto: ReporteDto) { return this.service.crearReporte(id, dto); }
  @Get('prevencion/reportes/mios') @UseGuards(JwtAuthGuard) misReportes(@CurrentUser('idUsuario') id: number) { return this.service.misReportes(id); }
  @Get('prevencion/reportes/pendientes') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(RoleName.SISMOLOGO) pendientes() { return this.service.reportesPendientes(); }
  @Patch('prevencion/reportes/:id/revision') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(RoleName.SISMOLOGO) revisar(@CurrentUser('idUsuario') uid: number, @Param('id', ParseIntPipe) id: number, @Body() dto: RevisarDto) { return this.service.revisar(uid, id, dto); }
  @Post('prevencion/alertas') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(RoleName.SISMOLOGO, RoleName.ADMINISTRADOR, RoleName.OPERADOR) crearAlerta(@CurrentUser('idUsuario') uid: number, @Body() dto: AlertaDto) { return this.service.crearAlerta(uid, dto); }
}
