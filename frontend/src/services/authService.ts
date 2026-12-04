import type { AuthUser, LoginCredentials, UserRole } from '../types/auth';
import { apiRequest } from './apiClient';

export interface BackendPublicUser {
  id: string;
  username: string;
  full_name: string;
  role: 'ADMIN' | 'STAFF';
  created_at: string;
  updated_at: string;
}

interface BackendLoginResponse {
  accessToken: string;
  expiresIn: number;
  user: BackendPublicUser;
}

export interface AuthenticatedSession {
  user: AuthUser;
  accessToken: string;
  message: string;
}

export interface ProfileUpdatePayload {
  name?: string;
  password?: string;
  avatarUrl?: string;
  avatarTouched?: boolean;
}

const AVATAR_STORAGE_PREFIX = 'siamit_avatar_';

export function mapBackendRole(role?: string): UserRole {
  return role?.toUpperCase() === 'ADMIN' ? 'admin' : 'user';
}

export function readUserAvatar(userId?: string | number): string | undefined {
  if (!userId) return undefined;
  try {
    const raw = localStorage.getItem(`${AVATAR_STORAGE_PREFIX}${userId}`);
    return raw || undefined;
  } catch {
    return undefined;
  }
}

export function saveUserAvatar(userId: string | number | undefined, avatarUrl?: string): void {
  if (!userId) return;
  try {
    const key = `${AVATAR_STORAGE_PREFIX}${userId}`;
    if (avatarUrl) {
      localStorage.setItem(key, avatarUrl);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function mapBackendUser(user: BackendPublicUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    name: user.full_name || user.username,
    role: mapBackendRole(user.role),
    avatarUrl: readUserAvatar(user.id),
  };
}

export async function loginUser(credentials: LoginCredentials): Promise<AuthenticatedSession> {
  const data = await apiRequest<BackendLoginResponse>('/auth/login', {
    method: 'POST',
    body: {
      username: credentials.username.trim(),
      password: credentials.password,
    },
    skipAuth: true,
    skipUnauthorizedRedirect: true,
  });

  if (!data?.accessToken || !data?.user) {
    throw new Error('ข้อมูลการเข้าสู่ระบบจากเซิร์ฟเวอร์ไม่ถูกต้อง');
  }

  return {
    accessToken: data.accessToken,
    user: mapBackendUser(data.user),
    message: 'เข้าสู่ระบบสำเร็จ',
  };
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const user = await apiRequest<BackendPublicUser>('/auth/me', {
    skipUnauthorizedRedirect: true,
  });
  return mapBackendUser(user);
}

export async function updateMyProfile(
  userId: string | number | undefined,
  payload: ProfileUpdatePayload,
): Promise<AuthUser | null> {
  if (payload.avatarTouched) {
    saveUserAvatar(userId, payload.avatarUrl);
  }

  const body: Record<string, string> = {};
  if (payload.name !== undefined && payload.name.trim()) {
    body.full_name = payload.name.trim();
  }
  if (payload.password !== undefined && payload.password.length > 0) {
    body.password = payload.password;
  }

  if (Object.keys(body).length === 0) {
    return null;
  }

  const updated = await apiRequest<BackendPublicUser>('/auth/me', {
    method: 'PATCH',
    body,
  });

  return mapBackendUser(updated);
}

export async function logoutUser(): Promise<void> {
  try {
    await apiRequest<void>('/auth/logout', {
      method: 'POST',
      skipUnauthorizedRedirect: true,
    });
  } catch {
    // Best-effort server logout
  }
}
