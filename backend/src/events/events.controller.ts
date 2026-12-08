import { Controller, Header, type MessageEvent, Sse } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  interval,
  map,
  merge,
  startWith,
  takeUntil,
  type Observable,
} from 'rxjs';
import type { PublicUser } from '../db/mappers.js';
import { EventsService } from './events.service.js';
import { StreamRevocations } from './stream-revocations.service.js';

const SSE_HEARTBEAT_MS = 25_000;

@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly revocations: StreamRevocations,
  ) {}

  @Sse()
  @Can.Anyone()
  @Header('Cache-Control', 'no-cache, no-transform')
  @Header('X-Accel-Buffering', 'no')
  stream(@CurrentUser() user: PublicUser): Observable<MessageEvent> {
    const changes$ = this.events
      .stream()
      .pipe(map((e): MessageEvent => ({ type: 'change', data: e })));

    const heartbeat$ = interval(SSE_HEARTBEAT_MS).pipe(
      map((): MessageEvent => ({
        type: 'ping',
        data: { at: new Date().toISOString() },
      })),
    );

    return merge(changes$, heartbeat$).pipe(
      startWith({ type: 'ready', data: { userId: user.id } }),
      takeUntil(this.revocations.until(user.id)),
      takeUntil(this.events.closing()),
    );
  }
}
