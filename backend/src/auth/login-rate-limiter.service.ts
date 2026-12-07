import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env.js';

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

const MAX_TRACKED_KEYS = 2_000;

@Injectable()
export class LoginRateLimiter {
  private readonly maxAttempts: number;
  private readonly ipMaxAttempts: number;
  private readonly windowMs: number;
  private readonly attempts = new Map<string, number[]>();

  constructor(config: ConfigService<AppEnv, true>) {
    this.maxAttempts = config.get('LOGIN_RATE_LIMIT_MAX', { infer: true });
    this.ipMaxAttempts = this.maxAttempts * 3;
    this.windowMs = config.get('LOGIN_RATE_LIMIT_WINDOW_MS', { infer: true });
  }

  consume(
    ip: string,
    username: string,
    now = Date.now(),
  ): RateLimitDecision {
    const cleanIp = ip.trim() || 'unknown';
    const cleanUser = username.trim().toLowerCase();
    const ipKey = `ip:${cleanIp}`;
    const acctKey = cleanUser ? `acct:${cleanIp}:${cleanUser}` : null;

    if (this.attempts.size > MAX_TRACKED_KEYS) {
      this.pruneStaleBuckets(now);
    }

    const ipTimestamps = this.pruneBucket(ipKey, now);
    if (ipTimestamps.length >= this.ipMaxAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: this.computeRetryAfter(ipTimestamps[0], now),
      };
    }

    if (acctKey) {
      const acctTimestamps = this.pruneBucket(acctKey, now);
      if (acctTimestamps.length >= this.maxAttempts) {
        return {
          allowed: false,
          retryAfterSeconds: this.computeRetryAfter(acctTimestamps[0], now),
        };
      }
      acctTimestamps.push(now);
      this.attempts.set(acctKey, acctTimestamps);
    }

    ipTimestamps.push(now);
    this.attempts.set(ipKey, ipTimestamps);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  resetAccount(ip: string, username: string): void {
    const cleanIp = ip.trim() || 'unknown';
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) return;
    this.attempts.delete(`acct:${cleanIp}:${cleanUser}`);
  }

  clearAll(): void {
    this.attempts.clear();
  }

  private pruneBucket(key: string, now: number): number[] {
    const cutoff = now - this.windowMs;
    const existing = this.attempts.get(key);
    if (!existing) return [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      this.attempts.delete(key);
    } else if (active.length !== existing.length) {
      this.attempts.set(key, active);
    }
    return active;
  }

  private pruneStaleBuckets(now: number): void {
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.attempts.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.attempts.delete(key);
      } else {
        this.attempts.set(key, active);
      }
    }
  }

  private computeRetryAfter(oldestTimestamp: number, now: number): number {
    const remainingMs = oldestTimestamp + this.windowMs - now;
    return Math.max(1, Math.ceil(remainingMs / 1000));
  }
}

