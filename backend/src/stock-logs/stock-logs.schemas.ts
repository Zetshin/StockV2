import { z } from 'zod';

export const listStockLogsQuerySchema = z.object({
  start: z.string().datetime().optional(),
  end: z.string().datetime().optional(),
  since: z.string().datetime().optional(),
  user_id: z.string().min(1).optional(),
  product_id: z.string().min(1).optional(),
  action_type: z
    .enum([
      'UPDATE_QTY',
      'UPDATE_STATUS',
      'ADD_PRODUCT',
      'EDIT_PRODUCT',
      'DELETE_PRODUCT',
    ])
    .optional(),
  limit: z.coerce.number().int().min(1).max(10000).default(1000),
});

export type ListStockLogsQuery = z.infer<typeof listStockLogsQuerySchema>;

export const myStockLogsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
});

export type MyStockLogsQuery = z.infer<typeof myStockLogsQuerySchema>;

export const deleteStockLogsQuerySchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
});

export type DeleteStockLogsQuery = z.infer<typeof deleteStockLogsQuerySchema>;
