import { Controller, Delete, Get, Param, ParseIntPipe, Request, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/user.entity';
import { toAdminUser } from '../common/views';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get platform statistics (Admin only)' })
  @ApiResponse({ status: 200, description: 'Returns platform statistics' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin access required' })
  getStats() {
    return this.adminService.getStats();
  }

  @Get('users')
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  @ApiResponse({ status: 200, description: 'Returns list of all users' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin access required' })
  async getUsers() {
    return (await this.adminService.getAllUsers()).map(toAdminUser);
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Supprimer un compte et toutes ses données (Admin)' })
  @ApiResponse({ status: 400, description: 'Un administrateur ne peut pas supprimer son propre compte' })
  @ApiResponse({ status: 404, description: 'Compte introuvable' })
  deleteUser(@Request() req, @Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteUser(req.user.id, id);
  }
}

