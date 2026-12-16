import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

const NO_ARABIC_PASSWORD_REGEX = /^(?=.*[a-zA-Z])(?=.*\d)[^\u0600-\u06FF]{6,}$/;

export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Current password is required' })
  currentPassword: string;

  @IsString()
  @MinLength(6, { message: 'New password must be at least 6 characters' })
  @Matches(NO_ARABIC_PASSWORD_REGEX, {
    message:
      'New password must be at least 6 English characters with letters and at least one number',
  })
  newPassword: string;
}
