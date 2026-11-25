import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateFollowUpDto {
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsNotEmpty({ message: 'Lead ID is required' })
  leadId: number;

  @IsDateString({}, { message: 'Due date must be a valid ISO date string' })
  @IsNotEmpty({ message: 'Due date is required' })
  dueAt: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
