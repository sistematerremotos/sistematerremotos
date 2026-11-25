import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolverReporteDto {
  @IsIn(['Validado', 'Rechazado']) estado: 'Validado' | 'Rechazado';
  @IsOptional() @IsString() @MaxLength(500) observacion?: string;
}
