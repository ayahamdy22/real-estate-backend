import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { UserRole } from '@prisma/client';

const ENGLISH_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const NO_ARABIC_PASSWORD_REGEX = /^(?=.*[a-zA-Z])(?=.*\d)[^\u0600-\u06FF]{6,}$/;

export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  name: string;

  @IsEmail({}, { message: 'Invalid email format' })
  @Matches(ENGLISH_EMAIL_REGEX, {
    message: 'Email must contain English characters only',
  })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  @Matches(NO_ARABIC_PASSWORD_REGEX, {
    message:
      'Password must be at least 6 English characters with letters and at least one number',
  })
  password: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsEnum(UserRole, {
    message: 'Role must be OWNER, ADMIN, SALES_MANAGER, or SALES_AGENT',
  })
  role: UserRole;
}
