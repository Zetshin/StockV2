import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentSession,
  CurrentUser,
  Public,
  type JwtClaims,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { Request } from 'express';
import type { PublicUser } from '../db/mappers.js';
import {
  loginSchema,
  updateMyProfileSchema,
  type LoginDto,
  type UpdateMyProfileDto,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import {
  extractClientIp,
  LoginRateLimitGuard,
} from './login-rate-limit.guard.js';
import { LoginRateLimiter } from './login-rate-limiter.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly loginRateLimiter: LoginRateLimiter,
  ) {}

  @Post('login')
  @Public()
  @UseGuards(LoginRateLimitGuard)
  @HttpCode(200)
  async login(
    @Req() req: Request,
    @Body({ schema: loginSchema }) body: LoginDto,
  ) {
    const result = await this.auth.login(body.username, body.password);
    this.loginRateLimiter.resetAccount(extractClientIp(req), body.username);
    return result;
  }

  @Get('me')
  @Can.Anyone()
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization')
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
  async logout(
    @CurrentUser('id') userId: string,
    @CurrentSession() session: JwtClaims | null,
  ) {
    const tokenVersion =
      typeof session?.ver === 'number' ? session.ver : undefined;
    await this.auth.logout(userId, tokenVersion);
  }
}
