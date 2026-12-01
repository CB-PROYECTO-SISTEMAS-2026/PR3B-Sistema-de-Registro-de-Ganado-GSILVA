# Estado actual del sistema — Arreo

**Rama de referencia:** `dev`  
**Fecha de esta revisión:** 29 de noviembre de 2026  
**Para qué sirve:** inventario funcional del producto casi cerrado. Es la base para redactar casos de QA (no es el plan de pruebas).

Arreo es una PWA (Next.js) de gestión ganadera, offline-first con PowerSync, API NestJS y PostgreSQL (Neon). El asistente de chat consulta datos con Gemini; no escribe registros.

---

## 1. Cómo se organiza el producto

| Capa | Qué hay hoy |
| --- | --- |
| Frontend | Next.js (App Router), Tailwind, componentes tipo shadcn, PWA con **Serwist** (no `next-pwa`) |
| Datos de campo | SQLite en el navegador vía PowerSync; la cola sube a Nest |
| API | NestJS + Prisma. Casi todas las rutas exigen JWT |
| Base remota | PostgreSQL en Neon. PowerSync replica hacia el dispositivo |
| Pagos | Stripe (`/billing`). El plan es del OWNER; el resto de la granja lo hereda |
| Asistente | `POST /chat` y `POST /chat/stream`. Solo lectura, con cupo mensual |
| Idioma | Español (`es-419`) e inglés (`en`). Catálogo en `frontend/src/i18n/messages/catalog.json`. Cookie `arreo-locale`. El idioma de la granja se guarda en `FarmSettings` |
| Host | El frontend y el API de este equipo se despliegan desde la rama **`dev`** (Render). La doc de septiembre que dice “solo `main` / Vercel” está desactualizada |

Salud pública del API: `GET /health` → `{ status: "ok" }`. El navegador no debe sondear ese host directo: usa `GET /api/reachability` del frontend.

---

## 2. Roles

Roles de producto: `OWNER`, `WORKER`, `PARTNER`.  
No existe el valor `ADMIN` en el esquema. En la interfaz, OWNER se muestra como **Administrador**.

| Rol | Etiqueta | Qué puede hacer |
| --- | --- | --- |
| `OWNER` | Administrador | Toda la granja, usuarios, plan, configuración, escritura |
| `WORKER` | Trabajador | Espacio propio: tablero, actividades (sus tareas), reportes propios (solo los que subió), novedades, configuración de cuenta. Corrales / finanzas / novedades extra si el rol personalizado trae `*:read` o `*:write` |
| `PARTNER` | Socio | Consulta de la granja. No puede crear ni editar. Las URLs `/new` y `/edit` están bloqueadas. El backend rechaza POST, PUT, PATCH y DELETE de un Socio (salvo auth/logout). No envía mensajes al asistente; puede ver el historial del administrador. Ve logros de la granja. No cambia el plan |

**Altas de personal:** solo el **OWNER** puede crear/editar funcionarios (`POST/PATCH /users`, pantalla `/users`). Roles asignables: **`WORKER`** y **`PARTNER`**. No se puede crear otro `OWNER` ni asignar `VETERINARIAN`.

**`VETERINARIAN` no debe usarse.** Sigue en el enum Prisma y en cuentas legacy, pero **no tiene ninguna capacidad propia** (igual que `WORKER`) y **ya no aparece** en el selector de alta/edición. Para QA y altas nuevas, usá `WORKER`. No armar casos que dependan de un “rol veterinario” distinto.

Permisos configurables de rol personalizado (no cubren todo el sistema): lectura/escritura de **corrales**, **novedades** y **finanzas**. Un rol vacío no hereda permisos por accidente. “Guardia” es un nombre de rol custom sobre `WORKER`, no un valor del enum.

La granja se aísla por el dueño: `farmId` / `User.userId` del staff apunta al OWNER.

---

## 3. Planes (Stripe)

Definidos en `backend/prisma/seed/plans.ts`. Lo heredan trabajador y socio (y cualquier cuenta legacy `VETERINARIAN`, que se comporta como trabajador).

