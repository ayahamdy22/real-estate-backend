import { IsInt, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

export class AssignLeadDto {
  @Type(() => Number)
  @IsInt({ message: 'ownerId must be a valid user ID' })
  @IsNotEmpty({ message: 'ownerId is required' })
  ownerId: number;
}
