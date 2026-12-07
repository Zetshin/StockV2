import { Injectable, type BeforeApplicationShutdown } from '@nestjs/common';
import { Subject, filter } from 'rxjs';

@Injectable()
export class StreamRevocations implements BeforeApplicationShutdown {
  private readonly revoked$ = new Subject<string>();

  until(userId: string) {
    return this.revoked$.pipe(filter((id) => id === userId));
  }

  revoke(userId: string) {
    if (!this.revoked$.closed) {
      this.revoked$.next(userId);
    }
  }

  beforeApplicationShutdown() {
    this.revoked$.complete();
  }
}
