import { Injectable, Logger, NestMiddleware } from '@nestjs/common';

/**
 * Journal des requêtes (OWASP A09).
 * On trace méthode, chemin, statut, durée et identifiant utilisateur.
 * On ne trace jamais le corps ni les en-têtes : ils contiennent mots de passe, jetons et données de santé.
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: any, res: any, next: () => void) {
    const start = Date.now();
    const path = String(req.originalUrl || req.url).split('?')[0];

    res.on('finish', () => {
      const line = `${req.method} ${path} ${res.statusCode} ${Date.now() - start}ms user=${req.user?.id ?? '-'} ip=${req.ip}`;
      if (res.statusCode >= 500) this.logger.error(line);
      else if ([401, 403, 404, 429].includes(res.statusCode)) this.logger.warn(line);
      else this.logger.log(line);
    });
    next();
  }
}
