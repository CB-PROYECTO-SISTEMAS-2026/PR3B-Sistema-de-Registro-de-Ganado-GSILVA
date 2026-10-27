export { cn } from "cn"

export function formatCalendarDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, { timeZone: "UTC" });
}

export function formatDate(value: string): string {
  return formatCalendarDate(value);
}
