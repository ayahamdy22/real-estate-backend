import { Module } from '@nestjs/common';
import { PropertyMatchingService } from './property-matching.service';
import { PropertyMatchingController } from './property-matching.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PropertyMatchingController],
  providers: [PropertyMatchingService],
  exports: [PropertyMatchingService],
})
export class PropertyMatchingModule {}
