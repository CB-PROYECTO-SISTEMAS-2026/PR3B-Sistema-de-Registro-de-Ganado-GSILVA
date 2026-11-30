# Informe de Decisiones de Arquitectura
**Sistema de Registro de Ganado — PR3B**
**Fecha:** Septiembre 2026

> **Histórico (por qué se eligió el stack).** El deploy de este equipo sale de `dev`. La PWA usa Serwist, no `next-pwa`. No uses este archivo como lista de pantallas. Ver [estado-actual.md](estado-actual.md).

---

## Contexto

El sistema debe permitir el registro de operaciones ganaderas (animales, pesajes, vacunas, traslados, reproducción, etc.) **incluso sin conexión a internet**, ya que el trabajo de campo ocurre mayormente en zonas sin señal. Al recuperar la conexión, los datos se sincronizan automáticamente con el servidor.

---

## 1. Tipo de aplicación: PWA (no app móvil nativa)

**Decisión:** Desarrollar una única aplicación web como **Progressive Web App (PWA)**.

**Justificación:**
- El equipo ya trabaja con Next.js. Hacer una app nativa (React Native, Flutter) implicaría un segundo proyecto completo.
- Una PWA se puede "instalar" desde el navegador en Android, iOS, PC y tablet sin pasar por tiendas.
- El Service Worker permite que la app funcione sin red después de la primera visita.
- Si en el futuro se necesita publicar en Play Store o App Store, **Capacitor** envuelve el mismo código web sin reescribirlo.
- El caso de uso principal (tablet Android en el campo) está cubierto correctamente por Chrome + PWA.

---

## 2. Base de datos remota: PostgreSQL (descartando MySQL)

**Decisión:** Usar **PostgreSQL** como base de datos del servidor.

**Justificación:**
- **Sincronización offline:** Las herramientas de sync serias (PowerSync, ElectricSQL) están diseñadas para **Postgres + SQLite**. MySQL no tiene el mismo ecosistema.
- **UUIDs nativos:** El trabajo offline requiere generar IDs en el dispositivo sin pasar por el servidor. PostgreSQL tiene UUID nativo; MySQL no.
- **Enums:** El esquema usa campos de estado (`status`, `gender`, `type`, etc.). Prisma maneja los enums de Postgres de forma más robusta que en MySQL.
- **Hosting gratuito:** El free tier de MySQL de calidad (PlanetScale) eliminó su plan gratuito en 2024. Los servicios Postgres gratuitos (Neon, Supabase) son más accesibles y estables.
- **Prisma:** Tiene mejor soporte, documentación y ejemplos con PostgreSQL que con MySQL.

---

## 3. ORM: Prisma

**Decisión:** Usar **Prisma** como único ORM en NestJS.

**Justificación:**
- TypeORM y Prisma son alternativas equivalentes; no se usan juntos.
- Prisma tiene mejor experiencia de desarrollo para TypeScript: tipos generados automáticamente desde el schema.
- `prisma migrate` maneja las migraciones de PostgreSQL de forma clara y reproducible.
- Se integra sin fricción con NestJS mediante un `PrismaService`.

---

## 4. Hosting de la base de datos: Neon (plan gratuito)

**Decisión:** Alojar PostgreSQL en **Neon**.

**Comparativa con alternativas:**

| Servicio | Storage gratis | Se pausa sin uso | Proyectos gratis |
|---|---|---|---|
| **Neon** ✅ | 0.5 GB | **No** | 100 |
| Supabase | 500 MB | Sí (1 semana) | 2 |
| Aiven | 1 GB | Sí (sin aviso) | 1 |
| PlanetScale | — | — | **Sin free tier** |

**Razón principal:** Neon no pausa el proyecto por inactividad. En un semestre universitario con periodos de pausa (fines de semana, exámenes), Supabase y Aiven pueden apagar el servicio. Neon permite 100 proyectos gratuitos simultáneos (dev, demo, producción).

> **Alternativa:** Si el sistema requiere almacenamiento de fotos de animales, cambiar a **Supabase** (incluye 1 GB de Storage gratis para archivos).

---

## 5. Sincronización offline: PowerSync (self-hosted)

**Decisión:** Usar **PowerSync en versión self-hosted** para la sincronización entre el dispositivo y el servidor.

**Justificación:**
- Implementar la sincronización manualmente (cola outbox, reintentos, resolución de conflictos, IDs, idempotencia) requiere semanas de desarrollo.
- PowerSync resuelve todo eso: sincroniza automáticamente desde **PostgreSQL** al dispositivo usando **SQLite local**.
- La versión **self-hosted es open source y gratuita**, sin límites de inactividad ni de mensajes.
- Compatible con PostgreSQL + Prisma en el servidor.
- Tiene SDK oficial para **JavaScript Web** (funciona en la PWA con Next.js).

