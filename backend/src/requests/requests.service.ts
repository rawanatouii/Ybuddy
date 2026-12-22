import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request, RequestStatus } from './request.entity';
import { ClientsService } from '../clients/clients.service';
import { UsersService } from '../users/users.service';
import { OwnershipException } from '../security/ownership.exception';
import { MailService } from '../mail/mail.service';

@Injectable()
export class RequestsService {
  constructor(
    @InjectRepository(Request) private requestRepo: Repository<Request>,
    private clientsService: ClientsService,
    private usersService: UsersService,
    private mailService: MailService,
  ) {}

  async create(userId: number, coachSlug: string) {
    const client = await this.clientsService.findByUser(userId);
    if (!client) throw new NotFoundException('Complétez votre profil avant de postuler');
    if (!client.healthConsentAt) {
      throw new BadRequestException('Le consentement au traitement des données de santé est obligatoire');
    }
    const coach = await this.usersService.findBySlug(coachSlug);
    if (!coach) throw new NotFoundException('Coach introuvable');

    // Règle métier : une seule demande par couple client / coach
    const existing = await this.requestRepo.findOne({
      where: { client: { id: client.id }, coach: { id: coach.id } },
      relations: ['coach'],
    });
    if (existing) return existing;

    const saved = await this.requestRepo.save(
      this.requestRepo.create({ client, coach, status: RequestStatus.PENDING }),
    );
    await this.mailService.notifyNewRequest(coach.email);
    return saved;
  }

  findByCoach(coachId: number) {
    return this.requestRepo.find({
      where: { coach: { id: coachId } },
      relations: ['client', 'client.user'],
      order: { createdAt: 'DESC' },
    });
  }

  async findByClient(userId: number) {
    const client = await this.clientsService.findByUser(userId);
    if (!client) return [];
    return this.requestRepo.find({
      where: { client: { id: client.id } },
      relations: ['coach'],
      order: { createdAt: 'DESC' },
    });
  }

  /** Seul le coach destinataire peut répondre, et une seule fois. */
  async updateStatus(coachId: number, id: number, status: RequestStatus) {
    const request = await this.requestRepo.findOne({
      where: { id, coach: { id: coachId } },
      relations: ['client', 'client.user', 'coach'],
    });
    if (!request) {
      const exists = await this.requestRepo.count({ where: { id } });
      if (exists) throw new OwnershipException('Demande introuvable', 'request', id);
      throw new NotFoundException('Demande introuvable');
    }
    if (request.status !== RequestStatus.PENDING) {
      throw new ConflictException('Cette demande a déjà reçu une réponse');
    }
    request.status = status;
    const saved = await this.requestRepo.save(request);
    await this.mailService.notifyRequestStatus(request.client.user?.email, status === RequestStatus.APPROVED);
    return saved;
  }

  findAll() {
    return this.requestRepo.find({ relations: ['client', 'coach'] });
  }
}
