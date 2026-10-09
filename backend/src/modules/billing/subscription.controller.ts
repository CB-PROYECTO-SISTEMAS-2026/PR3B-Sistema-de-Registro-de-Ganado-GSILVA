import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { SubscriptionService } from './subscription.service';

@Controller('billing')
@UseGuards(JwtAuthGuard)
export class SubscriptionController {
  constructor(private readonly service: SubscriptionService) {}

  @Get('plans') plans() { return this.service.plans(); }

  @Get('me') me(@CurrentUser() user: AuthenticatedUser) { return this.service.me(user.id); }
}
