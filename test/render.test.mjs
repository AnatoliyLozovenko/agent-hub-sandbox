import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml, formatDate, renderPage, sortNotes, validateNotes } from '../src/render.mjs';

const site = { title: 'Песочница', description: 'Тестовый сайт' };
const version = { sha: '0123456789abcdef', builtAt: '2026-12-20T10:00:00.000Z' };

describe('escapeHtml', () => {
  it('экранирует разметку и кавычки', () => {
    assert.equal(
      escapeHtml(`<script>alert("x") & 'y'</script>`),
      '&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;',
    );
  });
});

describe('formatDate', () => {
  it('пишет дату по-русски', () => {
    assert.equal(formatDate('2026-12-20'), '20 декабря 2026');
    assert.equal(formatDate('2027-03-01'), '1 марта 2027');
  });

  it('не принимает чужой формат и несуществующие даты', () => {
    assert.throws(() => formatDate('20.12.2026'), /ГГГГ-ММ-ДД/);
    assert.throws(() => formatDate('2026-02-30'), /нет в календаре/);
  });
});

describe('sortNotes', () => {
  it('новые сверху, при одинаковой дате — порядок файла', () => {
    const notes = [
      { date: '2026-12-01', title: 'a' },
      { date: '2026-12-20', title: 'b' },
      { date: '2026-12-20', title: 'c' },
    ];
    assert.deepEqual(
      sortNotes(notes).map((note) => note.title),
      ['b', 'c', 'a'],
    );
  });
});

describe('validateNotes', () => {
  it('объясняет, что не так с журналом', () => {
    assert.throws(() => validateNotes({}), /списком/);
    assert.throws(() => validateNotes([{ date: '2026-12-20', title: 'Без текста' }]), /Запись №1: нет поля «text»/);
    assert.throws(() => validateNotes([{ date: 'вчера', title: 'a', text: 'b' }]), /ГГГГ-ММ-ДД/);
  });
});

describe('renderPage', () => {
  it('название, версия и записи журнала — новые выше старых', () => {
    const html = renderPage({
      site,
      version,
      notes: [
        { date: '2026-12-01', title: 'Старая запись', text: 'Текст' },
        { date: '2026-12-20', title: 'Новая запись', text: '<b>не разметка</b>' },
      ],
    });
    assert.match(html, /<title>Песочница<\/title>/);
    assert.match(html, /<meta name="version" content="0123456789abcdef">/);
    assert.ok(html.indexOf('Новая запись') < html.indexOf('Старая запись'), 'новая запись выше старой');
    assert.match(html, /&lt;b&gt;не разметка&lt;\/b&gt;/);
    assert.match(html, /версия <code>0123456<\/code>/);
  });

  it('пустой журнал — так и написано', () => {
    assert.match(renderPage({ site, version, notes: [] }), /Записей пока нет/);
  });
});
