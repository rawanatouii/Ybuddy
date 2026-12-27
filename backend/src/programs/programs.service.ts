import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Program } from './program.entity';
import { ProgramDay, DayType } from './program-day.entity';
import { ProgramExercise } from './program-exercise.entity';
import { ChangeStatus, ProgramChangeRequest } from './change-request.entity';
import { CreateChangeRequestDto } from './dto/create-change-request.dto';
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

type ProgramWithChange = Program & { pendingChange?: ProgramChangeRequest };

const PROGRAM_RELATIONS = ['client', 'client.user', 'coach', 'days', 'days.exercises', 'days.exercises.exercise'];

@Injectable()
export class ProgramsService {
  constructor(
    @InjectRepository(Program) private programRepo: Repository<Program>,
    @InjectRepository(ProgramDay) private dayRepo: Repository<ProgramDay>,
    @InjectRepository(ProgramExercise) private peRepo: Repository<ProgramExercise>,
    @InjectRepository(ProgramChangeRequest) private changeRepo: Repository<ProgramChangeRequest>,
    private clientsService: ClientsService,
    private exercisesService: ExercisesService,
    private mailService: MailService,
  ) {}

  // ── Contrôles de propriété (OWASP A01) ──────────────────────────────────────
  // Une ressource d'autrui répond 404, comme une ressource inexistante :
  // répondre 403 confirmerait qu'un identifiant deviné existe.

  /** Lecture : l'admin, le coach auteur, ou le client destinataire une fois le programme envoyé. */
  async findByIdFor(actor: Actor, id: number): Promise<ProgramWithChange> {
    const program = await this.findById(id);
    const isOwner =
      actor.role === UserRole.ADMIN ||
      (actor.role === UserRole.COACH && program.coach?.id === actor.id) ||
      (actor.role === UserRole.CLIENT && program.client?.user?.id === actor.id);
    if (!isOwner) throw new OwnershipException('Programme introuvable', 'program', id);
    if (actor.role === UserRole.CLIENT && !program.sent) throw new NotFoundException('Programme introuvable');
    // La demande du client peut contenir une donnée de santé : l'administrateur ne la reçoit pas
    return actor.role === UserRole.ADMIN ? program : (await this.withPendingChange([program]))[0];
  }