**Por qué no el plan cloud de PowerSync:** El plan gratuito cloud se desactiva tras 1 semana de inactividad. El self-hosted no tiene esa restricción.

---

## 6. Base de datos local (offline): SQLite (impuesto por PowerSync)

**Decisión:** La base local en el dispositivo es **SQLite**, gestionada por el SDK de PowerSync.

**Justificación:**
- PowerSync usa SQLite como su base local en todos sus SDKs. No es una elección, es parte de la herramienta.
- SQLite en el dispositivo permite queries SQL completas localmente.
- Al sincronizar, PowerSync replica los datos de PostgreSQL a SQLite de forma automática.
- La alternativa sin PowerSync sería IndexedDB + Dexie (más simple pero el sync habría que implementarlo a mano).

---

## 7. Hosting del backend (NestJS + PowerSync): Render

**Decisión:** Alojar NestJS y PowerSync self-hosted en **Render**.

**Comparativa Railway vs Render:**

| | Render | Railway |
|---|---|---|
| Plan gratuito real | ✅ 750 horas/mes por servicio | ⚠️ Solo $5 crédito inicial, luego $1/mes (insuficiente) |
| Docker support | ✅ | ✅ |
| Sleep por inactividad | ⚠️ 15 min | No aplica |
| Tarjeta requerida | No | No |

**Railway eliminó su free tier en 2024.** Con $1/mes de crédito no se pueden mantener servicios corriendo de forma continua.

**Solución al sleep de Render:** Un **Cloudflare Worker gratuito** hace ping al servicio cada 14 minutos, evitando que se duerma. Cloudflare Workers tiene 100,000 requests/día en el plan gratuito.

**Plan de servicios en Render:**
- Servicio 1: NestJS (deploy desde GitHub)
- Servicio 2: PowerSync self-hosted (imagen Docker oficial)

---

## 8. Hosting del frontend (Next.js): Vercel

**Decisión:** Alojar el frontend en **Vercel**.

**Justificación:**
- Vercel construyó Next.js. La integración es nativa y sin configuración.
- El plan gratuito no tiene límite de tiempo ni pausa por inactividad.
- Deploy automático en cada push a `main`.
- Soporte nativo para las características más recientes de Next.js (App Router, Server Components, etc.).

---

## 9. Autenticación: JWT con Service Worker

**Decisión:** Autenticación propia con **JWT**, gestionado a través del **Service Worker**.

**Justificación:**
- JWT propio en NestJS es suficiente para este sistema. No se necesita un proveedor externo.
- El Service Worker actúa como **proxy de identidad**: intercepta todos los requests a la API, adjunta el token y, si recibe un `401`, renueva el token automáticamente antes de reintentar.
- **Compatibilidad offline:** Los datos locales (SQLite via PowerSync) son accesibles sin necesidad del JWT. El token solo se usa al sincronizar, lo cual ocurre siempre con red.
- El refresh token se guarda en una cookie `HttpOnly Secure`, inaccesible desde JavaScript.

---

## 10. Chatbot: Gemini Flash + Function Calling (MVP implementado)

**Decisión:** Chatbot con **Gemini Flash** (API Google AI Studio) + **Function Calling**, orquestado en NestJS.

**Estado actual (MVP):**
- Modelo por defecto: `gemini-3.6-flash` (fallback a `gemini-3.8-flash` si hay 503/demanda).
- Variable opcional: `GEMINI_MODEL` / `GEMINI_API_KEY` en `backend/.env`.
- Persistencia: `ChatConversation` + `ChatMessage` (online-only; no PowerSync).
- Endpoints: `POST /chat`, `GET /chat/conversations`, `GET /chat/conversations/:id`.
- Cupo mensual: `PlanAccessService.assertAiQuota` según `Subscription.maxAiMessages` del plan Stripe (20 / 100 / 500 / 2000).
- UI: ruta `/chat` + FAB, historial, búsqueda, streaming SSE, Markdown (listas/tablas/código).
- Tools: hato/salud/actividades + pesajes + reproducción (gated) + metadatos de reportes.

### ¿Por qué Function Calling y no Text-to-SQL?

| | Function Calling ✅ | Text-to-SQL |
|---|---|---|
| El LLM genera SQL libre | No | Sí → riesgo de queries incorrectas |
| Seguridad | Alto (Prisma valida) | Bajo (SQL crudo) |
| Con muchas tablas relacionadas | Predecible | Propenso a errores de JOIN |
| Testeable | Fácil | Difícil |

