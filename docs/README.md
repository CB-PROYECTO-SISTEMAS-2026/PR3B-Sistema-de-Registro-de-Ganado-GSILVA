# Documentación de Arreo

Fuente de verdad funcional: **[estado-actual.md](estado-actual.md)** (rama `dev`, noviembre 2026).
Para generar pruebas con **TestSprite**, usá **[PRD-TestSprite.md](PRD-TestSprite.md)** (flujos, criterios de aceptación y casos negativos). Los demás archivos son guías operativas o notas históricas.

| Documento | Uso |
| --- | --- |
| [PRD-TestSprite.md](PRD-TestSprite.md) | PRD **TestSprite MAX**: Given/When/Then, strings UI, fixtures, API y prioridades P0–P2 |
| [estado-actual.md](estado-actual.md) | Inventario vigente: pantallas, roles, planes, API, offline, asistente, límites |
| [levantar-proyecto.md](levantar-proyecto.md) | Cómo correr backend, PowerSync y frontend en local |
| [billing-integracion.md](billing-integracion.md) | Cómo un módulo consulta el plan (Stripe ya está cableado) |
| [powersync-base-local.md](powersync-base-local.md) | Sync rules, JWT y base local |
| [batch-id-registros-clinicos.md](batch-id-registros-clinicos.md) | Lotes de vacunación y servicio |
| [FLUJO-TAREAS.md](FLUJO-TAREAS.md) | Planificar, completar y reabrir actividades |
| [US17-US18-US22.md](US17-US18-US22.md) | Definición de reportes analíticos, logros y Socio |
| [QA-NAYARA-2026-11-13.md](QA-NAYARA-2026-11-13.md) | Acta de una pasada de QA (histórica) |
| [arquitectura.md](arquitectura.md) | Diseño de septiembre 2026. Varias carpetas y módulos **no coinciden** con el código |
| [decisiones-arquitectura.md](decisiones-arquitectura.md) | Por qué se eligió el stack (histórico) |
| [resumen-sesion.md](resumen-sesion.md) | Acta de decisiones de septiembre 2026 (histórico) |

El esquema real está en `backend/prisma/schema.prisma`. Si un documento viejo contradice `estado-actual.md` o el esquema, gana el código de `dev`.
