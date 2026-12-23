const TOKEN_STORAGE_KEY = 'aquaops.auth.token';
const EXPIRES_STORAGE_KEY = 'aquaops.auth.expiresAt';

export function getStoredToken(): string | null {
  try {
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    const expiresAt = window.localStorage.getItem(EXPIRES_STORAGE_KEY);
    if (!token) return null;
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) {
      clearStoredToken();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function setStoredToken(token: string, expiresAt: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    window.localStorage.setItem(EXPIRES_STORAGE_KEY, expiresAt);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(EXPIRES_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}
