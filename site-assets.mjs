import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, siteConfig } from './site/profile.js';

const root = dirname(fileURLToPath(import.meta.url));
export const demo = siteConfig.demo === true;
export const profileDir = demo ? join(root,'examples/demo-profile') : join(root,'site');
const sharedMedia = [
  'HuiwenMincho-UI.woff2',
  'harp-etch.svg', 'harp-almanac.svg', 'topics.svg', 'reading-pack.svg', 'page-stock.svg',
  'SpecialElite.woff2', 'SpecialElite-LatinExt.woff2', 'SpecialElite-LICENSE.txt',
  'HuiwenMincho.woff2', 'HuiwenMincho-CC0.txt',
  ...['5000', '6000', '7000', '8000', '9000', 'Other'].map(block => `HuiwenMincho-${block}.woff2`),
  ...['shades','cat','siamese','bci','book','pc','music','yoga','camera','flower'].map(name => `journal-${name}.webp`),
  'harp-planets.webp','harp-sky.webp','horizon.webp','Newsreader-OFL.txt','mark.svg','paper-slip.svg',
  'sky.jpg','milky-way.webp',
  ...Array.from({ length: 16 }, (_, i) => String(i + 1).padStart(2, '0') + '.webp'),
];
export const engineAssets = new Set([
  ...sharedMedia.map(file => 'assets/' + file),
  'cabin-stills/walnut.webp', 'cabin-stills/suede.webp',
  'cabin-stills/aged-enamel.webp', 'cabin-stills/brushed.webp',
]);

// Paths are relative to the browser root. No globbing or personal file fallback.
export const profileAssets = new Set([...Object.values(assets), ...(siteConfig.extraAssets ?? [])].filter(Boolean));
for (const name of profileAssets) {
  if (!/^[\w./-]+$/.test(name) || name.split('/').some(part=>!part || part.startsWith('.')) ||
      name.startsWith('assets/uploads/')) throw Error('Invalid profile asset: '+name);
}
export const siteAssets = new Set([...sharedMedia,...[...profileAssets].filter(f=>f.startsWith('assets/')).map(f=>f.slice(7))]);
export const engineFiles = [
  'profile.js', 'bootstrap.js',
  'index.html',
  'fonts.css',
  'styles.css',
  'app.js', 'page-map.js', 'public-data.js', 'project-credits.js',
  'desk-lite.js', 'desk-lite.css', 'workspace.css',
  'life-data.js', 'life-models.js', 'life.js', 'life-window.js',
  'hearth.js', 'hearth-logs.js', 'hearth-fire.js', 'hearth-sound.js', 'hearth-controls.js',
  'cabin-kit.js', 'cabin-light.js', 'cabin-keys.js', 'cabin-cartridge.js', 'desk-live.js', 'desk-live.css', 'cabin-shell.js', 'cabin-chair.js', 'cabin-desk.js', 'cabin-music.js', 'cabin-library.js', 'cabin-kitten.js', 'cabin-board.js', 'cabin-sky.js',
  'desk.js', 'desk.css', 'desk-room.js', 'desk-cabin.js', 'desk-cabin.css', 'desk-wall.js', 'desk-wall.css',
  'desk-os.js', 'desk-os.css', 'desk-synth.js', 'desk-sequencer.js', 'desk-audio.js', 'desk-synth.css', 'desk-notes.js', 'desk-notes.css',
  'plates.js',
  'reader.css',
  'page-turn.js',
  'page-turn.css',
  'strings.js',
  'rhythm.js',
  'galaxy.js',
  'river.js',
  'cursor-trail.js',
  'vendor/three.module.js',
  'space.css', 'space.js',
  'home.css',
  'home.js',
  'portrait.js',
  'film-portrait.js',
  ...engineAssets,
];

export const publicFiles = [...engineFiles, 'site-config.js', ...profileAssets];
if (new Set(publicFiles).size !== publicFiles.length) throw Error('Profile and engine paths must not overlap.');
export function publicSource(file) {
  return join(file === 'site-config.js' || profileAssets.has(file) ? profileDir : join(root,'site'), file);
}
