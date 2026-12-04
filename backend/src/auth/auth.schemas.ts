import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้').max(50),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน').max(256),
});

export type LoginDto = z.infer<typeof loginSchema>;

export const updateMyProfileSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(1, 'กรุณากรอกชื่อผู้ใช้งาน')
      .max(120)
      .optional(),
    password: z
      .string()
      .min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร')
      .max(256)
      .optional(),
  })
  .refine(
    (data) => data.full_name !== undefined || data.password !== undefined,
    { message: 'กรุณาระบุข้อมูลที่ต้องการแก้ไข' },
  );

export type UpdateMyProfileDto = z.infer<typeof updateMyProfileSchema>;
