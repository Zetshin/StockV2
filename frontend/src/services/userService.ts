import type { ManagedUser, NewUserInput, UpdateUserInput } from '../types/managedUser';
import { apiRequest } from './apiClient';
import {
  mapBackendRole,
  setUserDelegatedStaff,
  type BackendPublicUser,
} from './authService';

function mapManagedUser(dto: BackendPublicUser): ManagedUser {
  const role = mapBackendRole(dto.role, dto.id);
  return {
    id: dto.id,
    username: dto.username,
    name: dto.full_name || dto.username,
    role,
    isActive: dto.is_active !== false,
    previousRole: role === 'staff' ? 'user' : undefined,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}

export async function fetchManagedUsers(signal?: AbortSignal): Promise<ManagedUser[]> {
  const rows = await apiRequest<BackendPublicUser[]>('/users', { signal });
  return (Array.isArray(rows) ? rows : []).map(mapManagedUser);
}

export async function createManagedUserApi(input: NewUserInput): Promise<ManagedUser> {
  const created = await apiRequest<BackendPublicUser>('/users', {
    method: 'POST',
    body: {
      username: input.username.trim().toLowerCase(),
      password: input.password,
      full_name: input.name.trim(),
      role: input.role === 'admin' ? 'ADMIN' : 'STAFF',
    },
  });
  setUserDelegatedStaff(created.id, input.role === 'staff');
  return mapManagedUser(created);
}

export async function updateManagedUserApi(
  userId: string,
  input: UpdateUserInput,
): Promise<ManagedUser> {
  const updated = await apiRequest<BackendPublicUser>(`/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: {
      full_name: input.name.trim(),
      role: input.role === 'admin' ? 'ADMIN' : 'STAFF',
    },
  });
  setUserDelegatedStaff(updated.id, input.role === 'staff');
  return mapManagedUser(updated);
}

export function toggleManagedUserStockAssignment(
  existing: ManagedUser[],
  userId: string,
): ManagedUser[] {
  const now = new Date().toISOString();
  return existing.map((item) => {
    if (item.id !== userId || item.role === 'admin') {
      return item;
    }

    if (item.role === 'staff') {
      setUserDelegatedStaff(item.id, false);
      const restoredRole =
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

    setUserDelegatedStaff(item.id, true);
    return {
      ...item,
      role: 'staff',
      previousRole: item.role,
      updatedAt: now,
    };
  });
}

export async function updateManagedUserPasswordApi(
  userId: string,
  password: string,
): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/users/${encodeURIComponent(userId)}/password`, {
    method: 'PATCH',
    body: { password },
  });
}

export async function setManagedUserActiveApi(
  userId: string,
  isActive: boolean,
): Promise<ManagedUser> {
  const updated = await apiRequest<BackendPublicUser>(`/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: { is_active: isActive },
  });
  return mapManagedUser(updated);
}

export async function deleteManagedUserApi(userId: string): Promise<void> {
  await apiRequest<void>(`/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
  setUserDelegatedStaff(userId, false);
}
