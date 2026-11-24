import { ConfigService } from '@nestjs/config';
import { Provider } from '@nestjs/common';
import Razorpay from 'razorpay';

export const RAZORPAY_CLIENT = 'RAZORPAY_CLIENT';

export const razorpayClientProvider: Provider = {
  provide: RAZORPAY_CLIENT,
  inject: [ConfigService],
  useFactory: (configService: ConfigService) =>
    new Razorpay({
      key_id: configService.get<string>('RAZORPAY_KEY_ID') ?? '',
      key_secret: configService.get<string>('RAZORPAY_KEY_SECRET') ?? '',
    }),
};
