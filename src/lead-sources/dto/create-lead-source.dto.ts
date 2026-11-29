import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateLeadSourceDto {
  @IsString()
  @IsNotEmpty({ message: 'Lead source name is required' })
  name: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
