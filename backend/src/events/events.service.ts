import { Injectable, type BeforeApplicationShutdown } from '@nestjs/common';
import { Subject } from 'rxjs';

export type LiveTopic =
  | 'products'
  | 'users'
  | 'logs'
  | 'requests'
  | 'notifications';

export interface LiveChangeEvent {
  topic: LiveTopic;
  at: string;
}

@Injectable()
export class EventsService implements BeforeApplicationShutdown {
  private readonly changes$ = new Subject<LiveChangeEvent>();

  emit(topic: LiveTopic) {
    if (!this.changes$.closed) {
      this.changes$.next({ topic, at: new Date().toISOString() });
    }
  }

  stream() {
    return this.changes$.asObservable();
  }

  beforeApplicationShutdown() {
    this.changes$.complete();
  }
}
