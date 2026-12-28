import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com', description: 'User email address' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'password123', description: 'User password' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiPropertyOptional({ example: 'jade-fit', description: 'Coach dont le client a ouvert le lien, pour y revenir après confirmation' })
  @IsOptional()
  @Matches(/^[a-z0-9-]{3,30}$/)
  applyTo?: string;
}
