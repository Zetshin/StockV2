import { z } from 'zod';

export const createUserSchema = z.object({
  username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้').max(50),
  password: z.string().min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร').max(256),
  full_name: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้งาน').max(120),
  role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
  can_manage_stock: z.boolean().default(false),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    full_name: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้งาน').max(120).optional(),
    role: z.enum(['ADMIN', 'STAFF']).optional(),
    can_manage_stock: z.boolean().optional(),
    is_active: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.full_name !== undefined ||
      data.role !== undefined ||
      data.can_manage_stock !== undefined ||
      data.is_active !== undefined,
    {
      message: 'กรุณาระบุข้อมูลที่ต้องการแก้ไข',
    },
  );

export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const updatePasswordSchema = z.object({
  password: z.string().min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร').max(256),
});

export type UpdatePasswordDto = z.infer<typeof updatePasswordSchema>;
