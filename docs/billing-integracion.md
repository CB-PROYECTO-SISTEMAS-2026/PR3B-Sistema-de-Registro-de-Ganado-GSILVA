# Integrar tu módulo con los planes de suscripción

> Guía de desarrollo. La tabla de planes coincide con el producto actual. Inventario funcional: [estado-actual.md](estado-actual.md).

Guía para quien desarrolla un módulo que depende del plan de la granja (modo offline, chatbot, finanzas, reproducción, tareas). El módulo `billing` ya resuelve **qué permite cada plan**; tu módulo solo pregunta y decide qué hacer.

> No necesitás saber nada de Stripe. Si mañana cambian los planes o los precios, tu código sigue funcionando igual.

---

## Qué permite cada plan

Los planes viven en la tabla `Subscription` y se editan en `backend/prisma/seed/plans.ts` (después `npm run seed`).

| Función (`PlanFeature`) | Esencial | Productor | Estancia | Empresa Ganadera |
|---|---|---|---|---|
| `OFFLINE` — modo offline | ❌ | ✅ | ✅ | ✅ |
| `REPRODUCTION` — reproducción | ❌ | ✅ | ✅ | ✅ |
| `TASKS` — asignación de tareas | ❌ | ✅ | ✅ | ✅ |
| `FINANCE` — ventas y compras | ❌ | ❌ | ✅ | ✅ |
| Mensajes del asistente IA por mes | 20 | 100 | 500 | 2.000 |

El plan pertenece al **OWNER**. Los trabajadores y socios heredan el plan de su OWNER: pasá siempre el `id` del usuario logueado, `billing` resuelve el dueño. (`VETERINARIAN` es legado y se comporta como trabajador.)

---

## Backend (NestJS)

### 1. Importar el módulo

```ts
import { BillingModule } from '../billing/billing.module';

@Module({ imports: [AuthModule, BillingModule], ... })
export class FinanceModule {}
```

### 2a. Bloquear un endpoint completo (lo más simple)

```ts
import { PlanFeatureGuard, RequirePlanFeature } from '../billing/plan-feature.guard';

@Controller('sales')
@UseGuards(JwtAuthGuard, PlanFeatureGuard)
@RequirePlanFeature('FINANCE')
export class SalesController { ... }
```

Si el plan no lo incluye, responde **403** con un mensaje listo para mostrar:
`Tu plan Esencial no incluye el módulo de finanzas. Está disponible desde el plan Estancia.`

`JwtAuthGuard` tiene que ir **antes** que `PlanFeatureGuard`.

### 2b. Validar dentro de un servicio

```ts
constructor(private readonly planAccess: PlanAccessService) {}

await this.planAccess.assertFeature(user.id, 'REPRODUCTION'); // lanza 403 si no lo incluye
const canSync = await this.planAccess.hasFeature(user.id, 'OFFLINE'); // true / false
```

### 2c. Límites de cantidad (animales, usuarios, corrales)

```ts
await this.planAccess.assertLimit(user.id, 'users');          // lanza 403 si ya llegó al tope
await this.planAccess.assertLimit(user.id, 'animals', 20);    // ¿entran 20 más?
const { remaining } = await this.planAccess.remaining(user.id, 'animals'); // null = ilimitado
```

Ya aplicado en `UsersService.create` y en la importación de Excel del servidor. **No usar** en endpoints que recibe PowerSync (`POST /animals`, `POST /corrales`): un 403 traba la cola de sincronización.

### 2d. Límite de mensajes del asistente IA

`billing` no cuenta los mensajes (la tabla de chat no es suya). El módulo de chat cuenta los del mes y pregunta:

```ts
const used = await this.prisma.chatMessage.count({
  where: { ownerId, role: 'USER', registerDate: { gte: startOfMonth } },
});
await this.planAccess.assertAiQuota(user.id, used); // lanza 403 al llegar al límite
```

`/billing/me` expone `usage.aiMessages: { used, limit }` con ese mismo conteo (ya no hardcodea `used: 0`). El FAB y el anillo de cupo del chat leen ese valor vía `usePlanAccess().aiMessages`.

---

## Frontend (Next.js)

### Hook `usePlanAccess`

```tsx
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";

const { hasFeature, requiredPlanFor, plan, aiMessages, isLoading, isStale } = usePlanAccess();

if (hasFeature("OFFLINE")) { ... }
requiredPlanFor("FINANCE"); // "Estancia"
```

- Guarda el último plan conocido en el navegador: **funciona sin conexión** con el último plan verificado.
- `isStale` es `true` cuando no se pudo verificar ahora y se usa el guardado.
- `isLoading` es `true` solo la primera vez, cuando todavía no hay nada guardado.

### Hook `usePlanLimits`

```tsx
import { usePlanLimits } from "@/features/billing/hooks/usePlanLimits";

const { check } = usePlanLimits();
const limit = await check("animals");          // consulta el uso actual (con red)
if (!limit.allowed) return setError(limit.message);
```

Sin conexión devuelve `allowed: true` para no frenar el trabajo en el campo. Ya se usa al crear animales, corrales y en la carga masiva local.

### Componente `PlanGate`

Envuelve una pantalla o sección; si el plan no la incluye muestra el aviso con el botón "Ver planes".

```tsx
import { PlanGate } from "@/components/billing/PlanGate";

<PlanGate feature="FINANCE" title="Finanzas">
  <SalesPage />
</PlanGate>

<PlanGate feature="TASKS" title="Asignar tareas" compact>
  <AssignTaskButton />
</PlanGate>
```

Si preferís tu propio diseño, usá `UpgradeNotice` (`@/components/billing/UpgradeNotice`) o el prop `fallback`.

---

## Recetas por módulo

### Modo offline (PowerSync)

1. **Frontend:** no iniciar ni conectar PowerSync si `!hasFeature("OFFLINE")`; en su lugar trabajar online como hasta ahora y, si se quiere, mostrar `<UpgradeNotice compact title="Modo offline" ... />`.
2. **Backend:** en el endpoint que recibe las subidas de PowerSync, validar con `hasFeature(user.id, 'OFFLINE')`.
3. **Si una granja baja de plan:** sincronizar primero lo pendiente y recién después desconectar. **Nunca borrar** datos locales sin sincronizar.

### Chatbot

1. Backend: `assertAiQuota(user.id, usadosEsteMes)` antes de llamar al LLM.
2. Frontend: mostrar `aiMessages` de `usePlanAccess()` (usado / límite) y deshabilitar el envío al llegar al límite.
3. `/billing/me` ya expone el conteo real de mensajes USER del mes (`usage.aiMessages`).

### Finanzas, reproducción y tareas

Guard `@RequirePlanFeature(...)` en el controller y `PlanGate` en la página. Nada más.

---

## Reglas que respeta `billing`

- Si una granja deja de pagar o cancela, vuelve a **Esencial sin perder datos**: solo se bloquea lo que el plan nuevo no incluye.
- Las validaciones del frontend son para la experiencia; la que manda es la del **backend**.
