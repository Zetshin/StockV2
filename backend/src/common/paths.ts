import fs from 'node:fs';
import path from 'node:path';

/** Resolves the Drizzle migrations directory from either `src/` or compiled `dist/`. */
export function resolveMigrationsDir(): string {
  const candidates = [
    path.resolve(import.meta.dirname, '../../drizzle'),
    path.resolve(import.meta.dirname, '../../../drizzle'),
    path.resolve(process.cwd(), 'drizzle'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

/** Resolves the workspace `frontend/` build (or source) directory containing `index.html`. */
export function resolveFrontendDir(): string {
  const candidates = [
    path.resolve(import.meta.dirname, '../../../frontend/dist'),
    path.resolve(import.meta.dirname, '../../../../frontend/dist'),
    path.resolve(process.cwd(), '../frontend/dist'),
    path.resolve(process.cwd(), 'frontend/dist'),
    path.resolve(import.meta.dirname, '../../../frontend'),
    path.resolve(import.meta.dirname, '../../../../frontend'),
    path.resolve(process.cwd(), '../frontend'),
    path.resolve(process.cwd(), 'frontend'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
  }
  return candidates[candidates.length - 1];
}
