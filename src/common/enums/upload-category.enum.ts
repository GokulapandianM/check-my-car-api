// Namespaces object keys in the bucket (e.g. "inspection-photo/<uuid>.jpg") and
// keeps the upload endpoint from accepting an arbitrary client-supplied path.
export enum UploadCategory {
  INSPECTION_PHOTO = 'inspection-photo',
  REPORT = 'report',
  INSPECTOR_DOCUMENT = 'inspector-document',
  MISC = 'misc',
}
