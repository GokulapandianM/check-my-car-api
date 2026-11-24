// Distinct from VehicleBodyCategory (the real body style on a Vehicle
// document) — this is a template-matching key, so it needs an ALL
// wildcard that a factual body-style field has no business having.
export enum TemplateVehicleCategory {
  HATCHBACK = 'hatchback',
  SEDAN = 'sedan',
  SUV = 'suv',
  LUXURY = 'luxury',
  ALL = 'all',
}
