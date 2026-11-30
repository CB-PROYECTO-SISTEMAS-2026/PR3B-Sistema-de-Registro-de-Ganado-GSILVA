# Arquitectura del Sistema — PR3B

**Sistema de Registro de Ganado**
**Fecha:** Septiembre 2026

> **Diseño inicial.** El árbol de carpetas y varios módulos (`sales`, `purchases`, `health` como módulo propio, PWA con `next-pwa`, hosting solo en Vercel/`main`) no coinciden con el repositorio. El mapa vigente está en [estado-actual.md](estado-actual.md).

---

## Patrón de arquitectura

**Screaming Architecture + Modular Monolith + Offline-First**

- **Screaming Architecture:** la estructura de carpetas refleja los dominios del negocio ganadero, no el framework.
- **Modular Monolith:** un solo proceso NestJS con módulos aislados por dominio. Sin microservicios.
- **Offline-First:** el dispositivo es la fuente de escritura; PostgreSQL es el destino final. PowerSync sincroniza entre ambos.

### Configuración de granja e idioma (US20, implementación parcial)

- `backend/src/modules/farm-settings/`: `GET/PATCH /farm-settings` y administración del catálogo en `/farm-settings/vaccines`. El dueño se obtiene de `AuthenticatedUser.farmId`; las modificaciones y el catálogo administrativo requieren `OwnerGuard`.
- `FarmSettings` contiene una fila por dueño: nombre de granja, idioma (`es-419` o `en`), versión y fecha de actualización. La versión evita sobrescribir cambios de otro dispositivo. Las lecturas sin configuración devuelven valores iniciales sin insertar filas.
- Se reutiliza `Vaccine`, incluyendo `obligatory` y desactivación con `status=INACTIVE`, conservando las aplicaciones históricas. La migración conserva como obligatorias las vacunas existentes que coinciden con la selección inicial `User.appliedVaccines` del dueño. Ese campo se mantiene por compatibilidad con el onboarding; el catálogo administra las obligaciones posteriores.
- `frontend/src/features/farm-settings/` presenta Datos de la granja y Catálogo de vacunas en `/settings`, separados de Mi cuenta. No restringe ni automatiza tratamientos veterinarios: `obligatory` es una propiedad del catálogo de la granja.
- `frontend/src/i18n/` utiliza `next-intl`, un catálogo central español → inglés y componentes/hooks de traducción. El selector de navegación cambia la vista del dispositivo; guardar el idioma de la granja fija el valor inicial para sus usuarios al ingresar. La preferencia visual se conserva en una cookie y actualiza el atributo `lang` del documento.
- Los textos ingresados por usuarios y los archivos de reportes conservan su contenido original. Las reglas y la cola de PowerSync no se modificaron para esta entrega. No incluye protección de razas.

---

## Stack tecnológico

| Capa             | Tecnología                          | Propósito                                      |
| ---------------- | ----------------------------------- | ---------------------------------------------- |
| Frontend         | Next.js 16 (App Router)             | UI y rutas                                     |
| UI Components    | **shadcn/ui** + Tailwind CSS 4      | Componentes accesibles y personalizables       |
| Gráficas         | Recharts (compatible con shadcn)    | Reportes visuales                              |
| PWA              | next-pwa + Service Worker           | Instalable, funciona sin red                   |
| Speech-to-Text   | Web Speech API (Chrome/Edge) — MVP  | Voz → texto; Whisper on-device queda como mejora |
| Estado offline   | PowerSync SDK (Web) + SQLite        | Base local en el dispositivo                   |
| Backend          | NestJS 12                           | API REST                                       |
| ORM              | Prisma                              | Esquema, migraciones, queries                  |
| Base de datos    | PostgreSQL (Neon — plan gratuito)   | Fuente de verdad                               |
| Sync offline     | PowerSync self-hosted (Render)      | Replica Postgres ↔ SQLite                      |
| Autenticación    | JWT propio vía Service Worker       | Proxy de identidad para requests               |
| Chatbot          | Gemini Flash + Function Calling     | Consultas NL; tools herd/health/activity (MVP) |
| Hosting frontend | Vercel                              | Deploy automático desde GitHub                 |
| Hosting backend  | Render + Cloudflare Workers (ping)  | Plan gratuito sin inactividad                  |

