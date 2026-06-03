// content/adapters/claude.js
// Claude (claude.ai)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class ClaudeAdapter extends Base {
    constructor() {
      super();
      this.name = 'Claude';
      this.hostnames = ['claude.ai'];
    }

    getMessages() {
      // Claude messages are in conversation turns
      const messages = [];

      // Look for human messages and assistant messages
      const humanMsgs = document.querySelectorAll('[data-testid="human-turn"], .human-turn, [class*="HumanTurn"]');
      const assistantMsgs = document.querySelectorAll('[data-testid="assistant-turn"], .assistant-turn, [class*="AssistantTurn"]');

      humanMsgs.forEach((el) => {
        const copyBtn = this.findCopyButton(el) || this.findCopyButton(el.closest('[class*="turn"]') || el);
        if (copyBtn) messages.push({ role: 'user', element: el, copyButton: copyBtn });
      });

      assistantMsgs.forEach((el) => {
        const copyBtn = this.findCopyButton(el) || this.findCopyButton(el.closest('[class*="turn"]') || el);
        if (copyBtn) messages.push({ role: 'assistant', element: el, copyButton: copyBtn });
      });

      // Sort by DOM order
      messages.sort((a, b) => {
        const pos = a.element.compareDocumentPosition(b.element);
        if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
        if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
        return 0;
      });

      return messages;
    }

    findCopyButton(messageEl) {
      const buttons = messageEl.querySelectorAll('button');
      for (const btn of buttons) {
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        if (aria.includes('copy')) return btn;
      }
      // Try the parent turn container
      return null;
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.claude = ClaudeAdapter;
})(window);

