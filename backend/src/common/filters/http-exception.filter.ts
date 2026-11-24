import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;
    let status = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const rawMessage =
      exception instanceof Error ? exception.message : String(exception);
    const databaseUnreachable =
      !isHttpException &&
      /Can't reach database server|P1001|P1017|ECONNREFUSED|ETIMEDOUT/i.test(
        rawMessage,
      );

    if (databaseUnreachable) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
    }

    if (!isHttpException) {
      this.logger.error(
        `${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body = isHttpException ? exception.getResponse() : null;
    const message = databaseUnreachable
      ? 'Base de datos no disponible. Reintentá cuando haya conexión.'
      : body && typeof body === 'object' && 'message' in body
        ? (body as { message: string | string[] }).message
        : isHttpException
          ? exception.message
          : 'Error interno del servidor';

    response.status(status).json({
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
