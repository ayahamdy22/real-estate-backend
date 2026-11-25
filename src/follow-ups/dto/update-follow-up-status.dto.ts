import { IsEnum, IsOptional, IsString } from 'class-validator';
import { FollowUpStatus } from '@prisma/client';

export class UpdateFollowUpStatusDto {
  @IsEnum(FollowUpStatus, { message: 'Invalid follow-up status' })
  status: FollowUpStatus;

  @IsString()
  @IsOptional()
  notes?: string;
}
