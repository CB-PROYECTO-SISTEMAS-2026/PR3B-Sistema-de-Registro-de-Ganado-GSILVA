// Run from backend after npm run build: node test/sqa-integration.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET ??= 'sqa-integration-test-secret';
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { CreateUserDto } = require('../dist/modules/users/dto/create-user.dto.js');
const { UpdateUserDto } = require('../dist/modules/users/dto/update-user.dto.js');
const { UsersService } = require('../dist/modules/users/users.service.js');
const { UsersController } = require('../dist/modules/users/users.controller.js');
const { OwnerGuard } = require('../dist/common/guards/owner.guard.js');
const { RolesGuard } = require('../dist/common/guards/roles.guard.js');
const { Reflector } = require('@nestjs/core');
const { AnimalController } = require('../dist/modules/herd/animal.controller.js');
const { AnimalService } = require('../dist/modules/herd/animal.service.js');
const { CreateAnimalDto } = require('../dist/modules/herd/dto/create-animal.dto.js');
const { DashboardService } = require('../dist/modules/dashboard/dashboard.service.js');
const { CorralService } = require('../dist/modules/corral/corral.service.js');
const { farmOwnerId } = require('../dist/common/farm/farm-owner.js');

test('Victoria name validation accepts Unicode names and rejects numbers after trimming', async () => {
  const fields = { firstName: '  María  ', lastName: 'Łukasz', email: '  maria@example.com  ', password: 'Strong!Pass123', role: 'WORKER' };
  const dto = plainToInstance(CreateUserDto, fields);
  assert.equal(dto.firstName, 'María');
  assert.equal(dto.email, 'maria@example.com');
  assert.equal((await validate(dto)).length, 0);
  for (const Dto of [CreateUserDto, UpdateUserDto]) {
    const invalid = plainToInstance(Dto, { ...fields, firstName: 'María123', lastName: 'Guerra9' });
    const properties = (await validate(invalid)).map((error) => error.property);
    assert.ok(properties.includes('firstName'));
    assert.ok(properties.includes('lastName'));
  }
});

test('user endpoints retain owner-only guards after merging both security implementations', () => {
  const guards = Reflect.getMetadata('__guards__', UsersController);
  assert.ok(guards.includes(OwnerGuard));
  for (const role of ['WORKER', 'VETERINARIAN', 'PARTNER']) {
    const context = { switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }) };
    assert.throws(() => new OwnerGuard().canActivate(context), /administrador/);
  }
});

test('partner cannot create animals through the API while technical roles retain permission', () => {
  const guard = new RolesGuard(new Reflector());
  const context = (role) => ({
    getClass: () => AnimalController,
    getHandler: () => AnimalController.prototype.create,
    switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
  });
  assert.throws(() => guard.canActivate(context('PARTNER')), /permisos/);
  for (const role of ['OWNER', 'WORKER', 'VETERINARIAN']) assert.equal(guard.canActivate(context(role)), true);
});

test('Victoria role escalation fix and local owner protection both reject updates before writing', async () => {
  let writes = 0;
  const service = new UsersService({ user: {
    findUnique: async () => ({ id: 'owner', role: 'OWNER' }),
    findFirst: async () => ({ id: 'staff' }),
    update: async () => { writes++; },
  } }, {});
  await assert.rejects(service.update('owner', 'staff', { role: 'OWNER' }), /Administrador/);
  await assert.rejects(service.update('owner', 'owner', { role: 'WORKER' }), /administrador principal/);
  await assert.rejects(service.update('owner', 'owner', { status: 'INACTIVE' }), /administrador principal/);
  assert.equal(writes, 0);
});

test('corral capacity cannot drop below occupation and performs one scoped count', async () => {
  let counts = 0, writes = 0;
  const service = new CorralService({
    user: { findUnique: async () => ({ id: 'owner', role: 'OWNER' }) },
    animal: { count: async ({ where }) => {
      counts++;
      assert.equal(where.userId, 'owner');
      assert.equal(where.currentCorralId, 'corral');
      return 6;
    } },
    corral: {
      findFirst: async () => ({ id: 'corral' }),
      update: async () => { writes++; return { capacity: 6 }; },
    },
  });
  await assert.rejects(service.update('owner', 'corral', { capacity: 5 }), /6 animales/);
  assert.equal(counts, 1);
  assert.equal(writes, 0);
  assert.equal((await service.update('owner', 'corral', { capacity: 6 })).capacity, 6);
  assert.equal(counts, 2);
  assert.equal(writes, 1);
});

test('farm ownership stays with the owner for every staff role', () => {
  assert.equal(farmOwnerId({ id: 'owner', role: 'OWNER' }), 'owner');
  for (const role of ['WORKER', 'VETERINARIAN', 'PARTNER']) {
    assert.equal(farmOwnerId({ id: 'staff', userId: 'owner', role }), 'owner');
  }
});

test('staff animal creation uses the farm owner instead of the logged-in employee', async () => {
  let createdFor;
  const controller = new AnimalController({ create: async (ownerId) => { createdFor = ownerId; } });
  await controller.create({ id: 'worker', farmId: 'owner', role: 'WORKER' }, { tag: 'A1', gender: 'FEMALE' });
  assert.equal(createdFor, 'owner');
});

test('animal registration keeps the future birth date validation', async () => {
  const dto = plainToInstance(CreateAnimalDto, { tag: 'A1', gender: 'FEMALE', birthDate: '2999-01-01' });
  const errors = await validate(dto);
  assert.ok(errors.some((error) => error.property === 'birthDate'));
});

test('animal registration refuses a full corral before writing', async () => {
  let writes = 0;
  const service = new AnimalService({
    corral: { findFirst: async () => ({ name: 'Corral lleno', capacity: 6 }) },
    animal: { count: async () => 6, create: async () => { writes++; } },
  });
  await assert.rejects(service.create('owner', { tag: 'A1', gender: 'FEMALE', currentCorralId: 'corral' }), /lleno/);
  assert.equal(writes, 0);
});

test('administrative dashboard counts active animals from the owner farm', async () => {
  let filter;
  const service = new DashboardService({
    user: { findUnique: async () => ({ id: 'owner', role: 'OWNER' }) },
    animal: { count: async ({ where }) => { filter = where; return 4; } },
    corral: { findMany: async () => [] },
    activity: { count: async () => 0, findMany: async () => [] },
    pregnancyCheck: { findMany: async () => [] },
  });
  const result = await service.summary('owner');
  assert.deepEqual(filter, { userId: 'owner', status: 'ACTIVE' });
  assert.equal(result.metrics.totalAnimals, 4);
});
