import { brand, siteConfig } from './site/profile.js';
import { siteAssets, publicSource, publicFiles, demo } from './site-assets.mjs';
import { openStore, dataDir, setting } from './database.mjs';
import { prepareItems } from './content-schema.mjs';
import http from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const root = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(root, 'site');
const uploads = path.join(dataDir, 'uploads');
const previewPort = setting('PREVIEW_PORT');
const port = Number(process.env.PORT || 4173);
const publicPaths = new Set(publicFiles);
const username = setting('EDITOR_USER') || siteConfig.editorUser;
const previewPattern = new RegExp('^/(?:' + siteConfig.previewNames.filter(name=>/^[a-zA-Z0-9-]+$/.test(name)).join('|') + ')-[a-zA-Z0-9-]+[.](?:png|jpg)$');
const password = setting('EDITOR_PASSWORD');
const publicOrigin = setting('PUBLIC_ORIGIN') ? new URL(setting('PUBLIC_ORIGIN')) : null;
if (publicOrigin && (publicOrigin.protocol !== 'https:' || !password)) {
  throw Error('SITE_PUBLIC_ORIGIN requires HTTPS and SITE_EDITOR_PASSWORD.');
}

const csrf = randomBytes(32).toString('hex');
const uploadExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.mp3', '.mp4']);
const uploadName = /^[a-f0-9-]+\.(png|jpg|jpeg|webp|pdf|mp3|mp4)$/;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
};

const store = openStore();
let writeQueue = Promise.resolve();
const submissions = [];

function enqueue(action) {
  const result = writeQueue.then(action);
  writeQueue = result.catch(() => {});
  return result;
}

function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

function respond(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

async function body(req, limit = 24 * 1024 * 1024) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    fail(415, 'Expected a JSON request.');
  }
  const chunks = [];
  let length = 0;
  let exceeded = false;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) {
      exceeded = true;
      continue;
    }
    chunks.push(chunk);
  }
  if (exceeded) fail(413, '请求内容过大。');
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString());
    if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') throw Error('Expected object');
    return parsed;
  } catch {
    fail(400, '请求格式错误。');
  }
}

const getContent = store.editor;
const getRemixes = () => store.getState('remixes');

function saveContent(incoming) {
  return store.save({revision:incoming.revision, items:prepareItems(incoming), settings:incoming.settings});
}

function cleanText(value, max, required = false) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > max || (required && !text)) fail(400, 'Please check the proposal text fields.');
  return text;
}

function rhythmVersion(input) {
  const title = cleanText(input.title, 80, true);
  const { tempo, steps } = input;
  if (!Number.isInteger(tempo) || tempo < 48 || tempo > 144
    || !Array.isArray(steps) || steps.length !== 3
    || steps.some(track => !Array.isArray(track) || track.length !== 8
      || track.some(step => typeof step !== 'boolean'))) {
    fail(400, 'Use three tracks of eight steps and a tempo from 48 to 144 BPM.');
  }
  return { title, tempo, steps };
}

async function submitProposal(input) {
  const version = rhythmVersion(input);
  const author = cleanText(input.author, 80);
  const reason = cleanText(input.reason, 1200, true);
  if (!uuid.test(input.requestId || '') || typeof input.credit !== 'boolean' || (input.credit && !author)) {
    fail(400, 'Check your consent and proposal details.');
  }
  const state = await getRemixes();
  const previous = state.proposals.find(proposal => proposal.id === input.requestId);
  if (previous) return { id: previous.id, status: 'pending' };
  const baseVersion = input.baseVersion ?? null;
  if (baseVersion !== null && !state.versions.some(item => item.id === baseVersion)) {
    fail(409, 'This source version is missing. Reload the work and try again.');
  }
  if (state.proposals.filter(proposal => proposal.status === 'pending').length >= 400 || submissions.length >= 60) {
    fail(429, 'The submission queue is busy. Please try again later.');
  }
  const proposal = {
    ...version, id: input.requestId, author, reason, baseVersion,
    credit: input.credit, status: 'pending', submittedAt: new Date().toISOString(),
  };
  state.proposals.push(proposal);
  store.putState('remixes', state);
  submissions.push(Date.now());
  return { id: proposal.id, status: 'pending' };
}