| Función | Esencial | Productor | Estancia | Empresa Ganadera |
| --- | --- | --- | --- | --- |
| `OFFLINE` | No | Sí | Sí | Sí |
| `REPRODUCTION` | No | Sí | Sí | Sí |
| `TASKS` | No | Sí | Sí | Sí |
| `FINANCE` | No | No | Sí | Sí |
| Mensajes de IA / mes | 20 | 100 | 500 | 2.000 |

Sin `REPRODUCTION`, el asistente no debe ejecutar tools de reproducción. Sin `FINANCE`, no debe devolver movimientos ni resumen financiero. El cupo se controla con `assertAiQuota`.

---

## 4. Pantallas (frontend)

Públicas:

| Ruta | Qué prueba QA |
| --- | --- |
| `/` | Landing |
| `/login` | Ingreso. Usuario inactivo no entra |
| `/signup` | Alta de OWNER. Nombre, segundo nombre, apellido, email, contraseña fuerte. Textos en ES y EN |
| `/forgot-password` | Pide enlace de reseteo |
| `/reset-password` | Nueva contraseña con token. Enlace inválido o cancelado tiene mensaje |
| `/onboarding` y `/onboarding/corrales` | Primera granja y al menos un corral |
| `/sync-status` | Diagnóstico PowerSync |
| `/~offline` | Fallback de la PWA |

Autenticadas (sidebar):

| Ruta | Módulo |
| --- | --- |
| `/dashboard` | Tablero del administrador o espacio del staff |
| `/animals`, `/animals/new`, `/animals/[id]`, `/animals/[id]/edit` | Rodeo. También existen aliases `/animals/detail` y `/animals/edit` |
| `/corrales` | Corrales, ocupación, mover animales entre corrales |
| `/activities` | Tareas y registros de campo |
| `/novedades` | Novedades de la finca |
| `/users` | Personal y roles custom (OWNER) |
| `/finanzas` | Ingresos y gastos. Requiere plan `FINANCE` y permiso |
| `/reports` | Biblioteca de documentos y análisis con gráficos / Excel |
| `/chat` | Asistente |
| `/achievements` | Seis logros. OWNER y Socio. Trabajador no entra |
| `/subscription` | Plan, checkout y portal Stripe |
| `/settings` | Perfil, contraseña, idioma, datos de granja, catálogo de vacunas |

Contraseña: mínimo 8 caracteres, mayúscula, minúscula, número y símbolo. Nombres: letras, espacios, guiones o apóstrofos; nombre y apellido mínimo 2.

---

## 5. Comportamiento por módulo (casos de negocio)

### Autenticación y cuenta

- Signup, login, refresh, logout.
- Olvidé / reset / cancelar reset.
- Cambiar contraseña y editar perfil (`PATCH /auth/me`).
- `GET /auth/powersync-token` entrega el JWT de sync (1 h).
- Sesión de usuario `INACTIVE` rechazada.

### Animales

- Alta, listado, resumen, ficha, edición, baja.
- Arete único en la granja. Sexo, raza, categoría, color, estado (`ACTIVE`, `SOLD`, `DEAD`, `INACTIVE`).
- Corral actual opcional.
- Importación Excel: plantilla y carga (`/animals/import`).
- Muerte: `POST /deaths` y el animal pasa a estado muerto.

### Corrales

- CRUD en `/corrales`. Capacidad y tamaño. Desactivar no borra historial.
- Comparar corrales: `GET /corrales/comparar`.
- **Mover animales:** wizard destino → selección (filtros origen, sexo, categoría, edad, búsqueda) → confirmar. No se puede superar los espacios libres. Destino “sin corral” quita la asignación. Queda `Transfer` + `TransferDetail`. La UI del wizard es responsive.

### Actividades y registros clínicos

Padre `Activity`: título, descripción, prioridad, categoría, responsable, estado `PENDING` o `COMPLETED`, fechas.

Al crear se elige **planificar** (queda pendiente, incluso si el responsable es uno mismo) o **registrar ya realizada**.

