import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from '../../services/users/users.service';
import { RequirePermissions } from '../../services/permissions';
import { PermissionsGuard } from '../../services/permissions.guard';
import { UserPermission } from '@prisma/client';
import { CreateManagedUserDto, UpdateManagedUserDto } from './manage-user.dto';
import type { Request } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

type AuthenticatedRequest = Request & {
  user: { id: string; role: 'USER' | 'ADMIN' };
};

@Controller('users')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@ApiTags('Users')
@ApiBearerAuth('JWT')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions(UserPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'List managed users' })
  @ApiResponse({ status: 200, description: 'Users available for management.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({ status: 403, description: 'Missing users-manage permission.' })
  findAll() {
    return this.usersService.findAll();
  }

  @Post()
  @RequirePermissions(UserPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'Create a managed user' })
  @ApiBody({ type: CreateManagedUserDto })
  @ApiResponse({ status: 201, description: 'User created.' })
  @ApiResponse({ status: 400, description: 'Invalid user data.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({ status: 403, description: 'Missing users-manage permission.' })
  @ApiResponse({
    status: 409,
    description: 'Email or username already exists.',
  })
  create(
    @Body() user: CreateManagedUserDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.usersService.createManaged(user, request.user);
  }

  @Patch(':id')
  @RequirePermissions(UserPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'Update a managed user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateManagedUserDto })
  @ApiResponse({ status: 200, description: 'User updated.' })
  @ApiResponse({ status: 400, description: 'Invalid ID or user data.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({ status: 403, description: 'Missing users-manage permission.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() changes: UpdateManagedUserDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.usersService.updateManaged(id, changes, request.user);
  }

  @Delete(':id')
  @RequirePermissions(UserPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'Delete a managed user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'User deleted.' })
  @ApiResponse({ status: 400, description: 'ID is not a valid UUID.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({ status: 403, description: 'Missing users-manage permission.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.usersService.removeManaged(id, request.user);
  }
}