  /** Écriture : uniquement le coach auteur, et tant que le programme n'est pas envoyé. */
  private assertEditableBy(coachId: number, program: Program | undefined | null, notFound = 'Programme introuvable') {
    if (!program) throw new NotFoundException(notFound);
    // Même message que pour une ressource inexistante : la réponse ne révèle rien
    if (program.coach?.id !== coachId) throw new OwnershipException(notFound, 'program', program.id);
    if (program.sent) throw new ConflictException('Ce programme a été envoyé : créez une nouvelle version pour le modifier');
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
        version: 1,
        sent: false,
        archived: false,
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

  private async findEditableExercise(coachId: number, peId: number) {
    const pe = await this.peRepo.findOne({
      where: { id: peId },
      relations: ['programDay', 'programDay.program', 'programDay.program.coach'],
      loadEagerRelations: false,
    });
    if (!pe) throw new NotFoundException('Exercice introuvable');
    this.assertEditableBy(coachId, pe.programDay?.program, 'Exercice introuvable');
    return pe;
  }

  async updateExerciseVolume(coachId: number, peId: number, sets: number, reps: number) {
    await this.findEditableExercise(coachId, peId);
    await this.peRepo.update(peId, { sets, reps });
    return { id: peId, sets, reps };
  }

  async removeExerciseFromDay(coachId: number, peId: number) {
    await this.findEditableExercise(coachId, peId);
    await this.peRepo.delete(peId);
    return { deleted: true };
  }

  async setDayType(coachId: number, dayId: number, type: DayType) {
    const day = await this.findEditableDay(coachId, dayId);
    await this.dayRepo.update(day.id, { type });
    return { id: day.id, dayNumber: day.dayNumber, type };
  }

  async setDayTitle(coachId: number, dayId: number, title: string) {
    const day = await this.findEditableDay(coachId, dayId);
    await this.dayRepo.update(day.id, { title: title || null });
    return { id: day.id, dayNumber: day.dayNumber, title: title || null };
  }

  /**
   * Modifier un programme envoyé : on copie son contenu dans la version suivante.
   * Le client continue de voir l'ancienne version, intacte, jusqu'à l'envoi de la nouvelle.
   */
  async revise(coachId: number, programId: number) {
    const program = await this.findById(programId);
    if (program.coach?.id !== coachId) throw new OwnershipException('Programme introuvable', 'program', programId);
    if (!program.sent) return this.findByIdFor({ id: coachId, role: UserRole.COACH }, programId);
    if (program.archived) throw new ConflictException('Une version plus récente de ce programme existe déjà');

    // Un seul brouillon par programme : un double clic rouvre le même
    const draft = await this.programRepo.findOne({ where: { previousId: programId, sent: false } });
    const id = draft?.id ?? (await this.copyAsNextVersion(program)).id;
    return this.findByIdFor({ id: coachId, role: UserRole.COACH }, id);
  }

  /** Un seul `save` en cascade : TypeORM enregistre jours et exercices dans la même transaction. */
  private copyAsNextVersion(program: Program) {
    return this.programRepo.save(
      this.programRepo.create({
        client: { id: program.client.id },
        coach: { id: program.coach.id },
        startDate: program.startDate,
        duration: program.duration,
        version: program.version + 1,
        previousId: program.id,
        sent: false,
        archived: false,
        days: program.days.map((day) => ({
          dayNumber: day.dayNumber,
          type: day.type,
          title: day.title,
          exercises: [...(day.exercises ?? [])]
            .sort((a, b) => a.id - b.id)
            .map((pe) => ({ exercise: { id: pe.exercise.id }, sets: pe.sets, reps: pe.reps })),
        })),
      } as any) as unknown as Program,
    );
  }

  async sendToClient(coachId: number, programId: number) {
    const program = await this.findById(programId);
    this.assertEditableBy(coachId, program);
    const hasExercise = (program.days ?? []).some((d) => d.type === DayType.WORKOUT && d.exercises?.length > 0);
    if (!hasExercise) throw new BadRequestException('Ajoutez au moins un exercice avant l\'envoi');

    await this.programRepo.update(programId, { sent: true });
    if (program.previousId) {
      await this.programRepo.update(program.previousId, { archived: true });
      await this.changeRepo.update({ program: { id: program.previousId } }, { status: ChangeStatus.DONE });
    }
    await this.mailService.notifyProgramSent(program.client?.user?.email, program.version > 1);
    return this.findById(programId);
  }

  // ── Action du client ────────────────────────────────────────────────────────

  async requestChange(actor: Actor, programId: number, dto: CreateChangeRequestDto) {
    const program = await this.findByIdFor(actor, programId);
    if (program.archived) throw new ConflictException('Une version plus récente de ce programme existe déjà');
    if (!program.client.healthConsentAt) {
      throw new BadRequestException('Vous avez retiré votre consentement : cette demande ne peut pas être enregistrée');
    }
    if (dto.dayNumber && !program.days.some((d) => d.dayNumber === dto.dayNumber)) {
      throw new BadRequestException("Ce jour n'existe pas dans le programme");
    }
    if (program.pendingChange) throw new ConflictException('Une demande est déjà en attente pour ce programme');

    const saved = await this.changeRepo.save(
      this.changeRepo.create({
        program: { id: programId } as any,
        reason: dto.reason,
        dayNumber: dto.dayNumber ?? null,
        message: dto.message,
        status: ChangeStatus.PENDING,
      }),
    );
    await this.mailService.notifyChangeRequested(program.coach?.email);
    return saved;
  }

  /** Associe à chaque programme la demande en attente, sur lui-même ou sur la version qu'il remplace. */
  private async withPendingChange(programs: Program[]): Promise<ProgramWithChange[]> {
    const ids = programs.flatMap((p) => [p.id, p.previousId]).filter(Boolean);
    if (!ids.length) return programs;
    const changes = await this.changeRepo.find({
      where: { program: { id: In(ids) }, status: ChangeStatus.PENDING },
      relations: ['program'],
      loadEagerRelations: false,
    });
    return programs.map((p) =>
      Object.assign(p, { pendingChange: changes.find((c) => c.program.id === p.id || c.program.id === p.previousId) }),
    );
  }

  // ── Lectures ────────────────────────────────────────────────────────────────

  private async findById(id: number) {
    const program = await this.programRepo.findOne({ where: { id }, relations: PROGRAM_RELATIONS });
    if (!program) throw new NotFoundException('Programme introuvable');
    return program;
  }

  async findByCoach(coachId: number) {
    const programs = await this.programRepo.find({
      where: { coach: { id: coachId }, archived: false },
      relations: ['client', 'coach', 'days'],
      order: { createdAt: 'DESC' },
    });
    return this.withPendingChange(programs);
  }

  async findByClient(userId: number) {
    const client = await this.clientsService.findByUser(userId);
    if (!client) return [];
    const programs = await this.programRepo.find({
      where: { client: { id: client.id }, sent: true, archived: false },
      relations: ['coach', 'days', 'days.exercises', 'days.exercises.exercise'],
      order: { createdAt: 'DESC' },
    });
    return this.withPendingChange(programs);
  }

  findAll() {
    return this.programRepo.find({ relations: ['client', 'coach'] });
  }
}
