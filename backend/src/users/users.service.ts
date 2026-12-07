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

    if (target.role === 'ADMIN' && dto.role === 'STAFF') {
      if (currentUserId === id) {
        throw new BadRequestException(
          'ไม่สามารถลดสิทธิ์บัญชีที่กำลังใช้งานอยู่ได้',
        );
      }
      const adminCount = await this.repo.countAdmins();
      if (adminCount <= 1) {
        throw new BadRequestException(
          'ต้องมีผู้ดูแลระบบอย่างน้อย 1 บัญชีในระบบ',
        );
      }
    }

    const updated = await this.repo.updateById(id, {
      fullName: dto.full_name,
      role: dto.role,
    });
    this.events.emit('users');
    return updated;
  }

  async setPassword(id: string, password: string): Promise<{ ok: true }> {
    const passwordHash = await this.passwordHasher.hash(password);
    await this.repo.updatePasswordHash(id, passwordHash);
    this.revocations.revoke(id);
    this.events.emit('users');
    return { ok: true };
  }

  async delete(currentUserId: string, id: string): Promise<void> {
    if (currentUserId === id) {
      throw new BadRequestException('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้');
    }
    await this.repo.deleteById(id);
    this.revocations.revoke(id);
    this.events.emit('users');
  }
}
