import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getToken, setUnauthorizedHandler } from '../api/client';
import {
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  storeAuthToken,
  verifyOtp as apiVerifyOtp,
  type RegisterPayload,
} from './api/auth';
import type { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<{ user: AuthUser; otpHint: string | null }>;
  verifyOtp: (code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const USER_CACHE_KEY = 'relais_user';

function readCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readCachedUser);
  const [loading, setLoading] = useState<boolean>(() => getToken() !== null && user === null);

  const applyUser = useCallback((u: AuthUser) => {
    setUser(u);
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u));
  }, []);

  const clearUser = useCallback(() => {
    setUser(null);
    localStorage.removeItem(USER_CACHE_KEY);
  }, []);

  // Purge la session locale dès qu'une réponse 401 arrive (token révoqué
  // ou expiré) : RequireAuth renverra vers /login au prochain rendu.
  useEffect(() => {
    setUnauthorizedHandler(clearUser);
    return () => setUnauthorizedHandler(null);
  }, [clearUser]);

  // Au montage : si un token existe, on recharge le profil depuis l'API.
  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    fetchMe()
      .then((u) => {
        if (!cancelled) applyUser(u);
      })
      .catch(() => {
        if (!cancelled) clearUser();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyUser, clearUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiLogin(email, password);
      storeAuthToken(res.token);
      applyUser(res.user);
      return res.user;
    },
    [applyUser],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await apiRegister(payload);
      storeAuthToken(res.token);
      applyUser(res.user);
      return { user: res.user, otpHint: res.otp_hint ?? null };
    },
    [applyUser],
  );

  const verifyOtp = useCallback(
    async (code: string) => {
      const res = await apiVerifyOtp(code);
      applyUser(res.user);
    },
    [applyUser],
  );

  const logout = useCallback(async () => {
    await apiLogout();
    clearUser();
  }, [clearUser]);

  const refreshUser = useCallback(async () => {
    const u = await fetchMe();
    applyUser(u);
  }, [applyUser]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, register, verifyOtp, logout, refreshUser }),
    [user, loading, login, register, verifyOtp, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans un AuthProvider');
  return ctx;
}
