import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';
import { CouponsService } from './coupons.service';
import { ValidateCouponDto } from './dto/validate-coupon.dto';

@ApiTags('coupons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('coupons')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @ApiOperation({ summary: 'Validate a coupon code against an order' })
  @ApiResponse({
    status: 201,
    description: 'Always 201 — check the `valid` field for the actual result',
  })
  @Post('validate')
  async validate(
    @CurrentUser() user: UserDocument,
    @Body() dto: ValidateCouponDto,
  ) {
    return this.couponsService.validate(String(user._id), dto);
  }

  @ApiOperation({ summary: 'List coupons the current user can still use' })
  @Get('available')
  async available(@CurrentUser() user: UserDocument) {
    return this.couponsService.listAvailableForUser(String(user._id));
  }
}
