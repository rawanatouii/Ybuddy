import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ProgramsService } from './programs.service';
import { Program } from './program.entity';
import { ProgramChangeRequest } from './change-request.entity';
import { ProgramDay, DayType } from './program-day.entity';
import { ProgramExercise } from './program-exercise.entity';
import { ClientsService } from '../clients/clients.service';
import { ExercisesService } from '../exercises/exercises.service';
import { MailService } from '../mail/mail.service';
import { RequestStatus } from '../requests/request.entity';
import { UserRole } from '../users/user.entity';

const COACH = 2;
const OTHER_COACH = 99;
const mockClient = { id: 1, user: { id: 10, email: 'alice@test.fr' } };
const mockExercise = { id: 5, name: 'Squat', muscleGroup: 'legs' };

const mockProgramRepo = { create: jest.fn(), save: jest.fn(), update: jest.fn(), find: jest.fn(), findOne: jest.fn() };
const mockDayRepo = { create: jest.fn(), save: jest.fn(), update: jest.fn(), findOne: jest.fn() };
const mockPeRepo = { create: jest.fn(), save: jest.fn(), delete: jest.fn(), findOne: jest.fn() };
const mockChangeRepo = { create: jest.fn(), save: jest.fn(), update: jest.fn(), find: jest.fn() };
const mockClientsService = { findOneForCoach: jest.fn(), findByUser: jest.fn() };
const mockExercisesService = { findById: jest.fn() };
const mockMailService = { notifyProgramSent: jest.fn() };

const buildProgram = (overrides: object = {}) => ({
  id: 1,
  sent: false,
  client: mockClient,
  coach: { id: COACH },
  days: [{ id: 3, dayNumber: 1, type: DayType.WORKOUT, exercises: [{ id: 10 }] }],
  ...overrides,
});
const buildDay = (program: object = buildProgram(), type = DayType.WORKOUT) => ({ id: 3, dayNumber: 1, type, program });

