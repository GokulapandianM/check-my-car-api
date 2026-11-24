import { registerAs } from '@nestjs/config';

const FIFTEEN_MINUTES_IN_SECONDS = 15 * 60;
const THIRTY_DAYS_IN_SECONDS = 30 * 24 * 60 * 60;

export default registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  accessExpiresIn:
    parseInt(process.env.JWT_ACCESS_EXPIRES_IN_SECONDS ?? '', 10) ||
    FIFTEEN_MINUTES_IN_SECONDS,
  refreshExpiresIn:
    parseInt(process.env.JWT_REFRESH_EXPIRES_IN_SECONDS ?? '', 10) ||
    THIRTY_DAYS_IN_SECONDS,
}));
