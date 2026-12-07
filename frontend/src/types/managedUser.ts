import type { UserRole } from './auth';

export interface ManagedUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface NewUserInput {
  username: string;
  name: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserInput {
  name: string;
  role: UserRole;
}

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'แอดมิน',
  user: 'พนักงาน',
};
