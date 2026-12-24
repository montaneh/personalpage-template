import { prefix } from '../site/profile.js';
// SQLite's online backup API includes committed WAL pages while the site runs.
import { backup, DatabaseSync } from 'node:sqlite';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { dataDir, dbPath, requirePrivate } from '../database.mjs';

process.umask(0o077);
const name = prefix + '-' + new Date().toISOString().replaceAll(':', '-') + '.sqlite';
const target = path.resolve(process.argv[2] || path.join(dataDir, 'backups', name));
requirePrivate(target);
if (!target.endsWith('.sqlite')) throw Error('Use a .sqlite filename for the backup.');
const source = new DatabaseSync(dbPath, {readOnly:true});
const dest = path.dirname(target);
await mkdir(dest, {recursive:true, mode:0o700});
const temp = await mkdtemp(path.join(dest, '.backup-'));
try {
  const file = path.join(temp, 'copy.sqlite');
  await backup(source, file);
  const check = new DatabaseSync(file, {readOnly:true});
  try {
    if (check.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw Error('Backup verification failed.');
    check.prepare('SELECT revision FROM edition').get();
  } finally { check.close(); }
  await copyFile(file, target, constants.COPYFILE_EXCL);
  console.log('Verified database backup', target);
} finally {
  source.close();
  await rm(temp, {recursive:true, force:true});
}
