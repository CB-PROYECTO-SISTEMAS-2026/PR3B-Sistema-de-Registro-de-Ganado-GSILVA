-- Vaciar datos de la granja SIN romper PowerSync.
--
-- QUE HACE: borra TODAS las filas de datos (animales, corrales, usuarios,
-- actividades, registros clinicos, novedades, finanzas, reportes, chat, etc.)
-- CONSERVA: la estructura (tablas), el historial de migraciones
-- (_prisma_migrations) y los planes de suscripcion (Subscription).
--
-- POR QUE ES SEGURO PARA POWERSYNC:
--   - Solo borra FILAS (DML). No toca tablas, publicacion ni replication slot.
--   - Los borrados se replican como deletes a los dispositivos conectados.
--   - NUNCA corras aqui: DROP TABLE/SCHEMA, prisma migrate reset, ni borres
--     la publicacion `powersync` o el slot. Eso si rompe el sync.
--
-- DONDE: SQL Editor de Neon, con el branch de QA (ej. `testsprite`)
--   seleccionado. Idealmente ANTES de que PowerSync se conecte a ese branch,
--   asi su snapshot inicial ya sale limpio y no se replica una ola de borrados.

-- 1. (Opcional) Verificar que la replicacion del branch esta intacta.
--    Debe devolver una fila con 'powersync'. Si no existe, revisa
--    backend/powersync/neon-replication.sql antes de continuar.
SELECT pubname FROM pg_publication WHERE pubname = 'powersync';

-- 2. Vaciado. Trunca cada tabla de public salvo migraciones y planes.
--    CASCADE resuelve las FK; RESTART IDENTITY reinicia secuencias.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('_prisma_migrations', 'Subscription')
  LOOP
    EXECUTE format('TRUNCATE TABLE %I RESTART IDENTITY CASCADE', r.tablename);
  END LOOP;
END $$;

-- 3. Verificacion rapida (ajusta los nombres si quieres revisar otras tablas).
SELECT
  (SELECT count(*) FROM "Animal")       AS animals,
  (SELECT count(*) FROM "User")         AS users,
  (SELECT count(*) FROM "Activity")     AS activities,
  (SELECT count(*) FROM "Subscription") AS plans;  -- planes deben seguir (4)
