import { describe, expect, it } from 'vitest';
import { createExtensionDom, loadAdapters, loadExtensionScript } from '../helpers/extension-dom.mjs';

function dispatchMessage(window, data, source = window) {
  const event = new window.Event('message');
  Object.defineProperty(event, 'data', { value: data });
  Object.defineProperty(event, 'source', { value: source });
  window.dispatchEvent(event);
}

function installClipboardMock(window) {
  const writes = [];

  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text) => {
        writes.push(text);
      },
    },
  });

  return writes;
}

function installFixtureAdapter(window, options = {}) {
  const Base = window.AISnapperBaseAdapter;
  const messageText = options.messageText || 'Captured through the postMessage bridge';

  class FixtureAdapter extends Base {
    constructor() {
      super();
      this.name = 'Fixture';
      this.hostnames = ['fixture.test'];
    }

    getTitle() {
      return 'Bridge Fixture';
    }

    getMessages() {
      const element = window.document.getElementById('message');
      const copyButton = window.document.getElementById('copy');
      return [{ role: 'user', element, copyButton }];
    }

    clickCopyButton(btn) {
      btn.click();
    }
  }

  window.document.getElementById('copy').addEventListener('click', () => {
    dispatchMessage(window, {
      __aiSnapper: true,
      type: 'clip',
      text: messageText,
    });
  });

  window.AISnapperAdapters = { fixture: FixtureAdapter };
}

async function bootContentScript(window) {
  await loadExtensionScript(window, 'content/content.js');
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
}

async function runCopyAction(window) {
  const snapButton = window.document.querySelector('.ai-snapper-btn');
  expect(snapButton).toBeTruthy();

  snapButton.click();
  window.document.querySelector('.ai-snapper-menu button[data-act="copy"]').click();

  await waitFor(() => window.document.querySelector('.ai-snapper-toast')?.textContent);
}

async function waitFor(predicate, timeoutMs = 1_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const value = predicate();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error('Timed out waiting for condition');
}

async function createBridgeDom(options = {}) {
  const dom = createExtensionDom(`
    <!doctype html>
    <html>
      <body>
        <main id="message">
          <button id="copy">Copy fixture text</button>
        </main>
      </body>
    </html>
  `, { url: 'https://fixture.test/chat' });

  await loadAdapters(dom.window);
  dom.window.console.debug = () => {};
  const clipboardWrites = installClipboardMock(dom.window);
  installFixtureAdapter(dom.window, options);
  await bootContentScript(dom.window);

  return { dom, clipboardWrites };
}

describe('content clipboard bridge', () => {
  it('captures marked same-window postMessage payloads during Snap', async () => {
    const { dom, clipboardWrites } = await createBridgeDom({
      messageText: 'The provider copied this message.',
    });

    await runCopyAction(dom.window);

    expect(clipboardWrites).toHaveLength(1);
    expect(clipboardWrites[0]).toContain('# Bridge Fixture');
    expect(clipboardWrites[0]).toContain('The provider copied this message.');
  });

  it('ignores unmarked and foreign-source messages before the provider copy event', async () => {
    const { dom, clipboardWrites } = await createBridgeDom({
      messageText: 'Only the trusted bridge message should appear.',
    });

    dispatchMessage(dom.window, {
      __aiSnapper: true,
      type: 'clip',
      text: 'Wrong source should be ignored.',
    }, {});
    dispatchMessage(dom.window, {
      type: 'clip',
      text: 'Missing marker should be ignored.',
    });

    await runCopyAction(dom.window);

    expect(clipboardWrites).toHaveLength(1);
    expect(clipboardWrites[0]).toContain('Only the trusted bridge message should appear.');
    expect(clipboardWrites[0]).not.toContain('Wrong source should be ignored.');
    expect(clipboardWrites[0]).not.toContain('Missing marker should be ignored.');
  });
});
