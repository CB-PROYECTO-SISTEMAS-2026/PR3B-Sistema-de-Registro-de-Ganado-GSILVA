import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env.config';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeResetUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('URL de restablecimiento con protocolo no permitido.');
  }
  return parsed.toString();
}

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
    const safeUrl = sanitizeResetUrl(resetUrl);
    const subject = 'Restablecimiento de contraseña — Arreo';
    const cleanName = firstName?.trim();
    const greeting = cleanName ? `Hola, ${cleanName}:` : 'Hola:';
    const safeGreeting = escapeHtml(greeting);
    const safeTo = escapeHtml(to);
    const safeHref = escapeHtml(safeUrl);
    const year = new Date().getFullYear();

    const html = `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b2a22;-webkit-font-smoothing:antialiased;">
    <!-- Preheader -->
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">
      Solicitud para restablecer la contraseña de tu cuenta en Arreo. Enlace válido por 30 minutos.
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f4;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background-color:#ffffff;border:1px solid #d9e2dc;border-radius:12px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#14241b;padding:24px 32px;border-bottom:3px solid #2e5a44;">
                <p style="margin:0;font-size:20px;line-height:1.2;font-weight:700;letter-spacing:0.1em;color:#ffffff;">
                  ARREO
                </p>
                <p style="margin:6px 0 0 0;font-size:12px;line-height:1.4;color:#c2d4c8;letter-spacing:0.02em;">
                  Notificación de seguridad de cuenta
                </p>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 12px 0;font-size:15px;line-height:1.5;font-weight:600;color:#14241b;">
                  ${safeGreeting}
                </p>
                <h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.35;font-weight:700;color:#14241b;">
                  Restablece tu contraseña
                </h1>
                <p style="margin:0 0 24px 0;font-size:14px;line-height:1.65;color:#3d5246;">
                  Recibimos una solicitud para cambiar la contraseña de tu cuenta en <strong>Arreo</strong> registrada con el correo <strong style="color:#14241b;">${safeTo}</strong>.
                </p>

                <!-- CTA Button -->
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                  <tr>
                    <td align="center" bgcolor="#14241b" style="border-radius:8px;">
                      <a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                        Restablecer contraseña
                      </a>
                    </td>
                  </tr>
                </table>

                <!-- Security Notice -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f8f6;border:1px solid #d9e2dc;border-left:3px solid #2e5a44;border-radius:6px;margin:0 0 24px 0;">
                  <tr>
                    <td style="padding:14px 16px;">
                      <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#14241b;">
                        Información de seguridad
                      </p>
                      <p style="margin:0;font-size:12.5px;line-height:1.6;color:#3d5246;">
                        Este enlace caduca en <strong>30 minutos</strong> y es de un solo uso. Si no solicitaste este cambio, ignora este correo: tu contraseña actual no será modificada. Arreo nunca te pedirá tu contraseña por correo ni por teléfono.
                      </p>
                    </td>
                  </tr>
                </table>

                <!-- Fallback URL -->
                <p style="margin:0 0 8px 0;font-size:12px;line-height:1.5;color:#556b5e;">
                  Si el botón no funciona o prefieres verificar la dirección antes de abrirla, copia y pega este enlace en tu navegador:
                </p>
                <p style="margin:0;padding:10px 12px;background-color:#f8faf8;border:1px solid #e2e8e4;border-radius:6px;font-family:Consolas,'Courier New',monospace;font-size:11.5px;line-height:1.5;color:#2c4236;word-break:break-all;">
                  ${safeHref}
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:18px 32px;background-color:#f8faf8;border-top:1px solid #e2e8e4;">
                <p style="margin:0 0 4px 0;font-size:11.5px;line-height:1.5;color:#5f7367;">
                  Este es un mensaje automático de seguridad enviado por Arreo. Por favor, no respondas a este correo.
                </p>
                <p style="margin:0;font-size:11.5px;line-height:1.5;color:#7a8d82;">
                  &copy; ${year} Arreo &middot; Gestión Ganadera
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
      `Recibimos una solicitud para restablecer la contraseña de tu cuenta en Arreo (${to}).`,
      '',
      'Para crear una nueva contraseña, abre este enlace (válido por 30 minutos y de un solo uso):',
      safeUrl,
      '',
      'Si no realizaste esta solicitud, puedes ignorar este correo: tu cuenta sigue protegida.',
      'Arreo nunca te pedirá tu contraseña por correo ni por teléfono.',
      '',
      '— Equipo de Seguridad de Arreo',
    ].join('\n');

    if (env.brevoApiKey) {
      await this.sendWithBrevo({ to, subject, text, html });
      return;
    }

    if (this.gmailTransporter) {
      await this.gmailTransporter.sendMail({
        from: `"Arreo" <${env.gmailUser}>`,
        to,
        subject,
        text,
        html,
      });
      return;
    }

    this.logger.warn(
      `Ningún proveedor de correo configurado. Link de reset para ${to}: ${safeUrl}`,
    );
  }

  private async sendWithBrevo(payload: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    const senderEmail = env.mailFrom;
    if (!senderEmail) {
      throw new Error(
        'BREVO_API_KEY está configurada pero falta MAIL_FROM (o GMAIL_USER) con el correo remitente verificado en Brevo.',
      );
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': env.brevoApiKey!,
      },
      body: JSON.stringify({
        sender: {
          name: 'Arreo',
          email: senderEmail,
        },
        to: [{ email: payload.to }],
        subject: payload.subject,
        htmlContent: payload.html,
        textContent: payload.text,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      this.logger.error(
        `Error enviando correo con Brevo (${response.status}): ${errorBody}`,
      );
      throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
    }
  }
}
