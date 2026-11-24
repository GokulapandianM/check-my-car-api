import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisModule } from '../../common/redis/redis.module';
import { TokenService } from './services/token.service';
import { OtpService } from './services/otp.service';

// TokenService/OtpService have no dependency on UsersModule (unlike
// AuthService), so they're split into their own module — AuthModule and
// UsersModule can both import this directly without AuthModule <->
// UsersModule becoming a circular dependency.
@Module({
  imports: [
    RedisModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: {
          expiresIn: configService.get<number>('jwt.accessExpiresIn'),
        },
      }),
    }),
  ],
  providers: [TokenService, OtpService],
  exports: [TokenService, OtpService],
})
export class TokenOtpModule {}
