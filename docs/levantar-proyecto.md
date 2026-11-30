# Levantar el proyecto en local (con PowerSync)

> Guía operativa vigente. Qué hace cada pantalla: [estado-actual.md](estado-actual.md).

Guía paso a paso para correr Arreo en tu máquina: backend NestJS, PowerSync en Docker y frontend Next.js con modo offline.

```
Navegador (SQLite local) ──sube cambios──▶ Backend NestJS :3000 ──▶ Neon (PostgreSQL)
        ▲                                                              │
        └──────────── baja datos ──── PowerSync :8081 ◀── replicación ─┘
```

- El **backend** es el único que escribe en Neon (validaciones, permisos, límites del plan).
- **PowerSync** lee los cambios de Neon por replicación lógica y los manda a cada navegador. Cada usuario recibe solo sus datos.
- El **frontend** trabaja contra una base SQLite en el navegador. Si no hay red, guarda los cambios en cola y los sube al volver la conexión.

---

## 1. Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Node.js | 24 o superior | Backend y frontend |
| Docker Desktop (Windows/Mac) o Docker Engine + Compose (Linux) | Compose v2 o superior | PowerSync |
| Git | cualquiera | Clonar el repo |
| Stripe CLI | opcional | Solo si vas a probar pagos |

La base de datos es **Neon** y la comparte todo el equipo. Pedí las credenciales a quien administra el proyecto en Neon. No hace falta instalar PostgreSQL.

---

## 2. Backend

```bash
cd backend
npm install
```

Copiá `.env.example` a `.env` y completalo:

```env
DATABASE_URL="postgresql://USUARIO:PASSWORD@ep-xxx-pooler.sa-east-1.aws.neon.tech/DBArreo?sslmode=require"

JWT_SECRET="un-secreto-largo-y-aleatorio"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

FRONTEND_URL="http://localhost:3001"

GMAIL_USER=""
GMAIL_APP_PASSWORD=""

STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

GEMINI_API_KEY="tu-api-key-de-google-ai-studio"
# Opcional. Por defecto el chat usa gemini-3.6-flash (fallback a gemini-3.8-flash).
GEMINI_MODEL="gemini-3.6-flash"

POWERSYNC_URL="http://localhost:8081"
POWERSYNC_JWT_SECRET_B64="se completa en el paso 3.2"
```

