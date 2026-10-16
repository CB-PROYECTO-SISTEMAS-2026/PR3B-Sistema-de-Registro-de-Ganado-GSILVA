DROP INDEX "Animal_tag_key";

CREATE UNIQUE INDEX "Animal_userId_tag_key" ON "Animal"("userId", "tag");
