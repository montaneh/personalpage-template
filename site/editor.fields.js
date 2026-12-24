import { brand, ids } from './profile.js';
import { chapterLabels } from './editor.sections.mjs';
import { inColumn, inLifeReading, inProjectFolder, lifeBooks, manuscriptFiles,
  noteExcerpts, primarySection, recentProject, sectionsFor } from './page-map.js';

// Use the entry's real destinations even when opened from a cross-listing.
const blocks = {
  routing:'类型与栏目', kind:'项目分类', interactive:'互动书', chapter:'所属书稿',
  title:'标题', reading:'作者与阅读状态', series:'专栏', summary:'摘要', body:'正文',
  date:'日期', stage:'阶段说明', source:'外部链接', demo:'互动体验', actions:'操作按钮',
  cover:'封面', attachment:'附件', related:'内容关联', history:'修订说明',
};
const layouts = {
  about: ['title','body'],
  now: ['title','date','summary','body','related'],
  create: ['title','kind','summary','body','stage','actions'],
  write: ['title','series','interactive','summary','body','related'],
  research: ['title','kind','summary','body','stage','actions','related'],
  practice: ['title','summary','body','related'],
  bookshelf: ['title','reading','stage','cover','series','body','source'],
  art: ['title','cover','summary','body'],
  music: ['title','kind','summary','body','source','actions'],
  life: ['title','summary','body','related'],
  archive: ['date','title','summary'],
};

