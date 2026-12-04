import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, count, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { toPublicUser, type PublicUser } from '../db/mappers.js';
import { users, type UserRole } from '../db/schema.js';

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findAll(): Promise<PublicUser[]> {
    const rows = await this.db
      .select()
      .from(users)
      .orderBy(asc(users.fullName));
    return rows.map(toPublicUser);
  }

  async findById(id: string): Promise<PublicUser | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ? toPublicUser(row) : null;
  }

  async findAdminIds(): Promise<string[]> {
    const rows = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'ADMIN'));
    return rows.map((r) => r.id);
  }

  async findCredentials(
    username: string,
  ): Promise<{ user: PublicUser; passwordHash: string } | null> {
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
    };
  }

  async countAll(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(users);
    return Number(row?.total ?? 0);
  }

  async create(input: {
    username: string;
    passwordHash: string;
    fullName: string;
    role: UserRole;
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

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const now = new Date();
    const [updated] = await this.db
      .update(users)
      .set({ passwordHash, updatedAt: now })
      .where(eq(users.id, id))
      .returning({ id: users.id });
    if (!updated) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }
  }

  async updateProfile(
    id: string,
    input: { fullName?: string; passwordHash?: string },
  ): Promise<PublicUser> {
    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName.trim();
    }
    if (input.passwordHash !== undefined) {
      updates.passwordHash = input.passwordHash;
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