async function reviewProposal(id, input) {
  const state = await getRemixes();
  const proposal = state.proposals.find(item => item.id === id);
  if (!proposal) fail(404, '找不到这条提案。');
  if (proposal.status !== input.expectedStatus) fail(409, '提案状态已变化，请重新载入。');
  if (!['pending', 'held'].includes(proposal.status)) fail(409, '此提案已审阅。');
  if (!['accept', 'hold', 'decline'].includes(input.action)) fail(400, '请选择有效的审阅操作。');

  const time = new Date().toISOString();
  if (input.action === 'accept') {
    const accepted = rhythmVersion(input.version || proposal);
    const version = {
      ...accepted, id: randomUUID(), baseVersion: proposal.baseVersion, createdAt: time,
    };
    if (proposal.credit) version.attribution = proposal.author;
    state.versions.unshift(version);
    state.changes.unshift({ from: state.current, to: version.id, date: time });
    state.current = version.id;
    proposal.status = 'accepted';
    proposal.publicVersion = version.id;
  } else {
    proposal.status = input.action === 'hold' ? 'held' : 'declined';
  }
  proposal.reviewedAt = time;
  store.putState('remixes', state);
  return state;
}

async function restoreRemix(input) {
  const state = await getRemixes();
  if (input.expectedCurrent !== state.current) fail(409, '当前版本已变化，请重新载入。');
  const { versionId } = input;
  if (versionId !== null && !state.versions.some(version => version.id === versionId)) {
    fail(404, '找不到这个公开版本。');
  }
  if (versionId === state.current) return state;
  state.changes.unshift({ from: state.current, to: versionId, date: new Date().toISOString() });
  state.current = versionId;
  store.putState('remixes', state);
  return state;
}

function digest(value) {
  return createHash('sha256').update(value).digest();
}

