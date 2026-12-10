import {
  Controller,
  Get,
  Body,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IncidentsQueryDto } from './incidents-query.dto';
import { UpdateIncidentDto } from './update-incident.dto';
import { IncidentsService } from '../../services/incidents/incidents.service';
import { IncidentsGateway } from '../../services/incidents/incidents.gateway';
import { AdminGuard } from '../../services/admin.guard';
import { CreateIncidentDto } from './create-incident.dto';
import { RequirePermissions } from '../../services/permissions';
import { PermissionsGuard } from '../../services/permissions.guard';
import { UserPermission } from '@prisma/client';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

@Controller('incidents')
@UseGuards(AuthGuard('jwt'))
@ApiTags('Incidents')
@ApiBearerAuth('JWT')
export class IncidentsController {
  constructor(
    private readonly incidentsService: IncidentsService,
    private readonly incidentsGateway: IncidentsGateway,
  ) {}

  @Get()
  @RequirePermissions(UserPermission.INCIDENTS_READ)
  @UseGuards(PermissionsGuard)
  @ApiOperation({ summary: 'List incidents with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated incident results.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({
    status: 403,
    description: 'Missing incidents-read permission.',
  })
  findAll(@Query() query: IncidentsQueryDto) {
    return this.incidentsService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions(UserPermission.INCIDENTS_READ)
  @UseGuards(PermissionsGuard)
  @ApiOperation({ summary: 'Get an incident by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident details.' })
  @ApiResponse({ status: 400, description: 'ID is not a valid UUID.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({
    status: 403,
    description: 'Missing incidents-read permission.',
  })
  @ApiResponse({ status: 404, description: 'Incident not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.incidentsService.findOne(id);
  }

  @Post()
  @RequirePermissions(UserPermission.INCIDENTS_CREATE)
  @UseGuards(PermissionsGuard)
  @ApiOperation({ summary: 'Create an incident' })
  @ApiBody({ type: CreateIncidentDto })
  @ApiResponse({ status: 201, description: 'Incident created.' })
  @ApiResponse({ status: 400, description: 'Invalid incident data.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({
    status: 403,
    description: 'Missing incidents-create permission.',
  })
  async create(@Body() incident: CreateIncidentDto) {
    const createdIncident = await this.incidentsService.create(incident);
    this.incidentsGateway.publishIncidentUpdate(createdIncident);
    return createdIncident;
  }

  @Patch(':id')
  @RequirePermissions(UserPermission.INCIDENTS_UPDATE)
  @UseGuards(PermissionsGuard)
  @ApiOperation({ summary: 'Update an incident' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateIncidentDto })
  @ApiResponse({ status: 200, description: 'Incident updated.' })
  @ApiResponse({ status: 400, description: 'Invalid ID or incident data.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({
    status: 403,
    description: 'Missing incidents-update permission.',
  })
  @ApiResponse({ status: 404, description: 'Incident not found.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() changes: UpdateIncidentDto,
  ) {
    const incident = await this.incidentsService.update(id, changes);
    this.incidentsGateway.publishIncidentUpdate(incident);
    return incident;
  }

  @Delete(':id')
  @RequirePermissions(UserPermission.INCIDENTS_DELETE)
  @UseGuards(PermissionsGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an incident' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Incident deleted.' })
  @ApiResponse({ status: 400, description: 'ID is not a valid UUID.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid JWT.' })
  @ApiResponse({
    status: 403,
    description: 'Missing incidents-delete permission.',
  })
  @ApiResponse({ status: 404, description: 'Incident not found.' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.incidentsService.remove(id);
    this.incidentsGateway.publishIncidentDeleted(id);
  }
}
