import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { InteractionsService } from './interactions.service';
import { CreateInteractionDto } from './dto/create-interaction.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('interactions')
export class InteractionsController {
  constructor(private readonly interactionsService: InteractionsService) {}

  @Post()
  create(
    @CurrentUser() user: ActiveUser,
    @Body() createInteractionDto: CreateInteractionDto,
  ) {
    return this.interactionsService.create(user, createInteractionDto);
  }

  @Get('lead/:leadId')
  findByLead(@CurrentUser() user: ActiveUser, @Param('leadId') leadId: string) {
    return this.interactionsService.findByLead(user, +leadId);
  }
}