> Sin `GEMINI_API_KEY` el backend arranca igual, pero `POST /chat` responde **503**. La clave se obtiene en [Google AI Studio](https://aistudio.google.com/apikey).

Aplicá las migraciones y cargá los planes:

```bash
npx prisma migrate deploy
npm run seed
```

> La base es compartida. `migrate deploy` aplica en Neon las migraciones nuevas de tu rama y afecta a todo el equipo. Avisá antes de correrlo si tu rama trae migraciones nuevas.

Arrancá el backend:

```bash
npm run start:dev
```

Queda escuchando en `http://localhost:3000`.

---

## 3. PowerSync

### 3.1 Neon (ya está hecho)

Neon ya tiene la replicación lógica activa, el rol `powersync_role` y la publicación `powersync`. Solo hay que repetirlo si se crea una base nueva o si agregás una tabla que tiene que bajar al navegador. Los pasos están en [powersync-base-local.md §3](powersync-base-local.md#3-neon-postgresql-hosteado) y en `backend/powersync/neon-replication.sql`.

### 3.2 Crear `backend/powersync/.env`

Generá un secreto (sirve en Windows, Mac y Linux):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Copiá `backend/powersync/.env.example` a `backend/powersync/.env`:

```env
PS_DATA_SOURCE_URI=postgresql://powersync_role:PASSWORD@ep-xxx.sa-east-1.aws.neon.tech/DBArreo?sslmode=require
PS_STORAGE_SOURCE_URI=postgresql://postgres:localstorage@powersync-storage:5432/powersync_storage
PS_PORT=8080
PS_JWT_SECRET_B64=EL_SECRETO_GENERADO
PS_API_TOKEN=local-dev-api-token
```

- `PS_DATA_SOURCE_URI` tiene que usar la **URL directa** de Neon: es la misma que `DATABASE_URL`, pero **sin `-pooler`** en el host y sin `channel_binding=require`. El pooler no soporta replicación.
- Usá el usuario `powersync_role`. Si no tenés su contraseña, el usuario dueño de la base también funciona, porque tiene permiso de replicación.
- Pegá **el mismo secreto** en `POWERSYNC_JWT_SECRET_B64` del `backend/.env` y reiniciá el backend. Si los dos valores no coinciden, PowerSync rechaza la conexión del navegador.

### 3.3 Levantar los contenedores

```bash
cd backend/powersync
docker compose up -d
```

Comprobá que esté sano (tarda unos 30 segundos):

```bash
docker compose ps
```

Los dos servicios tienen que aparecer como `healthy`. Para ver los logs:

```bash
docker compose logs -f powersync
```

La primera vez aparece `Created replication slot powersync_...`, y después `Initial replication already done`.

---

## 4. Frontend

```bash
cd frontend
npm install
```

Creá `frontend/.env.local`:

```env
NEXT_PUBLIC_POWERSYNC_ENABLED=true
NEXT_PUBLIC_API_URL=http://localhost:3000
```

Arrancá:

```bash
npm run dev
```

Abrí `http://localhost:3001` e iniciá sesión.

No hace falta configurar ningún token de PowerSync. Al iniciar sesión, el frontend le pide uno al backend (`GET /auth/powersync-token`), válido por 1 hora y ligado a tu usuario, y lo renueva solo.

> Si dejás `NEXT_PUBLIC_POWERSYNC_ENABLED` vacío o en `false`, la app funciona sin PowerSync: sube los cambios directo al backend, pero no baja los datos creados desde otros dispositivos.

---

## 5. Verificar que todo funciona

1. Entrá a `http://localhost:3001/sync-status`. Tiene que mostrar **Conectado: true** y un **Último sync** con fecha.
2. Los animales locales que aparecen ahí tienen que ser los mismos que ves en el panel de **Animales** y en el total del inicio.
3. En los logs de PowerSync aparece `Sync stream started` con tu `user_id`.

### Probar el modo offline

1. Abrí la app con conexión y esperá a que sincronice.
2. DevTools (F12) → **Network** → **Offline**.
3. Creá o editá un animal: se guarda en el momento.
4. Volvé a **No throttling**: en unos segundos el cambio se sube y aparece en el inicio.

Mientras estás offline, la consola muestra errores de subida y de reconexión. Es esperable: los cambios quedan en cola.

Para probar **recargar la página sin conexión**, usá el build de producción, porque el service worker no siempre cachea las páginas en `npm run dev`:

```bash
npm run build
npm start
```

---

## 6. Orden de arranque del día a día

```bash
# 1. PowerSync (Docker abierto)
cd backend/powersync && docker compose up -d

# 2. Backend
cd backend && npm run start:dev

# 3. Frontend
cd frontend && npm run dev
```

Para apagar PowerSync:

```bash
cd backend/powersync && docker compose down
```

> PowerSync crea un **slot de replicación** en Neon. Mientras el contenedor está apagado, Neon guarda los cambios pendientes para ese slot y el almacenamiento crece. Si vas a dejar de usarlo por mucho tiempo, pedí que se borre tu slot (`SELECT pg_drop_replication_slot('powersync_X_xxxx');`).

---

## 7. Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `/sync-status` muestra **Conectado: false** todo el tiempo | PowerSync apagado o los secretos no coinciden | `docker compose ps`; revisar que `PS_JWT_SECRET_B64` (powersync/.env) sea igual a `POWERSYNC_JWT_SECRET_B64` (backend/.env) |
| `GET /auth/powersync-token → 503` | Falta `POWERSYNC_URL` o `POWERSYNC_JWT_SECRET_B64` en `backend/.env` | Completarlos y reiniciar el backend |
| El panel de animales muestra un total distinto al del inicio | Hay cambios locales que no se subieron | Mirar la consola: el mensaje `PowerSync upload falló` dice qué endpoint falla |
| `Ya existe un animal con esa identificación en tu granja` | El tag está repetido dentro de tu granja | Usar otro tag (otras granjas sí pueden repetirlo) |
| Logs de PowerSync con `ECONNRESET` o `Replication error` | Neon suspendió la base por inactividad | Se reconecta solo en unos segundos |
| `replication slot ... does not exist` o la replicación no arranca | El slot se borró en Neon | `docker compose down -v && docker compose up -d` (rehace la replicación desde cero) |
| Cambié `sync-config.yaml` y no se nota | El servicio no lo recargó | `docker compose restart powersync` |
| Next no toma cambios de `.env.local` | Next solo lo lee al arrancar | Reiniciar `npm run dev` |

---

## 8. Archivos clave

| Archivo | Qué hace |
|---|---|
| `backend/powersync/docker-compose.yaml` | Servicio PowerSync y su Postgres de almacenamiento |
| `backend/powersync/service.yaml` | Conexión a Neon y validación de tokens |
| `backend/powersync/sync-config.yaml` | Qué tablas bajan y filtro por usuario (`auth.user_id()`) |
| `backend/src/modules/auth/auth.service.ts` | `powersyncToken()`: firma el token por usuario |
| `frontend/src/lib/powersync/connector.ts` | Pide el token y sube los cambios al backend |
| `frontend/src/lib/powersync/bootstrap.ts` | Abre la base local y decide si conecta a PowerSync |
| `frontend/src/lib/powersync/direct-upload.ts` | Subida directa cuando PowerSync está desactivado |
| `frontend/src/lib/powersync/schema.ts` | Tablas de la base local del navegador |

Detalle técnico de la base local y del checklist para cuando cambia Prisma: [powersync-base-local.md](powersync-base-local.md).
