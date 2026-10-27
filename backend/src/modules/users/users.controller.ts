import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateRoleDto } from './dto/create-role.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('OWNER')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get() list(@CurrentUser() user: AuthenticatedUser) { return this.usersService.list(user.id); }
  @Post() create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUserDto) { return this.usersService.create(user.id, dto); }
  @Patch(':id') update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateUserDto) { return this.usersService.update(user.id, id, dto); }
  @Delete(':id') remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.usersService.remove(user.id, id); }
  @Get('roles') roles(@CurrentUser() user: AuthenticatedUser) { return this.usersService.roles(user.id); }
  @Post('roles') createRole(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoleDto) { return this.usersService.createRole(user.id, dto); }
}
