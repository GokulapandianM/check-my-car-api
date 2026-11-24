import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument, UserRole } from '../../schemas/user.schema';
import { InspectionTemplatesService } from './inspection-templates.service';
import { CreateInspectionTemplateDto } from './dto/create-inspection-template.dto';
import { UpdateInspectionTemplateDto } from './dto/update-inspection-template.dto';
import { AdminListInspectionTemplatesQueryDto } from './dto/admin-list-inspection-templates-query.dto';

@ApiTags('admin-inspection-templates')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin/inspection-templates')
export class AdminInspectionTemplatesController {
  constructor(private readonly templatesService: InspectionTemplatesService) {}

  @ApiOperation({ summary: 'Create an inspection template' })
  @ApiResponse({ status: 409, description: 'Slug already exists' })
  @Post()
  async create(
    @Body() dto: CreateInspectionTemplateDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.templatesService.adminCreate(dto, String(user._id));
  }

  @ApiOperation({ summary: 'List templates, paginated with filters' })
  @Get()
  async list(@Query() query: AdminListInspectionTemplatesQueryDto) {
    return this.templatesService.adminList(query);
  }

  @ApiOperation({ summary: 'Get a template by id' })
  @ApiResponse({ status: 404, description: 'Template not found' })
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.templatesService.adminGetById(id);
  }

  @ApiOperation({ summary: 'Update a template' })
  @ApiResponse({ status: 404, description: 'Template not found' })
  @ApiResponse({ status: 409, description: 'Slug already exists' })
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateInspectionTemplateDto,
  ) {
    return this.templatesService.adminUpdate(id, dto);
  }

  @ApiOperation({
    summary:
      'Soft-delete a template (deactivates, keeps historical records readable)',
  })
  @ApiResponse({ status: 404, description: 'Template not found' })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.templatesService.adminSoftDelete(id);
  }

  @ApiOperation({ summary: 'Duplicate a template as a new version' })
  @ApiResponse({ status: 404, description: 'Template not found' })
  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string) {
    return this.templatesService.adminDuplicate(id);
  }
}
