import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function createExtensionDom(html = '<!doctype html><html><body></body></html>', options = {}) {
  return new JSDOM(html, {
    url: options.url || 'https://chatgpt.com/c/test-chat',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
}

export async function loadExtensionScript(window, relativePath) {
  const absolutePath = path.join(repoRoot, relativePath);
  const source = await readFile(absolutePath, 'utf8');
  window.eval(`${source}\n//# sourceURL=${absolutePath}`);
}

export async function loadAdapters(window, adapterPaths = []) {
  await loadExtensionScript(window, 'content/adapters/base.js');

  for (const adapterPath of adapterPaths) {
    await loadExtensionScript(window, adapterPath);
  }
}
