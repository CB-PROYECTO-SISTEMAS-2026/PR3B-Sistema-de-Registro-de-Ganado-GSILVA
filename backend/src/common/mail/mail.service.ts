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

const DEFAULT_PUBLIC_LOGO_URL =
  'https://sistema-de-registro-ganado.onrender.com/logo.png';

function resolvePublicLogoUrl(): string {
  if (env.mailLogoUrl) return env.mailLogoUrl;
  if (env.renderExternalUrl) {
    return `${env.renderExternalUrl.replace(/\/+$/, '')}/logo.png`;
  }
  try {
    const parsed = new URL(env.frontendUrl);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    ) {
      return `${parsed.origin}/arreo-logo-mail.png`;
    }
  } catch {
    // fallback below
  }
  return DEFAULT_PUBLIC_LOGO_URL;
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
    const safeTo = escapeHtml(to).replace(/@/g, '&#8203;@').replace(/\./g, '&#8203;.');
    const safeHref = escapeHtml(safeUrl);
    const logoUrl = resolvePublicLogoUrl();
    const year = new Date().getFullYear();

    const logoMarkHtml = `<td width="56" valign="middle" style="padding-right:14px;">
                        <img src="${escapeHtml(logoUrl)}" alt="Arreo" width="46" height="46" style="display:block;width:46px;height:46px;border:0;border-radius:10px;" />
                      </td>`;

    const html = `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f2f5f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b2a22;-webkit-font-smoothing:antialiased;">
    <!-- Preheader -->
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">
      Solicitud para restablecer la contraseña de tu cuenta en Arreo. Enlace válido por 30 minutos.
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f2f5f2;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border:1px solid #dce5de;border-radius:16px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#14241b;padding:26px 36px;border-bottom:4px solid #4c7c58;">
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                  <tr>
                    ${logoMarkHtml}
                    <td valign="middle">
                      <p style="margin:0;font-size:24px;line-height:1.1;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">
                        arreo<span style="color:#d9ed94;">.</span>
                      </p>
                      <p style="margin:4px 0 0 0;font-size:12.5px;line-height:1.4;color:#b8ccb9;letter-spacing:0.01em;">
                        Gestión Ganadera &middot; Seguridad de cuenta
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:36px 36px 32px 36px;">
                <p style="margin:0 0 8px 0;font-size:14px;line-height:1.5;font-weight:600;color:#4c7c58;">
                  ${safeGreeting}
                </p>
                <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#14241b;letter-spacing:-0.01em;">
                  Restablece tu contraseña
                </h1>
                <p style="margin:0 0 28px 0;font-size:15px;line-height:1.65;color:#42574b;">
                  Recibimos una solicitud para cambiar la contraseña de tu cuenta en <strong>Arreo</strong> asociada a <strong style="color:#14241b;">${safeTo}</strong>. Haz clic en el botón de abajo para crear una nueva contraseña.
                </p>

                <!-- CTA Button -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px 0;">
                  <tr>
                    <td align="center">
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td align="center" bgcolor="#1b3526" style="border-radius:10px;">
                            <a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:15px 36px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;letter-spacing:0.01em;">
                              Restablecer contraseña
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- Security Notice -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f9f6;border:1px solid #e1eae3;border-left:3px solid #4c7c58;border-radius:8px;margin:0;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#14241b;">
                        Enlace válido por 30 minutos &middot; Un solo uso
                      </p>
                      <p style="margin:0;font-size:13px;line-height:1.6;color:#4a6152;">
                        Si no solicitaste este cambio, puedes ignorar este mensaje con tranquilidad: tu contraseña actual seguirá intacta. Arreo nunca te pedirá tu contraseña por correo ni por teléfono.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:20px 36px;background-color:#f8faf8;border-top:1px solid #e4ece6;text-align:center;">
                <p style="margin:0 0 4px 0;font-size:12px;line-height:1.5;color:#5e7266;">
                  Este es un correo automático de seguridad. Por favor, no respondas a este mensaje.
                </p>
                <p style="margin:0;font-size:11.5px;line-height:1.5;color:#829489;">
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
