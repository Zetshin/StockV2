import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { PublicUser } from '../db/mappers.js';
import { EventsService } from '../events/events.service.js';
import { StreamRevocations } from '../events/stream-revocations.service.js';
import { UsersRepository } from './users.repository.js';
import type { CreateUserDto, UpdateUserDto } from './users.schemas.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly events: EventsService,
    private readonly revocations: StreamRevocations,
  ) {}

  list(): Promise<PublicUser[]> {
    return this.repo.findAll();
  }

  async create(dto: CreateUserDto): Promise<PublicUser> {
    const passwordHash = await this.passwordHasher.hash(dto.password);
    const created = await this.repo.create({
      username: dto.username,
      passwordHash,
      fullName: dto.full_name,
      role: dto.role,
      canManageStock: dto.role === 'ADMIN' ? false : dto.can_manage_stock,
    });
    this.events.emit('users');
    return created;
  }

  async update(
    currentUserId: string,
    id: string,
    dto: UpdateUserDto,
  ): Promise<PublicUser> {
    const target = await this.repo.findById(id);
    if (!target) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }

    const nextRole = dto.role ?? target.role;
    const nextIsActive = dto.is_active ?? target.is_active;

    if (currentUserId === id) {
      if (target.role === 'ADMIN' && nextRole === 'STAFF') {
        throw new BadRequestException('ไม่สามารถลดสิทธิ์บัญชีที่กำลังใช้งานอยู่ได้');
      }
      if (dto.is_active === false) {
        throw new BadRequestException(
          'ไม่สามารถปิดการใช้งานบัญชีที่กำลังใช้งานอยู่ได้',
        );
      }
    }

    const losesActiveAdmin =
      target.role === 'ADMIN' &&
      target.is_active &&
      (nextRole !== 'ADMIN' || !nextIsActive);

    if (losesActiveAdmin) {
      const adminCount = await this.repo.countActiveAdmins();
      if (adminCount <= 1) {
        throw new BadRequestException(
          'ต้องมีผู้ดูแลระบบที่เปิดใช้งานอยู่อย่างน้อย 1 บัญชีในระบบ',
        );
      }
    }

    const nextCanManageStock =
      nextRole === 'ADMIN'
        ? false
        : (dto.can_manage_stock ?? target.can_manage_stock);

    const updated = await this.repo.updateById(id, {
      fullName: dto.full_name,
      role: dto.role,
      canManageStock: nextCanManageStock,
      isActive: dto.is_active,
    });
    if (dto.is_active === false) {
      this.revocations.revoke(id, { reason: 'account_disabled' });
    }
    this.events.emit('users');
    return updated;
  }

  async setPassword(id: string, password: string): Promise<{ ok: true }> {
    const passwordHash = await this.passwordHasher.hash(password);
    const nextVersion = await this.repo.updatePasswordHash(id, passwordHash);
    this.revocations.revoke(id, {
      belowVersion: nextVersion,
      reason: 'password_reset',
    });
    this.events.emit('users');
    return { ok: true };
  }

  async delete(currentUserId: string, id: string): Promise<void> {
    if (currentUserId === id) {
      throw new BadRequestException('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้');
    }
    const target = await this.repo.findById(id);
    if (!target) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }
    if (target.role === 'ADMIN' && target.is_active) {
      const adminCount = await this.repo.countActiveAdmins();
      if (adminCount <= 1) {
        throw new BadRequestException(
          'ต้องมีผู้ดูแลระบบที่เปิดใช้งานอยู่อย่างน้อย 1 บัญชีในระบบ',
        );
      }
    }
    await this.repo.deleteById(id);
    this.revocations.revoke(id, { reason: 'account_deleted' });
    this.events.emit('users');
  }
}
