import { Policy } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';

@Policy()
export class UsersPolicy {
  manage(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
