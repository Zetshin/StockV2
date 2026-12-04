import {
  Inject,
  Injectable,
  type ExecutionContext,
} from '@nestjs/common';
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
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<PublicUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  protected validate(claims: JwtClaims) {
    return claims.sub ? this.users.findById(claims.sub) : null;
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
      throw new AuthenticationError('Invalid or expired token');
    }

    const user = claims.sub ? await this.users.findById(claims.sub) : null;
    if (!user) throw new AuthenticationError('Invalid or expired token');
    return { user, session: claims };
  }

  challenge() {
    return 'Bearer';
  }
}