---

## Diagrama de capas

```
[Tablet / Chrome / PWA instalada]
  Formularios de campo  →  SQLite local (PowerSync SDK)
  Reportes + Chat       →  solo con conexión
          │
          ▼  HTTPS + JWT
[NestJS en Render]
  Auth  |  Módulos de dominio  |  Chat (Gemini + tools)
          │
          ▼
      [Prisma]
          │
          ▼
[PostgreSQL en Neon]
          ▲
[PowerSync self-hosted en Render]
  replica Postgres ↔ SQLite del dispositivo
```

---

## Módulos del sistema

### Backend — NestJS

| Módulo         | Entidades                               | ¿Offline?                                     | Notas                                |
| -------------- | --------------------------------------- | --------------------------------------------- | ------------------------------------ |
| `auth`         | User                                    | Login necesita red; sesión JWT persiste local | —                                    |
| `billing`      | Subscription, UserSubscription, Payment, StripeEvent | No                               | Solo servidor · Stripe · ver [Suscripciones](#suscripciones-billing) |
| `herd`         | Animal, Corral                          | Sí                                            | Un módulo, dos controllers           |
| `health`       | Vaccine, Death                          | Sí                                            | Vaccine es catálogo; Death es evento |
| `reproduction` | PregnancyLoss                           | Sí                                            | —                                    |
| `activity`     | Activity + 6 sub-tipos                  | Sí                                            | Ver sección siguiente                |
| `sales`        | Sale, SaleDetail                        | Sí                                            | Ingresos de la granja                |
| `purchases`    | Purchase, PurchaseDetail                | Sí                                            | Gastos de la granja                  |
| `reports`      | Sin tablas propias                      | Solo con red                                  | Agrega datos de otros módulos        |
| `chat`         | ChatConversation, ChatMessage           | Solo con red                                  | LLM + Function Calling               |
| `sync`         | —                                       | —                                             | Endpoints que consume PowerSync      |

### Activity — módulo central

`Activity` es la tabla padre de todas las operaciones registradas en la granja.
Sus tipos específicos viven como sub-recursos dentro del mismo módulo:

| Sub-recurso          | Ruta API                            |
| -------------------- | ----------------------------------- |
| Pesaje               | `POST /activities/weightings`       |
| Traslado             | `POST /activities/transfers`        |
| Vacunación           | `POST /activities/vaccinations`     |
| Monta / Reproducción | `POST /activities/breedings`        |
| Parto                | `POST /activities/calvings`         |
| Revisión de preñez   | `POST /activities/pregnancy-checks` |

Al crear cualquier actividad específica, `ActivityService` crea el registro padre
y el service del sub-tipo crea el detalle.

---

## Estructura de carpetas

### Backend

```
backend/
├── prisma/
│   ├── schema.prisma                   ← definición de todas las tablas
│   └── migrations/                     ← generado por prisma migrate
│
├── powersync/
│   └── sync-rules.yaml                 ← qué tablas y filas bajan a cada dispositivo
│
├── src/
│   ├── main.ts                         ← arranque, puerto, CORS, pipes globales
│   ├── app.module.ts                   ← importa todos los módulos
│   │
│   ├── common/
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts        ← módulo global de Prisma
│   │   │   └── prisma.service.ts       ← PrismaClient singleton
│   │   ├── guards/
│   │   │   └── jwt.guard.ts            ← protege rutas con el token JWT
│   │   ├── decorators/
│   │   │   └── current-user.ts         ← extrae el usuario del token (@CurrentUser)
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts ← formato uniforme de errores
│   │   └── pipes/
│   │       └── validation.pipe.ts      ← valida DTOs automáticamente
│   │
│   ├── config/
│   │   └── env.config.ts               ← variables de entorno tipadas
│   │
│   └── modules/
│       │
│       ├── auth/
│       │   ├── auth.module.ts
│       │   ├── auth.controller.ts      ← POST /auth/login, /signup, /refresh
│       │   ├── auth.service.ts         ← bcrypt, generación de JWT
│       │   ├── strategies/
│       │   │   └── jwt.strategy.ts     ← valida el token en cada request
│       │   └── dto/
│       │       ├── login.dto.ts
│       │       └── signup.dto.ts
│       │
│       ├── billing/
│       │   ├── billing.module.ts           ← exporta PlanAccessService y PlanFeatureGuard
│       │   ├── subscription.controller.ts  ← /billing/plans, me, checkout, portal, change-plan, webhook
│       │   ├── subscription.service.ts     ← checkout, portal, sincronización por webhook
│       │   ├── plan-access.service.ts      ← permisos y límites del plan (lo usan otros módulos)
│       │   ├── plan-feature.guard.ts       ← @RequirePlanFeature('FINANCE')
│       │   ├── payment-provider.ts         ← contrato del proveedor de pagos
│       │   ├── stripe-payment.provider.ts  ← implementación con Stripe
│       │   └── dto/
│       │       └── create-subscription.dto.ts
│       │
│       ├── herd/
│       │   ├── herd.module.ts          ← registra Animal y Corral juntos
│       │   ├── animal.controller.ts    ← CRUD /animals
│       │   ├── animal.service.ts
│       │   ├── corral.controller.ts    ← CRUD /corrals
│       │   ├── corral.service.ts
│       │   └── dto/
│       │       ├── create-animal.dto.ts
│       │       ├── update-animal.dto.ts
│       │       ├── create-corral.dto.ts
│       │       └── update-corral.dto.ts
│       │
│       ├── health/
│       │   ├── health.module.ts        ← registra Vaccine y Death
│       │   ├── vaccine.controller.ts   ← CRUD /vaccines (catálogo)
│       │   ├── vaccine.service.ts
│       │   ├── death.controller.ts     ← CRUD /deaths
│       │   ├── death.service.ts
│       │   └── dto/
│       │       ├── create-vaccine.dto.ts
│       │       └── create-death.dto.ts
│       │
│       ├── reproduction/
│       │   ├── reproduction.module.ts
│       │   ├── pregnancy-loss.controller.ts ← CRUD /pregnancy-losses
│       │   ├── pregnancy-loss.service.ts
│       │   └── dto/
│       │       └── create-pregnancy-loss.dto.ts
│       │
│       ├── activity/
│       │   ├── activity.module.ts      ← registra todos los sub-recursos
│       │   ├── activity.controller.ts  ← GET /activities (calendario, pendientes)
│       │   ├── activity.service.ts     ← crea y gestiona el registro padre Activity
│       │   ├── weighting/
│       │   │   ├── weighting.controller.ts  ← CRUD /activities/weightings
│       │   │   ├── weighting.service.ts
│       │   │   └── dto/
│       │   │       ├── create-weighting.dto.ts
│       │   │       └── update-weighting.dto.ts
│       │   ├── transfer/
│       │   │   ├── transfer.controller.ts   ← CRUD /activities/transfers
│       │   │   ├── transfer.service.ts
│       │   │   └── dto/
│       │   │       ├── create-transfer.dto.ts
│       │   │       └── update-transfer.dto.ts
│       │   ├── vaccination/
│       │   │   ├── vaccination.controller.ts ← CRUD /activities/vaccinations
│       │   │   ├── vaccination.service.ts
│       │   │   └── dto/
│       │   │       ├── create-vaccination.dto.ts
│       │   │       └── update-vaccination.dto.ts
│       │   ├── breeding/
│       │   │   ├── breeding.controller.ts   ← CRUD /activities/breedings
│       │   │   ├── breeding.service.ts
│       │   │   └── dto/
│       │   │       ├── create-breeding.dto.ts
│       │   │       └── update-breeding.dto.ts
│       │   ├── calving/
│       │   │   ├── calving.controller.ts    ← CRUD /activities/calvings
│       │   │   ├── calving.service.ts
│       │   │   └── dto/
│       │   │       ├── create-calving.dto.ts
│       │   │       └── update-calving.dto.ts
│       │   └── pregnancy-check/
│       │       ├── pregnancy-check.controller.ts ← CRUD /activities/pregnancy-checks
│       │       ├── pregnancy-check.service.ts
│       │       └── dto/
│       │           ├── create-pregnancy-check.dto.ts
│       │           └── update-pregnancy-check.dto.ts
│       │
│       ├── sales/
│       │   ├── sales.module.ts
│       │   ├── sales.controller.ts     ← CRUD /sales
│       │   ├── sales.service.ts
│       │   └── dto/
│       │       ├── create-sale.dto.ts
│       │       ├── update-sale.dto.ts
│       │       └── filter-sale.dto.ts  ← filtrar por fecha, categoría
│       │
│       ├── purchases/
│       │   ├── purchases.module.ts
│       │   ├── purchases.controller.ts ← CRUD /purchases
│       │   ├── purchases.service.ts
│       │   └── dto/
│       │       ├── create-purchase.dto.ts
│       │       ├── update-purchase.dto.ts
│       │       └── filter-purchase.dto.ts
│       │
│       ├── reports/
│       │   ├── reports.module.ts
│       │   ├── reports.controller.ts   ← GET /reports/balance
│       │   │                              GET /reports/sales-by-period
│       │   │                              GET /reports/expenses-by-category
│       │   │                              GET /reports/animal-inventory
│       │   │                              GET /reports/weight-progress
│       │   ├── reports.service.ts      ← queries Prisma con groupBy + aggregate
│       │   └── dto/
│       │       └── report-filter.dto.ts ← rango de fechas, agrupación
│       │
│       ├── chat/                       ← MVP implementado (online-only)
│       │   ├── chat.module.ts
│       │   ├── chat.controller.ts      ← POST /chat, POST /chat/stream, GET conversations
│       │   ├── chat.service.ts         ← Gemini + tools + historial + assertAiQuota + SSE
│       │   └── tools/
│       │       └── chat-tools.ts       ← consulta: herd/health/activity/pesajes/
│       │       │                         reproducción/reportes (metadatos)
│       │       │                         getAnimalsByCorral, getAnimalDetail,
│       │       │                         getVaccinationHistory, getDeaths,
│       │       │                         getActivitiesByAnimal, getPending,
│       │       │                         getWeightHistory, getBreedings, getReports
│       │       │                         (ventas/compras/finanzas: pendiente)
│       │
│       └── sync/
│           ├── sync.module.ts
│           └── sync.controller.ts      ← endpoints que consume PowerSync
│
└── test/
    ├── app.e2e-spec.ts
    └── jest-e2e.json
```

---

### Frontend

```
frontend/
├── public/
│   ├── manifest.json                   ← nombre, ícono y colores de la PWA
│   ├── sw-register.js                  ← registra el Service Worker
│   └── icons/
│       ├── icon-192.png
│       └── icon-512.png
│
├── src/
│   │
│   ├── app/                            ← rutas (Next.js App Router)
│   │   ├── layout.tsx                  ← fuentes, providers globales, ThemeProvider
│   │   ├── globals.css                 ← variables CSS de shadcn + Tailwind
│   │   │
│   │   ├── login/
│   │   │   └── page.tsx                ← formulario de login (shadcn: Form, Input, Button)
│   │   │
│   │   ├── signup/
│   │   │   └── page.tsx                ← formulario de registro
│   │   │
│   │   └── (app)/                      ← zona protegida (requiere JWT)
│   │       ├── layout.tsx              ← Sidebar + Navbar + PowerSyncProvider + ChatFab
│   │       ├── page.tsx                ← dashboard: resumen animales, actividades, clima
│   │       │
│   │       ├── animals/
│   │       │   ├── page.tsx            ← DataTable de animales (shadcn: Table, Badge)
│   │       │   ├── new/
│   │       │   │   └── page.tsx        ← formulario alta (shadcn: Form, Select, Input)
│   │       │   └── [id]/
│   │       │       └── page.tsx        ← perfil del animal con tabs (shadcn: Tabs, Card)
│   │       │
│   │       ├── corrals/
│   │       │   ├── page.tsx            ← grid de corrales con conteo de animales
│   │       │   └── [id]/
│   │       │       └── page.tsx        ← animales dentro del corral
│   │       │
│   │       ├── activities/
│   │       │   ├── page.tsx            ← calendario y lista de actividades (shadcn: Badge, Card)
│   │       │   ├── weightings/
│   │       │   │   ├── page.tsx        ← historial de pesajes
│   │       │   │   └── new/
│   │       │   │       └── page.tsx    ← registrar pesaje
│   │       │   ├── vaccinations/
│   │       │   │   ├── page.tsx
│   │       │   │   └── new/
│   │       │   │       └── page.tsx
│   │       │   ├── transfers/
│   │       │   │   ├── page.tsx
│   │       │   │   └── new/
│   │       │   │       └── page.tsx
│   │       │   ├── breedings/
│   │       │   │   ├── page.tsx
│   │       │   │   └── new/
│   │       │   │       └── page.tsx
│   │       │   ├── calvings/
│   │       │   │   ├── page.tsx
│   │       │   │   └── new/
│   │       │   │       └── page.tsx
│   │       │   └── pregnancy-checks/
│   │       │       ├── page.tsx
│   │       │       └── new/
│   │       │           └── page.tsx
│   │       │
│   │       ├── health/
│   │       │   ├── page.tsx            ← vacunas disponibles y muertes registradas
│   │       │   ├── vaccines/
│   │       │   │   └── page.tsx        ← catálogo de vacunas (shadcn: Table)
│   │       │   └── deaths/
│   │       │       └── page.tsx        ← registro de bajas
│   │       │
│   │       ├── reproduction/
│   │       │   └── pregnancy-losses/
│   │       │       └── page.tsx
│   │       │
│   │       ├── sales/
│   │       │   ├── page.tsx            ← listado con total del período (shadcn: Table, Card)
│   │       │   ├── new/
│   │       │   │   └── page.tsx        ← registrar venta + ítems
│   │       │   └── [id]/
│   │       │       └── page.tsx        ← detalle de venta
│   │       │
│   │       ├── purchases/
│   │       │   ├── page.tsx
│   │       │   ├── new/
│   │       │   │   └── page.tsx        ← registrar compra + ítems (alimento, equipo, etc.)
│   │       │   └── [id]/
│   │       │       └── page.tsx
│   │       │
│   │       ├── reports/
│   │       │   ├── page.tsx            ← balance general ingresos vs gastos (Recharts)
│   │       │   ├── sales/
│   │       │   │   └── page.tsx        ← ventas por período (BarChart)
│   │       │   ├── expenses/
│   │       │   │   └── page.tsx        ← gastos por categoría (PieChart)
│   │       │   ├── inventory/
│   │       │   │   └── page.tsx        ← conteo y valor estimado del hato
│   │       │   └── weight-progress/
│   │       │       └── page.tsx        ← evolución de peso por animal/corral (LineChart)
│   │       │
│   │       ├── subscription/
│   │       │   └── page.tsx            ← planes, uso, pago y portal de Stripe (solo OWNER)
│   │       │
│   │       └── chat/
│   │           └── page.tsx            ← asistente full-page (historial + hilo + voz)
│   │
│   ├── features/                       ← lógica por dominio (sin JSX)
│   │   ├── auth/
│   │   │   ├── types.ts                ← User, LoginPayload, SignupPayload
│   │   │   ├── api.ts                  ← POST /auth/login, /signup, /refresh
│   │   │   └── hooks/
│   │   │       ├── useLogin.ts
│   │   │       └── useCurrentUser.ts
│   │   │
│   │   ├── herd/
│   │   │   ├── types.ts                ← Animal, Corral
│   │   │   ├── api.ts                  ← CRUD a /animals y /corrals (con red)
│   │   │   ├── db.ts                   ← leer/escribir SQLite via PowerSync (sin red)
│   │   │   └── hooks/
│   │   │       ├── useAnimals.ts       ← unifica db.ts y api.ts según conexión
│   │   │       └── useCorrals.ts
│   │   │
│   │   ├── health/
│   │   │   ├── types.ts                ← Vaccine, Death
│   │   │   ├── api.ts
│   │   │   ├── db.ts
│   │   │   └── hooks/
│   │   │       ├── useVaccines.ts
│   │   │       └── useDeaths.ts
│   │   │
│   │   ├── activity/
│   │   │   ├── types.ts                ← Activity, Weighting, Transfer, Vaccination...
│   │   │   ├── api.ts                  ← CRUD a /activities y sub-rutas
│   │   │   ├── db.ts                   ← escritura offline de actividades en SQLite
│   │   │   └── hooks/
│   │   │       ├── useActivities.ts    ← lista general del calendario
│   │   │       ├── useWeightings.ts
│   │   │       ├── useTransfers.ts
│   │   │       ├── useVaccinations.ts
│   │   │       ├── useBreedings.ts
│   │   │       ├── useCalvings.ts
│   │   │       └── usePregnancyChecks.ts
│   │   │
│   │   ├── reproduction/
│   │   │   ├── types.ts                ← PregnancyLoss
│   │   │   ├── api.ts
│   │   │   ├── db.ts
│   │   │   └── hooks/
│   │   │       └── usePregnancyLosses.ts
│   │   │
│   │   ├── sales/
│   │   │   ├── types.ts                ← Sale, SaleDetail
│   │   │   ├── api.ts
│   │   │   ├── db.ts
│   │   │   └── hooks/
│   │   │       └── useSales.ts
│   │   │
│   │   ├── purchases/
│   │   │   ├── types.ts                ← Purchase, PurchaseDetail
│   │   │   ├── api.ts
│   │   │   ├── db.ts
│   │   │   └── hooks/
│   │   │       └── usePurchases.ts
│   │   │
│   │   ├── billing/
│   │   │   ├── types.ts                ← Plan, BillingSummary, PlanFeature
│   │   │   ├── api.ts                  ← /billing/* (solo online)
│   │   │   ├── plan-access-store.ts    ← último plan conocido (sirve offline)
│   │   │   └── hooks/
│   │   │       ├── useBilling.ts       ← datos de la página de suscripción
│   │   │       ├── usePlanAccess.ts    ← hasFeature, requiredPlanFor, aiMessages
│   │   │       └── usePlanLimits.ts    ← check('animals' | 'users' | 'corrals')
│   │   │
│   │   ├── reports/
│   │   │   ├── types.ts                ← ReportBalance, SalesReport, ExpensesReport
│   │   │   ├── api.ts                  ← GET /reports/* (solo online)
│   │   │   └── hooks/
│   │   │       ├── useBalance.ts
│   │   │       ├── useSalesReport.ts
│   │   │       ├── useExpensesReport.ts
│   │   │       └── useWeightProgress.ts
│   │   │
│   │   └── chat/                       ← MVP implementado
│   │       ├── types.ts                ← Message, Conversation
│   │       ├── api.ts                  ← POST /chat, /chat/stream, GET conversations
│   │       └── hooks/
│   │           ├── useChat.ts          ← historial, streaming SSE, cupo
│   │           └── useVoice.ts         ← Web Speech API (Chrome/Edge)
│   │
│   ├── lib/
│   │   ├── powersync/
│   │   │   ├── client.ts              ← instancia del PowerSync client
│   │   │   └── schema.ts             ← tablas SQLite locales (espejo de Prisma)
│   │   └── api/
│   │       └── client.ts             ← fetch con JWT adjunto automáticamente
│   │
│   ├── components/
│   │   ├── chat/                      ← ChatFab, ChatPanel, MessageQuotaRing, ChatMarkdown
│   │   ├── ui/                        ← componentes generados por shadcn/ui
│   │   │   ├── button.tsx             │  (no editar manualmente;
│   │   │   ├── input.tsx              │   regenerar con: npx shadcn add <componente>)
│   │   │   ├── form.tsx               │
│   │   │   ├── table.tsx              │
│   │   │   ├── dialog.tsx             │
│   │   │   ├── tabs.tsx               │
│   │   │   ├── card.tsx               │
│   │   │   ├── badge.tsx              │
│   │   │   ├── select.tsx             │
│   │   │   ├── calendar.tsx           │
│   │   │   ├── toast.tsx              │
│   │   │   └── spinner.tsx            │
│   │   │   └── ...                    ← los que se vayan agregando
│   │   │
│   │   ├── billing/
│   │   │   ├── PlanGate.tsx           ← muestra el contenido solo si el plan lo incluye
│   │   │   └── UpgradeNotice.tsx      ← aviso "disponible desde el plan X"
│   │   │
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx            ← navegación principal (usa shadcn: Button, Badge)
│   │   │   ├── Navbar.tsx             ← header con usuario y notificaciones
│   │   │   └── OfflineBanner.tsx      ← aviso visible cuando no hay red
│   │   │
│   │   ├── charts/
│   │   │   ├── BalanceChart.tsx       ← ingresos vs gastos (Recharts BarChart)
│   │   │   ├── WeightChart.tsx        ← evolución de peso (Recharts LineChart)
│   │   │   └── ExpensesPieChart.tsx   ← gastos por categoría (Recharts PieChart)
│   │   │
│   │   ├── data-table/
│   │   │   ├── DataTable.tsx          ← tabla reutilizable con shadcn + TanStack Table
│   │   │   ├── DataTableToolbar.tsx   ← búsqueda y filtros
│   │   │   └── DataTablePagination.tsx
│   │   │
│   │   └── chat/
│   │       ├── ChatFab.tsx            ← FAB → /chat (oculto en esa ruta)
│   │       ├── ChatPanel.tsx          ← historial + hilo + composer + streaming
│   │       ├── ChatMarkdown.tsx       ← markdown liviano incl. tablas y código
│   │       └── MessageQuotaRing.tsx   ← anillo de mensajes restantes
│   │
│   └── sw.ts                          ← Service Worker: cache PWA + proxy JWT
│
├── components.json                    ← configuración de shadcn/ui
├── next.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

---

## Regla de responsabilidades

```
app/         → define RUTAS, ensambla componentes de features/
features/    → lógica por dominio: types, api, db, hooks
components/  → piezas visuales reutilizables (sin lógica de negocio)
  └── ui/    → generado por shadcn (no editar manualmente)
lib/         → clientes globales: PowerSync, fetch+JWT
```

> Si un compañero trabaja en `sales`, solo toca:
> `backend/src/modules/sales/` · `frontend/src/features/sales/` · `frontend/src/app/(app)/sales/`

---

## Nota sobre shadcn/ui

shadcn no es una librería de npm en el sentido tradicional.
Los componentes se **copian al proyecto** con:

```bash
npx shadcn@latest init
npx shadcn@latest add button input form table dialog card badge select tabs
```

Quedan en `src/components/ui/` y se pueden editar libremente.
**No actualizar con npm** — se actualiza componente a componente con `npx shadcn add`.

Los componentes de `components/layout/`, `components/charts/` y `components/data-table/`
**sí se editan**: son componentes propios que usan shadcn internamente.

---

## Suscripciones (billing)

Cobro por suscripción con **Stripe en modo prueba** (simulación: Stripe no habilita cobros reales para cuentas de Bolivia). El cobro está aislado detrás de `PaymentProvider`, así que cambiar a otra pasarela (ej. Libélula) solo requiere otra implementación.

### Planes

Se definen en `backend/prisma/seed/plans.ts` (única fuente) y se cargan con `npm run seed`.

| | Esencial | Productor | Estancia | Empresa Ganadera |
|---|---|---|---|---|
| Precio mensual / anual (USD) | Gratis | 9 / 90 | 25 / 250 | 59 / 590 |
| Animales / Usuarios / Corrales | 50 / 5 / 5 | 300 / 10 / 20 | 1.500 / 15 / 60 | Ilimitados |
| Mensajes asistente IA por mes | 20 | 100 | 500 | 2.000 |
| Funciones (`PlanFeature`) | — | OFFLINE, REPRODUCTION, TASKS | + FINANCE | + FINANCE |

En Stripe existen solo los planes pagos, con precios identificados por **lookup key** (`productor_monthly`, `estancia_yearly`, …). Para cambiar un precio se crea uno nuevo en Stripe con la misma lookup key (`--transfer-lookup-key`) y se actualiza `plans.ts`.

### Modelo de datos

| Tabla | Rol |
|---|---|
| `Subscription` | Catálogo de planes: precios, límites (`null` = ilimitado), `features`, lookup keys |
| `UserSubscription` | Suscripción de un OWNER. `currentUserId` (único) marca la vigente → una sola activa por dueño |
| `Payment` | Cada factura cobrada o fallida (`stripeInvoiceId` único, evita duplicados) |
| `StripeEvent` | Eventos de webhook ya procesados (idempotencia) |

### Reglas

- La suscripción pertenece al **OWNER**; WORKER y PARTNER heredan el plan de su dueño. (`VETERINARIAN` es legado y equivale a WORKER.)
- Sin suscripción vigente → plan **Esencial**.
- Si se cancela o deja de pagar, vuelve a Esencial **sin borrar datos**: solo se impide crear más de lo que permite el plan.
- La base local solo cambia por **webhooks** de Stripe, nunca por la redirección de éxito.

### Flujo

```
Elegir plan ──► POST /billing/checkout ──► Stripe Checkout ──► vuelve a /subscription?checkout=success
                                                   │
                                                   └─► webhook ──► POST /billing/webhook
                                                                     ├─ sincroniza UserSubscription (plan según el precio)
                                                                     └─ registra Payment

Administrar / cambiar plan ──► POST /billing/portal | /billing/change-plan ──► Customer Portal de Stripe ──► webhook
```

### Endpoints

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| GET | `/billing/plans` | Autenticado | Planes activos |
| GET | `/billing/me` | Autenticado | Plan vigente, suscripción y uso (animales, usuarios, corrales, IA) |
| POST | `/billing/checkout` | OWNER | URL de Stripe Checkout para contratar |
| POST | `/billing/portal` | OWNER | URL del Customer Portal (cancelar, tarjeta, facturas) |
| POST | `/billing/change-plan` | OWNER | URL para confirmar cambio de plan o periodo |
| POST | `/billing/webhook` | Stripe | Eventos firmados (`checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed`) |

### Dónde se aplican los límites

| Recurso | Backend | Frontend |
|---|---|---|
| Usuarios | `UsersService.create` (403) | Muestra el error |
| Animales (formulario y Excel local) | — | `usePlanLimits` antes de guardar |
| Animales (Excel por servidor) | `AnimalImportService` corta al llegar al cupo | Reporte por fila |
| Corrales | — | `usePlanLimits` antes de guardar |
| Funciones (`OFFLINE`, `FINANCE`, …) | `PlanAccessService` / `@RequirePlanFeature` | `usePlanAccess`, `PlanGate` |
| Mensajes IA | `assertAiQuota` (lo llama el módulo de chat) | `usePlanAccess().aiMessages` |

Animales y corrales **no se bloquean en el backend** a propósito: PowerSync sube lo creado offline por esos mismos endpoints y un rechazo trabaría toda la cola de sincronización. Sin conexión tampoco se bloquea en el frontend, para no impedir el trabajo en el campo.

Cómo integrar un módulo con los planes: **`docs/billing-integracion.md`**.

### Configuración local

```bash
# backend/.env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...   # sale de: stripe listen --print-secret

npm run seed            # carga o actualiza los planes
npm run stripe:listen   # reenvía los webhooks de Stripe al backend local
```

Tarjeta de prueba: `4242 4242 4242 4242`, cualquier fecha futura y CVC.

---

## Tablas nuevas: Sales y Purchases (SUJETAS A VALIDACION CON EL CLIENTE)

```
Sale                              Purchase
─────────────────────────         ─────────────────────────────────
PK  id (UUID)                     PK  id (UUID)
    date                              date
    description                       description
    category                          category
    status                            (animal / alimento / medicina /
    total                              equipo / otro)
    registerDate                      status
    updateDate                        total
FK  userId                            registerDate
                                      updateDate
SaleDetail                        FK  userId
─────────────────────────
PK  id                            PurchaseDetail
FK  saleId                        ─────────────────────────────────
FK  animalId (opcional)           PK  id
    concept                       FK  purchaseId
    quantity                      FK  animalId (opcional)
    unitPrice                         concept
    total                             quantity
                                      unitPrice
                                      total
```

---

_Ver también: `docs/decisiones-arquitectura.md` para el razonamiento detrás de cada elección tecnológica._
_Setup local de PowerSync (Neon, Docker, SQLite): `docs/powersync-base-local.md`._
_Integrar un módulo con los planes de suscripción: `docs/billing-integracion.md`._
