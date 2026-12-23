import { Injectable, type BeforeApplicationShutdown } from '@nestjs/common';
import { Subject, filter, type Observable } from 'rxjs';

export type SessionRevocationReason =
  | 'session_replaced'
  | 'logged_out'
  | 'password_changed'
  | 'password_reset'
  | 'account_disabled'
  | 'account_deleted';

export interface StreamRevocationEvent {
  userId: string;
  /** Revokes sessions with token version strictly less than this value. Omit to revoke all versions. */
  belowVersion?: number;
  reason: SessionRevocationReason;
  message: string;
  /** When true, SSE sends a `session_revoked` event to the client before closing the stream. */
  notifyClient: boolean;
}

export interface RevokeOptions {
  belowVersion?: number;
  reason?: SessionRevocationReason;
  notifyClient?: boolean;
}

const REVOCATION_MESSAGES: Record<SessionRevocationReason, string> = {
  session_replaced:
    'บัญชีนี้มีการเข้าสู่ระบบจากอุปกรณ์หรือหน้าต่างอื่นแล้ว กรุณาเข้าสู่ระบบใหม่',
  logged_out: 'ออกจากระบบแล้ว กรุณาเข้าสู่ระบบใหม่',
  password_changed: 'รหัสผ่านถูกเปลี่ยนแล้ว กรุณาเข้าสู่ระบบใหม่',
  password_reset:
    'รหัสผ่านของคุณถูกเปลี่ยนโดยผู้ดูแลระบบ กรุณาเข้าสู่ระบบใหม่',
  account_disabled: 'บัญชีนี้ถูกปิดการใช้งานแล้ว กรุณาติดต่อผู้ดูแลระบบ',
  account_deleted: 'ไม่พบบัญชีผู้ใช้งานนี้ในระบบ กรุณาเข้าสู่ระบบใหม่',
};

export function getRevocationMessage(reason: SessionRevocationReason): string {
  return REVOCATION_MESSAGES[reason];
}

@Injectable()
export class StreamRevocations implements BeforeApplicationShutdown {
  private readonly revoked$ = new Subject<StreamRevocationEvent>();
  private readonly latestByUser = new Map<string, StreamRevocationEvent>();

  forSession(
    userId: string,
    tokenVersion: number,
  ): Observable<StreamRevocationEvent> {
    return this.revoked$.pipe(
      filter(
        (event) =>
          event.userId === userId &&
          (event.belowVersion === undefined ||
            tokenVersion < event.belowVersion),
      ),
    );
  }

  getRevocationFor(
    userId: string,
    tokenVersion: number,
  ): StreamRevocationEvent | null {
    const latest = this.latestByUser.get(userId);
    if (!latest) return null;
    if (
      latest.belowVersion !== undefined &&
      tokenVersion >= latest.belowVersion
    ) {
      return null;
    }
    return latest;
  }

  revoke(userId: string, options: RevokeOptions = {}) {
    const reason = options.reason ?? 'logged_out';
    const event: StreamRevocationEvent = {
      userId,
      belowVersion: options.belowVersion,
      reason,
      message: getRevocationMessage(reason),
      notifyClient: options.notifyClient ?? reason !== 'password_changed',
    };

    const prev = this.latestByUser.get(userId);
    const isStaleVersionEvent =
      prev !== undefined &&
      prev.belowVersion !== undefined &&
      event.belowVersion !== undefined &&
      event.belowVersion < prev.belowVersion;

    if (reason === 'account_deleted') {
      this.latestByUser.delete(userId);
    } else if (!isStaleVersionEvent) {
      this.latestByUser.set(userId, event);
    }

    if (!this.revoked$.closed) {
      this.revoked$.next(event);
    }
  }

  beforeApplicationShutdown() {
    this.latestByUser.clear();
    this.revoked$.complete();
  }
}
