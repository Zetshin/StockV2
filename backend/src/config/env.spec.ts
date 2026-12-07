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
