import type { ManagedUser } from '../types/managedUser';

const BASE_TIME = '2026-11-20T09:00:00+07:00';

export const INITIAL_MOCK_USERS: ManagedUser[] = [
  {
    id: 'usr-1',
    name: 'Art',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-2',
    name: 'Cream',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-3',
    name: 'Donut',
    role: 'user',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-4',
    name: 'Donut',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-5',
    name: 'Oil',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-6',
    name: 'Poom',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-7',
    name: 'Use',
    role: 'user',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
];
