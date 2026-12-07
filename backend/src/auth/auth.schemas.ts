import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้').max(50),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน').max(256),
});

export type LoginDto = z.infer<typeof loginSchema>;

const DATA_IMAGE_URL_PATTERN =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const HTTP_IMAGE_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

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
    avatar_url: z
      .string()
      .trim()
      .max(300_000, 'ขนาดรูปโปรไฟล์ใหญ่เกินไป')
      .refine(
        (val) =>
          DATA_IMAGE_URL_PATTERN.test(val) || HTTP_IMAGE_URL_PATTERN.test(val),
        'รูปแบบรูปโปรไฟล์ไม่ถูกต้อง',
      )
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      data.full_name !== undefined ||
      data.password !== undefined ||
      data.avatar_url !== undefined,
    { message: 'กรุณาระบุข้อมูลที่ต้องการแก้ไข' },
  );

export type UpdateMyProfileDto = z.infer<typeof updateMyProfileSchema>;
