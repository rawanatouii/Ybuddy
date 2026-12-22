import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Program } from './program.entity';
import { ProgramDay, DayType } from './program-day.entity';
import { ProgramExercise } from './program-exercise.entity';
import { CreateProgramDto } from './dto/create-program.dto';
import { ClientsService } from '../clients/clients.service';
import { ExercisesService } from '../exercises/exercises.service';
import { OwnershipException } from '../security/ownership.exception';
import { MailService } from '../mail/mail.service';
import { RequestStatus } from '../requests/request.entity';
import { UserRole } from '../users/user.entity';

/** Utilisateur authentifié à l'origine de l'action. */
export interface Actor {
  id: number;
  role: UserRole;
}

const PROGRAM_RELATIONS = ['client', 'client.user', 'coach', 'days', 'days.exercises', 'days.exercises.exercise'];

@Injectable()
export class ProgramsService {
  constructor(
    @InjectRepository(Program) private programRepo: Repository<Program>,
    @InjectRepository(ProgramDay) private dayRepo: Repository<ProgramDay>,
    @InjectRepository(ProgramExercise) private peRepo: Repository<ProgramExercise>,
    private clientsService: ClientsService,
    private exercisesService: ExercisesService,
    private mailService: MailService,
  ) {}

  // ── Contrôles de propriété (OWASP A01) ──────────────────────────────────────
  // Une ressource d'autrui répond 404, comme une ressource inexistante :
  // répondre 403 confirmerait qu'un identifiant deviné existe.

  /** Lecture : l'admin, le coach auteur, ou le client destinataire une fois le programme envoyé. */
  async findByIdFor(actor: Actor, id: number) {
    const program = await this.findById(id);
    const isOwner =
      actor.role === UserRole.ADMIN ||
      (actor.role === UserRole.COACH && program.coach?.id === actor.id) ||
      (actor.role === UserRole.CLIENT && program.client?.user?.id === actor.id);
    if (!isOwner) throw new OwnershipException('Programme introuvable', 'program', id);
    if (actor.role === UserRole.CLIENT && !program.sent) throw new NotFoundException('Programme introuvable');
    return program;
  }

  /** Écriture : uniquement le coach auteur, et tant que le programme n'est pas envoyé. */
  private assertEditableBy(coachId: number, program: Program | undefined | null, notFound = 'Programme introuvable') {
    if (!program) throw new NotFoundException(notFound);
    // Même message que pour une ressource inexistante : la réponse ne révèle rien
    if (program.coach?.id !== coachId) throw new OwnershipException(notFound, 'program', program.id);
    if (program.sent) throw new ConflictException('Ce programme a été envoyé, il est verrouillé');
  }

  private async findEditableDay(coachId: number, dayId: number) {
    const day = await this.dayRepo.findOne({
      where: { id: dayId },
      relations: ['program', 'program.coach'],
      loadEagerRelations: false,
    });
    if (!day) throw new NotFoundException('Jour introuvable');
    this.assertEditableBy(coachId, day.program, 'Jour introuvable');
    return day;
  }

  // ── Actions du coach ────────────────────────────────────────────────────────

  async createProgram(coachId: number, dto: CreateProgramDto) {
    // Le client doit avoir une demande acceptée par CE coach
    const client = await this.clientsService.findOneForCoach(coachId, dto.clientId, [RequestStatus.APPROVED]);

    const saved = await this.programRepo.save(
      this.programRepo.create({
        client,
        coach: { id: coachId } as any,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        duration: dto.duration,
      }),
    );
    for (let i = 1; i <= dto.days; i++) {
      await this.dayRepo.save(this.dayRepo.create({ program: saved, dayNumber: i, type: DayType.WORKOUT }));
    }
    return this.findById(saved.id);
  }

  async addExerciseToDay(coachId: number, dayId: number, exerciseId: number, sets: number, reps: number) {
    const day = await this.findEditableDay(coachId, dayId);
    if (day.type === DayType.REST) throw new BadRequestException("Ce jour est un jour de repos");
    const exercise = await this.exercisesService.findById(exerciseId);
    const pe = this.peRepo.create({ programDay: { id: day.id } as any, exercise, sets, reps });
    return this.peRepo.save(pe);
  }

  async removeExerciseFromDay(coachId: number, peId: number) {
    const pe = await this.peRepo.findOne({
      where: { id: peId },
      relations: ['programDay', 'programDay.program', 'programDay.program.coach'],
      loadEagerRelations: false,
    });
    if (!pe) throw new NotFoundException('Exercice introuvable');
    this.assertEditableBy(coachId, pe.programDay?.program, 'Exercice introuvable');
    await this.peRepo.delete(peId);
    return { deleted: true };
  }

  async setDayType(coachId: number, dayId: number, type: DayType) {
    const day = await this.findEditableDay(coachId, dayId);
    await this.dayRepo.update(day.id, { type });
    return { id: day.id, dayNumber: day.dayNumber, type };
  }

  async sendToClient(coachId: number, programId: number) {
    const program = await this.findById(programId);
    this.assertEditableBy(coachId, program);
    const hasExercise = (program.days ?? []).some((d) => d.type === DayType.WORKOUT && d.exercises?.length > 0);
    if (!hasExercise) throw new BadRequestException('Ajoutez au moins un exercice avant l\'envoi');

    await this.programRepo.update(programId, { sent: true });
    await this.mailService.notifyProgramSent(program.client?.user?.email);
    return this.findById(programId);
  }

  // ── Lectures ────────────────────────────────────────────────────────────────

  private async findById(id: number) {
    const program = await this.programRepo.findOne({ where: { id }, relations: PROGRAM_RELATIONS });
    if (!program) throw new NotFoundException('Programme introuvable');
    return program;
  }

  findByCoach(coachId: number) {
    return this.programRepo.find({
      where: { coach: { id: coachId } },
      relations: ['client', 'coach', 'days'],
      order: { createdAt: 'DESC' },
    });
  }

  async findByClient(userId: number) {
    const client = await this.clientsService.findByUser(userId);
    if (!client) return [];
    return this.programRepo.find({
      where: { client: { id: client.id }, sent: true },
      relations: ['coach', 'days', 'days.exercises', 'days.exercises.exercise'],
      order: { createdAt: 'DESC' },
    });
  }

  findAll() {
    return this.programRepo.find({ relations: ['client', 'coach'] });
  }
}
