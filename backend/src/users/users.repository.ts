import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { toPublicUser, type PublicUser } from '../db/mappers.js';
import { users, type UserRole } from '../db/schema.js';

export interface UserAuthRecord {
  user: PublicUser;
  tokenVersion: number;
}

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  // ── Queries ─────────────────────────────────────────────────────────────────

  async findAll(): Promise<PublicUser[]> {
    const rows = await this.db
      .select()
      .from(users)
      .orderBy(asc(users.fullName));
    return rows.map(toPublicUser);
  }

  async findById(id: string): Promise<PublicUser | null> {
    const found = await this.findAuthById(id);
    return found ? found.user : null;
  }

  async findAuthById(id: string): Promise<UserAuthRecord | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!row) return null;
    return {
      user: toPublicUser(row),
      tokenVersion: row.tokenVersion,
    };
  }

  async findAdminIds(): Promise<string[]> {
    const rows = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'ADMIN'), eq(users.isActive, true)));
    return rows.map((r) => r.id);
  }

  async findCredentials(username: string): Promise<{
    user: PublicUser;
    passwordHash: string;
    tokenVersion: number;
  } | null> {
    const normalized = username.trim().toLowerCase();
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.username, normalized))
      .limit(1);
    if (!row) return null;
    return {
      user: toPublicUser(row),
      passwordHash: row.passwordHash,
      tokenVersion: row.tokenVersion,
    };
  }

  async countAll(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(users);
    return Number(row?.total ?? 0);
  }

  async countActiveAdmins(): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.role, 'ADMIN'), eq(users.isActive, true)));
    return Number(row?.total ?? 0);
  }

  // ── Mutations ───────────────────────────────────────────────────────────────

  async create(input: {
    username: string;
    passwordHash: string;
    fullName: string;
    role: UserRole;
    canManageStock?: boolean;
  }): Promise<PublicUser> {
    const now = new Date();
    try {
      const [created] = await this.db
        .insert(users)
        .values({
          id: randomUUID(),
          username: input.username.trim().toLowerCase(),
          passwordHash: input.passwordHash,
          fullName: input.fullName.trim(),
          role: input.role,
          canManageStock: input.role === 'ADMIN' ? false : (input.canManageStock ?? false),
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      return toPublicUser(created);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว');
      }
      throw error;
    }
  }

  async updatePasswordHash(
    id: string,
    passwordHash: string,
    options?: { revokeTokens?: boolean },
  ): Promise<number> {
    const revokeTokens = options?.revokeTokens ?? true;
    const now = new Date();
    const [updated] = await this.db
      .update(users)
      .set(
        revokeTokens
          ? {
              passwordHash,
              tokenVersion: sql`${users.tokenVersion} + 1`,
              updatedAt: now,
            }
          : { passwordHash, updatedAt: now },
      )
      .where(eq(users.id, id))
      .returning({ id: users.id, tokenVersion: users.tokenVersion });
    if (!updated) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }
    return updated.tokenVersion;
  }

  async incrementTokenVersion(id: string): Promise<number | null> {
    const now = new Date();
    const [updated] = await this.db
      .update(users)
      .set({
        tokenVersion: sql`${users.tokenVersion} + 1`,
        updatedAt: now,
      })
      .where(eq(users.id, id))
      .returning({ tokenVersion: users.tokenVersion });
    return updated?.tokenVersion ?? null;
  }

  async incrementTokenVersionIfMatches(
    id: string,
    expectedVersion: number,
  ): Promise<number | null> {
    const now = new Date();
    const [updated] = await this.db
      .update(users)
      .set({
        tokenVersion: sql`${users.tokenVersion} + 1`,
        updatedAt: now,
      })
      .where(and(eq(users.id, id), eq(users.tokenVersion, expectedVersion)))
      .returning({ tokenVersion: users.tokenVersion });
    return updated?.tokenVersion ?? null;
  }

  async updateById(
    id: string,
    input: {
      fullName?: string;
      role?: UserRole;
      canManageStock?: boolean;
      isActive?: boolean;
    },
  ): Promise<PublicUser> {
    const updates: {
      fullName?: string;
      role?: UserRole;
      canManageStock?: boolean;
      isActive?: boolean;
      tokenVersion?: ReturnType<typeof sql<number>>;
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName.trim();
    }
    if (input.role !== undefined) {
      updates.role = input.role;
    }
    if (input.canManageStock !== undefined) {
      updates.canManageStock = input.canManageStock;
    }
    if (input.isActive !== undefined) {
      updates.isActive = input.isActive;
      if (!input.isActive) {
        updates.tokenVersion = sql<number>`${users.tokenVersion} + 1`;
      }
    }

    const [updated] = await this.db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }
    return toPublicUser(updated);
  }

  async updateProfile(
    id: string,
    input: {
      fullName?: string;
      passwordHash?: string;
      avatarUrl?: string | null;
    },
  ): Promise<UserAuthRecord> {
    const updates: {
      fullName?: string;
      passwordHash?: string;
      avatarUrl?: string | null;
      tokenVersion?: ReturnType<typeof sql<number>>;
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName.trim();
    }
    if (input.passwordHash !== undefined) {
      updates.passwordHash = input.passwordHash;
      updates.tokenVersion = sql<number>`${users.tokenVersion} + 1`;
    }
    if (input.avatarUrl !== undefined) {
      updates.avatarUrl = input.avatarUrl;
    }

    const [updated] = await this.db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }
    return {
      user: toPublicUser(updated),
      tokenVersion: updated.tokenVersion,
    };
  }

  async deleteById(id: string): Promise<void> {
    const [deleted] = await this.db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id });
    if (!deleted) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }
  }
}
