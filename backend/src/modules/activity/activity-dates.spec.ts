import { jest } from '@jest/globals';
import { farmToday, validateDeadline, validateRecordDate } from './activity-dates';
import { ActivityService } from './activity.service';
import { LivestockRecordsService } from '../livestock-records/livestock-records.service';

describe('Activity date validation', () => {
  beforeEach(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }); jest.setSystemTime(new Date('2026-10-17T02:30:00Z')); });
  afterEach(() => jest.useRealTimers());

  it('uses the farm day before midnight in Bolivia', () => {
    expect(farmToday()).toBe('2026-10-16');
  });
  it.each(['2026-10-16', '2020-02-29', '2026-10-17', '2026-12-31'])('accepts a historical or future record: %s', (date) => {
    expect(() => validateRecordDate(date)).not.toThrow();
  });
  it.each(['1899-12-31', '2030-01-01', '2026-02-30', 'invalid'])('rejects out of range or invalid record: %s', (date) => {
    expect(() => validateRecordDate(date)).toThrow();
  });
  it.each(['2026-10-16', '2026-12-31', undefined])('accepts a planning deadline: %s', (date) => {
    expect(() => validateDeadline(date)).not.toThrow();
  });
  it.each(['2026-10-15', '2027-01-01', '2026-02-30'])('rejects an out of range deadline: %s', (date) => {
    expect(() => validateDeadline(date)).toThrow();
  });
  it('rejects an event before birth or its associated service', () => {
    expect(() => validateRecordDate('1973-02-15', '2025-04-01')).toThrow('anterior');
    expect(() => validateRecordDate('2026-10-16', '2026-10-17')).toThrow('anterior');
    expect(() => validateRecordDate('2026-11-01', '2026-10-17')).not.toThrow();
  });
  it('rejects a vaccination before the selected animal birth before writing', async () => {
    const prisma = {
      user: { findUnique: jest.fn<() => Promise<unknown>>().mockResolvedValue({ id: 'owner', role: 'OWNER' }) },
      animal: { findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([{ id: 'animal', birthDate: new Date('2025-04-01'), registerDate: new Date('2026-01-01') }]) },
      vaccine: { findFirst: jest.fn<() => Promise<unknown>>().mockResolvedValue({ id: 'vaccine' }) },
      $transaction: jest.fn(),
    };
    const service = new LivestockRecordsService(prisma as never);
    await expect(service.createVaccination('owner', { title: 'Vacunación', priority: 'MEDIUM', animalIds: ['animal'], vaccineId: 'vaccine', date: '1973-02-15' })).rejects.toThrow('anterior');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rejects an invalid deadline before querying or writing data', async () => {
    const service = new ActivityService({} as never);
    await expect(service.create('user', { expirationDate: '2099-01-01' } as never)).rejects.toThrow('fecha límite');
  });
  it('reports out of range and impossible dates in CSV without inserting records', async () => {
    const prisma = {
      user: { findUnique: jest.fn<() => Promise<unknown>>().mockResolvedValue({ id: 'owner', role: 'OWNER' }) },
      animal: { findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };
    const service = new LivestockRecordsService(prisma as never);
    const report = await service.importWeightings('owner', {
      originalname: 'pesajes.csv',
      buffer: Buffer.from('Identificacion,Peso,Fecha\nA1,200,2099-10-17\nA2,210,31/02/2026\n'),
    } as Express.Multer.File, { title: "Pesajes", priority: "MEDIUM" });
    expect(report.successCount).toBe(0);
    expect(report.errorCount).toBe(2);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it.each(['createCalving', 'updateCalving', 'createPregnancyCheck', 'updatePregnancyCheck', 'createPregnancyLoss', 'updatePregnancyLoss', 'createVaccination', 'updateVaccination', 'createArtificialInsemination', 'updateArtificialInsemination', 'createWeighting', 'updateWeighting'] as const)('%s rejects out of range dates before database access', async (method) => {
    const service = new LivestockRecordsService({} as never);
    const invoke = service[method].bind(service) as (...args: unknown[]) => Promise<unknown>;
    const dto = { date: '2099-10-17' };
    await expect(invoke(...(method.startsWith('update') ? ['user', 'record', dto] : ['user', dto]))).rejects.toThrow('31 de diciembre');
  });
});
