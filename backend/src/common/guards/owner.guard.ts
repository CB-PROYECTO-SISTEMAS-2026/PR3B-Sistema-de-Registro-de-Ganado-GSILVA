import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

@Injectable()
export class OwnerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<{ user?: { role: string } }>();
    if (user?.role !== 'OWNER') throw new ForbiddenException('Esta función está disponible solo para el administrador');
    return true;
  }
}
