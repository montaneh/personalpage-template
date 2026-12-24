import { demo, profileDir } from './site-assets.mjs';
import { siteConfig } from './site/profile.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync, chmodSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sectionVersion } from './content-sections.mjs';
import { currentEdition, siteSettings } from './content-schema.mjs';
export { siteSettings };

const root = fileURLToPath(new URL('.', import.meta.url));
// A demo never imports the personal legacy files, uploads, history or wall.
export function setting(key) {
  return process.env['SITE_' + key] ?? (siteConfig.legacyEnv && process.env[siteConfig.legacyEnv + '_' + key]);
}
export const dataDir = demo ? path.resolve(setting('DATA_DIR') || path.join(root,'.demo-data'), 'demo')
  : path.resolve(setting('DATA_DIR') || path.join(root, '.local'));
export const dbPath = path.join(dataDir, siteConfig.database);


export function requirePrivate(location) {
  for (const name of ['site', 'dist']) {
    const relative = path.relative(path.join(root, name), location);
    if (!relative.startsWith('..' + path.sep) && relative !== '..') {
      throw Error('Store the database and backups outside site/ and dist/.');
    }
  }
}
function legacy(filename, fallback) {
  try { return JSON.parse(readFileSync(filename, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return fallback;
  }
}

// One database per data directory. Only the first successful transaction imports
// legacy files. They are never rewritten or used as a fallback on later reads.
export function openStore() {
  requirePrivate(dataDir);
  mkdirSync(dataDir, {recursive:true, mode:0o700});
  const db = new DatabaseSync(dbPath);
  chmodSync(dbPath, 0o600);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  function transaction(fn, write = true) {
    db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function writeContent(content) {
    const {revision, items, ...meta} = content;
    db.prepare('INSERT OR REPLACE INTO edition (id, revision, metadata) VALUES (1, ?, ?)')
      .run(revision, JSON.stringify(meta));
    db.exec('DELETE FROM entries');
    const insert = db.prepare('INSERT INTO entries (id, position, status, body) VALUES (?, ?, ?, ?)');
    items.forEach((item,index) => insert.run(item.id, index, item.status, JSON.stringify(item)));
  }
  function putState(name, data) {
    db.prepare('INSERT OR REPLACE INTO community (name, data) VALUES (?, ?)').run(name, JSON.stringify(data));
  }
  function snapshot(name, content) {
    db.prepare('INSERT INTO snapshots (name, content) VALUES (?, ?)').run(name, JSON.stringify(content));
  }
  function initialize() {
    db.exec(`
      CREATE TABLE IF NOT EXISTS edition (
        id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, metadata TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY, position INTEGER UNIQUE NOT NULL, status TEXT NOT NULL
        CHECK(status IN ('draft','published')), body TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS snapshots (name TEXT PRIMARY KEY, content TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS community (name TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT;
    `);
    if (db.prepare('SELECT 1 FROM edition').get()) return;
    const initial = demo ? JSON.parse(readFileSync(path.join(profileDir, 'content.json'),'utf8')) : legacy(path.join(dataDir, 'content.json'), null)
      ?? legacy(path.join(root, 'site', 'content.json'), {revision:0,sectionVersion,items:[]});
    if (initial.settings !== undefined) initial.settings = siteSettings(initial.settings);
    writeContent(initial);
    if (demo) {
      putState('wall', []);
      putState('remixes', {proposals:[],versions:[],current:null,changes:[]});
      return;
    }
    const folder = path.join(dataDir, 'history');
    let files;
    try { files = readdirSync(folder); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    for (const name of files || []) {
      if (/^\d+-[a-f0-9-]+\.json$/.test(name)) snapshot(name, legacy(path.join(folder, name)));
    }
    putState('wall', legacy(path.join(dataDir, 'wall.json'), []));
    putState('remixes', legacy(path.join(dataDir, 'remixes.json'),
      {proposals:[],versions:[],current:null,changes:[]}));
  }
  try { transaction(initialize); }
  catch (error) { db.close(); throw error; }
  function readContent(published = false) {
    const {revision,metadata} = db.prepare('SELECT revision, metadata FROM edition').get();
    const query = published ? "SELECT body FROM entries WHERE status='published' ORDER BY position"
                            : "SELECT body FROM entries ORDER BY position";
    const items = db.prepare(query).all().map(({body}) => JSON.parse(body));
    return {revision, ...JSON.parse(metadata), items};
  }
  return {
    close: () => db.close(),
    editor: () => transaction(() => currentEdition(readContent()), false),
    publicContent: () => transaction(() => {
      const content = currentEdition(readContent(true));
      const books = new Set(content.items.filter(i => i.type === 'book').map(i => i.id));
      const items = content.items.filter(i => i.type !== 'chapter' || books.has(i.parent));
      return {revision:content.revision,sectionVersion:content.sectionVersion,settings:siteSettings(content.settings),items};
    }, false),
    save: ({revision, items, settings}) => transaction(() => {
      const current = readContent();
      if (current.revision !== revision) {
        throw Object.assign(new Error('内容已在其他窗口更新，请重新载入后再保存。'), {status:409});
      }
      const next = {revision:revision+1,sectionVersion,items,settings:siteSettings(settings === undefined ? current.settings : settings)};
      snapshot(Date.now()+'-'+randomUUID()+'.json', current);
      writeContent(next);
      return next;
    }),
    history: () => db.prepare('SELECT name FROM snapshots ORDER BY name DESC LIMIT 30').all().map(row => row.name),
    version(name) {
      const row = db.prepare('SELECT content FROM snapshots WHERE name=?').get(name);
      if (!row) throw Object.assign(new Error('找不到这个版本。'), {status:404});
      return currentEdition(JSON.parse(row.content));
    },
    getState: name => JSON.parse(db.prepare('SELECT data FROM community WHERE name=?').get(name).data),
    putState,
  };
}
