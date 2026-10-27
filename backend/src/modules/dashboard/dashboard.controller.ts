import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { DashboardService } from './dashboard.service';
import { OwnerGuard } from '../../common/guards/owner.guard';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly service: DashboardService) {}
  @Get('summary') @UseGuards(OwnerGuard) summary(@CurrentUser() user: AuthenticatedUser) { return this.service.summary(user.id); }
  @Get('workspace') workspace(@CurrentUser() user: AuthenticatedUser) { return this.service.workspace(user.id); }
}
