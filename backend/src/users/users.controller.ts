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
import { UsersPolicy } from './users.policy.js';
import {
  createUserSchema,
  updatePasswordSchema,
  updateUserSchema,
  type CreateUserDto,
  type UpdatePasswordDto,
  type UpdateUserDto,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Can(UsersPolicy, 'manage')
  list() {
    return this.users.list();
  }

  @Post()
  @Can(UsersPolicy, 'manage')
  create(@Body({ schema: createUserSchema }) body: CreateUserDto) {
    return this.users.create(body);
  }

  @Patch(':id')
  @Can(UsersPolicy, 'manage')
  update(
    @CurrentUser() user: PublicUser,
    @Param('id') id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserDto,
  ) {
    return this.users.update(user.id, id, body);
  }

  @Patch(':id/password')
  @Can(UsersPolicy, 'manage')
  setPassword(
    @Param('id') id: string,
    @Body({ schema: updatePasswordSchema }) body: UpdatePasswordDto,
  ) {
    return this.users.setPassword(id, body.password);
  }

  @Delete(':id')
  @Can(UsersPolicy, 'manage')
  @HttpCode(204)
  async remove(@CurrentUser() user: PublicUser, @Param('id') id: string) {
    await this.users.delete(user.id, id);
  }
}
