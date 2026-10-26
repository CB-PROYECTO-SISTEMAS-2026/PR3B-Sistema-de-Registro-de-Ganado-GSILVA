import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerGuard } from '../../common/guards/owner.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { AchievementsService } from './achievements.service';

@Controller('achievements')
@UseGuards(JwtAuthGuard, OwnerGuard)
export class AchievementsController {
  constructor(private readonly achievements: AchievementsService) {}
  @Get() progress(@CurrentUser() user: AuthenticatedUser) { return this.achievements.progress(user.id); }
}
