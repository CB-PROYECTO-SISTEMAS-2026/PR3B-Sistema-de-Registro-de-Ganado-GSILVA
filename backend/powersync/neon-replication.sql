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
-- No publiques "User": contiene password. El login sigue yendo a NestJS, no a SQLite.
CREATE PUBLICATION powersync FOR TABLE "Corral", "Animal", "Death", "Activity", "Transfer", "TransferDetail";

-- Si la publication ya existe, agregá la tabla nueva así:
-- ALTER PUBLICATION powersync ADD TABLE "Death";
-- ALTER PUBLICATION powersync ADD TABLE "Activity";
-- ALTER PUBLICATION powersync ADD TABLE "Transfer", "TransferDetail";
