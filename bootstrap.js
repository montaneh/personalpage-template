import { assets, brand, siteConfig, siteTitle, storageKey, media } from './profile.js';

const root = document.documentElement;
const portrait = document.querySelector('.portrait img');
for (const version of ['Film','Original','Blue']) {
  const src = assets['portrait' + version];
  if (src) portrait.dataset[version.toLowerCase()] = src;
}
// Preserve deferred loading on direct chapter links.
for (const [selector, src] of [['#now-cat img',assets.kitten],['#open-book img',assets.coverBook]]) {
  const image = document.querySelector(selector);
  if (src) image.dataset.src = src;
  else image.hidden = true;
}
for (const [key, path] of Object.entries({
  'profile-kitten':assets.kitten, 'desk-day':assets.deskDay, 'desk-night':assets.deskNight || assets.deskDay,
})) root.style.setProperty('--' + key, media(path));

export function applyIdentity(zh) {
  document.title = siteTitle(zh);
  document.querySelector('meta[name=description]').content = document.title;
  document.querySelector('.wordmark span').textContent = brand('shortName',zh);
  document.querySelector('#mission').textContent = brand('name',zh);
  for (const node of document.querySelectorAll('[data-agent-name]')) node.textContent = brand('agentName',zh);
  portrait.alt = brand('name',zh);
}
if (assets.audioScript && assets.audioTrack) {
  const script = document.createElement('script');
  script.dataset.track = assets.audioTrack;
  script.dataset.preference = storageKey(siteConfig.audioPreference || 'sound.muted');
  script.src = assets.audioScript + (siteConfig.audioVersion ? '?v='+siteConfig.audioVersion : '');
  document.head.append(script);
}
