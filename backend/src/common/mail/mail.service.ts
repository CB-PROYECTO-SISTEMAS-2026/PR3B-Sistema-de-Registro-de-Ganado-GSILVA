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

  async sendPasswordResetEmail(
    to: string,
    resetUrl: string,
    firstName?: string,
  ): Promise<void> {
    const subject = 'Recupera tu contraseña — Arreo';
    const greeting = firstName?.trim() ? `Hola, ${firstName.trim()}:` : 'Hola:';
    const year = new Date().getFullYear();

    const html = `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8f8f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#20382b;-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8f8f2;padding:40px 16px;">
      <tr>
        <td align="center">
          <!-- Main Card -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border:1px solid #dce5d5;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(20,36,27,0.06);">
            <!-- Brand Header -->
            <tr>
              <td style="background:linear-gradient(135deg,#14241b 0%,#20382b 100%);padding:32px 36px;text-align:left;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td>
                      <span style="display:inline-block;background-color:rgba(217,237,148,0.14);border:1px solid rgba(217,237,148,0.32);color:#d9ed94;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;padding:5px 12px;border-radius:999px;">
                        SEGURIDAD DE CUENTA
                      </span>
                      <h1 style="margin:14px 0 0 0;font-size:28px;line-height:1.15;font-weight:800;letter-spacing:0.06em;color:#f8f8f2;">
                        ARREO
                      </h1>
                      <p style="margin:4px 0 0 0;font-size:13px;color:#b8ccb9;letter-spacing:0.01em;">
                        Sistema inteligente de registro y gestión ganadera
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Body Content -->
            <tr>
              <td style="padding:36px 36px 32px 36px;">
                <p style="margin:0 0 12px 0;font-size:16px;font-weight:600;color:#20382b;">
                  ${greeting}
                </p>
                <h2 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#14241b;">
                  Restablece tu contraseña de acceso
                </h2>
                <p style="margin:0 0 28px 0;font-size:15px;line-height:1.65;color:#4a6152;">
                  Recibimos una solicitud para cambiar la contraseña de tu cuenta en <strong>Arreo</strong> asociada al correo <span style="color:#20382b;font-weight:600;">${to}</span>. Pulsa el siguiente botón para elegir una nueva contraseña segura:
                </p>

                <!-- CTA Button -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px 0;">
                  <tr>
                    <td align="center">
                      <a href="${resetUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#20382b;color:#f8f8f2;font-size:15px;font-weight:700;text-decoration:none;padding:15px 34px;border-radius:10px;border:1px solid #14241b;box-shadow:0 4px 14px rgba(32,56,43,0.18);">
                        Crear nueva contraseña &rarr;
                      </a>
                    </td>
                  </tr>
                </table>

                <!-- Info Box -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f7ee;border:1px solid #dce5d5;border-left:4px solid #587848;border-radius:10px;margin:0;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#20382b;">
                        ⏱ Enlace válido por 30 minutos
                      </p>
                      <p style="margin:0;font-size:13px;line-height:1.55;color:#4a6152;">
                        Por motivos de seguridad, esta solicitud caduca automáticamente en 30 minutos y solo puede utilizarse una vez. Si no solicitaste este cambio, puedes ignorar este mensaje con tranquilidad: tu contraseña actual seguirá protegida.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Card Footer -->
            <tr>
              <td style="padding:22px 36px;background-color:#f4f6ed;border-top:1px solid #dce5d5;text-align:center;">
                <p style="margin:0 0 4px 0;font-size:13px;font-weight:700;color:#20382b;">
                  Arreo &middot; Gestión Ganadera en Campo y Nube
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#637868;">
                  &copy; ${year} Arreo. Todos los derechos reservados.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    const text = [
      greeting,
      '',
      'Recibimos una solicitud para restablecer la contraseña de tu cuenta en Arreo.',
      '',
      `Para crear una nueva contraseña, abre este enlace (válido por 30 minutos):`,
      resetUrl,
      '',
      'Si no realizaste esta solicitud, puedes ignorar este correo.',
      '',
      '— Equipo Arreo',
    ].join('\n');

    if (this.gmailTransporter) {
      await this.gmailTransporter.sendMail({
        from: `"Arreo — Gestión Ganadera" <${env.gmailUser}>`,
        to,
        subject,
        text,
        html,
      });
      return;
    }

    this.logger.warn(
      `Ningún proveedor de correo configurado. Link de reset para ${to}: ${resetUrl}`,
    );
  }
}
