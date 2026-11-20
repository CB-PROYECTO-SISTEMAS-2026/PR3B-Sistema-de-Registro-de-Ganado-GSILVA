const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
};

const {
  MAX_CORRAL_CAPACITY,
  MAX_CORRAL_SIZE,
  corralCapacityForDisplay,
  parseCorralCapacity,
  parseCorralSize,
  resolveCorralForUpload,
  safeCorralCapacity,
} = require('../src/features/corrals/capacity.ts');
const { hasPendingCorralUpload } = require('../src/features/corrals/sync.ts');
const {
  isValidCalendarDate,
  NAME_REGEX,
  CORRAL_NAME_REGEX,
  SAFE_TEXT_REGEX,
  sanitizeSafeText,
} = require('../src/lib/validation/formats.ts');

test('corral upload status reflects the PowerSync queue for that corral only', async () => {
  const database = {
    async *getCrudTransactions() {
      yield { crud: [{ table: 'Corral', id: 'pending-corral', op: 'PUT' }] };
      yield { crud: [{ table: 'Corral', id: 'synced-corral', op: 'PUT' }] };
    },
  };
  assert.equal(await hasPendingCorralUpload(database, 'pending-corral'), true);
  assert.equal(await hasPendingCorralUpload(database, 'other-corral'), false);
});

test('corral capacity accepts only positive values up to the configured limit', () => {
  for (const capacity of ['0', '1.5', '2147483648', '111111111111']) {
    assert.equal(parseCorralCapacity(capacity), null);
  }
  assert.equal(parseCorralCapacity('20'), 20);
  assert.equal(parseCorralCapacity(String(MAX_CORRAL_CAPACITY)), MAX_CORRAL_CAPACITY);
  assert.equal(parseCorralCapacity('1001'), null);
  assert.equal(parseCorralSize('100'), MAX_CORRAL_SIZE);
  assert.equal(parseCorralSize('100.01'), null);
  assert.equal(parseCorralSize('12.50'), 12.5);
  assert.equal(parseCorralSize('12.501'), null);
  assert.equal(safeCorralCapacity(20n), 20);
  assert.equal(safeCorralCapacity(111111111111n), null);
  assert.equal(safeCorralCapacity(Number.MAX_SAFE_INTEGER + 1), null);
});

test('invalid local capacities are safe to display and corrected queued corral data can retry', async () => {
  for (const invalid of [111111111111, 111111111111n, 2147483648]) {
    assert.equal(safeCorralCapacity(invalid), null);
    const displayCapacity = corralCapacityForDisplay(invalid);
    assert.equal(displayCapacity, 0);
    assert.doesNotThrow(() => Math.max(0, displayCapacity - 2));
  }

  const corrals = new Map([
    ['invalid-local-corral', { id: 'invalid-local-corral', capacity: 111111111111n }],
    ['corrected-corral', { id: 'corrected-corral', name: ' Corral válido ', size: 4, capacity: 20 }],
    ['valid-corral', { id: 'valid-corral', name: 'Corral 2', size: 2, capacity: 20 }],
  ]);
  const database = {
    getOptional: async (_query, [id]) => corrals.get(id) ?? null,
  };
  const uploadRecord = await resolveCorralForUpload(database, 'corrected-corral', {
    id: 'corrected-corral',
    name: 'Corral inválido',
    capacity: 111111111111,
  });
  assert.equal(uploadRecord.name, 'Corral válido');
  assert.equal(uploadRecord.capacity, 20);

  const validUploadRecord = await resolveCorralForUpload(database, 'valid-corral', {
    id: 'valid-corral',
    name: 'stale',
    capacity: 111111111111,
  });
  assert.equal(validUploadRecord.name, 'Corral 2');
  assert.equal(validUploadRecord.capacity, 20);
});

test('signup names use the staff Unicode-letter rule and calendar dates are strict', () => {
  for (const name of ['María José', 'Peña-Soto', "O'Neil", 'Ana O’Neil']) {
    assert.equal(NAME_REGEX.test(name), true);
  }
  for (const name of ['Ana123', '123', '   ']) {
    assert.equal(NAME_REGEX.test(name.trim()), false);
  }
  assert.equal(isValidCalendarDate('2025-02-30'), false);
  assert.equal(isValidCalendarDate('2025-02-28'), true);
  assert.equal(isValidCalendarDate('2024-02-29'), true);
});

test('corral and novelty text fields reject special characters', () => {
  assert.equal(CORRAL_NAME_REGEX.test('Corral Norte 1'), true);
  assert.equal(CORRAL_NAME_REGEX.test('Corral-Norte'), true);
  assert.equal(CORRAL_NAME_REGEX.test('Corral @ Norte'), false);
  assert.equal(SAFE_TEXT_REGEX.test('Intrusión en la entrada - puerta 3'), true);
  assert.equal(SAFE_TEXT_REGEX.test('Novedad #1'), false);
  assert.equal(SAFE_TEXT_REGEX.test('Revisión <urgente>'), false);
  assert.equal(sanitizeSafeText('Ingreso #1 @ tarde'), 'Ingreso 1  tarde');
});