describe('ProgramsService', () => {
  let service: ProgramsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgramsService,
        { provide: getRepositoryToken(Program), useValue: mockProgramRepo },
        { provide: getRepositoryToken(ProgramDay), useValue: mockDayRepo },
        { provide: getRepositoryToken(ProgramExercise), useValue: mockPeRepo },
        { provide: getRepositoryToken(ProgramChangeRequest), useValue: mockChangeRepo },
        { provide: ClientsService, useValue: mockClientsService },
        { provide: ExercisesService, useValue: mockExercisesService },
        { provide: MailService, useValue: mockMailService },
      ],
    }).compile();

    service = module.get<ProgramsService>(ProgramsService);
    jest.resetAllMocks();
    mockChangeRepo.find.mockResolvedValue([]);
  });

  describe('createProgram', () => {
    it('crée le programme et génère le bon nombre de jours', async () => {
      mockClientsService.findOneForCoach.mockResolvedValue(mockClient);
      mockProgramRepo.create.mockImplementation((p) => p);
      mockProgramRepo.save.mockResolvedValue({ id: 1 });
      mockDayRepo.create.mockImplementation((d) => d);
      mockProgramRepo.findOne.mockResolvedValue(buildProgram());

      const result = await service.createProgram(COACH, { clientId: 1, duration: '4 semaines', days: 7 });

      expect(mockProgramRepo.save).toHaveBeenCalledTimes(1);
      expect(mockDayRepo.save).toHaveBeenCalledTimes(7);
      expect(result.id).toBe(1);
    });

    it('exige une demande acceptée par ce coach', async () => {
      mockClientsService.findOneForCoach.mockRejectedValue(new NotFoundException());

      await expect(service.createProgram(COACH, { clientId: 1, days: 7 })).rejects.toThrow(NotFoundException);
      expect(mockClientsService.findOneForCoach).toHaveBeenCalledWith(COACH, 1, [RequestStatus.APPROVED]);
      expect(mockProgramRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('addExerciseToDay', () => {
    it('ajoute un exercice avec les séries et répétitions choisies', async () => {
      mockDayRepo.findOne.mockResolvedValue(buildDay());
      mockExercisesService.findById.mockResolvedValue(mockExercise);
      mockPeRepo.create.mockImplementation((pe) => pe);
      mockPeRepo.save.mockImplementation((pe) => Promise.resolve(pe));

      const result = await service.addExerciseToDay(COACH, 3, 5, 4, 12);

      expect(result).toMatchObject({ exercise: mockExercise, sets: 4, reps: 12 });
    });

    it('lève NotFoundException si le jour n\'existe pas', async () => {
      mockDayRepo.findOne.mockResolvedValue(null);
      await expect(service.addExerciseToDay(COACH, 999, 5, 3, 10)).rejects.toThrow(NotFoundException);
    });

    it('refuse un autre coach que l\'auteur', async () => {
      mockDayRepo.findOne.mockResolvedValue(buildDay());
      await expect(service.addExerciseToDay(OTHER_COACH, 3, 5, 3, 10)).rejects.toThrow(NotFoundException);
      expect(mockPeRepo.save).not.toHaveBeenCalled();
    });

    it('refuse un programme déjà envoyé', async () => {
      mockDayRepo.findOne.mockResolvedValue(buildDay(buildProgram({ sent: true })));
      await expect(service.addExerciseToDay(COACH, 3, 5, 3, 10)).rejects.toThrow(ConflictException);
    });

    it('refuse un jour de repos', async () => {
      mockDayRepo.findOne.mockResolvedValue(buildDay(buildProgram(), DayType.REST));
      await expect(service.addExerciseToDay(COACH, 3, 5, 3, 10)).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeExerciseFromDay', () => {
    it('supprime un exercice de son propre programme', async () => {
      mockPeRepo.findOne.mockResolvedValue({ id: 10, programDay: buildDay() });
      await service.removeExerciseFromDay(COACH, 10);
      expect(mockPeRepo.delete).toHaveBeenCalledWith(10);
    });

    it('refuse de supprimer l\'exercice d\'un autre coach', async () => {
      mockPeRepo.findOne.mockResolvedValue({ id: 10, programDay: buildDay() });
      await expect(service.removeExerciseFromDay(OTHER_COACH, 10)).rejects.toThrow(NotFoundException);
      expect(mockPeRepo.delete).not.toHaveBeenCalled();
    });
  });

  describe('setDayType', () => {
    it.each([DayType.REST, DayType.WORKOUT])('passe un jour en %s', async (type) => {
      mockDayRepo.findOne.mockResolvedValue(buildDay());
      const result = await service.setDayType(COACH, 3, type);
      expect(mockDayRepo.update).toHaveBeenCalledWith(3, { type });
      expect(result.type).toBe(type);
    });
  });

  describe('sendToClient', () => {
    it('verrouille le programme et notifie le client', async () => {
      mockProgramRepo.findOne.mockResolvedValue(buildProgram());
      await service.sendToClient(COACH, 1);
      expect(mockProgramRepo.update).toHaveBeenCalledWith(1, { sent: true });
      expect(mockMailService.notifyProgramSent).toHaveBeenCalledWith('alice@test.fr', false);
    });

    it('refuse un programme sans exercice', async () => {
      mockProgramRepo.findOne.mockResolvedValue(buildProgram({ days: [] }));
      await expect(service.sendToClient(COACH, 1)).rejects.toThrow(BadRequestException);
      expect(mockProgramRepo.update).not.toHaveBeenCalled();
    });

    it('refuse un autre coach que l\'auteur', async () => {
      mockProgramRepo.findOne.mockResolvedValue(buildProgram());
      await expect(service.sendToClient(OTHER_COACH, 1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByIdFor', () => {
    it.each([
      ['l\'admin', { id: 1, role: UserRole.ADMIN }, false],
      ['le coach auteur', { id: COACH, role: UserRole.COACH }, false],
      ['le client destinataire après envoi', { id: 10, role: UserRole.CLIENT }, true],
    ])('autorise %s', async (_label, actor, sent) => {
      mockProgramRepo.findOne.mockResolvedValue(buildProgram({ sent }));
      expect((await service.findByIdFor(actor, 1)).id).toBe(1);
    });

    it.each([
      ['un autre coach', { id: OTHER_COACH, role: UserRole.COACH }, true],
      ['un autre client', { id: 11, role: UserRole.CLIENT }, true],
      ['le client avant envoi', { id: 10, role: UserRole.CLIENT }, false],
    ])('refuse %s', async (_label, actor, sent) => {
      mockProgramRepo.findOne.mockResolvedValue(buildProgram({ sent }));
      await expect(service.findByIdFor(actor, 1)).rejects.toThrow(NotFoundException);
    });

    it('lève NotFoundException si le programme n\'existe pas', async () => {
      mockProgramRepo.findOne.mockResolvedValue(null);
      await expect(service.findByIdFor({ id: 1, role: UserRole.ADMIN }, 999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByClient', () => {
    it('retourne uniquement les programmes envoyés au client', async () => {
      mockClientsService.findByUser.mockResolvedValue({ id: 1 });
      mockProgramRepo.find.mockResolvedValue([{ id: 1 }, { id: 2 }]);
      const result = await service.findByClient(10);
      expect(mockProgramRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { client: { id: 1 }, sent: true, archived: false } }),
      );
      expect(result).toHaveLength(2);
    });

    it('retourne un tableau vide si le client n\'existe pas', async () => {
      mockClientsService.findByUser.mockResolvedValue(null);
      expect(await service.findByClient(999)).toEqual([]);
      expect(mockProgramRepo.find).not.toHaveBeenCalled();
    });
  });

  it('findByCoach retourne les programmes du coach triés par date', async () => {
    mockProgramRepo.find.mockResolvedValue([{ id: 2 }, { id: 1 }]);
    await service.findByCoach(COACH);
    expect(mockProgramRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { coach: { id: COACH }, archived: false }, order: { createdAt: 'DESC' } }),
    );
  });
});
