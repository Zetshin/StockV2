import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import type { relations } from './relations.js';

export type Database = LibSQLDatabase<typeof relations>;
