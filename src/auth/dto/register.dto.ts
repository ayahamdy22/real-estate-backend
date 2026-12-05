import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

const ENGLISH_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d@$!%*?&#^()_\-+=]{6,}$/;

export class RegisterDto {
  @IsString()
  @IsNotEmpty({ message: 'Agency name is required' })
  companyName: string;

  @IsEmail({}, { message: 'Please provide a valid company email' })
  @Matches(ENGLISH_EMAIL_REGEX, {
    message: 'Company email must contain English characters only',
  })
  @IsNotEmpty({ message: 'Company email is required' })
  companyEmail: string;

  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  userName: string;

  @IsEmail({}, { message: 'Please provide a valid login email' })
  @Matches(ENGLISH_EMAIL_REGEX, {
    message: 'Login email must contain English characters only',
  })
  @IsNotEmpty({ message: 'Login email is required' })
  userEmail: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  @Matches(STRONG_PASSWORD_REGEX, {
    message:
      'Password must be at least 6 English characters with uppercase, lowercase, and a number',
  })
  password: string;
}
