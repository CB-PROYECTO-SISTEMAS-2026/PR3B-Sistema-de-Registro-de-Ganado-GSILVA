// Integration QA with isolated fixtures. ALWAYS rolls back every record.
require('dotenv/config');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaService } = require('../dist/common/prisma/prisma.service.js');
const { UsersService } = require('../dist/modules/users/users.service.js');
const { ReportsService } = require('../dist/modules/reports/reports.service.js');
const { ActivityService } = require('../dist/modules/activity/activity.service.js');
const { LivestockRecordsService } = require('../dist/modules/livestock-records/livestock-records.service.js');
const { DashboardService } = require('../dist/modules/dashboard/dashboard.service.js');
const { JwtStrategy } = require('../dist/modules/auth/strategies/jwt.strategy.js');
const { getUserPermissions } = require('../dist/common/permissions/permissions.js');
const { farmToday } = require('../dist/modules/activity/activity-dates.js');
const prisma = new PrismaService();
const rollback = new Error('QA_ROLLBACK');
const fixture = randomUUID();
async function main() {
  try {
    await prisma.$transaction(async tx => {
      const scoped = new Proxy(tx, { get(target, key) {
        if (key === '$transaction') return operation => typeof operation === 'function' ? operation(tx) : Promise.all(operation);
        return Reflect.get(target, key);
      } });
      const owner = await tx.user.create({ data: { email: `${fixture}@example.invalid`, firstName: 'QA', lastName: 'Owner', password: 'unused', role: 'OWNER' } });
      const users = new UsersService(scoped, { assertLimit: async () => {} });
      const role = await users.createRole(owner.id, { name: 'Guardia QA', permissions: ['novedades:read'] });
      const staff = await users.create(owner.id, { email: `staff-${fixture}@example.invalid`, firstName: 'Test', lastName: 'Worker', password: 'Strong!Pass123', role: 'WORKER', customRoleId: role.id });
      assert.equal(staff.CustomRole.id, role.id);
      assert.equal('password' in staff, false);
      const auth = await new JwtStrategy(scoped).validate({ sub: staff.id, type: 'access' });
      assert.deepEqual(auth.permissions, ['novedades:read']);
      assert.deepEqual(getUserPermissions('WORKER', []), []);
      assert.equal(getUserPermissions('PARTNER', ['finanzas:write']).includes('finanzas:write'), false);
      await users.update(owner.id, staff.id, { firstName: 'Updated', customRoleId: null });
      assert.equal((await users.list(owner.id)).find(u => u.id === staff.id).firstName, 'Updated');
      await assert.rejects(users.update(owner.id, owner.id, { role: 'WORKER' }));
      console.log('PASS US5: create, list, edit, custom role persistence and actual JWT permissions');

      const vet = await users.create(owner.id, { email: `vet-${fixture}@example.invalid`, firstName: 'Test', lastName: 'Vet', password: 'Strong!Pass123', role: 'VETERINARIAN' });
      const reports = new ReportsService(scoped);
      const file = { originalname: 'qa-vaccination.pdf', mimetype: 'application/pdf', size: 13, buffer: Buffer.from('%PDF-1.4\nQA\n') };
      const report = await reports.create(vet.id, { title: 'Vaccination QA' }, file);
      assert.equal((await reports.list(owner.id)).length, 1);
      assert.equal((await reports.list(staff.id)).length, 0);
      assert.equal(Buffer.from((await reports.getFile(vet.id, report.id)).fileData).toString(), file.buffer.toString());
      await assert.rejects(reports.getFile(staff.id, report.id));
      console.log('PASS US10: veterinarian upload, persisted download, administrator access and staff isolation');

      const animal = await tx.animal.create({ data: { tag: fixture, gender: 'FEMALE', userId: owner.id, birthDate: new Date('2020-01-01') } });
      const vaccine = await tx.vaccine.create({ data: { name: 'QA vaccine', userId: owner.id } });
      const records = new LivestockRecordsService(scoped, { notify: async () => {} });
      const activities = new ActivityService(scoped, { notify: async () => {} });
      const fields = { title: 'QA vaccination', description: 'Parent description', priority: 'HIGH', responsibleId: vet.id };
      const vaccination = await records.createVaccination(owner.id, { ...fields, animalIds: [animal.id], vaccineId: vaccine.id, date: farmToday(), observation: 'Specific observation' });
      assert.equal(vaccination.successCount, 1);
      const weighting = await records.createWeighting(owner.id, { ...fields, title: 'QA weighing', responsibleId: staff.id, date: farmToday(), records: [{ animalId: animal.id, weight: 200 }] });
      const listed = await activities.list(owner.id, {});
      assert.equal(listed.length, 2);
      const vaccinationTask = listed.find(a => a.Vaccination);
      assert.equal(vaccinationTask.description, fields.description);
      assert.equal(vaccinationTask.priority, 'HIGH');
      assert.equal(vaccinationTask.responsibleId, vet.id);
      assert.equal(vaccinationTask.Vaccination.id, vaccinationTask.id);
      assert.equal(vaccinationTask.Vaccination.VaccinationDetail[0].vaccineId, vaccine.id);
      assert.equal(listed.find(a => a.Weighting).Weighting.id, weighting.activityId);
      assert.equal((await activities.list(staff.id, {})).length, 1);
      const dashboard = new DashboardService(scoped);
      assert.equal((await dashboard.workspace(staff.id)).tasks.length, 1);
      assert.equal((await dashboard.summary(owner.id)).metrics.totalAnimals, 1);
      console.log('PASS US13/14/15/22: specialized parent fields, assignment, private tasks and dashboard in PostgreSQL');
      const plannedTask = await activities.create(owner.id, { title: 'Pending weighing', priority: 'HIGH', category: 'WEIGHING', responsibleId: staff.id });
      assert.equal(plannedTask.status, 'PENDING');
      assert.equal((await dashboard.workspace(staff.id)).metrics.pending, 1);
      const expiredDate = new Date(`${farmToday()}T00:00:00Z`);
      expiredDate.setUTCDate(expiredDate.getUTCDate() - 1);
      await tx.activity.update({ where: { id: plannedTask.id }, data: { expirationDate: expiredDate } });
      const finished = await records.createWeighting(staff.id, { ...fields, id: plannedTask.id, title: plannedTask.title, expirationDate: expiredDate.toISOString().slice(0, 10), date: farmToday(), records: [{ animalId: animal.id, weight: 205 }] });
      assert.equal(finished.activityId, plannedTask.id);
      assert.equal((await dashboard.workspace(staff.id)).metrics.pending, 0);
      await activities.update(owner.id, plannedTask.id, { status: 'PENDING' });
      assert.equal((await tx.weighting.findUnique({ where: { id: plannedTask.id } })).status, 'PENDING');
      assert.equal((await dashboard.workspace(staff.id)).metrics.pending, 1);
      await assert.rejects(activities.update(vet.id, plannedTask.id, { status: 'COMPLETED' }));
      await activities.update(staff.id, plannedTask.id, { status: 'COMPLETED', completionObservation: 'Finished without problems' });
      const confirmed = await tx.weighting.findUnique({ where: { id: plannedTask.id } });
      assert.equal(confirmed.status, 'COMPLETED');
      assert.ok(confirmed.observation.includes('Finished without problems'));
      assert.equal((await dashboard.workspace(staff.id)).metrics.pending, 0);
      console.log('PASS assigned task lifecycle: pending, overdue completion with same id, reopening, result observation and unauthorized worker denial');
      await reports.remove(vet.id, report.id);
      await users.remove(owner.id, staff.id);
      await assert.rejects(new JwtStrategy(scoped).validate({ sub: staff.id, type: 'access' }));
      console.log('PASS US5/10: deletion preserves user history, blocks authentication and removes report');
      throw rollback;
    }, { maxWait: 30000, timeout: 120000 });
  } catch (error) {
    if (error !== rollback) throw error;
    assert.equal(await prisma.user.count({ where: { email: { contains: fixture } } }), 0);
    console.log('PASS rollback: no QA fixtures retained');
  } finally { await prisma.$disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
