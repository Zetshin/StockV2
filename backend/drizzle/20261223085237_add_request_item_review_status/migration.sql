ALTER TABLE "product_request_items" ADD COLUMN "status" text DEFAULT 'PENDING' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_request_items" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "product_request_items" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "product_request_items" AS i
SET "status" = 'APPROVED'
FROM "product_requests" AS r
WHERE i."request_id" = r."id" AND r."status" IN ('APPROVED', 'PURCHASED');--> statement-breakpoint
UPDATE "product_request_items" AS i
SET "status" = 'REJECTED'
FROM "product_requests" AS r
WHERE i."request_id" = r."id" AND r."status" = 'REJECTED';