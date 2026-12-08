export type UserRole = 'admin' | 'staff' | 'user';

export interface AuthUser {
  id?: string | number;
  username: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken?: string;
  user?: Partial<AuthUser> & { username: string };
  role?: UserRole;
  message?: string;
}
