import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class AddExerciseDto {
  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  exerciseId: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  @Max(20)
  sets: number;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(1)
  @Max(200)
  reps: number;
}
