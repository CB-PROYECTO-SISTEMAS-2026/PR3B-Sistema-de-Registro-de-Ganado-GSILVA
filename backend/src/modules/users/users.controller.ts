import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateRoleDto } from './dto/create-role.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';
import { OwnerGuard } from '../../common/guards/owner.guard';

@Controller('users')
@UseGuards(JwtAuthGuard, OwnerGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get() list(@CurrentUser() user: AuthenticatedUser) { return this.usersService.list(user.id); }
  @Post() create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUserDto) { return this.usersService.create(user.id, dto); }
  @Patch(':id') update(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto) { return this.usersService.update(user.id, id, dto); }
  @Delete(':id') remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) { return this.usersService.remove(user.id, id); }
  @Get('roles') roles(@CurrentUser() user: AuthenticatedUser) { return this.usersService.roles(user.id); }
  @Post('roles') createRole(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoleDto) { return this.usersService.createRole(user.id, dto); }
}
