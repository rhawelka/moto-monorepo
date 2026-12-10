import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AdminSettingsDto } from './admin-settings.dto';
import { AdminSettingsService } from '../../services/admin-settings/admin-settings.service';
import { RequirePermissions } from '../../services/permissions';
import { PermissionsGuard } from '../../services/permissions.guard';
import { UserPermission } from '@prisma/client';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

@Controller('admin/settings')
@UseGuards(AuthGuard('jwt'))
@ApiTags('Administration')
@ApiBearerAuth('JWT')
export class AdminSettingsController {
  constructor(private readonly adminSettingsService: AdminSettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Get application settings' })
  @ApiResponse({ status: 200, description: 'Current map and alert settings.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  getSettings() {
    return this.adminSettingsService.getSettings();
  }

  @Patch()
  @RequirePermissions(UserPermission.SETTINGS_MANAGE)
  @UseGuards(PermissionsGuard)
  @ApiOperation({ summary: 'Update application settings' })
  @ApiBody({ type: AdminSettingsDto })
  @ApiResponse({ status: 200, description: 'Settings updated.' })
  @ApiResponse({ status: 400, description: 'Invalid settings data.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({
    status: 403,
    description: 'Missing settings-manage permission.',
  })
  updateSettings(@Body() settings: AdminSettingsDto) {
    return this.adminSettingsService.updateSettings(settings);
  }
}
