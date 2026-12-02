import mongoose from 'mongoose';
import Organization from '../models/Organization.js';

/**
 * Non-destructive migration for legacy records created with string
 * organizationId ('org-demo-default') or stringified ObjectId values.
 *
 * Resolves the existing schema mismatch carefully without deleting any data:
 * binds legacy 'org-demo-default' documents to the primary initialized
 * Organization ObjectId (e.g., BMSCE), and converts any valid 24-hex string
 * organizationIds into true ObjectIds.
 */
export async function migrateLegacyOrgRecords() {
  if (mongoose.connection.readyState !== 1) return;

  try {
    const db = mongoose.connection.db;
    const primaryOrg = await Organization.findOne().sort({ createdAt: 1 }).lean();
    if (!primaryOrg?._id) {
      return;
    }

    const targetCollections = [
      'courses',
      'studymaterials',
      'quizzes',
      'quizattempts',
      'topicprogresses',
    ];

    for (const colName of targetCollections) {
      const col = db.collection(colName);

      // 1. Bind legacy prototype string 'org-demo-default' or missing organizationId
      const legacyResult = await col.updateMany(
        {
          $or: [
            { organizationId: 'org-demo-default' },
            { organizationId: { $exists: false } },
            { organizationId: null },
          ],
        },
        { $set: { organizationId: primaryOrg._id } }
      );

      if (legacyResult.modifiedCount > 0) {
        console.log(
          `[Migration] Bound ${legacyResult.modifiedCount} legacy records in "${colName}" to organization "${primaryOrg.name}".`
        );
      }

      // 2. Convert any 24-hex string organizationId values to true ObjectIds
      const stringDocs = await col
        .find({ organizationId: { $type: 'string' } }, { projection: { _id: 1, organizationId: 1 } })
        .toArray();

      for (const doc of stringDocs) {
        if (mongoose.Types.ObjectId.isValid(doc.organizationId)) {
          await col.updateOne(
            { _id: doc._id },
            { $set: { organizationId: new mongoose.Types.ObjectId(doc.organizationId) } }
          );
        }
      }
    }
  } catch (err) {
    console.warn(`[Migration] Non-fatal legacy organizationId check warning: ${err.message}`);
  }
}
