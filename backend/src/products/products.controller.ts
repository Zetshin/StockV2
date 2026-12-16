import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';
import { ProductsPolicy } from './products.policy.js';
import {
  bulkCreateProductsSchema,
  bulkDeleteProductsSchema,
  createProductSchema,
  updateProductSchema,
  type BulkCreateProductsDto,
  type BulkDeleteProductsDto,
  type CreateProductDto,
  type UpdateProductDto,
} from './products.schemas.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @Can(ProductsPolicy, 'view')
  list() {
    return this.products.list();
  }

  @Post()
  @Can(ProductsPolicy, 'create')
  create(
    @Body({ schema: createProductSchema }) body: CreateProductDto,
    @CurrentUser() user: PublicUser,
  ) {
    return this.products.create(body, user);
  }

  @Post('bulk')
  @Can(ProductsPolicy, 'create')
  createBulk(
    @Body({ schema: bulkCreateProductsSchema }) body: BulkCreateProductsDto,
    @CurrentUser() user: PublicUser,
  ) {
    return this.products.createBulk(body.items, user);
  }

  @Post('bulk-delete')
  @Can(ProductsPolicy, 'bulkRemove')
  @HttpCode(200)
  bulkRemove(
    @Body({ schema: bulkDeleteProductsSchema }) body: BulkDeleteProductsDto,
    @CurrentUser() user: PublicUser,
  ) {
    return this.products.removeBulk(body.ids, user);
  }

  @Patch(':id')
  @Can(ProductsPolicy, 'update')
  update(
    @Param('id') id: string,
    @Body({ schema: updateProductSchema }) body: UpdateProductDto,
    @CurrentUser() user: PublicUser,
  ) {
    return this.products.update(id, body, user);
  }

  @Delete(':id')
  @Can(ProductsPolicy, 'remove')
  @HttpCode(204)
  async remove(@Param('id') id: string, @CurrentUser() user: PublicUser) {
    await this.products.remove(id, user);
  }
}
