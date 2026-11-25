import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { env } from '../../config/env.config';
import { MailService } from '../../common/mail/mail.service';
import { farmOwnerId } from '../../common/farm/farm-owner';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import type { JwtPayload } from './strategies/jwt.strategy';

export type VaccineType =
  | 'BRUCELOSIS'
  | 'FIEBRE_AFTOSA'
  | 'CARBUNCO'
  | 'IBR_DVB'
  | 'LEPTOSPIROSIS'
  | 'CLOSTRIDIOSIS';

const RESET_TOKEN_TTL_MINUTES = 30;
const BCRYPT_ROUNDS = 10;

export interface UserForAuthResponse {
  id: string;
  email: string;
  firstName: string;
  secondName: string | null;
  lastName: string;
  role: string;
  farmId: string;
  appliedVaccines: VaccineType[];
  permissions?: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) { }

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Ya existe una cuenta con este correo');
    }

    const password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      const user = await this.prisma.user.create({
        data: {
          firstName: dto.firstName,
          secondName: dto.secondName,
          lastName: dto.lastName,
          email: dto.email,
          password,
          // Quien se registra desde el formulario público queda como
          // administrador (OWNER) de su propia cuenta/granja.
          role: 'OWNER',
        },
      });

      return this.buildAuthResponse(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ya existe una cuenta con este correo');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    return this.buildAuthResponse(user);
  }

  async refresh(rawRefreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(
        rawRefreshToken,
        { secret: env.jwtSecret },
      );
    } catch {
      throw new UnauthorizedException('Sesión inválida');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Sesión inválida');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sesión inválida');
    }

    return this.buildAuthResponse(user);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Responde igual exista o no el correo: no se revela qué emails
    // están registrados en el sistema.
    if (!user) return;

    // Cualquier link anterior todavía vigente queda invalidado.
    await this.prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    const rawToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(
      Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000,
    );

    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, token: this.hashToken(rawToken), expiresAt },
    });

    const resetUrl = `${env.frontendUrl}/reset-password?token=${rawToken}`;
    await this.mailService.sendPasswordResetEmail(
      user.email,
      resetUrl,
      user.firstName,
    );
  }

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const record = await this.findValidResetToken(rawToken);
    const password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { password },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
  }

  async cancelReset(rawToken: string): Promise<void> {
    const record = await this.findValidResetToken(rawToken);
    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException();
    }

    const passwordMatches = await bcrypt.compare(
      dto.currentPassword,
      user.password,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException('La contraseña actual no es correcta');
    }

    const password = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.prisma.user.update({
      where: { id: userId },
      data: { password },
    });
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserForAuthResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Sesión inválida');
    }

    const emailChanged = dto.email !== user.email;
    if (emailChanged) {
      const passwordMatches =
        Boolean(dto.currentPassword) &&
        (await bcrypt.compare(dto.currentPassword!, user.password));
      if (!passwordMatches) {
        throw new UnauthorizedException(
          'Ingresa tu contraseña actual para cambiar el correo',
        );
      }
    }

    try {
      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        include: { CustomRole: { include: { permissions: true } } },
        data: {
          firstName: dto.firstName,
          secondName: dto.secondName || null,
          lastName: dto.lastName,
          email: dto.email,
        },
      });

      return {
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.firstName,
        secondName: updatedUser.secondName,
        lastName: updatedUser.lastName,
        role: updatedUser.role,
        farmId: farmOwnerId(updatedUser),
        appliedVaccines: updatedUser.appliedVaccines as VaccineType[],
        permissions: updatedUser.CustomRole && !['OWNER', 'PARTNER'].includes(updatedUser.role) ? updatedUser.CustomRole.permissions.map(item => item.permission) : undefined,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ya existe una cuenta con este correo');
      }
      throw error;
    }
  }

  async updateAppliedVaccines(
    userId: string,
    vaccines: VaccineType[],
  ): Promise<UserForAuthResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Sesión inválida');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      include: { CustomRole: { include: { permissions: true } } },
      data: {
        appliedVaccines: vaccines,
      },
    });

    return {
      id: updatedUser.id,
      email: updatedUser.email,
      firstName: updatedUser.firstName,
      secondName: updatedUser.secondName,
      lastName: updatedUser.lastName,
      role: updatedUser.role,
      farmId: farmOwnerId(updatedUser),
      appliedVaccines: updatedUser.appliedVaccines as VaccineType[],
      permissions: updatedUser.CustomRole && !['OWNER', 'PARTNER'].includes(updatedUser.role) ? updatedUser.CustomRole.permissions.map(item => item.permission) : undefined,
    };
  }

  async powersyncToken(userId: string) {
    if (!env.powersyncUrl || !env.powersyncJwtSecret) {
      throw new ServiceUnavailableException('PowerSync no está configurado');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, userId: true },
    });
    if (!user) {
      throw new UnauthorizedException('Sesión inválida');
    }
    const token = this.jwtService.sign(
      { sub: userId, farm: farmOwnerId(user), aud: 'powersync' },
      {
        secret: Buffer.from(env.powersyncJwtSecret, 'base64url'),
        algorithm: 'HS256',
        keyid: 'dev-key-1',
        expiresIn: '1h',
      },
    );
    return { endpoint: env.powersyncUrl, token };
  }

  private async findValidResetToken(rawToken: string) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { token: this.hashToken(rawToken) },
    });

    const isInvalid =
      !record ||
      record.usedAt !== null ||
      record.revokedAt !== null ||
      record.expiresAt.getTime() < Date.now();

    if (isInvalid || !record) {
      throw new BadRequestException('El enlace no es válido o ya expiró');
    }

    return record;
  }

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private async buildAuthResponse(
    user: Omit<UserForAuthResponse, 'farmId'> & { userId: string | null; customRoleId?: string | null },
  ) {
    const customRole = user.customRoleId && !['OWNER', 'PARTNER'].includes(user.role)
      ? await this.prisma.customRole.findUnique({ where: { id: user.customRoleId }, include: { permissions: true } })
      : null;
    const basePayload = { sub: user.id, email: user.email };

    const accessToken = this.jwtService.sign(
      { ...basePayload, type: 'access' },
      { expiresIn: env.jwtAccessExpiresIn },
    );
    const refreshToken = this.jwtService.sign(
      { ...basePayload, type: 'refresh' },
      { expiresIn: env.jwtRefreshExpiresIn },
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        secondName: user.secondName,
        lastName: user.lastName,
        role: user.role,
        farmId: farmOwnerId(user),
        appliedVaccines: user.appliedVaccines ?? [],
        permissions: customRole ? customRole.permissions.map((item) => item.permission) : undefined,
      },
    };
  }
}
