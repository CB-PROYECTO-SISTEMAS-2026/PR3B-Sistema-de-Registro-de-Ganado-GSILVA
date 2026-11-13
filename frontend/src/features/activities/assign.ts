import type { ActivityFieldsValue } from "./components/ActivityFields";

/** True when the owner is assigning the task to someone else (not completing it now). */
export function isAssigningToOther(
  userId: string | undefined,
  fields: ActivityFieldsValue,
): boolean {
  const responsibleId = fields.responsibleId?.trim();
  if (fields.registrationMode) return fields.registrationMode === "plan";
  return Boolean(userId && responsibleId && responsibleId !== userId);
}
