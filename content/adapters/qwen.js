// content/adapters/qwen.js
// Qwen (chat.qwen.ai)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class QwenAdapter extends Base {
    constructor() {
      super();
      this.name = 'Qwen';
      this.hostnames = ['chat.qwen.ai', 'qwenlm.ai'];
    }

    getMessages() {
      // Qwen uses message bubbles with action buttons at the bottom
      const candidates = document.querySelectorAll('[class*="message"], [data-role], [class*="chat-message"]');
      const messages = [];

      candidates.forEach((el) => {
        const copyBtn = this.findCopyButton(el);
        if (!copyBtn) return;

        // Determine role
        const dataRole = el.getAttribute('data-role') || el.getAttribute('data-author') || '';
        const className = (el.className || '').toString().toLowerCase();
        let role = 'unknown';
        if (dataRole.includes('user') || className.includes('user') || className.includes('human')) {
          role = 'user';
        } else if (dataRole.includes('assistant') || dataRole.includes('bot') || className.includes('assistant') || className.includes('ai') || className.includes('model')) {
          role = 'assistant';
        }

        messages.push({ role, element: el, copyButton: copyBtn });
      });

      return messages;
    }

    findCopyButton(messageEl) {
      const buttons = messageEl.querySelectorAll('button');
      for (const btn of buttons) {
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        const title = (btn.getAttribute('title') || '').toLowerCase();
        // Qwen often uses 复制 for copy in Chinese, or Copy in English
        if (aria.includes('copy') || title.includes('copy') ||
            aria.includes('复制') || title.includes('复制')) {
          return btn;
        }
      }
      return null;
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.qwen = QwenAdapter;
})(window);

