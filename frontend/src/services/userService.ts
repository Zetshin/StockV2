import { INITIAL_MOCK_USERS } from '../data/mockUsers';
import type { UserRole } from '../types/auth';
import type { ManagedUser, NewUserInput } from '../types/managedUser';

const STORAGE_KEY = 'siamit_stock_users_v1';

export function loadManagedUsers(): ManagedUser[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_USERS));
      return INITIAL_MOCK_USERS;
    }
    const parsed = JSON.parse(raw) as ManagedUser[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to initial mock users
  }
  return INITIAL_MOCK_USERS;
}

export function saveManagedUsers(users: ManagedUser[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage quota errors
  }
}

export function createManagedUser(
  existing: ManagedUser[],
  input: NewUserInput,
): ManagedUser[] {
  const now = new Date().toISOString();
  const nextUser: ManagedUser = {
    id: `usr-${Date.now()}`,
    name: input.name.trim(),
    role: input.role,
    previousRole: input.role === 'staff' ? 'user' : undefined,
    createdAt: now,
    updatedAt: now,
  };
  const next = [nextUser, ...existing];
  saveManagedUsers(next);
  return next;
}

export function updateManagedUserPassword(
  existing: ManagedUser[],
  userId: string,
): ManagedUser[] {
  const now = new Date().toISOString();
  const next = existing.map((item) =>
    item.id === userId ? { ...item, updatedAt: now } : item,
  );
  saveManagedUsers(next);
  return next;
}

export function toggleManagedUserStockAssignment(
  existing: ManagedUser[],
  userId: string,
): ManagedUser[] {
  const now = new Date().toISOString();
  const next = existing.map((item) => {
    if (item.id !== userId) return item;
    if (item.role === 'staff') {
      const restoredRole: UserRole =
        item.previousRole && item.previousRole !== 'staff'
          ? item.previousRole
          : 'user';
      return {
        ...item,
        role: restoredRole,
        previousRole: undefined,
        updatedAt: now,
      };
    }
    return {
      ...item,
      role: 'staff' as const,
      previousRole: item.role,
      updatedAt: now,
    };
  });
  saveManagedUsers(next);
  return next;
}

export function deleteManagedUser(
  existing: ManagedUser[],
  userId: string,
): ManagedUser[] {
  const next = existing.filter((item) => item.id !== userId);
  saveManagedUsers(next);
  return next;
}