El LLM solo elige **qué función llamar**. NestJS ejecuta Prisma. El LLM no toca SQL.

### Tools del MVP (solo consulta)

| Tool | Uso |
|---|---|
| `getAnimalsByCorral` | Animales activos de un corral |
| `getAnimalDetail` | Detalle por id o tag |
| `getVaccinationHistory` | Vacunas de un animal |
| `getDeaths` | Muertes (filtro opcional por fechas) |
| `getActivitiesByAnimal` | Actividades de un animal |
| `getPending` | Actividades pendientes |
| `getWeightHistory` | Pesajes de un animal |
| `getBreedings` | Reproducción (requiere plan con `REPRODUCTION`) |
| `getReports` | Metadatos de reportes subidos (no lee el archivo) |

**Solo consulta (lectura).** No hay escritura/registro vía chat.

**Pendiente de dominio:** ventas, compras, reportes financieros (cuando exista el módulo FINANCE).

**Fuera de alcance:** análisis de imágenes; Whisper on-device (decidir con el cliente; MVP usa Web Speech).

### Ventajas

- Preguntas en lenguaje natural sobre datos reales de la granja.
- Seguro: sin SQL libre.
- Costo $0 en free tier de AI Studio (dentro de límites).
- Cupo alineado al plan Stripe ya existente.

### Limitaciones

- Requiere red (LLM + chat).
- Alcance acotado a las tools del MVP.
- Modelos Flash pueden devolver 503 en picos de demanda (hay reintento / fallback).
- Gemini 3 exige reenviar `thoughtSignature` en function calls (implementado vía REST).

---

## 11. Entrada de voz: Web Speech API (MVP) — Whisper pendiente

**Decisión MVP:** Usar **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) en el navegador, español.

**Por qué Web Speech en el MVP (frente a Whisper):**
- Sin descarga de ~510 MB.
- Arranque inmediato; integración simple.
- El chat **ya exige internet**, así que la dependencia de red del STT no empeora el escenario online.

**Limitaciones de Web Speech:**
- Solo **Chrome / Edge** (no Firefox).
- Envía audio a servidores de Google (necesita red).
- No sirve offline en campo.
- A veces falla con error `network` (reintento liviano en el cliente).

**Mejora futura (documentada originalmente):** `browser-whisper` con `whisper-small` (~510 MB), on-device, cacheable, mejor para tablets de campo y offline. Queda como fase posterior; no está en el código del MVP.

---

## Resumen de decisiones

**US20 — configuración de granja e idioma:** se mantiene el monolito modular y se incorpora `farm-settings` con una fila indexada por dueño. Se reutiliza `Vaccine` en lugar de duplicar el catálogo, con baja lógica para preservar referencias históricas. Las actualizaciones de configuración usan control de versión. La interfaz utiliza `next-intl` con español latino (`es-419`) e inglés (`en`), manteniendo las rutas actuales. Los cambios administrativos se guardan mediante REST; esta entrega no cambia el modo offline ni implementa reglas de razas.

| Componente | Decisión | Plan de costo |
|---|---|---|
| Frontend | Next.js como PWA | — |
| Backend | NestJS | — |
| ORM | Prisma | Gratis |
| Base remota | PostgreSQL | — |
| Hosting DB | Neon | **$0** |
| Offline local | SQLite (PowerSync SDK) | — |
| Sync offline | PowerSync self-hosted | **$0** |
| Hosting backend | Render (NestJS + PowerSync) | **$0** |
| Hosting frontend | Vercel | **$0** |
| Autenticación | JWT propio (Service Worker) | **$0** |
| LLM Chatbot | Gemini Flash (AI Studio) + Function Calling | **$0** |
| Speech-to-Text (MVP) | Web Speech API (Chrome/Edge) | **$0** |
| Speech-to-Text (futuro) | browser-whisper `whisper-small` | **$0** |

**Costo total de desarrollo y demo: $0.**

---

## Anexo: `batchId` en vacunación y servicio reproductivo

Para cargar varios animales en una misma operación cuando el modelo guarda **un animal por registro** (vacunación y `Breeding`), se usa `batchId` nullable. No aplica al pesaje (`WeightingDetail`). Detalle, casos de uso y límites: [`batch-id-registros-clinicos.md`](./batch-id-registros-clinicos.md).

---

*Informe generado para el equipo de desarrollo del proyecto universitario PR3B. Actualizado con el MVP de chat implementado.*
