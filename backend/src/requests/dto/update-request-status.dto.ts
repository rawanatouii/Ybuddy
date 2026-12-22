import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { RequestStatus } from '../request.entity';

export class UpdateRequestStatusDto {
  @ApiProperty({ enum: [RequestStatus.APPROVED, RequestStatus.REJECTED] })
  @IsIn([RequestStatus.APPROVED, RequestStatus.REJECTED])
  status: RequestStatus;
}
