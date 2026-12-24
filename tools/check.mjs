import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const excluded = new Set(['.git','.local','.demo-data','node_modules','dist','vendor']);
let count = 0;
async function check(dir) {
  for (const entry of await readdir(dir, {withFileTypes:true})) {
    const path = join(dir, entry.name);
    if (entry.isDirectory() && !excluded.has(entry.name)) await check(path);
    if (!entry.isFile() || !/\.m?js$/.test(entry.name)) continue;
    const result = spawnSync(process.execPath, ['--check',path], {stdio:'inherit'});
    if (result.status !== 0) {
      console.error('Failed:', relative(root,path),result.error?.message || '');
      process.exitCode = 1;
    }
    count++;
  }
}
await check(root);
console.log('Checked', count, 'JavaScript modules.');
