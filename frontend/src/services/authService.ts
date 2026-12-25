import type { AuthUser, LoginCredentials, UserRole } from '../types/auth';
import { apiRequest } from './apiClient';

export interface BackendPublicUser {
  id: string;
  username: string;
  full_name: string;
  role: 'ADMIN' | 'STAFF';
  can_manage_stock?: boolean;
  is_active?: boolean;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

interface BackendLoginResponse {
  accessToken: string;
  expiresIn: number;
  user: BackendPublicUser;
}

interface BackendProfileUpdateResponse extends BackendPublicUser {
  accessToken?: string;
  expiresIn?: number;
}

export interface ProfileUpdateResult {
  user: AuthUser;
  accessToken?: string;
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

export function mapBackendRole(role?: string, canManageStock?: boolean): UserRole {
  if (role?.toUpperCase() === 'ADMIN') return 'admin';
  if (canManageStock) return 'staff';
  return 'user';
}

export function mapBackendUser(user: BackendPublicUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    name: user.full_name || user.username,
    role: mapBackendRole(user.role, user.can_manage_stock),
    avatarUrl: user.avatar_url || undefined,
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
  payload: ProfileUpdatePayload,
): Promise<ProfileUpdateResult | null> {
  const body: Record<string, string | null> = {};
  if (payload.name !== undefined && payload.name.trim()) {
    body.full_name = payload.name.trim();
  }
  if (payload.password !== undefined && payload.password.length > 0) {
    body.password = payload.password;
  }
  if (payload.avatarTouched) {
    body.avatar_url = payload.avatarUrl ?? null;
  }

  if (Object.keys(body).length === 0) {
    return null;
  }

  const updated = await apiRequest<BackendProfileUpdateResponse>('/auth/me', {
    method: 'PATCH',
    body,
  });

  return {
    user: mapBackendUser(updated),
    accessToken: updated.accessToken,
  };
}

export async function logoutUser(tokenOverride?: string): Promise<void> {
  try {
    await apiRequest<void>('/auth/logout', {
      method: 'POST',
      tokenOverride,
      skipUnauthorizedRedirect: true,
    });
  } catch {
    // Best-effort server logout
  }
}
