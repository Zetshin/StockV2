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
  getAccessToken,
  registerUnauthorizedHandler,
  setAccessToken,
} from '../services/apiClient';
import {
  fetchCurrentUser,
  logoutUser,
  saveUserAvatar,
  updateMyProfile,
} from '../services/authService';
import {
  connectRealtime,
  disconnectRealtime,
  subscribeRealtime,
} from '../services/realtimeService';
import type { AuthUser } from '../types/auth';

const USER_STORAGE_KEY = 'siamit_auth_user';

export interface UpdateProfileInput {
  name?: string;
  avatarUrl?: string;
  password?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setSession: (user: AuthUser, accessToken?: string) => void;
  updateProfile: (updates: UpdateProfileInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function saveStoredUser(user: AuthUser | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getAccessToken()));

  const clearSession = useCallback(() => {
    disconnectRealtime();
    setUser(null);
    saveStoredUser(null);
    setAccessToken(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
    return () => registerUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      saveStoredUser(null);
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
      .catch(() => {
        if (cancelled) return;
        clearSession();
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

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
        .catch(() => {
          clearSession();
        });
    });
  }, [user, clearSession]);

  const setSession = useCallback((nextUser: AuthUser, accessToken?: string) => {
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
      const updatedFromServer = await updateMyProfile(user.id, {
        name: updates.name,
        password: updates.password,
        avatarUrl: updates.avatarUrl,
        avatarTouched,
      });

      const merged: AuthUser = updatedFromServer
        ? {
            ...updatedFromServer,
            avatarUrl: avatarTouched ? updates.avatarUrl : updatedFromServer.avatarUrl,
          }
        : {
            ...user,
            name: updates.name?.trim() || user.name,
            avatarUrl: avatarTouched ? updates.avatarUrl : user.avatarUrl,
          };

      if (avatarTouched) {
        saveUserAvatar(merged.id, updates.avatarUrl);
      }

      setUser(merged);
      saveStoredUser(merged);
    },
    [user],
  );

  const logout = useCallback(() => {
    const hasToken = Boolean(getAccessToken());
    if (hasToken) {
      void logoutUser();
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      setSession,
      updateProfile,
      logout,
    }),
    [user, isLoading, setSession, updateProfile, logout],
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
