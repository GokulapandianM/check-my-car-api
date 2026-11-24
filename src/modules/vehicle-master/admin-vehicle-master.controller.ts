import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { VehicleMasterService } from './vehicle-master.service';
import { CreateBrandDto } from './dto/create-brand.dto';
import { CreateModelDto } from './dto/create-model.dto';

@ApiTags('admin-vehicle-master')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin/vehicle-master')
export class AdminVehicleMasterController {
  constructor(private readonly vehicleMasterService: VehicleMasterService) {}

  @ApiOperation({ summary: 'Create a vehicle brand' })
  @ApiResponse({ status: 409, description: 'Brand already exists' })
  @Post('brands')
  async createBrand(@Body() dto: CreateBrandDto) {
    return this.vehicleMasterService.createBrand(dto);
  }

  @ApiOperation({ summary: 'Create a vehicle model under a brand' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  @ApiResponse({
    status: 409,
    description: 'Model already exists for this brand',
  })
  @Post('models')
  async createModel(@Body() dto: CreateModelDto) {
    return this.vehicleMasterService.createModel(dto);
  }
}
