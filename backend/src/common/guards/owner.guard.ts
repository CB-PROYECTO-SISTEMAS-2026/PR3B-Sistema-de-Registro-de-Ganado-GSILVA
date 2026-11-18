import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

@Injectable()
export class OwnerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user, method } = context.switchToHttp().getRequest<{ method?: string; user?: { role: string } }>();
    if (user?.role === 'PARTNER' && ['GET', 'HEAD'].includes(method ?? '')) return true;
    if (user?.role !== 'OWNER') throw new ForbiddenException('Esta función está disponible solo para el administrador');
    return true;
  }
}
