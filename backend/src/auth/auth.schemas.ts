import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้').max(50),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน').max(256),
});

export type LoginDto = z.infer<typeof loginSchema>;
