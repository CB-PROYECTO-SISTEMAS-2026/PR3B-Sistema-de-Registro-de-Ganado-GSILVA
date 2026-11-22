import { BadRequestException } from '@nestjs/common';

// Calendar dates use the farm timezone, independently of the server timezone.
export function farmToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function calendarDay(value: string): string {
  const day = value.slice(0, 10);
  const parsed = new Date(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
    throw new BadRequestException('La fecha no es válida');
  }
  return day;
}

export function validateRecordDate(value: string, minimum?: Date | string | null): void {
  const day = calendarDay(value);
  const maximum = `${farmToday().slice(0, 4)}-12-31`;
  if (day < '1900-01-01' || day > maximum) {
    throw new BadRequestException('La fecha debe ser desde 1900 y hasta el 31 de diciembre del año actual');
  }
  if (minimum) {
    const minDay = calendarDay(minimum instanceof Date ? minimum.toISOString() : minimum);
    if (day < minDay) {
      throw new BadRequestException(
        minDay === farmToday()
          ? 'La fecha de servicio no puede ser anterior a hoy'
          : 'La fecha no puede ser anterior al nacimiento del animal o al servicio reproductivo asociado',
      );
    }
  }
}

export function validateDeadline(value?: string): void {
  if (!value) return;
  const today = farmToday();
  const maximum = `${today.slice(0, 4)}-12-31`;
  const day = calendarDay(value);
  if (day < today || day > maximum) {
    throw new BadRequestException('La fecha límite debe estar entre hoy y el 31 de diciembre del año actual');
  }
}
