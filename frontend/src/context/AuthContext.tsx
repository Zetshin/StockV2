import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser } from '../types/auth';

const USER_STORAGE_KEY = 'siamit_auth_user';
const TOKEN_STORAGE_KEY = 'accessToken';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  setSession: (user: AuthUser, accessToken?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && typeof parsed.username === 'string' && parsed.role) {
      return parsed;
    }
  } catch {
    // Ignore invalid JSON
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      setSession: (nextUser, accessToken) => {
        setUser(nextUser);
        try {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
          if (accessToken) {
            localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
          }
        } catch {
          // Ignore storage errors
        }
      },
      logout: () => {
        setUser(null);
        try {
          localStorage.removeItem(USER_STORAGE_KEY);
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      },
    }),
    [user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
