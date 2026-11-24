// Canonical set of per-item inspection outcomes — the scoring engine
// (Phase 3) maps every one of these to a point value, so a template item
// should only list a subset of these in its own allowedStatuses, never a
// string outside this set.
export enum InspectionItemStatus {
  NORMAL = 'normal',
  WARNING = 'warning',
  CRITICAL = 'critical',
  REPAINTED = 'repainted',
  REPLACED = 'replaced',
  DAMAGED = 'damaged',
  NOT_CHECKED = 'not_checked',
}
