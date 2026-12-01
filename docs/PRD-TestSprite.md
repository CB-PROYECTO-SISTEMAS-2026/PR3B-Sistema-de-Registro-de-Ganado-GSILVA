# PRD — Arreo (TestSprite MAX)

**Product:** Arreo — Livestock Management System / Sistema de Gestión Integral de Ganado  
**Audience:** TestSprite (normalized PRD + executable UI/API tests)  
**Reference branch:** `dev`  
**Document version:** 2.0-MAX  
**Date:** 30 November 2026  
**Canonical inventory:** [estado-actual.md](estado-actual.md)

### How TestSprite should use this file

1. Treat every **TC-*** as a candidate automated test.
2. Prefer **Given / When / Then** over vague prose.
3. Assert **visible UI strings** (ES default unless the case sets `en`).
4. Assert **HTTP status / forbidden** for role and plan gates.
5. Do **not** invent features listed in **Out of scope**.
6. If older docs conflict (`arquitectura.md`, `resumen-sesion.md`), **this PRD + `dev` code win**.

---

## 0. Environment

| Item | Value |
| --- | --- |
| Web (hosted, team) | `https://arreo-web.onrender.com` (confirm Render) |
| API (hosted) | `https://arreo-nestjs-api.onrender.com` |
| Web (local) | `http://localhost:3001` |
| API (local) | `http://localhost:3000` |
| Health | `GET {API}/health` → `200` body `{ "status": "ok" }` |
| FE reachability | `GET {WEB}/api/reachability` → `200` when API up |
| Locale cookie | `arreo-locale=es-419` or `arreo-locale=en` |
| Auth presence cookie | After login: `arreo-auth=1`. Unauthenticated `GET /animals` (and other app routes) **redirect to `/login`** (not 404). |
| Setup guide | [levantar-proyecto.md](levantar-proyecto.md) |
| Parallel runs | **Do not** run two TestSprite suites against the same farm at once — shared counters/baselines will look blocked/failed. |

**Stack:** Next.js PWA (Serwist) · NestJS + Prisma JWT · PostgreSQL Neon · PowerSync · Stripe · Gemini read-only chat.

---

## 1. Product overview

Arreo is an offline-first PWA for cattle farms. Owners manage animals, pens (corrals), field activities (weighing, vaccination, breeding), farm news, staff, finances, documents, and subscriptions. Workers complete assigned tasks. Partners only view. An AI assistant answers questions about farm data but **never writes** records.

### Core goals

1. OWNER manages the full farm online/offline.
2. WORKER completes own field tasks and uploads own documents.
3. PARTNER views farm data with zero successful writes.
4. Stripe plan gates: OFFLINE, REPRODUCTION, TASKS, FINANCE, AI monthly quota.
5. UI in Spanish (`es-419`) and English (`en`).

---

## 2. Roles (product)

| Enum | UI label ES | UI label EN | Write | Analytics/Achievements | Chat send |
| --- | --- | --- | --- | --- | --- |
| `OWNER` | Administrador | Administrator | Yes (farm) | Yes | Yes |
| `WORKER` | Trabajador | Worker | Own tasks/docs; limited modules | No analytics/achievements | Per product rules (staff) |
| `PARTNER` | Socio | Partner | **Never** | Yes (farm) | **No** (may view owner history) |

**Staff creation (OWNER only):** on `/users`, the role selector offers **only** `WORKER` (Trabajador) and `PARTNER` (Socio). Backend `POST /users` and `PATCH /users/:id` accept only those two roles (`400` for `OWNER` / `VETERINARIAN` / unknown). Non-OWNER callers get `403` via `OwnerGuard` (PARTNER may `GET` list only).

**`VETERINARIAN`:** legacy enum only. Behavior = WORKER. **Not creatable** in UI or API. **Do not create veterinarian-only tests.**

**Farm isolation:** staff `userId` → OWNER. Farm A data never visible to Farm B.

