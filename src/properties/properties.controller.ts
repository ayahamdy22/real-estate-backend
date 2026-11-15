import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
  Query,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { PropertiesService } from './properties.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreatePropertyDto } from './dto/create-property.dto';
import type { FilterPropertyDto } from './dto/filter-property.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @UseInterceptors(
    FilesInterceptor('imagesFiles', 10, {
      storage: diskStorage({
        destination: './uploads/properties',
        filename: (req, file, callback) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          callback(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async create(
    @Req() req: any,
    @Body() createPropertyDto: CreatePropertyDto,
    @UploadedFiles() files: Array<Express.Multer.File>,
  ) {
    const userId = req.user.userId;
    const companyId = req.user.companyId;

    let imageUrls = createPropertyDto.images || [];
    if (files && files.length > 0) {
      const fileUrls = files.map(
        (file) => `/uploads/properties/${file.filename}`,
      );
      imageUrls = [...imageUrls, ...fileUrls];
    }

    return this.propertiesService.create(companyId, userId, {
      ...createPropertyDto,
      images: imageUrls,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  findAll(@Req() req: any, @Query() filters: FilterPropertyDto) {
    const companyId = req.user.companyId;
    return this.propertiesService.findAllByCompany(companyId, filters);
  }
}
