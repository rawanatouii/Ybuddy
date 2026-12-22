import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/user.entity';
import { CreateClientDto } from './dto/create-client.dto';
import { toFullClient, toMinimalClient } from '../common/views';

@ApiTags('Clients')
@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ClientsController {
  constructor(private clientsService: ClientsService) {}

  @Post('profile')
  @HttpCode(200)
  @Roles(UserRole.CLIENT)
  @ApiOperation({ summary: 'Créer ou mettre à jour son profil (consentement santé obligatoire)' })
  @ApiResponse({ status: 200, description: 'Profil enregistré' })
  @ApiResponse({ status: 400, description: 'Données invalides ou consentement absent' })
  async saveProfile(@Request() req, @Body() dto: CreateClientDto) {
    return toFullClient(await this.clientsService.createOrUpdate(req.user, dto));
  }

  @Get('profile')
  @Roles(UserRole.CLIENT)
  @ApiOperation({ summary: 'Consulter son propre profil (droit d\'accès RGPD)' })
  async getProfile(@Request() req) {
    const client = await this.clientsService.findByUser(req.user.id);
    return client ? toFullClient(client) : null;
  }

  @Delete('profile/health')
  @Roles(UserRole.CLIENT)
  @ApiOperation({ summary: 'Retirer son consentement et effacer ses données de santé' })
  async withdrawConsent(@Request() req) {
    return toFullClient(await this.clientsService.withdrawHealthConsent(req.user.id));
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.COACH)
  @ApiOperation({ summary: 'Coach : ses clients. Admin : liste sans donnée de santé' })
  async findAll(@Request() req) {
    if (req.user.role === UserRole.ADMIN) {
      return (await this.clientsService.findAll()).map(toMinimalClient);
    }
    return (await this.clientsService.findAllForCoach(req.user.id)).map(toFullClient);
  }

  @Get(':id')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: "Fiche d'un client du coach connecté" })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 404, description: 'Client inexistant ou suivi par un autre coach' })
  async findOne(@Request() req, @Param('id', ParseIntPipe) id: number) {
    return toFullClient(await this.clientsService.findOneForCoach(req.user.id, id));
  }
}
