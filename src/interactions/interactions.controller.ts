import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { InteractionsService } from './interactions.service';
import { CreateInteractionDto } from './dto/create-interaction.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('interactions')
export class InteractionsController {
  constructor(private readonly interactionsService: InteractionsService) {}

  @Post()
  create(
    @CurrentUser() user: ActiveUser,
    @Body() createInteractionDto: CreateInteractionDto,
  ) {
    return this.interactionsService.create(
      user.companyId,
      user.userId,
      createInteractionDto,
    );
  }

  @Get('lead/:leadId')
  findByLead(
    @CurrentUser('companyId') companyId: number,
    @Param('leadId') leadId: string,
  ) {
    return this.interactionsService.findByLead(companyId, +leadId);
  }
}
