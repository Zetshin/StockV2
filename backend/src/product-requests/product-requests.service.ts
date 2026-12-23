import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { toProductRequestDto, type PublicUser } from '../db/mappers.js';
import {
  productRequestItems,
  productRequests,
  type ProductRequestItemRow,
  type ProductRequestRow,
} from '../db/schema.js';
import { EventsService } from '../events/events.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type {
  CreateProductRequestDto,
  ListProductRequestsQuery,
  MarkPurchasedRequestDto,
  ReviewProductRequestDto,
  UpdateProductRequestItemsDto,
} from './product-requests.schemas.js';

@Injectable()
export class ProductRequestsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  private async hydrateRequests(rows: ProductRequestRow[]) {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const items = await this.db
      .select()
      .from(productRequestItems)
      .where(inArray(productRequestItems.requestId, ids));

    const byRequest = new Map<string, ProductRequestItemRow[]>();
    for (const item of items) {
      const list = byRequest.get(item.requestId) ?? [];
      list.push(item);
      byRequest.set(item.requestId, list);
    }

    return rows.map((row) =>
      toProductRequestDto(row, byRequest.get(row.id) ?? []),
    );
  }

  async listAll(query: ListProductRequestsQuery) {
    const rows = await this.db
      .select()
      .from(productRequests)
      .where(
        query.status ? eq(productRequests.status, query.status) : undefined,
      )
      .orderBy(desc(productRequests.createdAt));
    return this.hydrateRequests(rows);
  }

  async listMine(userId: string) {
    const rows = await this.db
      .select()
      .from(productRequests)
      .where(eq(productRequests.requesterId, userId))
      .orderBy(desc(productRequests.createdAt));
    return this.hydrateRequests(rows);
  }

  async listApproved() {
    const rows = await this.db
      .select()
      .from(productRequests)
      .where(eq(productRequests.status, 'APPROVED'))
      .orderBy(desc(productRequests.createdAt));
    return this.hydrateRequests(rows);
  }

  async create(dto: CreateProductRequestDto, actor: PublicUser) {
    const now = new Date();
    const requestId = randomUUID();

    const { created, items } = await this.db.transaction(async (tx) => {
      const [reqRow] = await tx
        .insert(productRequests)
        .values({
          id: requestId,
          requesterId: actor.id,
          requesterName: actor.full_name,
          reason: dto.reason,
          note: dto.note?.trim() || null,
          status: 'PENDING',
          reviewedBy: null,
          reviewerName: null,
          adminNote: null,
          reviewedAt: null,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const itemRows = await tx
        .insert(productRequestItems)
        .values(
          dto.items.map((item) => ({
            id: randomUUID(),
            requestId: reqRow.id,
            itemName: item.item_name,
            quantity: Number(item.quantity.toFixed(2)),
            unit: item.unit,
            itemDetail: item.item_detail?.trim() || null,
          })),
        )
        .returning();

      return { created: reqRow, items: itemRows };
    });

    const summary = items
      .map((i) => `${i.itemName} (${i.quantity} ${i.unit})`)
      .join(', ');
    await this.notifications.notifyAdmins({
      type: 'REQUEST_SUBMITTED',
      title: `คำขอสินค้าใหม่จาก ${actor.full_name}`,
      message: `${summary} · เหตุผล: ${created.reason}`,
      referenceId: created.id,
    });

    this.events.emit('requests');
    return toProductRequestDto(created, items);
  }

  async review(id: string, dto: ReviewProductRequestDto, admin: PublicUser) {
    const now = new Date();
    const [existing] = await this.db
      .select()
      .from(productRequests)
      .where(eq(productRequests.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('ไม่พบคำขอสินค้า');
    }
    if (existing.status === 'CANCELLED') {
      throw new BadRequestException('คำขอนี้ถูกยกเลิกไปแล้ว');
    }

    const [updated] = await this.db
      .update(productRequests)
      .set({
        status: dto.status,
        reviewedBy: admin.id,
        reviewerName: admin.full_name,
        adminNote: dto.admin_note?.trim() || null,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(productRequests.id, id))
      .returning();

    const items = await this.db
      .select()
      .from(productRequestItems)
      .where(eq(productRequestItems.requestId, id));

    if (
      updated.requesterId &&
      (dto.status === 'APPROVED' ||
        dto.status === 'REJECTED' ||
        dto.status === 'PURCHASED')
    ) {
      const summary = items
        .map((i) => `${i.itemName} (${i.quantity} ${i.unit})`)
        .join(', ');
      const isPurchased = dto.status === 'PURCHASED';
      const approved = dto.status === 'APPROVED' || isPurchased;
      const title = isPurchased
        ? 'คำขอสินค้าจัดซื้อเรียบร้อยแล้ว'
        : approved
          ? 'คำขอสินค้าได้รับการอนุมัติ'
          : 'คำขอสินค้าไม่ได้รับการอนุมัติ';
      await this.notifications.notifyUser(updated.requesterId, {
        type: approved ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
        title,
        message: updated.adminNote
          ? `${summary} · หมายเหตุ: ${updated.adminNote}`
          : summary,
        referenceId: updated.id,
      });
    }

    this.events.emit('requests');
    return toProductRequestDto(updated, items);
  }

  async updateItems(id: string, dto: UpdateProductRequestItemsDto) {
    const now = new Date();
    const [existing] = await this.db
      .select()
      .from(productRequests)
      .where(eq(productRequests.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('ไม่พบคำขอสินค้า');
    }
    if (existing.status !== 'PENDING') {
      throw new BadRequestException(
        'สามารถแก้ไขรายการสินค้าได้เฉพาะคำขอที่รอตรวจสอบเท่านั้น',
      );
    }

    const nextReason = /^ขอสินค้าจำนวน\s+\d+\s+รายการ$/.test(
      existing.reason.trim(),
    )
      ? `ขอสินค้าจำนวน ${dto.items.length} รายการ`
      : existing.reason;

    const { updated, items } = await this.db.transaction(async (tx) => {
      await tx
        .delete(productRequestItems)
        .where(eq(productRequestItems.requestId, id));

      const insertedItems = await tx
        .insert(productRequestItems)
        .values(
          dto.items.map((item) => ({
            id: randomUUID(),
            requestId: id,
            itemName: item.item_name,
            quantity: Number(item.quantity.toFixed(2)),
            unit: item.unit,
            itemDetail: item.item_detail?.trim() || null,
          })),
        )
        .returning();

      const [updatedReq] = await tx
        .update(productRequests)
        .set({
          reason: nextReason,
          updatedAt: now,
        })
        .where(eq(productRequests.id, id))
        .returning();

      return { updated: updatedReq, items: insertedItems };
    });

    this.events.emit('requests');
    return toProductRequestDto(updated, items);
  }

  async markPurchased(
    id: string,
    dto: MarkPurchasedRequestDto,
    actor: PublicUser,
  ) {
    const now = new Date();
    const [existing] = await this.db
      .select()
      .from(productRequests)
      .where(eq(productRequests.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('ไม่พบคำขอสินค้า');
    }
    if (existing.status !== 'APPROVED') {
      throw new BadRequestException(
        'สามารถปิดเป็นจัดซื้อแล้วได้เฉพาะคำขอที่อนุมัติแล้วเท่านั้น',
      );
    }

    const nextNote =
      dto.admin_note?.trim() ||
      existing.adminNote ||
      `รับสินค้าเข้าคลังโดย ${actor.full_name}`;

    const [updated] = await this.db
      .update(productRequests)
      .set({
        status: 'PURCHASED',
        adminNote: nextNote,
        updatedAt: now,
      })
      .where(eq(productRequests.id, id))
      .returning();

    const items = await this.db
      .select()
      .from(productRequestItems)
      .where(eq(productRequestItems.requestId, id));

    if (updated.requesterId) {
      const summary = items
        .map((i) => `${i.itemName} (${i.quantity} ${i.unit})`)
        .join(', ');
      await this.notifications.notifyUser(updated.requesterId, {
        type: 'REQUEST_APPROVED',
        title: 'คำขอสินค้าจัดซื้อเรียบร้อยแล้ว',
        message: updated.adminNote
          ? `${summary} · หมายเหตุ: ${updated.adminNote}`
          : summary,
        referenceId: updated.id,
      });
    }

    this.events.emit('requests');
    return toProductRequestDto(updated, items);
  }

  async cancel(id: string, actor: PublicUser) {
    const [existing] = await this.db
      .select()
      .from(productRequests)
      .where(eq(productRequests.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('ไม่พบคำขอสินค้า');
    }

    const isAdmin = actor.role === 'ADMIN';
    const isStaffCancellingApproved =
      actor.role === 'STAFF' && existing.status === 'APPROVED';

    if (!isAdmin && !isStaffCancellingApproved && existing.requesterId !== actor.id) {
      throw new ForbiddenException('ไม่มีสิทธิ์ยกเลิกคำขอนี้');
    }
    if (!isAdmin && !isStaffCancellingApproved && existing.status !== 'PENDING') {
      throw new BadRequestException('สามารถยกเลิกได้เฉพาะคำขอที่รอตรวจสอบเท่านั้น');
    }
    if (existing.status === 'CANCELLED' || existing.status === 'PURCHASED') {
      throw new BadRequestException('ไม่สามารถยกเลิกคำขอในสถานะนี้ได้');
    }

    const now = new Date();
    const wasApproved = existing.status === 'APPROVED';
    const [updated] = await this.db
      .update(productRequests)
      .set({
        status: 'CANCELLED',
        adminNote: wasApproved
          ? `ยกเลิกการสั่งซื้อโดย ${actor.full_name} (ไม่ได้จัดซื้อในรอบนี้)`
          : existing.adminNote,
        updatedAt: now,
      })
      .where(eq(productRequests.id, id))
      .returning();

    const items = await this.db
      .select()
      .from(productRequestItems)
      .where(eq(productRequestItems.requestId, id));

    if (wasApproved && updated.requesterId && updated.requesterId !== actor.id) {
      const summary = items
        .map((i) => `${i.itemName} (${i.quantity} ${i.unit})`)
        .join(', ');
      await this.notifications.notifyUser(updated.requesterId, {
        type: 'REQUEST_REJECTED',
        title: 'ยกเลิกรายการสั่งซื้อสินค้า',
        message: `${summary} · ไม่ได้จัดซื้อในรอบนี้`,
        referenceId: updated.id,
      });
    }

    this.events.emit('requests');
    return toProductRequestDto(updated, items);
  }
}
