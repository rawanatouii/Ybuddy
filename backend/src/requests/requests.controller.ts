import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RequestsService } from './requests.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/user.entity';
import { UpdateRequestStatusDto } from './dto/update-request-status.dto';
import { toAdminRequest, toClientRequest, toCoachRequest } from '../common/views';

@ApiTags('Requests')
@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class RequestsController {
  constructor(private requestsService: RequestsService) {}

  @Post(':coachSlug')
  @Roles(UserRole.CLIENT)
  @ApiOperation({ summary: 'Envoyer une demande à un coach (notifie le coach par e-mail)' })
  @ApiParam({ name: 'coachSlug', type: String })
  @ApiResponse({ status: 201, description: 'Demande enregistrée' })
  @ApiResponse({ status: 404, description: 'Coach introuvable' })
  async create(@Request() req, @Param('coachSlug') coachSlug: string) {
    return toClientRequest(await this.requestsService.create(req.user.id, coachSlug));
  }

  @Get('coach/mine')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: 'Demandes reçues par le coach connecté' })
  async getCoachRequests(@Request() req) {
    return (await this.requestsService.findByCoach(req.user.id)).map(toCoachRequest);
  }

  @Get('client/mine')
  @Roles(UserRole.CLIENT)
  @ApiOperation({ summary: 'Demandes envoyées par le client connecté' })
  async getClientRequests(@Request() req) {
    return (await this.requestsService.findByClient(req.user.id)).map(toClientRequest);
  }

  @Patch(':id/status')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: 'Accepter ou refuser une demande reçue (notifie le client par e-mail)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 404, description: 'Demande inexistante ou adressée à un autre coach' })
  @ApiResponse({ status: 409, description: 'Demande déjà traitée' })
  async updateStatus(@Request() req, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRequestStatusDto) {
    return toCoachRequest(await this.requestsService.updateStatus(req.user.id, id, dto.status));
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Toutes les demandes, sans donnée de santé (Admin)' })
  async findAll() {
    return (await this.requestsService.findAll()).map(toAdminRequest);
  }
}
