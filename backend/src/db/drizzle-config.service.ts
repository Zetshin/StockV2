import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  DrizzleModuleFactoryOptions,
  DrizzleOptionsFactory,
} from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { resolveMigrationsDir } from '../common/paths.js';
import type { AppEnv } from '../config/env.js';
import type { Database } from './database.js';
import { relations } from './relations.js';

@Injectable()
export class DrizzleConfigService implements DrizzleOptionsFactory<Database> {
  constructor(private readonly config: ConfigService<AppEnv, true>) {}

  async createDrizzleOptions(): Promise<DrizzleModuleFactoryOptions<Database>> {
    const databaseUrl = this.config.get('DATABASE_URL', { infer: true });
    const db = drizzle({ connection: databaseUrl, relations });
    try {
      await migrate(db, { migrationsFolder: resolveMigrationsDir() });
    } catch (error) {
      await db.$client.end().catch(() => {});
      throw error;
    }
    return { db };
  }
}
