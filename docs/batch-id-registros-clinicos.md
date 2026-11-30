# `batchId` en registros clínicos multi-animal

> Sigue vigente. Inventario del producto: [estado-actual.md](estado-actual.md).

## Para qué sirve

`batchId` agrupa varios registros clínicos hermanos que se crearon en **una misma carga** (mismo momento de registro), cuando el modelo de datos guarda **un animal por fila** y no una tabla de detalle como el pesaje.

Así, en **Corregir registro** se puede editar el lote completo: mismo toro/vacuna/fecha/tipo, y agregar o quitar animales, sin fusionar historiales reproductivos o clínicos en un solo registro.

## Por qué no es como el pesaje

| Registro | Modelo | ¿Necesita `batchId`? |
|---|---|---|
| **Pesaje** (`Weighting`) | 1 actividad → N animales en `WeightingDetail` | No |
| **Vacunación** (`Vaccination`) | 1 actividad / animal (+ detalle de vacuna) | Sí |
| **Servicio / inseminación** (`Breeding`) | 1 actividad / vaca (toro compartido); parto, tacto y pérdida apuntan a ese `Breeding` | Sí |

No se usa una `BreedingDetail` de hembras: cada vaca necesita su propio `Breeding` para el seguimiento reproductivo (`PregnancyCheck`, `Calving`, `PregnancyLoss`).

## Dónde aplica

### `Vaccination.batchId`

- **Al crear** una vacunación con varios animales: todos los `Vaccination` de esa carga comparten el mismo `batchId`.
- **Al corregir**: se listan los animales del lote; agregar crea otra vacunación hermana; quitar elimina esa actividad/vacunación del lote.
- **Registros viejos** sin `batchId`: se tratan como lote de un solo animal hasta que al corregir se agregue otro (se asigna un `batchId` nuevo al grupo).

### `Breeding.batchId`

- **Al crear** un servicio (IA o monta natural) con un toro y varias vacas: cada vaca obtiene su `Breeding` + `Activity`, todos con el mismo `batchId`.
- **Al corregir**: se editan toro, tipo, fecha y la lista de vacas del lote. Agregar vaca crea un servicio hermano; quitar vaca elimina ese servicio **solo si no tiene** parto, tacto o pérdida asociados.
- **Registros viejos** sin `batchId`: mismo comportamiento que vacunación (singleton hasta agrupar al corregir).

## Qué no agrupa

- Pesajes (usan `WeightingDetail`).
- Partos, detecciones de preñez o pérdidas (van ligados a un `Breeding` concreto).
- Actividades de distinta carga aunque compartan fecha, toro o vacuna: sin el mismo `batchId` no se consideran el mismo lote.

## Offline / PowerSync

La columna se sincroniza con el resto de `Vaccination` / `Breeding`. Al guardar offline una carga multi-animal, el cliente genera un `batchId` compartido para todas las filas de esa operación.
