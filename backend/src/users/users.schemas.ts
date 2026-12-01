import { z } from 'zod';

export const createUserSchema = z.object({
  username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้').max(50),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(256),
  full_name: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้งาน').max(120),
  role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;

export const updatePasswordSchema = z.object({
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(256),
});

export type UpdatePasswordDto = z.infer<typeof updatePasswordSchema>;
