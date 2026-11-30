import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const CLASIFICACIONES = ['SUPERFICIAL', 'INTERMEDIA', 'PROFUNDA'] as const;
export type Clasificacion = (typeof CLASIFICACIONES)[number];

export class FiltrosEstadisticasDto {
  @IsOptional()
  @Matches(FECHA, { message: 'La fecha inicial debe tener formato AAAA-MM-DD' })
  fechaDesde?: string;

  @IsOptional()
  @Matches(FECHA, { message: 'La fecha final debe tener formato AAAA-MM-DD' })
  fechaHasta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El municipio debe ser un identificador entero' })
  @Min(1)
  idMunicipio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El macrodistrito debe ser un identificador entero' })
  @Min(1)
  idMacrodistrito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'La magnitud mínima debe ser numérica' })
  @Min(-2)
  @Max(10)
  magnitudMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'La magnitud máxima debe ser numérica' })
  @Min(-2)
  @Max(10)
  magnitudMax?: number;

  @IsOptional()
  @IsIn([...CLASIFICACIONES], { message: 'La clasificación debe ser SUPERFICIAL, INTERMEDIA o PROFUNDA' })
  clasificacionProfundidad?: Clasificacion;

  @IsOptional()
  @IsIn(['dia', 'mes', 'anio'], { message: 'La agrupación debe ser dia, mes o anio' })
  agrupacion?: 'dia' | 'mes' | 'anio';
}

export class ComparativoDto {
  @Matches(FECHA, { message: 'desdeA debe tener formato AAAA-MM-DD' })
  desdeA: string;

  @Matches(FECHA, { message: 'hastaA debe tener formato AAAA-MM-DD' })
  hastaA: string;

  @Matches(FECHA, { message: 'desdeB debe tener formato AAAA-MM-DD' })
  desdeB: string;

  @Matches(FECHA, { message: 'hastaB debe tener formato AAAA-MM-DD' })
  hastaB: string;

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
}
