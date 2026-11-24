export interface ServiceabilityResult {
  isServiceable: boolean;
  city: { id: string; name: string; slug: string } | null;
  // No inspector location/serviceability data model exists yet — null is
  // honest about that rather than fabricating a number.
  nearestInspectorDistance: number | null;
}
