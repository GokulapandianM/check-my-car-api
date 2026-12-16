export enum InspectionItemType {
  STATUS_SELECT = 'status_select',
  NUMBER_INPUT = 'number_input',
  COMPOSITE = 'composite',
  TEXT_AREA = 'text_area',
  // Photo-only item (e.g. the full front view used as the report cover) —
  // its "value" is the photos themselves, and it never affects scoring.
  PHOTO = 'photo',
}