**Custom role permissions (optional):** only `corrales:read|write|delete`, `novedades:read|write|delete`, `finanzas:read|write|delete`. Empty custom role = no accidental grants.

### Sidebar visibility (authenticated)

| Route | OWNER | WORKER | PARTNER |
| --- | --- | --- | --- |
| `/dashboard` | Yes | Yes | Yes |
| `/animals` | Yes | Yes* | Yes (read) |
| `/corrales` | Yes | If `corrales:read` | Yes (read) |
| `/activities` | Yes | Yes | Yes (read) |
| `/novedades` | Yes | Yes / permission | Yes (read) |
| `/users` | Yes | No | Read-only UI rules |
| `/finanzas` | If FINANCE | If FINANCE + perm | Read if FINANCE |
| `/reports` | Yes | Own library; no analytics | Library + analytics |
| `/chat` | Yes | Yes | History only / no send |
| `/achievements` | Yes | **No** | Yes |
| `/subscription` | Manage | Limited | View only |
| `/settings` | Full | Account | View / no farm write |

\*WORKER base nav includes dashboard, activities, reports, novedades, settings; animals/corrales/finanzas depend on product wiring and permissions—assert actual sidebar for the seeded role.

---

## 3. Plans (Stripe gates)

| Feature | Esencial | Productor | Estancia | Empresa |
| --- | --- | --- | --- | --- |
| OFFLINE | No | Yes | Yes | Yes |
| REPRODUCTION | No | Yes | Yes | Yes |
| TASKS | No | Yes | Yes | Yes |
| FINANCE | No | No | Yes | Yes |
| AI msgs/month | 20 | 100 | 500 | 2000 |

Staff inherit OWNER plan.

---

## 4. Global validation

### Password
- Regex: `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$`
- Hint ES: `Mínimo 8 caracteres, con una minúscula, una mayúscula, un número y un carácter especial.`
- EN catalog: At least 8 characters, including a lowercase letter, an uppercase letter, a number and a special character.

### Names
- Letters, spaces, hyphens, apostrophes; first + last min 2 chars; middle optional.

### Connectivity banner
When API reachable / PowerSync connected, UI must **NOT** show:  
`Sin conexión: usando base de datos local.` / `No connection: using local database.`

### Inactive users
`status=INACTIVE` → login rejected; session invalid.

---

## 5. Fixtures (required for automation)

Use unique emails per run: `owner.a+{run}@example.test`, etc. Password for all: `Strong!Pass123`.

| ID | Role | Plan | Notes |
| --- | --- | --- | --- |
| OWNER_A | OWNER | Estancia or Empresa | Full features |
| OWNER_B | OWNER | Esencial | Gate tests |
| WORKER_A | WORKER | inherits A | Has PENDING task |
| PARTNER_A | PARTNER | inherits A | Read-only |
| CORRAL_FREE | — | — | capacity > current animals |
| CORRAL_FULL | — | — | capacity == current animals |
| ANIMAL_F / ANIMAL_M | ACTIVE | — | Female / male in CORRAL_FREE |
| ANIMAL_NONE | ACTIVE | — | `currentCorralId` null |
| ANIMAL_DEAD | DEAD | — | After death flow |
| ACT_PENDING | PENDING | — | Responsible = WORKER_A |
| ACT_DONE | COMPLETED | — | With weighing or vaccination |
| BREED_BATCH | — | — | Shared `batchId`; one cow has pregnancy check |
| TX_USD_IN / TX_BOB_OUT | — | — | Two currencies |

---

## 6. Routes map

**Public:** `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/onboarding`, `/onboarding/corrales`, `/sync-status`, `/~offline`  
**Auth:** `/dashboard`, `/animals` (+ `/new`, `/[id]`, `/[id]/edit`), `/corrales`, `/activities`, `/novedades`, `/users`, `/finanzas`, `/reports`, `/chat`, `/achievements`, `/subscription`, `/settings`

---

## 7. Feature test cases

### F1 — Authentication

**UI strings (ES → EN)**

