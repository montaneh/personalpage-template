import { siteConfig } from './profile.js';

// Old cached editions pass through the same opt-in hooks as server editions.
export const projectCredits = item => siteConfig.migrations?.credits?.(item) ?? item;
export const projectSettings = settings => siteConfig.migrations?.settings?.(settings) ?? settings;
