import { maskEmail, SecurityLoggerService } from './security-logger.service';

describe('SecurityLoggerService', () => {
  const setup = () => {
    const service = new SecurityLoggerService();
    const log = jest.fn();
    (service as any).logger = { log };
    return { service, log };
  };

  it('masque les adresses e-mail', () => {
    expect(maskEmail('rawan@exemple.fr')).toBe('r***@exemple.fr');
    expect(maskEmail('saisie-invalide')).toBe('***');
  });

  it('un échec de connexion indique le motif, sans adresse complète', () => {
    const { service, log } = setup();
    service.loginFailure('rawan@exemple.fr', '127.0.0.1', 'invalid_credentials');
    expect(log).toHaveBeenCalledWith('warn', 'AUTH_LOGIN_FAILURE', {
      email: 'r***@exemple.fr',
      ip: '127.0.0.1',
      reason: 'invalid_credentials',
    });
  });

  it('une violation de propriété est un avertissement', () => {
    const { service, log } = setup();
    const details = { ip: '127.0.0.1', route: '/api/programs/1', method: 'GET', userId: 2, resourceType: 'program', resourceId: 1 };
    service.ownershipViolation(details);
    expect(log).toHaveBeenCalledWith('warn', 'OWNERSHIP_VIOLATION', details);
  });

  it('écrit les autres événements avec leur niveau', () => {
    const { service, log } = setup();
    service.loginSuccess(1, 'ip');
    service.registerSuccess(1, 'COACH', 'ip');
    service.emailVerified(1, 'ip');
    service.accessDenied({ ip: 'ip', route: '/', method: 'GET', statusCode: 403 });
    service.rateLimitExceeded({ ip: 'ip', route: '/', method: 'GET' });
    service.validationError({ ip: 'ip', route: '/', method: 'GET' });
    expect(log.mock.calls.map((c) => c[1])).toEqual([
      'AUTH_LOGIN_SUCCESS', 'AUTH_REGISTER', 'AUTH_EMAIL_VERIFIED', 'ACCESS_DENIED', 'RATE_LIMIT_EXCEEDED', 'VALIDATION_ERROR',
    ]);
    expect(log.mock.calls.map((c) => c[0])).toEqual(['info', 'info', 'info', 'warn', 'warn', 'info']);
  });
});
