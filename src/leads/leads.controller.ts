import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
// اتأكدي من مسار الـ JwtAuthGuard عندك في المشروع
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('leads')
// @UseGuards(JwtAuthGuard) // بنفعل الحماية عشان الـ req.user يكون موجود
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  create(@Req() req, @Body() createLeadDto: CreateLeadDto) {
    // مؤقتاً لحد ما نربط الـ Auth Guard، هنحط قيم افتراضية لو الـ req.user مش موجود
    const companyId = req.user?.companyId || 1;
    const userId = req.user?.userId || 1;

    return this.leadsService.create(companyId, userId, createLeadDto);
  }

  @Get()
  findAll(@Req() req) {
    const companyId = req.user?.companyId || 1;
    return this.leadsService.findAll(companyId);
  }

  @Get(':id')
  findOne(@Req() req, @Param('id') id: string) {
    const companyId = req.user?.companyId || 1;
    return this.leadsService.findOne(companyId, +id);
  }

  @Patch(':id')
  update(
    @Req() req,
    @Param('id') id: string,
    @Body() updateLeadDto: UpdateLeadDto,
  ) {
    const companyId = req.user?.companyId || 1;
    return this.leadsService.update(companyId, +id, updateLeadDto);
  }

  @Delete(':id')
  remove(@Req() req, @Param('id') id: string) {
    const companyId = req.user?.companyId || 1;
    return this.leadsService.remove(companyId, +id);
  }
}
