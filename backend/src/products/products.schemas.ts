import { z } from 'zod';

export const createProductSchema = z
  .object({
    name: z.string().trim().min(1, 'กรุณากรอกชื่อสินค้า').max(150),
    category: z.string().trim().max(60).nullable().optional(),
    count_method: z.enum(['QUANTITY', 'STATUS']).default('QUANTITY'),
    current_qty: z.coerce.number().min(0).nullable().optional(),
    min_qty: z.coerce.number().min(0).nullable().optional(),
    unit: z.string().trim().max(30).nullable().optional(),
    current_status: z
      .enum(['NORMAL', 'LOW', 'OUT_OF_STOCK'])
      .nullable()
      .optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.count_method === 'QUANTITY' &&
      (!val.unit || val.unit.trim().length === 0)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['unit'],
        message: 'กรุณากรอกหน่วยนับสำหรับสินค้าที่นับเป็นจำนวน',
      });
    }
  });

export type CreateProductDto = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  category: z.string().trim().max(60).nullable().optional(),
  count_method: z.enum(['QUANTITY', 'STATUS']).optional(),
  current_qty: z.coerce.number().min(0).nullable().optional(),
  min_qty: z.coerce.number().min(0).nullable().optional(),
  unit: z.string().trim().max(30).nullable().optional(),
  current_status: z
    .enum(['NORMAL', 'LOW', 'OUT_OF_STOCK'])
    .nullable()
    .optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export type UpdateProductDto = z.infer<typeof updateProductSchema>;
