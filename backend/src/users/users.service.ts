import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { ConfigService } from '@nestjs/config';
import { User, UserRole } from './user.entity';

/** Coût bcrypt : 2^12 itérations, recommandation OWASP (10 minimum). */
export const BCRYPT_COST = 12;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger('Users');

  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    private config: ConfigService,
  ) {}

  /** Crée le compte administrateur au premier démarrage, uniquement depuis l'environnement. */
  async onModuleInit() {
    const email = this.config.get('ADMIN_EMAIL');
    const password = this.config.get('ADMIN_PASSWORD');
    if (!email || !password) return;

    const exists = await this.userRepo.findOne({ where: { email } });
    if (exists) return;

    await this.userRepo.save(
      this.userRepo.create({
        email,
        password: await bcrypt.hash(password, BCRYPT_COST),
        role: UserRole.ADMIN,
        name: 'Super Admin',
        slug: 'superadmin',
        publicProfileName: 'Super Admin',
        isVerified: true,
      }),
    );
    this.logger.log('Compte administrateur initialisé');
  }

  findById(id: number) {
    return this.userRepo.findOne({ where: { id } });
  }

  findBySlug(slug: string) {
    return this.userRepo.findOne({ where: { slug, role: UserRole.COACH } });
  }

  findAllCoaches() {
    return this.userRepo.find({ where: { role: UserRole.COACH } });
  }
}
