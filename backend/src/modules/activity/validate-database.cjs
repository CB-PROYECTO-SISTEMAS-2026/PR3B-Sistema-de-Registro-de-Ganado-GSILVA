// Run from backend after compiling: node src/modules/activity/validate-database.cjs
// All fixtures and records are rolled back, including when an assertion fails.
require('dotenv/config');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaService } = require('../../../dist/common/prisma/prisma.service.js');
const { ActivityService } = require('../../../dist/modules/activity/activity.service.js');
const { LivestockRecordsService } = require('../../../dist/modules/livestock-records/livestock-records.service.js');
const { farmToday } = require('../../../dist/modules/activity/activity-dates.js');

const prisma = new PrismaService();
const rollback = new Error('ROLLBACK_ACTIVITY_VALIDATION');

async function main() {
  try {
    await prisma.$transaction(async (tx) => {
      const fixture = randomUUID();
      const owner = await tx.user.create({ data: {
        firstName: 'Activity validation', lastName: 'Temporary', role: 'OWNER',
        email: `${fixture}@example.invalid`, password: 'unused-test-fixture',
      } });
      const animal = await tx.animal.create({ data: {
        tag: `TEST-${fixture}`, gender: 'FEMALE', birthDate: new Date('2025-01-01'), userId: owner.id,
      } });
      const vaccine = await tx.vaccine.create({ data: { name: 'Temporary test vaccine', userId: owner.id } });
      const scoped = new Proxy(tx, { get(target, key) {
        if (key === '$transaction') return (operation) => typeof operation === 'function' ? operation(tx) : Promise.all(operation);
        return Reflect.get(target, key);
      } });
      const records = new LivestockRecordsService(scoped);
      const activities = new ActivityService(scoped);
      const date = `${farmToday().slice(0, 4)}-12-31`;
      await assert.rejects(records.createVaccination(owner.id, {
        animalIds: [animal.id], vaccineId: vaccine.id, date: '1973-02-15',
      }), /anterior/);
      const result = await records.createVaccination(owner.id, {
        animalIds: [animal.id], vaccineId: vaccine.id, date,
      });
      assert.equal(result.successCount, 1);
      const listed = await activities.list(owner.id, {});
      assert.equal(listed.length, 1);
      assert.equal(listed[0].id, result.entries[0].id);
      assert.equal(listed[0].Vaccination.date.toISOString().slice(0, 10), date);
      assert.equal(listed[0].Vaccination.animalId, animal.id);
      assert.equal(listed[0].Vaccination.VaccinationDetail[0].vaccineId, vaccine.id);
      console.log('PASS: 1973 rejected; December 31 saved; Activity/Vaccination/details linked and returned by list.');
      throw rollback;
    }, { timeout: 60000 });
  } catch (error) {
    if (error !== rollback) throw error;
    console.log('PASS: transaction rolled back; no test data retained.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(String(error.message).replaceAll(process.env.DATABASE_URL || '__no_url__', '[database]'));
  process.exitCode = 1;
});
