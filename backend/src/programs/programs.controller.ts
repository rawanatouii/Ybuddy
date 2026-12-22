import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ProgramsService } from './programs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/user.entity';
import { CreateProgramDto } from './dto/create-program.dto';
import { AddExerciseDto } from './dto/add-exercise.dto';
import { SetDayTypeDto } from './dto/set-day-type.dto';
import { toProgram } from '../common/views';

@ApiTags('Programs')
@Controller('programs')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ProgramsController {
  constructor(private programsService: ProgramsService) {}

  @Post()
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: 'Créer un programme pour un client accepté' })
  @ApiResponse({ status: 404, description: 'Client non suivi par ce coach' })
  async create(@Request() req, @Body() dto: CreateProgramDto) {
    return toProgram(await this.programsService.createProgram(req.user.id, dto));
  }

  @Get('coach/mine')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: 'Programmes du coach connecté' })
  async getCoachPrograms(@Request() req) {
    return (await this.programsService.findByCoach(req.user.id)).map(toProgram);
  }

  @Get('client/mine')
  @Roles(UserRole.CLIENT)
  @ApiOperation({ summary: 'Programmes reçus par le client connecté' })
  async getClientPrograms(@Request() req) {
    return (await this.programsService.findByClient(req.user.id)).map(toProgram);
  }

  @Get(':id')
  @Roles(UserRole.COACH, UserRole.CLIENT, UserRole.ADMIN)
  @ApiOperation({ summary: "Détail d'un programme (auteur, destinataire ou admin)" })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 404, description: 'Programme inexistant ou appartenant à un tiers' })
  async findOne(@Request() req, @Param('id', ParseIntPipe) id: number) {
    return toProgram(await this.programsService.findByIdFor(req.user, id));
  }

  @Post(':id/send')
  @HttpCode(200)
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: 'Envoyer et verrouiller le programme (notifie le client par e-mail)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 409, description: 'Programme déjà envoyé' })
  async send(@Request() req, @Param('id', ParseIntPipe) id: number) {
    return toProgram(await this.programsService.sendToClient(req.user.id, id));
  }

  @Post('day/:dayId/exercises')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: "Ajouter un exercice à un jour d'un de ses programmes" })
  @ApiParam({ name: 'dayId', type: Number })
  async addExercise(@Request() req, @Param('dayId', ParseIntPipe) dayId: number, @Body() dto: AddExerciseDto) {
    const pe = await this.programsService.addExerciseToDay(req.user.id, dayId, dto.exerciseId, dto.sets, dto.reps);
    return { id: pe.id, sets: pe.sets, reps: pe.reps, exercise: pe.exercise };
  }

  @Delete('day/exercise/:peId')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: "Retirer un exercice d'un de ses programmes" })
  @ApiParam({ name: 'peId', type: Number })
  removeExercise(@Request() req, @Param('peId', ParseIntPipe) peId: number) {
    return this.programsService.removeExerciseFromDay(req.user.id, peId);
  }

  @Patch('day/:dayId/type')
  @Roles(UserRole.COACH)
  @ApiOperation({ summary: "Basculer un jour en entraînement ou repos" })
  @ApiParam({ name: 'dayId', type: Number })
  setDayType(@Request() req, @Param('dayId', ParseIntPipe) dayId: number, @Body() dto: SetDayTypeDto) {
    return this.programsService.setDayType(req.user.id, dayId, dto.type);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Tous les programmes (Admin)' })
  async findAll() {
    return (await this.programsService.findAll()).map(toProgram);
  }
}
