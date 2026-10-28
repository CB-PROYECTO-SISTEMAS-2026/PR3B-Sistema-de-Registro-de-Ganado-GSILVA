// Run from backend after building: node test/farm-settings.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET ??= 'farm-settings-test-secret';
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const {
  FarmSettingsService,
} = require('../dist/modules/farm-settings/farm-settings.service');
const {
  FarmSettingsController,
} = require('../dist/modules/farm-settings/farm-settings.controller');
const {
  UpdateFarmSettingsDto,
} = require('../dist/modules/farm-settings/dto/update-farm-settings.dto');
const {
  CatalogVaccineDto,
} = require('../dist/modules/farm-settings/dto/catalog-vaccine.dto');
const { OwnerGuard } = require('../dist/common/guards/owner.guard');

test('settings read defaults without creating records', async () => {
  const service = new FarmSettingsService({
    farmSettings: {
      findUnique: async ({ where }) => {
        assert.deepEqual(where, { ownerId: 'farm' });
        return null;
      },
    },
  });
  assert.deepEqual(await service.get('farm'), {
    farmName: '',
    defaultLocale: 'es-419',
    version: 0,
  });
});

test('settings DTO accepts both supported locales and rejects unsupported locales and versions', async () => {
  for (const defaultLocale of ['en', 'es-419']) {
    const dto = plainToInstance(UpdateFarmSettingsDto, {
      farmName: '  Mi granja  ',
      defaultLocale,
      version: 0,
    });
    assert.equal(dto.farmName, 'Mi granja');
    assert.equal((await validate(dto)).length, 0);
  }
  for (const invalid of [
    { defaultLocale: 'es' },
    { version: -1 },
    { version: 1.5 },
    { farmName: null },
  ]) {
    const dto = plainToInstance(UpdateFarmSettingsDto, {
      farmName: 'Farm',
      defaultLocale: 'en',
      version: 0,
      ...invalid,
    });
    assert.ok((await validate(dto)).length > 0);
  }
});

test('settings updates use the previous version and never overwrite stale edits', async () => {
  let matches = 1;
  const tx = {
    farmSettings: {
      updateMany: async ({ where, data }) => {
        assert.deepEqual(where, { ownerId: 'farm', version: 2 });
        assert.deepEqual(data.version, { increment: 1 });
        return { count: matches };
      },
      findUniqueOrThrow: async () => ({ version: 3, defaultLocale: 'en' }),
    },
  };
  const service = new FarmSettingsService({
    $transaction: async (fn) => fn(tx),
  });
  assert.equal(
    (
      await service.update('farm', {
        farmName: 'Farm',
        defaultLocale: 'en',
        version: 2,
      })
    ).version,
    3,
  );
  matches = 0;
  await assert.rejects(
    service.update('farm', {
      farmName: 'Farm',
      defaultLocale: 'en',
      version: 2,
    }),
    /FARM_SETTINGS_CHANGED/,
  );
});

test('simultaneous initial settings creation returns a conflict', async () => {
  const service = new FarmSettingsService({
    $transaction: async () => {
      throw { code: 'P2002' };
    },
  });
  await assert.rejects(
    service.update('farm', { farmName: '', defaultLocale: 'en', version: 0 }),
    /FARM_SETTINGS_CHANGED/,
  );
});

test('catalog validation requires a real name and boolean mandatory flag', async () => {
  const valid = plainToInstance(CatalogVaccineDto, {
    name: '  Vacuna A  ',
    obligatory: true,
    status: 'ACTIVE',
  });
  assert.equal(valid.name, 'Vacuna A');
  assert.equal((await validate(valid)).length, 0);
  for (const change of [
    { name: '   ' },
    { obligatory: 'true' },
    { status: 'DELETED' },
    { obligatory: null },
  ]) {
    assert.ok(
      (
        await validate(
          plainToInstance(CatalogVaccineDto, {
            name: 'Vacuna',
            obligatory: false,
            ...change,
          }),
        )
      ).length,
    );
  }
});

