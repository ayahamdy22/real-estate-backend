import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { PropertyMatchingService } from './property-matching.service';
import { UpdateMatchStatusDto } from './dto/update-property-matching.dto';
import { CreatePropertyMatchingDto } from './dto/create-property-matching.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('matching')
export class PropertyMatchingController {
  constructor(private readonly matchingService: PropertyMatchingService) {}

  @Post('leads/:leadId/run')
  runMatching(
    @CurrentUser() user: ActiveUser,
    @Param('leadId') leadId: string,
  ) {
    return this.matchingService.runMatchingForLead(user, +leadId);
  }

  @Get('leads/:leadId')
  getMatches(@CurrentUser() user: ActiveUser, @Param('leadId') leadId: string) {
    return this.matchingService.getMatchesForLead(user, +leadId);
  }

  @Patch(':matchId/status')
  updateStatus(
    @CurrentUser() user: ActiveUser,
    @Param('matchId') matchId: string,
    @Body() dto: UpdateMatchStatusDto,
  ) {
    return this.matchingService.updateMatchStatus(user, +matchId, dto);
  }

  @Post('interactions')
  recordInteraction(
    @CurrentUser() user: ActiveUser,
    @Body() dto: CreatePropertyMatchingDto,
  ) {
    return this.matchingService.recordPropertyInteraction(user, dto);
  }

  @Get('interactions/leads/:leadId')
  getInteractions(
    @CurrentUser() user: ActiveUser,
    @Param('leadId') leadId: string,
  ) {
    return this.matchingService.getLeadPropertyInteractions(user, +leadId);
  }

  @Post('properties/:propertyId/release-reservation')
  releaseReservation(
    @CurrentUser() user: ActiveUser,
    @Param('propertyId') propertyId: string,
    @Body() body?: { notes?: string },
  ) {
    return this.matchingService.releaseReservation(
      user,
      +propertyId,
      body?.notes,
    );
  }

  @Get('properties/:propertyId/leads')
  getMatchingLeadsForProperty(
    @CurrentUser() user: ActiveUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.matchingService.getMatchingLeadsForProperty(user, +propertyId);
  }
}
