import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Client } from './client.entity';
import { CreateClientDto } from './dto/create-client.dto';
import { ProgramChangeRequest } from '../programs/change-request.entity';
import { RequestStatus } from '../requests/request.entity';
import { OwnershipException } from '../security/ownership.exception';
import { User } from '../users/user.entity';

/** Statuts qui donnent à un coach le droit de consulter la fiche d'un client. */
const VISIBLE_STATUSES = [RequestStatus.PENDING, RequestStatus.APPROVED];

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client) private clientRepo: Repository<Client>,
    @InjectRepository(ProgramChangeRequest) private changeRepo: Repository<ProgramChangeRequest>,
  ) {}

  async createOrUpdate(user: User, dto: CreateClientDto) {
    const { healthConsent, ...data } = dto;
    let client = await this.findByUser(user.id);
    if (!client) client = this.clientRepo.create({ user });
    Object.assign(client, data, { healthConsentAt: healthConsent ? new Date() : null });
    return this.clientRepo.save(client);
  }

  findByUser(userId: number) {
    return this.clientRepo.findOne({ where: { user: { id: userId } }, relations: ['user'] });
  }

  /** Clients ayant sollicité CE coach (hors demandes refusées). */
  findAllForCoach(coachId: number) {
    return this.clientRepo.find({
      where: { requests: { coach: { id: coachId }, status: In(VISIBLE_STATUSES) } },
      relations: ['user'],
    });
  }

  /**
   * Contrôle de propriété : le filtre sur le coach fait partie de la requête SQL.
   * Un client d'un autre coach donne la même réponse 404 qu'un client inexistant,
   * pour ne pas révéler quels identifiants existent.
   */
  async findOneForCoach(coachId: number, clientId: number, statuses: RequestStatus[] = VISIBLE_STATUSES) {
    const client = await this.clientRepo.findOne({
      where: { id: clientId, requests: { coach: { id: coachId }, status: In(statuses) } },
      relations: ['user'],
    });
    if (!client) {
      // Requêtes faites seulement en cas de refus, pour distinguer une intrusion d'une erreur
      const exists = await this.clientRepo.count({ where: { id: clientId } });
      const solicited = await this.clientRepo.count({ where: { id: clientId, requests: { coach: { id: coachId } } } });
      if (exists && !solicited) throw new OwnershipException('Client introuvable', 'client', clientId);
      throw new NotFoundException('Client introuvable');
    }
    return client;
  }

  findAll() {
    return this.clientRepo.find();
  }

  /** Retrait du consentement (RGPD art. 7.3) : efface toutes les données de santé. */
  async withdrawHealthConsent(userId: number) {
    const client = await this.findByUser(userId);
    if (!client) throw new NotFoundException('Profil introuvable');
    Object.assign(client, {
      age: null,
      height: null,
      weight: null,
      diseases: null,
      injuries: null,
      activityLevel: null,
      diet: null,
      healthConsentAt: null,
    });
    const saved = await this.clientRepo.save(client);
    // Les demandes de modification sont du texte libre : elles peuvent citer une douleur ou une blessure
    const changes = await this.changeRepo.find({ where: { program: { client: { id: client.id } } } });
    if (changes.length) await this.changeRepo.delete(changes.map((c) => c.id));
    return saved;
  }
}
