import type { PublicUser } from '../db/mappers.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: PublicUser;
    refreshTokens: false;
  }
}
