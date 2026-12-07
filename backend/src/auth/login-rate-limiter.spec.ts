import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env.js';
import { LoginRateLimiter } from './login-rate-limiter.service.js';

function createLimiter(maxAttempts = 3, windowMs = 60_000) {
  const config = {
    get: (key: keyof AppEnv) => {
      if (key === 'LOGIN_RATE_LIMIT_MAX') return maxAttempts;
      if (key === 'LOGIN_RATE_LIMIT_WINDOW_MS') return windowMs;
      return undefined;
    },
  } as unknown as ConfigService<AppEnv, true>;
  return new LoginRateLimiter(config);
}

describe('LoginRateLimiter', () => {
  it('blocks after maxAttempts for the same IP + username and unblocks after window expires', () => {
    const limiter = createLimiter(3, 60_000);
    const t0 = 1_000_000;

    expect(limiter.consume('127.0.0.1', 'Admin', t0).allowed).toBe(true);
    expect(limiter.consume('127.0.0.1', 'admin', t0 + 1_000).allowed).toBe(
      true,
    );
    expect(limiter.consume('127.0.0.1', ' admin ', t0 + 2_000).allowed).toBe(
      true,
    );

    const blocked = limiter.consume('127.0.0.1', 'admin', t0 + 3_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(57);

    const afterWindow = limiter.consume('127.0.0.1', 'admin', t0 + 60_001);
    expect(afterWindow.allowed).toBe(true);
  });

  it('resets the per-account failure bucket after a successful login', () => {
    const limiter = createLimiter(2, 60_000);
    const t0 = 2_000_000;

    expect(limiter.consume('10.0.0.1', 'staff', t0).allowed).toBe(true);
    expect(limiter.consume('10.0.0.1', 'staff', t0 + 500).allowed).toBe(true);
    expect(limiter.consume('10.0.0.1', 'staff', t0 + 1_000).allowed).toBe(
      false,
    );

    limiter.resetAccount('10.0.0.1', 'staff');
    expect(limiter.consume('10.0.0.1', 'staff', t0 + 1_500).allowed).toBe(true);
  });

  it('caps credential stuffing across multiple usernames from the same IP', () => {
    const limiter = createLimiter(2, 60_000); // ip limit = 6
    const t0 = 3_000_000;

    for (let i = 0; i < 6; i += 1) {
      expect(limiter.consume('192.168.1.9', `user${i}`, t0 + i).allowed).toBe(
        true,
      );
    }

    const blocked = limiter.consume('192.168.1.9', 'user99', t0 + 100);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

