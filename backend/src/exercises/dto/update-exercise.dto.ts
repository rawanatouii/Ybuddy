import { PartialType } from '@nestjs/swagger';
import { CreateExerciseDto } from './create-exercise.dto';

/** Vraie classe (et non Partial<>) : sans elle, ValidationPipe ne valide rien. */
export class UpdateExerciseDto extends PartialType(CreateExerciseDto) {}
