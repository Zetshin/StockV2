import { isUniqueViolation } from '../db/errors.js';
import { validateEnv } from './env.js';

describe('validateEnv (PostgreSQL)', () => {
  it('defaults DATABASE_URL for local development', () => {
    const env = validateEnv({ NODE_ENV: 'development' });
    expect(env.DATABASE_URL).toBe(
      'postgresql://postgres:postgres@localhost:5432/stocksiamit',
    );
  });

  it('accepts postgres:// and postgresql:// URLs', () => {
    expect(
      validateEnv({
        DATABASE_URL: 'postgres://user:pass@db.example.com:5432/app',
      }).DATABASE_URL,
    ).toBe('postgres://user:pass@db.example.com:5432/app');

    expect(
      validateEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/stocksiamit',
      }).DATABASE_URL,
    ).toBe('postgresql://user:pass@localhost:5432/stocksiamit');
  });

  it('rejects non-PostgreSQL DATABASE_URL schemes', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'file:data/stocksiamit.db' }),
    ).toThrow(/postgres:\/\//);
  });

  it('requires DATABASE_URL in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'a-very-strong-production-secret-at-least-32-bytes',
      }),
    ).toThrow(/DATABASE_URL is required in production/);
  });

  it('rejects placeholder JWT_SECRET values in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/stocksiamit',
        JWT_SECRET: 'replace-with-a-strong-secret-at-least-32-chars',
      }),
    ).toThrow(/must not use the example placeholder in production/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/stocksiamit',
        JWT_SECRET: 'stocksiamit-local-dev-jwt-secret-minimum-32-bytes',
      }),
    ).toThrow(/must not use the example placeholder in production/);
  });

  it('provides login rate limit defaults and accepts custom overrides', () => {
    const defaults = validateEnv({ NODE_ENV: 'development' });
    expect(defaults.LOGIN_RATE_LIMIT_MAX).toBe(10);
    expect(defaults.LOGIN_RATE_LIMIT_WINDOW_MS).toBe(60_000);

    const custom = validateEnv({
      NODE_ENV: 'development',
      LOGIN_RATE_LIMIT_MAX: '5',
      LOGIN_RATE_LIMIT_WINDOW_MS: '30000',
    });
    expect(custom.LOGIN_RATE_LIMIT_MAX).toBe(5);
    expect(custom.LOGIN_RATE_LIMIT_WINDOW_MS).toBe(30_000);
  });

  it('parses TRUST_PROXY booleans and hop counts safely', () => {
    expect(validateEnv({ NODE_ENV: 'development' }).TRUST_PROXY).toBe(0);
    expect(
      validateEnv({ NODE_ENV: 'development', TRUST_PROXY: 'true' }).TRUST_PROXY,
    ).toBe(1);
    expect(
      validateEnv({ NODE_ENV: 'development', TRUST_PROXY: 'false' })
        .TRUST_PROXY,
    ).toBe(0);
    expect(
      validateEnv({ NODE_ENV: 'development', TRUST_PROXY: '2' }).TRUST_PROXY,
    ).toBe(2);
  });
});

describe('isUniqueViolation', () => {
  it('detects PostgreSQL 23505 directly and through wrapped causes', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
    expect(
      isUniqueViolation({
        message: 'Failed query',
        cause: { code: '23505' },
      }),
    ).toBe(true);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(isUniqueViolation(new Error('other error'))).toBe(false);
  });
});
