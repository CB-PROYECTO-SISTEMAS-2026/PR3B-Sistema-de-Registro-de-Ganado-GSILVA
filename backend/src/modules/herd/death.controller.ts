import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { DeathService } from './death.service';
import { CreateDeathDto } from './dto/create-death.dto';

@UseGuards(JwtAuthGuard)
@Controller('deaths')
export class DeathController {
  constructor(private readonly deathService: DeathService) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDeathDto) {
    return this.deathService.create(user.id, dto);
  }
}
