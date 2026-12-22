import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { DayType } from '../program-day.entity';

export class SetDayTypeDto {
  @ApiProperty({ enum: DayType })
  @IsEnum(DayType)
  type: DayType;
}
