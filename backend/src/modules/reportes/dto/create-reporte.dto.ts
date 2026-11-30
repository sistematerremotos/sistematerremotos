import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReporteDto {
  @IsOptional()
  @IsString({ message: 'El código de evento debe ser una cadena de texto' })
  @MaxLength(64)
  codigoSismo?: string;

  @Type(() => Number)
  @IsInt({ message: 'El macrodistrito debe ser un identificador entero' })
  @Min(1, { message: 'El macrodistrito es obligatorio' })
  idMacrodistrito: number;

  @Type(() => Number)
  @IsInt({ message: 'La intensidad MMI debe ser un identificador entero' })
  @Min(1, { message: 'La intensidad MMI es obligatoria' })
  idIntensidad: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 6 },
    { message: 'La latitud debe ser numérica con máximo 6 decimales' },
  )
  @Min(-90, { message: 'La latitud debe ser mayor o igual que -90' })
  @Max(90, { message: 'La latitud debe ser menor o igual que 90' })
  latitud: number;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 6 },
    { message: 'La longitud debe ser numérica con máximo 6 decimales' },
  )
  @Min(-180, { message: 'La longitud debe ser mayor o igual que -180' })
  @Max(180, { message: 'La longitud debe ser menor o igual que 180' })
  longitud: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'La precisión GPS debe ser numérica en metros' },
  )
  @Min(0, { message: 'La precisión GPS no puede ser negativa' })
  precisionGpsM?: number;

  @IsOptional()
  @IsArray({ message: 'Los daños reportados deben ser una lista' })
  @IsString({ each: true, message: 'Cada daño debe ser una cadena de texto' })
  danos?: string[];

  @IsOptional()
  @IsString({ message: 'El comentario debe ser una cadena de texto' })
  @MaxLength(1000, { message: 'El comentario no puede superar los 1000 caracteres' })
  comentario?: string;
}
