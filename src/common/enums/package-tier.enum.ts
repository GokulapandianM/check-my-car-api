// Used-car inspection package tier, chosen on the customer app's Pricing
// step. The only service with more than one price point — every other
// ServiceType has a single flat price in pricing.config.ts.
export enum PackageTier {
  STANDARD = 'standard',
  COMPREHENSIVE = 'comprehensive',
}
