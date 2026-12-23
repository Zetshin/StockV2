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
  ApiError,
  getAccessToken,
  registerUnauthorizedHandler,
  setAccessToken,
} from '../services/apiClient';
import {
  DELEGATED_STAFF_STORAGE_KEY,
  DELEGATION_CHANGE_EVENT,
  fetchCurrentUser,
  isUserDelegatedStaff,
  logoutUser,
  updateMyProfile,
} from '../services/authService';
import {
  connectRealtime,
  disconnectRealtime,
  registerRealtimeAuthCheck,
  registerSessionRevokedHandler,
  subscribeRealtime,
} from '../services/realtimeService';
import type { AuthUser } from '../types/auth';

const USER_STORAGE_KEY = 'siamit_auth_user';
const DEFAULT_EXPIRED_NOTICE = 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';

export interface UpdateProfileInput {
  name?: string;
  avatarUrl?: string;
  password?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  setSession: (user: AuthUser, accessToken?: string) => void;
  updateProfile: (updates: UpdateProfileInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function saveStoredUser(user: AuthUser | null): void {
  try {
    if (user) {
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(USER_STORAGE_KEY);
    }
    // Remove any legacy shared user record so tabs stay isolated per account
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getAccessToken()));
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const clearSession = useCallback(() => {
    disconnectRealtime();
    setUser(null);
    saveStoredUser(null);
    setAccessToken(null);
  }, []);

  const expireSession = useCallback(
    (message?: string) => {
      const notice = message?.trim() || DEFAULT_EXPIRED_NOTICE;
      setSessionNotice((prev) => prev ?? notice);
      clearSession();
    },
    [clearSession],
  );

  useEffect(() => {
    registerUnauthorizedHandler((info) => {
      expireSession(info?.message);
    });
    registerSessionRevokedHandler((payload) => {
      expireSession(payload.message);
    });
    registerRealtimeAuthCheck(async (failedToken) => {
      if (getAccessToken() !== failedToken) return false;
      try {
        await fetchCurrentUser();
        return getAccessToken() === failedToken;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          if (getAccessToken() === failedToken) {
            expireSession(err.message);
          }
          return false;
        }
        // Transient network / server error: keep retrying SSE reconnect
        return getAccessToken() === failedToken;
      }
    });
    return () => {
      registerUnauthorizedHandler(null);
      registerSessionRevokedHandler(null);
      registerRealtimeAuthCheck(null);
    };
  }, [expireSession]);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      saveStoredUser(null);
      setAccessToken(null);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    fetchCurrentUser()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        saveStoredUser(me);
        connectRealtime();
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          expireSession(err.message);
        } else {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession, expireSession]);

  // Keep current user's display name synced if edited in another tab
  useEffect(() => {
    if (!user) return;
    return subscribeRealtime((topic) => {
      if (topic !== 'users') return;
      void fetchCurrentUser()
        .then((me) => {
          setUser(me);
          saveStoredUser(me);
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 401) {
            expireSession(err.message);
          }
        });
    });
  }, [user, expireSession]);

  // Re-verify active session when returning to a backgrounded/sleeping tab
  useEffect(() => {
    if (!user) return;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const currentToken = getAccessToken();
      if (!currentToken) return;
      void fetchCurrentUser()
        .then((me) => {
          if (getAccessToken() !== currentToken) return;
          setUser(me);
          saveStoredUser(me);
          connectRealtime();
        })
        .catch((err) => {
          if (
            err instanceof ApiError &&
            err.status === 401 &&
            getAccessToken() === currentToken
          ) {
            expireSession(err.message);
          }
        });
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, expireSession]);

  // Keep delegated stock-check role synced across tabs or local toggles
  useEffect(() => {
    if (!user || user.role === 'admin') return;
    const syncDelegatedRole = () => {
      const nextRole = isUserDelegatedStaff(user.id) ? 'staff' : 'user';
      setUser((prev) => {
        if (!prev || prev.role === 'admin' || prev.role === nextRole) return prev;
        const updated = { ...prev, role: nextRole } as AuthUser;
        saveStoredUser(updated);
        return updated;
      });
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === DELEGATED_STAFF_STORAGE_KEY) {
        syncDelegatedRole();
      }
    };
    window.addEventListener(DELEGATION_CHANGE_EVENT, syncDelegatedRole);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(DELEGATION_CHANGE_EVENT, syncDelegatedRole);
      window.removeEventListener('storage', handleStorage);
    };
  }, [user]);

  const setSession = useCallback((nextUser: AuthUser, accessToken?: string) => {
    setSessionNotice(null);
    if (accessToken) {
      setAccessToken(accessToken);
    }
    setUser(nextUser);
    saveStoredUser(nextUser);
    setIsLoading(false);
    connectRealtime();
  }, []);

  const updateProfile = useCallback(
    async (updates: UpdateProfileInput) => {
      if (!user) return;
      const avatarTouched = 'avatarUrl' in updates;
      const changingPassword = Boolean(updates.password && updates.password.length > 0);
      if (changingPassword) {
        // Disconnect SSE before rotating tokenVersion so the closing old stream never races
        disconnectRealtime();
      }
      try {
        const updatedFromServer = await updateMyProfile({
          name: updates.name,
          password: updates.password,
          avatarUrl: updates.avatarUrl,
          avatarTouched,
        });

        if (updatedFromServer?.accessToken) {
          setAccessToken(updatedFromServer.accessToken);
        }

        const merged: AuthUser = updatedFromServer
          ? updatedFromServer.user
          : {
              ...user,
              name: updates.name?.trim() || user.name,
              avatarUrl: avatarTouched ? updates.avatarUrl : user.avatarUrl,
            };

        setUser(merged);
        saveStoredUser(merged);
      } finally {
        if (changingPassword && getAccessToken()) {
          connectRealtime();
        }
      }
    },
    [user],
  );

  const logout = useCallback(() => {
    const token = getAccessToken();
    setSessionNotice(null);
    clearSession();
    if (token) {
      void logoutUser(token);
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      sessionNotice,
      clearSessionNotice,
      setSession,
      updateProfile,
      logout,
    }),
    [user, isLoading, sessionNotice, clearSessionNotice, setSession, updateProfile, logout],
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
