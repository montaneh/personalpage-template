// A Pages deployment has its own static origin. Only visitor traffic is sent
// to the hosted service. Local, static and hosted builds keep relative URLs.
import { siteConfig } from './profile.js';
export const origin = document.querySelector('meta[name="' + siteConfig.serviceMeta + '"]')?.content;
export const serviceURL = path => origin ? new URL(path, origin).href : path;

async function readFeed(url, limit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), limit);
  try {
    const response = await fetch(url, {signal:controller.signal});
    if (!response.ok) throw Error('Content unavailable');
    const edition = await response.json();
    if (!Array.isArray(edition?.items)) throw Error('Invalid edition');
    return edition;
  } finally {
    clearTimeout(timer);
  }
}

export async function publishedEdition() {
  if (!origin) return readFeed('content.json', 12000);
  // A slow or unavailable API must not block the desk on first visit.
  try { return await readFeed(serviceURL('content.json'), 2400); }
  catch { return readFeed('published.json', 7000); }
}
