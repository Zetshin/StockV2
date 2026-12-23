import { Controller, Header, type MessageEvent, Sse } from '@nestjs/common';
import {
  CurrentSession,
  CurrentUser,
  type JwtClaims,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  EMPTY,
  concatMap,
  interval,
  map,
  merge,
  of,
  startWith,
  takeUntil,
  takeWhile,
  type Observable,
} from 'rxjs';
import type { PublicUser } from '../db/mappers.js';
import { EventsService } from './events.service.js';
import {
  StreamRevocations,
  type StreamRevocationEvent,
} from './stream-revocations.service.js';

const SSE_HEARTBEAT_MS = 25_000;

interface RevokeStreamMarker {
  readonly __revoke: true;
  readonly event: StreamRevocationEvent;
}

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
  stream(
    @CurrentUser() user: PublicUser,
    @CurrentSession() session: JwtClaims | null,
  ): Observable<MessageEvent> {
    const tokenVersion = typeof session?.ver === 'number' ? session.ver : -1;

    const alreadyRevoked = this.revocations.getRevocationFor(
      user.id,
      tokenVersion,
    );
    if (alreadyRevoked) {
      if (!alreadyRevoked.notifyClient) return EMPTY;
      return of<MessageEvent>({
        type: 'session_revoked',
        data: {
          reason: alreadyRevoked.reason,
          message: alreadyRevoked.message,
        },
      });
    }

    const changes$ = this.events
      .stream()
      .pipe(map((e): MessageEvent => ({ type: 'change', data: e })));

    const heartbeat$ = interval(SSE_HEARTBEAT_MS).pipe(
      map(
        (): MessageEvent => ({
          type: 'ping',
          data: { at: new Date().toISOString() },
        }),
      ),
    );

    const live$ = merge(changes$, heartbeat$).pipe(
      startWith<MessageEvent>({ type: 'ready', data: { userId: user.id } }),
    );

    const revocation$ = this.revocations
      .forSession(user.id, tokenVersion)
      .pipe(
        map(
          (event): RevokeStreamMarker => ({
            __revoke: true,
            event,
          }),
        ),
      );

    return merge(live$, revocation$).pipe(
      takeWhile((item) => !('__revoke' in item), true),
      concatMap((item) => {
        if ('__revoke' in item) {
          if (!item.event.notifyClient) return EMPTY;
          return of<MessageEvent>({
            type: 'session_revoked',
            data: {
              reason: item.event.reason,
              message: item.event.message,
            },
          });
        }
        return of<MessageEvent>(item);
      }),
      takeUntil(this.events.closing()),
    );
  }
}
