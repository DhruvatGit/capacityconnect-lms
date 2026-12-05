import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(__dirname, '../../..');

// Load env vars matching server/src/server.js lookup order
dotenv.config({ path: path.resolve(repoRoot, '.env') });
dotenv.config({ path: path.resolve(serverRoot, '.env') });
dotenv.config();

const { EJSON } = mongoose.mongo.BSON;

function formatTimestampFolder(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-');
}

export async function runBackup(customLabel = '') {
  const connected = await connectDB();
  if (!connected || mongoose.connection.readyState !== 1) {
    throw new Error('Could not connect to MongoDB. Check MONGODB_URI in server/.env.');
  }

  try {
    const db = mongoose.connection.db;
    const collectionsInfo = await db.listCollections().toArray();
    const collectionNames = collectionsInfo
      .map((c) => c.name)
      .filter((name) => !name.startsWith('system.'))
      .sort();

    const stamp = formatTimestampFolder();
    const folderName = customLabel ? `${stamp}-${customLabel}` : stamp;
    const backupDir = path.resolve(serverRoot, 'backups', folderName);
    await fs.mkdir(backupDir, { recursive: true });

    const counts = {};
    for (const colName of collectionNames) {
      const docs = await db.collection(colName).find({}).toArray();
      counts[colName] = docs.length;
      const serialized = EJSON.stringify(docs, null, 2, { relaxed: false });
      await fs.writeFile(path.join(backupDir, `${colName}.json`), serialized, 'utf8');
    }

    const manifest = {
      createdAt: new Date().toISOString(),
      databaseName: db.databaseName,
      format: 'mongodb-ejson-strict',
      collections: counts,
    };
    await fs.writeFile(
      path.join(backupDir, 'manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf8'
    );

    console.log(`[Backup] Snapshot saved to: ${backupDir}`);
    console.log('[Backup] Collection document counts:');
    for (const [name, count] of Object.entries(counts)) {
      console.log(`  - ${name}: ${count}`);
    }

    return { backupDir, folderName, manifest };
  } finally {
    await mongoose.disconnect();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const labelArg = process.argv[2] || '';
  runBackup(labelArg)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(`[Backup] Failed: ${err.message}`);
      process.exit(1);
    });
}
