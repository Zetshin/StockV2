import type { ManagedUser } from '../types/managedUser';

const BASE_TIME = '2026-11-20T09:00:00+07:00';

export const INITIAL_MOCK_USERS: ManagedUser[] = [
  {
    id: 'usr-1',
    username: 'art',
    name: 'Art',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-2',
    username: 'cream',
    name: 'Cream',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-3',
    username: 'donut',
    name: 'Donut',
    role: 'user',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-4',
    username: 'donut_admin',
    name: 'Donut',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-5',
    username: 'oil',
    name: 'Oil',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-6',
    username: 'poom',
    name: 'Poom',
    role: 'admin',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
  {
    id: 'usr-7',
    username: 'use',
    name: 'Use',
    role: 'user',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
  },
];
