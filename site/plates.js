// Reuse the cover and index illustrations. Each entry stores the object
// number and the title size as a percentage of the illustration column.
const objects = {
  about: [null,25], now: [null,18], create: [11,21], write: [10,24],
  research: [1,16], practice: [2,12], bookshelf: [7,14], art: [14,30],
  music: [6,16], life: [12,28], archive: [9,14],
  connect: [13,18],
};

export function indexIcon(name) {
  const [id] = objects[name];
  if (name === 'now') return '<span class="thing plate-cat"></span>';
  return `<span class="thing t${id ?? 15}"></span>`;
}

export function plateArt(name, title, portrait, zh) {
  const [id,size] = objects[name] || objects.now;
  const object = portrait || (name === 'now' ? '<span class="plate-cat"></span>' : `<span class="thing t${id}"></span>`);
  const letters = zh ? (title.length === 2 ? 23 : Math.min(19, 85 / title.length)) : size;
  return `<div class="chapter-plate" aria-hidden="true" style="--headline:${letters}">
    <div class="plate-title">${title}</div>
    <div class="plate-art">
      ${object}
    </div>
  </div>`;
}
