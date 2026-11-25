import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateReporteDto {
  @Type(() => Number) @IsInt() @Min(1) idMacrodistrito: number;
  @Type(() => Number) @IsInt() @Min(1) idIntensidad: number;
  @Type(() => Number) @IsNumber() @Min(-90) @Max(90) latitud: number;
  @Type(() => Number) @IsNumber() @Min(-180) @Max(180) longitud: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) precisionGpsM?: number;
  @IsOptional() @IsString() @MaxLength(1000) comentario?: string;
}
