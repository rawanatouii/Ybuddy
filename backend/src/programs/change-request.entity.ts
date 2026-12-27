import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, JoinColumn } from 'typeorm';
import { Program } from './program.entity';

export enum ChangeReason {
  TOO_HARD = 'too_hard',
  TOO_EASY = 'too_easy',
  PAIN = 'pain',
  REPLACE = 'replace_exercise',
  SCHEDULE = 'schedule',
  OTHER = 'other',
}

export enum ChangeStatus {
  PENDING = 'pending',
  DONE = 'done',
}

/** Demande de modification d'un programme reçu, remplie par le client. */
@Entity('program_change_requests')
export class ProgramChangeRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Program, { onDelete: 'CASCADE' })
  @JoinColumn()
  program: Program;

  @Column({ type: 'enum', enum: ChangeReason })
  reason: ChangeReason;

  /** Jour concerné. Vide : tout le programme. */
  @Column({ nullable: true })
  dayNumber: number;

  /** Texte libre : il peut contenir une donnée de santé, il est donc effacé au retrait du consentement. */
  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'enum', enum: ChangeStatus, default: ChangeStatus.PENDING })
  status: ChangeStatus;

  @CreateDateColumn()
  createdAt: Date;
}
