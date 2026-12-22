import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { OwnershipException } from './ownership.exception';
import { SecurityLoggerService } from './security-logger.service';

/** Journalise les refus de l'API, puis renvoie la réponse habituelle au client. */
@Catch(HttpException)
export class SecurityHttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly securityLogger: SecurityLoggerService) {}

  catch(exception: HttpException, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<any>();
    const res = http.getResponse<any>();
    const status = exception.getStatus();
    const response: any = exception.getResponse();
    const body = typeof response === 'string' ? { statusCode: status, message: response } : response;

    const context = {
      // req.ip tient compte du seul proxy déclaré (trust proxy). Lire X-Forwarded-For
      // directement permettrait à un attaquant d'inventer son adresse.
      ip: req.ip,
      route: String(req.originalUrl || req.url).split('?')[0],
      method: req.method,
      userId: req.user?.id,
    };

    if (exception instanceof OwnershipException) {
      const { resourceType, resourceId } = exception;
      this.securityLogger.ownershipViolation({ ...context, resourceType, resourceId });
    } else if (status === 429) {
      this.securityLogger.rateLimitExceeded(context);
    } else if (status === 400) {
      this.securityLogger.validationError({ ...context, errors: body.message });
    } else if ((status === 401 || status === 403) && !context.route.endsWith('/auth/login')) {
      // Les échecs de connexion sont déjà journalisés avec leur motif par AuthService
      this.securityLogger.accessDenied({ ...context, statusCode: status });
    }

    res.status(status).json(body);
  }
}
