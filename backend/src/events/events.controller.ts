import { Controller, type MessageEvent, Sse } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { map, startWith, takeUntil, type Observable } from 'rxjs';
import type { PublicUser } from '../db/mappers.js';
import { EventsService } from './events.service.js';
import { StreamRevocations } from './stream-revocations.service.js';

@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly revocations: StreamRevocations,
  ) {}

  @Sse()
  @Can.Anyone()
  stream(@CurrentUser() user: PublicUser): Observable<MessageEvent> {
    return this.events.stream().pipe(
      map((e): MessageEvent => ({ type: 'change', data: e })),
      startWith({ type: 'ready', data: { userId: user.id } }),
      takeUntil(this.revocations.until(user.id)),
    );
  }
}
