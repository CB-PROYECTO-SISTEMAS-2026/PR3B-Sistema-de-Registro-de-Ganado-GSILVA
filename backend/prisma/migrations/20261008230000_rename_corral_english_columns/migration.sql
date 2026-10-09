ALTER TABLE "Corral" RENAME COLUMN "nombre" TO "name";
ALTER TABLE "Corral" RENAME COLUMN "capacidadMaxima" TO "size";
ALTER TABLE "Corral" DROP COLUMN "hectareas";
ALTER TABLE "Corral" RENAME COLUMN "createdAt" TO "registerDate";
ALTER TABLE "Corral" RENAME COLUMN "updatedAt" TO "lastUpdate";
ALTER TABLE "Corral" ADD COLUMN "status" "Status" NOT NULL DEFAULT 'ACTIVE';
