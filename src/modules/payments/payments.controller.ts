import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';
import { PaymentsService } from './payments.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';

@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @ApiOperation({ summary: 'Create a Razorpay order for a booking' })
  @Post('orders')
  async createOrder(
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateOrderDto,
  ) {
    return this.paymentsService.createOrder(String(user._id), dto.bookingId);
  }

  @ApiOperation({ summary: 'Verify a completed Razorpay payment' })
  @Post('verify')
  async verify(
    @CurrentUser() user: UserDocument,
    @Body() dto: VerifyPaymentDto,
  ) {
    return this.paymentsService.verifyPayment(String(user._id), dto.bookingId, {
      razorpayOrderId: dto.razorpayOrderId,
      razorpayPaymentId: dto.razorpayPaymentId,
      razorpaySignature: dto.razorpaySignature,
    });
  }
}
