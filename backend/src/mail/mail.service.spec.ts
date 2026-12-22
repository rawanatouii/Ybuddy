import * as nodemailer from 'nodemailer';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const build = (env: Record<string, string>) => new MailService({ get: (key: string) => env[key] } as any);

describe('MailService', () => {
  const sendMail = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
  });

  it('simule l\'envoi quand SMTP n\'est pas configuré', async () => {
    expect(await build({}).notifyNewRequest('coach@test.fr')).toBe(false);
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('envoie l\'e-mail avec un lien vers l\'espace connecté', async () => {
    sendMail.mockResolvedValue({});
    const service = build({ SMTP_HOST: 'smtp.test', FRONTEND_URL: 'https://ybuddy.test' });
    expect(await service.notifyProgramSent('client@test.fr')).toBe(true);
    expect(sendMail.mock.calls[0][0].to).toBe('client@test.fr');
    expect(sendMail.mock.calls[0][0].text).toContain('https://ybuddy.test/client');
  });

  it('envoie un lien de confirmation et signale que l\'envoi est actif', async () => {
    sendMail.mockResolvedValue({});
    const service = build({ SMTP_HOST: 'smtp.test', FRONTEND_URL: 'https://ybuddy.test' });
    await service.sendVerification('a@test.fr', 'abc');
    expect(service.enabled).toBe(true);
    expect(build({}).enabled).toBe(false);
    expect(sendMail.mock.calls[0][0].text).toContain('https://ybuddy.test/verify-email?token=abc');
  });

  it('adapte le message à la réponse du coach', async () => {
    sendMail.mockResolvedValue({});
    const service = build({ SMTP_HOST: 'smtp.test' });
    await service.notifyRequestStatus('client@test.fr', true);
    await service.notifyRequestStatus('client@test.fr', false);
    expect(sendMail.mock.calls[0][0].subject).toContain('acceptée');
    expect(sendMail.mock.calls[1][0].subject).not.toContain('acceptée');
  });

  it('une panne SMTP ne fait pas échouer l\'action métier', async () => {
    sendMail.mockRejectedValue(new Error('SMTP indisponible'));
    expect(await build({ SMTP_HOST: 'smtp.test' }).notifyNewRequest('coach@test.fr')).toBe(false);
  });
});
