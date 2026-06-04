// content/injector.js
// Runs in MAIN world. Hooks clipboard APIs and bridges to ISOLATED world via postMessage.

(function () {
  'use strict';

  if (window.__aiSnapperInstalled) return;
  window.__aiSnapperInstalled = true;

  window.__aiSnapperLastText = '';

  // Bridge: dispatch a postMessage event that the ISOLATED-world content script can catch.
  // Note: postMessage from page-to-self (same window) is delivered synchronously to all listeners,
  // including those in content scripts.
  function emit(text, method) {
    if (typeof text !== 'string' || text.length === 0) return;
    window.__aiSnapperLastText = text;
    // Use postMessage with a unique marker. The content script will filter for it.
    window.postMessage(
      { __aiSnapper: true, type: 'clip', text, method },
      window.location.origin
    );
  }

  // --- Hook navigator.clipboard.writeText ---
  if (navigator.clipboard && navigator.clipboard.writeText) {
    const origWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = function (text) {
      try {
        if (typeof text === 'string' && text.length > 0) {
          emit(text, 'writeText');
        }
      } catch (e) {}
      return origWriteText(text);
    };
  }

  // --- Hook navigator.clipboard.write (ClipboardItem variant) ---
  // In the navigator.clipboard.write hook, only emit if it's NOT an HTML
  // type — or skip HTML if plain is also present in the same write call.
  if (navigator.clipboard && navigator.clipboard.write) {
    const origWrite = navigator.clipboard.write.bind(navigator.clipboard);
    navigator.clipboard.write = function (data) {
      try {
        if (data && Array.isArray(data)) {
          for (const item of data) {
            if (item && typeof item.getType === 'function') {
              const types = Array.from(item.types || []);
              // Prefer text/plain; only fall back to text/html if plain isn't available
              if (types.includes('text/plain')) {
                item.getType('text/plain').then((blob) => {
                  blob.text().then((text) => {
                    if (text) emit(text, 'write[text/plain]');
                  });
                }).catch(() => {});
              } else if (types.includes('text/html')) {
                // Convert HTML to plain text on the fly as a last resort
                item.getType('text/html').then((blob) => {
                  blob.text().then((html) => {
                    if (html) {
                      // Strip HTML tags to get a usable plain-text version
                      const tmp = document.createElement('div');
                      tmp.innerHTML = html;
                      const text = (tmp.textContent || tmp.innerText || '').trim();
                      if (text) emit(text, 'write[text/html→text]');
                    }
                  });
                }).catch(() => {});
              }
            }
          }
        }
      } catch (e) {}
      return origWrite(data);
    };
  }

  // --- Hook document.execCommand('copy') ---
  const origExecCommand = Document.prototype.execCommand;
  Document.prototype.execCommand = function (command, ...args) {
    if (command === 'copy') {
      try {
        const sel = document.getSelection();
        if (sel && sel.toString()) emit(sel.toString(), 'execCommand(selection)');
      } catch (e) {}
      try {
        const active = document.activeElement;
        if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
          const val = active.value;
          if (val) emit(val, 'execCommand(activeElement.value)');
        }
      } catch (e) {}
    }
    return origExecCommand.apply(this, [command, ...args]);
  };

  // --- Monitor hidden textareas being populated (fallback for textarea-trick libraries) ---
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          if (node.tagName === 'TEXTAREA') watchTextarea(node);
          const textareas = node.querySelectorAll ? node.querySelectorAll('textarea') : [];
          textareas.forEach(watchTextarea);
        }
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  function watchTextarea(textarea) {
    let lastValue = textarea.value;
    const checkInterval = setInterval(() => {
      const current = textarea.value;
      if (current !== lastValue) {
        lastValue = current;
        if (current.length > 0) emit(current, 'mutationObserver(textarea.value)');
      }
      if (!document.contains(textarea)) clearInterval(checkInterval);
    }, 30);
    setTimeout(() => clearInterval(checkInterval), 5000);
  }

  const origCreateElement = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, ...args) {
    const el = origCreateElement.call(this, tag, ...args);
    if (tag.toLowerCase() === 'textarea') setTimeout(() => watchTextarea(el), 0);
    return el;
  };

  console.debug('[AI Snapper] Clipboard interceptor (postMessage bridge) installed.');
})();
