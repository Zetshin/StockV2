import { z } from 'zod';

export const requestItemInputSchema = z.object({
  item_name: z.string().trim().min(1, 'กรุณากรอกชื่อสินค้า').max(150),
  quantity: z.coerce.number().positive('จำนวนต้องมากกว่า 0'),
  unit: z.string().trim().min(1, 'กรุณากรอกหน่วยนับ').max(30),
  item_detail: z.string().trim().max(500).nullable().optional(),
});

export const createProductRequestSchema = z.object({
  reason: z.string().trim().min(1, 'กรุณาระบุเหตุผลการขอสินค้า').max(150),
  note: z.string().trim().max(1000).nullable().optional(),
  items: z
    .array(requestItemInputSchema)
    .min(1, 'กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการ'),
});

export type CreateProductRequestDto = z.infer<
  typeof createProductRequestSchema
>;

export const itemReviewDecisionSchema = z.object({
  id: z.string().trim().min(1),
  status: z.enum(['APPROVED', 'REJECTED']),
  review_note: z.string().trim().max(500).nullable().optional(),
});

export type ItemReviewDecisionDto = z.infer<typeof itemReviewDecisionSchema>;

export const reviewProductRequestSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'PURCHASED']),
  admin_note: z.string().trim().max(1000).nullable().optional(),
  item_decisions: z.array(itemReviewDecisionSchema).optional(),
});

export type ReviewProductRequestDto = z.infer<
  typeof reviewProductRequestSchema
>;

export const updateProductRequestItemsSchema = z.object({
  items: z
    .array(requestItemInputSchema)
    .min(1, 'ต้องมีรายการสินค้าอย่างน้อย 1 รายการ'),
});

export type UpdateProductRequestItemsDto = z.infer<
  typeof updateProductRequestItemsSchema
>;

export const markPurchasedRequestSchema = z.object({
  admin_note: z.string().trim().max(1000).nullable().optional(),
});

export type MarkPurchasedRequestDto = z.infer<
  typeof markPurchasedRequestSchema
>;

export const listProductRequestsQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'])
    .optional(),
});

export type ListProductRequestsQuery = z.infer<
  typeof listProductRequestsQuerySchema
>;
