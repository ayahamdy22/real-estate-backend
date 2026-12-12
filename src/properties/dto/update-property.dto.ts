import { PartialType } from '@nestjs/mapped-types';
import { CreatePropertyDto } from './create-property.dto';
import { IsArray, IsInt, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const arr = Array.isArray(value) ? value : [value];
    return arr
      .map((item) => Number(item))
      .filter((num) => Number.isInteger(num) && num > 0);
  })
  removedImageIds?: number[];
}