- Mis tareas: pendientes, completadas, todas.
- Completar abre el registro clínico y reutiliza el mismo id de `Activity`.
- Reabrir pide confirmación y no duplica vacunación ni pesaje.
- Otro trabajador no completa tareas ajenas. Socio no escribe.
- Tipos de campo:
  - Pesaje (`/weightings`): un registro, varios animales en el detalle. No usa `batchId`.
  - Vacunación (`/vaccinations`): un registro por animal; el lote comparte `batchId`.
  - Servicio / IA (`/breedings/artificial-insemination`): un `Breeding` por vaca; el lote comparte `batchId`.
  - Parto, detección de preñez y pérdida (`/reproductive-records/...`): cuelgan de un `Breeding`. Requieren plan `REPRODUCTION`.
- Corregir un lote permite agregar o quitar animales. No se quita una vaca del servicio si ya tiene parto, tacto o pérdida.

Detalle de `batchId`: [batch-id-registros-clinicos.md](batch-id-registros-clinicos.md). Flujo de tareas: [FLUJO-TAREAS.md](FLUJO-TAREAS.md).

### Novedades

CRUD `/novedades`. Tipos: patrullaje, intrusión, incidente, mantenimiento, otro. Filtros en la UI.

### Usuarios

Listar, crear, editar, baja lógica. Roles custom con permisos de corrales, novedades y finanzas. No se expone la contraseña. No se puede degradar al administrador principal de forma que la granja quede sin dueño.

### Finanzas

`/finanzas/movimientos` CRUD, `/finanzas/resumen`, `/finanzas/categorias`. Tipos `INGRESO` y `GASTO`. El balance **no mezcla monedas**. No incluye los `Payment` de Stripe. Plan `FINANCE`.

### Reportes

Dos cosas distintas:

1. **Biblioteca** (`Report`): subir, listar, descargar y borrar documentos. El trabajador ve solo los que subió; el administrador ve la granja; el socio consulta y descarga, no guarda.
2. **Análisis** (`GET /reports/analytics` y `.../export`): siete tipos, período inclusivo, gráfico si hay datos, Excel con resumen y detalle. Consultar o exportar **no crea** un `Report`.

| Tipo | Qué mide | Qué no inventa |
| --- | --- | --- |
| Reproducción | Servicios, tactos, partos, pérdidas completados | El % de diagnósticos positivos no es tasa de concepción |
| Producción | Partos y terneros | No hay leche ni rendimiento de carne |
| Evolución | Primer y último peso | Sin dos fechas distintas no hay ganancia diaria |
| Mortalidad | Muertes y causas | No hay tasa histórica si no hay población por fecha |
| Vacunas | Aplicaciones y animales distintos | No suma dosis de vacunas distintas como cobertura |
| Finanzas | Ingresos, gastos y balance por moneda | No mezcla monedas ni cobros de la plataforma |
| Ranking | Último peso de activos | No es mérito genético |

Zona horaria de los días de actividad: `America/La_Paz`.

### Logros

Seis metas fijas (animales 10 y 100, 20 vacunaciones, 7 días con actividad, 50 actividades completadas, 25 eventos reproductivos). El porcentaje no pasa de 100. OWNER y Socio. Trabajador sin acceso.

### Configuración de granja

Nombre e idioma (`es-419` | `en`) con versión para no pisar otro dispositivo. Catálogo de vacunas: alta, edición, obligatoria, desactivar (`INACTIVE`) sin borrar aplicaciones viejas.

### Suscripción

Planes, estado, checkout, portal y cambio de plan. Webhook Stripe. Socio solo consulta.

### Asistente

Pantalla `/chat`, streaming, historial, borrar conversación, sugerencias, voz (Web Speech API; Chrome/Edge y red). Cupo visible.

Tools de solo lectura:

