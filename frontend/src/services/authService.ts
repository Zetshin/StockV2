import type { AuthUser, LoginCredentials, LoginResponse, UserRole } from '../types/auth';
import { loadManagedUsers } from './userService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

export interface AuthenticatedSession {
  user: AuthUser;
  accessToken?: string;
  message: string;
}

function normalizeRole(role?: string, username?: string): UserRole {
  const lowerRole = role?.toLowerCase();
  const lowerUsername = username?.trim().toLowerCase();

  if (lowerRole === 'admin' || lowerUsername === 'admin') {
    return 'admin';
  }
  if (lowerRole === 'staff' || lowerRole === 'assigned' || lowerUsername === 'staff') {
    return 'staff';
  }
  return 'user';
}

function createDevSession(credentials: LoginCredentials): AuthenticatedSession {
  const cleanUsername = credentials.username.trim();
  const lowerUsername = cleanUsername.toLowerCase();

  let role: UserRole;
  let displayName: string;
  let userId: string;

  if (lowerUsername === 'admin') {
    role = 'admin';
    displayName = 'Admin';
    userId = 'admin-1';
  } else {
    const managedUsers = loadManagedUsers();
    const matchedList = managedUsers.filter(
      (item) => item.name.trim().toLowerCase() === lowerUsername,
    );

    // Prioritize assigned 'staff' if a user with this name was delegated stock update duty
    const matchedStaff = matchedList.find((item) => item.role === 'staff');
    const matchedUser = matchedList.find((item) => item.role === 'user');
    const resolved = matchedStaff ?? matchedUser ?? matchedList[0];

    if (resolved) {
      role = resolved.role;
      displayName = resolved.name;
      userId = resolved.id;
    } else {
      role = normalizeRole(undefined, cleanUsername);
      displayName =
        role === 'staff'
          ? 'Staff'
          : lowerUsername === 'user'
            ? 'Donut'
            : cleanUsername;
      userId = role === 'staff' ? 'staff-1' : 'user-1';
    }
  }

  return {
    accessToken: `demo-token-${role}-${Date.now()}`,
    user: {
      id: userId,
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
