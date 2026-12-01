import type { UserRole } from './auth';

export interface ManagedUser {
  id: string;
  name: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface NewUserInput {
  name: string;
  password: string;
  role: UserRole;
}

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'แอดมิน',
  user: 'พนักงาน',
};
