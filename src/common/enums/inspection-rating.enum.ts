// Quality band derived purely from the numeric overall score — separate
// from InspectionVerdict, which is the purchase recommendation and also
// weighs in how many CRITICAL items were found.
export enum InspectionRating {
  EXCELLENT = 'excellent',
  GOOD = 'good',
  FAIR = 'fair',
  POOR = 'poor',
  CRITICAL = 'critical',
}
