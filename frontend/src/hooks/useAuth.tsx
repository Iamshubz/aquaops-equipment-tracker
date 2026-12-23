import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';
import type { User } from '../types/equipment';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../utils/storage';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAdmin: boolean;
  isLoading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearSessionExpired: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(getStoredToken()),
  );
  const [sessionExpired, setSessionExpired] = useState(false);

  const handleUnauthorized = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setSessionExpired(true);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    return () => setUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  useEffect(() => {
    let active = true;
    const initialToken = getStoredToken();
    if (!initialToken) {
      setIsLoading(false);
      return;
    }

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        setToken(initialToken);
      })
      .catch(() => {
        if (!active) return;
        clearStoredToken();
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const auth = await loginRequest(email, password);
    setStoredToken(auth.token, auth.expiresAt);
    setToken(auth.token);
    setUser(auth.user);
    setSessionExpired(false);
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const auth = await registerRequest(name, email, password);
      setStoredToken(auth.token, auth.expiresAt);
      setToken(auth.token);
      setUser(auth.user);
      setSessionExpired(false);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Clear local session even if server already revoked it or is offline.
    } finally {
      clearStoredToken();
      setToken(null);
      setUser(null);
      setSessionExpired(false);
    }
  }, []);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  const isAdmin = user?.role === 'ADMIN';

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAdmin,
      isLoading,
      sessionExpired,
      login,
      register,
      logout,
      clearSessionExpired,
    }),
    [
      user,
      token,
      isAdmin,
      isLoading,
      sessionExpired,
      login,
      register,
      logout,
      clearSessionExpired,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
