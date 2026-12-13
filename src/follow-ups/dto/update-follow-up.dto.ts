import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { FollowUpStatus } from '@prisma/client';

export class UpdateFollowUpDto {
  @IsDateString()
  @IsOptional()
  dueAt?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateFollowUpStatusDto {
  @IsEnum(FollowUpStatus)
  status: FollowUpStatus;

  @IsString()
  @IsOptional()
  notes?: string;
}
