import { BadRequestException } from '@nestjs/common';
import { calendarDay, farmToday } from '../activity/activity-dates';

export function reportPeriod(from?: string, to?: string) {
  const today = farmToday();
  const defaultFrom = new Date(`${today}T12:00:00Z`);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 89);
  from ??= defaultFrom.toISOString().slice(0, 10);
  to ??= today;
  if (calendarDay(from) !== from || calendarDay(to) !== to || from > to || to > today || from < '1900-01-01') {
    throw new BadRequestException('Selecciona un período válido, desde 1900 y hasta hoy, con inicio anterior o igual al fin');
  }
  const after = new Date(`${to}T00:00:00Z`);
  after.setUTCDate(after.getUTCDate() + 1);
  const nextDay = after.toISOString().slice(0, 10);
  return {
    from, to,
    dates: { gte: new Date(`${from}T00:00:00Z`), lt: after },
    timestamps: { gte: new Date(`${from}T00:00:00-04:00`), lt: new Date(`${nextDay}T00:00:00-04:00`) },
  };
}

export interface WeightSample {
  animalId: string;
  weight: number;
  date: Date | null;
  Animal: { tag: string; name: string | null };
  Weighting: { date: Date };
}

export function weightEvolution(samples: WeightSample[]) {
  const animals = new Map<string, WeightSample[]>();
  for (const sample of samples) {
    const list = animals.get(sample.animalId) ?? [];
    list.push(sample);
    animals.set(sample.animalId, list);
  }
  return [...animals.entries()].map(([animalId, entries]) => {
    entries.sort((a, b) => (a.date ?? a.Weighting.date).getTime() - (b.date ?? b.Weighting.date).getTime());
    const first = entries[0];
    const last = entries[entries.length - 1];
    const firstDate = (first.date ?? first.Weighting.date).toISOString().slice(0, 10);
    const lastDate = (last.date ?? last.Weighting.date).toISOString().slice(0, 10);
    const days = (new Date(lastDate).getTime() - new Date(firstDate).getTime()) / 86_400_000;
    const gain = days > 0 ? Math.round((last.weight - first.weight) * 100) / 100 : null;
    return { animalId, tag: first.Animal.tag, name: first.Animal.name ?? '', firstDate, lastDate, firstWeight: first.weight, lastWeight: last.weight, measurements: entries.length, gain, dailyGain: gain === null ? null : Math.round(gain / days * 1000) / 1000 };
  });
}
