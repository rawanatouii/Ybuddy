import { ClassSerializerInterceptor, INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { AdminController } from '../admin/admin.controller';
import { AdminService } from '../admin/admin.service';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { Client } from '../clients/client.entity';
import { ClientsController } from '../clients/clients.controller';
import { ClientsService } from '../clients/clients.service';
import { CoachesController } from '../coaches/coaches.controller';
import { Exercise } from '../exercises/exercise.entity';
import { ExercisesController } from '../exercises/exercises.controller';
import { ExercisesService } from '../exercises/exercises.service';
import { MailService } from '../mail/mail.service';
import { ProgramChangeRequest } from '../programs/change-request.entity';
import { ProgramDay } from '../programs/program-day.entity';
import { ProgramExercise } from '../programs/program-exercise.entity';
import { Program } from '../programs/program.entity';
import { ProgramsController } from '../programs/programs.controller';
import { ProgramsService } from '../programs/programs.service';
import { Request } from '../requests/request.entity';
import { RequestsController } from '../requests/requests.controller';
import { RequestsService } from '../requests/requests.service';
import { SecurityHttpExceptionFilter } from '../security/http-exception.filter';
import { SecurityLoggerService } from '../security/security-logger.service';
import { User, UserRole } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { InMemoryRepository } from './in-memory.repository';

export const FAKE_HASH = '$2a$12$HASH_QUI_NE_DOIT_JAMAIS_SORTIR';
const SECRET = 'secret-de-test-uniquement-0123456789abcdef';

/** Démarre la vraie chaîne HTTP (garde, rôles, validation, contrôleurs, services) sans base ni SMTP. */
export async function createTestApp() {
  const users: InMemoryRepository = new InMemoryRepository((u) => ({
    client: clients.rows.find((c) => c.user.id === u.id) ?? null,
  }));
  const requests: InMemoryRepository = new InMemoryRepository();
  const clients: InMemoryRepository = new InMemoryRepository((c) => ({ requests: requests.rows.filter((r) => r.client.id === c.id) }));
  const exercises = new InMemoryRepository();
  const programExercises: InMemoryRepository = new InMemoryRepository((pe) => ({
    programDay: days.rows.map(withProgram).find((d) => d.id === pe.programDay.id),
  }));
  const withProgram = (d: any) => ({ ...d, program: programs.rows.find((p) => p.id === d.program.id) });
  const days: InMemoryRepository = new InMemoryRepository((d) => ({
    program: programs.rows.find((p) => p.id === d.program.id),
    exercises: programExercises.rows.filter((pe) => pe.programDay.id === d.id),
  }));
  const programs: InMemoryRepository = new InMemoryRepository((p) => ({
    coach: users.rows.find((u) => u.id === p.coach.id),
    days: days.rows
      .filter((d) => d.program.id === p.id)
      .map((d) => ({ ...d, exercises: programExercises.rows.filter((pe) => pe.programDay.id === d.id) })),
  }));

  // Reproduit la cascade TypeORM : enregistrer un programme enregistre ses jours et leurs exercices
  const saveProgram = programs.save.bind(programs);
  programs.save = async (entity: any) => {
    const { days: newDays = [], ...program } = entity;
    const saved = await saveProgram(program);
    saved.client = clients.rows.find((c) => c.id === saved.client.id);
    for (const { exercises: items = [], ...day } of newDays) {
      const savedDay = await days.save({ ...day, program: { id: saved.id } });
      for (const pe of items) {
        await programExercises.save({
          ...pe,
          exercise: exercises.rows.find((e) => e.id === pe.exercise.id),
          programDay: { id: savedDay.id },
        });
      }
    }
    return saved;
  };
  const changeRequests: InMemoryRepository = new InMemoryRepository((c) => ({
    program: programs.rows.find((p) => p.id === c.program.id),
  }));

  const mail = {
    status: 'off',
    enabled: false,
    sendVerification: jest.fn(),
    notifyNewRequest: jest.fn(),
    notifyRequestStatus: jest.fn(),
    notifyProgramSent: jest.fn(),
    notifyChangeRequested: jest.fn(),
  };

  const securityLogger = {
    loginSuccess: jest.fn(),
    loginFailure: jest.fn(),
    registerSuccess: jest.fn(),
    emailVerified: jest.fn(),
    accessDenied: jest.fn(),
    rateLimitExceeded: jest.fn(),
    validationError: jest.fn(),
    ownershipViolation: jest.fn(),
  };

  const repositories = new Map<any, InMemoryRepository>([
    [User, users],
    [Client, clients],
    [Request, requests],
    [Program, programs],
  ]);
  const manager = { delete: (entity: any, where: any) => repositories.get(entity).deleteWhere(where) };
  const dataSource = { transaction: (work: (m: typeof manager) => Promise<void>) => work(manager) };

  const moduleRef = await Test.createTestingModule({
    imports: [
      PassportModule,
      JwtModule.register({ secret: SECRET, signOptions: { algorithm: 'HS256', expiresIn: '24h' } }),
      ThrottlerModule.forRoot([{ ttl: 60000, limit: 1000 }]),
    ],
    controllers: [
      AuthController,
      CoachesController,
      ClientsController,
      RequestsController,
      ProgramsController,
      ExercisesController,
      AdminController,
    ],
    providers: [
      AuthService,
      UsersService,
      ClientsService,
      RequestsService,
      ProgramsService,
      ExercisesService,
      AdminService,
      JwtStrategy,
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      { provide: APP_FILTER, useClass: SecurityHttpExceptionFilter },
      { provide: SecurityLoggerService, useValue: securityLogger },
      { provide: MailService, useValue: mail },
      { provide: ConfigService, useValue: { get: (key: string) => (key === 'JWT_SECRET' ? SECRET : undefined) } },
      { provide: getDataSourceToken(), useValue: dataSource },
      { provide: getRepositoryToken(User), useValue: users },
      { provide: getRepositoryToken(Client), useValue: clients },
      { provide: getRepositoryToken(Request), useValue: requests },
      { provide: getRepositoryToken(Exercise), useValue: exercises },
      { provide: getRepositoryToken(Program), useValue: programs },
      { provide: getRepositoryToken(ProgramChangeRequest), useValue: changeRequests },
      { provide: getRepositoryToken(ProgramDay), useValue: days },
      { provide: getRepositoryToken(ProgramExercise), useValue: programExercises },
    ],
  }).compile();

  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const jwt = moduleRef.get(JwtService);

  /** Crée un compte directement en base et renvoie son jeton. */
  const addUser = async (slug: string, role: UserRole) => {
    const user = await users.save({
      email: `${slug}@secret.test`,
      password: FAKE_HASH,
      role,
      slug,
      isVerified: true,
      name: slug,
      publicProfileName: slug,
    });
    return { user, token: jwt.sign({ sub: user.id, email: user.email, role }) };
  };

  /** Appel HTTP réel. `raw` permet de chercher un secret n'importe où dans la réponse. */
  const call = async (method: string, path: string, token?: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...headers,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await res.text();
    return { status: res.status, raw, body: raw ? JSON.parse(raw) : null };
  };

  return { app, call, addUser, mail, securityLogger, jwt, exercises, users, clients, programs, requests, changeRequests };
}
