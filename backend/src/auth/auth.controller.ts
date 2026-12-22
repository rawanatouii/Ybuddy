import { Controller, Post, Body, Get, HttpCode, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { toOwnAccount } from '../common/views';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @Throttle({ default: { ttl: 60000, limit: 10 } }) // freine la création de comptes en masse
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User successfully registered' })
  @ApiResponse({ status: 400, description: 'Bad request - validation error' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  register(@Body() dto: RegisterDto, @Request() req) {
    return this.authService.register(dto, req.ip);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60000, limit: 5 } }) // max 5 tentatives / minute / IP (OWASP A07)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful - returns JWT token' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 429, description: 'Too many requests - rate limit exceeded' })
  login(@Body() dto: LoginDto, @Request() req) {
    return this.authService.login(dto, req.ip);
  }

  /** En POST : le jeton n'apparaît ni dans les journaux, ni dans l'historique du serveur. */
  @Post('verify-email')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Confirmer son adresse e-mail' })
  @ApiResponse({ status: 400, description: 'Lien invalide ou expiré' })
  verifyEmail(@Body() dto: VerifyEmailDto, @Request() req) {
    return this.authService.verifyEmail(dto.token, req.ip);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user' })
  @ApiResponse({ status: 200, description: 'Returns current user profile (without password)' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  me(@Request() req) {
    return toOwnAccount(req.user);
  }
}