| ES | EN |
| --- | --- |
| Sistema de Gestión Integral de Ganado | Livestock Management System |
| Iniciar Sesión / Iniciar sesión | Sign in |
| Crear cuenta | Create account |
| Accede a tu cuenta | Access your account |
| Crea tu cuenta | Create your account |
| Ingresa tus datos para registrarte | Enter your details to register |
| ¿Ya tienes cuenta? | Already have an account? |
| Correo Electrónico | Email |
| Contraseña | Password |
| Nombre / Apellido / Segundo nombre | Name / Last name / Middle name |
| Confirmar | Confirm |
| Volver al inicio | Back to home |

#### TC-AUTH-01 Signup valid OWNER
- **Given** visitor on `/signup` locale `es-419`  
- **When** fills Nombre, Apellido, email unique, password `Strong!Pass123`, Confirmar match → clicks `Crear cuenta`  
- **Then** account created; redirected to onboarding; user role is OWNER

#### TC-AUTH-02 Signup password mismatch
- **Given** `/signup`  
- **When** password ≠ confirm  
- **Then** error containing `Las contraseñas no coinciden` / `Passwords do not match`; no account

#### TC-AUTH-03 Signup weak password
- **Given** `/signup`  
- **When** password `password`  
- **Then** rejected; hint about 8 chars / upper / lower / number / special visible

#### TC-AUTH-04 Signup EN locale
- **Given** language switcher set to English (`arreo-locale=en`)  
- **When** opens `/signup`  
- **Then** visible: `Create your account`, `Enter your details to register`, `Already have an account?`, tab `Create account`  
- **And** NOT visible leftover: `Crea tu cuenta`, `Ingresa tus datos para registrarte`, `¿Ya tienes cuenta?`

#### TC-AUTH-05 Login success
- **Given** OWNER_A  
- **When** `/login` → email/password → submit  
- **Then** lands on `/dashboard` (or role home); session cookie/token present

#### TC-AUTH-06 Login failure
- **Given** `/login`  
- **When** wrong password  
- **Then** `role=alert` error; stays on login

#### TC-AUTH-07 Inactive user
- **Given** user `INACTIVE`  
- **When** login  
- **Then** rejected (no dashboard)

#### TC-AUTH-08 Unauthenticated guard
- **Given** no session  
- **When** open `/animals`  
- **Then** redirected to `/login`

#### TC-AUTH-09 Logout
- **Given** logged-in OWNER_A  
- **When** logout  
- **Then** protected routes redirect to login

#### TC-AUTH-10 Forgot / reset
- **Given** `/forgot-password` with OWNER_A email  
- **When** request reset; open `/reset-password` with valid token; set strong password  
- **Then** password updated; can login with new password  
- **And** invalid/cancelled token shows dedicated invalid/cancelled message

#### TC-AUTH-11 API public health
- **When** `GET /health`  
- **Then** `200` `{ "status": "ok" }`

---

### F2 — Onboarding

#### TC-ONB-01 First corral required
- **Given** newly signed-up OWNER  
- **When** completes onboarding and creates corral name valid, capacity > 0  
- **Then** corral listed; can open `/corrales` and `/dashboard`

#### TC-ONB-02 Invalid corral name
- **Given** onboarding corrales step  
- **When** name with illegal characters  
- **Then** validation error; corral not created

---

### F3 — Animals

**Enums ES:** Macho/Hembra; Activo/Vendido/Muerto/Inactivo; categories Toro/Vaca/Novillo/Vaquillona/Ternero/Ternera; breeds/colors per `frontend/src/features/herd/labels.ts`.

#### TC-AN-01 Create animal
- **Given** OWNER_A, CORRAL_FREE  
- **When** `/animals/new` → unique tag `TAG-{run}` → gender → save  
- **Then** animal appears in `/animals`; detail `/animals/{id}` shows tag

#### TC-AN-02 Duplicate tag
- **Given** existing tag  
- **When** create another with same tag  
- **Then** error; second not created

