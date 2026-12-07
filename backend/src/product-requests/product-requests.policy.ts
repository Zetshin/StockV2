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

  create(user: PublicUser | null): boolean {
    return !!user;
  }

  review(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }

  cancel(user: PublicUser | null): boolean {
    return !!user;
  }
}
