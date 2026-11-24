export interface ValidateCouponResult {
  valid: boolean;
  discountAmount: number;
  finalAmount: number;
  message: string;
}
