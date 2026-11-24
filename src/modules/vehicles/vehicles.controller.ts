import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';
import { VehiclesService } from './vehicles.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';

@ApiTags('vehicles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @ApiOperation({ summary: 'Save a vehicle for quick booking' })
  @ApiResponse({
    status: 400,
    description: 'Max 10 saved vehicles, or year outside model range',
  })
  @ApiResponse({ status: 404, description: 'Brand or model not found' })
  @ApiResponse({
    status: 409,
    description: 'Registration number already saved',
  })
  @Post()
  async create(
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehiclesService.create(String(user._id), dto);
  }

  @ApiOperation({ summary: "List the current user's saved vehicles" })
  @Get()
  async list(@CurrentUser() user: UserDocument) {
    return this.vehiclesService.listForUser(String(user._id));
  }

  @ApiOperation({ summary: 'Get a saved vehicle by id' })
  @ApiResponse({ status: 403, description: 'Not the owner of this vehicle' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  @Get(':id')
  async getOne(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.vehiclesService.findOwned(String(user._id), id);
  }

  @ApiOperation({ summary: 'Update a saved vehicle' })
  @ApiResponse({ status: 403, description: 'Not the owner of this vehicle' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  @Patch(':id')
  async update(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehiclesService.update(String(user._id), id, dto);
  }

  @ApiOperation({ summary: 'Delete a saved vehicle' })
  @ApiResponse({
    status: 400,
    description: 'Vehicle is used in an active booking',
  })
  @ApiResponse({ status: 403, description: 'Not the owner of this vehicle' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  @Delete(':id')
  async remove(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    await this.vehiclesService.remove(String(user._id), id);
    return { success: true, message: 'Vehicle deleted' };
  }
}
