import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { User } from '../users/user.entity';
import { BCRYPT_COST } from '../users/users.service';
import { MailService } from '../mail/mail.service';
import { SecurityLoggerService } from '../security/security-logger.service';
import { toOwnAccount } from '../common/views';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

/** Hash factice : comparer même si le compte n'existe pas évite de révéler les e-mails par le temps de réponse. */
const DUMMY_HASH = bcrypt.hashSync('ybuddy-compte-inexistant', BCRYPT_COST);

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    private jwtService: JwtService,
    private mailService: MailService,
    private securityLogger: SecurityLoggerService,
  ) {}

  async register(dto: RegisterDto, ip: string) {
    const exists = await this.userRepo.findOne({ where: { email: dto.email } });
    if (exists) throw new ConflictException('Cet e-mail est déjà utilisé');

    if (dto.slug) {
      const slugTaken = await this.userRepo.findOne({ where: { slug: dto.slug } });
      if (slugTaken) throw new ConflictException('Ce slug est déjà utilisé');
    }

    const hash = await bcrypt.hash(dto.password, BCRYPT_COST);
    const slug = dto.slug || `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const publicProfileName = dto.publicProfileName || dto.name || 'Coach Ybuddy';
    const user = this.userRepo.create({
      email: dto.email,
      password: hash,
      role: dto.role,
      name: dto.name,
      slug,
      publicProfileName,
      isVerified: !this.mailService.enabled,
    });
    try {
      await this.userRepo.save(user);
    } catch (err: any) {
      // Deux inscriptions simultanées : la contrainte UNIQUE tranche, on répond 409 et non 500
      if (err?.code === 'ER_DUP_ENTRY') throw new ConflictException('Compte déjà existant');
      throw err;
    }
    this.securityLogger.registerSuccess(user.id, user.role, ip);
    if (!user.isVerified) {
      await this.sendVerification(user, dto.applyTo);
      return { verificationRequired: true };
    }
    return { verificationRequired: false, ...this.signToken(user) };
  }

  async login(dto: LoginDto, ip: string) {
    // Seul endroit de l'application où le hash est lu en base
    const user = await this.userRepo.findOne({
      where: { email: dto.email },
      select: { id: true, email: true, role: true, name: true, slug: true, password: true, isVerified: true },
    });
    const match = await bcrypt.compare(dto.password, user?.password ?? DUMMY_HASH);
    if (!user || !match) {
      // Le motif précis reste dans le journal : la réponse est identique dans les deux cas
      this.securityLogger.loginFailure(dto.email, ip, user ? 'invalid_credentials' : 'user_not_found');
      throw new UnauthorizedException('Identifiants invalides');
    }
    // Vérifié après le mot de passe : un tiers ne peut pas savoir si un compte est actif
    if (!user.isVerified) {
      this.securityLogger.loginFailure(dto.email, ip, 'email_not_verified');
      await this.sendVerification(user, dto.applyTo);
      throw new ForbiddenException('Adresse e-mail non confirmée. Un nouveau lien vient de vous être envoyé.');
    }
    this.securityLogger.loginSuccess(user.id, ip);
    return this.signToken(user);
  }

  async verifyEmail(token: string, ip: string) {
    const user = await this.userRepo.findOne({
      where: { verificationTokenHash: sha256(token) },
      select: { id: true, email: true, role: true, name: true, slug: true, verificationExpiresAt: true },
    });
    if (!user || !user.verificationExpiresAt || user.verificationExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Lien invalide ou expiré. Connectez-vous pour en recevoir un nouveau.');
    }
    // Jeton à usage unique : il est effacé dès la confirmation
    await this.userRepo.update(user.id, {
      isVerified: true,
      verificationTokenHash: null,
      verificationExpiresAt: null,
    });
    this.securityLogger.emailVerified(user.id, ip);
    return this.signToken(user);
  }

  private async sendVerification(user: User, applyTo?: string) {
    const token = randomBytes(32).toString('hex');
    await this.userRepo.update(user.id, {
      verificationTokenHash: sha256(token),
      verificationExpiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });
    await this.mailService.sendVerification(user.email, token, applyTo);
  }

  private signToken(user: User) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: toOwnAccount(user),
    };
  }
}
