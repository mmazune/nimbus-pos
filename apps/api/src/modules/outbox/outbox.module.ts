import { Global, Module } from '@nestjs/common';
import { OutboxController } from './outbox.controller';
import { OutboxService } from './outbox.service';

/** T17 part 3: messages that really leave. Global, so invitations, resets and alerts write to it. */
@Global()
@Module({
  controllers: [OutboxController],
  providers: [OutboxService],
  exports: [OutboxService],
})
export class OutboxModule {}
