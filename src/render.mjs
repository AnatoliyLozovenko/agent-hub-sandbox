/** Разметка сайта — чистые функции: на входе данные, на выходе HTML. */

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

/** Репозиторий с исходниками сайта. */
const SOURCE_URL = 'https://github.com/AnatoliyLozovenko/agent-hub-sandbox';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Текст в HTML: спецсимволы экранируются, разметку из данных вставить нельзя. */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/** Дата заметки — ГГГГ-ММ-ДД, и только настоящая календарная. */
export function parseDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) throw new Error(`Дата «${value}» — не в формате ГГГГ-ММ-ДД`);
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`Даты «${value}» нет в календаре`);
  }
  return { year, month, day };
}

/** 2026-12-20 → 20 декабря 2026. */
export function formatDate(value) {
  const { year, month, day } = parseDate(value);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** 2026-12-20T10:00:00.000Z → 20 декабря 2026, 10:00 UTC. */
export function formatDateTime(value) {
  const date = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
    throw new Error(`Время «${value}» — не ISO-строка`);
  }
  const pad = (number) => String(number).padStart(2, '0');
  const day = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  return `${day}, ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

/** Журнал: новые записи сверху, при одинаковой дате — в порядке файла. */
export function sortNotes(notes) {
  return notes
    .map((note, index) => ({ note, index }))
    .sort((a, b) => b.note.date.localeCompare(a.note.date) || a.index - b.index)
    .map(({ note }) => note);
}

/** Проверка журнала: понятная ошибка вместо битой страницы. */
export function validateNotes(notes) {
  if (!Array.isArray(notes)) throw new Error('notes.json должен быть списком записей');
  notes.forEach((note, index) => {
    const where = `Запись №${index + 1}`;
    if (typeof note !== 'object' || note === null) throw new Error(`${where}: ожидается объект`);
    for (const field of ['date', 'title', 'text']) {
      if (typeof note[field] !== 'string' || note[field].trim() === '') {
        throw new Error(`${where}: нет поля «${field}»`);
      }
    }
    parseDate(note.date);
  });
  return notes;
}

/** Число с существительным: 1 запись, 2 записи, 5 записей, 21 запись, 11 записей. */
export function pluralizeNotes(count) {
  if (!Number.isInteger(count) || count < 0) throw new Error(`Число записей «${count}» — не целое неотрицательное`);
  const lastTwo = count % 100;
  const last = count % 10;
  let word = 'записей';
  if (lastTwo < 11 || lastTwo > 14) {
    if (last === 1) word = 'запись';
    else if (last >= 2 && last <= 4) word = 'записи';
  }
  return `${count} ${word}`;
}

function renderNote(note) {
  return [
    '        <li class="note">',
    `          <time datetime="${escapeHtml(note.date)}">${formatDate(note.date)}</time>`,
    `          <h3>${escapeHtml(note.title)}</h3>`,
    `          <p>${escapeHtml(note.text)}</p>`,
    '        </li>',
  ].join('\n');
}

/** Главная страница целиком. version — что собрано: коммит и время сборки. */
export function renderPage({ site, notes, version }) {
  const journal =
    notes.length > 0
      ? `      <ol class="notes">\n${sortNotes(notes).map(renderNote).join('\n')}\n      </ol>`
      : '      <p class="empty">Записей пока нет.</p>';

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(site.description)}">
  <meta name="version" content="${escapeHtml(version.sha)}">
  <title>${escapeHtml(site.title)}</title>
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="page">
    <header class="hero">
      <p class="eyebrow">agent-hub · полный цикл</p>
      <h1>${escapeHtml(site.title)}</h1>
      <p class="lead">${escapeHtml(site.description)}</p>
    </header>
    <section class="journal" aria-labelledby="journal-title">
      <h2 id="journal-title">Журнал изменений · ${pluralizeNotes(notes.length)}</h2>
${journal}
    </section>
  </main>
  <footer class="footer">
    версия <code>${escapeHtml(version.sha.slice(0, 7))}</code> · собрано <time datetime="${escapeHtml(version.builtAt)}">${escapeHtml(formatDateTime(version.builtAt))}</time> · <a href="${SOURCE_URL}" target="_blank" rel="noopener">исходники</a>
  </footer>
</body>
</html>
`;
}
