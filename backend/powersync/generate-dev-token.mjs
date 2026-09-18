/**
 * Emite un JWT HS256 de desarrollo para conectar el SDK o diagnostics-app.
 * Uso (desde backend/powersync, con .env cargado):
 *   node --env-file=.env generate-dev-token.mjs [user-uuid]
 */
import { createHmac } from "node:crypto";

const secret = process.env.PS_JWT_SECRET_B64;
if (!secret || secret === "CAMBIAR_POR_BASE64URL") {
  console.error("Define PS_JWT_SECRET_B64 en backend/powersync/.env");
  process.exit(1);
}

const subject = process.argv[2] ?? "dev-user";
const now = Math.floor(Date.now() / 1000);
const header = Buffer.from(
  JSON.stringify({ alg: "HS256", kid: "dev-key-1", typ: "JWT" }),
).toString("base64url");
const payload = Buffer.from(
  JSON.stringify({
    sub: subject,
    aud: "powersync-dev",
    iat: now,
    exp: now + 60 * 60,
  }),
).toString("base64url");

const signature = createHmac("sha256", Buffer.from(secret, "base64url"))
  .update(`${header}.${payload}`)
  .digest("base64url");

const token = `${header}.${payload}.${signature}`;
console.log(token);
console.error(
  `\nToken para sub=${subject}, válido 60 min. Pégalo en frontend/.env.local como NEXT_PUBLIC_POWERSYNC_TOKEN`,
);
