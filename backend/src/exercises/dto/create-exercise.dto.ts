import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MuscleGroup } from '../exercise.entity';

export class CreateExerciseDto {
  @ApiProperty({ example: 'Bench Press', description: 'Exercise name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ enum: MuscleGroup, example: MuscleGroup.CHEST, description: 'Target muscle group' })
  @IsEnum(MuscleGroup)
  muscleGroup: MuscleGroup;

  @ApiPropertyOptional({ example: 'https://example.com/bench.gif', description: 'GIF demonstration URL' })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(255)
  gifUrl?: string;

  @ApiPropertyOptional({ example: 'Lie on bench, press bar up', description: 'Exercise instructions' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