export function entryFields(item, {module, filter, unassigned, column = brand('columnName',true)} = {}) {
  const { id, type, projectKind } = item;
  const home = primarySection(item);
  const story = id === ids.story, philosophy = id === ids.belief;
  const about = home === 'about' || story || philosophy;
  const onShelf = type === 'reading' && home === 'bookshelf';
  const chapter = type === 'chapter', recent = recentProject(item);
  const project = inProjectFolder(item), file = Object.hasOwn(manuscriptFiles,id);
  const notes = Object.hasOwn(noteExcerpts,id);
  const current = home === 'now', desk = id === 'now', timeline = home === 'archive' || module === 'archive';
  const standard = chapter ? ['chapter','title','summary','body'] :
    story ? ['body'] : about ? layouts.about : layouts[home] || layouts.write;
  const first = timeline ? layouts.archive :
    module === 'about' && recent ? ['title','summary'] :
    filter === 'excerpts' && notes ? ['title','body','date'] :
    filter === 'manuscript' && file ? ['title','body','stage','date'] :
    filter === 'projects' && project ? ['title','body','stage','date','actions'] :
    filter === 'lifeReading' && onShelf ? ['title','reading','stage'] :
    module === 'practice' && id === ids.manuscript ? ['title','stage'] :
    module === 'music' && id === ids.soundTool ? ['demo'] :
    onShelf && inColumn(item) && ['create','write'].includes(module) ? ['title','summary','body','series'] :
    standard;
  const primary = unassigned ? ['routing', ...first] : [...first];
  if (first === layouts.create && id === ids.soundTool) primary.push('demo');
  const lists = sectionsFor(item).map(k=>chapterLabels[k]).join('、');
  const card = home === 'life' ? '探索 → 主题 → 生活' :
    inColumn(item) ? '写作、创造 → ' + column :
    home === 'research' ? '研究 → ' + (projectKind === 'paper' ? '成果、创造 → 研究作品' : '正在进行') :
    id === ids.notes ? '创造 → 互动电子书' : lists;
  const locations = {
    title: [chapter ? '所属书稿的章节目录' : story ? '探索 → 主题、搜索结果' :
      about ? '关于我 → 段落标题' : current ? '探索 → 此刻' : home === 'archive' ? '探索 → 主题' :
      onShelf ? '书架 → 书名和默认封面' : card + ' → 卡片标题'],
    summary: [about || current || home === 'archive' || onShelf ? '探索 → 主题卡片' :
      chapter ? '章节详情页' : card + ' → 卡片简介'],
    body: [story ? '关于我 → 我的故事' : about ? '关于我 → 介绍正文' : current ? '探索 → 此刻' : '条目详情 → 正文'],
  };
  if (current) locations.summary.unshift('探索 → 此刻');
  if (!chapter && !story && (about || current || onShelf)) locations.title.push('探索 → 主题');
  if (!chapter && !about && !current && !onShelf && !['life','archive'].includes(home)) {
    for (const field of ['title','summary']) locations[field].push('探索 → 主题');
  }
  if (recent) for (const name of ['title','summary']) locations[name].push('关于我 → 近期项目');
  if (inLifeReading(item)) locations.title.push('生活 → 读书');
  if (onShelf && inColumn(item)) {
    locations.title.push('写作、创造 → ' + column);
    locations.summary.push('写作、创造 → ' + column);
  }
  if (id === ids.manuscript) locations.title.push('写作、' + brand('practiceName',true) + ' → 书稿入口');
  if (project || file) {
    const where = [project && '探索 → 项目文件夹', file && '书稿 → ' + manuscriptFiles[id][1]].filter(Boolean);
    locations.title.push(...where);
    locations.body.push(...where);
  }
  if (notes) {
    locations.title.push('研究手记');
    const count = noteExcerpts[id];
    locations.body.push('研究手记' + (count ? '（前' + count + '段）' : ''));
  }
  if (item.date) for (const name of ['title','summary']) locations[name].push('更新 → 时间线');
  if (!desk) {
    locations.title.push('条目详情');
    if (!chapter) locations.summary.push('条目详情');
    if (about || current) locations.body.push('条目详情');
  }
  const note = Object.fromEntries(Object.entries(locations).map(([key,places]) => [key,places.join(' · ')]));
  if (id === ids.instrument || id === ids.soundTool) note.title += '。声音实验室的工具名称固定。';
  if (story) note.title += '。「我的故事」小标题固定。';
  if (about) note.summary += '。关于我页面直接展示正文。';
  if (id === ids.notes) note.body += '。翻页内文请到「写作 → 研究手记 · 原文」分篇修改。';
  if (id === ids.manuscript) note.body += '。其余各篇在「写作 → 书稿 · 原文」修改。';
  if (notes || file || project) note.summary += '。引用内页在正文为空时使用摘要。';
  if (current) note.body += '。段首用「｜」分隔小标题，空行分段。';
  if (home === 'life') note.body += '。八张生活主题卡片独立维护。';
  if (timeline) note.body += '。时间线只展示日期、标题和摘要。';
  const files = [project && '探索 → 项目文件夹', file && '书稿内页'].filter(Boolean);
  const actionsAt = ['条目详情', ...files].join('、');
  const datePlaces = [!chapter && '探索 → 主题', current && '此刻', notes && '研究手记页眉',
    !chapter && !about && !current && !onShelf && !['life','archive'].includes(home) && card + '卡片',
    ...files, type !== 'reading' && !desk && '详情页'].filter(Boolean);
  note.date = '更新 → 按日期倒序排列' + (home === 'archive' ? '，独立更新必填。' : '。清空即移出时间线。') +
    (recent ? '也决定「关于我 → 近期项目」的顺序。' : '') + '同步显示在' + datePlaces.join('、') + '。';
  note.stage = onShelf ? '书架 → 书名下方、书籍详情。可填「散文」等类别，阅读状态由上方选项生成。' +
    (inLifeReading(item) ? '同步至「生活 → 读书」。' : '') :
    chapter ? '章节详情 → 标题上方。' :
    item.alsoVenture ? '项目详情标题上方和项目文件夹。列表卡片显示项目分类。' :
    about || current || home === 'archive' || home === 'life' ? '探索 → 主题卡片的状态文字' + (desk ? '。「此刻」正文不显示。' : '、详情页标题上方。') :
    card + ' → 卡片状态、详情页标题上方' + (files.length ? '、' + files.join('、') : '') + (id === ids.manuscript ? '、' + brand('practiceName',true) + ' → 书稿入口' : '') + '。';
  const custom = Boolean(item.links?.length);
  const podcast = projectKind === 'podcast';
  const sourceLabel = podcast ? '收听播客' : item.demo && item.source?.startsWith('https://github.com/') ? 'GitHub' : '查看原始材料';
  note.source = desk ? '探索 → 阅读包中的原始材料链接。「此刻」没有单独的外链按钮。' : (custom || id === ids.instrument ? '详情已有专用按钮，外部链接仍写入阅读包。' :
    (podcast || item.demo ? actionsAt : '条目详情底部') + ' → 「' + sourceLabel + '」，并写入阅读包。');
  note.demo = (custom || id === ids.instrument || (podcast && item.source)
    ? '详情页优先展示已有按钮。' : actionsAt + (type === 'book' ? ' → 打开互动书。' : ' → 在线演奏。')) +
    (id === ids.soundTool ? '同时控制「声音实验室 → ' + brand('soundTool',true) + '」入口。' : '') +
    (project ? '「此刻」主动关联此项目时还会显示体验入口。' : '');
  note.actions = actionsAt + ' → 标题下的操作按钮。填写后优先于默认链接。';
  note.cover = (chapter ? '章节详情 → 正文上方。' : onShelf ? '书架封面与书籍详情，留空自动排版。' :
    '探索 → 主题卡片' + (!about && !current && !chapter && home !== 'life' && home !== 'archive' ? '、' + card + '卡片' : '') +
    (current ? '。' : '、条目详情。')) + '上传会自动填入图片地址，也可直接填网址。';
  note.attachment = '条目详情底部 → 打开附件。上传后自动填写地址，也可直接粘贴文件链接。';
  note.related = '探索 → 关系图与阅读包、' + (current ? '「此刻」' : '详情页') + '的「相关记录」。双方公开后双向关联，关系图最多展示 7 条。' +
    (about ? '不会改变「近期项目」列表。' : current ? '关联有体验网址的项目可增加快捷入口。' : '');
  note.history = '条目详情 → 历次变化。填写后追加一条带今天日期的记录，不会新增「更新」时间线条目。';
  note.readingStatus = '书架筛选。重读同时列入「正在读」和「已读」。' +
    (lifeBooks.includes(id) ? '这本书是「生活 → 读书」常驻书目。' : '在读与重读同步到「生活 → 读书」。');
  return { primary, note };
}

