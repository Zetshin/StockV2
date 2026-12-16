import { z } from 'zod';

const DATA_IMAGE_URL_PATTERN =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const HTTP_IMAGE_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

const productImageUrlSchema = z
  .string()
  .trim()
  .max(400_000, 'ขนาดรูปสินค้าใหญ่เกินไป')
  .refine(
    (val) =>
      DATA_IMAGE_URL_PATTERN.test(val) || HTTP_IMAGE_URL_PATTERN.test(val),
    'รูปแบบรูปสินค้าไม่ถูกต้อง',
  )
  .nullable()
  .optional();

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
    image_url: productImageUrlSchema,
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
  image_url: productImageUrlSchema,
  note: z.string().trim().max(500).nullable().optional(),
});

export type UpdateProductDto = z.infer<typeof updateProductSchema>;

export const bulkCreateProductsSchema = z.object({
  items: z
    .array(createProductSchema)
    .min(1, 'กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ')
    .max(100, 'เพิ่มสินค้าได้สูงสุดครั้งละ 100 รายการ'),
});

export type BulkCreateProductsDto = z.infer<typeof bulkCreateProductsSchema>;

export const bulkDeleteProductsSchema = z.object({
  ids: z
    .array(z.string().trim().min(1))
    .min(1, 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ')
    .max(500, 'ลบได้สูงสุดครั้งละ 500 รายการ'),
});

export type BulkDeleteProductsDto = z.infer<typeof bulkDeleteProductsSchema>;
