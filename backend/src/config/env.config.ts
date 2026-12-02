import 'dotenv/config';
import type { StringValue } from 'ms';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Revisá tu archivo .env (ver .env.example).`,
    );
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT ?? 3000),

  databaseUrl: required('DATABASE_URL'),

  frontendUrl: (process.env.FRONTEND_URL ?? 'http://localhost:3001').trim(),

  jwtSecret: required('JWT_SECRET'),
  jwtAccessExpiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ??
    '15m') as StringValue,
  jwtRefreshExpiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ??
    process.env.JWT_EXPIRES_IN ??
    '7d') as StringValue,

  brevoApiKey: process.env.BREVO_API_KEY?.trim() || undefined,
  mailFrom: (process.env.MAIL_FROM ?? process.env.GMAIL_USER)?.trim() || undefined,
  mailLogoUrl: process.env.MAIL_LOGO_URL?.trim() || undefined,
  renderExternalUrl: process.env.RENDER_EXTERNAL_URL?.trim() || undefined,

  gmailUser: process.env.GMAIL_USER?.trim() || undefined,
  gmailAppPassword: process.env.GMAIL_APP_PASSWORD?.trim() || undefined,

  stripeSecretKey: process.env.STRIPE_SECRET_KEY?.trim() || undefined,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined,

  powersyncUrl: process.env.POWERSYNC_URL?.trim() || undefined,
  powersyncJwtSecret: process.env.POWERSYNC_JWT_SECRET_B64?.trim() || undefined,
} as const;
