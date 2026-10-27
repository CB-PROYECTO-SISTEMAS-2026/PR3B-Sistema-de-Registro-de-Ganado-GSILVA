# Revisión de integración y SQA — 27/10/2026

Revisión de `docs/SQA.xlsx`, historial actualizado mediante `git fetch origin --prune` y simulaciones con `git merge-tree --write-tree`. No se realizó ningún merge en el repositorio de trabajo ni se modificó el código existente.

## Estado de las ramas

| Rama remota | Commit revisado | Situación |
| --- | --- | --- |
| `s1/victoria-guerra` | `4a4e366` | Incluye el commit `F/B-Bugs`, con cambios correspondientes a sus cinco bugs de SQA. |
| `nayara-hurtado` | `7aa5b78` | Contiene íntegramente la rama actual de Victoria. Incluye correcciones de actividades y nuevas funciones. |
| `s1/eduardo-pantoja` | `8382a3c` | Contiene íntegramente las ramas actuales de Nayara y Victoria, y los commits publicados de `s2/bonny-crespo` hasta `f35017a`. |

La inclusión se verificó con `git merge-base --is-ancestor`, no solamente comparando nombres de commits. Las tres ramas de la captura ya están integradas en el historial de Eduardo. Tomar ese commit como base evita repetir esas integraciones; esto no certifica el funcionamiento del resultado.

La rama local es `s2/bonny-crespo`, en `f35017a`, con 29 archivos versionados modificados y 7 archivos nuevos. Esas correcciones locales todavía no forman parte de los commits publicados revisados.

## Conflictos reproducidos con el trabajo local

Se creó una copia independiente en `/tmp/ganado-merge-review`, se copiaron los cambios versionados y archivos nuevos y se generó un commit temporal únicamente en esa copia. La simulación de esa instantánea con `8382a3c` produce estos nueve archivos en conflicto:

| Archivo | Motivo y criterio para resolver |
| --- | --- |
| `backend/src/modules/users/dto/create-user.dto.ts` | Ambas versiones validan nombres. Integrar la validación de letras de Victoria con el recorte de espacios y mensajes de validación locales. |
| `backend/src/modules/users/dto/update-user.dto.ts` | Mismo solapamiento al editar usuarios; mantener coherencia con el DTO de creación. |
| `backend/src/modules/users/users.controller.ts` | Local usa `RolesGuard` y `@Roles('OWNER')`; remoto usa `OwnerGuard`. Conservar una política equivalente que restrinja todos estos endpoints al dueño. |
| `backend/src/modules/users/users.service.ts` | Ambas versiones impiden asignar `OWNER`. Conservar también la protección local del rol/estado del dueño y revisar las funciones locales de baja lógica, reactivación y errores de correo duplicado. |
| `frontend/src/app/(app)/users/page.tsx` | Dos implementaciones amplias del formulario. La de Victoria incorpora edición, segundo nombre y estados de creación/guardado/eliminación. Integrar los mensajes, indicador y bloqueo de envío locales sin perder esa edición. |
| `frontend/src/app/(app)/corrales/page.tsx` | El mínimo del campo capacidad difiere: local `Math.max(1, animalesActuales ?? 1)`, remoto `animalesActuales ?? 1`. Mantener mínimo 1 incluso si el corral está vacío. |
| `frontend/src/app/(app)/layout.tsx` | Dos controles de acceso y diferencias menores de imports. Unificar con la política de rutas y el destino inicial de cada rol. |
| `frontend/src/components/layout/Sidebar.tsx` | Menús derivados de políticas distintas. Deben coincidir con el layout y las restricciones del backend. |
| `backend/tsconfig.build.tsbuildinfo` | Caché de compilación versionada. Regenerarla al compilar; no resolver su contenido como código fuente. |

Como comparación, integrar directamente Victoria sobre esta instantánea local genera 13 archivos en conflicto; integrar Nayara genera 9. Esos conteos son simulaciones independientes y no deben sumarse. La rama actual de Eduardo ya incorpora resoluciones históricas y es la base más directa para integrar el trabajo pendiente.

## Riesgos que Git no resuelve por sí solo

1. **Capacidad duplicada en backend.** El árbol simulado conserva dos bloques consecutivos en `CorralService.update` que verifican `dto.capacity`. El bloque local cuenta animales activos; el remoto llama a `countAnimalsInCorral(ownerId, id)`. Consolidar una sola comprobación con un criterio de ocupación coherente. Git combina este archivo sin marcar conflicto.
2. **Políticas de acceso diferentes.** Local permite Animales y Corrales a Técnico/Veterinario y les dirige a `/animals`; remoto les ofrece `/dashboard` con el espacio de trabajo y restringe Animales/Corrales en frontend. No elegir una versión completa del layout o menú sin revisar este comportamiento. El SQA pide impedir acciones administrativas al Socio y proteger la gestión de usuarios, no retirar automáticamente la gestión de ganado a Técnico/Veterinario.
3. **Funciones locales adicionales.** La baja lógica y reactivación de usuarios, la pertenencia de animales a la granja, el claim `farm` y los filtros de PowerSync deben conservarse y probarse juntos. Una fusión textual limpia no demuestra que las consultas y permisos offline sean coherentes.
4. **Fechas futuras: el bug de SQA sigue presente en el código remoto revisado.** `backend/src/modules/activity/activity-dates.ts`, función `validateRecordDate`, acepta hasta el 31 de diciembre del año actual. El 27/10/2026 acepta, por ejemplo, el 01/12/2026. El servicio de registros usa esa función en vacunaciones, pesajes y reproducción, mientras la fila 17 del Excel exige rechazar fechas futuras. Esto se identificó por inspección del código, sin ejecutar solicitudes contra una base de datos.

## Correspondencia con SQA

El Excel contiene 16 bugs: 8 de Bonny, 5 de Victoria y 3 de Nayara. La columna de fecha de devolución está vacía en todas esas filas; el documento por sí solo no acredita que estén solucionados.

El commit `4a4e366` de Victoria incluye cambios para mensajes de usuarios, estado de envío, nombres sin números, capacidad mínima del corral y bloqueo de asignación de `OWNER`. La existencia de estos cambios está verificada en Git; su aceptación funcional requiere pruebas tras integrar.

## Integración propuesta

1. Guardar los cambios locales en un commit o respaldo antes de cualquier merge real.
2. Preparar una rama de integración a partir de `8382a3c` y aplicar allí las correcciones locales pendientes, sin volver a incorporar las otras ramas por separado.
3. Resolver los ocho archivos de código y regenerar la caché de compilación. La lista reproducida arriba corresponde al sentido local más Eduardo; invertir el sentido puede cambiar los marcadores, pero no elimina los solapamientos identificados.
4. Consolidar capacidad y políticas de acceso, y corregir o aclarar la discrepancia de fechas respecto a SQA.
5. Compilar y validar los 16 casos de SQA, incluyendo acceso directo por URL/API, perfiles, edición de usuarios, ocupación de corrales y sincronización entre dueño y funcionarios.

Esta revisión cubre historial, contenido y conflictos de integración. No se ejecutaron compilaciones, migraciones ni pruebas funcionales, y no se hicieron commits ni pushes en el repositorio original.
