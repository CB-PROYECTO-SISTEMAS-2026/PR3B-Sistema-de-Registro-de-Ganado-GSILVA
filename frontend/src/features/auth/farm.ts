import type { AuthUser } from "./types";

export function farmIdOf(user: AuthUser) {
  return user.farmId ?? user.id;
}
