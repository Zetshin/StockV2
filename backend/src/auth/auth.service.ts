import {
  Injectable,
  Logger,
  UnauthorizedException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { PublicUser } from '../db/mappers.js';
import { EventsService } from '../events/events.service.js';
import { StreamRevocations } from '../events/stream-revocations.service.js';
import { UsersRepository } from '../users/users.repository.js';
import type { UpdateMyProfileDto } from './auth.schemas.js';

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly config: ConfigService,
    private readonly events: EventsService,
    private readonly revocations: StreamRevocations,
  ) {}

  async onApplicationBootstrap() {
    const existing = await this.users.countAll();
    if (existing > 0) return;

    const adminUsername =
      this.config.get<string>('SEED_ADMIN_USERNAME') ?? 'admin';
    const adminPassword =
      this.config.get<string>('SEED_ADMIN_PASSWORD') ?? 'admin1234';
    const adminName = this.config.get<string>('SEED_ADMIN_NAME') ?? 'แอดมิน';

    const staffUsername =
      this.config.get<string>('SEED_STAFF_USERNAME') ?? 'staff';
    const staffPassword =
      this.config.get<string>('SEED_STAFF_PASSWORD') ?? 'staff1234';
    const staffName = this.config.get<string>('SEED_STAFF_NAME') ?? 'พนักงาน';

    const [adminHash, staffHash] = await Promise.all([
      this.passwordHasher.hash(adminPassword),
      this.passwordHasher.hash(staffPassword),
    ]);

    await this.users.create({
      username: adminUsername,
      passwordHash: adminHash,
      fullName: adminName,
      role: 'ADMIN',
    });
    await this.users.create({
      username: staffUsername,
      passwordHash: staffHash,
      fullName: staffName,
      role: 'STAFF',
    });

    this.logger.log(
      'Seeded initial admin and staff accounts (users table was empty)',
    );
  }

  /** Always runs PasswordHasher.verify() so unknown usernames do not respond faster. */
  async verify(username: string, password: string): Promise<PublicUser | null> {
    const found = await this.users.findCredentials(username);
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found) return null;

    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      const nextHash = await this.passwordHasher.hash(password);
      await this.users.updatePasswordHash(found.user.id, nextHash);
    }
    return found.user;
  }

  async login(username: string, password: string) {
    const user = await this.verify(username, password);
    if (!user) {
      throw new UnauthorizedException('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    }
    const { accessToken, expiresIn } = await this.tokens.issue(user.id, {
      method: 'password',
    });
    return { accessToken, expiresIn, user };
  }

  async updateProfile(
    userId: string,
    dto: UpdateMyProfileDto,
  ): Promise<PublicUser> {
    const passwordHash = dto.password
      ? await this.passwordHasher.hash(dto.password)
      : undefined;
    const updated = await this.users.updateProfile(userId, {
      fullName: dto.full_name,
      passwordHash,
    });
    this.events.emit('users');
    return updated;
  }

  logout(userId: string) {
    this.revocations.revoke(userId);
  }
}
