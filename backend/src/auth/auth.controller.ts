import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';
import {
  loginSchema,
  updateMyProfileSchema,
  type LoginDto,
  type UpdateMyProfileDto,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginDto) {
    return this.auth.login(body.username, body.password);
  }

  @Get('me')
  @Can.Anyone()
  me(@CurrentUser() user: PublicUser) {
    return user;
  }

  @Patch('me')
  @Can.Anyone()
  updateMe(
    @CurrentUser('id') userId: string,
    @Body({ schema: updateMyProfileSchema }) body: UpdateMyProfileDto,
  ) {
    return this.auth.updateProfile(userId, body);
  }

  @Post('logout')
  @Can.Anyone()
  @HttpCode(204)
  logout(@CurrentUser('id') userId: string) {
    this.auth.logout(userId);
  }
}