#### TC-AN-03 Edit animal
- **Given** ANIMAL_F  
- **When** edit name/category/corral → save  
- **Then** detail reflects changes

#### TC-AN-04 Register death
- **Given** active animal  
- **When** register death with cause (e.g. Enfermedad)  
- **Then** status `DEAD` / UI `Muerto`; animal not treated as active herd headcount for ranking of actives

#### TC-AN-05 Import Excel
- **Given** OWNER_A  
- **When** download template from import; upload valid rows  
- **Then** animals created; invalid rows reported without crashing

#### TC-AN-06 Partner cannot create
- **Given** PARTNER_A  
- **When** navigate `/animals/new` or POST `/animals`  
- **Then** UI blocked and/or API `403`

#### TC-AN-07 Cross-farm isolation
- **Given** OWNER_B token  
- **When** GET animal id belonging to OWNER_A  
- **Then** forbidden or not found; no A data leaked

---

### F4 — Corrals & move animals

**Wizard title ES:** `Mover Animales entre Corrales`  
**Steps:** Destino → Animales → Confirmar  
**Buttons:** `Siguiente`, `Atrás`, `Cancelar`, `Confirmar traslado (N)` / `Moviendo...`  
**Destination option:** `Sin corral asignado` / `Quitar asignación`  
**Offline error:** `Sin conexión: usando base de datos local.` must not appear if online  
**Capacity warning:** `Alcanzaste la capacidad de {name}.`

#### TC-COR-01 Create corral
- **Given** OWNER_A  
- **When** Agregar corral → name, capacity → save  
- **Then** listed with capacity/occupation

#### TC-COR-02 Deactivate corral
- **Given** corral with history  
- **When** deactivate  
- **Then** inactive; history retained (no hard wipe of past animals/transfers)

#### TC-COR-03 Move happy path
- **Given** animals in CORRAL_FREE source; dest has free ≥ N  
- **When** Mover animales → select dest → select N animals → Confirm  
- **Then** success notice with count; animals’ current corral = dest; Transfer created

#### TC-COR-04 Move blocked by capacity
- **Given** CORRAL_FULL  
- **When** open wizard  
- **Then** full corral disabled or cannot select more than 0 free spaces  
- **And** selecting beyond free capacity impossible

#### TC-COR-05 Move to no corral
- **Given** animal with corral  
- **When** destination `Sin corral asignado` → select animal → confirm  
- **Then** `currentCorralId` null

#### TC-COR-06 Filters & search
- **Given** mixed animals  
- **When** filter Sexo=Hembra, search tag substring  
- **Then** list only matching; `Ningún animal coincide con los filtros.` if none

#### TC-COR-07 Invalid age range
- **Given** animals step  
- **When** min age > max age  
- **Then** `La edad mínima no puede ser mayor que la edad máxima.`

#### TC-COR-08 Mobile responsive
- **Given** viewport width 375px  
- **When** open wizard through confirm  
- **Then** primary actions visible without horizontal clip; filters stack; footer buttons full-width usable

---

### F5 — Activities & clinical records

**Create choice:** `Planificar tarea pendiente` (default) vs `Registrar actividad ya realizada`  
**Tabs:** Pendientes / Completadas / Todas · label `Mis tareas` / `My tasks`  
**Rules:** plan stays PENDING even if assignee = self; complete reuses Activity id; reopen confirms; no duplicate clinical rows; other worker cannot complete; partner no write.

#### TC-ACT-01 Plan pending for self
- **Given** OWNER_A or WORKER_A with TASKS plan  
- **When** create activity mode Planificar, responsible=self  
- **Then** status PENDING; visible in Pendientes

#### TC-ACT-02 Complete reuses id
- **Given** ACT_PENDING  
- **When** Completar → save weighing/vaccination  
- **Then** same Activity `id`; status COMPLETED; appears under Completadas

#### TC-ACT-03 Reopen
- **Given** ACT_DONE  
- **When** Reabrir → confirm  
- **Then** PENDING again; existing weighing/vaccination rows not duplicated

