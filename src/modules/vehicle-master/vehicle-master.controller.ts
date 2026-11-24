import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { VehicleMasterService } from './vehicle-master.service';
import { ListBrandsQueryDto } from './dto/list-brands-query.dto';
import { SearchVehicleMasterQueryDto } from './dto/search-vehicle-master-query.dto';

@ApiTags('vehicle-master')
@Controller('vehicle-master')
export class VehicleMasterController {
  constructor(private readonly vehicleMasterService: VehicleMasterService) {}

  @ApiOperation({ summary: 'List vehicle brands' })
  @Get('brands')
  async listBrands(@Query() query: ListBrandsQueryDto) {
    return this.vehicleMasterService.listBrands(query);
  }

  @ApiOperation({ summary: 'List models for a brand' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  @Get('brands/:brandId/models')
  async listModels(@Param('brandId') brandId: string) {
    return this.vehicleMasterService.listModelsForBrand(brandId);
  }

  @ApiOperation({ summary: 'Get available years for a model' })
  @ApiResponse({ status: 404, description: 'Model not found' })
  @Get('models/:modelId/years')
  async getYears(@Param('modelId') modelId: string) {
    return { years: await this.vehicleMasterService.getYearsForModel(modelId) };
  }

  @ApiOperation({ summary: 'Search brands and models by name' })
  @Get('search')
  async search(@Query() query: SearchVehicleMasterQueryDto) {
    return this.vehicleMasterService.search(query.query);
  }
}
