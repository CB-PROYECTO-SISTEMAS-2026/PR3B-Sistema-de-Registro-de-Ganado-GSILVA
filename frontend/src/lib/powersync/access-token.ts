let accessToken: string | null = null;

export function setPowerSyncAccessToken(token: string | null) {
  accessToken = token;
}

export function getPowerSyncAccessToken() {
  return accessToken;
}
