import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ChangeReason } from '../change-request.entity';

export class CreateChangeRequestDto {
  @ApiProperty({ enum: ChangeReason })
  @IsEnum(ChangeReason)
  reason: ChangeReason;

  @ApiPropertyOptional({ example: 2, description: 'Jour concerné, vide pour tout le programme' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  dayNumber?: number;

  @ApiProperty({ example: 'Je préfère remplacer les tractions, je n\'ai pas de barre.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(10, { message: 'Expliquez votre demande en 10 caractères minimum' })
  @MaxLength(1000)
  message: string;
}
