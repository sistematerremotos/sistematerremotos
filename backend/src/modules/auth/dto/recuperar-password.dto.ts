import { IsEmail, IsNotEmpty } from 'class-validator';

export class RecuperarPasswordDto {
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio' })
  correo: string;
}
