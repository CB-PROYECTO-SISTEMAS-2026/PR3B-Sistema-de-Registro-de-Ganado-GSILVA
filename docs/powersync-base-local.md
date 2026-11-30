# Configuración de la base de datos local (PowerSync)

**Proyecto:** PR3B — Sistema de Registro de Ganado  
**Fecha de la guía de setup:** septiembre 2026

> El recorte original (solo bajar Corral y Animal, sin upload) **ya no aplica**. Hoy la cola del dispositivo sube a NestJS y PowerSync baja Corral, Animal, Activity, Transfer y registros clínicos según `backend/powersync/sync-config.yaml`. Los pasos de Docker, Neon y JWT de abajo siguen siendo la guía de entorno. El comportamiento de producto está en [estado-actual.md](estado-actual.md).

---

## 1. Modelo mental (tres bases)

| Dónde | Qué | Quién la define |
| --- | --- | --- |
| Neon (hosteada) | PostgreSQL, fuente de verdad | `backend/prisma/schema.prisma` |
| Docker local | Motor PowerSync + Postgres de *storage* interno | `backend/powersync/` |
| Navegador | SQLite gestionado por el SDK | `frontend/src/lib/powersync/schema.ts` |

Flujo (la bajada es esta; la subida la hace el conector del frontend contra NestJS, no un `POST /sync`):

```
Neon (Corral, Animal)
  → replicación lógica (publication `powersync`)
  → PowerSync en Docker (`localhost:8081`)
  → SDK Web en Next.js
  → SQLite en el dispositivo
```

Escritura offline: la app hace `INSERT` en SQLite. El conector sube esa cola a los endpoints de Nest (animales, corrales, actividades, traslados). `uploadData` reintenta y no descarta la cola. No hay un módulo `/sync`.

No sincronizar: `User.password`, billing, chat, reportes. `User` no está en la publication.

Tablas clínicas de actividades (vacunación/pesaje/reproducción) sí van en la publication: `Vaccine`, `Vaccination`, `VaccinationDetail`, `Weighting`, `WeightingDetail`, `Breeding`, `Calving`, `PregnancyCheck`, `PregnancyLoss`. Si la publication ya existía, hay que agregarlas con `ALTER PUBLICATION powersync ADD TABLE ...` (ver `backend/powersync/neon-replication.sql`) y reiniciar el contenedor PowerSync.

---

## 2. Prerrequisitos

- Cuenta Neon, branch **`dev`**, base **`DBArreo`**
- Migración Prisma `init_user_corral_animal` aplicada
- Docker Desktop (engine **Linux**) en ejecución
- Node.js (el script del token usa `--env-file`, Node 20+)
- Next.js 16 en `frontend/` (Turbopack)

---

## 3. Neon (PostgreSQL hosteado)

### 3.1 Logical replication

En Neon Console → proyecto → **Settings → Logical Replication → Enable**.

- Cambia `wal_level` a `logical` (irreversible) y reinicia el compute.
- Comprobar en SQL Editor:

```sql
SHOW wal_level;
-- debe devolver: logical
```

### 3.2 Rol de replicación

Crear **`powersync_role`** desde la UI de **Roles** de Neon (no solo con `CREATE ROLE` en SQL: en Neon ese privilegio `REPLICATION` a menudo no se asigna por SQL). Guardar la contraseña.

### 3.3 Publication

Ejecutar en SQL Editor el archivo:

`backend/powersync/neon-replication.sql`

Equivale a:

```sql
GRANT SELECT ON ALL TABLES IN SCHEMA public TO powersync_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO powersync_role;

CREATE PUBLICATION powersync FOR TABLE "Corral", "Animal";
```

El publication **debe** llamarse `powersync`. Las tablas de Prisma van en PascalCase y entre comillas (`"Corral"`, `"Animal"`).

Comprobar:

```sql
SELECT pubname FROM pg_publication WHERE pubname = 'powersync';
```

Si el `CREATE PUBLICATION` ya corrió, no lo vuelvas a ejecutar (fallará porque existe).

### 3.4 URL de conexión (directa, sin pooler)

En Neon → **Connect**:

1. Branch: `dev`
2. Database: `DBArreo`
3. Role: **`powersync_role`** (no `DBArreo_owner`)
4. Apagar el switch **Connection pooling**

No hay un botón que diga “direct”. El modo directo es pooling **apagado**. El host **no** debe llevar `-pooler`:

| Tipo | Host (ejemplo de este proyecto) | Uso |
| --- | --- | --- |
| Directa | `ep-….sa-east-1.aws.neon.tech` | `PS_DATA_SOURCE_URI` (PowerSync) |
| Pooler | `ep-…-pooler.sa-east-1.aws.neon.tech` | Prisma / NestJS (`DATABASE_URL`) |

Formato:

```text
postgresql://powersync_role:PASSWORD@HOST_SIN_POOLER/DBArreo?sslmode=require
```

