import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../../schemas/user.schema';
import { BookingModelModule } from '../bookings/booking-model.module';
import { ReportsModule } from '../reports/reports.module';
import { TokenOtpModule } from '../auth/token-otp.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { AdminUsersController } from './admin-users.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    BookingModelModule,
    ReportsModule,
    TokenOtpModule,
    VehiclesModule,
  ],
  controllers: [UsersController, AdminUsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
