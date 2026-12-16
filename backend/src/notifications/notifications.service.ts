import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { toNotificationDto } from '../db/mappers.js';
import { notifications, type NotificationType } from '../db/schema.js';
import { EventsService } from '../events/events.service.js';
import { UsersRepository } from '../users/users.repository.js';

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  message: string;
  referenceId?: string | null;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly events: EventsService,
  ) {}

  async listForUser(userId: string) {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(100);
    return rows.map(toNotificationDto);
  }

  async markRead(userId: string, id: string) {
    const [updated] = await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(eq(notifications.id, id), eq(notifications.recipientId, userId)),
      )
      .returning();
    if (!updated) {
      throw new NotFoundException('ไม่พบการแจ้งเตือน');
    }
    this.events.emit('notifications');
    return toNotificationDto(updated);
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const updated = await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.recipientId, userId),
          eq(notifications.isRead, false),
        ),
      )
      .returning({ id: notifications.id });
    if (updated.length > 0) {
      this.events.emit('notifications');
    }
    return { updated: updated.length };
  }

  async notifyUser(recipientId: string, input: CreateNotificationInput) {
    const now = new Date();
    const [created] = await this.db
      .insert(notifications)
      .values({
        id: randomUUID(),
        recipientId,
        type: input.type,
        title: input.title,
        message: input.message,
        referenceId: input.referenceId ?? null,
        isRead: false,
        createdAt: now,
      })
      .returning();
    this.events.emit('notifications');
    return toNotificationDto(created);
  }

  async notifyAdmins(input: CreateNotificationInput) {
    await this.notifyAdminsBatch([input]);
  }

  async notifyAdminsBatch(inputs: CreateNotificationInput[]) {
    if (inputs.length === 0) return;
    const adminIds = await this.users.findAdminIds();
    if (adminIds.length === 0) return;

    const now = new Date();
    const values = inputs.flatMap((input) =>
      adminIds.map((recipientId) => ({
        id: randomUUID(),
        recipientId,
        type: input.type,
        title: input.title,
        message: input.message,
        referenceId: input.referenceId ?? null,
        isRead: false,
        createdAt: now,
      })),
    );
    await this.db.insert(notifications).values(values);
    this.events.emit('notifications');
  }
}
