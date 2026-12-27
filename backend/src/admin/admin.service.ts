import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity';
import { Client } from '../clients/client.entity';
import { Program } from '../programs/program.entity';
import { MailService } from '../mail/mail.service';
import { Request } from '../requests/request.entity';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(Client) private clientRepo: Repository<Client>,
    @InjectRepository(Program) private programRepo: Repository<Program>,
    @InjectRepository(Request) private requestRepo: Repository<Request>,
    @InjectDataSource() private dataSource: DataSource,
    private mailService: MailService,
  ) {}

  async getStats() {
    const [totalUsers, totalCoaches, totalClients, totalPrograms, totalRequests] = await Promise.all([
      this.userRepo.count(),
      this.userRepo.count({ where: { role: UserRole.COACH } }),
      this.userRepo.count({ where: { role: UserRole.CLIENT } }),
      this.programRepo.count(),
      this.requestRepo.count(),
    ]);
    return { totalUsers, totalCoaches, totalClients, totalPrograms, totalRequests, mailStatus: this.mailService.status };
  }

  getAllUsers() {
    return this.userRepo.find({ order: { createdAt: 'DESC' } });
  }

  /** Droit à l'effacement (RGPD art. 17). Tout est supprimé dans une transaction : tout ou rien. */
  async deleteUser(adminId: number, id: number) {
    if (id === adminId) throw new BadRequestException('Vous ne pouvez pas supprimer votre propre compte');
    const user = await this.userRepo.findOne({ where: { id }, relations: ['client'] });
    if (!user) throw new NotFoundException('Compte introuvable');

    await this.dataSource.transaction(async (manager) => {
      if (user.client) {
        await manager.delete(Request, { client: { id: user.client.id } });
        await manager.delete(Program, { client: { id: user.client.id } }); // jours et exercices en cascade
        await manager.delete(Client, { id: user.client.id });
      }
      await manager.delete(Request, { coach: { id } });
      await manager.delete(Program, { coach: { id } });
      await manager.delete(User, { id });
    });
    return { deleted: true };
  }
}
