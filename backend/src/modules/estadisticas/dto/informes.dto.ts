import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CLASIFICACIONES, Clasificacion } from './filtros-estadisticas.dto';
import { SECCIONES_IDS } from '../secciones-informe';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export class CrearInformeDto {
  @IsString({ message: 'El título debe ser texto' })
  @IsNotEmpty({ message: 'El título es obligatorio' })
  @MaxLength(200, { message: 'El título no puede superar 200 caracteres' })
  titulo: string;

  @IsIn(['TECNICO', 'ADMINISTRATIVO'], { message: 'El tipo de informe debe ser TECNICO o ADMINISTRATIVO' })
  tipoInforme: 'TECNICO' | 'ADMINISTRATIVO';

  @IsIn(['ACTIVIDAD', 'PROFUNDIDAD', 'MACRODISTRITO', 'PARTICIPACION', 'GENERAL'], {
    message: 'Tipo de estadística no válido',
  })
  tipoEstadistica: 'ACTIVIDAD' | 'PROFUNDIDAD' | 'MACRODISTRITO' | 'PARTICIPACION' | 'GENERAL';

  @Matches(FECHA, { message: 'El inicio del período debe tener formato AAAA-MM-DD' })
  periodoInicio: string;

  @Matches(FECHA, { message: 'El fin del período debe tener formato AAAA-MM-DD' })
  periodoFin: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idMunicipio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idMacrodistrito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-2)
  @Max(10)
  magnitudMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-2)
  @Max(10)
  magnitudMax?: number;

  @IsOptional()
  @IsIn([...CLASIFICACIONES], { message: 'La clasificación debe ser SUPERFICIAL, INTERMEDIA o PROFUNDA' })
  clasificacionProfundidad?: Clasificacion;

  // Solo el Sismólogo puede enviar estos tres campos (se valida en el service)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  observaciones?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  conclusionesTecnicas?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recomendaciones?: string;
}

export class FiltrosInformesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100, { message: 'El límite no puede superar 100 registros' })
  limite = 10;
}

export class ExportarInformeDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @IsIn(['PDF', 'CSV', 'XLSX'], { message: 'El formato debe ser PDF, CSV o XLSX' })
  formato: 'PDF' | 'CSV' | 'XLSX';
}

/**
 * Cuerpo opcional al exportar: qué gráficos (secciones) incluir en el documento.
 * Si se omite, se incluyen todos. No se guarda en la base de datos.
 */
export class SeccionesInformeDto {
  @IsOptional()
  @IsArray({ message: 'Las secciones deben enviarse como lista' })
  @ArrayUnique()
  @IsIn(SECCIONES_IDS, { each: true, message: 'Alguna sección del informe no es válida' })
  secciones?: string[];
}
