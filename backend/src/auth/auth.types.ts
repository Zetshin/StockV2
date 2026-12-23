import type { JwtClaims } from '@nestjs/authentication';
import type { PublicUser } from '../db/mappers.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: PublicUser;
    session: JwtClaims;
    refreshTokens: false;
  }
}
