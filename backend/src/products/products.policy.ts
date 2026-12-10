import { Policy } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';

@Policy()
export class ProductsPolicy {
  view(user: PublicUser | null): boolean {
    return !!user;
  }

  create(user: PublicUser | null): boolean {
    return !!user;
  }

  update(user: PublicUser | null): boolean {
    return !!user;
  }

  remove(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN' || user?.role === 'STAFF';
  }

  bulkRemove(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
