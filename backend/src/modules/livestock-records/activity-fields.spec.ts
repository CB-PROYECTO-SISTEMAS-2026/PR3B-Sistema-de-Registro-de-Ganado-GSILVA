import { jest } from '@jest/globals';
import { LivestockRecordsService } from './livestock-records.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateVaccinationDto } from './dto/create-vaccination.dto';

const fields = { title: '  Control del lote  ', description: 'Plan del responsable', priority: 'HIGH' as const, responsibleId: 'staff' };
function setup(role = 'OWNER', responsible: object | null = { id: 'staff' }) {
  const tx = {
    activity: { create: jest.fn().mockResolvedValue({ id: 'parent' }) },
    weighting: { create: jest.fn().mockResolvedValue({ id: 'parent', details: [{}] }) },
    vaccination: { create: jest.fn().mockResolvedValue({ id: 'parent' }) },
  };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ id: role === 'OWNER' ? 'owner' : 'worker', role, userId: 'owner' }), findFirst: jest.fn().mockResolvedValue(responsible) },
    animal: { findMany: jest.fn().mockResolvedValue([{ id: 'animal', birthDate: new Date('2020-01-01') }]) },
    vaccine: { findFirst: jest.fn().mockResolvedValue({ id: 'vaccine', name: 'Vacuna' }) },
    $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  return { prisma, tx, service: new LivestockRecordsService(prisma as never) };
}
describe('Activity parent fields in specialized records', () => {
  it.each(['vaccination', 'weighting'])('persists parent metadata independently from %s observations and shares its id', async (kind) => {
    const { service, tx } = setup();
    if (kind === 'vaccination') await service.createVaccination('owner', { ...fields, date: '2026-01-01', observation: 'Dosis aplicada', animalIds: ['animal'], vaccineId: 'vaccine' });
    else await service.createWeighting('owner', { ...fields, date: '2026-01-01', observation: 'Balanza verificada', records: [{ animalId: 'animal', weight: 200 }] });
    expect(tx.activity.create).toHaveBeenCalledWith({ data: expect.objectContaining({ title: 'Control del lote', description: fields.description, priority: 'HIGH', responsibleId: 'staff', userId: 'owner' }) });
    expect((kind === 'vaccination' ? tx.vaccination : tx.weighting).create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ id: 'parent', observation: kind === 'vaccination' ? 'Dosis aplicada' : 'Balanza verificada' }) }));
  });
  it('rejects a foreign or inactive responsible before creating records', async () => {
    const { service, prisma } = setup('OWNER', null);
    await expect(service.createWeighting('owner', { ...fields, date: '2026-01-01', records: [{ animalId: 'animal', weight: 200 }] })).rejects.toThrow('Responsable');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('keeps worker-created records with the worker as creator and responsible', async () => {
    const { service, tx } = setup('WORKER', { id: 'worker' });
    await service.createWeighting('worker', { ...fields, date: '2026-01-01', records: [{ animalId: 'animal', weight: 200 }] });
    expect(tx.activity.create).toHaveBeenCalledWith({ data: expect.objectContaining({ responsibleId: 'worker', userId: 'worker' }) });
  });
  it('validates inherited title and priority instead of stripping them from the DTO', async () => {
    const errors = await validate(plainToInstance(CreateVaccinationDto, { title: '   ', priority: 'URGENT', animalIds: [], date: 'invalid' }));
    expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining(['title', 'priority']));
  });
});
