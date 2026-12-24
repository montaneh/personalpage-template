// A selected file stays in the browser. Only checked rows are submitted as drafts.
const states = new Map([
  ['reading','reading'],['正在读','reading'],['在读','reading'],
  ['rereading','rereading'],['重读中','rereading'],['重读','rereading'],
  ['finished','finished'],['已读','finished'],['读过','finished'],['已读完','finished'],
]);

function csvRecords(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i+1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (!quoted && (ch === '\n' || ch === '\r')) {
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (quoted) throw new Error('CSV 的引号没有成对，请检查文件。');
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const bookKey = name => name.normalize('NFKC').toLowerCase().replace(/[《》\s]/gu,'');
export function importCandidates(text, items) {
  const [header, ...rows] = csvRecords(text);
  const col = (...names) => header?.findIndex(field => names.includes(field.toLowerCase())) ?? -1;
  const title = col('title','书名'), progress = col('readingstatus','阅读状态','状态');
  // Keep the Apple Books three-column format and accept the bilingual shelf
  // export, where “作者” and “Author” are distinct columns.
  const author = col('作者') >= 0 ? col('作者') : col('author');
  const titleEn = col('titleen','english title','英文书名','英文版书名');
  const authorEn = col('authoren','english author','作者英文名','英文版署名',...(col('作者') >= 0 ? ['author'] : []));
  if (title < 0 || progress < 0) throw new Error('请选择含「书名、作者、阅读状态」三列的 UTF-8 CSV 文件。');
  if (!rows.length) throw new Error('文件里还没有书籍。');
  const seen = new Map();
  function remember(title, authors) {
    const key = bookKey(title);
    if (!seen.has(key)) seen.set(key, new Set());
    for (const name of authors.filter(Boolean)) seen.get(key).add(bookKey(name));
  }
  for (const book of items.filter(i => i.type === 'reading')) {
    const authors = [book.author, book.authorEn];
    for (const name of [book.title, book.titleEn].filter(Boolean)) {
      remember(name, authors);
      const legacy = !book.author && book.title?.match(/^《(.+)》\s+·\s+(.+)$/);
      if (legacy) {
        const parts = name === book.title ? legacy : name.match(/^(.+) · (.+)$/);
        if (parts) remember(parts[1], [parts[2], legacy[2]]);
      }
    }
  }
  const books = [];
  let duplicates = 0, skipped = 0;
  for (const row of rows) {
    const name = row[title], other = row[titleEn] || '';
    const writer = row[author] || (!other && row[authorEn]) || '';
    const credit = other && row[authorEn] || '';
    const readingStatus = states.get(row[progress]?.toLowerCase());
    if (!readingStatus || !name || [name,other,writer,credit].some(value => value.length > 200) || row.length !== header.length) {
      skipped++;
      continue;
    }
    const names = [name,other].filter(Boolean);
    const writers = [writer,credit].filter(Boolean);
    const duplicate = names.some(value => {
      const authors = seen.get(bookKey(value));
      return authors && (!writers.length || !authors.size || writers.some(person => authors.has(bookKey(person))));
    });
    if (duplicate) { duplicates++; continue; }
    for (const value of names) remember(value,writers);
    books.push({title:name, author:writer, readingStatus,
      ...(other && {titleEn:other}), ...(credit && {authorEn:credit})});
  }
  return {books,duplicates,skipped};
}

export function mountBookImport({getItems, saveDrafts}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'book-import-dialog';
  dialog.setAttribute('aria-labelledby', 'book-import-title');
  dialog.innerHTML = `
    <div class="dialog-header">
      <h2 id="book-import-title">导入书单</h2>
      <button type="button" class="secondary" data-cancel>关闭</button>
    </div>
    <p id="import-guide">勾选后只保存为草稿。发布后，书名和作者显示在书架及详情页。阅读状态控制书架筛选，在读和重读会同步到「生活 → 读书」。</p>
    <details><summary>如何从 Mac 的 Apple Books 导出？</summary>
      <p>在 Mac 上同步「图书」，<a download href="/export-apple-books.command">下载只读导出工具</a>。在终端输入 <code>bash </code> 和一个空格，拖入下载的文件后回车。</p>
      <p>工具不联网，只导出书名、作者和阅读状态。读到一半的书也可能是放下未读完的书，请手动核对。</p>
    </details>
    <label>选择书单（CSV）<input type="file" accept=".csv,text/csv"></label>
    <small>也可自制 UTF-8 CSV，首行写「书名,作者,阅读状态」，状态填「正在读」「已读」或「重读中」。同名书如有不同作者，可分别保留。</small>
    <small>原书名和署名可直接用英文。已核对中英出版版本的书可另加「英文版书名,英文版署名」两列。</small>
    <p role="status"></p>
    <label class="check-label" hidden><input type="checkbox" data-all>全选本次书单</label>
    <div class="import-rows"></div>
    <div class="editor-actions"><button type="button" class="primary" data-save disabled>保存为草稿</button></div>`;
  document.body.append(dialog);
  const file = dialog.querySelector('input[type=file]');
  const list = dialog.querySelector('.import-rows');
  const all = dialog.querySelector('[data-all]');
  const save = dialog.querySelector('[data-save]');
  const cancel = dialog.querySelector('[data-cancel]');
  const status = dialog.querySelector('[role=status]');
  let rows = [], busy = false;

  function update() {
    const count = rows.filter(row => row.check.checked).length;
    all.parentElement.hidden = rows.length === 0;
    all.checked = count > 0 && count === rows.length;
    all.indeterminate = count > 0 && count < rows.length;
    save.disabled = !count;
    save.textContent = count ? `将 ${count} 本书存为草稿` : '保存为草稿';
  }
  function clear() {
    rows = [];
    list.replaceChildren();
    status.textContent = '';
    update();
  }
  document.querySelector('#import-books').addEventListener('click', () => {
    file.value = '';
    clear();
    dialog.showModal();
  });
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', clear);
  all.onchange = () => {
    for (const row of rows) row.check.checked = all.checked;
    update();
  };
  list.onchange = update;
  file.onchange = async () => {
    clear();
    const source = file.files[0];
    if (!source) return;
    try {
      if (source.size > 2_000_000) throw new Error('请将书单拆分为 2 MB 以内的文件。');
      const text = await source.text();
      if (!dialog.open || source !== file.files[0]) return;
      const {books,duplicates,skipped} = importCandidates(text, getItems());
      if (books.length > 2000) throw new Error('书目太多，请拆分书单。');
      status.textContent = `可导入 ${books.length} 本，跳过重复 ${duplicates} 本、信息不完整 ${skipped} 本。`;
      rows = books.map(book => {
        const line = document.createElement('div');
        const label = document.createElement('label');
        label.className = 'check-label';
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.setAttribute('aria-describedby','import-guide');
        const edition = [book.title,book.author].filter(Boolean).join(' · ');
        const other = [book.titleEn,book.authorEn].filter(Boolean).join(' · ');
        label.append(check, [edition,other].filter(Boolean).join(' / '));
        const select = document.createElement('select');
        select.setAttribute('aria-describedby','import-guide');
        select.setAttribute('aria-label', book.title + ' 阅读状态');
        select.add(new Option('正在读','reading'));
        select.add(new Option('已读','finished'));
        select.add(new Option('重读中','rereading'));
        select.value = book.readingStatus;
        line.append(label, select);
        list.append(line);
        return {book,check,select};
      });
      update();
    } catch (err) { status.textContent = err.message; }
  };
  save.onclick = async () => {
    const drafts = rows.filter(r => r.check.checked).map(({book,select}) => ({
      id:crypto.randomUUID(), type:'reading', category:'bookshelf', status:'draft',
      title:book.title, ...(book.author && {author:book.author}), readingStatus:select.value,
      ...(book.titleEn && {titleEn:book.titleEn}), ...(book.authorEn && {authorEn:book.authorEn}),
    }));
    if (busy || !drafts.length) return;
    if (drafts.length + getItems().length > 2000) {
      status.textContent = '导入后会超过 2000 条内容上限，请减少勾选数量。';
      return;
    }
    busy = file.disabled = cancel.disabled = save.disabled = all.disabled = list.inert = true;
    try {
      if (await saveDrafts(drafts)) dialog.close();
    } catch (err) { status.textContent = err.message; }
    finally {
      busy = file.disabled = cancel.disabled = all.disabled = list.inert = false;
      update();
    }
  };
}
