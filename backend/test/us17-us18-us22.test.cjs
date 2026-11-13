// Scoped checks for these stories, independent of the legacy Jest configuration.
// Run from backend: node --test test/us17-us18-us22.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.CommonJS, experimentalDecorators: true, esModuleInterop: true },
  }).outputText, filename);
};
const { reportPeriod, weightEvolution } = require('../src/modules/reports/analytics.helpers.ts');
const { AnalyticsService } = require('../src/modules/reports/analytics.service.ts');
const { achievementProgress, AchievementsService } = require('../src/modules/achievements/achievements.service.ts');
const { DashboardService } = require('../src/modules/dashboard/dashboard.service.ts');
const { ReportsService } = require('../src/modules/reports/reports.service.ts');
const { OwnerGuard } = require('../src/common/guards/owner.guard.ts');
const { canAccessWorkspace } = require('../../frontend/src/features/workspace/access.ts');
const ExcelJS = require('exceljs');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { ListNoveltyQueryDto } = require('../src/modules/novelty/dto/list-novelty-query.dto.ts');
const { getUserPermissions } = require('../src/common/permissions/permissions.ts');
const { CreateRoleDto } = require('../src/modules/users/dto/create-role.dto.ts');
const { JwtStrategy } = require('../src/modules/auth/strategies/jwt.strategy.ts');
const { ListActivityQueryDto } = require('../src/modules/activity/dto/list-activity-query.dto.ts');
const { CreateActivityDto } = require('../src/modules/activity/dto/create-activity.dto.ts');
const { isAssigningToOther } = require('../../frontend/src/features/activities/assign.ts');
test('US14 planning remains pending for self and workers; explicit realized records are distinct', () => {
  assert.equal(isAssigningToOther('owner', { responsibleId: 'owner', registrationMode: 'plan' }), true);
  assert.equal(isAssigningToOther('worker', { responsibleId: '', registrationMode: 'plan' }), true);
  assert.equal(isAssigningToOther('owner', { responsibleId: 'worker', registrationMode: 'record' }), false);
});

test('US13 invalid activity filters and blank titles fail validation before reaching Prisma', async () => {
  for (const input of [{ priority: 'URGENT' }, { category: 'GENERAL' }, { from: 'invalid' }, { from: '2026-02-30' }, { mine: 'maybe' }]) {
    assert.ok((await validate(plainToInstance(ListActivityQueryDto, input))).length);
  }
  assert.equal((await validate(plainToInstance(ListActivityQueryDto, { priority: 'HIGH', mine: 'true', category: 'VACCINATION' }))).length, 0);
  const errors = await validate(plainToInstance(CreateActivityDto, { title: '   ', priority: 'HIGH', category: 'VACCINATION' }));
  assert.ok(errors.some(error => error.property === 'title'));
});

test('US5 explicit empty permissions deny access and custom roles cannot expand Socio writes', () => {
  assert.deepEqual(getUserPermissions('WORKER', []), []);
  assert.deepEqual(getUserPermissions('WORKER', ['novedades:read']), ['novedades:read']);
  assert.equal(getUserPermissions('OWNER', []).includes('finanzas:write'), true);
  assert.equal(getUserPermissions('PARTNER', ['finanzas:write']).includes('finanzas:write'), false);
  assert.equal(canAccessWorkspace('WORKER', '/finanzas', ['finanzas:read']), true);
  assert.equal(canAccessWorkspace('WORKER', '/novedades', []), false);
});

test('US5 custom roles validate names, permission identifiers and duplicate permissions', async () => {
  for (const input of [{ name: '  ', permissions: [] }, { name: 'Role', permissions: ['users:admin'] }, { name: 'Role', permissions: ['novedades:read', 'novedades:read'] }]) {
    assert.ok((await validate(plainToInstance(CreateRoleDto, input))).length);
  }
  assert.equal((await validate(plainToInstance(CreateRoleDto, { name: '  Guardia  ', permissions: [] }))).length, 0);
});

test('US5 JWT loads current database permissions and rejects inactive users', async () => {
  const user = { id: 'worker', role: 'WORKER', status: 'ACTIVE', userId: 'farm', CustomRole: { permissions: [{ permission: 'novedades:read' }] } };
  const strategy = new JwtStrategy({ user: { findUnique: async () => user } });
  assert.deepEqual((await strategy.validate({ sub: user.id, type: 'access' })).permissions, ['novedades:read']);
  user.CustomRole.permissions = [];
  assert.deepEqual((await strategy.validate({ sub: user.id, type: 'access' })).permissions, []);
  user.status = 'INACTIVE';
  await assert.rejects(strategy.validate({ sub: user.id, type: 'access' }));
});

