import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Marks a route as exempt from JwtAuthGuard when the guard is applied at
// controller (or global) scope — e.g. AuthController's register/login
// sitting alongside its guarded me/change-password/logout handlers.
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
