import { IsOptional, IsEnum, IsNumber, IsString } from 'class-validator';
import { PropertyType, PropertyStatus } from '@prisma/client';
import { Type } from 'class-transformer';

export class FilterPropertyDto {
  @IsEnum(PropertyType)
  @IsOptional()
  propertyType?: PropertyType;

  @IsEnum(PropertyStatus)
  @IsOptional()
  status?: PropertyStatus;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  maxPrice: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  minPrice: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  bedrooms?: number;

  @IsString()
  @IsOptional()
  search?: string;
}
