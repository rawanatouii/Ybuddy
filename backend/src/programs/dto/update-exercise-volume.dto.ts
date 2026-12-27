import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateExerciseVolumeDto {
  @ApiProperty({ example: 4 })
  @IsInt()
  @Min(1)
  @Max(20)
  sets: number;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  @Max(200)
  reps: number;
}