test('Socio novelty pagination converts query strings to numbers and rejects invalid pages', async () => {
  const query = plainToInstance(ListNoveltyQueryDto, { page: '2', limit: '100' });
  assert.equal(query.page, 2);
  assert.equal(query.limit, 100);
  assert.equal((await validate(query)).length, 0);
  for (const page of ['bad', '0', '-1', '1.5']) assert.ok((await validate(plainToInstance(ListNoveltyQueryDto, { page }))).length > 0);
});

const owner = { findUnique: async () => ({ id: 'farm-a', role: 'OWNER', status: 'ACTIVE' }) };
test('US15 dashboard uses positive completed diagnoses instead of completed task counts', async () => {
  let filter;
  const service = new DashboardService({
    user: owner,
    animal: { count: async () => 4 }, corral: { findMany: async () => [] },
    activity: { count: async () => 10, findMany: async () => [] },
    pregnancyCheck: { findMany: async ({ where }) => {
      filter = where;
      return [{ diagnosis: 'PREGNANT' }, { diagnosis: 'NOT_PREGNANT' }];
    } },
  });
  assert.equal((await service.summary('farm-a')).metrics.pregnancyRate, 50);
  assert.equal(filter.userId, 'farm-a');
  assert.equal(filter.Activity.status, 'COMPLETED');
  assert.ok(filter.date.lte instanceof Date);
  service.prisma.pregnancyCheck.findMany = async () => [];
  assert.equal((await service.summary('farm-a')).metrics.pregnancyRate, 0);
});
const query = (type) => ({ type, from: '2025-01-01', to: '2025-01-31' });
const sample = (id, date, weight) => ({ animalId: id, weight, date: new Date(date), Animal: { tag: id, name: null }, Weighting: { date: new Date(date) } });

test('reports reject impossible, reversed, and future periods', () => {
  for (const [from, to] of [['2025-02-30', '2025-03-01'], ['2025-02-02', '2025-02-01'], ['2099-01-01', '2099-02-01']]) assert.throws(() => reportPeriod(from, to));
  const period = reportPeriod('2024-02-29', '2024-02-29');
  assert.equal(period.dates.lt.toISOString(), '2024-03-01T00:00:00.000Z');
  assert.equal(period.timestamps.gte.toISOString(), '2024-02-29T04:00:00.000Z');
});

test('weight evolution compares dates per animal, allows loss, and does not invent a gain for one day', () => {
  const rows = weightEvolution([sample('a', '2025-01-11', 190), sample('a', '2025-01-01', 200), sample('b', '2025-01-01', 300), sample('c', '2025-01-01', 100), sample('c', '2025-01-01', 110)]);
  assert.equal(rows.find((row) => row.tag === 'a').gain, -10);
  assert.equal(rows.find((row) => row.tag === 'a').dailyGain, -1);
  assert.equal(rows.find((row) => row.tag === 'b').gain, null);
  assert.equal(rows.find((row) => row.tag === 'c').gain, null);
});

test('ranking uses latest weight per animal and scopes samples to the owner and active animals', async () => {
  let filter;
  const service = new AnalyticsService({ user: owner, weightingDetail: { findMany: async (args) => { filter = args.where; return [sample('a', '2025-01-01', 500), sample('a', '2025-01-20', 100), sample('b', '2025-01-10', 300)]; } } });
  const report = await service.generate('farm-a', query('ranking'));
  assert.equal(filter.Animal.userId, 'farm-a');
  assert.equal(filter.Animal.status, 'ACTIVE');
  assert.equal(filter.Weighting.userId, 'farm-a');
  assert.equal(filter.Weighting.Activity.status, 'COMPLETED');
  assert.deepEqual(report.rows.map((row) => [row.position, row.tag, row.lastWeight]), [[1, 'b', 300], [2, 'a', 100]]);
});

test('vaccination totals count applications and distinct animals independently', async () => {
  let filter;
  const records = [1, 2].map((n) => ({ date: new Date('2025-01-02'), animalId: 'animal-a', Animal: { tag: 'A' }, VaccinationDetail: [{ doseAmount: n, Vaccine: { name: 'Vacuna A', lot: null } }] }));
  const report = await new AnalyticsService({ user: owner, vaccination: { findMany: async ({ where }) => { filter = where; return records; } } }).generate('farm-a', query('vaccines'));
  assert.equal(filter.userId, 'farm-a');
  assert.equal(report.metrics[0].value, 2);
  assert.equal(report.metrics[1].value, 1);
  assert.equal(report.rows[0].lot, null);
});

