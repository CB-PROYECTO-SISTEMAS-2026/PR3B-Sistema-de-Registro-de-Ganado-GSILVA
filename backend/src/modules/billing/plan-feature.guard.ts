import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PlanFeature } from '../../generated/prisma/enums';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { PlanAccessService } from './plan-access.service';

export const REQUIRE_PLAN_FEATURE_KEY = 'require_plan_feature';

export const RequirePlanFeature = (feature: PlanFeature) => SetMetadata(REQUIRE_PLAN_FEATURE_KEY, feature);

@Injectable()
export class PlanFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly planAccess: PlanAccessService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const feature = this.reflector.getAllAndOverride<PlanFeature | undefined>(REQUIRE_PLAN_FEATURE_KEY, [context.getHandler(), context.getClass()]);
    if (!feature) return true;
    const user = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user;
    if (!user) throw new UnauthorizedException('Autenticación requerida');
    await this.planAccess.assertFeature(user.id, feature);
    return true;
  }
}
