import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { LeadPropertyInteractionType } from '@prisma/client';

export class CreatePropertyMatchingDto {
  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  leadId: number;

  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  propertyId: number;

  @IsEnum(LeadPropertyInteractionType)
  @IsNotEmpty()
  type: LeadPropertyInteractionType;

  @IsString()
  @IsOptional()
  notes?: string;
}
