import { Injectable } from '@nestjs/common';
import { join } from 'path';
import * as winston from 'winston';

export type LoginFailureReason = 'invalid_credentials' | 'email_not_verified' | 'user_not_found';

/** r***@cpe.fr : assez pour repérer une attaque ciblée, sans conserver l'adresse en clair (RGPD). */
export function maskEmail(email: string): string {
  const [local, domain] = String(email).split('@');
  return domain ? `${local.slice(0, 1)}***@${domain}` : '***';
}

/**
 * Journal de sécurité (OWASP A09), séparé du journal HTTP.
 * Un événement par ligne, en JSON, sur la console et dans logs/security.log.
 * Ni mot de passe, ni jeton, ni donnée de santé, ni adresse e-mail complète.
 */
@Injectable()
export class SecurityLoggerService {
  private readonly logger = winston.createLogger({
    level: 'info',
    silent: process.env.NODE_ENV === 'test',
    format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
    transports: [
      new winston.transports.Console(),
      // Winston crée le dossier. 5 fichiers de 10 Mo au maximum, les plus anciens sont effacés.
      new winston.transports.File({
        filename: join(process.env.LOG_DIR || 'logs', 'security.log'),
        maxsize: 10 * 1024 * 1024,
        maxFiles: 5,
        tailable: true,
      }),
    ],
  });

  loginSuccess(userId: number, ip: string) {
    this.write('info', 'AUTH_LOGIN_SUCCESS', { userId, ip });
  }

  loginFailure(email: string, ip: string, reason: LoginFailureReason) {
    this.write('warn', 'AUTH_LOGIN_FAILURE', { email: maskEmail(email), ip, reason });
  }

  registerSuccess(userId: number, role: string, ip: string) {
    this.write('info', 'AUTH_REGISTER', { userId, role, ip });
  }

  emailVerified(userId: number, ip: string) {
    this.write('info', 'AUTH_EMAIL_VERIFIED', { userId, ip });
  }

  accessDenied(details: { ip: string; route: string; method: string; statusCode: number; userId?: number }) {
    this.write('warn', 'ACCESS_DENIED', details);
  }

  rateLimitExceeded(details: { ip: string; route: string; method: string }) {
    this.write('warn', 'RATE_LIMIT_EXCEEDED', details);
  }

  validationError(details: { ip: string; route: string; method: string; userId?: number; errors?: unknown }) {
    this.write('info', 'VALIDATION_ERROR', details);
  }

  /** Tentative d'accès à la ressource d'un tiers : l'événement le plus important du journal. */
  ownershipViolation(details: {
    ip: string;
    route: string;
    method: string;
    userId?: number;
    resourceType: string;
    resourceId: number;
  }) {
    this.write('warn', 'OWNERSHIP_VIOLATION', details);
  }

  private write(level: 'info' | 'warn', event: string, details: Record<string, unknown>) {
    this.logger.log(level, event, details);
  }
}
