// One-off, idempotent: adds the "Full Front View of the Car" cover-photo item
// to the first section of every inspection template already in the
// database (seeding only creates templates that don't exist yet).
//
// Inspections snapshot their template's structure when they're created, so
// this only affects inspections started after it runs.
//
// Run (prod container): node dist/database/migrations/add-vehicle-front-view.js
// Run (local):          npx ts-node src/database/migrations/add-vehicle-front-view.ts
import 'dotenv/config';
import mongoose from 'mongoose';
import type { Document } from 'mongodb';
import { VEHICLE_FRONT_VIEW_ITEM } from '../seed-data/inspection-templates.seed-data';

interface StoredSection {
  id: string;
  items: { id: string }[];
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri);
  const templates = mongoose.connection.db!.collection('inspectiontemplates');

  const all = await templates
    .find({}, { projection: { slug: 1, 'structure.sections': 1 } })
    .toArray();

  for (const t of all) {
    const sections = (t.structure?.sections ?? []) as StoredSection[];
    if (sections.length === 0) {
      console.log(`SKIP    ${t.slug} (no sections)`);
      continue;
    }
    if (sections[0].items.some((i) => i.id === VEHICLE_FRONT_VIEW_ITEM.id)) {
      console.log(`SKIP    ${t.slug} (already has it)`);
      continue;
    }
    // The driver's typed $push can't express a dotted path into a nested
    // array, so the update is built as a plain document.
    const update: Document = {
      $push: {
        'structure.sections.0.items': {
          $each: [{ ...VEHICLE_FRONT_VIEW_ITEM }],
          $position: 0,
        },
      },
    };
    await templates.updateOne({ _id: t._id }, update);
    console.log(`UPDATED ${t.slug}`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