#### TC-ACT-04 Foreign task forbidden
- **Given** WORKER_A, task responsible=other worker  
- **When** attempt complete  
- **Then** denied

#### TC-ACT-05 Weighing multi-animal
- **Given** two active animals  
- **When** register weighing with both weights  
- **Then** one Weighting + multiple WeightingDetail; no `batchId` required

#### TC-ACT-06 Vaccination batch
- **Given** two animals, vaccine catalog entry  
- **When** vaccinate both in one submission  
- **Then** two Vaccination rows share `batchId`

#### TC-ACT-07 Breeding batch remove blocked
- **Given** BREED_BATCH cow with pregnancy check  
- **When** correct batch and try remove that cow  
- **Then** removal blocked; others without reproductive follow-ups can be removed

#### TC-ACT-08 Reproduction plan gate
- **Given** OWNER_B Esencial (no REPRODUCTION)  
- **When** attempt create calving / pregnancy check  
- **Then** forbidden / feature locked

#### TC-ACT-09 Partner cannot write activity
- **Given** PARTNER_A  
- **When** POST `/activities`  
- **Then** `403`

---

### F6 — Novedades

Types: Patrullaje, Intrusión, Incidente, Mantenimiento, Otro.

#### TC-NOV-01 CRUD owner
- **Given** OWNER_A  
- **When** create → list → edit → delete  
- **Then** each step persists correctly

#### TC-NOV-02 Partner read-only
- **Given** PARTNER_A  
- **When** POST/PATCH/DELETE `/novedades`  
- **Then** `403`; UI without successful save

---

### F7 — Users

#### TC-USR-01 Create worker
- **Given** OWNER_A `/users`  
- **When** create WORKER (“Trabajador”) with strong password  
- **Then** listed; password never shown; can login as worker

#### TC-USR-01b Create partner
- **Given** OWNER_A `/users`  
- **When** create PARTNER (“Socio”) with strong password  
- **Then** listed; can login; all writes blocked

#### TC-USR-01c Role selector options
- **Given** OWNER_A open “Nuevo funcionario”  
- **Then** role dropdown shows **only** Trabajador and Socio (no Técnico, no Veterinario, no Administrador)

#### TC-USR-01d Reject legacy / owner role via API
- **Given** OWNER_A  
- **When** `POST /users` with `role: "VETERINARIAN"` or `role: "OWNER"`  
- **Then** `400` validation error

#### TC-USR-01e Non-owner cannot create staff
- **Given** WORKER_A or PARTNER_A  
- **When** `POST /users`  
- **Then** `403`

#### TC-USR-02 Custom role empty
- **Given** custom role with zero permissions assigned to user  
- **When** that user opens corrales/finanzas gated by permission  
- **Then** no accidental write/read beyond base WORKER rules

#### TC-USR-03 Soft delete / inactive
- **Given** staff user  
- **When** deactivate  
- **Then** cannot login

---

### F8 — Finance

#### TC-FIN-01 Gate Esencial
- **Given** OWNER_B  
- **When** open `/finanzas` or POST movement  
- **Then** blocked / `403` feature FINANCE

#### TC-FIN-02 Create movements multi-currency
- **Given** OWNER_A Estancia+  
- **When** create INGRESO currency USD and GASTO currency BOB  
- **Then** summary shows balances **per currency**, never one mixed total

#### TC-FIN-03 Stripe payments excluded
- **Given** farm with platform Stripe Payment records  
- **When** finance summary  
- **Then** those Payments are not included as farm INGRESO/GASTO

---

### F9 — Reports

#### TC-REP-01 Library upload owner
- **Given** OWNER_A `/reports`  
- **When** upload document  
- **Then** listed; download returns original bytes; delete works

#### TC-REP-02 Worker own files only
- **Given** WORKER_A uploaded file F1; OWNER uploaded F2  
- **When** WORKER lists library  
- **Then** sees F1 only; cannot delete F2

#### TC-REP-03 Partner download no upload
- **Given** PARTNER_A  
- **When** download existing farm file OK; attempt upload  
- **Then** upload forbidden

