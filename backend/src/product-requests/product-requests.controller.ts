import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';
import { ProductRequestsPolicy } from './product-requests.policy.js';
import {
  createProductRequestSchema,
  listProductRequestsQuerySchema,
  markPurchasedRequestSchema,
  reviewProductRequestSchema,
  updateProductRequestItemsSchema,
  type CreateProductRequestDto,
  type ListProductRequestsQuery,
  type MarkPurchasedRequestDto,
  type ReviewProductRequestDto,
  type UpdateProductRequestItemsDto,
} from './product-requests.schemas.js';
import { ProductRequestsService } from './product-requests.service.js';

@Controller('product-requests')
export class ProductRequestsController {
  constructor(private readonly requests: ProductRequestsService) {}

  @Get()
  @Can(ProductRequestsPolicy, 'readAll')
  listAll(
    @Query({ schema: listProductRequestsQuerySchema })
    query: ListProductRequestsQuery,
  ) {
    return this.requests.listAll(query);
  }

  @Get('mine')
  @Can(ProductRequestsPolicy, 'readMine')
  listMine(@CurrentUser('id') userId: string) {
    return this.requests.listMine(userId);
  }

  @Get('approved')
  @Can(ProductRequestsPolicy, 'readApproved')
  listApproved() {
    return this.requests.listApproved();
  }

  @Post()
  @Can(ProductRequestsPolicy, 'create')
  create(
    @Body({ schema: createProductRequestSchema }) body: CreateProductRequestDto,
    @CurrentUser() user: PublicUser,
  ) {
    return this.requests.create(body, user);
  }

  @Patch(':id/review')
  @Can(ProductRequestsPolicy, 'review')
  review(
    @Param('id') id: string,
    @Body({ schema: reviewProductRequestSchema }) body: ReviewProductRequestDto,
    @CurrentUser() admin: PublicUser,
  ) {
    return this.requests.review(id, body, admin);
  }

  @Patch(':id/items')
  @Can(ProductRequestsPolicy, 'updateItems')
  updateItems(
    @Param('id') id: string,
    @Body({ schema: updateProductRequestItemsSchema })
    body: UpdateProductRequestItemsDto,
  ) {
    return this.requests.updateItems(id, body);
  }

  @Patch(':id/purchase')
  @Can(ProductRequestsPolicy, 'markPurchased')
  markPurchased(
    @Param('id') id: string,
    @Body({ schema: markPurchasedRequestSchema })
    body: MarkPurchasedRequestDto,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.requests.markPurchased(id, body, actor);
  }

  @Patch(':id/cancel')
  @Can(ProductRequestsPolicy, 'cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: PublicUser) {
    return this.requests.cancel(id, user);
  }
}
