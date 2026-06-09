// content/content.js
// Main content script. Runs in ISOLATED world.

(function () {
  'use strict';

  if (window.__aiSnapperContentLoaded) return;
  window.__aiSnapperContentLoaded = true;

  // --- Listen for clipboard captures from the MAIN world via postMessage bridge ---
  let lastClipText = '';
  let lastClipTime = 0;
  window.addEventListener('message', (e) => {
    // Only accept messages from our own page (same origin) and with our marker
    if (e.source !== window) return;
    if (!e.data || !e.data.__aiSnapper) return;
    if (e.data.type === 'clip' && typeof e.data.text === 'string') {
      lastClipText = e.data.text;
      lastClipTime = Date.now();
    }
  });

  // --- Adapter Selection ---
  function pickAdapter() {
    const url = location.href;
    const adapters = window.AISnapperAdapters || {};
    for (const key of Object.keys(adapters)) {
      const AdapterClass = adapters[key];
      const inst = new AdapterClass();
      if (inst.matches(url)) return inst;
    }
    return null;
  }

  // --- Clipboard Capture ---
  // Returns the text captured by the MAIN-world hook after a copy click.
  // Strategy: clear lastClipText, click the button, then poll for a new capture.
  function captureFromClipboard(timeoutMs = 800) {
    return new Promise((resolve) => {
      // Mark the time before the click
      const startMark = lastClipTime;
      const startText = lastClipText;

      const deadline = Date.now() + timeoutMs;
      const tick = () => {
        // A new capture arrived (different text, or newer timestamp)
        if (lastClipTime > startMark || (lastClipText && lastClipText !== startText)) {
          resolve(lastClipText);
          return;
        }
        if (Date.now() > deadline) {
          resolve(lastClipText || '');
          return;
        }
        setTimeout(tick, 30);
      };
      tick();
    });
  }

  // --- Markdown Assembly ---
  function assembleMarkdown(messages, meta) {
    // const date = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const date = new Date();
    const formattedDate = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-') + ' ' + [
        String(date.getHours()).padStart(2, '0'),
        String(date.getMinutes()).padStart(2, '0'),
        String(date.getSeconds()).padStart(2, '0')
    ].join(':');

    const lines = [];

    // Use the conversation title if the adapter provided one, otherwise fall back
    const titleText = meta.title && meta.title.trim().length > 0
      ? meta.title.trim()
      : `Chat Export — ${meta.site}`;

    lines.push(`# ${titleText}`);
    lines.push(`*Exported on ${formattedDate} from ${meta.site}*`);
    lines.push('');

    messages.forEach((m) => {
      const heading = m.role === 'user' ? '## 👤 User' : '## 🤖 Assistant';
      lines.push(heading);
      lines.push('');
      const content = (m.text || '').replace(/\n+$/, '');
      lines.push(content);
      lines.push('');
      lines.push('---');
      lines.push('');
    });

    return lines.join('\n');
  }


  // --- UI: Toast ---
  let toastEl = null;
  let toastTimer = null;
  function showToast(message, isError = false) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'ai-snapper-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.toggle('is-error', !!isError);
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2200);
  }

  // --- UI: Floating Button ---
  function createUI(adapter, onAction) {
    const container = document.createElement('div');
    container.className = 'ai-snapper-container';

    const menu = document.createElement('div');
    menu.className = 'ai-snapper-menu';
    menu.innerHTML = `
      <button data-act="copy">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        Copy Markdown
      </button>
      <button data-act="download">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download .md
      </button>
      <button data-act="preview">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        Preview
      </button>
    `;

    const btn = document.createElement('button');
    btn.className = 'ai-snapper-btn';
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
        <circle cx="12" cy="13" r="4"/>
      </svg>
      <span>Snap</span>
    `;
    btn.title = `Snap conversation (${adapter.name})`;

    container.appendChild(menu);
    container.appendChild(btn);
    document.body.appendChild(container);

    // Toggle menu on click
    btn.addEventListener('click', async (e) => {
      // If menu is open and user clicked the button again, run default (copy)
      if (container.classList.contains('is-open')) {
        await runAction('copy', btn, adapter);
        container.classList.remove('is-open');
      } else {
        container.classList.add('is-open');
        // Auto-close after 4s
        setTimeout(() => container.classList.remove('is-open'), 4000);
      }
    });

    // Menu actions
    menu.addEventListener('click', async (e) => {
      const target = e.target.closest('button[data-act]');
      if (!target) return;
      const act = target.getAttribute('data-act');
      container.classList.remove('is-open');
      await runAction(act, btn, adapter);
    });

    // Close menu on outside click
    document.addEventListener('click', (e) => {
      if (!container.contains(e.target)) {
        container.classList.remove('is-open');
      }
    });

    return container;
  }

  // --- Action Runner ---
  async function runAction(action, btn, adapter) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.classList.add('is-busy');
    const labelEl = btn.querySelector('span');
    const originalLabel = labelEl.textContent;
    labelEl.textContent = 'Snapping…';

    try {
      // Use async collection if the adapter supports it (for virtualized lists)
      let messages;
      const captured = [];

      // If TOC element exists, it's the most reliable way to snap long conversation
      if (adapter.getTOC() !== null) {
        labelEl.textContent = 'Loading…';

        const fetchGen = await adapter.collectAllMessages();
        let idx = 0;
        for await (const copyBtn of fetchGen) {
          if (copyBtn) {
            copyBtn.click();
            labelEl.textContent = `Snapping message #${idx}…`;
          } else {
            console.log('No copy button found this time?');
          }

          window.__aiSnapperLastText = '';
          const text = await captureFromClipboard(700);

          const role = adapter.getMessageRole(null, idx, null);
          const processed = adapter.postProcess(text || '', role) || (text || '');
          captured.push({ role: role, text: processed });
          idx++;

          await new Promise((r) => setTimeout(r, 80));
        }
      } else {
        // Sync fallback: capture whatever is currently in the DOM
        messages = adapter.getMessages();

        if (messages.length === 0) {
          showToast('No messages found. You may need to scroll to load all messages.', true);
          return;
        }

        // Sequentially click each message's copy button and capture text
        for (let i = 0; i < messages.length; i++) {
          const m = messages[i];
          labelEl.textContent = `Snapping ${i + 1}/${messages.length}…`;

          // lazy loading through TOC
          if (m.toc !== undefined) {
            try {
              m.toc.click();

              // Check every other while to see if the message block is fully
              // loaded, by asserting the copy button is present
              while (adapter.findCopyButton(m.element, i) === null) {
                  // console.log("Waiting for condition to be met...");
                  await new Promise((r) => setTimeout(r, 100));
              }
              m.copyButton = adapter.findCopyButton(m.element, i);
            } catch (e) {
              console.warn('[AI Snapper] TOC button click failed at', i, e);
              continue;
            }
          }

          // Reset capture state
          window.__aiSnapperLastText = '';

          // Click the copy button
          try {
            adapter.clickCopyButton(m.copyButton);
          } catch (e) {
            console.warn('[AI Snapper] Click failed on message', i, e);
          }

          // Wait for the capture event
          const text = await captureFromClipboard(700);
          const processed = adapter.postProcess(text || '', m.role) || (text || '');
          captured.push({ role: m.role, text: processed });

          // Small delay between clicks to avoid race conditions
          await new Promise((r) => setTimeout(r, 80));
        }
      }

      const markdown = assembleMarkdown(captured, {
        site: adapter.name,
        title: typeof adapter.getTitle === 'function' ? adapter.getTitle() : null,
      });

      if (action === 'copy') {
        await navigator.clipboard.writeText(markdown);
        showToast(`✓ Copied ${captured.length} message(s) to clipboard`);
      } else if (action === 'download') {
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.download = `chat-${adapter.name.toLowerCase()}-${ts}.md`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`✓ Downloaded ${captured.length} message(s)`);
      } else if (action === 'preview') {
        const w = window.open('', '_blank');
        if (w) {
          w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Chat Preview</title>
            <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"><\/script>
            <style>body{font-family:system-ui;max-width:800px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1f2937}pre{background:#f3f4f6;padding:12px;border-radius:6px;overflow:auto}code{background:#f3f4f6;padding:2px 6px;border-radius:4px;font-size:0.9em}blockquote{border-left:4px solid #6366f1;margin:0;padding-left:16px;color:#4b5563}hr{border:none;border-top:1px solid #e5e7eb;margin:24px 0}</style>
            </head><body><div id="c"></div><script>document.getElementById('c').innerHTML = marked.parse(\`${markdown.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`);<\/script></body></html>`);
          w.document.close();
        }
      }
    } catch (err) {
      console.error('[AI Snapper] Error:', err);
      showToast('Error: ' + (err.message || 'unknown'), true);
    } finally {
      btn.disabled = false;
      btn.classList.remove('is-busy');
      labelEl.textContent = originalLabel;
    }
  }

  // --- Boot ---
  function boot() {
    const adapter = pickAdapter();
    if (!adapter) {
      console.debug('[AI Snapper] No adapter matched for this site.');
      return;
    }
    console.debug(`[AI Snapper] Adapter matched: ${adapter.name}`);
    createUI(adapter);
  }

  // Re-check on navigation (SPA route changes)
  let lastUrl = location.href;
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      // Re-boot if needed (button may need to be re-injected)
      if (!document.querySelector('.ai-snapper-container')) {
        setTimeout(boot, 500);
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