#### TC-REP-04 Analytics seven types
- **Given** OWNER_A or PARTNER_A, date range with data  
- **When** select each type: Reproducción, Producción, Evolución, Mortalidad, Vacunas, Finanzas, Ranking  
- **Then** metrics render; empty states show `Sin datos` / equivalent without crash

#### TC-REP-05 Export Excel
- **Given** analytics with data  
- **When** click `Exportar Excel` / `Export Excel`  
- **Then** file downloads; **no** new `Report` row created

#### TC-REP-06 Worker no analytics
- **Given** WORKER_A  
- **When** access analytics API  
- **Then** `403` / UI not offered

#### TC-REP-07 Analytics semantics
- **Then** positive diagnosis % is NOT labeled as conception rate; ranking uses latest weight of ACTIVE animals only; finance analytics do not mix currencies

---

### F10 — Achievements

Goals: 10 animals, 100 animals, 20 vaccinations, 7 activity days, 50 completed activities, 25 reproductive events. Percent ≤ 100.

#### TC-ACH-01 Owner sees progress
- **Given** OWNER_A `/achievements`  
- **Then** six items with percent 0–100

#### TC-ACH-02 Worker blocked
- **Given** WORKER_A  
- **When** `/achievements`  
- **Then** denied / not in nav

#### TC-ACH-03 Partner sees farm progress
- **Given** PARTNER_A  
- **Then** same farm progress as OWNER_A

---

### F11 — Settings & i18n

#### TC-SET-01 Farm name + locale
- **Given** OWNER_A `/settings`  
- **When** set farm name and default locale `en` with version  
- **Then** saved; conflict on stale version handled (no silent overwrite)

#### TC-SET-02 Vaccine catalog
- **Given** OWNER_A  
- **When** add vaccine, mark obligatory, set INACTIVE  
- **Then** inactive hidden from new applications but historical vaccinations remain

#### TC-SET-03 Device language switch
- **Given** any auth page  
- **When** switch to EN  
- **Then** shell strings update; cookie `arreo-locale=en`

---

### F12 — Subscription

#### TC-SUB-01 List plans owner
- **Given** OWNER_A `/subscription`  
- **Then** sees plans and current status

#### TC-SUB-02 Partner cannot change plan
- **Given** PARTNER_A  
- **When** checkout / change-plan  
- **Then** forbidden

#### TC-SUB-03 Checkout smoke (Stripe test mode)
- **Given** OWNER_A + Stripe test keys  
- **When** start checkout  
- **Then** redirected to Stripe Checkout URL (do not assert real charge in CI without test harness)

---

### F13 — AI Chat

**Offline banners:**  
`Sin conexión: el asistente no está disponible.`  
`Sin conexión: el dictado necesita internet.`

#### TC-CHAT-01 Ask farm status
- **Given** OWNER_A online `/chat`  
- **When** send `¿Cómo está la granja?`  
- **Then** streamed assistant reply; **no** new Animal/Activity/Transaction created

#### TC-CHAT-02 History delete
- **Given** existing conversation  
- **When** delete conversation  
- **Then** removed from list; GET by id fails

#### TC-CHAT-03 Partner cannot send
- **Given** PARTNER_A  
- **When** attempt POST `/chat` or `/chat/stream`  
- **Then** forbidden; send UI disabled

#### TC-CHAT-04 Quota exceeded
- **Given** user at monthly AI limit  
- **When** send another message  
- **Then** clear quota error; message not counted as success

#### TC-CHAT-05 Plan-gated tools
- **Given** OWNER_B Esencial  
- **When** ask for finance summary or pregnant animals  
- **Then** assistant does not return finance/reproduction tool data (error or refusal), never invents numbers from blocked modules

#### TC-CHAT-06 Read-only guarantee
- **Given** any chat session  
- **When** user asks to “create an animal” / “register vaccination”  
- **Then** assistant does not persist writes; guides to forms if anything

