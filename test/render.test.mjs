import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml, formatDate, formatDateTime, pluralizeNotes, renderPage, sortNotes, validateNotes } from '../src/render.mjs';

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

describe('formatDateTime', () => {
  it('пишет время сборки по-русски, в UTC', () => {
    assert.equal(formatDateTime('2026-12-20T10:00:00.000Z'), '20 декабря 2026, 10:00 UTC');
  });

  it('часы и минуты — двузначные', () => {
    assert.equal(formatDateTime('2027-03-01T09:05:00.000Z'), '1 марта 2027, 09:05 UTC');
    assert.equal(formatDateTime('2027-03-01T00:00:00Z'), '1 марта 2027, 00:00 UTC');
  });

  it('приводит время со смещением к UTC', () => {
    assert.equal(formatDateTime('2026-12-20T23:30:00+03:00'), '20 декабря 2026, 20:30 UTC');
    assert.equal(formatDateTime('2026-12-20T23:30:00-03:00'), '21 декабря 2026, 02:30 UTC');
  });

  it('не принимает не-время', () => {
    assert.throws(() => formatDateTime('вчера'), /не ISO-строка/);
    assert.throws(() => formatDateTime(undefined), /не ISO-строка/);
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

describe('pluralizeNotes', () => {
  it('склоняет «запись» по-русски', () => {
    const cases = {
      0: '0 записей',
      1: '1 запись',
      2: '2 записи',
      4: '4 записи',
      5: '5 записей',
      11: '11 записей',
      12: '12 записей',
      14: '14 записей',
      20: '20 записей',
      21: '21 запись',
      22: '22 записи',
      25: '25 записей',
      101: '101 запись',
      111: '111 записей',
      112: '112 записей',
      122: '122 записи',
    };
    for (const [count, expected] of Object.entries(cases)) {
      assert.equal(pluralizeNotes(Number(count)), expected);
    }
  });

  it('не принимает не-число', () => {
    assert.throws(() => pluralizeNotes(-1), /не целое/);
    assert.throws(() => pluralizeNotes(1.5), /не целое/);
    assert.throws(() => pluralizeNotes('3'), /не целое/);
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
    assert.match(
      html,
      /собрано <time datetime="2026-12-20T10:00:00\.000Z">20 декабря 2026, 10:00 UTC<\/time>/,
    );
  });

  it('в заголовке журнала — число записей', () => {
    const note = { date: '2026-12-20', title: 'a', text: 'b' };
    const title = (notes) => renderPage({ site, version, notes }).match(/<h2 id="journal-title">(.*?)<\/h2>/)[1];
    assert.equal(title([note, note, note, note]), 'Журнал изменений · 4 записи');
    assert.equal(title([note]), 'Журнал изменений · 1 запись');
    assert.equal(title([]), 'Журнал изменений · 0 записей');
  });

  it('в подвале после времени сборки — ссылка на исходники', () => {
    const html = renderPage({ site, version, notes: [] });
    assert.match(
      html,
      /<\/time> · <a href="https:\/\/github\.com\/AnatoliyLozovenko\/agent-hub-sandbox" target="_blank" rel="noopener">исходники<\/a>\s*<\/footer>/,
    );
  });

  it('пустой журнал — так и написано', () => {
    assert.match(renderPage({ site, version, notes: [] }), /Записей пока нет/);
  });
});
