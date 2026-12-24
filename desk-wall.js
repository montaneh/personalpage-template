import { brand, storageKey, assets } from './profile.js';
import { serviceURL } from './public-data.js';
const stickers = [
  ['siamese', 'Siamese cat', '暹罗猫'], ['camera', 'Camera', '相机'], ['music', 'Vinyl record', '唱片'],
  ['flower', 'Daisy', '雏菊'], ['book', 'Books', '书本'], ['pc', 'Computer', '电脑'],
].map(([id, en, zh]) => ({ src: 'assets/journal-' + id + '.webp', en, zh }));
const localKey = storageKey('guestbook');
const ownerKey = storageKey('wall-keys');

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

// Re-encode instead of forwarding the original photo or its location metadata.
async function thumbnail(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12 * 1024 * 1024) throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    for (const [max, quality] of [[720,.84],[600,.73],[480,.63],[360,.5]]) {
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff9ee';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.startsWith('data:image/jpeg;base64,') && data.length <= 96000) return data;
    }
    throw Error();
  } finally { image.close(); }
}

export function mountWall(host, { zh, signal, onChange, onClose }) {
  const t = (en, cn) => zh ? cn : en;
  const label = s => zh ? s.zh : s.en;
  const name = t('Message wall', '留言墙');
  const back = t('All notes', '全部留言');
  const photoLabel = t('Photo', '照片');
  const toLocal = t('Only saved in this browser', '仅保存在此浏览器');
  const addPhoto = t('Add photo', '添加照片');
  const removePhoto = t('Remove photo', '移除照片');
  const remove = t('Remove my note', '撤下我的留言');
  host.innerHTML = `
    <dialog class="dw" aria-label="${name}" data-page-interactive>
      <header class="dw-head">
        <h2>${name}</h2>
        <button type="button" class="dw-close" aria-label="${t('Close','关闭')}" autofocus>×</button>
      </header>
      <div class="dw-body">
        <form class="dw-form">
          <fieldset>
            <div class="dw-paper dw-compose">
              <div class="dw-top">
                <span>✦ &nbsp; ${brand('name',zh)}</span>
                <img class="dw-preview" hidden alt="" />
              </div>
              <textarea rows="4" name="text" maxlength="160" placeholder="${t('Leave a message…','写下想说的话…')}" aria-label="${t('Message', '留言')}"></textarea>
              <div class="dw-sign">
                <input name="author" maxlength="24" placeholder="${t('Name (optional)','署名（选填）')}" aria-label="${t('Name','署名')}" autocomplete="off"/>
                <output>0 / 160</output>
              </div>
            </div>
            <div class="dw-stickers" role="group" aria-label="${t('Stickers','贴纸')}">
              ${stickers.map(s => `<button type="button" title="${label(s)}" aria-pressed="false" data-wall-sticker="${s.src}"><img src="${s.src}" alt="${label(s)}" loading="lazy"></button>`).join('')}
            </div>
            <div class="dw-actions">
              <input type="file" name="photo" hidden accept="image/jpeg,image/png,image/webp">
              <button type="button" class="dw-photo"><img alt="" hidden><span>${addPhoto}</span></button>
              <button class="dw-send" type="submit">${t('Pin to wall', '贴到墙上')}</button>
            </div>
            <small class="dw-scope"></small>
          </fieldset>
        </form>
        <div class="dw-board">
          <div class="dw-bar">
            <button class="dw-back" type="button" hidden>← ${back}</button>
            <span class="dw-count"></span>
            <button type="button" class="dw-refresh" aria-label="${t('Refresh','刷新')}" title="${t('Refresh','刷新')}">↻</button>
          </div>
          <div class="dw-feed"></div>
          <div class="dw-detail" hidden></div>
        </div>
      </div>
      <div class="dw-feedback" role="status"></div>
    </dialog>`;
  const dialog = host.querySelector('dialog'), get = q => dialog.querySelector(q);
  const body = get('.dw-body'), form = get('form');
  const {text, author, photo} = form.elements;
  const detail = get('.dw-detail'), feed = get('.dw-feed');
  let local = document.documentElement.hasAttribute('data-static');
  let notes = [], openedId, sticker = '', photoData = '', busy = false, ready = false, request = 0;
  const keys = read(ownerKey, {});
  let recentIds;
  const unavailable = t('Wall unavailable. Refresh to try again.', '暂时无法连接留言墙，请刷新重试。');
  const status = message => { get('.dw-feedback').textContent = message; };
  function sync() {
    form.querySelector('fieldset').disabled = busy;
    get('.dw-send').disabled = !ready || !(text.value.trim() || sticker || photoData);
    get('output').textContent = text.value.length + ' / 160';
    get('.dw-scope').textContent = local ? toLocal : t('Visible to everyone who visits.', '留言和照片对所有访客可见。');
    get('.dw-refresh').disabled = busy;
  }
  function selectSticker(src) {
    sticker = sticker === src ? '' : src;
    for (const b of host.querySelectorAll('[data-wall-sticker]')) b.setAttribute('aria-pressed', String(b.dataset.wallSticker === sticker));
    get('.dw-preview').hidden = !sticker;
    if (sticker) get('.dw-preview').src = sticker;
    sync();
  }
  function setPhoto(data) {
    photoData = data;
    photo.value = '';
    get('.dw-photo span').textContent = data ? removePhoto : addPhoto;
    get('.dw-photo img').hidden = !data;
    if (data) get('.dw-photo img').src = data;
    sync();
  }
  function card(note, large = false) {
    const item = document.createElement(large ? 'article' : 'button');
    item.className = 'dw-card dw-paper';
    function image(src, alt, className) {
      const img = new Image();
      img.src = src;
      img.alt = alt;
      img.className = className;
      item.append(img);
    }
    if (note.photo?.startsWith('data:image/jpeg;base64,')) image(note.photo, photoLabel, 'dw-print');
    const art = stickers.find(s => s.src === note.sticker);
    if (art) image(art.src, label(art), 'dw-art');
    if (note.text) {
      const message = document.createElement('span');
      message.textContent = note.text;
      item.append(message);
    }
    const signature = document.createElement('small');
    signature.textContent = (note.author || t('Guest','访客')) + ' · ' + note.createdAt.slice(large ? 0 : 5, 10);
    item.append(signature);
    return item;
  }
  function display(id) {
    const note = notes.find(n => n.id === id);
    openedId = note?.id;
    dialog.toggleAttribute('data-detail', !!note);
    get('.dw-back').hidden = detail.hidden = !note;
    get('.dw-count').hidden = feed.hidden = !!note;
    detail.replaceChildren();
    if (note) {
      detail.append(card(note, true));
      if (local || keys[id]) {
        const button = document.createElement('button');
        button.className = 'dw-remove';
        button.textContent = remove;
        button.onclick = () => {
          button.textContent = t('Confirm removal', '确认撤下');
          button.onclick = () => mutate(id);
        };
        detail.append(button);
      }
    }
  }
  function render(entries) {
    if (entries) {
      notes = entries;
      ready = true;
      sync();
      const recent = notes.slice(0, 6);
      const ids = recent.map(n => n.id).join(',');
      if (recentIds !== ids) onChange?.(recent);
      recentIds = ids;
    }
    if (!dialog.open) return;
    get('.dw-count').textContent = t('Pinned', '墙上留言') + '  /  ' + String(notes.length).padStart(2, '0');
    feed.replaceChildren();
    for (const note of notes) {
      const el = card(note);
      el.onclick = () => {
        display(note.id);
        get('.dw-back').focus();
      };
      feed.append(el);
    }
    if (ready && !notes.length) {
      feed.innerHTML = `<div class="dw-empty">
        ${assets.kitten ? `<img src="${assets.kitten}" alt="">` : ''}
        <span>${t('Be the first to leave a note.', '来贴上第一张留言吧。')}</span>
      </div>`;
    }
    if (ready) display(openedId);
  }
  async function refresh() {
    if (busy) return;
    const seq = ++request;
    status('');
    try {
      if (!local) {
        const result = await fetch(serviceURL(dialog.open ? 'api/wall' : 'api/wall?recent=1'), {signal, cache:'no-store'});
        if (signal.aborted || request !== seq) return;
        if (result.status === 404 || result.status === 405 ||
            (result.ok && result.headers.get('content-type')?.includes('text/html'))) local = true;
        else {
          if (!result.ok) throw Error();
          const {notes} = await result.json();
          if (request === seq && !signal.aborted) render(notes);
          return;
        }
      }
      render(read(localKey, []));
    } catch {
      if (!signal.aborted && request === seq) status(unavailable);
    }
  }
  async function mutate(id) {
    if (busy || !ready) return;
    ++request;
    busy = true;
    sync();
    const post = {text:text.value.trim(), author:author.value.trim(), sticker, photo:photoData};
    status(t('Saving…','正在保存…'));
    try {
      let next = notes;
      if (local) {
        const all = read(localKey, []);
        next = id ? all.filter(n => n.id !== id) : [{...post, id:crypto.randomUUID(), createdAt:new Date().toISOString()}, ...all];
        localStorage.setItem(localKey, JSON.stringify(next));
      } else {
        const result = await fetch(serviceURL('api/wall'), {
          method:id ? 'DELETE' : 'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify(id ? {id, token:keys[id]} : post), signal,
        });
        if (result.status === 429) return status(t('Please wait a minute before posting.', '请稍等一分钟再贴留言。'));
        if (result.status === 409) return status(t('The wall is full.', '留言墙已满。'));
        if (!result.ok && !(id && result.status === 404)) throw Error();
        if (id) {
          next = notes.filter(n => n.id !== id);
          delete keys[id];
        } else {
          const {note,token} = await result.json();
          next = [note, ...notes];
          keys[note.id] = token;
        }
        try { localStorage.setItem(ownerKey, JSON.stringify(keys)); } catch { /* session only */ }
      }
      if (signal.aborted) return;
      if (!id) {
        form.reset();
        selectSticker('');
        setPhoto('');
      }
      openedId = null;
      render(next);
      status(id ? t('Note removed.','已撤下。') : t('Pinned to the wall.','已贴到留言墙。'));
      if (dialog.open) {
        if (id) get('.dw-close').focus();
        if (body.scrollHeight > body.clientHeight) get('.dw-board').scrollIntoView({block:'start'});
        feed.scrollTop = 0;
      }
    } catch {
      if (!signal.aborted) status(local ? t('Could not save. Check your browser storage.', '无法保存，请检查浏览器存储空间。') : unavailable);
    } finally { busy = false; sync(); }
  }

  function close() {
    if (!dialog.open) return;
    dialog.close();
    onClose?.();
  }
  get('.dw-close').onclick = close;
  get('.dw-refresh').onclick = refresh;
  get('.dw-back').onclick = () => {
    const index = notes.findIndex(n => n.id === openedId);
    display();
    feed.children[index]?.focus();
  };
  get('.dw-stickers').onclick = e => {
    const button = e.target.closest('[data-wall-sticker]');
    if (button) selectSticker(button.dataset.wallSticker);
  };
  get('.dw-photo').onclick = () => photoData ? setPhoto('') : photo.click();
  text.oninput = sync;
  photo.onchange = async () => {
    if (!photo.files.length) return;
    busy = true;
    sync();
    status(t('Preparing photo…','正在处理照片…'));
    try {
      setPhoto(await thumbnail(photo.files[0]));
      status('');
    } catch {
      setPhoto('');
      status(t('Choose a JPEG, PNG or WebP up to 12 MB.', '请选用不超过 12 MB 的 JPEG、PNG 或 WebP 图片。'));
    } finally { busy = false; sync(); }
  };
  form.onsubmit = e => {
    e.preventDefault();
    if (!get('.dw-send').disabled) mutate();
  };
  dialog.onkeydown = e => e.stopPropagation();
  dialog.oncancel = e => {
    e.preventDefault();
    if (openedId) get('.dw-back').click();
    else close();
  };
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const {left,right,top,bottom} = dialog.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) close();
  };
  window.addEventListener('storage', e => {
    if (local && e.key === localKey) refresh();
  }, {signal});
  signal.addEventListener('abort', () => {
    dialog.close();
    host.replaceChildren();
  }, {once:true});
  sync();
  refresh();
  return {
    get isOpen() { return dialog.open; },
    open(id) {
      if (signal.aborted || dialog.open) return;
      openedId = id;
      dialog.showModal();
      body.scrollTop = 0;
      render();
      refresh();
    },
    close,
  };
}
