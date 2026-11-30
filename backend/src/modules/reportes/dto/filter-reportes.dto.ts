import { Type } from 'class-transformer';
import {
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class FilterReportesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La página debe ser un número entero' })
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El límite debe ser un número entero' })
  @Min(1)
  @Max(100)
  limite = 15;

  @IsOptional()
  @IsString({ message: 'El estado debe ser una cadena de texto' })
  estado?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El macrodistrito debe ser un número entero' })
  @Min(1)
  idMacrodistrito?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El sismo debe ser un número entero' })
  @Min(1)
  idSismo?: number;

  @IsOptional()
  @IsISO8601({}, { message: 'La fecha inicial debe tener formato ISO 8601' })
  fechaDesde?: string;

  @IsOptional()
  @IsISO8601({}, { message: 'La fecha final debe tener formato ISO 8601' })
  fechaHasta?: string;
}