// Associate the same caption with both inputs of a bilingual pair. A visible
// label remains the control's name and the caption gives its public destination.
let nextHint = 0;
function description(control, hint) {
  if (!hint.id) hint.id = 'field-guide-' + ++nextHint;
  control.setAttribute('aria-describedby', hint.id);
}
export function explain(control, text) {
  const label = control.closest('label');
  let hint = label.querySelector('.field-hint');
  if (!hint) {
    hint = document.createElement('small');
    hint.className = 'field-hint';
    label.append(hint);
  }
  hint.textContent = text;
  description(control, hint);
}

function individual(form, hints) {
  for (const [key, text] of Object.entries(hints)) explain(form.elements[key], text);
}

export function explainAction(row) {
  for (const [key, text] of Object.entries({
    label:'中文详情页的按钮文字。', labelEn:'英文按钮文字，留空沿用中文。',
    url:'点击中文按钮打开的 HTTPS 地址。', urlEn:'英文按钮目标，留空沿用中文网址。',
  })) explain(row.querySelector('[name="' + key + '"]'), text);
}

export function mountFields(form) {
  const main = form.querySelector('#main-fields'), extra = form.querySelector('#extra-fields');
  const nodes = new Map([...form.querySelectorAll('[data-block]')].map(el => [el.dataset.block, el]));
  const optional = {kind:'project-kind-field', interactive:'interactive-book-field', chapter:'chapter-fields',
    reading:'reading-fields', series:'writing-series-field'};
  const captions = new Map();
  for (const [key, el] of nodes) {
    if (['routing','chapter','reading','kind','interactive','series'].includes(key)) continue;
    const hint = document.createElement('small');
    hint.className = 'destination';
    el.prepend(hint);
    captions.set(key,hint);
    el.querySelectorAll('input,textarea,select').forEach(control => description(control,hint));
  }
  // Existing checkbox descriptions explain their specific cross-listing rules.
  for (const key of ['alsoVenture','interactiveBook','writingSeries']) {
    const input = form.elements[key];
    description(input, input.nextElementSibling);
  }
  description(form.elements.projectKind, form.querySelector('#project-kind-help'));
  individual(form, {
    type:'决定详情版式和默认栏目。「生活与练习」是内容类型，实际归属看显示栏目。',
    category:'控制主栏目和探索主题分组。项目分类、书籍类型可自动指定栏目。',
    parent:'显示在这本书的章节目录中。所属书稿发布后章节才公开。',
    order:'控制书稿目录顺序，数值越小越靠前。',
    author:'书架书名下方、书籍详情及作者搜索。收录到「生活 → 读书」时同步显示。',
    authorEn:'英文书架、详情与生活读书卡署名。没有对应英文版时留空。',
  });
  const advance = form.querySelector('#advanced-fields');
  let previous = '';
  return (item, context) => {
    const {primary, note} = entryFields(item, context);
    for (const [key, hint] of captions) hint.textContent = note[key];
    explain(form.elements.readingStatus, note.readingStatus);
    form.querySelector('#column-label').textContent = '收录到「' + context.column + '」，同步显示在「写作」和「创造」';
    const visible = key => {
      if (item.id === 'now' && ['demo','actions','attachment','history'].includes(key)) return false;
      return !optional[key] || !document.getElementById(optional[key]).hidden;
    };
    const extras = Object.keys(blocks).filter(key=>!primary.includes(key) && visible(key));
    const layout = JSON.stringify([primary, primary.filter(visible), extras]);
    if (layout !== previous) {
      // Move the controls themselves. Rebuilding from HTML would lose edits,
      // validation messages, uploaded paths and pending link rows.
      previous = layout;
      const focus = document.activeElement;
      const ordered = [...primary, ...Object.keys(blocks).filter(k => !primary.includes(k))];
      for (const key of ordered) {
        const group = nodes.get(key);
        group.hidden = !visible(key);
        (primary.includes(key) ? main : extra).append(group);
      }
      advance.hidden = !extras.length;
      document.querySelector('#advanced-list').textContent = extras.map(key=>blocks[key]).join('、');
      if (focus && form.contains(focus) && !focus.closest('[hidden]')) {
        if (extra.contains(focus)) advance.open = true;
        focus.focus({preventScroll:true});
      }
    }
  };
}

