import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'sandbox-build-'));
after(() => rm(temp, { recursive: true, force: true }));

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

describe('build', () => {
  it('собирает сайт из content/ и static/ и пишет версию', async () => {
    const out = join(temp, 'dist');
    const result = await build({ out, sha: 'abc1234def', now: new Date('2026-12-20T10:00:00Z') });

    const site = await readJson(join(ROOT, 'content', 'site.json'));
    const notes = await readJson(join(ROOT, 'content', 'notes.json'));
    const html = await readFile(join(out, 'index.html'), 'utf8');
    assert.ok(html.includes(site.title), 'на странице название сайта');
    assert.equal(result.notes, notes.length);
    assert.deepEqual(await readJson(join(out, 'version.json')), {
      sha: 'abc1234def',
      builtAt: '2026-12-20T10:00:00.000Z',
    });
    assert.ok((await readFile(join(out, 'style.css'), 'utf8')).length > 0, 'стили скопированы');
  });

  it('битый журнал — понятная ошибка, а не пустая страница', async () => {
    const root = join(temp, 'broken');
    await cp(join(ROOT, 'content'), join(root, 'content'), { recursive: true });
    await cp(join(ROOT, 'static'), join(root, 'static'), { recursive: true });
    await writeFile(join(root, 'content', 'notes.json'), '[{"date": "2026-13-01", "title": "x", "text": "y"}]');
    await assert.rejects(build({ root, out: join(root, 'dist') }), /нет в календаре/);
  });
});
