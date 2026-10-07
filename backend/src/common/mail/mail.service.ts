import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env.config';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly gmailTransporter: Transporter | null = env.gmailUser
    ? nodemailer.createTransport({
        service: 'gmail',
        auth: { user: env.gmailUser, pass: env.gmailAppPassword },
      })
    : null;

  async sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
    const subject = 'Recupera tu contraseña — Registro de Ganado';
    const html = `
      <p>Recibimos una solicitud para restablecer tu contraseña.</p>
      <p><a href="${resetUrl}">Haz clic aquí para crear una nueva contraseña</a></p>
      <p>Este enlace expira pronto. Si no fuiste tú, ignora este correo.</p>
    `;

    if (this.gmailTransporter) {
      await this.gmailTransporter.sendMail({
        from: `"Registro de Ganado" <${env.gmailUser}>`,
        to,
        subject,
        html,
      });
      return;
    }

    this.logger.warn(
      `Ningún proveedor de correo configurado. Link de reset para ${to}: ${resetUrl}`,
    );
  }
}
