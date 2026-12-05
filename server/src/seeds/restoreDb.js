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

async function resolveBackupDir(targetArg) {
  const backupsRoot = path.resolve(serverRoot, 'backups');

  if (!targetArg) {
    throw new Error(
      'Missing snapshot path or folder name. Usage:\n' +
        '  node server/src/seeds/restoreDb.js <snapshot-folder-name-or-path>\n' +
        '  node server/src/seeds/restoreDb.js --latest'
    );
  }

  if (targetArg === '--latest') {
    const entries = await fs.readdir(backupsRoot, { withFileTypes: true });
    const dirs = entries
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()
      .reverse();
    if (dirs.length === 0) {
      throw new Error(`No backup snapshots found inside ${backupsRoot}`);
    }
    return path.join(backupsRoot, dirs[0]);
  }

  const candidateAsGiven = path.resolve(process.cwd(), targetArg);
  try {
    const stat = await fs.stat(candidateAsGiven);
    if (stat.isDirectory()) return candidateAsGiven;
  } catch {
    // Fallback to checking inside server/backups/
  }

  const candidateInBackups = path.resolve(backupsRoot, targetArg);
  const stat = await fs.stat(candidateInBackups);
  if (!stat.isDirectory()) {
    throw new Error(`Backup path is not a directory: ${candidateInBackups}`);
  }
  return candidateInBackups;
}

export async function runRestore(targetArg) {
  const backupDir = await resolveBackupDir(targetArg);
  const manifestPath = path.join(backupDir, 'manifest.json');
  const manifestRaw = await fs.readFile(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);

  if (!manifest?.collections || typeof manifest.collections !== 'object') {
    throw new Error(`Invalid manifest.json in ${backupDir}`);
  }

  const connected = await connectDB();
  if (!connected || mongoose.connection.readyState !== 1) {
    throw new Error('Could not connect to MongoDB. Check MONGODB_URI in server/.env.');
  }

  try {
    const db = mongoose.connection.db;
    const restoredCounts = {};

    // Read & validate all collection JSON files before writing anything
    const parsedCollections = [];
    for (const colName of Object.keys(manifest.collections)) {
      const filePath = path.join(backupDir, `${colName}.json`);
      const raw = await fs.readFile(filePath, 'utf8');
      const docs = EJSON.parse(raw, { relaxed: false });
      if (!Array.isArray(docs)) {
        throw new Error(`Backup file ${filePath} does not contain an array of documents.`);
      }
      parsedCollections.push({ colName, docs });
    }

    for (const { colName, docs } of parsedCollections) {
      const col = db.collection(colName);
      await col.deleteMany({});
      if (docs.length > 0) {
        await col.insertMany(docs, { ordered: false });
      }
      restoredCounts[colName] = docs.length;
    }

    console.log(`[Restore] Restored snapshot from: ${backupDir}`);
    console.log('[Restore] Restored document counts:');
    for (const [name, count] of Object.entries(restoredCounts)) {
      console.log(`  - ${name}: ${count}`);
    }

    return { backupDir, restoredCounts };
  } finally {
    await mongoose.disconnect();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const targetArg = process.argv[2];
  runRestore(targetArg)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(`[Restore] Failed: ${err.message}`);
      process.exit(1);
    });
}
