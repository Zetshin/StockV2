import { z } from 'zod';

const INSECURE_JWT_SECRETS = new Set([
  'replace-with-a-strong-secret-at-least-32-chars',
  'stocksiamit-local-dev-jwt-secret-minimum-32-bytes',
]);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    HOST: z.string().trim().min(1).default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().trim().optional(),
    JWT_SECRET: z.string().optional(),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('12h'),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(10),
    LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(3_600_000)
      .default(60_000),
    TRUST_PROXY: z
      .preprocess((val) => {
        if (val === undefined || val === null || val === '') return 0;
        if (val === true || val === 'true') return 1;
        if (val === false || val === 'false') return 0;
        return val;
      }, z.coerce.number().int().min(0).max(10))
      .default(0),
    CORS_ORIGIN: z.string().trim().optional(),
    SEED_ADMIN_USERNAME: z.string().trim().min(1).default('admin'),
    SEED_ADMIN_PASSWORD: z.string().min(6).default('admin1234'),
    SEED_ADMIN_NAME: z.string().trim().min(1).default('แอดมิน'),
    SEED_STAFF_USERNAME: z.string().trim().min(1).default('staff'),
    SEED_STAFF_PASSWORD: z.string().min(6).default('staff1234'),
    SEED_STAFF_NAME: z.string().trim().min(1).default('พนักงาน'),
  })
  .superRefine((val, ctx) => {
    const dbUrl = val.DATABASE_URL?.trim() ?? '';
    if (val.NODE_ENV === 'production' && !dbUrl) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production',
      });
    } else if (
      dbUrl &&
      !dbUrl.startsWith('postgres://') &&
      !dbUrl.startsWith('postgresql://')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL must start with postgres:// or postgresql://',
      });
    }

    const secret = val.JWT_SECRET?.trim() ?? '';
    if (
      val.NODE_ENV === 'production' &&
      Buffer.byteLength(secret, 'utf8') < 32
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 32 bytes in production',
      });
    } else if (
      val.NODE_ENV === 'production' &&
      INSECURE_JWT_SECRETS.has(secret)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message:
          'JWT_SECRET must not use the example placeholder in production',
      });
    } else if (secret && Buffer.byteLength(secret, 'utf8') < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 32 bytes for HS256',
      });
    }
  });

export type AppEnv = ReturnType<typeof validateEnv>;

export function validateEnv(config: Record<string, unknown>) {
  const parsed = envSchema.parse(config);
  return {
    ...parsed,
    DATABASE_URL:
      parsed.DATABASE_URL?.trim() ||
      'postgresql://postgres:postgres@localhost:5432/stocksiamit',
    JWT_SECRET:
      parsed.JWT_SECRET?.trim() ||
      'stocksiamit-local-dev-jwt-secret-minimum-32-bytes',
  };
}
