import { Body, Controller, Get, Headers, HttpCode, Post, Req, UseGuards, type RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { SubscriptionService } from './subscription.service';

@Controller('billing')
export class SubscriptionController {
  constructor(private readonly service: SubscriptionService) {}

  @Get('plans') @UseGuards(JwtAuthGuard) plans() { return this.service.plans(); }

  @Get('me') @UseGuards(JwtAuthGuard) me(@CurrentUser() user: AuthenticatedUser) { return this.service.me(user.id); }

  @Post('checkout') @UseGuards(JwtAuthGuard) checkout(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSubscriptionDto) { return this.service.checkout(user, dto); }

  @Post('portal') @UseGuards(JwtAuthGuard) portal(@CurrentUser() user: AuthenticatedUser) { return this.service.portal(user); }

  @Post('change-plan') @UseGuards(JwtAuthGuard) changePlan(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSubscriptionDto) { return this.service.changePlan(user, dto); }

  @Post('cancel') @UseGuards(JwtAuthGuard) cancel(@CurrentUser() user: AuthenticatedUser) { return this.service.cancel(user); }

  @Post('webhook') @HttpCode(200) webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) { return this.service.handleWebhook(req.rawBody, signature); }
}
