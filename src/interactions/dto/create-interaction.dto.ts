import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsDateString,
  IsInt,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { InteractionType } from '@prisma/client';

export class CreateInteractionDto {
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsNotEmpty({ message: 'Lead ID is required' })
  leadId: number;

  @IsEnum(InteractionType, { message: 'Invalid interaction type' })
  @IsNotEmpty({ message: 'Interaction type is required' })
  type: InteractionType;

  @IsString()
  @IsNotEmpty({ message: 'Interaction content is required' })
  content: string;

  @IsDateString({}, { message: 'Invalid follow-up date format (ISO 8601)' })
  @IsOptional()
  nextFollowUpAt?: string;
}
