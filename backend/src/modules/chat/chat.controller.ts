import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { ChatService } from './chat.service';
import { SendChatMessageDto } from './dto/send-chat-message.dto';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listConversations(user.role === 'PARTNER' ? user.farmId : user.id);
  }

  @Get('conversations/:id')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chatService.getConversation(user.role === 'PARTNER' ? user.farmId : user.id, id);
  }

  @Delete('conversations/:id')
  deleteOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chatService.deleteConversation(
      user.role === 'PARTNER' ? user.farmId : user.id,
      id,
    );
  }

  @Post()
  send(@CurrentUser() user: AuthenticatedUser, @Body() dto: SendChatMessageDto) {
    return this.chatService.sendMessage(user.id, dto);
  }

  @Post('stream')
  async stream(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendChatMessageDto,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const write = (event: object) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      await this.chatService.streamMessage(user.id, dto, async (event) => {
        write(event);
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error en el asistente';
      write({ type: 'error', message });
    } finally {
      res.end();
    }
  }
}
