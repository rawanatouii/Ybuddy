import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany, OneToOne } from 'typeorm';
import { Exclude } from 'class-transformer';
import { Client } from '../clients/client.entity';
import { Request } from '../requests/request.entity';
import { Program } from '../programs/program.entity';

export enum UserRole {
  ADMIN = 'ADMIN',
  COACH = 'COACH',
  CLIENT = 'CLIENT',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  email: string;

  // select: false → jamais chargé par une requête, sauf demande explicite (login)
  // @Exclude()    → jamais sérialisé dans une réponse
  @Exclude()
  @Column({ select: false })
  password: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.CLIENT })
  role: UserRole;

  @Column({ nullable: false, unique: true })
  slug: string;

  @Column({ nullable: false })
  publicProfileName: string;

  @Column({ nullable: true })
  name: string;

  @Column({ default: false })
  isVerified: boolean;

  /** Empreinte SHA-256 du jeton envoyé par e-mail : une fuite de la base ne permet pas d'activer un compte. */
  @Exclude()
  @Column({ nullable: true, select: false })
  verificationTokenHash: string;

  @Exclude()
  @Column({ nullable: true, type: 'datetime', select: false })
  verificationExpiresAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @OneToOne(() => Client, (client) => client.user, { nullable: true })
  client: Client;

  @OneToMany(() => Request, (req) => req.coach, { nullable: true })
  coachRequests: Request[];

  @OneToMany(() => Program, (prog) => prog.coach, { nullable: true })
  coachPrograms: Program[];
}
