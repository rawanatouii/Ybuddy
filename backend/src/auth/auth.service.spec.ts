import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { User, UserRole } from '../users/user.entity';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service';
import { SecurityLoggerService } from '../security/security-logger.service';

// ── Mock repository ────────────────────────────────────────────────────────────
const mockUser: User = {
  id: 1,
  email: 'coach@ybuddy.com',
  password: '',          // filled per test
  role: UserRole.COACH,
  name: 'Jeanne Coach',
  slug: 'jeanne-coach',
  publicProfileName: 'Jeanne',
  isVerified: true,
  verificationTokenHash: null,
  verificationExpiresAt: null,
  createdAt: new Date(),
  client: null,
  coachRequests: [],
  coachPrograms: [],
};

const mockRepo = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const IP = '127.0.0.1';
const mockSecurityLogger = { loginSuccess: jest.fn(), loginFailure: jest.fn(), registerSuccess: jest.fn() };
const mockMail = { enabled: false, sendVerification: jest.fn() };

const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock.jwt.token'),
};

// ── Suite ──────────────────────────────────────────────────────────────────────
describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: mockRepo },
        { provide: JwtService, useValue: mockJwtService },
        { provide: MailService, useValue: mockMail },
        { provide: SecurityLoggerService, useValue: mockSecurityLogger },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  // ── register ──────────────────────────────────────────────────────────────

  describe('register', () => {
    const dto = {
      email: 'nouveau@ybuddy.com',
      password: 'motdepasse123',
      role: UserRole.CLIENT,
      name: 'Agathe Client',
    };

    it('crée un utilisateur et retourne un token JWT', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      mockRepo.create.mockReturnValue({ ...mockUser, email: dto.email });
      mockRepo.save.mockResolvedValue({ ...mockUser, email: dto.email });

      const result = await service.register(dto, IP);

      expect(mockRepo.findOne).toHaveBeenCalledWith({ where: { email: dto.email } });
      expect(mockRepo.save).toHaveBeenCalledTimes(1);
      expect(result).toHaveProperty('access_token', 'mock.jwt.token');
      expect((result as any).user).toHaveProperty('email', dto.email);
    });

    it('génère un slug automatique si non fourni', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      mockRepo.create.mockImplementation((data) => ({ ...mockUser, ...data }));
      mockRepo.save.mockImplementation((user) => Promise.resolve(user));

      await service.register(dto, IP);

      const createArg = mockRepo.create.mock.calls[0][0];
      expect(createArg.slug).toMatch(/^user-\d+-[a-z0-9]+$/);
    });

    it('utilise le slug fourni si présent', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      mockRepo.create.mockImplementation((data) => ({ ...mockUser, ...data }));
      mockRepo.save.mockImplementation((user) => Promise.resolve(user));

      await service.register({ ...dto, slug: 'mon-slug-perso' }, IP);

      const createArg = mockRepo.create.mock.calls[0][0];
      expect(createArg.slug).toBe('mon-slug-perso');
    });

    it('hache le mot de passe avec bcrypt avant de sauvegarder', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      mockRepo.create.mockImplementation((data) => ({ ...mockUser, ...data }));
      mockRepo.save.mockImplementation((user) => Promise.resolve(user));

      await service.register(dto, IP);

      const createArg = mockRepo.create.mock.calls[0][0];
      const isHashed = await bcrypt.compare(dto.password, createArg.password);
      expect(isHashed).toBe(true);
    });

    it('lève ConflictException si l\'email est déjà utilisé', async () => {
      mockRepo.findOne.mockResolvedValue(mockUser);

      await expect(service.register(dto, IP)).rejects.toThrow(ConflictException);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('lève ConflictException si le slug est déjà pris', async () => {
      mockRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(mockUser);

      await expect(service.register({ ...dto, slug: 'jeanne-coach' }, IP)).rejects.toThrow(ConflictException);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('utilise un coût bcrypt de 12', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      mockRepo.create.mockImplementation((data) => ({ ...mockUser, ...data }));
      mockRepo.save.mockImplementation((user) => Promise.resolve(user));

      await service.register(dto, IP);

      expect(bcrypt.getRounds(mockRepo.create.mock.calls[0][0].password)).toBe(12);
    });

    it('répond 409 et non 500 si deux inscriptions simultanées se croisent', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      mockRepo.create.mockImplementation((data) => ({ ...mockUser, ...data }));
      mockRepo.save.mockRejectedValue({ code: 'ER_DUP_ENTRY' });

      await expect(service.register(dto, IP)).rejects.toThrow(ConflictException);
    });
  });

  // ── login ─────────────────────────────────────────────────────────────────

  describe('login', () => {
    it('retourne un token JWT avec des identifiants valides', async () => {
      const hash = await bcrypt.hash('motdepasse123', 10);
      mockRepo.findOne.mockResolvedValue({ ...mockUser, password: hash });

      const result = await service.login({
        email: 'coach@ybuddy.com',
        password: 'motdepasse123',
      }, IP);

      expect(result).toHaveProperty('access_token', 'mock.jwt.token');
      expect(result.user.email).toBe('coach@ybuddy.com');
      expect(result.user.role).toBe(UserRole.COACH);
    });

    it('lève UnauthorizedException si l\'email n\'existe pas', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(
        service.login({ email: 'inconnu@ybuddy.com', password: 'motdepasse123' }, IP),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockSecurityLogger.loginFailure).toHaveBeenCalledTimes(1);
    });

    it('lève UnauthorizedException si le mot de passe est incorrect', async () => {
      const hash = await bcrypt.hash('bonmotdepasse', 10);
      mockRepo.findOne.mockResolvedValue({ ...mockUser, password: hash });

      await expect(
        service.login({ email: 'coach@ybuddy.com', password: 'mauvais' }, IP),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockSecurityLogger.loginFailure).toHaveBeenCalledTimes(1);
    });

    it('ne retourne jamais le mot de passe hashé dans la réponse', async () => {
      const hash = await bcrypt.hash('motdepasse123', 10);
      mockRepo.findOne.mockResolvedValue({ ...mockUser, password: hash });

      const result = await service.login({
        email: 'coach@ybuddy.com',
        password: 'motdepasse123',
      }, IP);

      expect(result.user).not.toHaveProperty('password');
    });
  });
});
