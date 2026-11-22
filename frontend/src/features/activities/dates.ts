export function activityToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function deadlineMaximum(): string {
  return `${activityToday().slice(0, 4)}-12-31`;
}

export function animalDateMinimum(animals: { birthDate: string | null; registerDate: string }[]): string {
  return animals.map((animal) => (animal.birthDate ?? animal.registerDate).slice(0, 10)).sort().at(-1) ?? "1900-01-01";
}

export function laterCalendarDay(...days: string[]): string {
  return days.filter(Boolean).sort().at(-1) ?? "1900-01-01";
}

export function recordDateError(
  value: string,
  minimum = "1900-01-01",
  tooEarlyMessage = "La fecha no puede ser anterior al nacimiento del animal o al servicio reproductivo asociado.",
): string | null {
  const date = new Date(`${value}T00:00:00Z`);
  if (!value || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "Ingresa una fecha válida.";
  if (value < minimum) return tooEarlyMessage;
  return value > deadlineMaximum() ? "La fecha no puede superar el 31 de diciembre del año actual." : null;
}
