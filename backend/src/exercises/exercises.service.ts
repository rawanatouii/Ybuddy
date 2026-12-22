import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exercise, MuscleGroup } from './exercise.entity';

@Injectable()
export class ExercisesService {
  constructor(@InjectRepository(Exercise) private exerciseRepo: Repository<Exercise>) {}

  async create(data: Partial<Exercise>) {
    const duplicate = await this.exerciseRepo.findOne({ where: { name: data.name } });
    if (duplicate) throw new ConflictException('Un exercice porte déjà ce nom');
    const ex = this.exerciseRepo.create(data);
    return this.exerciseRepo.save(ex);
  }

  findAll(muscleGroup?: MuscleGroup) {
    return this.exerciseRepo.find({ where: muscleGroup ? { muscleGroup } : {}, order: { name: 'ASC' } });
  }

  async findById(id: number) {
    const ex = await this.exerciseRepo.findOne({ where: { id } });
    if (!ex) throw new NotFoundException('Exercice introuvable');
    return ex;
  }

  async update(id: number, data: Partial<Exercise>) {
    await this.findById(id);
    await this.exerciseRepo.update(id, data);
    return this.findById(id);
  }

  async remove(id: number) {
    await this.findById(id);
    try {
      await this.exerciseRepo.delete(id);
    } catch {
      throw new ConflictException('Cet exercice est utilisé dans un programme');
    }
    return { deleted: true };
  }
}
