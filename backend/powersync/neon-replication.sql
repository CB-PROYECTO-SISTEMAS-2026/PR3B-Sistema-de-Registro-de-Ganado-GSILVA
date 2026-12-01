-- PowerSync: replicación lógica en Neon (paso 1, se corre a mano en la consola SQL de Neon).
--
-- Antes de este script:
-- 1. Neon Console → tu proyecto → Settings → Logical Replication → Enable
--    (cambia wal_level a logical; es irreversible y reinicia el compute).
-- 2. Crea el rol `powersync_role` desde la UI de Neon (Roles), no solo con SQL.
--    En Neon, CREATE ROLE por SQL a menudo NO recibe el privilegio REPLICATION.
--    Asígnale una contraseña fuerte y úsala en PS_DATA_SOURCE_URI.
-- 3. Usa la URL DIRECTA de Neon (host sin `-pooler`). El pooler no sirve para replicación.
--
-- Verificar:
--   SHOW wal_level;          -- debe ser `logical`
--   SELECT * FROM pg_publication WHERE pubname = 'powersync';

GRANT SELECT ON ALL TABLES IN SCHEMA public TO powersync_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO powersync_role;

-- Recorta la publication cuando existan tablas que no deban replicarse (billing, chat, etc.).
-- "User" se publica SIN password (lista de columnas PG15+). El login sigue en NestJS.
CREATE PUBLICATION powersync FOR TABLE
  "Corral", "Animal", "Death", "Activity", "Transfer", "TransferDetail",
  "Vaccine", "Vaccination", "VaccinationDetail",
  "Weighting", "WeightingDetail",
  "Breeding", "Calving", "PregnancyCheck", "PregnancyLoss",
  "Novelty",
  "User" (id, "firstName", "secondName", "lastName", email, role, status, "userId", "registerDate", "updateDate");

-- Bases ya publicadas: agregar Novelty si falta (idempotente).
-- Sin Novelty en la publication, el alta offline aparece y luego desaparece del listado.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'powersync')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'powersync' AND schemaname = 'public' AND tablename = 'Novelty'
     )
  THEN
    EXECUTE 'ALTER PUBLICATION powersync ADD TABLE "Novelty"';
  END IF;
END $$;

-- Otras tablas (descomentar si faltan en publications viejas):
-- ALTER PUBLICATION powersync ADD TABLE "Vaccine";
-- ALTER PUBLICATION powersync ADD TABLE "Vaccination";
-- ALTER PUBLICATION powersync ADD TABLE "VaccinationDetail";
-- ALTER PUBLICATION powersync ADD TABLE "Weighting";
-- ALTER PUBLICATION powersync ADD TABLE "WeightingDetail";
-- ALTER PUBLICATION powersync ADD TABLE "Breeding";
-- ALTER PUBLICATION powersync ADD TABLE "Calving";
-- ALTER PUBLICATION powersync ADD TABLE "PregnancyCheck";
-- ALTER PUBLICATION powersync ADD TABLE "PregnancyLoss";
-- ALTER PUBLICATION powersync ADD TABLE "User" (id, "firstName", "secondName", "lastName", email, role, status, "userId", "registerDate", "updateDate");

-- Verificar: SELECT tablename FROM pg_publication_tables WHERE pubname = 'powersync' AND tablename = 'Novelty';
