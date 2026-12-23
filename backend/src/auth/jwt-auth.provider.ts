import { Inject, Injectable, type ExecutionContext } from '@nestjs/common';
import {
  AUTHENTICATION_MODULE_OPTIONS,
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
  JwtBearerProvider,
  JwtVerifier,
  type AuthenticationModuleOptions,
  type JwtClaims,
} from '@nestjs/authentication';
import type { Request } from 'express';
import type { PublicUser } from '../db/mappers.js';
import {
  StreamRevocations,
  getRevocationMessage,
} from '../events/stream-revocations.service.js';
import { UsersRepository } from '../users/users.repository.js';

async function validateActiveSessionClaims(
  users: UsersRepository,
  revocations: StreamRevocations,
  claims: JwtClaims,
  challenge?: string,
): Promise<PublicUser> {
  if (!claims.sub || typeof claims.ver !== 'number') {
    throw new AuthenticationError('เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่', {
      code: 'invalid_token',
      challenge,
    });
  }

  const found = await users.findAuthById(claims.sub);
  if (!found) {
    throw new AuthenticationError(getRevocationMessage('account_deleted'), {
      code: 'account_deleted',
      challenge,
    });
  }
  if (!found.user.is_active) {
    throw new AuthenticationError(getRevocationMessage('account_disabled'), {
      code: 'account_disabled',
      challenge,
    });
  }
  if (found.tokenVersion !== claims.ver) {
    const revoked = revocations.getRevocationFor(claims.sub, claims.ver);
    if (revoked) {
      throw new AuthenticationError(revoked.message, {
        code: revoked.reason,
        challenge,
      });
    }
    throw new AuthenticationError(
      'เซสชันสิ้นสุดลงหรือมีการเข้าสู่ระบบจากที่อื่น กรุณาเข้าสู่ระบบใหม่',
      {
        code: 'session_invalidated',
        challenge,
      },
    );
  }

  return found.user;
}

@Injectable()
export class JwtAuth extends JwtBearerProvider<PublicUser> {
  constructor(
    private readonly users: UsersRepository,
    private readonly revocations: StreamRevocations,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  protected async validate(claims: JwtClaims) {
    return validateActiveSessionClaims(
      this.users,
      this.revocations,
      claims,
      `${this.challenge()}, error="invalid_token"`,
    );
  }
}

/**
 * Allows browser EventSource clients (which cannot set Authorization headers)
 * to authenticate solely on the SSE `/api/events` endpoint using `?token=`.
 */
@Injectable()
export class SseQueryJwtProvider extends AuthenticationProvider<PublicUser> {
  private readonly verifier: JwtVerifier;

  constructor(
    private readonly users: UsersRepository,
    private readonly revocations: StreamRevocations,
    @Inject(AUTHENTICATION_MODULE_OPTIONS)
    options: AuthenticationModuleOptions,
    registry: AuthenticationRegistry,
  ) {
    super();
    if (!options.accessToken?.key) {
      throw new Error('AuthenticationModule accessToken.key is required');
    }
    this.verifier = new JwtVerifier({
      key: options.accessToken.key,
      type: options.accessToken.type ?? 'JWT',
    });
    registry.registerProvider(this, { order: 1 });
  }

  async authenticate(context: ExecutionContext) {
    if (context.getType() !== 'http') return null;
    const req = context.switchToHttp().getRequest<Request>();
    const path = req.path || '';
    if (path !== '/api/events' && path !== '/events') return null;

    const rawToken = req.query?.token;
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    if (!token) return null;

    let claims: JwtClaims;
    try {
      claims = await this.verifier.verify(token);
    } catch {
      throw new AuthenticationError('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', {
        code: 'invalid_token',
      });
    }

    const user = await validateActiveSessionClaims(
      this.users,
      this.revocations,
      claims,
    );
    return { user, session: claims };
  }

  challenge() {
    return 'Bearer';
  }
}
