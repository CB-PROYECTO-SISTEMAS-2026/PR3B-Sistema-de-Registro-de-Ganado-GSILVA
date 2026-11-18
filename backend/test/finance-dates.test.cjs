const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require('reflect-metadata');

require.extensions['.ts'] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.CommonJS,
      experimentalDecorators: true,
      emitDecoratorMetadata: true,
      esModuleInterop: true,
    },
  }).outputText, filename);
};

const { BadRequestException, ValidationPipe } = require('@nestjs/common');
const { FinanceType } = require('../src/generated/prisma/enums.ts');
const { CreateTransactionDto } = require('../src/modules/finance/dto/create-transaction.dto.ts');
const { UpdateTransactionDto } = require('../src/modules/finance/dto/update-transaction.dto.ts');
const prismaClientPath = require.resolve('../src/generated/prisma/client.ts');
require.cache[prismaClientPath] = {
  id: prismaClientPath,
  filename: prismaClientPath,
  loaded: true,
  exports: { Prisma: { PrismaClientKnownRequestError: class PrismaClientKnownRequestError extends Error {} } },
};
const prismaServicePath = require.resolve('../src/common/prisma/prisma.service.ts');
require.cache[prismaServicePath] = {
  id: prismaServicePath,
  filename: prismaServicePath,
  loaded: true,
  exports: { PrismaService: class PrismaService {} },
};
const { FinanceService } = require('../src/modules/finance/finance.service.ts');

const createBody = {
  type: FinanceType.INGRESO,
  category: 'venta de ganado',
  amount: 100,
  currency: 'USD',
};

test('create and update reject impossible calendar dates with HTTP 400 validation errors', async () => {
  const validationPipe = new ValidationPipe();

  for (const [metatype, body] of [
    [CreateTransactionDto, { ...createBody, date: '2025-02-30' }],
    [UpdateTransactionDto, { date: '2025-02-30' }],
  ]) {
    await assert.rejects(
      validationPipe.transform(body, { type: 'body', metatype }),
      (error) => error instanceof BadRequestException && error.getStatus() === 400,
    );
  }
});

test('create and update accept valid date-only and ISO datetime formats', async () => {
  const validationPipe = new ValidationPipe();

  for (const date of ['2025-02-28', '2025-02-28T00:00:00.000Z']) {
    const created = await validationPipe.transform(
      { ...createBody, date },
      { type: 'body', metatype: CreateTransactionDto },
    );
    const updated = await validationPipe.transform(
      { date },
      { type: 'body', metatype: UpdateTransactionDto },
    );
    assert.equal(created.date, date);
    assert.equal(updated.date, date);
  }
});

test('service rejects impossible dates before persistence and still saves valid dates', async () => {
  const transactionFindFirst = async () => ({
    id: 'transaction-id',
    ownerId: 'owner-id',
    type: FinanceType.INGRESO,
    category: 'venta de ganado',
  });
  let createCalls = 0;
  let updateCalls = 0;
  let createdData;
  let updatedData;
  const prisma = {
    user: {
      findUnique: async () => ({
        id: 'owner-id',
        userId: null,
        role: 'OWNER',
      }),
    },
    transaction: {
      create: async (args) => {
        createCalls += 1;
        createdData = args.data;
        return {};
      },
      findFirst: transactionFindFirst,
      update: async (args) => {
        updateCalls += 1;
        updatedData = args.data;
        return {};
      },
    },
  };
  const service = new FinanceService(prisma);

  await assert.rejects(
    service.createTransaction('owner-id', {
      ...createBody,
      date: '2025-02-30',
    }),
    BadRequestException,
  );
  assert.equal(createCalls, 0);

  await assert.rejects(
    service.updateTransaction('owner-id', 'transaction-id', {
      date: '2025-02-30',
    }),
    BadRequestException,
  );
  assert.equal(updateCalls, 0);

  const tooOld = new Date();
  tooOld.setFullYear(tooOld.getFullYear() - 11);
  for (const date of [
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    tooOld.toISOString(),
  ]) {
    await assert.rejects(
      service.createTransaction('owner-id', { ...createBody, date }),
      (error) => error instanceof BadRequestException && error.getStatus() === 400,
    );
    await assert.rejects(
      service.updateTransaction('owner-id', 'transaction-id', { date }),
      (error) => error instanceof BadRequestException && error.getStatus() === 400,
    );
  }
  assert.equal(createCalls, 0);
  assert.equal(updateCalls, 0);

  await service.createTransaction('owner-id', {
    ...createBody,
    date: '2025-02-28',
  });
  await service.updateTransaction('owner-id', 'transaction-id', {
    date: '2025-02-28',
  });
  assert.equal(createCalls, 1);
  assert.equal(updateCalls, 1);
  assert.equal(createdData.date.toISOString(), '2025-02-28T00:00:00.000Z');
  assert.equal(updatedData.date.toISOString(), '2025-02-28T00:00:00.000Z');
});
