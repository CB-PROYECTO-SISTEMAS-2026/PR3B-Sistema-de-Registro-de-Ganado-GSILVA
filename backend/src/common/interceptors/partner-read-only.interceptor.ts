import {
  CallHandler,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';

/** Runs after authentication guards and before pipes, uploads or handlers. */
@Injectable()
export class PartnerReadOnlyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context
      .switchToHttp()
      .getRequest<{ method: string; user?: { role: string } }>();
    if (
      request.user?.role === 'PARTNER' &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method)
    ) {
      throw new ForbiddenException(
        'El rol Socio es de solo lectura; no puede modificar datos',
      );
    }
    return next.handle();
  }
}
