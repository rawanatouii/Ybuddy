import { Controller, Get, NotFoundException, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { UsersService } from '../users/users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { toPublicCoach } from '../common/views';

@ApiTags('Coaches')
@Controller('coaches')
export class CoachesController {
  constructor(private usersService: UsersService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all coaches' })
  @ApiResponse({ status: 200, description: 'Returns list of all coaches' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll() {
    const coaches = await this.usersService.findAllCoaches();
    return coaches.map(toPublicCoach);
  }

  /** Seule route métier publique : renvoie trois champs, jamais l'e-mail ni le hash. */
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get coach by slug (Public)' })
  @ApiParam({ name: 'slug', type: String, description: 'Coach slug' })
  @ApiResponse({ status: 200, description: 'Returns coach profile' })
  @ApiResponse({ status: 404, description: 'Coach not found' })
  async findBySlug(@Param('slug') slug: string) {
    const coach = await this.usersService.findBySlug(slug);
    if (!coach) throw new NotFoundException('Coach introuvable');
    return toPublicCoach(coach);
  }
}