---

### F14 — Notifications

#### TC-NOT-01 List and mark read
- **Given** unread notifications  
- **When** mark one read; mark all read  
- **Then** unread count updates

---

### F15 — Connectivity / PWA

#### TC-NET-01 Reachability online
- **Given** API up, logged-in app  
- **When** observe sync banner for 10s  
- **Then** not stuck on `Sin conexión: usando base de datos local.`

#### TC-NET-02 FE proxy
- **When** `GET /api/reachability` on web origin  
- **Then** `200` if Nest `/health` ok

#### TC-NET-03 Offline write (OFFLINE plan only)
- **Given** OWNER_A with OFFLINE + PowerSync; browser offline  
- **When** create animal locally  
- **Then** appears in local list; after online, uploads without data loss  
- **Skip** if PowerSync not configured in the test env

---

## 8. API contract (backend suite)

| Method | Path | Auth | Expect |
| --- | --- | --- | --- |
| GET | `/health` | no | 200 |
| POST | `/auth/signup` | no | 201/200 + OWNER |
| POST | `/auth/login` | no | token |
| POST | `/auth/login` inactive | no | 401/403 |
| GET | `/animals` | OWNER | 200 farm scoped |
| POST | `/animals` | PARTNER | 403 |
| POST | `/transfers` | OWNER | 200; capacity enforced |
| POST | `/activities` | WORKER | 200 own rules |
| POST | `/activities` | PARTNER | 403 |
| GET | `/reports/analytics` | OWNER/PARTNER | 200 |
| GET | `/reports/analytics` | WORKER | 403 |
| GET | `/achievements` | WORKER | 403 |
| POST | `/finanzas/movimientos` | Esencial | 403 |
| POST | `/chat` | PARTNER | 403 |
| DELETE | `/chat/conversations/:id` | OWNER | 200 |

All mutating PARTNER requests (except auth logout) → **403**.

---

## 9. Primary end-to-end flows

### UF1 Owner happy path
Signup → onboarding corral → create animal → plan weighing → complete → chat question → still no unintended writes.

### UF2 Move animals
CORRAL with free space → wizard → confirm → animals updated.

### UF3 Partner read-only
Login PARTNER → browse → block `/animals/new` → all writes 403.

### UF4 Worker task
Login WORKER → Pendientes → Completar → Completadas same id.

### UF5 English signup
Locale EN → `/signup` fully English headings/footer.

### UF6 Finance gate
Esencial blocked; Estancia multi-currency summary separated.

---

## 10. Out of scope (do NOT test as requirements)

- Chat creating/updating farm records  
- Vision / image analysis  
- Whisper on-device / offline dictation success  
- Milk yield, genetic merit ranking  
- Conception rate or historical mortality rate without population-by-date  
- Mixed-currency single balance  
- Partner successful writes  
- Native store apps  
- Veterinarian-only features  

---

## 11. Priority for generation

| Priority | Cases |
| --- | --- |
| **P0** | TC-AUTH-*, TC-AN-01/02/06/07, TC-COR-03/04/08, TC-ACT-01/02/04/09, TC-FIN-01/02, TC-REP-05/06, TC-CHAT-01/03/06, TC-NET-01, partner write block |
| **P1** | Onboarding, death, batches, novedades, users, achievements, settings i18n, library reports, analytics types |
| **P2** | Excel import, Stripe checkout, PowerSync offline, voice dictation |

---

## 12. Traceability

| Topic | Doc |
| --- | --- |
| Inventory | [estado-actual.md](estado-actual.md) |
| Tasks | [FLUJO-TAREAS.md](FLUJO-TAREAS.md) |
| batchId | [batch-id-registros-clinicos.md](batch-id-registros-clinicos.md) |
| US17–22 | [US17-US18-US22.md](US17-US18-US22.md) |
| Billing | [billing-integracion.md](billing-integracion.md) |
| Schema | `backend/prisma/schema.prisma` |
| i18n | `frontend/src/i18n/messages/catalog.json` |
