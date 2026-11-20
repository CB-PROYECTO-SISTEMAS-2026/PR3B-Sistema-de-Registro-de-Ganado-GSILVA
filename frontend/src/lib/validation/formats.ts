export const NAME_PATTERN = String.raw`[\p{L}]+(?:[ '\u2019-][\p{L}]+)*`;
export const NAME_REGEX = new RegExp(`^${NAME_PATTERN}$`, "u");

export const CORRAL_NAME_PATTERN =
  String.raw`[\p{L}\p{N} -]+`;
export const CORRAL_NAME_REGEX = new RegExp(
  `^${CORRAL_NAME_PATTERN}$`,
  "u",
);

export const SAFE_TEXT_PATTERN =
  String.raw`[\p{L}\p{N}\s.,;:¿?¡!-]*`;
export const SAFE_TEXT_REGEX = new RegExp(`^${SAFE_TEXT_PATTERN}$`, "u");

export function sanitizeSafeText(value: string): string {
  return value.replace(/[^\p{L}\p{N}\s.,;:¿?¡!-]/gu, "");
}

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1];
  return day >= 1 && day <= daysInMonth;
}