function editorAllowed(req, res) {
  if (!password) return true;
  const [scheme, payload = ''] = (req.headers.authorization || '').split(' ');
  if (scheme?.toLowerCase() === 'basic' && timingSafeEqual(
    digest(Buffer.from(payload, 'base64')),
    digest(`${username}:${password}`),
  )) return true;
  respond(res, 401, { error: '请使用内容工作室凭据登录。' }, {
    'WWW-Authenticate': 'Basic realm="' + brand('studioRealm').replace(/["\\\r\n]/g,'') + '", charset="UTF-8"',
  });
  return false;
}

function verifyOrigin(req, expected) {
  if (req.headers.origin !== expected) fail(403, 'Use the site to send this request.');
}

// Public wall. Photos stay in the private data directory and can only be
// displayed as bounded JPEG data URLs, never as standalone uploaded files.
const wallPosts = [];
const getWall = () => store.getState('wall');
const publicNote = ({ deleteHash, ...note }) => note;
function validPhoto(photo) {
  if (photo.length > 96000 || !/^data:image\/jpeg;base64,[a-zA-Z\d+/]+={0,2}$/.test(photo)) return false;
  const bytes = Buffer.from(photo.slice(23), 'base64');
  if (bytes.length < 32 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return false;
  // Require one bounded frame header before the first scan. Canvas strips EXIF.
  let frame = false;
  for (let i = 2; i + 9 < bytes.length;) {
    if (bytes[i] !== 0xff) return false;
    const marker = bytes[i + 1], size = bytes.readUInt16BE(i + 2);
    if (size < 2 || i + 2 + size > bytes.length) return false;
    if (marker === 0xda) return frame;
    if (marker === 0xc0 || marker === 0xc2) {
      const w = bytes.readUInt16BE(i + 7), h = bytes.readUInt16BE(i + 5);
      if (frame || size < 11 || !w || !h || Math.max(w, h) > 720) return false;
      frame = true;
    } else if (![0xe0, 0xe2, 0xdb, 0xc4, 0xdd].includes(marker)) return false;
    i += size + 2;
  }
  return false;
}

async function addNote(input, client) {
  const { text = '', author = '', sticker = '', photo = '' } = input;
  if (![text, author, sticker, photo].every(field => typeof field === 'string') ||
      text.length > 160 || author.length > 24 || !(text.trim() || sticker || photo) ||
      (sticker && !/^assets\/journal-(siamese|camera|music|flower|book|pc)\.webp$/.test(sticker)) ||
      (photo && !validPhoto(photo))) fail(400, 'Invalid wall note.');
  const now = Date.now();
  while (wallPosts.length && now - wallPosts[0].time >= 60000) wallPosts.shift();
  if (wallPosts.length >= 60 || wallPosts.filter(post => post.client === client).length >= 12) {
    fail(429, 'Please wait a minute before posting again.');
  }
  const notes = await getWall();
  if (notes.length >= 100) fail(409, 'Wall is full.');
  const token = randomBytes(32).toString('hex');
  const note = {
    id: randomUUID(), createdAt: new Date(now).toISOString(), text: text.trim(),
    author: author.trim(), sticker, photo, deleteHash: digest(token).toString('hex'),
  };
  notes.unshift(note);
  store.putState('wall', notes);
  wallPosts.push({ time: now, client });
  return { note: publicNote(note), token };
}

async function removeNote(id, token, moderator = false) {
  const notes = await getWall();
  const index = notes.findIndex(note => note.id === id);
  if (index < 0) fail(404, 'Note not found.');
  if (!moderator && (typeof token !== 'string' ||
      !timingSafeEqual(digest(token), Buffer.from(notes[index].deleteHash, 'hex')))) fail(403, 'Invalid removal key.');
  notes.splice(index, 1);
  store.putState('wall', notes);
  return { removed: id };
}

function fileHeaders(file, editor = false) {
  return {
    'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': editor ? 'no-store' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': editor ? 'no-referrer' : 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
  };
}

const brotli = promisify(brotliCompress);
const deflateGzip = promisify(gzip);
const compressedFiles = new Map();

function chooseEncoding(accept = '') {
  const weights = new Map();
  for (const entry of accept.toLowerCase().split(',')) {
    const [name, q = '1'] = entry.trim().split(/\s*;\s*q\s*=\s*/);
    weights.set(name, Number(q) || 0);
  }
  const br = weights.get('br') ?? weights.get('*') ?? 0;
  const gz = weights.get('gzip') ?? weights.get('*') ?? 0;
  if (Math.max(br, gz) <= 0 || (weights.get('identity') ?? 0) > Math.max(br, gz)) return null;
  return br >= gz ? 'br' : 'gzip';
}

async function loadAsset(file, previewHtml, encoding) {
  let bytes = await readFile(file);
  if (previewHtml) bytes = Buffer.from(bytes.toString().replace('<html ', '<html data-preview '));
  if (encoding === 'br') return brotli(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });
  if (encoding === 'gzip') return deflateGzip(bytes, { level: 5 });
  return bytes;
}

// Only public files reach this path. Revalidate by metadata before reading any bytes.
async function sendStatic(req, res, file, previewHtml = false) {
  const info = await stat(file);
  if (!info.isFile()) fail(404, '找不到文件。');
  const headers = fileHeaders(file);
  const compressible = info.size >= 1024 && /\.(html|css|js|json|svg|txt|ttf)$/.test(file);
  if (compressible) headers.Vary = 'Accept-Encoding';
  const encoding = compressible && chooseEncoding(req.headers['accept-encoding']);
  const tag = `"${info.ino}-${info.size}-${info.mtimeMs}-${info.ctimeMs}${previewHtml ? '-preview' : ''}"`;
  headers.ETag = 'W/' + tag;
  headers['Last-Modified'] = info.mtime.toUTCString();
  const match = req.headers['if-none-match'];
  const since = req.headers['if-modified-since'];
  const unchanged = match !== undefined
    ? match.split(',').some(part => part.trim() === '*' || part.trim().replace(/^W\//, '') === tag)
    : since && Math.floor(info.mtimeMs / 1000) * 1000 <= Date.parse(since);
  if (unchanged) return res.writeHead(304, headers).end();
  if (req.method === 'HEAD' && !previewHtml && !encoding) {
    headers['Content-Length'] = info.size;
    return res.writeHead(200, headers).end();
  }

  // Share in-flight compression and bound memory even during repeated local edits.
  const key = file + tag + encoding;
  let payload = compressedFiles.get(key);
  if (!payload) {
    payload = loadAsset(file, previewHtml, encoding);
    if (encoding && info.size <= 2 * 1024 * 1024) {
      if (compressedFiles.size >= 64) compressedFiles.delete(compressedFiles.keys().next().value);
      compressedFiles.set(key, payload);
      payload.catch(() => compressedFiles.delete(key));
    }
  }
  const bytes = await payload;
  if (encoding) headers['Content-Encoding'] = encoding;
  headers['Content-Length'] = bytes.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : bytes);
}

async function sendUpload(req, res, name, editor) {
  if (!uploadName.test(name)) fail(404, '找不到文件。');
  if (!editor && !store.publicContent().items.some(item =>
    item.cover === `assets/uploads/${name}` || item.attachment === `assets/uploads/${name}`)) {
    fail(404, '找不到文件。');
  }
  const file = path.join(uploads, name);
  let bytes;
  try {
    bytes = await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    if (demo) throw error;
    bytes = await readFile(path.join(site, 'assets/uploads', name));
  }
  res.writeHead(200, fileHeaders(file, editor));
  res.end(req.method === 'HEAD' ? undefined : bytes);
}

async function editorApi(req, res, pathname, origin) {
  if (!editorAllowed(req, res)) return;
  if (!['GET', 'HEAD'].includes(req.method)) {
    verifyOrigin(req, origin);
    if (req.headers['x-editor-token'] !== csrf) fail(403, '编辑会话已失效，请刷新页面。');
  }
  if (pathname === '/api/content' && req.method === 'GET') {
    return respond(res, 200, { ...await getContent(), token: csrf });
  }
  if (pathname === '/api/content' && req.method === 'PUT') {
    const incoming = await body(req);
    return respond(res, 200, await enqueue(() => saveContent(incoming)));
  }
  if (pathname === '/api/history' && req.method === 'GET') {
    return respond(res, 200, store.history());
  }
  if (pathname.startsWith('/api/history/') && req.method === 'GET') {
    const name = pathname.slice('/api/history/'.length);
    if (!/^\d+-[a-f0-9-]+\.json$/.test(name)) fail(400, '版本标识错误。');
    return respond(res, 200, store.version(name));
  }
  if (pathname === '/api/upload' && req.method === 'POST') {
    const upload = await body(req);
    const ext = path.extname(String(upload.name)).toLowerCase();
    if (!uploadExtensions.has(ext) || typeof upload.data !== 'string') {
      fail(400, '支持 PNG、JPG、WebP、PDF、MP3、MP4。');
    }
    const bytes = Buffer.from(upload.data, 'base64');
    if (!bytes.length) fail(400, '文件为空。');
    if (bytes.length > 15 * 1024 * 1024) fail(413, '文件应小于 15 MB。');
    await mkdir(uploads, { recursive: true, mode: 0o700 });
    const name = `${randomUUID()}${ext}`;
    await writeFile(path.join(uploads, name), bytes, { mode: 0o600 });
    return respond(res, 200, { url: `assets/uploads/${name}` });
  }
  if (pathname.startsWith('/api/editor/uploads/') && ['GET', 'HEAD'].includes(req.method)) {
    return sendUpload(req, res, pathname.slice('/api/editor/uploads/'.length), true);
  }
  if (pathname === '/api/editor/proposals' && req.method === 'GET') {
    return respond(res, 200, await getRemixes());
  }
  if (pathname.startsWith('/api/editor/proposals/') && req.method === 'PATCH') {
    const id = pathname.slice('/api/editor/proposals/'.length);
    const incoming = await body(req, 8192);
    return respond(res, 200, await enqueue(() => reviewProposal(id, incoming)));
  }
  if (pathname === '/api/editor/remix' && req.method === 'PUT') {
    const incoming = await body(req, 8192);
    return respond(res, 200, await enqueue(() => restoreRemix(incoming)));
  }
  if (pathname.startsWith('/api/editor/wall/') && req.method === 'DELETE') {
    const id = pathname.slice('/api/editor/wall/'.length);
    return respond(res, 200, await enqueue(() => removeNote(id, null, true)));
  }
  fail(404, '接口不存在。');
}

const server = http.createServer(async (req, res) => {
  try {
    const boundPort = server.address().port;
    const hosts = [`127.0.0.1:${boundPort}`, `localhost:${boundPort}`];
    const preview = !hosts.includes(req.headers.host) && req.headers.host !== publicOrigin?.host;
    if (preview) {
      const match = /^(?:127\.0\.0\.1|localhost):([1-9]\d{0,4})$/.exec(req.headers.host);
      if (!match || Number(match[1]) > 65535 || previewPort !== match[1]) {
        fail(403, 'This host is not configured.');
      }
    }
    const origin = req.headers.host === publicOrigin?.host ? publicOrigin.origin : `http://${req.headers.host}`;
    const url = new URL(req.url, origin);
    const pathname = path.posix.normalize(decodeURIComponent(url.pathname));
    if (pathname === '/api/wall') {
      if (req.method === 'GET') {
        const notes = await getWall();
        const feed = url.searchParams.get('recent') === '1' ? notes.slice(0, 6) : notes;
        return respond(res, 200, { notes: feed.map(publicNote) });
      }
      verifyOrigin(req, origin);
      if (req.method === 'POST') {
        const incoming = await body(req, 100000);
        return respond(res, 201, await enqueue(() => addNote(incoming, req.socket.remoteAddress)));
      }
      if (req.method === 'DELETE') {
        const { id, token } = await body(req, 1024);
        return respond(res, 200, await enqueue(() => removeNote(id, token)));
      }
      fail(405, 'Unsupported wall operation.');
    }
    // A forwarded loopback preview is intentionally public-only. It never
    // inherits the unpassworded local editor on the actual listening port.
    if (preview && ((pathname.startsWith('/api/') && pathname !== '/api/remixes') ||
        pathname.startsWith('/editor.') || pathname === '/book-import.js' || pathname === '/export-apple-books.command')) fail(404, 'Not available in preview.');
    if (pathname === '/api/proposals' && req.method === 'POST') {
      verifyOrigin(req, origin);
      while (submissions.length && Date.now() - submissions[0] >= 60000) submissions.shift();
      const incoming = await body(req, 8192);
      return respond(res, 201, await enqueue(() => submitProposal(incoming)));
    }
    if (pathname === '/api/remixes' && req.method === 'GET') {
      const state = await getRemixes();
      return respond(res, 200, {
        current: state.versions.find(version => version.id === state.current) || null,
        versions: state.versions,
      });
    }
    if (pathname.startsWith('/api/')) return await editorApi(req, res, pathname, origin);
    if (!['GET', 'HEAD'].includes(req.method)) fail(405, '请求方式不支持。');
    if (pathname === '/content.json') {
      return respond(res, 200, store.publicContent());
    }
    if (pathname.startsWith('/assets/uploads/')) {
      return await sendUpload(req, res, pathname.slice('/assets/uploads/'.length), false);
    }
    if (pathname.startsWith('/assets/') && !siteAssets.has(pathname.slice('/assets/'.length))) {
      fail(404, '找不到文件。');
    }
    const editor = ['editor.html', 'editor.css', 'editor.js','editor.fields.js', 'editor.sections.mjs', 'book-import.js', 'export-apple-books.command'].includes(pathname.slice(1));
    if (editor && !editorAllowed(req, res)) return;
    if (pathname.split('/').some(part => part.startsWith('.')) || pathname.endsWith('.tmp')) {
      fail(403, '路径不可访问。');
    }
    // Preserve downloadable artwork from the static preview on the same URL.
    if (preview && !demo && previewPattern.test(pathname)) {
      return await sendStatic(req, res, path.join(root, 'dist', path.basename(pathname)));
    }
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (demo && !editor && !publicPaths.has(relative)) fail(404, 'Not found');
    const file = pathname === '/export-apple-books.command'
      ? path.join(root,'tools/export-apple-books.command') : publicSource(relative);
    if (editor) {
      const bytes = await readFile(file);
      res.writeHead(200, fileHeaders(file, true));
      return res.end(req.method === 'HEAD' ? undefined : bytes);
    }
    await sendStatic(req, res, file, preview && file === path.join(site, 'index.html'));
  } catch (error) {
    const status = error.status || (error.code === 'ENOENT' ? 404 : 500);
    respond(res, status, { error: error.status ? error.message : '无法完成操作，请稍后重试。' });
  }
});

server.on('close', store.close);
server.listen(port, '127.0.0.1', () => {
  const address = `http://127.0.0.1:${server.address().port}`;
  console.log(`Local: ${address}\nEditor: ${address}/editor.html`);
});
