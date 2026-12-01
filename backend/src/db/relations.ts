import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

export const relations = defineRelations(schema, (r) => ({
  users: {
    stockLogs: r.many.stockLogs(),
    submittedRequests: r.many.productRequests({ alias: 'requester' }),
    reviewedRequests: r.many.productRequests({ alias: 'reviewer' }),
    notifications: r.many.notifications(),
  },
  products: {
    stockLogs: r.many.stockLogs(),
  },
  stockLogs: {
    product: r.one.products({
      from: r.stockLogs.productId,
      to: r.products.id,
    }),
    user: r.one.users({
      from: r.stockLogs.userId,
      to: r.users.id,
    }),
  },
  productRequests: {
    requester: r.one.users({
      from: r.productRequests.requesterId,
      to: r.users.id,
      alias: 'requester',
    }),
    reviewer: r.one.users({
      from: r.productRequests.reviewedBy,
      to: r.users.id,
      alias: 'reviewer',
    }),
    items: r.many.productRequestItems(),
  },
  productRequestItems: {
    request: r.one.productRequests({
      from: r.productRequestItems.requestId,
      to: r.productRequests.id,
    }),
  },
  notifications: {
    recipient: r.one.users({
      from: r.notifications.recipientId,
      to: r.users.id,
    }),
  },
}));