test('reproduction counts positive diagnoses, births and losses without counting a completed check as a positive', async () => {
  const mother = { Mother: { tag: 'M' } };
  const service = new AnalyticsService({ user: owner,
    breeding: { findMany: async () => [] },
    pregnancyCheck: { findMany: async () => ['PREGNANT', 'NOT_PREGNANT'].map((diagnosis) => ({ date: new Date('2025-01-01'), diagnosis, method: 'RECTAL', Breeding: mother })) },
    calving: { findMany: async () => [{ date: new Date('2025-01-03'), Animals: [{ id: 'calf-a' }, { id: 'calf-b' }], Breeding: mother }] },
    pregnancyLoss: { findMany: async () => [] },
  });
  const report = await service.generate('farm-a', query('reproduction'));
  assert.equal(report.metrics.find((metric) => metric.label === 'Terneros registrados').value, 2);
  assert.equal(report.metrics.at(-1).value, 50);
  assert.equal(report.rows.length, 3);
});

test('financial report uses farm transactions and calculates separate balances per currency', async () => {
  let filter;
  const transactions = [
    { amount: 100, currency: 'bob', type: 'INGRESO', date: new Date('2025-01-02'), category: 'Venta', description: null },
    { amount: 30, currency: 'BOB', type: 'GASTO', date: new Date('2025-01-03'), category: 'Alimento', description: null },
    { amount: 20, currency: 'usd', type: 'GASTO', date: new Date('2025-01-03'), category: 'Alimento', description: null },
  ];
  const report = await new AnalyticsService({ user: owner, transaction: { findMany: async ({ where }) => { filter = where; return transactions; } } }).generate('farm-a', query('finance'));
  assert.equal(filter.ownerId, 'farm-a');
  assert.equal(report.rows.length, 3);
  assert.equal(report.metrics.find((item) => item.label === 'Balance' && item.unit === 'BOB').value, 70);
  assert.equal(report.metrics.find((item) => item.label === 'Balance' && item.unit === 'USD').value, -20);
  assert.equal(report.metrics.length, 7);
});

test('Excel export contains real detail, summary, and limitations including empty results', async () => {
  const service = new AnalyticsService({ user: owner, death: { findMany: async () => [] } });
  const file = await service.export('farm-a', query('mortality'));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file.buffer);
  assert.equal(workbook.getWorksheet('Resumen').getCell('A1').value, 'Mortalidad');
  assert.equal(workbook.getWorksheet('Detalle').getCell('A1').value, 'Fecha');
  assert.ok(file.fileName.endsWith('.xlsx'));
});

test('non-admin roles cannot execute analytics, achievements, or the administrative dashboard', async () => {
  for (const role of ['WORKER', 'VETERINARIAN']) {
    const prisma = { user: { findUnique: async () => ({ role, status: 'ACTIVE' }) } };
    await assert.rejects(new AnalyticsService(prisma).generate('staff', query('mortality')), /administrador/);
    await assert.rejects(new AchievementsService(prisma).progress('staff'), /administrador/);
    await assert.rejects(new DashboardService(prisma).summary('staff'), /administrador/);
    assert.throws(() => new OwnerGuard().canActivate({ switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }) }), /administrador/);
  }
});

test('achievement counters show zero, partial, exact and over-goal progress without exceeding 100 percent', () => {
  const zero = achievementProgress({ animals: 0, vaccinations: 0, activityDays: 0, completedActivities: 0, reproductiveEvents: 0 });
  assert.ok(zero.every((item) => item.percent === 0 && !item.complete));
  const actual = achievementProgress({ animals: 10, vaccinations: 14, activityDays: 7, completedActivities: 90, reproductiveEvents: 8 });
  assert.equal(actual[0].complete, true);
  assert.equal(actual[2].percent, 70);
  assert.equal(actual[3].complete, true);
  assert.equal(actual[4].percent, 100);
});