export const coverHints = {
  masthead:'首页最上方的大标题。只改封面，其他页面的署名保持原样。',
  orbitText:'首页环绕书本与人物的滚动文字。换行或用 ✦、✧ 分隔。',
  catLabel:'轨道上的猫咪纸签，以及 3D 模式的入口标题。目录仍显示 ' + brand('workspaceName',true) + '。',
  openBook:'首页书本旁的提示和翻书按钮的无障碍名称。',
  workspaceLink:'3D 模式展开猫咪纸签后显示的提示，点击进入房间。',
  nowLink:'轻量版展开猫咪纸签后显示的提示，点击进入「此刻」。',
  buildFelt:'从首页翻书进入「关于我」时，显示在展开的左页。',
  feelBuilt:'从首页翻书进入「关于我」时，显示在展开的右页。',
};

export function explainPair(grid, text) {
  const hint = document.createElement('small');
  hint.className = 'destination';
  hint.textContent = text;
  grid.prepend(hint);
  grid.querySelectorAll('input,textarea').forEach(input=>description(input,hint));
}

export function describeSettings(form) {
  individual(form, {
    email:'联系我 → 邮箱，以及「此刻」和条目详情的讨论按钮。',
    sea:brand('workspaceName',true) + ' → ' + brand('broadcastName',true) + '水晶球和轻量版的外部入口。',
    linkedin:'联系我 → LinkedIn 主页。', xhs:'联系我 → 小红书主页。',
    instagram:'联系我 → Instagram 主页。', x:'联系我 → X 主页。',
    exploreTitle:'探索 → 关系图上方的中文标题。', exploreTitleEn:'探索 → 关系图上方的英文标题。',
    exploreIntro:'关系图标题下的中文说明。', exploreIntroEn:'关系图标题下的英文说明。',
    betweenLinesTitle:'写作与创造共用的中文专栏标题、创造筛选标签。',
    betweenLinesTitleEn:'写作与创造共用的英文专栏标题、创造筛选标签。',
    betweenLinesIntro:'两个页面的中文专栏引言，有收录条目时显示。',
    betweenLinesIntroEn:'两个页面的英文专栏引言，有收录条目时显示。',
  });
}

export function chapterGuide(form, key) {
  const about = key === 'about', now = key === 'now', life = key === 'life';
  const area = document.querySelector('#chapter-copy');
  const help = document.querySelector('#chapter-usage');
  help.hidden = !about && !life;
  help.textContent = life
    ? '生活页标题和八张主题卡片由网站固定配置。书名和状态可在「' + brand('workspaceName',true) + ' → 生活 → 读书 · 书架原文」修改。'
    : '「关于我」页面标题和「我的故事」小标题固定。修改介绍请到「关于我 → 个人介绍与其他内容」。';
  area.hidden = life;
  const advanced = document.querySelector('#settings-advanced');
  const isFallback = about || now;
  advanced.open = false;
  if (isFallback) advanced.append(area);
  else help.parentElement.append(area);
  advanced.querySelector('summary span').textContent = about ? '目录搜索与页面描述' : now ? '此刻备用文案与页面描述' : brand('workspaceName',true) + ' · ' + brand('broadcastName',true);
  document.querySelector('#contact-fields').hidden = key !== 'connect';
  document.querySelector('#settings-title').textContent = key === 'connect' ? '联系我 · 站点信息' : '站点信息';
  const sea = form.elements.sea.closest('label');
  sea.hidden = key !== 'connect' && key !== 'music';
  advanced.hidden = !isFallback && sea.hidden;
  const title = about ? '目录搜索结果中的栏目名称。' : now ? '探索 → 没有公开的「此刻」条目时显示，也用于目录搜索。' :
    chapterLabels[key] + ' → 页面主标题、搜索结果。目录标签保持原名。';
  const intro = about ? '页面描述和目录搜索关键词，访客在正文里看不到。' : now ?
    '没有公开的「此刻」条目时显示，同时用于页面描述和目录搜索。' : chapterLabels[key] + ' → 标题下的简介和页面描述。';
  individual(form, {chapterTitle:title, chapterTitleEn:title, chapterIntro:intro, chapterIntroEn:intro});
}
