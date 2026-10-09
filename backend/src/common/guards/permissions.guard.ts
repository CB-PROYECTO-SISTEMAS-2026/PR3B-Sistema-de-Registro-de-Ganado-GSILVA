import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { getUserPermissions, type Permission } from '../permissions/permissions';
import type { AuthenticatedUser } from '../../modules/auth/strategies/jwt.strategy';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) { }

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions =
      this.reflector.getAllAndOverride<Permission[]>(REQUIRE_PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser & { permissions?: string[] } }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Autenticación requerida');
    }

    const userPermissions = getUserPermissions(user.role, user.permissions);
    const hasAccess = requiredPermissions.every((permission) =>
      userPermissions.includes(permission),
    );

    if (!hasAccess) {
      throw new ForbiddenException('No tienes permisos para esta acción');
    }

    return true;
  }
}
