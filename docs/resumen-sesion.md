# Resumen de Sesión — Decisiones y Definiciones
**Sistema de Registro de Ganado — PR3B**
**Fecha:** Septiembre 2026

> **Histórico.** Decisiones de arranque. Roles, módulos (`sales`, `purchases`, `ADMIN`) y el alcance del chat de esta acta no describen el código de `dev`. Para QA usá [estado-actual.md](estado-actual.md).

---

## 1. Base de datos offline

**Problema:** el sistema debe funcionar sin conexión a internet en el campo y sincronizar automáticamente al recuperar señal.

**Solución definida:**
- **Base local en el dispositivo:** SQLite gestionado por **PowerSync SDK**
- **Base remota (fuente de verdad):** PostgreSQL en **Neon**
- **Sincronización:** PowerSync self-hosted en Render — replica automáticamente Postgres ↔ SQLite

El modelo de sync tiene dos capas:
1. El operario escribe en SQLite (offline)
2. Al recuperar red, PowerSync sincroniza los cambios a Postgres

---

## 2. PostgreSQL vs MySQL

**Decisión: PostgreSQL.** MySQL fue descartado por:
- Las herramientas de sync (PowerSync) están pensadas para Postgres + SQLite
- Postgres tiene UUID nativo (`@db.Uuid`), necesario para generar IDs en el dispositivo sin servidor
- El hosting gratuito de MySQL de calidad (PlanetScale) eliminó su free tier en 2024
- Prisma tiene mejor soporte y ejemplos con Postgres

---

## 3. Aplicación web vs app móvil nativa

**Decisión: PWA (Progressive Web App).** Una sola codebase en Next.js, sin app nativa separada.

- Se instala desde el navegador (Chrome/Edge) como cualquier app
- Service Worker permite uso offline tras la primera visita
- Si en el futuro se necesita publicar en tiendas, **Capacitor** envuelve el mismo código web

---

## 4. Base local: IndexedDB vs SQLite

**Decisión: SQLite** (impuesto por PowerSync).

- PowerSync usa SQLite como base local en todos sus SDKs
- SQLite permite queries SQL completas localmente
- IndexedDB + Dexie hubiera sido la alternativa si se implementara el sync manualmente

---

## 5. Chatbot (MVP implementado)

**Decisión: LLM online con Function Calling.**

- Solo con conexión (LLM + chat)
- Sin red: formularios → SQLite → sync
- **LLM:** Gemini Flash (`gemini-3.6-flash`, fallback `gemini-3.8-flash`) + Function Calling
- **Tools MVP:** animales por corral, detalle animal, vacunas, muertes, actividades / pendientes
- **Cupo:** `assertAiQuota` + `maxAiMessages` del plan Stripe
- **UI:** ruta `/chat` full-page, FAB → `/chat`, streaming SSE, historial, Buscar, voz, anillo de cupo
- **Tools extra:** pesajes, reproducción (`REPRODUCTION`), reportes (metadatos). Solo consulta.
- Pendiente de dominio: ventas/compras/reportes financieros
- Fuera de alcance: escritura vía chat, visión; Whisper on-device pendiente de definir con el cliente

**Speech-to-Text (MVP):** Web Speech API (Chrome/Edge).

---

## 6. Stack tecnológico completo

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 16 (App Router) como PWA |
| UI | shadcn/ui + Tailwind CSS 4 |
| Gráficas | Recharts |
| Speech-to-Text (MVP) | Web Speech API (Chrome/Edge) |
| Sync offline | PowerSync SDK (Web) + SQLite |
| Backend | NestJS 12 |
| ORM | Prisma (único, sin TypeORM) |
| Base de datos | PostgreSQL — Neon (plan gratuito) |
| Sync engine | PowerSync self-hosted (Render) |
| Autenticación | JWT propio vía Service Worker |
| Chatbot | Gemini Flash + Function Calling |
| Hosting frontend | Vercel |
| Hosting backend | Render + Cloudflare Workers (ping anti-sleep) |

**Costo total de desarrollo: $0**

---

## 7. Arquitectura

**Patrón:** Screaming Architecture + Modular Monolith + Offline-First

- La estructura de carpetas refleja los dominios del negocio ganadero
- Un solo proceso NestJS con módulos aislados por dominio
- Sin microservicios

**Módulos definidos:**

| Módulo | Responsabilidad | ¿Offline? |
|---|---|---|
| `auth` | User, login, signup, JWT | Login necesita red |
| `billing` | Subscription, Payment | Solo servidor |
| `herd` | Animal + Corral (un módulo, dos controllers) | Sí |
| `health` | Vaccine (catálogo) + Death | Sí |
| `reproduction` | PregnancyLoss | Sí |
| `activity` | Activity (padre) + Weighting, Transfer, Vaccination, Breeding, Calving, PregnancyCheck | Sí |
| `sales` | Sale, SaleDetail | Sí |
| `purchases` | Purchase, PurchaseDetail | Sí |
| `reports` | Sin tablas propias; agrega datos de otros módulos | Solo con red |
| `chat` | ChatConversation, ChatMessage + tools de Gemini | Solo con red |
| `sync` | Endpoints que consume PowerSync | — |

