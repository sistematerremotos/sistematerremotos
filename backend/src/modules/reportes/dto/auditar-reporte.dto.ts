import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class AuditarReporteDto {
  @IsString({ message: 'El dictamen debe ser una cadena de texto' })
  @IsIn(['Validado', 'Rechazado'], {
    message: 'El dictamen debe ser Validado o Rechazado',
  })
  estado: 'Validado' | 'Rechazado';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El sismo asociado debe ser un identificador entero' })
  @Min(1)
  idSismo?: number | null;

  @IsString({ message: 'La observación debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La observación técnica es obligatoria' })
  @MaxLength(500, { message: 'La observación no puede superar los 500 caracteres' })
  observacionRevision: string;
}
