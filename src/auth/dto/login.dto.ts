import { IsEmail, IsNotEmpty, IsString, Matches } from 'class-validator';

const ENGLISH_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export class LoginDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @Matches(ENGLISH_EMAIL_REGEX, {
    message: 'Email must contain English characters only',
  })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @Matches(/^[^\u0600-\u06FF]+$/, {
    message: 'Password cannot contain Arabic characters',
  })
  password: string;
}
