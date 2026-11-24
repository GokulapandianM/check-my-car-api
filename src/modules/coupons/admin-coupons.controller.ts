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
import { UserRole, UserDocument } from '../../schemas/user.schema';
import { CouponsService } from './coupons.service';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { ListCouponsQueryDto } from './dto/list-coupons-query.dto';

@ApiTags('admin-coupons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/coupons')
export class AdminCouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @ApiOperation({ summary: 'Create a coupon' })
  @ApiResponse({ status: 409, description: 'Code already in use' })
  @Post()
  async create(
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateCouponDto,
  ) {
    return this.couponsService.adminCreate(dto, String(user._id));
  }

  @ApiOperation({ summary: 'List coupons, paginated' })
  @Get()
  async list(@Query() query: ListCouponsQueryDto) {
    return this.couponsService.adminList(query);
  }

  @ApiOperation({ summary: 'Update a coupon' })
  @ApiResponse({ status: 404, description: 'Coupon not found' })
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateCouponDto) {
    return this.couponsService.adminUpdate(id, dto);
  }

  @ApiOperation({ summary: 'Delete a coupon' })
  @ApiResponse({ status: 404, description: 'Coupon not found' })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.couponsService.adminDelete(id);
    return { success: true, message: 'Coupon deleted' };
  }

  @ApiOperation({ summary: 'See who has used a coupon' })
  @ApiResponse({ status: 404, description: 'Coupon not found' })
  @Get(':id/usage')
  async usage(@Param('id') id: string) {
    return this.couponsService.adminGetUsage(id);
  }
}
