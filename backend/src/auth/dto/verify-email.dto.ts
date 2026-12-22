import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ description: 'Jeton de 64 caractères reçu par e-mail' })
  @Matches(/^[a-f0-9]{64}$/, { message: 'Lien de confirmation invalide' })
  token: string;
}