**Nota clave sobre `activity`:** `Activity` es la tabla padre de todas las operaciones de campo (Weighting, Transfer, Vaccination, Breeding, Calving, PregnancyCheck). Se organizan como sub-recursos dentro del mismo módulo.

---

## 8. Hosting gratuito — comparativa final

| Servicio | Uso | Plan gratuito |
|---|---|---|
| **Neon** | PostgreSQL | 0.5 GB, sin pausa por inactividad, 100 proyectos |
| **Render** | NestJS + PowerSync | 750 h/mes por servicio; sleep a 15 min → solución: ping con Cloudflare Workers |
| **Vercel** | Next.js | Sin límite de tiempo, sin pausa |
| **Cloudflare Workers** | Ping anti-sleep a Render | 100k requests/día gratis |
| **PowerSync self-hosted** | Sync engine | Open source, sin costo |
| **Gemini AI Studio** | LLM chatbot | Free tier generoso sin tarjeta |
| **Web Speech API** | Speech-to-Text (MVP) | Sin costo; Chrome/Edge + red |
| **browser-whisper** (futuro) | Speech-to-Text on-device | Sin costo; descarga ~510 MB |

---

## 9. Prisma — configuración inicial

**Instalación:**
```bash
npm install @prisma/client
npm install prisma --save-dev
npx prisma init --datasource-provider postgresql
```

**Separación de paquetes:**
- `@prisma/client` → `dependencies` (lo usa NestJS en runtime)
- `prisma` → `devDependencies` (solo CLI: migrate, generate, studio)

**Flujo de migraciones:**
- Desarrollo: `prisma migrate dev` → branch `dev` de Neon
- Producción: `prisma migrate deploy` → branch `production` de Neon (en el pipeline de Render)

**No hay conflictos con Neon:** es PostgreSQL estándar; `prisma migrate` funciona igual que con Postgres local.

---

## 10. Modelos creados en `schema.prisma`

### Enums
- `UserRole`: `ADMIN`, `OWNER`, `WORKER`
- `Status`: `ACTIVE`, `INACTIVE`
- `AnimalGender`: `MALE`, `FEMALE`
- `AnimalStatus`: `ACTIVE`, `SOLD`, `DEAD`, `TRANSFERRED`

### User
- UUID como PK (`String @id @default(uuid()) @db.Uuid`)
- Email único
- Self-reference: `userId` → apunta al usuario que lo creó
- Relaciones: `animals[]`, `corrals[]`

### Corral
- UUID como PK
- `size Float?` (tamaño en unidad numérica)
- `capacity Int`
- FK a `User`

### Animal
- UUID como PK
- `tag String @unique` (arete/número único)
- `gender AnimalGender`, `status AnimalStatus`
- FK a `User` y FK opcional a `Corral` (`currentCorralId`)
- `calvingId` pendiente — se agrega cuando se cree el modelo `Calving`

**Razón de los UUIDs:** el ID se genera en el dispositivo sin necesitar conexión al servidor. Con `autoincrement` el servidor asigna el número, lo que rompe el offline.

---

## 11. Archivos generados en esta sesión

| Archivo | Descripción |
|---|---|
| `docs/decisiones-arquitectura.md` | Razonamiento detrás de cada decisión tecnológica |
| `docs/arquitectura.md` | Estructura de carpetas completa (backend + frontend) |
| `backend/prisma/schema.prisma` | Schema con User, Corral y Animal |
| `backend/.env` | Variable DATABASE_URL (no va al repo) |
| `backend/.env.example` | Plantilla de variables de entorno |

---

## 12. Próximos pasos

1. Reemplazar `DATABASE_URL` en `backend/.env` con la URL real del branch `dev` de Neon
2. Correr `npx prisma migrate dev --name init-user-corral-animal`
3. Crear los modelos restantes del diagrama (`Vaccination`, `Weighting`, `Transfer`, `Breeding`, `Calving`, `PregnancyCheck`, `PregnancyLoss`, `Death`, `Vaccine`, `Activity`, `Sale`, `Purchase`, `Subscription`, `Payment`)
4. Configurar `PrismaService` y `PrismaModule` en NestJS
5. Implementar módulo `auth` (JWT)

---

*Ver `docs/arquitectura.md` para la estructura de carpetas completa.*
*Ver `docs/decisiones-arquitectura.md` para el razonamiento de cada elección.*
