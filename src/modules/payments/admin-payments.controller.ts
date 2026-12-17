import {
  Controller,
  Get,
  Param,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { PaymentsService } from './payments.service';
import { AdminListPaymentsQueryDto } from './dto/admin-list-payments-query.dto';
import { ReceiptService } from './receipt/receipt.service';

@ApiTags('admin-payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly receiptService: ReceiptService,
  ) {}

  @ApiOperation({ summary: 'Download the payment receipt PDF for a booking' })
  @Get('bookings/:bookingId/receipt')
  async receipt(
    @Param('bookingId') bookingId: string,
  ): Promise<StreamableFile> {
    const { pdf, fileName } = await this.receiptService.generate(bookingId);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}"`,
    });
  }

  @ApiOperation({ summary: 'List payments, paginated with filters' })
  @Get()
  async list(@Query() query: AdminListPaymentsQueryDto) {
    return this.paymentsService.adminList(query);
  }

  @ApiOperation({ summary: 'Payment totals by status' })
  @Get('analytics')
  async analytics() {
    return this.paymentsService.adminAnalytics();
  }
}
