import { publicFiles, publicSource, profileDir, demo } from './site-assets.mjs';
import { openStore, dataDir } from './database.mjs';
import { access, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(root, 'site');
const dist = path.join(root, 'dist');
async function uploadSource(file) {
  const current = path.join(dataDir, 'uploads', path.basename(file));
  try {
    await access(current);
    return current;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return path.join(site, file);
  }
}

// Static demo exports are reproducible, even after someone edits the dev site.
function personalEdition() {
  const store = openStore();
  try { return store.publicContent(); } finally { store.close(); }
}
const content = demo ? JSON.parse(await readFile(path.join(profileDir,'content.json'),'utf8')) : personalEdition();
if (demo && content.items.some(item => item.status !== 'published')) throw Error('Demo must contain published examples only.');
const visible = content.items;
const uploadPaths = new Set(
  visible.flatMap(item => [item.cover, item.attachment]).filter(
    file => typeof file === 'string' && /^assets\/uploads\/[a-f0-9-]+\.(png|jpg|jpeg|webp|pdf|mp3|mp4)$/.test(file),
  ),
);
const files = [...publicFiles.map(file => [file, publicSource(file)])];
if (demo && uploadPaths.size) throw Error('Demo uploads are not permitted.');
for (const file of uploadPaths) files.push([file, await uploadSource(file)]);
await Promise.all(files.map(([, source]) => access(source)));

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const [file, source] of files) {
  const destination = path.join(dist, file);
  await mkdir(path.dirname(destination), { recursive: true });
  if (file === 'index.html') {
    const html = await readFile(source, 'utf8');
    await writeFile(destination, html.replace('<html ', '<html data-static '));
  } else await copyFile(source, destination);
}
await writeFile(path.join(dist, 'content.json'), JSON.stringify(content, null, 2) + '\n');
await writeFile(path.join(dist, '.nojekyll'), '');
console.log(`Built dist/ with ${visible.length} published entries.`);
