import { firstValueFrom, isObservable } from "rxjs";
import {
  createParamDecorator,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtAuthGuard } from "../../../common/guards/jwt-auth.guard";
import { Roles as PortalRoles } from "../../../common/decorators/roles.decorator";
import { RoleName } from "../../../common/constants/roles.constant";
export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "CITIZEN";
  zoneId: string;
}
export const Public = () => SetMetadata("community-public", true);
export const Roles = (..._roles: string[]) =>
  PortalRoles(RoleName.ADMINISTRADOR);
/** Se conserva la autenticación del portal y su control de cambio de contraseña. */
@Injectable()
export class CommunityAuthGuard extends JwtAuthGuard {
  constructor(private readonly reflector: Reflector) {
    super();
  }
  async canActivate(context: ExecutionContext) {
    if (
      this.reflector.getAllAndOverride<boolean>("community-public", [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const result = super.canActivate(context);
    const allowed = isObservable(result)
      ? await firstValueFrom(result)
      : await result;
    const user = context.switchToHttp().getRequest().user;
    if (
      !user?.roles?.includes(RoleName.ADMINISTRADOR) &&
      (!user?.roles?.includes(RoleName.CIUDADANO) ||
        user?.roles?.some((role: string) =>
          [RoleName.SISMOLOGO, RoleName.OPERADOR].includes(role as RoleName),
        ))
    )
      throw new ForbiddenException(
        "Este módulo corresponde a ciudadanos y administradores.",
      );
    return allowed;
  }
}
export const User = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUser => {
    const u = ctx.switchToHttp().getRequest().user;
    return {
      id: String(u.idUsuario),
      name: [u.nombre, u.apellidos].filter(Boolean).join(" "),
      email: u.correo,
      role: u.roles.includes(RoleName.ADMINISTRADOR) ? "ADMIN" : "CITIZEN",
      zoneId: "",
    };
  },
);
