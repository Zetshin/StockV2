import { Policy } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';

@Policy()
export class ProductRequestsPolicy {
  readAll(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }

  readMine(user: PublicUser | null): boolean {
    return !!user;
  }

  readApproved(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN' || user?.role === 'STAFF';
  }

  create(user: PublicUser | null): boolean {
    return !!user;
  }

  review(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }

  updateItems(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }

  markPurchased(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN' || user?.role === 'STAFF';
  }

  cancel(user: PublicUser | null): boolean {
    return !!user;
  }
}
