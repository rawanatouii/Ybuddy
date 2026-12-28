import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../users/user.entity';

/** Rôles ouverts à l'inscription. ADMIN en est volontairement exclu (élévation de privilèges). */
export const SELF_REGISTER_ROLES = [UserRole.CLIENT, UserRole.COACH];

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com', description: 'User email address' })
  @IsEmail()
  email: string;

  // Recommandation CNIL (délibération 2022-100) : 12 caractères et 4 types, soit 80 bits d'entropie.
  // 72 caractères maximum : au-delà, bcrypt ignore la fin du mot de passe.
  @ApiProperty({ example: 'Entrainement#2026', description: 'Mot de passe (12 caractères, 4 types)' })
  @IsString()
  @MinLength(12, { message: 'Le mot de passe doit contenir au moins 12 caractères' })
  @MaxLength(72)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message: 'Le mot de passe doit contenir une minuscule, une majuscule, un chiffre et un caractère spécial',
  })
  password: string;

  @ApiProperty({ enum: SELF_REGISTER_ROLES, example: UserRole.CLIENT, description: 'User role' })
  @IsIn(SELF_REGISTER_ROLES)
  role: UserRole;

  @ApiPropertyOptional({ example: 'John Doe', description: 'User full name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 'john-doe', description: 'Public profile slug' })
  @IsOptional()
  @Matches(/^[a-z0-9-]{3,30}$/, { message: 'Le slug accepte 3 à 30 minuscules, chiffres ou tirets' })
  slug?: string;

  @ApiPropertyOptional({ example: 'John', description: 'Public profile name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  publicProfileName?: string;

  @ApiPropertyOptional({ example: 'jade-fit', description: 'Coach dont le client a ouvert le lien, pour y revenir après confirmation' })
  @IsOptional()
  @Matches(/^[a-z0-9-]{3,30}$/)
  applyTo?: string;
}
