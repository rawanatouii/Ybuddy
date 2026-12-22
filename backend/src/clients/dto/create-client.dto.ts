import { Equals, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateClientDto {
  @ApiProperty({ example: 'Jane Doe', description: 'Client full name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: true, description: 'Consentement explicite au traitement des données de santé' })
  @Equals(true, { message: 'Le consentement au traitement des données de santé est obligatoire' })
  healthConsent: boolean;

  @ApiPropertyOptional({ example: 25, description: 'Client age' })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(100)
  age?: number;

  @ApiPropertyOptional({ example: 170, description: 'Height in cm' })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(250)
  height?: number;

  @ApiPropertyOptional({ example: 65, description: 'Weight in kg' })
  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(300)
  weight?: number;

  @ApiPropertyOptional({ example: 'Lose weight', description: 'Fitness goal' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  goal?: string;

  @ApiPropertyOptional({ example: 'Software engineer', description: 'Occupation' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  work?: string;

  @ApiPropertyOptional({ example: 'None', description: 'Known diseases' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  diseases?: string;

  @ApiPropertyOptional({ example: 'None', description: 'Past injuries' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  injuries?: string;

  @ApiPropertyOptional({ example: 'Moderate', description: 'Activity level' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  activityLevel?: string;

  @ApiPropertyOptional({ example: 'Omnivore', description: 'Diet type' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  diet?: string;

  @ApiPropertyOptional({ example: 3, description: 'Workouts per week' })
  @IsOptional()
  @IsIn([3, 4, 5])
  workoutFrequency?: number;
}

