import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderPage, validateNotes } from './render.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function readJson(path) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    throw new Error(`Не читается ${path}: ${error.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Битый JSON в ${path}: ${error.message}`);
  }
}

function validateSite(site) {
  for (const field of ['title', 'description']) {
    if (typeof site?.[field] !== 'string' || site[field].trim() === '') {
      throw new Error(`site.json: нет поля «${field}»`);
    }
  }
  return site;
}

/**
 * Сборка сайта в dist/: index.html из content/, статика из static/ и
 * version.json — по нему проверяют, что на проде та же версия, что в main.
 * В GitHub Actions версия — коммит сборки (GITHUB_SHA), локально — «local».
 */
export async function build({
  root = ROOT,
  out = join(root, 'dist'),
  sha = process.env.GITHUB_SHA ?? 'local',
  now = new Date(),
} = {}) {
  const site = validateSite(await readJson(join(root, 'content', 'site.json')));
  const notes = validateNotes(await readJson(join(root, 'content', 'notes.json')));
  const version = { sha, builtAt: now.toISOString() };

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await cp(join(root, 'static'), out, { recursive: true });
  await writeFile(join(out, 'index.html'), renderPage({ site, notes, version }));
  await writeFile(join(out, 'version.json'), `${JSON.stringify(version, null, 2)}\n`);
  return { out, version, notes: notes.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await build();
  console.log(`Собрано в ${result.out}: записей в журнале — ${result.notes}, версия ${result.version.sha}`);
}
