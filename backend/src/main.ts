import { NestFactory, Reflector } from '@nestjs/core';
import { ClassSerializerInterceptor, Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const isProduction = process.env.NODE_ENV === 'production';

  // Derrière Caddy, l'IP réelle vient de X-Forwarded-For : indispensable au rate limiting par IP
  if (isProduction) app.set('trust proxy', 1);

  // ── En-têtes de sécurité HTTP (OWASP A02) ────────────────────────────────────
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));

  // ── CORS : une seule origine autorisée, lue dans l'environnement ─────────────
  app.enableCors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' });

  // ── Validation globale des DTO (OWASP A05) ───────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // retire les champs non déclarés dans le DTO
      forbidNonWhitelisted: true, // et rejette la requête si elle en contient
      transform: true,
    }),
  );

  // ── Filet de sécurité : applique @Exclude() si une entité sortait malgré tout ─
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  app.setGlobalPrefix('api');

  // ── Swagger : jamais exposé en production, sauf activation explicite ─────────
  if (!isProduction || process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('Ybuddy API')
      .setDescription('API de la plateforme de coaching Ybuddy')
      .setVersion('1.2.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  new Logger('Bootstrap').log(`API Ybuddy démarrée sur le port ${port}`);
}
bootstrap();
