import type { AuthUser, LoginCredentials, LoginResponse, UserRole } from '../types/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

export interface AuthenticatedSession {
  user: AuthUser;
  accessToken?: string;
  message: string;
}

function normalizeRole(role?: string, username?: string): UserRole {
  if (role?.toLowerCase() === 'admin') {
    return 'admin';
  }
  if (role?.toLowerCase() === 'user' || role?.toLowerCase() === 'staff') {
    return 'user';
  }
  if (username?.trim().toLowerCase() === 'admin') {
    return 'admin';
  }
  return 'user';
}

function createDevSession(credentials: LoginCredentials): AuthenticatedSession {
  const cleanUsername = credentials.username.trim();
  const role = normalizeRole(undefined, cleanUsername);
  const displayName =
    role === 'admin'
      ? 'Admin'
      : cleanUsername.toLowerCase() === 'user'
        ? 'Donut'
        : cleanUsername;

  return {
    accessToken: `demo-token-${role}-${Date.now()}`,
    user: {
      id: role === 'admin' ? 'admin-1' : 'user-1',
      username: cleanUsername,
      name: displayName,
      role,
    },
    message: 'เข้าสู่ระบบสำเร็จ',
  };
}

export async function loginUser(credentials: LoginCredentials): Promise<AuthenticatedSession> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    let data: LoginResponse | null = null;
    try {
      data = (await response.json()) as LoginResponse;
    } catch {
      data = null;
    }

    if (response.ok) {
      const username = data?.user?.username ?? credentials.username.trim();
      const role = normalizeRole(data?.user?.role ?? data?.role, username);
      return {
        accessToken: data?.accessToken,
        user: {
          id: data?.user?.id,
          username,
          name: data?.user?.name ?? username,
          role,
          avatarUrl: data?.user?.avatarUrl,
        },
        message: data?.message ?? 'เข้าสู่ระบบสำเร็จ',
      };
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(data?.message || 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
    }

    // Fallback for local frontend development while backend /auth/login is not implemented yet
    if (import.meta.env.DEV && (response.status === 404 || response.status >= 500)) {
      return createDevSession(credentials);
    }

    throw new Error(
      data?.message || 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
    );
  } catch (error) {
    // Allow seamless local UI preview when backend server is offline in dev mode
    if (import.meta.env.DEV && error instanceof TypeError) {
      return createDevSession(credentials);
    }
    throw error;
  }
}
