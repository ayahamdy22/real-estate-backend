import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { PropertiesService } from './properties.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { FilterPropertyDto } from './dto/filter-property.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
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
    @CurrentUser() user: ActiveUser,
    @Body() createPropertyDto: CreatePropertyDto,
    @UploadedFiles() files?: Array<Express.Multer.File>,
  ) {
    let imageUrls = createPropertyDto.images || [];
    if (files && files.length > 0) {
      const fileUrls = files.map(
        (file) => `/uploads/properties/${file.filename}`,
      );
      imageUrls = [...imageUrls, ...fileUrls];
    }

    return this.propertiesService.create(user.companyId, user.userId, {
      ...createPropertyDto,
      images: imageUrls,
    });
  }

  @Get()
  findAll(
    @CurrentUser('companyId') companyId: number,
    @Query() query: FilterPropertyDto,
  ) {
    return this.propertiesService.findAll(companyId, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
  ) {
    return this.propertiesService.findOne(companyId, +id);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Patch(':id')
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
  async update(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
    @Body() updatePropertyDto: UpdatePropertyDto,
    @UploadedFiles() files?: Array<Express.Multer.File>,
  ) {
    let newImages: string[] = [];

    if (updatePropertyDto.images) {
      newImages = Array.isArray(updatePropertyDto.images)
        ? updatePropertyDto.images
        : [updatePropertyDto.images];
    }

    if (files && files.length > 0) {
      const fileUrls = files.map(
        (file) => `/uploads/properties/${file.filename}`,
      );
      newImages = [...newImages, ...fileUrls];
    }

    return this.propertiesService.update(companyId, +id, {
      ...updatePropertyDto,
      images: newImages.length > 0 ? newImages : undefined,
    });
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Delete(':id')
  remove(@CurrentUser('companyId') companyId: number, @Param('id') id: string) {
    return this.propertiesService.remove(companyId, +id);
  }
}
