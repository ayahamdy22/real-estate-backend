import {
  IsOptional,
  IsEnum,
  IsNumber,
  IsString,
  IsInt,
  Min,
} from 'class-validator';
import { PropertyType, PropertyStatus } from '@prisma/client';
import { Type } from 'class-transformer';

export class FilterPropertyDto {
  @IsEnum(PropertyType)
  @IsOptional()
  propertyType?: PropertyType;

  @IsEnum(PropertyStatus)
  @IsOptional()
  status?: PropertyStatus;

  @IsInt()
  @IsOptional()
  @Type(() => Number)
  areaId?: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  minPrice?: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  maxPrice?: number;

  @IsInt()
  @IsOptional()
  @Type(() => Number)
  bedrooms?: number;

  @IsString()
  @IsOptional()
  search?: string;

  // Pagination & Sorting
  @IsInt()
  @Min(1)
  @IsOptional()
  @Type(() => Number)
  page?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  @Type(() => Number)
  limit?: number;

  @IsString()
  @IsOptional()
  sort?: string;
}