Si la password tiene `@`, `#`, `%`, hay que URL-encodearla.

---

## 4. Servicio PowerSync local (Docker)

Archivos en `backend/powersync/`:

| Archivo | Rol |
| --- | --- |
| `service.yaml` | Conexión a Neon, storage, JWT HS256, puerto interno |
| `sync-config.yaml` | Sync Streams: qué filas bajan al dispositivo |
| `docker-compose.yaml` | Postgres 16 (storage) + `journeyapps/powersync-service` |
| `.env.example` | Plantilla de secretos (sí va a git) |
| `.env` | Secretos reales (no va a git) |
| `neon-replication.sql` | SQL de Neon |
| `generate-dev-token.mjs` | JWT de desarrollo (60 min) |

### 4.1 Crear `.env`

Desde `backend/powersync`:

```powershell
cd E:\Projects\Arreo\PR3B-Sistema-de-Registro-de-Ganado-GSILVA\backend\powersync
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Pegar la salida **una sola vez** en `PS_JWT_SECRET_B64`. No regenerar el secreto en cada arranque.

El `.env` debe quedar así (valores de ejemplo; no subir secretos):

```env
PS_DATA_SOURCE_URI=postgresql://powersync_role:PASSWORD@HOST_SIN_POOLER/DBArreo?sslmode=require
PS_STORAGE_SOURCE_URI=postgresql://postgres:localstorage@powersync-storage:5432/powersync_storage
PS_PORT=8080
PS_JWT_SECRET_B64=EL_BASE64URL_GENERADO
PS_API_TOKEN=local-dev-api-token
```

- `PS_STORAGE_SOURCE_URI` no se cambia: es el Postgres del compose (`powersync-storage:5432` **dentro** de la red Docker). En el host ese Postgres se publica en **5433**.
- `PS_PORT=8080` es el puerto **dentro** del contenedor.
- `PS_API_TOKEN` es admin del servicio, no el JWT del navegador.

`docker compose` lee `env_file: .env` **en esta carpeta**. Si el archivo no existe, falla con `GetFileAttributesEx ... .env`.

### 4.2 Sync Streams

`sync-config.yaml` (edition 3):

```yaml
config:
  edition: 3
streams:
  herd:
    auto_subscribe: true
    queries:
      - SELECT * FROM "Corral" WHERE "userId" = auth.user_id()
      - SELECT * FROM "Animal" WHERE "userId" = auth.user_id()
      - SELECT * FROM "Activity" WHERE "responsibleId" = auth.user_id()
      # ... resto de tablas, ver backend/powersync/sync-config.yaml
```

Cada usuario recibe solo sus filas: `auth.user_id()` es el `sub` del token que firma el backend.

Tras cambiar este YAML: `docker compose restart powersync` (Compose **no** recarga el archivo solo).

### 4.3 Auth del servicio

HS256 de desarrollo (`kid: dev-key-1`). Audiences: `powersync-dev`, `powersync`, `http://localhost:8080`, `http://localhost:8081`.

El backend firma el token del dispositivo con `aud: powersync` (`AuthService.powersyncToken`).

Producción: JWKS asimétrico (RS256) emitido por NestJS, no este secreto compartido.

### 4.4 Levantar contenedores

Docker Desktop debe estar abierto (si no: error `dockerDesktopLinuxEngine`).

```powershell
cd E:\Projects\Arreo\PR3B-Sistema-de-Registro-de-Ganado-GSILVA\backend\powersync
docker compose up -d
docker compose ps
docker compose logs powersync --tail 80
```

Puertos en el **host**:

| Puerto | Servicio |
| --- | --- |
| **8081** | API PowerSync (mapea al 8080 interno) |
| **5433** | Postgres de storage |

El **8080 del host** en esta máquina lo usa Oracle (`TNSLSNR.EXE`). No lo mates; por eso el mapeo es `8081:8080`.

Logs sanos (ya observados):

- `Successfully registered Replicator postgresql-DBArreo`
- `Created replication slot`
- `Replicating "public"."Corral"` / `"Animal"`

### 4.5 JWT para el cliente

El backend firma el token: `GET /auth/powersync-token` devuelve `{ endpoint, token }` con `sub` = id del usuario, válido por 1 hora. El connector lo pide solo. Requiere `POWERSYNC_URL` y `POWERSYNC_JWT_SECRET_B64` en `backend/.env`, con el mismo valor que `PS_JWT_SECRET_B64`.

`generate-dev-token.mjs` queda solo para depurar con diagnostics-app.

---

## 5. Frontend (Next.js + SQLite)

Paquetes: `@powersync/web`, `@powersync/react`.

`postinstall` copia workers y los duplica **sin** `@` en la URL:

```text
powersync-web copy-assets -o public
→ public/powersync/worker.js   (el SDK usa esta ruta)
```

