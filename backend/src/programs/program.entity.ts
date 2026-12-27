import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { Client } from '../clients/client.entity';
import { User } from '../users/user.entity';
import { ProgramDay } from './program-day.entity';

@Entity('programs')
export class Program {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Client, (client) => client.programs, { eager: true })
  @JoinColumn()
  client: Client;

  @ManyToOne(() => User, (user) => user.coachPrograms, { eager: true })
  @JoinColumn()
  coach: User;

  @Column({ nullable: true })
  startDate: Date;

  @Column({ nullable: true })
  duration: string;

  @Column({ default: false })
  sent: boolean;

  /** Un programme envoyé ne change plus : le modifier crée la version suivante. */
  @Column({ default: 1 })
  version: number;

  /** Version dont ce programme est la révision. */
  @Column({ nullable: true })
  previousId: number;

  /** Vrai quand une version plus récente a été envoyée au client. */
  @Column({ default: false })
  archived: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => ProgramDay, (day) => day.program, { cascade: true, eager: true })
  days: ProgramDay[];
}
