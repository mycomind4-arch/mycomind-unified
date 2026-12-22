import Database from 'better-sqlite3';
import { copyFile, chmod, lstat, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { mycomindHome } from './config/paths';
import { sqlite } from './db';

const backupRoot = resolve(mycomindHome, 'backups');
const restoreRoot = join(backupRoot, 'restore-previews');
const backupName = /^[0-9a-f-]{36}$/i;
const countedTables = ['projects', 'conversations', 'conversation_messages', 'settings', 'plugins'] as const;

type BackupSummary = {
  id: string;
  fileName: string;
  createdAt: string;
  sizeBytes: number;
  integrity: 'ok';
  recordCounts: Record<string, number>;
};

function verifyDatabase(path: string) {
  const database = new Database(path, { readonly: true, fileMustExist: true });
  try {
    const integrity = database.pragma('integrity_check') as Array<Record<string, string>>;
    if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
      throw new Error('SQLite integrity check failed for this backup.');
    }
    const tables = new Set((database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map(row => row.name));
    const recordCounts: Record<string, number> = {};
    for (const table of countedTables) {
      if (tables.has(table)) {
        const row = database.prepare('SELECT COUNT(*) AS count FROM "' + table + '"').get() as { count: number };
        recordCounts[table] = row.count;
      }
    }
    return { integrity: 'ok' as const, recordCounts };
  } finally {
    database.close();
  }
}

async function ensurePrivateDirectory(path: string) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  await chmod(path, 0o700);
}

export async function createDatabaseBackup(): Promise<BackupSummary> {
  await ensurePrivateDirectory(backupRoot);
  const id = randomUUID();
  const fileName = id + '.sqlite';
  const destination = join(backupRoot, fileName);
  await sqlite.backup(destination);
  await chmod(destination, 0o600);
  const info = await stat(destination);
  const verified = verifyDatabase(destination);
  return {
    id,
    fileName,
    createdAt: info.mtime.toISOString(),
    sizeBytes: info.size,
    integrity: verified.integrity,
    recordCounts: verified.recordCounts
  };
}

export async function listDatabaseBackups() {
  let entries;
  try { entries = await readdir(backupRoot, { withFileTypes: true }); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const backups: Array<{ id: string; fileName: string; createdAt: string; sizeBytes: number }> = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.sqlite')) continue;
    const id = entry.name.slice(0, -'.sqlite'.length);
    if (!backupName.test(id)) continue;
    const path = join(backupRoot, entry.name);
    const info = await stat(path);
    backups.push({ id, fileName: entry.name, createdAt: info.mtime.toISOString(), sizeBytes: info.size });
  }
  return backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Restore a verified backup to a separate preview database. Never replaces the active DB. */
export async function restoreDatabaseBackup(id: string) {
  if (!backupName.test(id)) throw new Error('Invalid backup identifier.');
  const source = join(backupRoot, id + '.sqlite');
  const sourceInfo = await lstat(source).catch(() => null);
  if (!sourceInfo || !sourceInfo.isFile() || sourceInfo.isSymbolicLink()) throw new Error('Backup file was not found or is not a regular file.');
  const sourceVerification = verifyDatabase(source);

  await ensurePrivateDirectory(restoreRoot);
  const restoreId = randomUUID();
  const destination = join(restoreRoot, id + '-' + restoreId + '.sqlite');
  const temporary = destination + '.tmp';
  try {
    await copyFile(source, temporary);
    await chmod(temporary, 0o600);
    const restoredVerification = verifyDatabase(temporary);
    if (JSON.stringify(restoredVerification.recordCounts) !== JSON.stringify(sourceVerification.recordCounts)) {
      throw new Error('Restored database record counts do not match the verified backup.');
    }
    await rename(temporary, destination);
    const info = await stat(destination);
    return {
      backupId: id,
      path: destination,
      sizeBytes: info.size,
      integrity: restoredVerification.integrity,
      recordCounts: restoredVerification.recordCounts,
      activeDatabaseChanged: false as const
    };
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}
