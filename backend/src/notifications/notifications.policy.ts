import { Policy } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';

@Policy()
export class NotificationsPolicy {
  readOwn(user: PublicUser | null): boolean {
    return !!user;
  }
}
