import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { env } from '../../../config/env.config';
import { farmOwnerId } from '../../../common/farm/farm-owner';
import { PrismaService } from '../../../common/prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  type: 'access' | 'refresh';
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  secondName: string | null;
  lastName: string;
  role: string;
  farmId: string;
  appliedVaccines: string[];
  permissions?: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: env.jwtSecret,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Sesión inválida');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { CustomRole: { include: { permissions: true } } },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sesión inválida');
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      secondName: user.secondName,
      lastName: user.lastName,
      role: user.role,
      farmId: farmOwnerId(user),
      appliedVaccines: user.appliedVaccines ?? [],
      permissions:
        user.role !== 'OWNER' && user.CustomRole
          ? user.CustomRole.permissions.map((item) => item.permission)
          : undefined,
    };
  }
}
