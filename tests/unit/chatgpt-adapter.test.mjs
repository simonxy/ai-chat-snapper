import { describe, expect, it } from 'vitest';
import { createExtensionDom, loadAdapters } from '../helpers/extension-dom.mjs';

async function loadChatGPTDom(html) {
  const dom = createExtensionDom(html, { url: 'https://chatgpt.com/c/test-chat' });
  await loadAdapters(dom.window, ['content/adapters/chatgpt.js']);
  return dom;
}

describe('ChatGPTAdapter', () => {
  it('registers and matches ChatGPT hosts', async () => {
    const dom = await loadChatGPTDom();
    const adapter = new dom.window.AISnapperAdapters.chatgpt();

    expect(adapter.name).toBe('ChatGPT');
    expect(adapter.matches('https://chatgpt.com/c/abc')).toBe(true);
    expect(adapter.matches('https://chat.openai.com/c/abc')).toBe(true);
    expect(adapter.matches('https://claude.ai/chat/abc')).toBe(false);
  });

  it('reads the active conversation title', async () => {
    const dom = await loadChatGPTDom(`
      <!doctype html>
      <nav><a data-active="true"><span>Fixture Conversation</span></a></nav>
    `);
    const adapter = new dom.window.AISnapperAdapters.chatgpt();

    expect(adapter.getTitle()).toBe('Fixture Conversation - ChatGPT');
  });

  it('discovers message containers and copy buttons', async () => {
    const dom = await loadChatGPTDom(`
      <!doctype html>
      <main role="presentation">
        <div data-turn-id-container>
          <p>Hello</p>
          <button aria-label="Copy message">Copy prompt</button>
        </div>
        <div data-turn-id-container>
          <p>Hi there</p>
          <button aria-label="Copy response">Copy response</button>
        </div>
      </main>
    `);
    const adapter = new dom.window.AISnapperAdapters.chatgpt();

    expect(adapter.getMessageContainer()).toBeTruthy();
    expect(adapter.getMessageElements()).toHaveLength(2);
    expect(adapter.getMessages()).toEqual([
      expect.objectContaining({ role: 'user' }),
      expect.objectContaining({ role: 'assistant' }),
    ]);
  });

  it('skips containers that do not have a copy button yet', async () => {
    const dom = await loadChatGPTDom(`
      <!doctype html>
      <div data-turn-id-container>
        <p>Loaded prompt</p>
        <button aria-label="Copy message">Copy prompt</button>
      </div>
      <div data-turn-id-container>
        <p>Placeholder response</p>
      </div>
    `);
    const adapter = new dom.window.AISnapperAdapters.chatgpt();

    expect(adapter.getMessages()).toHaveLength(1);
  });
});