test('workspace queries only assigned tasks and own reports within the farm', async () => {
  let tasksFilter, reportsFilter;
  const service = new DashboardService({
    user: { findUnique: async () => ({ id: 'worker-a', role: 'WORKER', userId: 'farm-a' }) },
    activity: { findMany: async ({ where }) => { tasksFilter = where; return [{ status: 'PENDING' }, { status: 'COMPLETED' }, { status: 'CANCELLED' }]; } },
    report: { count: async ({ where }) => { reportsFilter = where; return 2; } },
  });
  const workspace = await service.workspace('worker-a');
  assert.equal(tasksFilter.responsibleId, 'worker-a');
  assert.deepEqual(reportsFilter, { ownerId: 'farm-a', uploadedById: 'worker-a' });
  assert.deepEqual(workspace.metrics, { pending: 1, completed: 1 });
});

test('staff report listing and download are restricted to the uploader', async () => {
  const filters = [];
  const service = new ReportsService({ user: { findUnique: async () => ({ id: 'worker-a', role: 'WORKER', userId: 'farm-a' }) }, report: {
    findMany: async ({ where }) => { filters.push(where); return []; },
    findFirst: async ({ where }) => { filters.push(where); return null; },
  } });
  await service.list('worker-a');
  await assert.rejects(service.getFile('worker-a', 'other-report'), /no encontrado/);
  for (const filter of filters) assert.deepEqual([filter.ownerId, filter.uploadedById], ['farm-a', 'worker-a']);
});

test('staff routes allow the workspace, activities, documents and own profile but block admin URLs', () => {
  for (const role of ['WORKER', 'VETERINARIAN']) {
    for (const route of ['/dashboard', '/activities', '/reports', '/novedades', '/settings']) assert.equal(canAccessWorkspace(role, route), true);
    for (const route of ['/users', '/achievements', '/subscription', '/animals', '/reports-other']) assert.equal(canAccessWorkspace(role, route), false);
  }
  assert.equal(canAccessWorkspace('OWNER', '/achievements'), true);
});

const { PartnerReadOnlyInterceptor } = require('../src/common/interceptors/partner-read-only.interceptor.ts');
test('Socio may read admin routes but every write method is rejected before any handler executes', () => {
  let calls = 0;
  const next = { handle: () => { calls++; return 'ok'; } };
  const ctx = (method, role = 'PARTNER') => ({ switchToHttp: () => ({ getRequest: () => ({ method, user: { role } }) }) });
  const interceptor = new PartnerReadOnlyInterceptor();
  for (const method of ['GET', 'HEAD', 'OPTIONS']) assert.equal(interceptor.intercept(ctx(method), next), 'ok');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.throws(() => interceptor.intercept(ctx(method), next), /solo lectura/);
  assert.equal(calls, 3);
  assert.equal(interceptor.intercept(ctx('POST', 'OWNER'), next), 'ok');
  assert.equal(interceptor.intercept(ctx('POST', 'WORKER'), next), 'ok');
  assert.equal(new OwnerGuard().canActivate(ctx('GET')), true);
  assert.throws(() => new OwnerGuard().canActivate(ctx('PATCH')), /administrador/);
});
test('Socio analytics and achievements read the linked owner, never the partner id or another farm', async () => {
  const filters = [];
  const findMany = async ({ where }) => { filters.push(where); return []; };
  const count = async ({ where }) => { filters.push(where); return 0; };
  const prisma = { user: { findUnique: async () => ({ id: 'partner-a', userId: 'farm-a', role: 'PARTNER', status: 'ACTIVE' }) }, death: { findMany }, animal: { count }, vaccination: { count }, activity: { count, findMany }, breeding: { count }, calving: { count }, pregnancyCheck: { count }, pregnancyLoss: { count } };
  const report = await new AnalyticsService(prisma).generate('partner-a', query('mortality'));
  assert.equal(report.type, 'mortality');
  assert.equal(filters[0].Animal.userId, 'farm-a');
  await new AchievementsService(prisma).progress('partner-a');
  assert.ok(filters.slice(1).every((where) => where.userId === 'farm-a'));
});
test('Socio can see the full farm document library but remains read-only', async () => {
  let filter;
  const service = new ReportsService({ user: { findUnique: async () => ({ id: 'partner-a', userId: 'farm-a', role: 'PARTNER' }) }, report: { findMany: async ({ where }) => { filter = where; return []; } } });
  await service.list('partner-a');
  assert.deepEqual(filter, { ownerId: 'farm-a' });
  for (const path of ['/dashboard','/animals','/corrales','/activities','/reports','/achievements','/users','/settings','/subscription','/finanzas','/chat']) assert.equal(canAccessWorkspace('PARTNER', path), true);
  for (const path of ['/animals/new','/animals/a/edit','/animals/edit']) assert.equal(canAccessWorkspace('PARTNER', path), false);
});
