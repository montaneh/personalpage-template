// Browser builds and the development server install exactly one public config
// at ./site-config.js. Node tests can also switch without copying any files.
const env = globalThis.process?.versions?.node && globalThis.process.env;
const mode = env && env.SITE_PROFILE;
if (mode && !['personal', 'demo'].includes(mode)) throw Error('Unknown SITE_PROFILE: ' + mode);
export const { siteConfig } = mode === 'demo'
  ? await import(new URL('../examples/demo-profile/site-config.js', import.meta.url).href)
  : await import('./site-config.js');

export const { assets, ids } = siteConfig;
export function pair(value) {
  return Array.isArray(value) ? value : [value, value];
}
export const brand = (key, zh = false) => pair(siteConfig.brand[key])[+zh] ?? '';
export const prefix = brand('storagePrefix');
export const brandPair = key => pair(siteConfig.brand[key]);
export const siteTitle = zh => brand('name', zh) + ' · ' + brand('tagline', zh);
export function translateCopy(defaults) {
  const names = {brand:'name', workspace:'workspaceName', practice:'practiceName', tagline:'tagline'};
  return Object.fromEntries(Object.entries(defaults).map(([key, original]) => [
    key, pair(siteConfig.copyOverrides?.[key] ?? original).map((line,i) =>
      line.replace(/\{(brand|workspace|practice|tagline)\}/g, (_, name) => brand(names[name], i))),
  ]));
}
export const storageKey = suffix => prefix + '.' + suffix;
export const media = path => path ? 'url("' + path.replace(/["\\\n\r]/g, encodeURIComponent) + '")' : 'none';