En App Router, `/@powersync/...` se interpreta como **ruta paralela** y el worker cuelga el navegador. Por eso la URL del worker es `/powersync/worker.js`.

### 5.1 Variables

Crear `frontend/.env.local` (no commitear):

```env
NEXT_PUBLIC_POWERSYNC_ENABLED=true
NEXT_PUBLIC_API_URL=http://localhost:3000
```

`NEXT_PUBLIC_*` solo se leen al arrancar `next dev`. Si `NEXT_PUBLIC_POWERSYNC_ENABLED` no es `true`, la app no conecta a PowerSync y sube la cola directo al backend (`direct-upload.ts`).

### 5.2 Archivos relevantes

```
frontend/src/lib/powersync/
  schema.ts              espejo SQLite de Corral / Animal (nombres PascalCase)
  connector.ts           fetchCredentials (token del backend) + uploadData (REST NestJS)
  direct-upload.ts       sube la cola sin PowerSync
  bootstrap.ts           PowerSyncDatabase (solo browser)
  PowerSyncProvider.tsx  Context; importa bootstrap en useEffect
  client.ts              re-exports

frontend/src/features/herd/db.ts    INSERT/SELECT locales
frontend/src/app/layout.tsx         envuelve PowerSyncProvider
frontend/src/app/sync-status/page.tsx   pantalla de prueba
```

Tipos SQLite: UUID y enums → `column.text`; `Int` → `integer`; `Decimal` → `real`; `DateTime` → `text` ISO. El `id` lo gestiona PowerSync; no se declara en el `Table`.

### 5.3 Arrancar y verificar

```powershell
cd E:\Projects\Arreo\PR3B-Sistema-de-Registro-de-Ganado-GSILVA\frontend
npm install
npm run dev
```

Abrir en la barra de direcciones (no en diagnostics):

**http://localhost:3001/sync-status**

Éxito: `Conectado: true` y JSON de corrales/animales (en esta sesión: 2 corrales, 1 animal).

`https://diagnostics-app.powersync.com` es opcional. Si se usa:

- Token = JWT del script
- Endpoint = `http://localhost:8081` (nunca `/sync-status`)

A menudo falla por mixed content (página HTTPS → PowerSync HTTP). La verificación canónica es `/sync-status` en Next.

**Buckets 1/1000** en diagnostics: 1 bucket en uso de un máximo de 1000; 1 global, 0 parameterizados. Es esperado con el stream actual.

---

## 6. Qué falta (siguiente trabajo)

1. En Render: segundo servicio con la imagen oficial + ping anti-sleep (Neon puede invalidar slots inactivos ~40 h).
2. Los animales que crea un trabajador quedan con su propio `userId`; el stream filtra por `auth.user_id()`, así que el dueño no los recibe.

---

## 7. Cuando cambie Prisma (checklist)

PowerSync **no replica DDL**. Tras cada migrate:

| Cambio | Qué hacer |
| --- | --- |
| Columna nueva nullable | Prisma migrate → `schema.ts` → si el stream lista columnas, agrégala. Filas viejas: un `UPDATE` masivo si hay default no-null. |
| Tabla nueva offline | migrate → `ALTER PUBLICATION powersync ADD TABLE "..."` → query en `sync-config.yaml` → restart PowerSync → `schema.ts` → `db.ts` → rama en `uploadData` |
| No replicar | No añadir a publication ni al stream (auth, billing, chat) |

Nombres de tabla del stream = nombres del `Schema({ Corral, Animal })`.

---

## 8. Problemas que ya aparecieron

| Síntoma | Causa | Qué se hizo |
| --- | --- | --- |
| `PS_PORT` empty / `no port specified` | Compose interpolaba `${PS_PORT}` desde el cwd | Puerto host fijo `8081:8080`; `PS_PORT=8080` en `environment` |
| `.env not found` | Solo existía `.env.example` | Crear `backend/powersync/.env` |
| `dockerDesktopLinuxEngine` | Docker Desktop apagado | Abrir Docker Desktop |
| Bind 8080 | Oracle TNS Listener | Publicar PowerSync en **8081** |
| Frontend no termina de cargar | SSR + worker en `/@powersync` | Init solo en client; worker `/powersync/worker.js` |
| Diagnostics no conecta | Endpoint `/sync-status` o HTTPS→HTTP | Usar `http://localhost:3001/sync-status` |

Comandos útiles:

```powershell
docker compose -f backend/powersync/docker-compose.yaml ps
docker compose -f backend/powersync/docker-compose.yaml logs powersync --tail 50
docker compose -f backend/powersync/docker-compose.yaml down
docker compose -f backend/powersync/docker-compose.yaml up -d
```

---

## 9. Comandos de rutina (día a día)

Ver [levantar-proyecto.md](levantar-proyecto.md#6-orden-de-arranque-del-día-a-día).

Ver también: `docs/arquitectura.md`, `docs/decisiones-arquitectura.md`.
