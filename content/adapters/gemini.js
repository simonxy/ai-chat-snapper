// content/adapters/gemini.js
// Gemini (gemini.google.com)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class GeminiAdapter extends Base {
    constructor() {
      super();
      this.name = 'Gemini';
      this.hostnames = ['gemini.google.com'];
    }

    getMessages() {
      const messages = [];
      // Gemini uses user-query and model-response containers
      const all = document.querySelectorAll('[class*="user-query"], [class*="model-response"], [data-message-id]');

      all.forEach((el) => {
        const copyBtn = this.findCopyButton(el);
        if (!copyBtn) return;

        const className = (el.className || '').toString().toLowerCase();
        const role = className.includes('user-query') || className.includes('user') ? 'user' : 'assistant';
        messages.push({ role, element: el, copyButton: copyBtn });
      });

      return messages;
    }

    findCopyButton(messageEl) {
      const buttons = messageEl.querySelectorAll('button');
      for (const btn of buttons) {
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        const title = (btn.getAttribute('title') || '').toLowerCase();
        if (aria.includes('copy') || title.includes('copy')) return btn;
      }
      return null;
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.gemini = GeminiAdapter;
})(window);