test('catalog writes are scoped to the owner and archiving preserves vaccine history', async () => {
  const service = new FarmSettingsService({
    vaccine: {
      updateMany: async ({ where, data }) => {
        assert.deepEqual(where, { id: 'vaccine', userId: 'farm' });
        assert.equal(data.status, 'INACTIVE');
        assert.equal(data.obligatory, true);
        return { count: 1 };
      },
      findFirstOrThrow: async () => ({
        id: 'vaccine',
        status: 'INACTIVE',
        obligatory: true,
      }),
    },
  });
  const saved = await service.saveVaccine(
    'farm',
    { name: 'Vacuna', obligatory: true, status: 'INACTIVE' },
    'vaccine',
  );
  assert.equal(saved.status, 'INACTIVE');
});

test('catalog cannot modify another farm and reports duplicate vaccine names', async () => {
  const service = new FarmSettingsService({
    vaccine: {
      updateMany: async () => ({ count: 0 }),
      create: async () => {
        throw { code: 'P2002' };
      },
    },
  });
  const dto = { name: 'Vacuna', obligatory: false };
  await assert.rejects(
    service.saveVaccine('farm', dto, 'other-farm-vaccine'),
    /VACCINE_NOT_FOUND/,
  );
  await assert.rejects(service.saveVaccine('farm', dto), /VACCINE_NAME_EXISTS/);
});

test('all settings and catalog mutations are guarded for owners', () => {
  for (const method of [
    'update',
    'vaccines',
    'createVaccine',
    'updateVaccine',
  ]) {
    assert.ok(
      Reflect.getMetadata(
        '__guards__',
        FarmSettingsController.prototype[method],
      ).includes(OwnerGuard),
    );
  }
  for (const role of ['PARTNER', 'WORKER', 'VETERINARIAN']) {
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    };
    assert.throws(() => new OwnerGuard().canActivate(context), /administrador/);
  }
});

test('controller derives farm identity from the session instead of request data', async () => {
  const controller = new FarmSettingsController({
    update: async (farmId, dto) => ({ farmId, locale: dto.defaultLocale }),
  });
  const result = await controller.update(
    { id: 'worker', farmId: 'farm' },
    { defaultLocale: 'en', ownerId: 'attacker' },
  );
  assert.equal(result.farmId, 'farm');
});

test('HTTP validates input and blocks staff changes and forged farm identities', async () => {
  const { Test } = require('@nestjs/testing');
  const { ValidationPipe, UnauthorizedException } = require('@nestjs/common');
  const request = require('supertest');
  const { JwtAuthGuard } = require('../dist/common/guards/jwt-auth.guard');
  let writes = 0;
  const module = await Test.createTestingModule({
    controllers: [FarmSettingsController],
    providers: [{ provide: FarmSettingsService, useValue: {
      get: async () => ({ farmName: 'Test farm', defaultLocale: 'es-419', version: 0 }),
      update: async (farmId, dto) => { writes++; assert.equal(farmId, 'farm'); return { ...dto, version: 1 }; },
    } }],
  }).overrideGuard(JwtAuthGuard).useValue({ canActivate(context) {
    const req = context.switchToHttp().getRequest();
    const role = req.headers['x-test-role'];
    if (!role) throw new UnauthorizedException();
    req.user = { id: 'owner', farmId: 'farm', role };
    return true;
  } }).compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  try {
    const body = { farmName: 'Test farm', defaultLocale: 'en', version: 0 };
    await request(app.getHttpServer()).get('/farm-settings').expect(401);
    await request(app.getHttpServer()).get('/farm-settings').set('x-test-role', 'WORKER').expect(200);
    for (const role of ['PARTNER', 'WORKER', 'VETERINARIAN']) {
      await request(app.getHttpServer()).patch('/farm-settings').set('x-test-role', role).send(body).expect(403);
    }
    await request(app.getHttpServer()).patch('/farm-settings').set('x-test-role', 'OWNER').send({ ...body, defaultLocale: 'fr' }).expect(400);
    await request(app.getHttpServer()).patch('/farm-settings').set('x-test-role', 'OWNER').send({ ...body, ownerId: 'another-farm' }).expect(400);
    await request(app.getHttpServer()).patch('/farm-settings').set('x-test-role', 'OWNER').send(body).expect(200);
    assert.equal(writes, 1);
  } finally { await app.close(); }
});
