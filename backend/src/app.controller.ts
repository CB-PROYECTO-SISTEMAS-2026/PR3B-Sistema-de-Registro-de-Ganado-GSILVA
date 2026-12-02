import { Controller, Get, Header, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service';
import { ARREO_LOGO_PNG_BASE64 } from './common/mail/arreo-logo';

const LOGO_PNG_BUFFER = Buffer.from(ARREO_LOGO_PNG_BASE64, 'base64');

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /** Público: usado por el frontend para probe de conectividad (sin JWT). */
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  /** Público: logo PNG para correos transaccionales (Gmail/Outlook bloquean SVG). */
  @Get('logo.png')
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=86400')
  logo(@Res() res: Response) {
    res.send(LOGO_PNG_BUFFER);
  }
}
