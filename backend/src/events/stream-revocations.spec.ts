import type { MessageEvent } from '@nestjs/common';
import type { JwtClaims } from '@nestjs/authentication';
import { firstValueFrom, toArray } from 'rxjs';
import type { PublicUser } from '../db/mappers.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { StreamRevocations } from './stream-revocations.service.js';

const sampleUser: PublicUser = {
  id: 'user-1',
  username: 'admin',
  full_name: 'แอดมิน',
  role: 'ADMIN',
  can_manage_stock: false,
  is_active: true,
  avatar_url: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe('StreamRevocations & EventsController single-session SSE', () => {
  it('only revokes streams older than belowVersion and never downgrades latest revocation', () => {
    const revocations = new StreamRevocations();
    const receivedV1: string[] = [];
    const receivedV2: string[] = [];

    const sub1 = revocations
      .forSession('user-1', 1)
      .subscribe((e) => receivedV1.push(e.reason));
    const sub2 = revocations
      .forSession('user-1', 2)
      .subscribe((e) => receivedV2.push(e.reason));

    revocations.revoke('user-1', {
      belowVersion: 2,
      reason: 'session_replaced',
    });

    expect(receivedV1).toEqual(['session_replaced']);
    expect(receivedV2).toEqual([]);
    expect(revocations.getRevocationFor('user-1', 1)?.reason).toBe(
      'session_replaced',
    );
    expect(revocations.getRevocationFor('user-1', 2)).toBeNull();

    // Out-of-order stale revocation (belowVersion: 2 after belowVersion: 3) must not downgrade latest
    revocations.revoke('user-1', {
      belowVersion: 3,
      reason: 'logged_out',
    });
    revocations.revoke('user-1', {
      belowVersion: 2,
      reason: 'session_replaced',
    });
    expect(revocations.getRevocationFor('user-1', 2)?.reason).toBe(
      'logged_out',
    );
    expect(revocations.getRevocationFor('user-1', 3)).toBeNull();

    sub1.unsubscribe();
    sub2.unsubscribe();
    revocations.beforeApplicationShutdown();
  });

  it('pushes session_revoked event and completes old SSE stream when another login replaces it', async () => {
    const events = new EventsService();
    const revocations = new StreamRevocations();
    const controller = new EventsController(events, revocations);

    const oldStream$ = controller.stream(sampleUser, {
      sub: sampleUser.id,
      ver: 1,
    } as JwtClaims);

    const collectedPromise = firstValueFrom(oldStream$.pipe(toArray()));

    revocations.revoke(sampleUser.id, {
      belowVersion: 2,
      reason: 'session_replaced',
    });

    const messages: MessageEvent[] = await collectedPromise;
    expect(messages.map((m) => m.type)).toEqual(['ready', 'session_revoked']);
    expect(messages[1].data).toMatchObject({
      reason: 'session_replaced',
    });

    // Stream with the new version stays alive until shutdown
    const newStreamEvents: MessageEvent[] = [];
    const sub = controller
      .stream(sampleUser, { sub: sampleUser.id, ver: 2 } as JwtClaims)
      .subscribe((m) => newStreamEvents.push(m));

    expect(newStreamEvents.map((m) => m.type)).toEqual(['ready']);
    events.emit('products');
    expect(newStreamEvents.map((m) => m.type)).toEqual(['ready', 'change']);

    sub.unsubscribe();
    events.beforeApplicationShutdown();
    revocations.beforeApplicationShutdown();
  });

  it('closes old stream silently without session_revoked on self password change', async () => {
    const events = new EventsService();
    const revocations = new StreamRevocations();
    const controller = new EventsController(events, revocations);

    const stream$ = controller.stream(sampleUser, {
      sub: sampleUser.id,
      ver: 1,
    } as JwtClaims);

    const collectedPromise = firstValueFrom(stream$.pipe(toArray()));

    revocations.revoke(sampleUser.id, {
      belowVersion: 2,
      reason: 'password_changed',
      notifyClient: false,
    });

    const messages = await collectedPromise;
    expect(messages.map((m) => m.type)).toEqual(['ready']);

    events.beforeApplicationShutdown();
    revocations.beforeApplicationShutdown();
  });

  it('immediately notifies and closes if SSE subscribes right after session was replaced', async () => {
    const events = new EventsService();
    const revocations = new StreamRevocations();
    const controller = new EventsController(events, revocations);

    revocations.revoke(sampleUser.id, {
      belowVersion: 2,
      reason: 'session_replaced',
    });

    const messages = await firstValueFrom(
      controller
        .stream(sampleUser, { sub: sampleUser.id, ver: 1 } as JwtClaims)
        .pipe(toArray()),
    );
    expect(messages.map((m) => m.type)).toEqual(['session_revoked']);
    expect(messages[0].data).toMatchObject({ reason: 'session_replaced' });

    events.beforeApplicationShutdown();
    revocations.beforeApplicationShutdown();
  });
});
