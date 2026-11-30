# Asignación y finalización de actividades

> Sigue vigente para planificar, completar y reabrir tareas. Contexto del resto del sistema: [estado-actual.md](estado-actual.md).

Corrección del 13 de noviembre de 2026; alcance: actividades, asignación y vistas de tareas.

## Causa

El registro especializado se guardaba como `COMPLETED` al asignarlo al mismo usuario conectado. El aviso consultaba únicamente `PENDING` y el listado mostraba la finalización solo con un icono. Por ello una actividad asignada podía figurar como completada y parecer ausente en “Mis tareas”. El administrador sí puede ser responsable y realizar tareas.

## Flujo

- Al crear se elige explícitamente **Planificar tarea pendiente** (predeterminado) o **Registrar actividad ya realizada**. La planificación también queda pendiente al asignarse a uno mismo. El trabajador queda como responsable de sus propias tareas. Esta elección es de interfaz y no agrega columnas a la BDD.
- “Mis tareas” conserva el contador de pendientes y ofrece Pendientes, Completadas y Todas. Una actividad completada sigue siendo visible en su pestaña, con enlace al registro. El espacio del trabajador también muestra el historial completado.
- Cada fila muestra su estado como texto. **Completar actividad** abre el registro específico cuando todavía no existe; guardar el resultado reutiliza el mismo ID de `Activity`. Las observaciones del registro permiten documentar el resultado, sin inventar un enum de éxito/fallo ausente del esquema.
- Si una actividad con datos ya registrados se reabre, su responsable o administrador puede confirmar la finalización y agregar observaciones. Estas se anexan a `observation` sin borrar las anteriores; en inseminación, que no tiene ese campo, se conservan en `Activity.description`.
- **Reabrir tarea** requiere confirmación y conserva los registros clínicos existentes. La transición actualiza el estado del padre y de los registros relacionados que tienen `status`, dentro de la misma transacción. No vuelve a crear la vacunación ni el pesaje al confirmar de nuevo.
- Completar una tarea vencida conserva su fecha límite original; no exige falsificar una nueva fecha de planificación. Las fechas de realización mantienen sus validaciones.
- Los avisos se actualizan al guardar o cambiar estado. Otro trabajador no puede completar tareas ajenas; Socio sigue sin permiso para escribir.

## Datos existentes y pruebas

No se reclasificaron automáticamente las actividades existentes: un registro clínico guardado podría representar un hecho real. Si una actividad se registró como completada antes de realizarla, su responsable o administrador debe usar **Reabrir tarea**.

Prueba transaccional: `node test/nayara-qa.live.cjs` desde backend. Verifica planificación, tarea pendiente del responsable, finalización vencida con el mismo ID, reapertura, observación de resultado, sincronización de estado del pesaje y rechazo a otro trabajador. Revierte todos los datos temporales. También pasaron 22 pruebas del alcance, 36 de actividades, compilación de ambos proyectos y ESLint de los archivos de interfaz del flujo.
