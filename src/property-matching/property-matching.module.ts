import { Module } from '@nestjs/common';
import { PropertyMatchingService } from './property-matching.service';
import { PropertyMatchingController } from './property-matching.controller';

@Module({
  controllers: [PropertyMatchingController],
  providers: [PropertyMatchingService],
})
export class PropertyMatchingModule {}
