import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { SecurityHttpExceptionFilter } from './security/http-exception.filter';
import { SecurityModule } from './security/security.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ClientsModule } from './clients/clients.module';
import { ExercisesModule } from './exercises/exercises.module';
import { ProgramsModule } from './programs/programs.module';
import { RequestsModule } from './requests/requests.module';
import { AdminModule } from './admin/admin.module';
import { CoachesModule } from './coaches/coaches.module';
import { User } from './users/user.entity';
import { Client } from './clients/client.entity';
import { Exercise } from './exercises/exercise.entity';
import { Program } from './programs/program.entity';
import { ProgramDay } from './programs/program-day.entity';
import { ProgramExercise } from './programs/program-exercise.entity';
import { ProgramChangeRequest } from './programs/change-request.entity';
import { Request } from './requests/request.entity';
import { HealthController } from './health/health.controller';
import { RequestLoggerMiddleware } from './common/request-logger.middleware';
import { validateEnv } from './common/env.validation';
import { InitialSchema1766400000000 } from './migrations/1766400000000-InitialSchema';
import { ProgramVersions1766880000000 } from './migrations/1766880000000-ProgramVersions';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // ── Rate limiting par IP (OWASP A06 et A07) ───────────────────────────────
    // 100 requêtes / minute au global : un écran en déclenche 2 à 3, 20 bloquait l'usage normal.
    // Limites plus strictes sur /auth/login (5) et /auth/register (10), voir AuthController.
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get('DB_HOST'),
        port: +config.get('DB_PORT'),
        username: config.get('DB_USERNAME'),
        password: config.get('DB_PASSWORD'),
        database: config.get('DB_DATABASE'),
        entities: [User, Client, Exercise, Program, ProgramDay, ProgramExercise, ProgramChangeRequest, Request],
        // Le schéma n'est synchronisé automatiquement qu'en développement.
        // En production, seules les migrations versionnées modifient la base.
        synchronize: config.get('NODE_ENV') !== 'production',
        migrations: [InitialSchema1766400000000, ProgramVersions1766880000000],
        migrationsRun: config.get('NODE_ENV') === 'production',
      }),
      inject: [ConfigService],
    }),
    SecurityModule,
    AuthModule,
    UsersModule,
    ClientsModule,
    ExercisesModule,
    ProgramsModule,
    RequestsModule,
    AdminModule,
    CoachesModule,
  ],
  controllers: [HealthController],
  providers: [
    // ThrottlerGuard appliqué globalement à toutes les routes
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: SecurityHttpExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
