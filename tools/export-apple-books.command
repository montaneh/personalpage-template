#!/bin/bash
# Local Apple Books metadata only. No account, network, books or annotations.
# Optional arguments for an explicit library and an existing output directory.
set -euo pipefail
umask 077

fail() { printf '%s\n' "$1" >&2; exit 1; }
if [[ $# -gt 2 || ${1:-} == --help ]]; then
  printf '%s\n' '用法  export-apple-books.command [BKLibrary 数据库文件] [导出目录]'
  exit 0
fi

if [[ $(uname -s) == Darwin ]]; then
  PATH=/usr/bin:/bin
fi
command -v sqlite3 >/dev/null || fail '需要 Mac 自带的 sqlite3。'
library=${1:-}
destination=${2:-"$HOME/Downloads"}
if [[ -z $library ]]; then
  # macOS keeps old schema versions alongside the active library after an upgrade.
  documents="$HOME/Library/Containers/com.apple.iBooksX/Data/Documents"
  latest=
  for candidate in "$documents/BKLibrary"/BKLibrary*.sqlite "$documents"/BKLibrary*.sqlite; do
    [[ -f $candidate ]] || continue
    activity=$candidate
    if [[ "$candidate-wal" -nt $candidate ]]; then activity="$candidate-wal"; fi
    if [[ -z $latest || $activity -nt $latest ]]; then
      latest=$activity
      library=$candidate
    fi
  done
fi
[[ -n $library && -f $library && -r $library ]] ||
  fail '找不到可读的书库。请在这台 Mac 上打开「图书」，确认书目已同步。也可以直接在后台手动添加书籍。'
[[ -d $destination && -w $destination ]] || fail '无法写入导出目录，请选择一个可写的文件夹。'
[[ $library == /* ]] || library="$PWD/$library"
[[ $destination == /* ]] || destination="$PWD/$destination"

# Ignore interactive SQLite startup commands, use a read-only connection and
# interpolate only fixed SQL identifiers that actually exist in this version.
query() {
  sqlite3 -batch -bail -init /dev/null -readonly "$@" 2>/dev/null
}
unreadable='无法读取书库。请确认终端有权读取「图书」数据，关闭「图书」后重试。也可以手动添加。'
columns=$(query "$library" "
  SELECT upper(name) FROM pragma_table_info('ZBKLIBRARYASSET')
  WHERE EXISTS (SELECT 1 FROM sqlite_master
                WHERE type='table' AND upper(name)='ZBKLIBRARYASSET');") || fail "$unreadable"
has_column() { [[ $'\n'$columns$'\n' == *$'\n'"$1"$'\n'* ]]; }
has_column ZTITLE || fail '此版本没有可识别的图书标题字段，请改用手动添加。'
author="''"
if has_column ZAUTHOR; then author="coalesce(ZAUTHOR, '')"; fi
finished=0
if has_column ZISFINISHED; then
  finished='ZISFINISHED = 1'
elif has_column ZDATEFINISHED; then
  finished="typeof(ZDATEFINISHED) IN ('real','integer') AND ZDATEFINISHED > 0"
fi
reading=0
if has_column ZREADINGPROGRESS; then
  reading="typeof(ZREADINGPROGRESS) IN ('real','integer') AND ZREADINGPROGRESS > 0 AND ZREADINGPROGRESS < 1"
fi
[[ $finished != 0 || $reading != 0 ]] || fail '无法判断此版本的阅读状态，请改用手动添加。'
exclude=''
for flag in ZISDELETED ZISSAMPLE ZSAMPLE ZISPREORDER ZISHIDDEN; do
  if has_column "$flag"; then exclude="$exclude AND coalesce($flag,0)=0"; fi
done

tmp=$(mktemp "$destination/.apple-books.XXXXXXXX") || fail '无法创建导出文件。'
trap 'rm -f "$tmp"' EXIT
query -header -csv "$library" "
  PRAGMA trusted_schema=OFF;
  WITH books AS (
    SELECT trim(ZTITLE) AS title, trim($author) AS author,
      CASE WHEN $finished THEN 'finished' WHEN $reading THEN 'reading' END AS readingStatus
    FROM ZBKLIBRARYASSET WHERE typeof(ZTITLE)='text' $exclude
  )
  SELECT title, author, min(readingStatus) AS readingStatus
  FROM books
  WHERE title <> '' AND readingStatus IS NOT NULL
  GROUP BY title, author HAVING count(DISTINCT readingStatus) = 1
  ORDER BY readingStatus DESC, title, author;" > "$tmp" || fail "$unreadable"
[[ -s $tmp ]] || fail '没有找到明确标记为已读或有部分进度的书籍，未生成文件。'
name="Apple-Books-${tmp##*.}.csv"
mv -n "$tmp" "$destination/$name"
[[ ! -e $tmp ]] || fail '已有同名文件，请重试。'
printf '已生成 %s\n' "$name"
if [[ $# -lt 2 ]]; then printf '%s\n' '请在「下载」文件夹里查看。'; fi
printf '%s\n' '仅含书名、作者和阅读状态，未上传。' \
  'finished 表示已读。reading 根据未读完的进度推断，可能含暂时搁置的书。' \
  '未读、状态不明或冲突的条目已跳过。请先核对 CSV，只导入愿意公开的书目。'
