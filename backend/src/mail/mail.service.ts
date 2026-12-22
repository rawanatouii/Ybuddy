import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

/**
 * Notifications par e-mail (SMTP, Brevo en production).
 * - Aucune donnée de santé dans les messages : seulement un lien vers l'espace connecté.
 * - Une panne SMTP est journalisée mais ne bloque jamais l'action métier.
 * - Sans SMTP_HOST (développement), l'envoi est simulé dans les logs.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly transporter: any;
  private readonly from: string;
  private readonly appUrl: string;

  constructor(config: ConfigService) {
    this.from = config.get('SMTP_FROM') || 'Ybuddy <no-reply@localhost>';
    this.appUrl = config.get('FRONTEND_URL') || 'http://localhost:5173';
    const host = config.get('SMTP_HOST');
    if (host) {
      const port = Number(config.get('SMTP_PORT') || 587);
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        requireTLS: port !== 465,
        auth: { user: config.get('SMTP_USER'), pass: config.get('SMTP_PASS') },
      });
    }
  }

  /** Sans SMTP, la vérification d'adresse est impossible : les comptes sont alors actifs d'emblée. */
  get enabled(): boolean {
    return !!this.transporter;
  }

  sendVerification(email: string, token: string) {
    return this.send(
      email,
      'Confirmez votre adresse e-mail',
      `Bienvenue sur Ybuddy. Confirmez votre adresse : ${this.appUrl}/verify-email?token=${token}\n\nCe lien est valable 24 heures. Si vous n'avez pas créé de compte, ignorez ce message.`,
    );
  }

  notifyNewRequest(coachEmail: string) {
    return this.send(
      coachEmail,
      'Nouvelle demande de coaching',
      `Vous avez reçu une nouvelle demande. Connectez-vous pour la consulter : ${this.appUrl}/coach`,
    );
  }

  notifyRequestStatus(clientEmail: string, approved: boolean) {
    return this.send(
      clientEmail,
      approved ? 'Votre demande a été acceptée' : 'Réponse à votre demande de coaching',
      approved
        ? `Votre coach a accepté votre demande et prépare votre programme : ${this.appUrl}/client`
        : `Votre coach n'a pas pu donner suite à votre demande : ${this.appUrl}/client`,
    );
  }

  notifyProgramSent(clientEmail: string) {
    return this.send(
      clientEmail,
      'Votre programme est prêt',
      `Votre programme d'entraînement est disponible : ${this.appUrl}/client`,
    );
  }

  private async send(to: string, subject: string, text: string): Promise<boolean> {
    if (!to) return false;
    if (!this.transporter) {
      this.logger.log(`Envoi simulé (SMTP non configuré) : ${subject}`);
      return false;
    }
    try {
      await this.transporter.sendMail({ from: this.from, to, subject, text });
      return true;
    } catch (err: any) {
      this.logger.error(`Échec d'envoi « ${subject} » : ${err.message}`);
      return false;
    }
  }
}
