let accessToken: string | null = null;
const listeners = new Set<(token: string | null) => void>();

export function setPowerSyncAccessToken(token: string | null) {
  accessToken = token;
  for (const listener of listeners) listener(token);
}

export function getPowerSyncAccessToken() {
  return accessToken;
}

export function onPowerSyncAccessTokenChange(listener: (token: string | null) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