- Granja: `getFarmDashboard`, `getFarmSummary`, `getCorralsSummary`, `getStaff`
- Animales: `getAnimalsByCorral`, `getAnimalDetail`
- Sanidad: `getVaccinationHistory`, `getVaccinationSummary`, `getDeaths`
- Tareas: `getActivitiesByAnimal`, `getPending`
- Pesos: `getWeightHistory`, `getWeightSummary`
- Reproducción (plan): `getBreedings`, `getPregnantAnimals`
- Finanzas (plan): `getFinanceSummary`, `getFinanceTransactions`
- `getReports` (metadatos de la biblioteca)

No registra animales, no analiza fotos, no hay Whisper en el dispositivo.

### Notificaciones

`GET /notifications`, marcar una o todas leídas. Tipos: novedad, sistema, actividad.

### Offline

Con plan `OFFLINE` y PowerSync configurado, corrales, animales, actividades y traslados se escriben en SQLite y suben al volver la red. Chat, análisis, Stripe y el login inicial necesitan red. El banner de conexión no debe marcar offline si el API responde o PowerSync está conectado. El service worker no cachea con NetworkFirst las llamadas a otros orígenes (API, PowerSync).

---

## 6. Mapa de API (prefijos reales)

Todos con JWT salvo signup, login, refresh, forgot/reset/cancel-reset, `GET /`, `GET /health` y el webhook de Stripe.

| Prefijo | Operaciones |
| --- | --- |
| `/auth` | signup, login, refresh, logout, forgot-password, reset-password, cancel-reset, change-password, me, me/vaccines, powersync-token |
| `/animals` | CRUD + `GET /summary` |
| `/animals/import` | plantilla y carga |
| `/corrales` | CRUD + `GET /comparar` |
| `/transfers` | `POST` mover animales |
| `/deaths` | `POST` |
| `/activities` | list, create, update, delete |
| `/vaccinations` | vacunas del catálogo de registro, alta, lote, patch |
| `/weightings` | alta y patch |
| `/breedings` | listado, IA, lote, patch |
| `/reproductive-records` | partos, chequeos, pérdidas (post y patch) |
| `/novedades` | CRUD |
| `/users` | CRUD + `GET/POST /users/roles` |
| `/finanzas` | movimientos, resumen, categorías |
| `/reports` | CRUD documentos, analytics, export, download |
| `/dashboard` | `summary` (dueño), `workspace` |
| `/achievements` | `GET` |
| `/farm-settings` | GET/PATCH + vaccines |
| `/billing` | plans, me, checkout, portal, change-plan, webhook |
| `/chat` | conversations, delete, post, stream |
| `/notifications` | list, read, read-all |
| `/livestock-records/animals` | listado usado por registros |

No existen los módulos de diseño viejos `sales` ni `purchases`. El dinero de la granja es `Transaction` en finanzas. No hay controllers separados `health` ni `reproduction`: viven en livestock-records, herd (muertes) y farm-settings (catálogo).

---

## 7. Qué no hace el sistema (no armar casos que lo exijan)

- Escritura por el chat, visión de imágenes, dictado offline.
- Producción de leche o ranking genético.
- Tasa de concepción ni tasa de mortalidad histórica si no hay población por fecha.
- Mezclar monedas en un solo balance.
- Un Socio guardando datos de la granja.
- App nativa de tiendas (solo PWA; Capacitor quedó como idea).

---

## 8. Datos mínimos para una pasada de QA

1. OWNER con plan que tenga reproducción, tareas, finanzas y offline (Estancia o Empresa) y otro con Esencial, para ver compuertas.
2. Trabajador y socio de esa misma granja.
3. Al menos dos corrales, uno con cupo libre y uno lleno.
4. Animales activos de ambos sexos, uno sin corral, uno vendido o muerto.
5. Una actividad pendiente asignada al trabajador y una ya completada con pesaje o vacuna.
6. Un servicio con lote (`batchId`) y una vaca con tacto, para no poder sacarla del lote.
7. Movimientos de ingreso y gasto en dos monedas.
8. Cookie de idioma `en` en signup y en una pantalla interna.

Arranque local: [levantar-proyecto.md](levantar-proyecto.md).
