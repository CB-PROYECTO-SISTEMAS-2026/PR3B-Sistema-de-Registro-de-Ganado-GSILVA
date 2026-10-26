import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatTools } from './tools/chat-tools';

@Module({
  imports: [AuthModule, BillingModule],
  controllers: [ChatController],
  providers: [ChatService, ChatTools],
  exports: [ChatService],
})
export class ChatModule {}
