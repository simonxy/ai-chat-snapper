import { describe, expect, it } from 'vitest';
import { createExtensionDom, loadAdapters } from '../helpers/extension-dom.mjs';

async function loadClaudeDom(html) {
  const dom = createExtensionDom(html, { url: 'https://claude.ai/chat/test-chat' });
  await loadAdapters(dom.window, ['content/adapters/claude.js']);
  return dom;
}

describe('ClaudeAdapter', () => {
  it('registers and matches Claude hosts', async () => {
    const dom = await loadClaudeDom();
    const adapter = new dom.window.AISnapperAdapters.claude();

    expect(adapter.name).toBe('Claude');
    expect(adapter.matches('https://claude.ai/chat/abc')).toBe(true);
    expect(adapter.matches('https://chatgpt.com/c/abc')).toBe(false);
  });

  it('reads the selected conversation title', async () => {
    const dom = await loadClaudeDom(`
      <!doctype html>
      <a aria-current="page"><span class="sr-only">Claude Fixture</span></a>
    `);
    const adapter = new dom.window.AISnapperAdapters.claude();

    expect(adapter.getTitle()).toBe('Claude Fixture - Claude');
  });

  it('discovers Claude message elements under main-content', async () => {
    const dom = await loadClaudeDom(`
      <!doctype html>
      <main id="main-content">
        <article>
          <div class="contents">Prompt</div>
          <button aria-label="Copy">Copy</button>
        </article>
        <article>
          <div class="contents">Response</div>
          <button aria-label="Copy">Copy</button>
        </article>
      </main>
    `);
    const adapter = new dom.window.AISnapperAdapters.claude();

    expect(adapter.getMessageContainer()?.id).toBe('main-content');
    expect(adapter.getMessageElements()).toHaveLength(2);
    expect(adapter.getMessages()).toEqual([
      expect.objectContaining({ role: 'user' }),
      expect.objectContaining({ role: 'assistant' }),
    ]);
  });

  it('falls back to a generic history title when no active title exists', async () => {
    const dom = await loadClaudeDom('<!doctype html><main id="main-content"></main>');
    const adapter = new dom.window.AISnapperAdapters.claude();

    expect(adapter.getTitle()).toBe('Chat History - Claude');
  });
});
