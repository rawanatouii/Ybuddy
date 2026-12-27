import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';

export class SetDayTitleDto {
  @ApiProperty({ example: 'Pull', description: 'Chaîne vide pour retirer le titre' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(60)
  title: string;
}
