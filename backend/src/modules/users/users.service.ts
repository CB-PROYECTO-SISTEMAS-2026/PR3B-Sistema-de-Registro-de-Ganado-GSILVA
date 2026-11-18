import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../common/prisma/prisma.service';
import { PlanAccessService } from '../billing/plan-access.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planAccess: PlanAccessService,
  ) {}

  private async ownerId(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, userId: true, role: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
  }

  private readonly select = {
    id: true, firstName: true, secondName: true, lastName: true, email: true,
    role: true, status: true, registerDate: true, customRoleId: true,
    CustomRole: { select: { id: true, name: true, permissions: { select: { permission: true } } } },
  } as const;

  async list(currentUserId: string) {
    const ownerId = await this.ownerId(currentUserId);
    return this.prisma.user.findMany({ where: { status: 'ACTIVE', OR: [{ id: ownerId }, { userId: ownerId }] }, select: this.select, orderBy: { firstName: 'asc' } });
  }

  async create(currentUserId: string, dto: CreateUserDto) {
    const ownerId = await this.ownerId(currentUserId);
    if (dto.role === 'OWNER') throw new ConflictException('No se puede crear otro administrador desde esta cuenta');
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true, userId: true, status: true } });
    if (existing && !(existing.userId === ownerId && existing.status === 'INACTIVE')) throw new ConflictException('Ya existe un usuario registrado con ese correo');
    if (dto.customRoleId) await this.assertRoleOwner(dto.customRoleId, ownerId);
    await this.planAccess.assertLimit(currentUserId, 'users');
    const password = await bcrypt.hash(dto.password, 10);
    if (existing) {
      return this.prisma.user.update({ where: { id: existing.id }, data: { firstName: dto.firstName, secondName: dto.secondName ?? null, lastName: dto.lastName, password, role: dto.role, customRoleId: dto.customRoleId ?? null, status: 'ACTIVE' }, select: this.select });
    }
    try {
      return await this.prisma.user.create({ data: { firstName: dto.firstName, secondName: dto.secondName, lastName: dto.lastName, email: dto.email, password, role: dto.role, customRoleId: dto.customRoleId, userId: ownerId }, select: this.select });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe un usuario con ese correo');
      throw error;
    }
  }

  async update(currentUserId: string, id: string, dto: UpdateUserDto) {
    const ownerId = await this.ownerId(currentUserId);
    await this.assertMember(id, ownerId);
    if (dto.role === 'OWNER') {
      throw new ConflictException('No se puede asignar el rol Administrador a un funcionario');
    }
    if (id === ownerId && (dto.role || dto.status)) throw new ConflictException('No se puede cambiar el rol ni el estado del administrador principal');
    if (dto.customRoleId) await this.assertRoleOwner(dto.customRoleId, ownerId);
    try {
      return await this.prisma.user.update({ where: { id }, data: dto, select: this.select });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe un usuario con ese correo');
      throw error;
    }
  }

  async remove(currentUserId: string, id: string) {
    const ownerId = await this.ownerId(currentUserId);
    await this.assertMember(id, ownerId);
    if (id === ownerId) throw new ConflictException('El administrador principal no puede eliminarse');
    await this.prisma.user.update({ where: { id }, data: { status: 'INACTIVE' } });
    return { message: 'Funcionario eliminado correctamente. Su historial se conserva y ya no podrá iniciar sesión.' };
  }

  async roles(currentUserId: string) {
    const ownerId = await this.ownerId(currentUserId);
    return this.prisma.customRole.findMany({ where: { ownerId }, include: { permissions: true }, orderBy: { name: 'asc' } });
  }

  async createRole(currentUserId: string, dto: CreateRoleDto) {
    const ownerId = await this.ownerId(currentUserId);
    try {
      return await this.prisma.customRole.create({ data: { ownerId, name: dto.name, description: dto.description, permissions: { create: dto.permissions.map((permission) => ({ permission })) } }, include: { permissions: true } });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Ya existe un rol con ese nombre en tu granja');
      throw error;
    }
  }

  private async assertRoleOwner(roleId: string, ownerId: string) {
    const role = await this.prisma.customRole.findFirst({ where: { id: roleId, ownerId } });
    if (!role) throw new NotFoundException('Rol personalizado no encontrado');
  }

  private async assertMember(id: string, ownerId: string) {
    const member = await this.prisma.user.findFirst({ where: { id, OR: [{ id: ownerId }, { userId: ownerId }] } });
    if (!member) throw new NotFoundException('Funcionario no encontrado');
  }
}
