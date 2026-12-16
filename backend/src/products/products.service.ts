import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq, inArray } from 'drizzle-orm';
import { computeStockStatus } from '../common/stock-status.js';
import type { Database } from '../db/database.js';
import { toProductDto, type PublicUser } from '../db/mappers.js';
import {
  products,
  stockLogs,
  type CountMethod,
  type ProductRow,
  type StockActionType,
  type StockStatus,
} from '../db/schema.js';
import { EventsService } from '../events/events.service.js';
import {
  NotificationsService,
  type CreateNotificationInput,
} from '../notifications/notifications.service.js';
import type { CreateProductDto, UpdateProductDto } from './products.schemas.js';

const MODE_LABEL: Record<CountMethod, string> = {
  QUANTITY: 'นับเป็นจำนวน',
  STATUS: 'นับเป็นสถานะ',
};

function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildEditDetails(before: ProductRow, after: ProductRow): string[] {
  const changes: string[] = [];
  if (before.name !== after.name) {
    changes.push(`ชื่อ: ${before.name} → ${after.name}`);
  }
  if ((before.category ?? '') !== (after.category ?? '')) {
    changes.push(
      `หมวด: ${before.category || 'ไม่ระบุ'} → ${after.category || 'ไม่ระบุ'}`,
    );
  }
  if ((before.unit ?? '') !== (after.unit ?? '')) {
    changes.push(`หน่วย: ${before.unit || 'ไม่ระบุ'} → ${after.unit || 'ไม่ระบุ'}`);
  }
  if (before.countMethod !== after.countMethod) {
    changes.push(
      `วิธีนับ: ${MODE_LABEL[before.countMethod]} → ${MODE_LABEL[after.countMethod]}`,
    );
  }
  if ((before.minQty ?? null) !== (after.minQty ?? null)) {
    const unitSuffix = after.unit ? ` ${after.unit}` : '';
    changes.push(
      `ขั้นต่ำ: ${before.minQty ?? '-'} → ${after.minQty ?? '-'}${unitSuffix}`,
    );
  }
  if ((before.imageUrl ?? null) !== (after.imageUrl ?? null)) {
    changes.push(after.imageUrl ? 'อัปเดตรูปสินค้า' : 'ลบรูปสินค้า');
  }
  return changes;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  // ── Queries ─────────────────────────────────────────────────────────────────

  async list() {
    const rows = await this.db
      .select()
      .from(products)
      .orderBy(asc(products.name));
    return rows.map(toProductDto);
  }

  // ── Mutations ───────────────────────────────────────────────────────────────

  private prepareNewProduct(dto: CreateProductDto, now: Date) {
    const countMethod: CountMethod = dto.count_method;
    const unit =
      countMethod === 'QUANTITY' ? normalizeOptionalText(dto.unit) : null;
    if (countMethod === 'QUANTITY' && !unit) {
      throw new BadRequestException('กรุณากรอกหน่วยนับสำหรับสินค้าที่นับเป็นจำนวน');
    }

    const currentQty =
      countMethod === 'QUANTITY'
        ? Number((dto.current_qty ?? 0).toFixed(2))
        : null;
    const minQty =
      countMethod === 'QUANTITY' ? Number((dto.min_qty ?? 0).toFixed(2)) : null;
    const currentStatus: StockStatus =
      countMethod === 'STATUS'
        ? (dto.current_status ?? 'NORMAL')
        : computeStockStatus({
            countMethod,
            currentStatus: null,
            currentQty,
            minQty,
          });

    return {
      productValues: {
        id: randomUUID(),
        name: dto.name,
        category: normalizeOptionalText(dto.category),
        countMethod,
        currentQty,
        minQty,
        unit,
        currentStatus,
        imageUrl: normalizeOptionalText(dto.image_url),
        createdAt: now,
        updatedAt: now,
      },
      note: dto.note?.trim() || null,
    };
  }

  async create(dto: CreateProductDto, actor: PublicUser) {
    const now = new Date();
    const prepared = this.prepareNewProduct(dto, now);

    const created = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(products)
        .values(prepared.productValues)
        .returning();

      await tx.insert(stockLogs).values({
        id: randomUUID(),
        productId: row.id,
        productName: row.name,
        userId: actor.id,
        userName: actor.full_name,
        actionType: 'ADD_PRODUCT',
        previousQty: null,
        newQty: row.currentQty,
        previousStatus: null,
        newStatus: row.currentStatus,
        unit: row.unit,
        note: prepared.note,
        createdAt: now,
      });

      return row;
    });

    const effective = computeStockStatus(created);
    if (effective === 'LOW' || effective === 'OUT_OF_STOCK') {
      await this.notifyStockAlert(created, effective);
    }

    this.events.emit('products');
    this.events.emit('logs');
    return toProductDto(created);
  }

  async createBulk(items: CreateProductDto[], actor: PublicUser) {
    if (items.length === 0) {
      throw new BadRequestException('กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ');
    }

    const now = new Date();
    const preparedItems = items.map((dto) => this.prepareNewProduct(dto, now));

    const createdRows = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(products)
        .values(preparedItems.map((entry) => entry.productValues))
        .returning();

      const noteById = new Map<string, string | null>(
        preparedItems.map((entry) => [entry.productValues.id, entry.note]),
      );

      await tx.insert(stockLogs).values(
        inserted.map((row) => ({
          id: randomUUID(),
          productId: row.id,
          productName: row.name,
          userId: actor.id,
          userName: actor.full_name,
          actionType: 'ADD_PRODUCT' as const,
          previousQty: null,
          newQty: row.currentQty,
          previousStatus: null,
          newStatus: row.currentStatus,
          unit: row.unit,
          note: noteById.get(row.id) ?? null,
          createdAt: now,
        })),
      );

      return inserted;
    });

    const alerts: CreateNotificationInput[] = [];
    for (const row of createdRows) {
      const effective = computeStockStatus(row);
      if (effective === 'LOW' || effective === 'OUT_OF_STOCK') {
        alerts.push(this.buildStockAlertInput(row, effective));
      }
    }
    if (alerts.length > 0) {
      await this.notifications.notifyAdminsBatch(alerts);
    }

    this.events.emit('products');
    this.events.emit('logs');
    return createdRows.map(toProductDto);
  }

  async update(id: string, dto: UpdateProductDto, actor: PublicUser) {
    const now = new Date();
    const canEditConfig = actor.role === 'ADMIN' || actor.role === 'STAFF';

    const { before, after } = await this.db.transaction(async (tx) => {
      const [prev] = await tx
        .select()
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!prev) {
        throw new NotFoundException('ไม่พบสินค้า');
      }

      const nextCountMethod: CountMethod =
        canEditConfig && dto.count_method !== undefined
          ? dto.count_method
          : prev.countMethod;

      let nextQty = prev.currentQty;
      let nextMinQty = prev.minQty;
      let nextUnit = prev.unit;
      let nextStatus = prev.currentStatus;

      if (nextCountMethod === 'QUANTITY') {
        if (dto.unit !== undefined) {
          nextUnit = normalizeOptionalText(dto.unit);
        }
        if (!nextUnit) {
          throw new BadRequestException('กรุณากรอกหน่วยนับสำหรับสินค้าที่นับเป็นจำนวน');
        }

        if (dto.current_qty !== undefined) {
          nextQty =
            dto.current_qty === null ? 0 : Number(dto.current_qty.toFixed(2));
        } else if (prev.countMethod !== 'QUANTITY') {
          nextQty = 0;
        }
        if (canEditConfig && dto.min_qty !== undefined) {
          nextMinQty =
            dto.min_qty === null ? 0 : Number(dto.min_qty.toFixed(2));
        } else if (prev.countMethod !== 'QUANTITY') {
          nextMinQty = 0;
        }
        nextStatus = computeStockStatus({
          countMethod: 'QUANTITY',
          currentStatus: null,
          currentQty: nextQty,
          minQty: nextMinQty,
        });
      } else {
        nextQty = null;
        nextMinQty = null;
        nextUnit = null;
        if (dto.current_status !== undefined && dto.current_status !== null) {
          nextStatus = dto.current_status;
        } else if (prev.countMethod !== 'STATUS') {
          nextStatus = 'NORMAL';
        }
      }

      const patch: Partial<typeof products.$inferInsert> = {
        countMethod: nextCountMethod,
        currentQty: nextQty,
        minQty: nextMinQty,
        unit: nextUnit,
        currentStatus: nextStatus,
        updatedAt: now,
      };

      if (dto.name !== undefined) patch.name = dto.name;
      if (dto.category !== undefined) {
        patch.category = normalizeOptionalText(dto.category);
      }
      if (dto.image_url !== undefined) {
        patch.imageUrl = normalizeOptionalText(dto.image_url);
      }

      const [updated] = await tx
        .update(products)
        .set(patch)
        .where(eq(products.id, id))
        .returning();

      const noteText = dto.note?.trim() || null;
      const logEntries: Array<{
        actionType: StockActionType;
        previousQty: number | null;
        newQty: number | null;
        previousStatus: StockStatus | null;
        newStatus: StockStatus | null;
        note: string | null;
      }> = [];

      if (
        prev.countMethod === 'QUANTITY' &&
        updated.countMethod === 'QUANTITY' &&
        (prev.currentQty ?? 0) !== (updated.currentQty ?? 0)
      ) {
        logEntries.push({
          actionType: 'UPDATE_QTY',
          previousQty: prev.currentQty,
          newQty: updated.currentQty,
          previousStatus: prev.currentStatus,
          newStatus: updated.currentStatus,
          note: noteText,
        });
      }

      if (
        prev.countMethod === 'STATUS' &&
        updated.countMethod === 'STATUS' &&
        prev.currentStatus !== updated.currentStatus
      ) {
        logEntries.push({
          actionType: 'UPDATE_STATUS',
          previousQty: null,
          newQty: null,
          previousStatus: prev.currentStatus,
          newStatus: updated.currentStatus,
          note: noteText,
        });
      }

      const editDetails = buildEditDetails(prev, updated);
      if (editDetails.length > 0) {
        logEntries.push({
          actionType: 'EDIT_PRODUCT',
          previousQty: prev.currentQty,
          newQty: updated.currentQty,
          previousStatus: prev.currentStatus,
          newStatus: updated.currentStatus,
          note: noteText
            ? `${editDetails.join('\n')}\n${noteText}`
            : editDetails.join('\n'),
        });
      }

      for (const entry of logEntries) {
        await tx.insert(stockLogs).values({
          id: randomUUID(),
          productId: updated.id,
          productName: updated.name,
          userId: actor.id,
          userName: actor.full_name,
          actionType: entry.actionType,
          previousQty: entry.previousQty,
          newQty: entry.newQty,
          previousStatus: entry.previousStatus,
          newStatus: entry.newStatus,
          unit: updated.unit,
          note: entry.note,
          createdAt: now,
        });
      }

      return { before: prev, after: updated };
    });

    const prevStatus = computeStockStatus(before);
    const nextStatus = computeStockStatus(after);
    if (
      nextStatus !== prevStatus &&
      (nextStatus === 'LOW' || nextStatus === 'OUT_OF_STOCK')
    ) {
      await this.notifyStockAlert(after, nextStatus);
    }

    this.events.emit('products');
    this.events.emit('logs');
    return toProductDto(after);
  }

  async remove(id: string, actor: PublicUser): Promise<void> {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const [before] = await tx
        .select()
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!before) {
        throw new NotFoundException('ไม่พบสินค้า');
      }

      await tx.insert(stockLogs).values({
        id: randomUUID(),
        productId: null,
        productName: before.name,
        userId: actor.id,
        userName: actor.full_name,
        actionType: 'DELETE_PRODUCT',
        previousQty: before.currentQty,
        newQty: null,
        previousStatus: before.currentStatus,
        newStatus: null,
        unit: before.unit,
        note: null,
        createdAt: now,
      });

      await tx.delete(products).where(eq(products.id, id));
    });

    this.events.emit('products');
    this.events.emit('logs');
  }

  async removeBulk(
    ids: string[],
    actor: PublicUser,
  ): Promise<{ deleted: number }> {
    const uniqueIds = Array.from(new Set(ids));
    if (uniqueIds.length === 0) {
      return { deleted: 0 };
    }

    const now = new Date();
    const deleted = await this.db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(products)
        .where(inArray(products.id, uniqueIds));
      if (existing.length === 0) {
        return 0;
      }

      await tx.insert(stockLogs).values(
        existing.map((before) => ({
          id: randomUUID(),
          productId: null,
          productName: before.name,
          userId: actor.id,
          userName: actor.full_name,
          actionType: 'DELETE_PRODUCT' as const,
          previousQty: before.currentQty,
          newQty: null,
          previousStatus: before.currentStatus,
          newStatus: null,
          unit: before.unit,
          note: null,
          createdAt: now,
        })),
      );

      await tx.delete(products).where(
        inArray(
          products.id,
          existing.map((row) => row.id),
        ),
      );

      return existing.length;
    });

    if (deleted > 0) {
      this.events.emit('products');
      this.events.emit('logs');
    }
    return { deleted };
  }

  // ── Notifications ───────────────────────────────────────────────────────────

  private buildStockAlertInput(
    product: ProductRow,
    status: 'LOW' | 'OUT_OF_STOCK',
  ): CreateNotificationInput {
    const isOut = status === 'OUT_OF_STOCK';
    const unitSuffix = product.unit ? ` ${product.unit}` : '';
    const qtyDetail =
      product.countMethod === 'QUANTITY'
        ? `คงเหลือ ${product.currentQty ?? 0}${unitSuffix} (ขั้นต่ำ ${product.minQty ?? 0})`
        : isOut
          ? 'สถานะ: หมด'
          : 'สถานะ: ใกล้หมด';

    return {
      type: isOut ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      title: isOut ? `สินค้าหมด: ${product.name}` : `สินค้าใกล้หมด: ${product.name}`,
      message: qtyDetail,
      referenceId: product.id,
    };
  }

  private async notifyStockAlert(
    product: ProductRow,
    status: 'LOW' | 'OUT_OF_STOCK',
  ) {
    await this.notifications.notifyAdmins(
      this.buildStockAlertInput(product, status),
    );
  }
}
