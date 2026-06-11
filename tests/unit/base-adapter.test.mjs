import { describe, expect, it } from 'vitest';
import { createExtensionDom, loadAdapters } from '../helpers/extension-dom.mjs';

describe('BaseAdapter', () => {
  it('matches URLs using configured hostnames', async () => {
    const dom = createExtensionDom();
    await loadAdapters(dom.window);

    const adapter = new dom.window.AISnapperBaseAdapter();
    adapter.hostnames = ['chat.example.com'];

    expect(adapter.matches('https://chat.example.com/c/123')).toBe(true);
    expect(adapter.matches('https://example.com/c/123')).toBe(false);
  });

  it('finds copy buttons by accessible copy labels', async () => {
    const dom = createExtensionDom(`
      <!doctype html>
      <button aria-label="Regenerate">Nope</button>
      <div id="message">
        <button aria-label="Copy response">Copy</button>
      </div>
    `);
    await loadAdapters(dom.window);

    const adapter = new dom.window.AISnapperBaseAdapter();
    const message = dom.window.document.getElementById('message');

    expect(adapter.findCopyButton(message)?.getAttribute('aria-label')).toBe('Copy response');
  });

  it('alternates user and assistant roles by index', async () => {
    const dom = createExtensionDom();
    await loadAdapters(dom.window);

    const adapter = new dom.window.AISnapperBaseAdapter();

    expect(adapter.getMessageRole(null, 0, [])).toBe('user');
    expect(adapter.getMessageRole(null, 1, [])).toBe('assistant');
    expect(adapter.getMessageRole(null, 2, [])).toBe('user');
  });
});
